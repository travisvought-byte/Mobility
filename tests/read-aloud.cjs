// "Listen to this page": every page with <main id="main"> (not the 404 page or the text-only pages) has the read-aloud
// control written right under its title, hidden, and loads the script once. The script shows the control only when
// the browser has a voice; one button starts and stops, a Pause button pauses and resumes, Esc and leaving the page
// stop. It reads the title and the main content but never the menus, the footer, forms, maps or hidden text, keeps
// pieces short, speaks Spanish pages in Spanish, and leaves Travis's field comments switch under the page opening.
// Browser behavior (keyboard, focus, reduced motion, phones) is in tests/read-aloud-browser.cjs.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');

const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const code = read('assets/read-aloud.js');
const fcCode = read('assets/field-comments.js');

// ---------- every page with <main id="main"> carries the control under its title and the script once; the 404 page none
const pages = [];
for (const dir of ['', 'states/', 'countries/']) for (const f of fs.readdirSync(path.join(root, dir))) if (f.endsWith('.html') && !/^google[0-9a-f]+\.html$/.test(f)) pages.push(dir + f);
const sitemap = [...read('sitemap.xml').matchAll(/<loc>https:\/\/mobilitytalk\.org\/([^<]*)<\/loc>/g)].map((m) => m[1] || 'index.html').map((p) => (p.endsWith('/') ? p + 'index.html' : p));
let withControl = 0;
for (const f of pages) {
  const t = read(f);
  const pre = f.includes('/') ? '../' : '';
  const want = f !== '404.html' && t.includes('<main id="main"');
  if (sitemap.includes(f)) assert(t.includes('<main id="main"'), f + ' (in the sitemap) has <main id="main">');
  const tags = t.match(/<script[^>]*read-aloud\.js[^>]*><\/script>/g) || [];
  const bars = t.match(/<!--ra--><div class="ra"[^>]*>/g) || [];
  if (!want) { assert.equal(tags.length + bars.length, 0, f + ' has no read-aloud control'); continue; }
  withControl++;
  assert.equal(tags.length, 1, f + ' loads the read-aloud script once');
  assert.equal(tags[0], `<script src="${pre}assets/read-aloud.js" defer></script>`, f + ' read-aloud path');
  assert(t.indexOf(tags[0]) > t.indexOf('</main>'), f + ' script at the end of the page');
  assert.equal(bars.length, 1, f + ' has one control');
  assert(/<\/h1><!--ra--><div class="ra" role="group" aria-label="[^"]+" hidden>/.test(t), f + ' control written hidden right under the title');
}
assert(withControl >= 267, 'every page with main content has the control: ' + withControl);
assert(!read('404.html').includes('read-aloud'), 'the 404 page has none');
const lite = [];
(function walk(dir) {
  for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    if (e.isDirectory()) walk(dir + '/' + e.name);
    else if (e.name.endsWith('.html')) lite.push(dir + '/' + e.name);
  }
})('lite');
for (const f of lite) assert(!read(f).includes('read-aloud'), f + ' stays script-free');

// ---------- the control, in a page with a stand-in speech engine
const VOICES = [{ name: 'English test', lang: 'en-US', default: true, localService: true }, { name: 'Spanish test', lang: 'es-MX', localService: true }];
function load(file, url, { speech = true, order = ['ra'], voices = VOICES } = {}) {
  const html = read(file).replace(/<script[\s\S]*?<\/script>/g, '');
  const dom = new JSDOM(html, { url, runScripts: 'outside-only', pretendToBeVisual: true });
  const w = dom.window;
  w.spoken = [];
  if (speech) {
    const heard = [];
    const synth = {
      voices,
      getVoices() { return this.voices; },
      addEventListener(type, fn) { if (type === 'voiceschanged') heard.push(fn); },
      voicesArrive(list) { this.voices = list; heard.forEach((fn) => fn()); },
      speak(u) { w.spoken.push(u); this.current = u; },
      cancel() { this.current = null; },
      pause() {}, resume() {},
    };
    w.speechSynthesis = synth;
    w.SpeechSynthesisUtterance = function (text) { this.text = text; };
  }
  for (const s of order) w.eval(s === 'ra' ? code : fcCode);
  return w;
}

