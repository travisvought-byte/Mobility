// Core topic pages a gap review found missing (November 30, 2026): Medicaid waivers, special education (IEP and 504),
// ABLE accounts, ADA paratransit and voting with a disability, plus SSDI and SSI appeals merged into the Social Security
// guide's appeal section. For each new page: every statement and step cites a listed source read on November 30, 2026,
// every phone number shown was read on its source page (and matches the directory record where there is one), the quick
// answers match their FAQ data, headings go in order with decorative icons, there is no crisis box at the top, and the page
// is wired in like the other guides (home page list, state page groups, sitemap, landing copy, related pages, sister guides).
const assert=require('node:assert/strict'),fs=require('node:fs'),{JSDOM}=require('jsdom');
const recs=new Map(JSON.parse(fs.readFileSync('data/local-programs.json','utf8')).records.map(r=>[r.id,r]));
const landing=JSON.parse(fs.readFileSync('data/landing.json','utf8')).pages;
const digits=s=>String(s||'').replace(/\D/g,'').slice(-10);
const text=e=>e.textContent.replace(/\s+/g,' ').trim();
const open=[];const doc=f=>{while(open.length)open.pop().close();const w=new JSDOM(fs.readFileSync(f,'utf8')).window;open.push(w);return w.document;};
const CHECKED='2026-11-30',LABEL='November 30, 2026';
// the state page group each new page is linked from, and the official sites its sources must come from
const PAGES={'medicaid-waivers':{groups:['benefits'],hosts:/^(www\.)?medicaid\.gov$/},
 'special-education':{groups:['children'],hosts:/^(www\.|sites\.)?ed\.gov$|^www\.parentcenterhub\.org$/},
 'able-accounts':{groups:['benefits'],hosts:/^www\.(irs|ssa)\.gov$|^www\.ablenrc\.org$/},
 'paratransit':{groups:['transportation'],hosts:/^www\.transit\.dot\.gov$/},
 'voting-disability':{groups:['rights_legal'],hosts:/^(www\.)?(vote|ada|eac)\.gov$/}};
