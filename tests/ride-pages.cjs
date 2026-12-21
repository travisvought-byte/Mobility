// Ride service pages (December 21, 2026): every ride record, every state's ride list and each of Ohio's 88 counties has
// its own page under rides/. Each service page dials only numbers in the data, gives its area, how to book, its source and
// checked date, shows a street address and map link only where data/ride-addresses.json has one (copied from the record's
// own words), carries schema.org data with an address, and is linked from rides.html, the state pages and the sitemap.
const assert=require('node:assert/strict'),fs=require('node:fs'),{JSDOM}=require('jsdom');
const digits=s=>String(s||'').replace(/\D/g,'').slice(-10);
const recs=JSON.parse(fs.readFileSync('data/local-programs.json','utf8')).records;
const byId=new Map(recs.map(r=>[r.id,r]));
const rides=JSON.parse(fs.readFileSync('data/rides.json','utf8'));
const blocks=rides.sections.find(s=>s.ride_lines).ride_lines.states;
const A=JSON.parse(fs.readFileSync('data/ride-addresses.json','utf8')).addresses;
const counties=JSON.parse(fs.readFileSync('data/geo/OH.json','utf8')).counties.map(c=>c.n);
const sitemap=fs.readFileSync('sitemap.xml','utf8');
const slug=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const doc=f=>new JSDOM(fs.readFileSync(f,'utf8')).window.document;
const NOT=new Set(['parking-placard','section-5310']);
const want=recs.filter(r=>r.category==='transportation'&&r.state!=='US'&&!NOT.has(r.family)&&(r.record_status==='official_source_reviewed'||r.state==='OH'));
for(const b of blocks)if(!want.some(r=>r.id===b.record))want.push(byId.get(b.record));
assert(want.length>=390,'at least 390 ride services, not '+want.length);
const files=fs.readdirSync('rides').filter(f=>f.endsWith('.html'));
const checkCommon=(f,d,t)=>{
 assert.equal(d.querySelector('link[rel=canonical]').href,'https://mobilitytalk.org/'+(f==='rides/index.html'?'rides/':f),f+' canonical');
 assert(sitemap.includes('<loc>https://mobilitytalk.org/'+(f==='rides/index.html'?'rides/':f)+'</loc><lastmod>'),f+' in the sitemap with lastmod');
 assert(/<!--gc-->/.test(t)&&/gc\.zgo\.at\/count\.js/.test(t),f+' visit counter');
 assert(d.querySelector('.related a[href="https://guide.vethomeguard.org/"]')&&d.querySelector('.related a[href="https://www.findbingo.org/"]')&&d.querySelector('.related a[href="https://ninas-map.com/"]')&&d.querySelector('.related a[href="https://afromaps.org/"]')&&d.querySelector('.related a[href^="https://www.yogamomtalk.com/"]'),f+' sister guides');
 assert(d.querySelector('#guides-h'),f+' more free guides');
 assert(!d.querySelector('.side-help,.urgent,.featured-org')&&!/vethomeguard\.org\/donate|paypal|libertarian/i.test(t),f+' no crisis box, donate link, MIF block or Libertarian mention');
 const lds=[...d.querySelectorAll('script[type="application/ld+json"]')].flatMap(s=>[].concat(JSON.parse(s.textContent)));
 assert(lds.some(x=>x['@type']==='BreadcrumbList'),f+' breadcrumb');
 return lds;};
