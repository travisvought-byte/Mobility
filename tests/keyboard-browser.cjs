// Keyboard use and target size in a real browser (December 8, 2026).
// Keyboard: on the home page, Tab reaches the skip link, every main menu link in order, then every "I'm here as" link
// in order and the sister-guides switch; the sister links stay out of the Tab order until the switch is opened with
// Enter, then follow it in order, and Space closes it again. On a phone the menu folds behind one Menu button that
// opens with Enter or Space, lets Tab walk its links and closes with Esc, putting focus back on the button. The Spanish
// pages' menu is reached in order too, and pages that fill in a result on load (the route finder, the message builder,
// Local help, the handout) still start Tab at the skip link. Every stop shows a focus ring. The map's outlines are not
// Tab stops (the same states and counties are in the list beside the map); the map itself is one stop.
// Target size (WCAG 2.2, 2.5.8): on the axe sample (home, Local help, a state, a country, a topic guide and Spanish
// pages), at 1280 and 320 px, every link, button, switch and form control is at least 24 by 24 px or has room around
// it: a 24 px circle on its center touches no other target or another small target's circle. Links inside a line of
// text are exempt, as 2.5.8 allows, and so are the map's outlines, whose states and counties are also in the list
// beside the map (the "equivalent" exception).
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

// what has focus, and whether it shows a ring
const here = (p) => p.evaluate(() => {
  const e = document.activeElement, s = getComputedStyle(e);
  return { tag: e.tagName, href: e.getAttribute('href'), text: (e.textContent || '').trim().replace(/\s+/g, ' '),
    cls: e.className && e.className.baseVal === undefined ? e.className : '',
    ring: (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2) || /\d+px \d+px 0px [2-9]/.test(s.boxShadow),
    shown: e.getBoundingClientRect().width > 0 && e.getBoundingClientRect().height > 0 };
});
async function tab(p, shift) {
  await p.keyboard.press(shift ? 'Shift+Tab' : 'Tab');
  const h = await here(p);
  assert(h.shown, 'focus lands on something on screen: ' + JSON.stringify(h));
  assert(h.ring, 'focus ring shows on ' + JSON.stringify(h));
  return h;
}