const home=doc('index.html'),homeLinks=[...home.querySelectorAll('ul.guidegrid a')].map(a=>a.getAttribute('href'));
const sitemap=fs.readFileSync('sitemap.xml','utf8');
const states=fs.readdirSync('states').filter(f=>f.endsWith('.html')&&f!=='index.html');
const summary=[];
for(const [slug,want] of Object.entries(PAGES)){
 const F=slug+'.html',data=JSON.parse(fs.readFileSync('data/'+slug+'.json','utf8')),html=fs.readFileSync(F,'utf8'),d=doc(F);
 assert.equal(data.page,F);assert.equal(data.checked_on,CHECKED,F+' checked date');assert.equal(data.checked_label,LABEL,F+' checked label');
 assert.equal(d.documentElement.lang,'en',F+' language');
 assert.equal(d.querySelectorAll('h1').length,1,F+' one h1');assert.equal(text(d.querySelector('h1')),data.h1,F+' heading');
 assert(d.title.length>30&&d.title.length<=100,F+' title length '+d.title.length);
 const desc=d.querySelector('meta[name=description]').content;assert(desc.length>=120&&desc.length<=160,F+' description length '+desc.length);
 assert.equal(d.querySelector('link[rel=canonical]').href,'https://mobilitytalk.org/'+F,F+' canonical');
 assert(sitemap.includes('https://mobilitytalk.org/'+F+'</loc>'),F+' in sitemap');
 assert(/<!--gc-->/.test(html)&&/gc\.zgo\.at\/count\.js/.test(html),F+' visit counter');
 assert(d.querySelector('#site-nav button.navtoggle'),F+' shared phone menu');
 assert(d.querySelector('footer a.privacy-link')&&d.querySelector('footer a[href="about.html"]'),F+' shared footer');
 // sister guides by who the reader is: the shared footer line, plus a line in the body where it fits
 const rel=d.querySelector('footer .related');assert(rel,F+' sister guides line');
 for(const h of ['https://guide.vethomeguard.org/','https://www.yogamomtalk.com/','https://ninas-map.com/'])assert(rel.querySelector(`a[href="${h}"]`),F+' footer links '+h);
 assert(d.querySelector('main a[href^="https://guide.vethomeguard.org/"],main a[href^="https://www.yogamomtalk.com/"],main a[href^="https://ninas-map.com/"]'),F+' sends a reader to the sister guide that fits them in the body');
 assert.equal(d.querySelectorAll('.featured-org:not(.featured-org--also)').length,1,F+' features MIF once');
 assert(!d.querySelector('.side-help,.urgent,.crisis-banner')&&d.querySelector('footer a.crisis-link'),F+' no crisis box at the top; the footer links the crisis lines (owner direction 2026-11-28)');
 assert(!/undefined|null<|\[object|Veteran Home Guardians|vethomeguard\.org\/donate|paypal/i.test(html),F+' no template leaks or VHG branding');
 assert.equal(d.querySelector('header .lede').textContent,landing[F].intro,F+' opening from data/landing.json');
 for(const a of d.querySelectorAll('header .hero-actions a'))assert(d.getElementById(a.getAttribute('href').slice(1)),F+' action lands on the page');
 // headings: h1, then h2 sections, never skipping a level; icons are decorative and not focusable
 let last=1;for(const h of d.querySelectorAll('main h1,main h2,main h3,main h4')){const n=+h.tagName[1];assert(n<=last+1,F+' heading order: '+h.tagName+' '+text(h));last=n;}
 for(const s of d.querySelectorAll('svg')){assert.equal(s.getAttribute('aria-hidden'),'true',F+' icon hidden from screen readers');assert.equal(s.getAttribute('focusable'),'false',F+' icon not focusable');}
 for(const img of d.querySelectorAll('img'))assert(img.hasAttribute('alt'),F+' image alt text');
 // link text says where it goes: no bare "click here" or "here", and new-tab links say so
 for(const a of d.querySelectorAll('main a')){const t=(text(a)||[...a.querySelectorAll('img[alt]')].map(i=>i.alt).join(' ')).toLowerCase();assert(t&&!/^(click here|here|link|more)$/.test(t),F+' link text: '+t);}
 for(const a of d.querySelectorAll('a[target="_blank"]'))assert(/noopener/.test(a.getAttribute('rel')||''),F+' new-tab links use noopener');
 for(const a of d.querySelectorAll('a[href^="http:"]'))assert.fail(F+' insecure link '+a.href);
 for(const a of d.querySelectorAll('a[href^="#"]'))if(a.getAttribute('href').length>1)assert(d.getElementById(a.getAttribute('href').slice(1)),F+' anchor '+a.getAttribute('href'));
 for(const a of d.querySelectorAll('main a[href]')){const h=a.getAttribute('href');if(/^(https?:|mailto:|tel:|sms:|#)/.test(h))continue;
  const [file,frag]=h.split('#');const path=file.split('?')[0]||'index.html';assert(fs.existsSync(path),F+' internal link '+h);
  if(frag&&path.endsWith('.html'))assert(new RegExp(`id="${frag}"`).test(fs.readFileSync(path,'utf8')),F+' internal anchor '+h);}
 const allIds=[...d.querySelectorAll('[id]')].map(e=>e.id);assert.equal(new Set(allIds).size,allIds.length,F+' ids are unique');
 assert(/not (medical or )?legal|not legal, tax/.test(d.querySelector('footer').textContent),F+' footer says it is general information');
 // sources: official sites only, every one read on November 30, 2026 (or rechecked since, with that date), listed once, linked, with its page date
 assert(new RegExp('Sources checked '+LABEL+'\\.').test(d.getElementById('checked-line').textContent),F+' checked line under the heading');
 const ids=Object.keys(data.sources);
 for(const id of ids){const li=d.getElementById('src-'+id),s=data.sources[id];assert(li,F+' source listed: '+id);
  const u=new URL(s.url);assert.equal(u.protocol,'https:',F+' secure source '+id);assert(want.hosts.test(u.hostname),F+' '+id+' comes from an official site: '+u.hostname);
  assert(s.checked>=CHECKED&&/^\d{4}-\d\d-\d\d$/.test(s.checked),F+' '+id+' read on the checked date or rechecked since');assert(li.querySelector(`a[href="${s.url}"]`),F+' source link '+id);assert(li.textContent.includes('checked '+s.checked),F+' as-of date '+id);}
 assert.equal(d.querySelectorAll('#sources li').length,ids.length,F+' no extra sources');
 // structured data: breadcrumb, FAQ built from the questions shown on the page
 const lds=[...d.querySelectorAll('script[type="application/ld+json"]')].map(s=>JSON.parse(s.textContent));
 assert(lds.find(x=>x['@type']==='BreadcrumbList'),F+' breadcrumb');
 const faq=lds.find(x=>x['@type']==='FAQPage');assert(faq,F+' FAQ structured data');
 const items=[...d.querySelectorAll('#questions .faq-item')];assert.equal(items.length,data.faq.length,F+' quick answers');assert(items.length>=4,F+' at least four quick answers');
 items.forEach((it,i)=>{assert.equal(text(it.querySelector('h3')),faq.mainEntity[i].name,F+' FAQ question matches the page');
  assert.equal(text(it.querySelector('p')).replace(/\s*(\[\d+\])+$/,''),faq.mainEntity[i].acceptedAnswer.text,F+' FAQ answer matches the page');
  assert.deepEqual([...it.querySelectorAll('a.cite')].map(a=>a.getAttribute('href').slice(5)),data.faq[i].src,F+' answer '+i+' cites its sources');});
 // sections: every statement and step cites exactly its sources; a jump tile and a decorative icon per section
 let points=0,steps=0,cards=0;const phones=new Set();
 for(const s of data.sections){const sec=d.getElementById(s.id);assert(sec,F+' section '+s.id);
  assert.equal(sec.querySelectorAll('h2 svg.hic[aria-hidden="true"]').length,1,F+' '+s.id+' heading icon is decorative');
  assert(d.querySelector(`nav.toc a[href="#${s.id}"]`),F+' '+s.id+' in the jump list');
  const lis=[...sec.querySelectorAll(':scope > ul > li')];assert.equal(lis.length,(s.points||[]).length,F+' '+s.id+' statements');
  (s.points||[]).forEach((p,i)=>{assert.deepEqual([...lis[i].querySelectorAll('a.cite')].map(a=>a.getAttribute('href').slice(5)),p.src,F+' '+s.id+' statement '+i+' cites its sources');points++;});
  const st=[...sec.querySelectorAll(':scope > ol.stepper > li')];assert.equal(st.length,(s.steps||[]).length,F+' '+s.id+' steps');
  if(st.length)assert.equal(sec.querySelector(':scope > ol.stepper').getAttribute('role'),'list',F+' step list keeps its list role');
  (s.steps||[]).forEach((p,i)=>{assert.deepEqual([...st[i].querySelectorAll('a.cite')].map(a=>a.getAttribute('href').slice(5)),p.src,F+' '+s.id+' step '+i+' cites its sources');steps++;});
  if(s.table){const tb=sec.querySelector('table.data'),wrap=tb.closest('.table-wrap');assert.equal(wrap.getAttribute('tabindex'),'0',F+' table scrolls by keyboard on narrow screens');
   assert.equal(tb.querySelectorAll('thead th[scope="col"]').length,s.table.headers.length,F+' column headers');assert.equal(tb.querySelectorAll('tbody th[scope="row"]').length,s.table.rows.length,F+' row headers');}
  for(const c of s.cards||[]){const card=d.getElementById(c.id);assert(card,F+' '+c.id);assert(card.querySelector('a.cite'),F+' '+c.id+' cites a source');cards++;
   for(const l of c.links)assert(card.querySelector(`a[href="${l.href}"]`),F+' '+c.id+' link '+l.href);
   if(c.record)assert(recs.has(c.record),F+' '+c.id+' directory record exists');
   if(c.phone){assert.equal(digits(c.phone),digits(c.phone_on_source),F+' '+c.id+' phone is the one read on the source page');
    assert(card.querySelector(`a[href="tel:${c.phone.replace(/[^0-9+]/g,'')}"]`),F+' '+c.id+' call link');
    assert(card.querySelector(`a.cite[href="#src-${c.phone_src}"]`),F+' '+c.id+' cites the page its phone was read on');
    if(c.record)assert.equal(digits(recs.get(c.record).phone),digits(c.phone),F+' '+c.id+' matches directory record '+c.record);
    phones.add(digits(c.phone));for(const m of String(c.phone_label||'').matchAll(/\d[\d-]{9,}\d/g))phones.add(digits(m[0]));}}}
 for(const m of d.querySelector('main').textContent.matchAll(/\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}/g))assert(phones.has(digits(m[0])),F+' unsourced phone number on the page: '+m[0]);
 for(const a of d.querySelectorAll('a[href^="tel:"]')){const h=a.getAttribute('href');assert(['tel:988','tel:711'].includes(h)||phones.has(digits(h)),F+' call link '+h);}
 // wired in: the home page guides list, every state page that has the matching group, and the topic ad slots
 assert(homeLinks.includes(F),F+' on the home page guides list');
 let linked=0;
 for(const f of states){const sd=doc('states/'+f);let any=false;
  for(const k of want.groups){const g=sd.getElementById(k.replace('_','-'));if(!g)continue;assert(g.querySelector(`a[href="../${F}"]`),f+' links '+F+' from its '+k+' group');any=true;}
  if(any)linked++;}
 assert(linked>=40,F+' linked from '+linked+' state pages');
 summary.push(`${F}: ${points} statements, ${steps} steps, ${cards} cards, ${items.length} quick answers, ${ids.length} sources, linked from ${linked} state pages`);
}
// the facts the gap review asked for, as read on the official pages
{const t=doc('able-accounts.html').querySelector('main').textContent;
 assert(/before age 46/.test(t)&&/Before 2026 the age was 26/.test(t),'ABLE: the 2026 age change from 26 to 46');
 for(const s of ['$20,000','$100,000','$234,000','$596,000'])assert(t.includes(s),'ABLE page shows '+s);
 assert(/Medicaid continues/.test(t),'ABLE page says Medicaid continues above $100,000');}
{const p=doc('paratransit.html'),t=p.querySelector('main').textContent;
 assert(/within 21 days/.test(t)&&/from day 22/.test(t),'paratransit: the 21-day decision rule');assert(/twice the full fare/.test(t),'paratransit: fare cap');
 assert(/three-quarters of a mile/.test(t),'paratransit: service area');assert(/180 days/.test(t),'paratransit: FTA complaint deadline');
 assert(p.querySelector('#apply a[href="local-help.html?category=transportation"]'),'paratransit links the site\'s transit listings');}
{const v=doc('voting-disability.html'),t=v.querySelector('main').textContent;
 assert(/employer/.test(t)&&/union/.test(t),'voting: who cannot be your helper');assert(/32 inches/.test(t)&&/curbside/i.test(t),'voting: access at the polls');
 assert(v.querySelector('a[href="https://vote.gov/guide-to-voting/disability"]')&&v.querySelector('a[href="https://www.eac.gov/voters/register-and-vote-in-your-state"]'),'voting links Vote.gov and the EAC state election office list');}
{const s=doc('special-education.html'),t=s.querySelector('main').textContent;
 assert(/within 60 days of the school getting your consent/.test(t),'special education: the 60-day evaluation rule');
 assert(/1 year/.test(t)&&/2 years/.test(t)&&/180 days/.test(t),'special education: complaint deadlines');
 assert(s.querySelector('#parent-centers a[href="https://www.parentcenterhub.org/find-your-center/"]'),'special education links the federal Parent Center directory');
 const lines=[...s.querySelectorAll('#parent-centers .statelinks li')];assert(lines.length>=56,'a Parent Center line for every state, D.C. and the territories: '+lines.length);
 for(const li of lines){const a=li.querySelector('a');assert(/^states\/[a-z-]+\.html#children$/.test(a.getAttribute('href')),'Parent Center line links its state page: '+text(li));}
 assert(s.querySelector('main a[href="https://www.yogamomtalk.com/help.html#kids-differently"]'),'parents are sent to Yoga Mom Talk');}
{const w=doc('medicaid-waivers.html'),t=w.querySelector('main').textContent;
 assert(/level of care/.test(t)&&/July 1, 2028/.test(t),'waivers: level of care rule and the 1915(c)(11) start date');
 assert(w.querySelector('a[href="https://www.medicaid.gov/medicaid/section-1115-demo/demonstration-and-waiver-list"]')&&w.querySelector('a[href="https://www.medicaid.gov/about-us/where-can-people-get-help-medicaid-chip"]'),'waivers link the official state waiver list and state agency finder');
 assert(w.querySelector('main a[href="https://ninas-map.com/help.html"]')&&w.querySelector('main a[href="https://guide.vethomeguard.org/"]'),'waivers send Native readers and veterans to their sister guides');}
// SSDI and SSI appeals, merged into the Social Security guide (English and Spanish): four levels, 60 days plus 5 for mail
for(const [f,src] of [['social-security-disability.html','data/social-security-disability.json'],['incapacidad-seguro-social.html','data/incapacidad-seguro-social.json']]){
 const g=doc(f),data=JSON.parse(fs.readFileSync(src,'utf8')),ap=g.getElementById('appeal');
 assert.equal(ap.querySelectorAll(':scope > ol.stepper > li').length,4,f+' four appeal levels');
 const t=ap.textContent;for(const s of ['SSA-561','HA-501','HA-520','60','65','10'])assert(t.includes(s),f+' appeal section shows '+s);
 for(const k of ['ssa-appeal-pub','ssa-hearing','ssa-ac','ssa-court'])assert(g.getElementById('src-'+k),f+' lists source '+k);
 assert.equal(data.checked_on,CHECKED,f+' read again on '+CHECKED);}
{const e=JSON.parse(fs.readFileSync('data/social-security-disability.json','utf8'));for(const [k,s] of Object.entries(e.sources))assert.equal(s.checked,CHECKED,'Social Security source '+k+' read again');
 const ss=doc('social-security-disability.html');for(const h of ['able-accounts.html','medicaid-waivers.html'])assert(ss.querySelector(`#related a[href="${h}"]`),'Social Security guide links '+h);}
// related pages link the new guides
{const k=doc('know-your-rights.html');
 assert(k.querySelector('#school a[href="special-education.html"]')&&k.querySelector('#early-intervention a[href="special-education.html"]'),'rights page school and early intervention link special education');
 assert(k.querySelector('#transit a[href="paratransit.html"]'),'rights page transit links paratransit');assert(k.querySelector('#voting a[href="voting-disability.html"]'),'rights page voting links the voting guide');
 assert(k.querySelector('#benefit-denials a[href="medicaid-waivers.html"]'),'rights page benefit denials links Medicaid waivers');}
assert(doc('disability-jobs.html').querySelector('#related a[href="able-accounts.html"]'),'jobs guide links ABLE accounts');
assert(doc('paid-family-caregiver.html').querySelector('#related a[href="medicaid-waivers.html"]')&&doc('home-modifications.html').querySelector('#related a[href="medicaid-waivers.html"]'),'caregiver and home modification guides link Medicaid waivers');
assert(doc('accessible-travel.html').querySelector('#related a[href="paratransit.html"]'),'travel guide links paratransit');
console.log('PASS core topics: '+summary.join('; ')+'. Social Security guide: four appeal levels, 60 days plus 5 for mail, in English and Spanish. Every source official and read on '+LABEL+'.');