let w = load('index.html', 'https://mobilitytalk.org/');
let d = w.document;
const bar = d.querySelector('.ra');
assert(bar, 'control on the home page');
assert.equal(d.querySelectorAll('.ra').length, 1, 'one control');
assert.equal(bar.previousElementSibling, d.querySelector('h1'), 'control sits right under the title');
assert.equal(bar.getAttribute('role'), 'group');
assert(!bar.hidden, 'shown once the browser has a voice');
const play = bar.querySelector('button.ra-main'), hold = bar.querySelector('button.ra-pause'), status = bar.querySelector('[role=status]');
assert.equal(play.type, 'button');
assert.equal(play.textContent.trim(), 'Listen to this page', 'button names what it does');
assert(hold.hidden, 'Pause shows only while reading');
assert.equal(status.textContent, '', 'silent until used');
assert(bar.querySelectorAll('svg').length && [...bar.querySelectorAll('svg')].every((s) => s.getAttribute('aria-hidden') === 'true'), 'icons are hidden from screen readers');
assert.equal(w.spoken.length, 0, 'nothing plays on its own');

// what it reads
const parts = w.ReadAloud.pieces();
const all = parts.map((p) => p.text).join(' | ');
assert(parts.length > 20, 'home page has plenty to read');
assert(/^Keep moving\. ?Find your next step\.?$/.test(parts[0].text.replace(/\s+/g, ' ')), 'reads the title first: ' + parts[0].text);
assert(parts[1].text.startsWith('Wheelchair broken?'), 'then the opening');
assert(parts.every((p) => !p.el.closest('nav, footer, .skip, button, select')), 'nothing from menus, the footer, the skip link or controls');
assert(!/Skip to main content/.test(all), 'the skip link is not read');
assert(!/I’m here as|Hablo español/.test(all), 'the "I\'m here as" menu is not read');
assert(!/More free guides|Created and maintained/.test(all), 'the footer is not read');
assert(!/Everything in one state|States and D\.C\.|U\.S\. territories/.test(all), 'the map section and its list of states are not read');
assert(!/Listen to this page/.test(all), 'the control does not read itself');
assert(!/Your state|What is in the way\?/.test(all), 'forms and form labels are not read (the next-step finder and the state picker on the home page)');
assert(parts.every((p) => p.text.length <= 190), 'pieces stay short');
assert(parts.every((p) => p.lang === 'en'), 'English page reads in English');

// hidden things are skipped
w = load('local-help.html', 'https://mobilitytalk.org/local-help.html');
d = w.document;
const lp = w.ReadAloud.pieces().map((p) => p.text).join(' | ');
assert(/Find a program near you/.test(lp), 'local help title read');
assert(!/Map of resources/.test(lp), 'the hidden map section is not read');
assert(!/FEATURED IN WASHINGTON/.test(lp), 'the hidden Washington block is not read');
assert(!/This directory needs JavaScript/.test(lp), 'noscript text is not read');
assert(!/Alabama Alaska/.test(lp), 'menu options are not read');
assert(!/Clear filters|Copy link to this list/.test(lp), 'buttons are not read');
assert(!/1\. Choose your state|State or territory|Narrow it down/.test(lp), 'the search form is not read');
d.querySelector('#statemap').hidden = false;
assert(!/Map of resources/.test(w.ReadAloud.pieces().map((p) => p.text).join(' ')), 'the map is not read even when it shows');
d.querySelector('#featured-state-wa').hidden = false;
assert(/FEATURED IN WASHINGTON/.test(w.ReadAloud.pieces().map((p) => p.text).join(' ')), 'shown again, read again');

// long paragraphs are split between sentences
w = load('blind-low-vision.html', 'https://mobilitytalk.org/blind-low-vision.html');
const bp = w.ReadAloud.pieces();
assert(bp.length > 200 && bp.every((p) => p.text.length <= 190 && p.text.trim() === p.text && p.text), 'long guide in short pieces');

