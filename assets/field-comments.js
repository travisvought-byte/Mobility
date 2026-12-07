// Travis's field comments (owner direction, December 7, 2026): short, plain notes on what usually happens, what to
// check and what nobody says, named for the collector's "field comment" on an intelligence report. Off until the
// reader turns them on with the switch under the page title; the choice is remembered in this browser only.
// Nothing is read or sent. Pages without comments are left untouched. Loaded by assets/nav.js.
//
// To add a comment: add an entry to COMMENTS with the page file name ("index.html" for the home page), a title,
// the text, and an official source for any factual claim, then set CHECKED to the day you read the sources.
(function () {
  'use strict';
  if (window.fieldCommentsLoaded) return;
  window.fieldCommentsLoaded = true;

  var LABEL = "Travis's field comments", ONE = "Field comment:", KEY = "mobility-field-comments", CHECKED = "2026-12-07";
  var HOSTS = /^(www\.)?(mobilitytalk\.org|localhost|127\.0\.0\.1|[\w-]+\.github\.io)$/;
  var COMMENTS = [
    {"page": "paratransit.html", "title": "Keep a trip log. Patterns are what get fixed.", "text": "One late pickup is a bad day. Twenty in a month is a pattern, and patterns are what a transit agency and the Federal Transit Administration act on. Keep a simple log: the date, the time you were promised, the time the van came, any trip you were refused, and who you talked to. Rules bar agencies from routinely denying trips or running chronically late, so a written log turns a complaint into evidence.", "sources": [["FTA: ADA paratransit questions and answers", "https://www.transit.dot.gov/regulations-and-guidance/civil-rights-ada/frequently-asked-questions"], ["FTA: file an ADA complaint", "https://www.transit.dot.gov/regulations-and-guidance/civil-rights-ada/file-complaint-fta"]]},
    {"page": "medicaid-waivers.html", "title": "Get on the list now, even if you are not sure you need it yet", "text": "Many waiver programs have more people than slots, and the line moves by date of application. Applying early costs you nothing and can save a year or more of waiting. When you call, ask three questions and write the answers down: the waiver's exact name, whether there is a waiting list, and your place on it. Then ask what help you can get while you wait.", "sources": [["Medicaid.gov: home and community-based services, 1915(c) waivers", "https://www.medicaid.gov/medicaid/home-community-based-services/home-community-based-services-authorities/home-community-based-services-1915c"]]},
    {"page": "social-security-disability.html", "title": "A denial is a step in the process, not the answer", "text": "Most first applications are turned down, and many people who are later approved won at reconsideration or a hearing. You have 60 days to appeal each decision, so mark the date the letter arrived. The case is decided on medical records, so keep every appointment and tell your doctors plainly what you can no longer do in a normal day: how long you can sit, stand, lift or concentrate. Those words in the chart carry more weight than anything you say later.", "sources": [["SSA: request reconsideration", "https://www.ssa.gov/apply/appeal-decision-we-made/request-reconsideration"], ["SSA: request a hearing", "https://www.ssa.gov/apply/appeal-decision-we-made/request-hearing"]]},
    {"page": "free-medical-equipment.html", "title": "Ask the supplier one question before anything ships", "text": "Medicare pays for equipment only with a prescription and only through a supplier enrolled in Medicare. Ask the supplier whether they accept assignment. If they do, they can only charge you the Medicare-approved share; if they do not, they can bill you more. Ask before you sign for the delivery, not after the bill comes.", "sources": [["Medicare: durable medical equipment coverage", "https://www.medicare.gov/coverage/durable-medical-equipment-dme-coverage"]]},
    {"page": "service-animals.html", "title": "Know the two questions, and answer only those", "text": "When it is not obvious what a service dog does, staff at a business may ask only two things: is the dog required because of a disability, and what work or task has it been trained to perform. They may not ask about your diagnosis, ask for papers or a vest, or ask the dog to demonstrate. Answer those two questions calmly and stop there. Housing follows different rules, so read that section before you deal with a landlord.", "sources": [["ADA.gov: service animal questions and answers", "https://www.ada.gov/resources/service-animals-faqs/"]]},
    {"page": "disability-housing.html", "title": "Put every accommodation request in writing and keep a copy", "text": "A request for a reasonable accommodation, like a closer parking space or a ground-floor unit, can be made out loud, but a spoken request leaves no trail. Write it down, date it, keep a copy and note who you gave it to. If the answer is slow or no, that paper is what a fair housing complaint is built on.", "sources": [["HUD: reasonable accommodations and modifications", "https://hud.gov/program_offices/fair_housing_equal_opp/reasonable_accommodations_and_modifications/faqs"], ["HUD: file a fair housing complaint", "https://hud.gov/i_want_to/file_a_fair_housing_discrimination_complaint"]]},
    {"page": "special-education.html", "title": "If it is not in writing, it did not happen", "text": "Ask for an evaluation in a dated letter or email, not at pickup. Federal rules give the school a deadline once you consent, 60 days unless your state sets its own, and that clock runs from paper, not from a hallway conversation. After every meeting, send a short email listing what was agreed. If you disagree with the school's evaluation, you can ask for an independent one at public expense.", "sources": [["IDEA regulations: initial evaluations (34 CFR 300.301)", "https://sites.ed.gov/idea/regs/b/d/300.301"], ["IDEA regulations: independent evaluation (34 CFR 300.502)", "https://sites.ed.gov/idea/regs/b/e/300.502/b/1"]]},
    {"page": "able-accounts.html", "title": "The money in an ABLE account mostly does not count against SSI", "text": "Savings in a bank account over $2,000 can cost someone their SSI. Money in an ABLE account is treated differently: the first $100,000 is not counted for SSI, and the account does not count for Medicaid. If someone is holding money back from saving because of the asset limit, this is usually the first thing to look at. Check the age rule on the account before you open one.", "sources": [["SSA: ABLE accounts and SSI", "https://www.ssa.gov/ssi/spotlights/spot-able.html"], ["IRS: ABLE accounts", "https://www.irs.gov/government-entities/federal-state-local-governments/able-accounts-tax-benefit-for-people-with-disabilities"]]},
    {"page": "paid-family-caregiver.html", "title": "Ask whether the program lets the person choose their own worker", "text": "Many families do not know that some Medicaid programs let the person getting care hire their own worker, often a relative, through self-direction. Front desks answer the question they are asked, so ask by name: is self-directed care available in this waiver, and can a family member be paid? For veterans, the VA caregiver program is a separate door with its own rules.", "sources": [["Medicaid.gov: self-directed services", "https://www.medicaid.gov/medicaid/long-term-services-supports/self-directed-services"], ["VA Caregiver Support Program", "https://www.caregiver.va.gov/"]]}
  ];

  if (!HOSTS.test(location.hostname)) return;
  var here = location.pathname.replace(/^\//, '');
  if (/\.github\.io$/.test(location.hostname)) here = here.replace(/^[^\/]+\//, ''); // project preview: drop the repo name
  if (here === '' || /\/$/.test(here)) here += 'index.html';
  var mine = COMMENTS.filter(function (c) { return here === c.page; });
  if (!mine.length) return;
  var h1 = document.querySelector('main h1') || document.querySelector('h1');
  if (!h1) return;

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  }
  var css = '.fc-bar{margin:12px 0 4px}' +
    '.fc-toggle{display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:8px 16px;background:#fff;color:#1b2a4a;border:2px solid #1b2a4a;border-radius:999px;font:700 16px/1.2 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;cursor:pointer}' +
    '.fc-toggle:hover{background:#eef2f8}.fc-toggle:focus-visible{outline:3px solid #b3261e;outline-offset:3px}' +
    '.fc-state{font-size:13px;padding:2px 8px;border-radius:999px;background:#e8e8e8;color:#1a1a1a;text-transform:uppercase;letter-spacing:.05em}' +
    '.fc-toggle[aria-pressed=true] .fc-state{background:#1b2a4a;color:#fff}' +
    '.fc-note{margin:14px 0;padding:12px 16px;background:#fff;color:#1a1a1a;border:2px solid #1b2a4a;border-left:10px solid #1b2a4a;border-radius:8px;font-size:16px;line-height:1.55;text-align:left}' +
    '.fc-note[hidden]{display:none}.fc-note p{margin:.35em 0;color:#1a1a1a;max-width:none}' +
    '.fc-note .fc-k{font-weight:700;color:#b3261e;text-transform:uppercase;letter-spacing:.06em;font-size:13px}' +
    '.fc-note .fc-t{font-weight:700;font-size:18px;color:#1b2a4a}.fc-note .fc-src{font-size:14px;color:#4a4a4a}.fc-note .fc-src a{color:#1b4f9c}' +
    '.fc-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}' +
    '@media print{.fc-bar{display:none}}@media (forced-colors:active){.fc-note,.fc-toggle{border-color:CanvasText}}';
  var style = el('style');
  style.textContent = css;
  document.head.appendChild(style);

  var bar = el('p', 'fc-bar'), btn = el('button', 'fc-toggle'), live = el('span', 'fc-sr');
  btn.type = 'button';
  btn.setAttribute('aria-pressed', 'false');
  btn.appendChild(el('span', '', LABEL));
  var state = el('span', 'fc-state', 'Off');
  state.setAttribute('aria-hidden', 'true');
  btn.appendChild(state);
  live.setAttribute('role', 'status');
  bar.appendChild(btn);
  bar.appendChild(live);

  var notes = mine.map(function (c, i) {
    var box = el('div', 'fc-note'), id = 'fc-t-' + i;
    box.setAttribute('role', 'note');
    box.setAttribute('aria-labelledby', id);
    box.hidden = true;
    box.appendChild(el('p', 'fc-k', ONE));
    var t = el('p', 'fc-t', c.title);
    t.id = id;
    box.appendChild(t);
    box.appendChild(el('p', '', c.text));
    if (c.sources && c.sources.length) {
      var src = el('p', 'fc-src', 'Sources: ');
      c.sources.forEach(function (s, j) {
        if (j) src.appendChild(document.createTextNode(' · '));
        var a = el('a', '', s[0]);
        a.href = s[1];
        a.rel = 'noopener';
        src.appendChild(a);
      });
      src.appendChild(document.createTextNode('. Checked ' + CHECKED + '.'));
      box.appendChild(src);
    }
    return box;
  });

  // The switch goes under the title (after its lede paragraph, if one follows), the comments right after it. The
  // "Listen to this page" control (assets/read-aloud.js) sits directly under the title, so look past it either way.
  var base = h1.nextElementSibling && h1.nextElementSibling.classList.contains('ra') ? h1.nextElementSibling : h1;
  var anchor = base.nextElementSibling && base.nextElementSibling.tagName === 'P' ? base.nextElementSibling : base;
  anchor.insertAdjacentElement('afterend', bar);
  var after = bar;
  notes.forEach(function (n) { after.insertAdjacentElement('afterend', n); after = n; });

  function saved() { try { return localStorage.getItem(KEY) === 'on'; } catch (e) { return false; } }
  function show(on, say) {
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    state.textContent = on ? 'On' : 'Off';
    notes.forEach(function (n) { n.hidden = !on; });
    if (say) live.textContent = on ? LABEL + ' on: ' + notes.length + ' on this page.' : LABEL + ' off.';
  }
  show(saved(), false);
  btn.addEventListener('click', function () {
    var on = btn.getAttribute('aria-pressed') !== 'true';
    try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (e) { /* private browsing: this page only */ }
    show(on, true);
  });
}());
