// Crisis help sits where it fits (owner direction, November 17, 2026). No page carries a crisis box, banner or side
// note (owner direction, November 28, 2026: pages read as ordinary resource guides that anyone can use). The crisis
// lines stay in the listings (the directory's crisis category, each country's crisis group, the Spanish crisis section),
// and every footer has one plain link to them. Shelter help lives in the housing listings and the Spanish shelter section.
const assert=require('node:assert/strict'),fs=require('node:fs'),{JSDOM}=require('jsdom');
const skip=f=>/^google[0-9a-f]{16}\.html$/.test(f); // Search Console ownership file is not a page
const pages=[...fs.readdirSync('.').filter(f=>f.endsWith('.html')&&!skip(f)),...['states','countries'].flatMap(dir=>fs.readdirSync(dir).filter(f=>f.endsWith('.html')).map(f=>dir+'/'+f))];
assert(pages.length>=230,'expected every root, state and country page, found '+pages.length);
const css=fs.readFileSync('assets/site.css','utf8');
assert(!/\.side-help|\.urgent|\.emergency/.test(css),'no crisis box styles are left in the stylesheet');
let links=0;
for(const f of pages){
 const html=fs.readFileSync(f,'utf8'),d=new JSDOM(html).window.document;
 assert.equal(d.querySelectorAll('.help-now').length,0,f+' carries no every-page help block');
 assert(!html.includes('<!--help-->'),f+' carries no help block marker');
 assert(!d.querySelector('.side-help,aside.urgent,aside.emergency,.urgent,.emergency'),f+' carries no crisis box');
 const a=d.querySelectorAll('footer a.crisis-link');
 if(f==='world.html'){assert.equal(a.length,0,'the worldwide page leaves crisis lines to each country');continue;}
 assert.equal(a.length,1,f+' footer has one crisis lines link');links++;
 const href=a[0].getAttribute('href'),es=d.documentElement.lang==='es';
 if(es)assert(/(^|espanol\.html)#ahora-h$/.test(href)&&a[0].textContent==='Líneas de crisis y seguridad',f+' Spanish footer links the Spanish crisis section');
 else if(f.startsWith('countries/'))assert.equal(href,'#crisis',f+' footer links the country crisis group');
 else assert(/local-help\.html\?(state=[A-Z]{2}&)?category=crisis$/.test(href)&&a[0].textContent==='Crisis and safety lines',f+' footer links the crisis category');
}
// the crisis lines are still listed: the directory's crisis category, each country's crisis group, the Spanish crisis section
const recs=JSON.parse(fs.readFileSync('data/local-programs.json','utf8')).records,byId=new Map(recs.map(r=>[r.id,r]));
assert(recs.some(r=>r.category==='crisis'&&r.phone==='988'),'988 is listed in the crisis category');
for(const f of pages.filter(f=>f.startsWith('countries/'))){const s=new JSDOM(fs.readFileSync(f,'utf8')).window.document.getElementById('crisis');assert(s&&s.querySelector('a[href^="tel:"]')&&/emergency number is/.test(s.textContent),f+' crisis group carries the emergency number and lines');}
{const s=new JSDOM(fs.readFileSync('espanol.html','utf8')).window.document.querySelector('section[aria-labelledby="ahora-h"]');assert(s&&s.querySelector('a[href="tel:988"]'),'Spanish crisis section lists 988');}
// shelter help is in the directory, under housing, where a person looking for it will find it
assert.equal(byId.get('us-988-lifeline').phone,'988');assert.equal(byId.get('us-emergency-shelter').phone,'211');
assert.equal(byId.get('us-homeless-veterans-call-center').phone,'1-877-424-3838');
assert(recs.some(r=>r.state==='US'&&r.category==='housing'),'the housing category holds at least one national record');
// the Spanish page lists both shelter lines as cards, each with the evidence that a page in Spanish sends readers there
{const src=JSON.parse(fs.readFileSync('data/ayuda-espanol.json','utf8')),sec=src.sections.find(s=>s.id==='refugio');
 assert(sec&&src.sections.indexOf(sec)===1,'shelter help comes right after the crisis lines on the Spanish page');
 assert.deepEqual(sec.items.map(i=>i.record),['us-emergency-shelter','us-homeless-veterans-call-center']);
 for(const it of sec.items){assert(/samhsa\.gov\/encuentra-apoyo/.test(it.evidence)&&/2026-11-17/.test(it.evidence),'dated Spanish-language source for '+it.record);assert(/en inglés/.test(it.link_label),'English-only site is labeled for '+it.record);}
 assert(/intérprete/.test(sec.items[1].text),'says to ask for an interpreter where Spanish service is not stated');
 const d=new JSDOM(fs.readFileSync('espanol.html','utf8')).window.document,s=d.querySelector('section[aria-labelledby="refugio-h"]');
 assert(s&&s.querySelector('a[href="tel:211"]')&&s.querySelector('a[href="tel:18774243838"]')&&s.querySelectorAll('article.card').length===2,'Spanish shelter section is on the page');}
console.log('PASS crisis help: no crisis box on any page; '+links+' footers carry one plain crisis lines link; crisis lines stay in the listings; shelter help is in the housing listings and the Spanish shelter section.');