// starting, pausing and stopping: one button starts and stops, Pause pauses and resumes, Esc and leaving the page stop
w = load('paratransit.html', 'https://mobilitytalk.org/paratransit.html');
d = w.document;
const pb = d.querySelector('.ra-main'), hb = d.querySelector('.ra-pause');
const st = () => d.querySelector('.ra [role=status]').textContent;
pb.click();
assert.equal(pb.textContent.trim(), 'Stop listening', 'playing: the same button stops');
assert(!hb.hidden && hb.textContent.trim() === 'Pause', 'Pause shows while reading');
assert.equal(st(), 'Reading this page aloud.');
await_(() => w.spoken.length === 1).then(() => {
  assert(/Paratransit/i.test(w.spoken[0].text), 'first piece is the title: ' + w.spoken[0].text);
  assert.equal(w.spoken[0].voice.name, 'English test', 'English voice');
  assert.equal(w.spoken[0].lang, 'en', 'language from <html lang>');
  assert(d.querySelector('.ra-now'), 'the piece being read is marked');
  hb.click();
  assert.equal(hb.textContent.trim(), 'Resume');
  assert.equal(pb.textContent.trim(), 'Stop listening', 'paused: the main button still stops');
  assert.equal(st(), 'Paused.');
  hb.click();
  assert.equal(hb.textContent.trim(), 'Pause', 'resumed');
  pb.click();
  assert.equal(pb.textContent.trim(), 'Listen to this page');
  assert(hb.hidden, 'Pause goes away');
  assert(!d.querySelector('.ra-now'), 'mark cleared');
  assert.equal(st(), 'Stopped.');
  // Esc stops while reading; at other times it does nothing here
  d.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.equal(st(), 'Stopped.', 'Esc when idle changes nothing');
  pb.click();
  return await_(() => w.spoken.length === 2);
}).then(() => {
  d.body.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.equal(pb.textContent.trim(), 'Listen to this page', 'Esc stops');
  assert.equal(st(), 'Stopped.');
  pb.click();
  return await_(() => w.spoken.length === 3);
}).then(() => {
  w.dispatchEvent(new w.Event('pagehide'));
  assert.equal(pb.textContent.trim(), 'Listen to this page', 'leaving the page stops');
  assert(hb.hidden && !d.querySelector('.ra-now'));

  // Spanish
  w = load('espanol.html', 'https://mobilitytalk.org/espanol.html');
  d = w.document;
  assert.equal(d.querySelector('.ra-main').textContent.trim(), 'Escuchar esta página', 'Spanish label');
  assert.equal(d.querySelector('.ra-pause').textContent.trim(), 'Pausar');
  assert.equal(d.querySelector('.ra').getAttribute('aria-label'), 'Escuchar en voz alta');
  const ep = w.ReadAloud.pieces();
  assert(ep[0].lang === 'es', 'Spanish page reads in Spanish');
  const guide = load('equipo-medico-gratis.html', 'https://mobilitytalk.org/equipo-medico-gratis.html').ReadAloud.pieces();
  assert(guide[0].lang === 'es' && guide.some((p) => p.lang === 'en' && p.el.closest('.featured-org')), 'the English featured block on a Spanish guide keeps its English voice');
  d.querySelector('.ra-main').click();
  assert.equal(d.querySelector('.ra-main').textContent.trim(), 'Dejar de escuchar', 'Spanish stop label');
  return await_(() => w.spoken.length === 1).then(() => { assert.equal(w.spoken[0].voice.name, 'Spanish test', 'Spanish voice'); assert.equal(w.spoken[0].lang, 'es', 'language from <html lang>'); });
}).then(() => {
  // no speech in the browser, or no voice installed: the control stays hidden; a voice that loads later shows it
  w = load('index.html', 'https://mobilitytalk.org/', { speech: false });
  assert(w.document.querySelector('.ra').hidden, 'hidden without speech');
  w = load('index.html', 'https://mobilitytalk.org/', { voices: [] });
  assert(w.document.querySelector('.ra').hidden, 'hidden while there is no voice');
  w.speechSynthesis.voicesArrive(VOICES);
  assert(!w.document.querySelector('.ra').hidden, 'shown when a voice loads');

  // Travis's field comments switch stays under the opening, whichever script runs first
  for (const order of [['ra', 'fc'], ['fc', 'ra']]) {
    w = load('paratransit.html', 'https://mobilitytalk.org/paratransit.html', { order });
    d = w.document;
    const h1 = d.querySelector('h1');
    const seq = [];
    for (let n = h1; n && seq.length < 4; n = n.nextElementSibling) seq.push(n.className || n.tagName);
    assert.deepEqual(seq.slice(0, 4), ['H1', 'ra', 'lede', 'fc-bar'], order.join(' then ') + ': ' + seq.join(', '));
    assert(!w.ReadAloud.pieces().some((p) => /Travis's field comments/.test(p.text)), 'the switch is not read');
  }
  console.log(`PASS read aloud: ${withControl} pages with main content have the control under the title (not the 404 page; ${lite.length} text-only pages stay script-free); shown only with a voice; reads the title, opening and main content in short pieces, skips menus, footer, forms, maps, buttons and hidden text; English and Spanish from <html lang>; listen/stop, pause/resume, Esc and leaving the page stop; silent until used; field comments switch kept under the opening.`);
}).catch((e) => { console.error(e); process.exit(1); });

function await_(cond, ms = 2000) {
  const t0 = Date.now();
  return new Promise((res, rej) => {
    (function check() {
      if (cond()) return res();
      if (Date.now() - t0 > ms) return rej(new Error('timed out'));
      setTimeout(check, 10);
    })();
  });
}
