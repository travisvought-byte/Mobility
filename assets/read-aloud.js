// Listen to this page (December 7, 2026; reworked December 8, 2026 on the model of the ocr site's assets/read.js):
// reads the page aloud with the browser's own voice (the Web Speech API). scripts/finalize_pages.py writes the control,
// hidden, right under the title of every page with <main id="main"> (not the 404 page or the text-only pages in lite/);
// this script shows it only once the browser has a voice. One button starts and stops ("Listen to this page" / "Stop
// listening"), a Pause button pauses and resumes while it reads, Esc stops, and leaving the page stops. It reads the
// title, the opening and the main content, a paragraph at a time, in the page's language (<html lang>, and lang on
// any part in another language), and skips menus, the footer, forms, maps, ads and anything hidden on screen.
// Nothing is stored or sent, and nothing plays until the visitor presses the button. Screen reader users already have
// speech: the control never moves focus on its own, makes no sound or announcement until it is used, and adds no
// shortcut but Esc while it reads. tests/read-aloud.cjs and tests/read-aloud-browser.cjs check it.
(function () {
  'use strict';
  if (window.readAloudLoaded) return;
  window.readAloudLoaded = true;
  var synth = window.speechSynthesis;
  if (!synth || typeof window.SpeechSynthesisUtterance !== 'function' || !document.querySelector) return;

  var doc = document.documentElement;
  var es = /^es\b/i.test(doc.lang || '');
  var T = es ? {
    listen: 'Escuchar esta página', stop: 'Dejar de escuchar', pause: 'Pausar', resume: 'Continuar',
    reading: 'Leyendo la página en voz alta.', paused: 'En pausa.', stopped: 'Lectura detenida.', done: 'Fin de la página.',
    failed: 'Este navegador no pudo leer la página en voz alta. Puede que su equipo no tenga una voz instalada.', image: 'Imagen: '
  } : {
    listen: 'Listen to this page', stop: 'Stop listening', pause: 'Pause', resume: 'Resume',
    reading: 'Reading this page aloud.', paused: 'Paused.', stopped: 'Stopped.', done: 'Finished reading.',
    failed: 'This browser could not read the page aloud. Your device may not have a voice installed.', image: 'Picture: '
  };
  var WORDY;
  try { WORDY = new RegExp('[\\p{L}\\p{N}]', 'u'); } catch (e) { WORDY = /[A-Za-z0-9\u00C0-\uFFFF]/; }
  var calm = function () { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); };

  // ---------- what to read
  // Never read: menus, the footer, forms, form controls and their labels, buttons, scripts, pictures drawn in code, maps (the local
  // help map and the home page's map with its list of states), ads and this control.
  var SKIP_TAGS = /^(NAV|FOOTER|FORM|FIELDSET|LABEL|LEGEND|SCRIPT|STYLE|NOSCRIPT|TEMPLATE|BUTTON|SELECT|OPTION|INPUT|TEXTAREA|IFRAME|CANVAS|VIDEO|AUDIO|OBJECT|EMBED|INS|svg|SVG|MATH|DIALOG)$/;
  var SKIP_SEL = '.ra,.fc-bar,.skip,.leaflet-container,.map-wrap,#statemap,.home-map,section[aria-labelledby="map-title"],.ad-slot,' +
    '[role="navigation"],[role="search"],[role="form"],[role="dialog"],[role="alertdialog"]';
  var displayOf = new Map();
  function display(el) {
    if (!displayOf.has(el)) displayOf.set(el, getComputedStyle(el).display);
    return displayOf.get(el);
  }
  // Hidden on screen: the hidden attribute, aria-hidden, not displayed, invisible, or the 1-pixel "for screen readers" box
  function hiddenOnScreen(el) {
    if (el.hidden || el.inert || el.getAttribute('aria-hidden') === 'true') return true;
    // inside a closed "details" box: only its summary shows
    var up = el.parentElement;
    if (up && up.tagName === 'DETAILS' && !up.open && el.tagName !== 'SUMMARY') return true;
    var cs = getComputedStyle(el);
    displayOf.set(el, cs.display);
    if (cs.display === 'none' || cs.visibility === 'hidden' || cs.visibility === 'collapse') return true;
    // not drawn at all (a collapsed section, say); "display: contents" draws its children but has no box of its own
    if (cs.display !== 'contents' && el.checkVisibility && !el.checkVisibility({ visibilityProperty: true })) return true;
    if (cs.position === 'absolute' && el.offsetWidth <= 1 && el.offsetHeight <= 1) return true;
    return false;
  }
  function skip(el) {
    return SKIP_TAGS.test(el.tagName) || (el.matches && el.matches(SKIP_SEL)) || hiddenOnScreen(el);
  }
  // The nearest ancestor that starts its own line: each one is read, and lit up, as one piece.
  function blockOf(node, root) {
    var el = node.nodeType === 1 ? node : node.parentElement;
    while (el && el !== root) {
      var d = display(el);
      if (d && d !== 'inline' && d !== 'contents') return el;
      el = el.parentElement;
    }
    return root;
  }
  function langOf(el) {
    var l = el.closest('[lang]');
    return (l && l.getAttribute('lang')) || doc.lang || 'en';
  }
  // The title and what follows it in the page header (the opening, never the menu), then the main content.
  function roots() {
    var list = [], h1 = document.querySelector('h1'), main = document.querySelector('main');
    if (h1 && !(main && main.contains(h1))) {
      for (var n = h1; n; n = n.nextElementSibling) list.push(n);
    }
    if (main) list.push(main);
    if (!list.length && document.body) list.push(document.body);
    return list;
  }
  function collect() {
    var units = [], cur = null;
    roots().forEach(function (root) {
      if (root.nodeType !== 1 || skip(root)) return;
      var walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
        acceptNode: function (n) {
          if (n.nodeType === 1) return skip(n) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
          return /\S/.test(n.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
        }
      });
      var add = function (node, text) {
        var b = blockOf(node, root);
        if (!cur || cur.el !== b) { cur = { el: b, text: '', lang: langOf(b) }; units.push(cur); }
        cur.text += text;
      };
      var n;
      while ((n = walker.nextNode())) {
        if (n.nodeType === 3) add(n, n.nodeValue);
        else if (n.tagName === 'IMG' && (n.getAttribute('alt') || '').trim()) add(n, ' ' + T.image + n.getAttribute('alt').trim() + '. ');
        else if (n.tagName === 'BR') add(n, ' ');
      }
      cur = null;
    });
    var out = [];
    units.forEach(function (u) {
      var text = u.text.replace(/\s+/g, ' ').trim();
      if (!WORDY.test(text)) return;
      pieces(text).forEach(function (p) { out.push({ el: u.el, text: p, lang: u.lang }); });
    });
    return out;
  }
  // Short pieces keep long pages going: some voices stop after about 15 seconds of one passage. Sentences are joined
  // up to about 180 characters, so a pause falls between sentences, not inside "U.S." or a phone number.
  var MAX = 180;
  function pieces(text) {
    if (text.length <= MAX) return [text];
    var sentences = text.match(/[^.!?;:]+(?:[.!?;:]+["'”’)\]]*\s*|$)/g) || [text], out = [], buf = '';
    sentences.forEach(function (s) {
      while (s.length > MAX) {
        var cut = s.lastIndexOf(', ', MAX);
        if (cut < MAX / 3) cut = s.lastIndexOf(' ', MAX);
        if (cut < MAX / 3) cut = MAX;
        if (buf) { out.push(buf); buf = ''; }
        out.push(s.slice(0, cut + 1));
        s = s.slice(cut + 1);
      }
      if ((buf + s).length > MAX && buf) { out.push(buf); buf = ''; }
      buf += s;
    });
    if (buf) out.push(buf);
    return out.map(function (p) { return p.trim(); }).filter(Boolean);
  }

  // ---------- the voice
  function voiceFor(lang) {
    var vs = synth.getVoices ? synth.getVoices() : [], want = String(lang).toLowerCase().replace('_', '-'), base = want.split('-')[0];
    var exact = [], near = [];
    for (var i = 0; i < vs.length; i++) {
      var l = String(vs[i].lang || '').toLowerCase().replace('_', '-');
      if (l === want) exact.push(vs[i]); else if (l.split('-')[0] === base) near.push(vs[i]);
    }
    var pick = function (list) {
      for (var j = 0; j < list.length; j++) if (list[j]['default']) return list[j];
      for (j = 0; j < list.length; j++) if (list[j].localService) return list[j];
      return list[0] || null;
    };
    return pick(exact) || pick(near);
  }
  if (synth.getVoices) { synth.getVoices(); }

  // ---------- the control: written hidden under the title by scripts/finalize_pages.py
  var bar = document.querySelector('.ra');
  if (!bar) return;
  var play = bar.querySelector('.ra-main'), hold = bar.querySelector('.ra-pause'), status = bar.querySelector('.ra-status');
  if (!play || !hold || !status) return;
  var style = document.createElement('style');
  style.textContent =
    '.ra{display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px;margin:10px 0 14px}.ra[hidden]{display:none}' +
    '.ra button.ra-b{display:inline-flex;align-items:center;gap:8px;min-height:44px;min-width:44px;margin:0;padding:8px 16px;background:#fff;color:#1b2a4a;' +
    'border:2px solid #1b2a4a;border-radius:999px;font:700 16px/1.2 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;cursor:pointer;text-decoration:none;box-shadow:none}' +
    '.ra button.ra-b:hover{background:#eef2f8;text-decoration:underline}' +
    '.ra button.ra-b:focus-visible{outline:3px solid #e7cc88;outline-offset:3px;box-shadow:0 0 0 2px #1b2a4a}' +
    '.ra button[hidden]{display:none}.ra svg{width:16px;height:16px;flex:none;fill:currentColor}' +
    '.ra-status{font-size:15px;line-height:1.3;color:inherit}.ra-status:empty{display:none}' +
    '.ra-now{background:rgba(255,214,0,.22);outline:3px solid #8a6a00;outline-offset:3px;border-radius:4px}' +
    'header .ra-now{background:rgba(231,204,136,.16);outline-color:#e7cc88}' +
    '@media (prefers-color-scheme:dark){.ra-now{outline-color:#f0d58f}}' +
    '@media (prefers-reduced-motion:no-preference){.ra-now{transition:background-color .2s}}' +
    '@media (forced-colors:active){.ra button.ra-b{border-color:ButtonText}.ra-now{outline:3px solid Highlight;background:none}}' +
    '@media print{.ra{display:none}.ra-now{background:none;outline:0}}';
  document.head.appendChild(style);

  var NS = 'http://www.w3.org/2000/svg';
  function glyph(d) {
    var s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path');
    s.setAttribute('viewBox', '0 0 16 16'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false');
    p.setAttribute('d', d); s.appendChild(p);
    return s;
  }
  var PLAY = 'M4 2.5v11l9.5-5.5z', PAUSE = 'M3.5 2.5h3.2v11H3.5zM9.3 2.5h3.2v11H9.3z', STOP = 'M3 3h10v10H3z';
  function label(btn, icon, text) {
    var old = btn.querySelector('svg');
    if (old) btn.removeChild(old);
    btn.insertBefore(glyph(icon), btn.firstChild);
    btn.querySelector('span').textContent = text;
  }

  // Show the control only when the browser has a voice to read with. Voices often load a moment after the page, so
  // look again when the browser says they changed, and a few times after (not every browser says so).
  function voices() { return synth.getVoices ? synth.getVoices().length : 0; }
  function ready() { if (bar.hidden && voices()) bar.hidden = false; }
  ready();
  if (bar.hidden) {
    if (synth.addEventListener) synth.addEventListener('voiceschanged', ready);
    else synth.onvoiceschanged = ready;
    [250, 1000, 3000].forEach(function (ms) { setTimeout(ready, ms); });
  }

  // ---------- reading
  var state = 'idle', queue = [], at = 0, gen = 0, lit = null, utter = null;
  function render() {
    if (state === 'idle') label(play, PLAY, T.listen); else label(play, STOP, T.stop);
    if (state === 'paused') label(hold, PLAY, T.resume); else label(hold, PAUSE, T.pause);
    hold.hidden = state === 'idle';
  }
  function say(msg) { status.textContent = msg; }
  function inView(el) {
    var r = el.getBoundingClientRect(), h = window.innerHeight || doc.clientHeight;
    return r.bottom > 0 && r.top < h;
  }
  function light(el) {
    if (lit === el) return;
    // Follow along only while the reader is following: if they have scrolled away, leave the page where they put it.
    var following = !lit || inView(lit);
    if (lit) lit.classList.remove('ra-now');
    lit = el;
    if (!el) return;
    el.classList.add('ra-now');
    if (following && !inView(el) && el.scrollIntoView) el.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' });
  }
  function speakFrom(i) {
    var my = ++gen;
    if (i >= queue.length) { finish(T.done); return; }
    at = i;
    var piece = queue[i];
    light(piece.el);
    var u = new SpeechSynthesisUtterance(piece.text);
    u.lang = piece.lang;
    var v = voiceFor(piece.lang);
    if (v) u.voice = v;
    u.onend = function () { if (my === gen && state === 'reading') speakFrom(i + 1); };
    u.onerror = function (e) {
      if (my !== gen || state !== 'reading') return;
      if (e && (e.error === 'interrupted' || e.error === 'canceled')) return;
      finish(T.failed);
    };
    utter = u; // a live reference, so the browser does not drop the end event
    synth.speak(u);
  }
  // Some browsers drop a piece spoken the moment after cancel(), so the first piece waits a beat.
  function begin(i) {
    var my = ++gen;
    synth.cancel();
    setTimeout(function () { if (my === gen && state === 'reading') speakFrom(i); }, 60);
  }
  function start() {
    displayOf = new Map();
    queue = collect();
    if (!queue.length) { say(T.done); return; }
    state = 'reading'; render(); say(T.reading);
    begin(0);
  }
  // Pausing cancels and remembers the place: the browsers' own pause and resume are unreliable, and some phones drop
  // the rest of the queue on pause. Resume starts the same piece again.
  function pause() {
    state = 'paused'; gen++; synth.cancel(); render(); say(T.paused);
  }
  function resume() {
    state = 'reading'; render(); say(T.reading);
    begin(at);
  }
  function finish(msg) {
    gen++; state = 'idle'; synth.cancel(); light(null); utter = null;
    var had = document.activeElement === hold;
    render(); say(msg);
    if (had) play.focus(); // the Pause button goes away: keep the keyboard on the control
  }
  play.addEventListener('click', function () {
    if (state === 'idle') start(); else finish(T.stopped);
  });
  hold.addEventListener('click', function () {
    if (state === 'reading') pause(); else if (state === 'paused') resume();
  });
  // Esc stops, from anywhere on the page, but only while it reads or is paused; other uses of Esc still work.
  document.addEventListener('keydown', function (e) {
    if ((e.key === 'Escape' || e.key === 'Esc') && state !== 'idle') finish(T.stopped);
  });
  // Leaving the page stops the voice (some browsers keep speaking after you move on).
  window.addEventListener('pagehide', function () { if (state !== 'idle') finish(''); });
  render();
  window.ReadAloud = { pieces: function () { displayOf = new Map(); return collect(); } };
}());