let svc=0,mapped=0;
for(const r of want){
 const f='rides/'+r.id+'.html';assert(fs.existsSync(f),r.id+' has a page');
 const t=fs.readFileSync(f,'utf8'),d=new JSDOM(t).window.document;const lds=checkCommon(f,d,t);
 assert.equal(d.querySelector('h1').textContent,r.name,f+' title');
 const b=blocks.find(x=>x.record===r.id);
 const ok=new Set([digits(r.phone),...(b?b.lines.map(l=>digits(l.phone)):[])].filter(Boolean));
 // a call link dials the record's number, a Medicaid line, a number in the record's own words (TTY), or another listed service
 const words=[r.description,r.next_step,r.phone_note,...(r.constraints||[])].join(' ');
 const others=new Set(want.map(x=>digits(x.phone)).filter(Boolean));
 const ohLines=new Set(blocks.find(x=>x.code===r.state)?.lines.map(l=>digits(l.phone))||[]);
 for(const a of d.querySelectorAll('main a[href^="tel:"]')){const h=a.getAttribute('href');if(h==='tel:711')continue;const n=digits(h);
  assert(ok.has(n)||others.has(n)||ohLines.has(n)||words.replace(/\D/g,'').includes(n),f+' call link '+h);}
 if(r.phone)assert(d.querySelector(`.facts a[href^="tel:"]`),f+' phone');
 if(b)assert.equal(d.querySelectorAll('#medicaid-lines .ridelines a[href^="tel:"]').length,b.lines.length,f+' every Medicaid line');
 const facts=d.querySelector('.facts').textContent;assert(/Area served/.test(facts)&&/Checked/.test(facts),f+' area and checked date');
 assert(d.querySelector('#sources .sources li'),f+' source');
 const maps=[...d.querySelectorAll('a[href^="https://www.google.com/maps/"]')];
 const adr=A[r.id]||[];assert.equal(maps.length,adr.length,f+' a map link for each street address and none without');
 for(const a of adr)for(const k of ['street','city','zip'])if(a[k])assert(words.includes(a[k]),r.id+' address '+k+' is in the record');
 if(adr.length)mapped++;
 const s=lds.find(x=>x['@type']==='GovernmentService'||x['@type']==='LocalBusiness');assert(s,f+' service schema');
 const addr=[].concat(s.address||s.provider.address);assert(addr.every(x=>x['@type']==='PostalAddress'&&x.addressRegion===r.state),f+' schema address');
 if(adr.length)assert.equal(addr[0].streetAddress,adr[0].street,f+' schema street');else assert(!addr[0].streetAddress,f+' no invented street');
 if(r.state==='OH'&&r.scope!=='statewide')for(const c of r.counties)assert(d.querySelector(`a[href="../rides/ohio-${slug(c)}-county.html"]`),f+' links '+c+' County');
 svc++;}
// Ohio: every county has a page listing at least one service that serves it, the state's Medicaid lines, and links back
assert.equal(counties.length,88);
for(const c of counties){const f=`rides/ohio-${slug(c)}-county.html`;assert(fs.existsSync(f),c+' County page');
 const t=fs.readFileSync(f,'utf8'),d=new JSDOM(t).window.document;checkCommon(f,d,t);
 const here=want.filter(r=>r.state==='OH'&&r.scope!=='statewide'&&r.counties.includes(c));assert(here.length,c+' has a service');
 for(const r of here)assert(d.querySelector(`#here-h ~ .grid a[href="../rides/${r.id}.html"]`),f+' lists '+r.id);
 assert(d.querySelector('#medicaid-lines .ridelines'),f+' Ohio Medicaid lines');
 assert(d.querySelector('a[href="../rides/ohio.html#counties"]'),f+' links all counties');}
// state lists and the index
const states=[...new Set(want.map(r=>r.state))];
const NAMES=Object.fromEntries([...doc('rides/index.html').querySelectorAll('.statelinks a')].map(a=>[a.getAttribute('href'),a.textContent]));
assert.equal(Object.keys(NAMES).length,states.length,'index lists every state with ride pages');
for(const href of Object.keys(NAMES)){const f=href.replace('../','');const t=fs.readFileSync(f,'utf8'),d=new JSDOM(t).window.document;checkCommon(f,d,t);
 for(const a of d.querySelectorAll('main .card h3 a'))assert(fs.existsSync('rides/'+a.getAttribute('href').replace('../rides/','')),f+' links '+a.getAttribute('href'));}
{const d=doc('rides/ohio.html');assert.equal(d.querySelectorAll('#counties li a').length,88,'Ohio list links all 88 counties');}
// links back: rides.html (each state card, and the index), the state pages
{const d=doc('rides.html');assert(d.querySelector('a[href="rides/index.html"]'),'rides.html links the index');
 for(const b of blocks){const c=d.getElementById('ride-'+b.code.toLowerCase());assert(c.querySelector(`a[href="rides/${b.record}.html"]`),b.code+' card links its Medicaid rides page');}
 assert(d.querySelector('#ride-oh a[href="rides/ohio.html#counties"]'),'Ohio card links the county pages');}
assert(doc('states/ohio.html').querySelector('#transportation a[href="../rides/ohio.html"]')&&doc('states/ohio.html').querySelector('#transportation a[href="../rides/ohio.html#counties"]'),'Ohio page links its ride pages');
assert(doc('states/kansas.html').querySelector('#transportation a[href="../rides/kansas.html"]'),'Kansas page links its ride pages');
// no stray pages: every file in rides/ is a service, a county, a state list or the index
assert.equal(files.length,svc+88+states.length+1,'rides/ holds only built pages');
console.log(`PASS ride pages: ${svc} ride services (${mapped} with a street address and map link), 88 Ohio counties, ${states.length} state lists and the index; schema.org, sitemap, visit counter and sister guides on each.`);
