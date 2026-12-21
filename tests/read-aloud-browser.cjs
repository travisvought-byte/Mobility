// Browser checks for "Listen to this page" (assets/read-aloud.js), with a stand-in speech engine so the test hears
// exactly what would be spoken: the control works from the keyboard and keeps focus, says what it is doing in a status
// message, stops with Esc and when the page is left, skips text that is only for screen readers, follows along without
// yanking a reader who scrolled away, drops its animation for reduced motion, fits a 320-pixel phone, and stays hidden
// where there is no speech or no voice (until a voice loads).
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const { chromium } = require('playwright');
const FAKE = () => {
  const said = (window.__said = []);
  const synth = {
    speaking: false, pending: false, paused: false, current: null,
    voices: window.__noVoices ? [] : [{ name: 'English test', lang: 'en-US', default: true, localService: true }, { name: 'Spanish test', lang: 'es-US', localService: true }],
    heard: [],
    getVoices() { return this.voices; },
    speak(u) { said.push({ text: u.text, lang: u.lang, voice: u.voice && u.voice.name }); this.current = u; },
    cancel() { const u = this.current; this.current = null; if (u && u.onerror) setTimeout(() => u.onerror({ error: 'interrupted' }), 0); },
    pause() {}, resume() {}, addEventListener(type, fn) { if (type === 'voiceschanged') this.heard.push(fn); }, removeEventListener() {},
  };
  // a voice that loads after the page, as many browsers do
  window.__voicesArrive = () => { synth.voices = [{ name: 'English test', lang: 'en-US', default: true, localService: true }]; synth.heard.forEach((fn) => fn()); };
  // the test ends the current piece, as a real voice would when it finishes speaking it
  window.__endPiece = () => { const u = synth.current; synth.current = null; if (u && u.onend) u.onend({}); };
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, get: () => synth });
  window.SpeechSynthesisUtterance = function (text) { this.text = text; };
};
(async () => {
  const root = path.resolve(__dirname, '..'), TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
  const server = http.createServer((req, res) => { let f = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); if (f.endsWith('/')) f += 'index.html'; try { res.setHeader('Content-Type', TYPES[path.extname(f)] || 'text/html'); res.end(fs.readFileSync(path.join(root, f))); } catch { res.statusCode = 404; res.end(); } });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ headless: true, ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) });
  const base = 'http://127.0.0.1:' + server.address().port + '/';
  const open = async (ctx, pg, fake = true) => {
    const p = await ctx.newPage(), errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    if (fake) await p.addInitScript(FAKE);
    await p.route('**/*', (r) => (r.request().url().startsWith(base) ? r.continue() : r.abort()));
    await p.goto(base + pg);
    await p.waitForLoadState('networkidle');
    p.errs = errs;
    return p;
  };
  const said = (p) => p.evaluate(() => window.__said);
  const label = (p) => p.textContent('.ra-main').then((t) => t.trim());
  const focused = (p) => p.evaluate(() => document.activeElement && document.activeElement.className);
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    let p = await open(ctx, 'paratransit.html');
    assert(await p.isVisible('.ra-main'), 'control shows');
    assert.equal(await p.evaluate(() => document.querySelector('h1').nextElementSibling.className), 'ra', 'under the title');
    assert.equal(await label(p), 'Listen to this page');
    assert(await p.isHidden('.ra-pause'), 'no Pause yet');
    assert.equal((await said(p)).length, 0, 'silent until pressed');
    const box = await p.locator('.ra-main').boundingBox();
    assert(box.height >= 44 && box.width >= 44, 'button is a 44-pixel target');

    // keyboard: reach the button with Tab, start with Enter; Tab to Pause, pause with Space, resume with Enter;
    // Esc stops; the main button also stops; focus stays on the control throughout
    await p.keyboard.press('Tab'); // skip link
    let steps = 0;
    while ((await focused(p)) !== 'ra-b ra-main' && steps++ < 40) await p.keyboard.press('Tab');
    assert.equal(await focused(p), 'ra-b ra-main', 'reachable with Tab');
    const ring = await p.$eval('.ra-main', (b) => getComputedStyle(b).outlineStyle + ' ' + getComputedStyle(b).outlineWidth);
    assert(/solid 3px/.test(ring), 'visible focus ring: ' + ring);
    await p.keyboard.press('Enter');
    await p.waitForFunction(() => window.__said.length === 1);
    assert.equal(await label(p), 'Stop listening', 'the same button now stops');
    assert(await p.isVisible('.ra-pause'), 'Pause shows while reading');
    assert.equal(await p.textContent('.ra-status'), 'Reading this page aloud.');
    assert.equal(await focused(p), 'ra-b ra-main', 'focus stays on the button');
    let s = await said(p);
    assert(/Paratransit/i.test(s[0].text) && s[0].voice === 'English test' && /^en/.test(s[0].lang), 'reads the title in English: ' + JSON.stringify(s[0]));
    const h1lit = await p.evaluate(() => document.querySelector('.ra-now') === document.querySelector('h1'));
    assert(h1lit, 'the title is marked while it is read');
    await p.evaluate(() => window.__endPiece());
    await p.waitForFunction(() => window.__said.length === 2);
    await p.keyboard.press('Tab');
    assert.equal(await focused(p), 'ra-b ra-pause', 'Pause comes next with Tab');
    await p.keyboard.press('Space');
    assert.equal((await p.textContent('.ra-pause')).trim(), 'Resume');
    assert.equal(await label(p), 'Stop listening');
    assert.equal(await p.textContent('.ra-status'), 'Paused.');
    await p.waitForTimeout(150);
    assert.equal((await said(p)).length, 2, 'paused: nothing new is spoken');
    await p.keyboard.press('Enter');
    await p.waitForFunction(() => window.__said.length === 3);
    s = await said(p);
    assert.equal(s[2].text, s[1].text, 'resume starts the same piece again');
    // Esc stops: Pause goes away and focus goes back to the main button
    await p.keyboard.press('Escape');
    assert.equal(await label(p), 'Listen to this page');
    assert(await p.isHidden('.ra-pause'));
    assert.equal(await focused(p), 'ra-b ra-main', 'focus kept on the control after Esc');
    assert.equal(await p.textContent('.ra-status'), 'Stopped.');
    assert.equal(await p.locator('.ra-now').count(), 0, 'mark cleared');
    // start and stop with the one button
    await p.keyboard.press('Enter');
    await p.waitForFunction(() => window.__said.length === 4);
    await p.keyboard.press('Enter');
    assert.equal(await label(p), 'Listen to this page', 'the main button stops');
    assert.equal(await p.textContent('.ra-status'), 'Stopped.');
    await p.waitForTimeout(150);
    assert.equal((await said(p)).length, 4, 'stopped: nothing more is spoken');
    // leaving the page stops it
    await p.keyboard.press('Enter');
    await p.waitForFunction(() => window.__said.length === 5);
    await p.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })));
    assert.equal(await label(p), 'Listen to this page', 'pagehide stops');
    assert.deepEqual(p.errs, []);

    // the whole page, start to finish: no menus, footer, screen-reader-only text or map; ends with "Finished reading."
    p = await open(ctx, 'able-accounts.html');
    const pieces = await p.evaluate(() => window.ReadAloud.pieces().map((x) => ({ text: x.text, inNav: !!x.el.closest('nav,footer') })));
    const text = pieces.map((x) => x.text).join(' | ');
    assert(pieces.length > 30 && !pieces.some((x) => x.inNav), 'content only');
    // links into a new tab carry " (new tab)" for screen readers only, in a 1-pixel box
    const srOnly = await p.$$eval('main .vh', (vs) => vs.map((v) => v.parentElement.textContent.replace(/\s+/g, ' ').trim()));
    assert(srOnly.length > 5, 'page has screen-reader-only text');
    for (const s of srOnly) assert(!text.replace(/\s+/g, ' ').includes(s), 'screen-reader-only text is not read: ' + s);
    assert(!/More free guides|Created and maintained/.test(text), 'footer not read');
    await p.click('.ra-main');
    for (let i = 0; i < pieces.length; i++) {
      await p.waitForFunction((n) => window.__said.length === n, i + 1);
      await p.evaluate(() => window.__endPiece());
    }
    await p.waitForFunction(() => document.querySelector('.ra-status').textContent === 'Finished reading.');
    assert.equal(await label(p), 'Listen to this page');
    assert.deepEqual((await said(p)).map((x) => x.text), pieces.map((x) => x.text), 'spoken in page order, each piece once');

    // follows along, but leaves a reader who scrolled away where they are
    p = await open(ctx, 'blind-low-vision.html');
    await p.click('.ra-main');
    let n = 1;
    const y0 = await p.evaluate(() => scrollY);
    while ((await p.evaluate(() => scrollY)) === y0 && n < 400) {
      await p.waitForFunction((k) => window.__said.length === k, n);
      await p.evaluate(() => window.__endPiece());
      n++;
    }
    assert(n < 400, 'the page scrolls to follow the reading');
    // the site sets html{scroll-behavior:smooth}, so scroll the reader away instantly and let any follow-along
    // scroll finish before reading where they landed; reading scrollY mid-animation made this check flaky
    await p.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
    await p.evaluate(async () => {
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      for (let a = -1, i = 0; scrollY !== a && i < 60; i++) { a = scrollY; await frame(); }
    });
    const yAway = await p.evaluate(() => scrollY);
    for (let k = 0; k < 5; k++) { await p.waitForFunction((m) => window.__said.length === m, n); await p.evaluate(() => window.__endPiece()); n++; }
    assert.equal(await p.evaluate(() => scrollY), yAway, 'no jumping back after the reader scrolled away');
    await p.click('.ra-main');
    assert.equal(await label(p), 'Listen to this page');

    // Spanish
    p = await open(ctx, 'equipo-medico-gratis.html');
    assert.equal(await label(p), 'Escuchar esta página');
    await p.click('.ra-main');
    assert.equal(await label(p), 'Dejar de escuchar');
    assert.equal((await p.textContent('.ra-pause')).trim(), 'Pausar');
    await p.waitForFunction(() => window.__said.length === 1);
    s = await said(p);
    assert(s[0].lang === 'es' && s[0].voice === 'Spanish test', 'Spanish voice: ' + JSON.stringify(s[0]));
    assert.equal(await p.textContent('.ra-status'), 'Leyendo la página en voz alta.');

    // field comments switch, still under the opening and still working
    p = await open(ctx, 'paratransit.html');
    await p.waitForSelector('.fc-toggle');
    assert.deepEqual(await p.evaluate(() => { const o = []; for (let e = document.querySelector('h1'); e && o.length < 4; e = e.nextElementSibling) o.push(e.className || e.tagName); return o; }), ['H1', 'ra', 'lede', 'fc-bar']);
    await p.click('.fc-toggle');
    assert(await p.isVisible('.fc-note'));
    assert(await p.evaluate(() => window.ReadAloud.pieces().some((x) => x.el.closest('.fc-note'))), 'comments are read once they are switched on');

    // reduced motion: no fade on the marked piece; with motion allowed there is one
    const calm = await browser.newContext({ reducedMotion: 'reduce' });
    p = await open(calm, 'paratransit.html');
    await p.click('.ra-main');
    await p.waitForSelector('.ra-now');
    assert.equal(await p.$eval('.ra-now', (e) => getComputedStyle(e).transitionDuration), '0s', 'no transition with reduced motion');
    p = await open(ctx, 'paratransit.html');
    await p.click('.ra-main');
    await p.waitForSelector('.ra-now');
    assert.notEqual(await p.$eval('.ra-now', (e) => getComputedStyle(e).transitionDuration), '0s');

    // phones: fits 320 pixels, light and dark
    for (const scheme of ['light', 'dark']) {
      const phone = await browser.newContext({ viewport: { width: 320, height: 640 }, colorScheme: scheme });
      for (const pg of ['index.html', 'states/ohio.html', 'mobility-rights.html', 'disability-advocacy.html', 'countries/canada.html', 'espanol.html']) {
        p = await open(phone, pg);
        assert(await p.isVisible('.ra-main'), pg + ' control shows on a phone');
        const c = await p.$eval('.ra-main', (b) => [getComputedStyle(b).color, getComputedStyle(b).backgroundColor]);
        assert.deepEqual(c, ['rgb(27, 42, 74)', 'rgb(255, 255, 255)'], pg + ' button colors (navy on white, 14:1)');
        await p.click('.ra-main');
        assert(await p.isVisible('.ra-pause'));
        const over = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        assert(over <= 0, pg + ' at 320 px scrolls sideways by ' + over);
        assert.deepEqual(p.errs, [], pg);
      }
      await phone.close();
    }

    // print: the control is left off paper
    p = await open(ctx, 'paratransit.html');
    await p.emulateMedia({ media: 'print' });
    assert(await p.isHidden('.ra'), 'not printed');

    // the 404 page has no control
    p = await open(ctx, '404.html');
    assert.equal(await p.locator('.ra').count(), 0, 'no control on the 404 page');

    // no speech in this browser, no voice installed, or no JavaScript: the control stays hidden and the page is unchanged
    const mute = await browser.newContext();
    await mute.addInitScript(() => { Object.defineProperty(window, 'speechSynthesis', { configurable: true, get: () => undefined }); });
    p = await open(mute, 'paratransit.html', false);
    assert(await p.isHidden('.ra'), 'hidden without speech');
    assert.deepEqual(p.errs, [], 'no errors without speech');
    const novoice = await browser.newContext();
    await novoice.addInitScript(() => { window.__noVoices = true; });
    p = await open(novoice, 'paratransit.html');
    await p.waitForTimeout(3300); // past the last look for a voice
    assert(await p.isHidden('.ra'), 'hidden while the browser has no voice');
    await p.evaluate(() => window.__voicesArrive());
    assert(await p.isVisible('.ra-main'), 'shown when a voice loads');
    const ns = await browser.newContext({ javaScriptEnabled: false });
    p = await open(ns, 'paratransit.html', false);
    assert(await p.isHidden('.ra'), 'hidden without JavaScript');

    console.log('PASS read aloud browser: keyboard start and stop with one button, Pause and Resume, Esc and leaving the page stop, focus kept, status messages, title marked, whole page read in order without menus, footer or screen-reader-only text, follows along without yanking, Spanish voice, field comments switch kept, reduced motion, 320 px phones in light and dark, print, no control on the 404 page, hidden without speech, without a voice (until one loads) and without JavaScript.');
  } finally { await browser.close(); server.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
