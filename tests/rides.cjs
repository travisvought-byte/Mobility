// Rides to medical appointments (December 20, 2026): every state block cites the state Medicaid agency's own page and
// its source date, every Call button dials a number printed in data/rides.json, each statewide Medicaid rides record in
// the directory carries one of its state's lines, the county lines are directory records too, and the picker shows one
// state (by state or by ZIP code, with the visitor's county line first). The page is wired in like the other guides.
const assert=require('node:assert/strict'),fs=require('node:fs'),{JSDOM}=require('jsdom');
const tick=(ms=40)=>new Promise(r=>setTimeout(r,ms));
const digits=s=>String(s||'').replace(/\D/g,'').slice(-10);
const data=JSON.parse(fs.readFileSync('data/rides.json','utf8'));
const recs=new Map(JSON.parse(fs.readFileSync('data/local-programs.json','utf8')).records.map(r=>[r.id,r]));
const html=fs.readFileSync('rides.html','utf8');
const sec=data.sections.find(s=>s.ride_lines),blocks=sec.ride_lines.states;
function serve(w){w.fetch=async u=>{const f=String(u).replace(/^.*?(data\/)/,'$1');
  return fs.existsSync(f)&&/^data\/zip\/z\d\.json$/.test(f)?{ok:true,json:async()=>JSON.parse(fs.readFileSync(f,'utf8'))}:{ok:false,json:async()=>null};};}
