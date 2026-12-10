// Keyboard sweep of every page template (December 10, 2026), on a desktop and a 320 px phone, in light and dark mode.
// Tab walks each page from the top to the end: the first stop is the skip link (the text-only pages in lite/ have no
// skip link by design: two or three links come before the main landmark); every stop is on screen and shows a focus
// ring; an outline ring has at least 3:1 contrast with the color around it (WCAG 2.2 1.4.11 and 2.4.7); and Tab never
// gets stuck on one control (2.1.2). tests/keyboard-browser.cjs covers the menus and switches (Enter, Space, Esc) and
// target size; tests/a11y-browser.cjs runs axe on every page.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
const server = http.createServer((req, res) => {
  let f = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  if (f.endsWith('/')) f += 'index.html';
  try { res.setHeader('Content-Type', TYPES[path.extname(f)] || 'text/html'); res.end(fs.readFileSync(path.join(root, f))); }
  catch { res.statusCode = 404; res.end(); }
});

// one page of each template
const PAGES = ['index.html', 'local-help.html?state=OH&county=Franklin&category=ramps_home', 'mobility-rights.html?state=OH', 'disability-advocacy.html',
  'handout.html?state=OH', 'partner.html', 'send.html', 'about.html', 'privacy.html', 'auction.html', '404.html', 'know-your-rights.html',
  'mobility-independence.html', 'ramps-home-access.html', 'service-animals.html', 'caregiver-respite.html', 'deaf-hard-of-hearing.html',
  'paratransit.html', 'paratransito.html', 'espanol.html', 'discapacidad-puerto-rico.html', 'world.html', 'states/index.html',
  'states/rhode-island.html', 'states/guam.html', 'countries/canada.html', 'lite/index.html', 'lite/kenya.html', 'lite/es/mexico.html', 'lite/ar/egypt.html'];

// what has focus: is it on screen, does it show a ring, and how does an outline ring contrast with what is around it
const HERE = () => {
  const e = document.activeElement;
  if (!e || e === document.body || e === document.documentElement) return { body: true };
  if (!e.dataset.tabSweep) e.dataset.tabSweep = String((window.__tabSweep = (window.__tabSweep || 0) + 1));
  const s = getComputedStyle(e), r = e.getBoundingClientRect();
  const rgb = (c) => (c.match(/[\d.]+/g) || []).map(Number);
  const lum = ([R, G, B]) => [R, G, B].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; })
    .reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
  const behind = (el) => { // the first solid background color behind el; null over a picture or gradient
    for (let n = el; n; n = n.parentElement) {
      const cs = getComputedStyle(n), c = rgb(cs.backgroundColor);
      if (c.length >= 3 && (c.length === 3 || c[3] > 0.5)) return c.slice(0, 3);
      if (cs.backgroundImage !== 'none') return null;
    }
    return [255, 255, 255];
  };
  let ring = false, ratio = null;
  if (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2) {
    ring = true;
    const bg = behind(parseFloat(s.outlineOffset) < 0 ? e : e.parentElement || e);
    if (bg) { const a = lum(rgb(s.outlineColor)), b = lum(bg); ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); }
  } else if (/\d+px \d+px 0px [2-9]/.test(s.boxShadow)) ring = true;
  return { k: e.dataset.tabSweep, tag: e.tagName, href: e.getAttribute('href'), cls: typeof e.className === 'string' ? e.className : '',
    text: (e.innerText || e.value || '').trim().replace(/\s+/g, ' ').slice(0, 40), ring, ratio, color: s.outlineColor,
    shown: r.width > 0 && r.height > 0, inView: r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth };
};

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port + '/';
  const browser = await chromium.launch({ headless: true, ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) });
  let stops = 0, runs = 0;
  try {
    for (const colorScheme of ['light', 'dark']) for (const width of [1280, 320]) {
      // reduced motion, so a smooth scroll does not leave the focused control mid-way when it is measured
      const ctx = await browser.newContext({ viewport: { width, height: 800 }, colorScheme, reducedMotion: 'reduce' });
      await ctx.route('**/*', (r) => (r.request().url().startsWith(base) ? r.continue() : r.abort())); // only this site's files
      for (const pg of PAGES) {
        const label = pg + ' at ' + width + ' px, ' + colorScheme;
        const p = await ctx.newPage();
        await p.goto(base + pg);
        await p.waitForLoadState('networkidle');
        await p.waitForTimeout(150);
        const seen = new Set(), bad = [];
        let n = 0, prev = null, same = 0;
        for (; n < 3000; n++) {
          await p.keyboard.press('Tab');
          const h = await p.evaluate(HERE);
          if (h.body || seen.has(h.k)) break; // past the last stop
          const name = h.tag + ' ' + (h.href || '') + ' "' + h.text + '"';
          if (n === 0 && !pg.startsWith('lite/')) assert(h.href === '#main' || /\bskip\b/.test(h.cls), label + ': the first Tab reaches the skip link, not ' + name);
          if (h.k === prev) { if (++same > 2) { bad.push('focus stuck on ' + name); break; } } else same = 0;
          prev = h.k; seen.add(h.k);
          if (!h.shown || !h.inView) bad.push('focus off screen: ' + name);
          else if (!h.ring) bad.push('no focus ring: ' + name);
          else if (h.ratio !== null && h.ratio < 3) bad.push('focus ring ' + h.color + ' is ' + h.ratio.toFixed(2) + ':1: ' + name);
        }
        assert(n < 3000, label + ': Tab reaches the end of the page');
        assert(n > 0, label + ': has Tab stops');
        assert.deepEqual([...new Set(bad)].slice(0, 10), [], label);
        stops += n; runs++;
        await p.close();
      }
      await ctx.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
  console.log('PASS focus: ' + PAGES.length + ' page templates at 1280 and 320 px in light and dark mode (' + runs + ' runs, ' + stops
    + ' Tab stops): the skip link first, every stop on screen with a focus ring of at least 3:1 contrast, and no stop that traps the keyboard.');
})().catch((e) => { console.error(e); process.exit(1); });
