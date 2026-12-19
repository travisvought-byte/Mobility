// ZIP code lookup: the tables in data/zip/, the box on the local help page and the box on the home page.
const assert=require('node:assert/strict'),fs=require('node:fs'),{JSDOM}=require('jsdom');
const zipjs=fs.readFileSync('assets/zip-lookup.js','utf8');
const tick=(ms=30)=>new Promise(r=>setTimeout(r,ms));
function serve(w){w.fetch=async u=>{const f=String(u).replace(/^.*?(data\/)/,'$1');
  return fs.existsSync(f)&&/^data\/(local\/[A-Z]{2}|zip\/z\d)\.json$/.test(f)?{ok:true,json:async()=>JSON.parse(fs.readFileSync(f,'utf8'))}:{ok:false,json:async()=>null};};}
(async()=>{
 // tables: every ZIP points at a real state and a county this directory draws (or none)
 const geo={};let n=0;
 for(const d of '0123456789'){
  const t=JSON.parse(fs.readFileSync('data/zip/z'+d+'.json','utf8'));
  assert(/^\d{4}-\d{2}-\d{2}$/.test(t.asof)&&/census\.gov/.test(t.source),'z'+d+' names its source and date');
  for(const k of t.c){const [st,c]=k.split('|');geo[st]=geo[st]||new Set(JSON.parse(fs.readFileSync('data/geo/'+st+'.json','utf8')).counties.flatMap(x=>[x.n].concat(x.a||[])));
   if(c)assert(geo[st].has(c),k+' is a county on the map');}
  for(const [z,i] of Object.entries(t.z)){assert(/^\d{5}$/.test(z)&&z[0]===d&&t.c[i],'z'+d+' '+z);n++;}
 }
 assert(n>30000,'about 33,000 ZIP codes');
 const z4=JSON.parse(fs.readFileSync('data/zip/z4.json','utf8'));assert.equal(z4.c[z4.z['43334']],'OH|Morrow','Marengo, Ohio is in Morrow County');

 // the lookup itself
 {const w=new JSDOM('',{runScripts:'outside-only'}).window;serve(w);w.eval(zipjs);
  assert.equal(w.MTZip.clean(' 43334-1234 '),'43334');assert.equal(w.MTZip.clean('4333'),'');assert.equal(w.MTZip.clean('abcde'),'');
  assert.deepEqual({...await w.MTZip.find('43334')},{zip:'43334',state:'OH',county:'Morrow'});
  assert.equal(await w.MTZip.find('00000'),null,'unknown ZIP');}

 // local help: a ZIP code fills in the state and county, and the list follows
 {const html=fs.readFileSync('local-help.html','utf8');
  assert(/<label for="f-zip">ZIP code<\/label>/.test(html)&&/autocomplete="postal-code"/.test(html)&&/inputmode="numeric"/.test(html),'labelled ZIP field');
  assert(html.indexOf('assets/zip-lookup.js')<html.indexOf('assets/local-help.js'),'lookup loads first');
  const load=async q=>{const dom=new JSDOM(html,{url:'https://example.org/local-help.html'+(q||''),runScripts:'outside-only'}),w=dom.window;serve(w);w.eval(zipjs);w.eval(fs.readFileSync('assets/local-help.js','utf8'));await tick(60);return w;};
  let w=await load(),$=id=>w.document.getElementById(id);
  $('f-zip').value='43334';$('f-zip-go').click();await tick(80);
  assert.equal($('f-state').value,'OH');assert.equal($('f-county').value,'Morrow');
  assert(/43334 is in Morrow County, Ohio/.test($('f-zip-status').textContent),$('f-zip-status').textContent);
  assert(/state=OH/.test(w.location.search)&&/county=Morrow/.test(w.location.search)&&!/zip/.test(w.location.search),'the address keeps the state and county, not the ZIP code');
  assert(/Morrow County/.test($('status').textContent),'the list says it is for the county');
  // a bad entry gets a plain message and changes nothing
  $('f-zip').value='123';$('f-zip-go').click();await tick();assert(/five numbers/.test($('f-zip-status').textContent));assert.equal($('f-state').value,'OH');
  $('f-zip').value='00000';$('f-zip-go').click();await tick(60);assert(/could not find ZIP code 00000/.test($('f-zip-status').textContent));
  // choosing a state by hand clears the ZIP code
  $('f-state').value='WA';$('f-state').dispatchEvent(new w.Event('change'));await tick();assert.equal($('f-zip').value,'');assert.equal($('f-zip-status').textContent,'');
  // ?zip= from the home page's plain form
  w=await load('?zip=70112');$=id=>w.document.getElementById(id);await tick(80);
  assert.equal($('f-state').value,'LA');assert(/Orleans Parish, Louisiana/.test($('f-zip-status').textContent),$('f-zip-status').textContent);}

 // home page: the ZIP box carries the state and county into the need links
 {const html=fs.readFileSync('index.html','utf8');
  const dom=new JSDOM(html,{url:'https://example.org/',runScripts:'outside-only'}),w=dom.window,d=w.document;serve(w);
  w.eval(zipjs);w.eval(fs.readFileSync('assets/home.js','utf8'));
  const f=d.getElementById('need-zip-form');assert.equal(f.getAttribute('action'),'local-help.html','works without scripts too');
  assert(d.querySelector('label[for="need-zip"]'),'labelled');
  d.getElementById('need-zip').value='43334';f.dispatchEvent(new w.Event('submit',{cancelable:true}));await tick(80);
  assert.equal(d.getElementById('need-state').value,'OH');
  const a=d.querySelector('#needgrid a[href^="local-help.html?category=equipment"]');assert(/state=OH/.test(a.href)&&/county=Morrow/.test(a.href),a.href);
  assert(/43334 is in Morrow County, Ohio/.test(d.getElementById('need-zip-status').textContent));
  const s=d.getElementById('need-state');s.value='TX';s.dispatchEvent(new w.Event('change'));assert(!/county=/.test(a.getAttribute('href')),'a new state drops the county');}
 // home page: the ZIP search at the top looks the ZIP up on the page; a bad entry gets a plain message
 {const html=fs.readFileSync('index.html','utf8');
  const dom=new JSDOM(html,{url:'https://example.org/',runScripts:'outside-only'}),w=dom.window,d=w.document;serve(w);
  w.eval(zipjs);w.eval(fs.readFileSync('assets/home.js','utf8'));
  const f=d.querySelector('header form.herozip');assert(f,'ZIP search in the header');assert.equal(f.getAttribute('action'),'local-help.html');
  assert.equal(d.querySelector('label[for="hero-zip"]').textContent,'Find help near me');assert.equal(d.getElementById('hero-zip').getAttribute('autocomplete'),'postal-code');
  assert(f.compareDocumentPosition(d.querySelector('header nav.iam'))&4,'the search comes before the I am here as list');
  d.getElementById('hero-zip').value='12';f.dispatchEvent(new w.Event('submit',{cancelable:true}));await tick();
  assert(/five numbers/.test(d.getElementById('hero-zip-status').textContent));
  d.getElementById('hero-zip').value='00000';f.dispatchEvent(new w.Event('submit',{cancelable:true}));await tick(60);
  assert(/could not find ZIP code 00000/.test(d.getElementById('hero-zip-status').textContent));}
 console.log('PASS ZIP lookup: '+n+' ZIP codes to state and county from the Census table, local help box, ?zip= links and the home page box');
})().catch(e=>{console.error(e);process.exit(1)});