// Every target on the page that is too small and too close to another, per 2.5.8.
const SMALL = () => {
  const SEL = 'a[href], button, summary, input:not([type=hidden]), select, textarea, [role=button], [role=link], [tabindex]:not([tabindex^="-"])';
  const seen = (e) => {
    if (e.closest('[hidden], [aria-hidden="true"], details:not([open]) > :not(summary)')) return false;
    const s = getComputedStyle(e), r = e.getBoundingClientRect();
    return s.visibility !== 'hidden' && s.display !== 'none' && r.width > 0 && r.height > 0;
  };
  // a link inside a line of text: displayed inline, with other words in the same block
  const inText = (e) => {
    if (getComputedStyle(e).display !== 'inline') return false;
    let b = e.parentElement;
    while (b && getComputedStyle(b).display === 'inline') b = b.parentElement;
    return !!b && b.textContent.replace(/\s+/g, ' ').trim().length > e.textContent.replace(/\s+/g, ' ').trim().length + 1;
  };
  const all = [...document.querySelectorAll(SEL)].filter(seen).filter((e) => !e.closest('.leaflet-pane'))
    .filter((e, i, a) => !a.some((o) => o !== e && o.contains(e) && o.matches('a[href], button, summary'))); // a control's own parts
  const box = (e) => e.getBoundingClientRect();
  const small = all.filter((e) => !inText(e) && (box(e).width < 23.5 || box(e).height < 23.5));
  const dist = (x, y, r) => Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));
  const out = [];
  for (const e of small) {
    const r = box(e), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const hit = all.find((o) => {
      if (o === e || o.contains(e) || e.contains(o)) return false;
      const q = box(o);
      if (dist(cx, cy, q) < 12) return true; // the circle touches another target
      return small.includes(o) && Math.hypot(cx - (q.left + q.width / 2), cy - (q.top + q.height / 2)) < 24; // two circles touch
    });
    if (hit) out.push((e.getAttribute('href') || e.tagName) + ' "' + e.textContent.trim().slice(0, 30) + '" ' + Math.round(r.width) + 'x' + Math.round(r.height)
      + ' near ' + (hit.getAttribute('href') || hit.tagName) + ' "' + hit.textContent.trim().slice(0, 30) + '"');
  }
  return { checked: all.length, small: small.length, out };
};

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port + '/';
  const browser = await chromium.launch({ headless: true, ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) });
  const errs = [];
  const open = async (ctx, pg) => {
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(pg + ': ' + e.message));
    await p.goto(base + pg);
    await p.waitForLoadState('networkidle');
    return p;
  };
  const context = async (width) => {
    const ctx = await browser.newContext({ viewport: { width, height: 900 } });
    await ctx.route('**/*', (r) => (r.request().url().startsWith(base) ? r.continue() : r.abort())); // only this site's files
    return ctx;
  };
  let targets = 0, smallOk = 0, stops = 0;
  try {
    // ---- desktop: menu, then the chooser ----
    const desk = await context(1280);
    let p = await open(desk, 'index.html');
    const menu = await p.$$eval('#site-nav > a', (as) => as.map((a) => a.getAttribute('href')));
    const mine = await p.$$eval('.iam > ul a', (as) => as.map((a) => a.getAttribute('href')));
    const sister = await p.$$eval('.iam-more a', (as) => as.map((a) => a.getAttribute('href')));
    assert(menu.length >= 10 && mine.length >= 10 && sister.length >= 10, 'menu, chooser and sister guides found');
    assert(await p.isHidden('#site-nav .navtoggle'), 'no Menu button on a desktop');
    let h = await tab(p);
    assert.equal(h.href, '#main', 'the skip link comes first');
    for (const href of menu) { h = await tab(p); stops++; assert.equal(h.href, href, 'menu link in order'); }
    // then the page's first action, then the chooser
    do { h = await tab(p); stops++; } while (!mine.includes(h.href) && stops < 60);
    assert.equal(h.href, mine[0], 'the chooser starts with its first link');
    for (const href of mine.slice(1)) { h = await tab(p); stops++; assert.equal(h.href, href, 'chooser link in order'); }
    h = await tab(p); stops++;
    assert.equal(h.tag, 'SUMMARY', 'the sister-guides switch follows the chooser');
    assert(/sister sites/.test(h.text));
    assert.equal(await p.$eval('.iam-more', (d) => d.open), false, 'closed at first');
    h = await tab(p);
    assert(!sister.includes(h.href), 'closed: the sister links are not Tab stops');
    h = await tab(p, true);
    assert.equal(h.tag, 'SUMMARY', 'Shift+Tab goes back to the switch');
    await p.keyboard.press('Enter');
    assert.equal(await p.$eval('.iam-more', (d) => d.open), true, 'Enter opens it');
    for (const href of sister) { h = await tab(p); stops++; assert.equal(h.href, href, 'sister link in order'); }
    for (let i = 0; i < sister.length; i++) await p.keyboard.press('Shift+Tab');
    assert.equal((await here(p)).tag, 'SUMMARY');
    await p.keyboard.press('Space');
    assert.equal(await p.$eval('.iam-more', (d) => d.open), false, 'Space closes it');
    // a chooser link opens with Enter
    await p.focus('.iam > ul a');
    await Promise.all([p.waitForNavigation(), p.keyboard.press('Enter')]);
    assert(p.url().endsWith(mine[0]), 'Enter follows a chooser link');
    await p.close();

    // the map: one Tab stop, not one per outline
    for (const pg of ['index.html', 'local-help.html?state=OH']) {
      p = await open(desk, pg);
      await p.waitForFunction(() => document.querySelectorAll('.leaflet-overlay-pane path').length > 20, null, { timeout: 15000 });
      const n = await p.$$eval('.leaflet-overlay-pane path', (ps) => ps.filter((x) => x.getAttribute('tabindex') !== '-1').length);
      assert.equal(n, 0, pg + ': map outlines are out of the Tab order');
      await p.focus('.leaflet-container');
      h = await tab(p);
      assert.notEqual(h.tag, 'path', pg + ': Tab moves past the map');
      await p.close();
    }

    // Spanish pages: the menu in order
    for (const pg of ['espanol.html', 'paratransito.html']) {
      p = await open(desk, pg);
      const es = await p.$$eval('nav[aria-label="Principal"] a', (as) => as.map((a) => a.getAttribute('href')));
      assert(es.length >= 3, pg + ': Spanish menu found');
      h = await tab(p);
      assert.equal(h.href, '#main', pg + ': skip link first');
      for (const href of es) { h = await tab(p); stops++; assert.equal(h.href, href, pg + ': menu link in order'); }
      await p.close();
    }

    // Pages whose script fills in a result on load still start Tab at the skip link, then the menu, even from a deep link
    // (the route finder used to write #finder into the address on load, which sent the first Tab into the finder).
    for (const pg of ['mobility-rights.html', 'mobility-rights.html?state=OH&barrier=downtime', 'disability-advocacy.html', 'local-help.html?state=OH&county=Franklin', 'handout.html?state=OH']) {
      p = await open(desk, pg);
      await p.waitForTimeout(200);
      const skip = await p.getAttribute('a.skip', 'href'), first = await p.getAttribute('nav[aria-label="Main"] a', 'href');
      h = await tab(p);
      assert.equal(h.href, skip, pg + ': the first Tab reaches the skip link');
      h = await tab(p);
      assert.equal(h.href, first, pg + ': then the menu');
      await p.close();
    }
    p = await open(desk, 'mobility-rights.html?state=OH');
    await p.click('#show-route');
    assert.equal(await p.evaluate(() => document.activeElement.id), 'route-result', 'Show my next step still moves focus to the result');
    assert(p.url().endsWith('#finder'), 'and the address still points at the finder');
    await p.close();
    await desk.close();

    // ---- phone: the Menu button ----
    const phone = await context(320);
    p = await open(phone, 'index.html');
    assert(await p.isHidden('#site-nav > a'), 'links folded away on a phone');
    h = await tab(p);
    assert.equal(h.href, '#main');
    h = await tab(p);
    assert.equal(h.text, 'Menu', 'the Menu button comes next; the folded links are not Tab stops');
    for (const key of ['Enter', 'Space']) {
      await p.keyboard.press(key);
      assert.equal(await p.getAttribute('.navtoggle', 'aria-expanded'), 'true', key + ' opens the menu');
      assert.equal((await here(p)).text, 'Close menu', 'focus stays on the button, which now says Close menu');
      for (const href of menu) { h = await tab(p); stops++; assert.equal(h.href, href, 'phone menu link in order'); }
      await p.keyboard.press('Escape');
      assert.equal(await p.getAttribute('.navtoggle', 'aria-expanded'), 'false', 'Esc closes the menu');
      h = await here(p);
      assert.equal(h.text, 'Menu', 'focus goes back to the Menu button');
      assert(await p.isHidden('#site-nav > a'));
    }
    // past the closed menu, the chooser on a phone
    do { h = await tab(p); } while (h.href !== mine[0] && ++stops < 400);
    assert.equal(h.href, mine[0], 'the chooser is reachable on a phone');
    for (const href of mine.slice(1)) { h = await tab(p); assert.equal(h.href, href); }
    h = await tab(p);
    assert.equal(h.tag, 'SUMMARY');
    await p.keyboard.press('Enter');
    h = await tab(p);
    assert.equal(h.href, sister[0], 'sister links open on a phone too');
    await p.close();
    await phone.close();

    // ---- target size on the axe sample ----
    const SAMPLE = ['index.html', 'local-help.html?state=OH', 'local-help.html?state=OH&county=Franklin&category=ramps_home', 'states/ohio.html',
      'countries/canada.html', 'paratransit.html', 'espanol.html', 'paratransito.html', 'world.html'];
    for (const width of [1280, 320]) {
      const ctx = await context(width);
      for (const pg of SAMPLE) {
        p = await open(ctx, pg);
        await p.waitForTimeout(300);
        if (pg === 'index.html') await p.evaluate(() => { const d = document.querySelector('.iam-more'); if (d) d.open = true; });
        const r = await p.evaluate(SMALL);
        assert.deepEqual(r.out, [], pg + ' at ' + width + ' px: targets under 24 px without room around them');
        targets += r.checked; smallOk += r.small;
        await p.close();
      }
      await ctx.close();
    }
    assert.deepEqual(errs, [], 'no script errors');
  } finally {
    await browser.close();
    server.close();
  }
  console.log('PASS keyboard and targets: Tab walks the skip link, the menu, the "I\'m here as" chooser and its sister-guides switch in order with a focus ring at each of '
    + stops + ' stops; the switch opens with Enter and closes with Space; the phone Menu button opens with Enter or Space and closes with Esc, focus kept; '
    + 'the Spanish menus are in order; the route finder, message builder, Local help and handout start Tab at the skip link even from a deep link; the map is one Tab stop, not one per outline; ' + targets + ' targets on 9 pages at 1280 and 320 px are at least 24 px or spaced ('
    + smallOk + ' small ones, each with room around it).');
})().catch((e) => { console.error(e); process.exit(1); });