(async()=>{
 // data: one block per place, each line a ten-digit number, each block citing a source read on or after the page's checked date
 assert(blocks.length>=40,'at least 40 states and territories have a confirmed ride line, not '+blocks.length);
 const codes=new Set();
 for(const b of blocks){assert(!codes.has(b.code),'one block for '+b.code);codes.add(b.code);
  assert(b.how&&b.lines.length&&b.src.length,b.code+' says how and gives a line and a source');
  for(const s of b.src){const S=data.sources[s];assert(S&&S.url.startsWith('https://')&&S.checked>=data.checked_on&&S.page_date,b.code+' source '+s);}
  for(const l of b.lines)assert.equal(digits(l.phone).length,10,b.code+' '+l.phone);
  // the directory's statewide Medicaid rides record agrees with the page
  const r=recs.get(b.record);if(r&&r.phone)assert(b.lines.some(l=>digits(l.phone)===digits(r.phone)),b.code+' directory record '+b.record+' has '+r.phone);
  // every county line is also a directory record for those counties, with the same number
  for(const l of b.lines.filter(l=>l.counties&&l.counties.length)){
   const hit=[...recs.values()].find(r=>r.state===b.code&&r.category==='transportation'&&digits(r.phone)===digits(l.phone)&&l.counties.every(c=>r.counties.includes(c)));
   assert(hit,b.code+' '+l.label+' is a directory record for '+l.counties.join(', '));}}
 for(const c of ['OH','KY','NY','TX','VA','WA','MD','NJ','PR'])assert(codes.has(c),c+' has a block');
 // the page: one card per block, citations, Call buttons only for numbers in the data (988 and 711 from the shared strips)
 const d=new JSDOM(html).window.document;
 assert.equal(d.querySelectorAll('.ride-state').length,blocks.length,'one card per block');
 const allowed=new Set(blocks.flatMap(b=>b.lines.map(l=>digits(l.phone))).concat(data.sections.flatMap(s=>(s.cards||[]).map(c=>digits(c.phone)))));
 for(const a of d.querySelectorAll('a[href^="tel:"]')){const h=a.getAttribute('href');assert(['tel:988','tel:711'].includes(h)||allowed.has(digits(h)),'call link '+h);}
 for(const b of blocks){const card=d.getElementById('ride-'+b.code.toLowerCase());assert(card,b.code+' card');
  assert.deepEqual([...card.querySelectorAll(':scope > p a.cite')].map(a=>a.getAttribute('href').slice(5)),b.src,b.code+' cites its source');
  assert.equal(card.querySelectorAll('.ridelines a[href^="tel:"]').length,b.lines.length,b.code+' a Call button per line');
  assert(card.querySelector(`a[href="local-help.html?state=${b.code}&category=transportation"]`),b.code+' links its directory rides');}
 for(const a of d.querySelectorAll('a.cite'))assert(d.getElementById(a.getAttribute('href').slice(1)),'citation target '+a.getAttribute('href'));
 const ids=[...d.querySelectorAll('[id]')].map(e=>e.id);assert.equal(new Set(ids).size,ids.length,'ids are unique');
 assert(d.querySelector('#ridefind[hidden]'),'picker hidden until the script runs');
 assert(d.querySelector('label[for="ride-zip"]')&&d.querySelector('label[for="ride-state"]')&&d.querySelector('#ride-status[role="status"]'),'labelled picker with a status line');
 assert(html.indexOf('assets/zip-lookup.js')<html.indexOf('assets/rides.js'),'lookup loads first');
 // wired in: canonical, sitemap, visit counter, landing copy, MIF block once, state page and paratransit links, no crisis box or VHG donate link
 assert.equal(d.querySelector('link[rel=canonical]').href,'https://mobilitytalk.org/rides.html');
 assert(fs.readFileSync('sitemap.xml','utf8').includes('https://mobilitytalk.org/rides.html</loc>'),'in sitemap');
 assert(/<!--gc-->/.test(html)&&/gc\.zgo\.at\/count\.js/.test(html),'visit counter');
 assert.equal(d.querySelector('header .lede').textContent,JSON.parse(fs.readFileSync('data/landing.json','utf8')).pages['rides.html'].intro,'landing copy');
 assert.equal(d.querySelectorAll('.featured-org:not(.featured-org--also)').length,1,'features MIF once');
 assert(!d.querySelector('.side-help,.urgent')&&!/vethomeguard\.org\/donate|paypal|libertarian/i.test(html),'no crisis box, VHG donate link or Libertarian mention');
 assert(new JSDOM(fs.readFileSync('states/ohio.html','utf8')).window.document.querySelector('#transportation a[href="../rides.html?state=OH#find"]'),'Ohio page links its rides');
 assert(new JSDOM(fs.readFileSync('paratransit.html','utf8')).window.document.querySelector('a[href="rides.html"]'),'paratransit page links the rides page');
 // the picker
 const js=fs.readFileSync('assets/rides.js','utf8'),zipjs=fs.readFileSync('assets/zip-lookup.js','utf8');
 const load=async q=>{const w=new JSDOM(html,{url:'https://mobilitytalk.org/rides.html'+(q||''),runScripts:'outside-only'}).window;serve(w);w.eval(zipjs);w.eval(js);await tick(80);return w;};
 const shown=w=>[...w.document.querySelectorAll('.ride-state')].filter(c=>!c.hidden).map(c=>c.dataset.state);
 {const w=await load('');assert(!w.document.getElementById('ridefind').hidden,'picker shows');assert.equal(shown(w).length,blocks.length,'every state until one is chosen');}
 {const w=await load('?state=ky');assert.deepEqual(shown(w),['KY'],'?state= shows one state');assert.equal(w.document.getElementById('ride-state').value,'KY');}
 {const w=await load('?zip=43334');assert.deepEqual(shown(w),['OH'],'Marengo, Ohio ZIP shows Ohio');assert(/Ohio/.test(w.document.getElementById('ride-status').textContent));}
 {const w=await load('?zip=40202'),c=w.document.getElementById('ride-ky'),first=c.querySelector('.ridelines > li');
  assert.deepEqual(shown(w),['KY']);assert(first.classList.contains('yours')&&/Federated Transportation/.test(first.textContent),'Louisville ZIP puts the Jefferson County broker first');
  assert(c.querySelectorAll('.ridelines > li[hidden]').length>0,'other counties\u2019 lines fold away');
  assert(!c.querySelector('.ridelines > li[data-counties=""]').hidden,'the statewide line stays');
  c.querySelector('.ride-more button').click();assert.equal(c.querySelectorAll('.ridelines > li[hidden]').length,0,'one tap shows every county');}
 {const w=await load(''),s=w.document.getElementById('ride-state');s.value='PA';s.dispatchEvent(new w.Event('change'));
  assert.deepEqual(shown(w),[],'a state with no confirmed line shows no card');const n=w.document.getElementById('ride-none');
  assert(!n.hidden&&/Pennsylvania/.test(n.textContent)&&w.document.getElementById('ride-none-dir').getAttribute('href')==='local-help.html?state=PA&category=transportation','and the fallback names the state and links its directory rides');}
 {const w=await load(''),z=w.document.getElementById('ride-zip');z.value='12';w.document.getElementById('ridefind').dispatchEvent(new w.Event('submit',{cancelable:true}));await tick();
  assert(/5-digit ZIP/.test(w.document.getElementById('ride-status').textContent),'a short ZIP code gets a plain message');}
 console.log(`rides.html: ${blocks.length} states and territories, ${blocks.reduce((n,b)=>n+b.lines.length,0)} ride lines, picker by state and ZIP code`);
})().catch(e=>{console.error(e);process.exit(1);});
