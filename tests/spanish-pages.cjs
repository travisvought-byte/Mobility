// Every Spanish page (November 30, 2026): it says it is in Spanish (lang="es"), and each one that has an English version
// is paired with it both ways: hreflang alternates for en, es and x-default (English) on both pages, a language link in the
// header of each pointing at the other, and both pages in the sitemap. The Spanish Puerto Rico page is checked against the
// English Puerto Rico page it is built from: the same programs in the same groups, the same phone numbers, Spanish card
// text, each Puerto Rico government page in Spanish with its "revisado el" date, and no crisis box at the top.
const assert=require('node:assert/strict'),fs=require('node:fs'),{JSDOM}=require('jsdom');
const text=e=>e.textContent.replace(/\s+/g,' ').trim();
const digits=s=>String(s||'').replace(/\D/g,'').slice(-10);
const open=[];const doc=f=>{while(open.length)open.pop().close();const w=new JSDOM(fs.readFileSync(f,'utf8')).window;open.push(w);return w.document;};
const BASE='https://mobilitytalk.org/';
const sitemap=fs.readFileSync('sitemap.xml','utf8');
const alts=d=>[...d.querySelectorAll('link[rel=alternate][hreflang]')].map(l=>[l.getAttribute('hreflang'),l.getAttribute('href')]);
// Spanish page -> its English version (null: no English version). Every root page in lang="es" must be listed here.
const PAIRS={'espanol.html':null,'discapacidad-puerto-rico.html':'states/puerto-rico.html'};
for(const f of fs.readdirSync('data').filter(f=>f.endsWith('.json'))){
 let d;try{d=JSON.parse(fs.readFileSync('data/'+f,'utf8'))}catch{continue}
 if(d&&d.lang==='es'&&d.translation_of&&d.page)PAIRS[d.page]=d.translation_of+'.html';}
for(const f of fs.readdirSync('.').filter(f=>f.endsWith('.html'))){
 const lang=(fs.readFileSync(f,'utf8').match(/<html lang="([^"]+)"/)||[])[1];
 if(lang==='es')assert(f in PAIRS,f+' is in Spanish but is not a known Spanish page');}
const out=[];
for(const [es,en] of Object.entries(PAIRS)){
 const d=doc(es);
 assert.equal(d.documentElement.lang,'es',es+' lang="es"');
 assert(sitemap.includes('<loc>'+BASE+es+'</loc>'),es+' in the sitemap');
 const nav=d.querySelector('header nav');assert.equal(nav.getAttribute('aria-label'),'Principal',es+' menu named in Spanish');
 assert.equal(text(d.querySelector('a.skip')),'Saltar al contenido principal',es+' skip link in Spanish');
 for(const n of d.querySelectorAll('nav[aria-label]'))assert(!/^(Main|Jump to|Sections)/.test(n.getAttribute('aria-label')),es+' navigation labels in Spanish: '+n.getAttribute('aria-label'));
 assert(!d.querySelector('.side-help,.urgent,.crisis-box'),es+' no crisis box');
 if(!en){assert.equal(alts(d).length,0,es+' has no alternates (no English version)');out.push(es);continue;}
 const want=[['en',BASE+en],['es',BASE+es],['x-default',BASE+en]];
 assert.deepEqual(alts(d),want,es+' hreflang pair');
 assert.equal(d.querySelector('link[rel=canonical]').getAttribute('href'),BASE+es,es+' canonical');
 assert.equal(d.querySelector('meta[property="og:locale"]').getAttribute('content'),'es_US',es+' share locale');
 const sw=d.querySelector('header .lang-switch a');
 assert(sw&&sw.getAttribute('hreflang')==='en'&&sw.getAttribute('lang')==='en',es+' header links the English version');
 const e=doc(en);
 assert.equal(e.documentElement.lang,'en',en+' lang="en"');
 assert.deepEqual(alts(e),want,en+' hreflang pair');
 const back=e.querySelector('header .lang-switch a');
 assert(back&&back.getAttribute('hreflang')==='es'&&back.getAttribute('lang')==='es',en+' header links the Spanish version');
 const rel=en.includes('/')?'../':'';assert.equal(back.getAttribute('href'),rel+es,en+' language link points at '+es);
 assert.equal(sw.getAttribute('href'),en,es+' language link points at '+en);
 assert(sitemap.includes('<loc>'+BASE+en+'</loc>'),en+' in the sitemap');
 out.push(es+' ↔ '+en);
}
// ---- the Spanish Puerto Rico page, against the English page and the directory records it is built from
{const ES=JSON.parse(fs.readFileSync('data/puerto-rico-es.json','utf8'));
 const recs=JSON.parse(fs.readFileSync('data/local-programs.json','utf8')).records.filter(r=>r.state==='PR'&&r.category!=='veterans');
 const d=doc('discapacidad-puerto-rico.html'),main=d.querySelector('main');
 const landing=JSON.parse(fs.readFileSync('data/landing.json','utf8')).pages['discapacidad-puerto-rico.html'];
 assert.equal(d.querySelector('header .lede').textContent,landing.intro,'PR opening from data/landing.json');
 for(const a of d.querySelectorAll('header .hero-actions a'))assert(d.getElementById(a.getAttribute('href').slice(1)),'PR action lands on the page: '+a.getAttribute('href'));
 const desc=d.querySelector('meta[name=description]').content;assert(desc.length>=120&&desc.length<=160,'PR description length '+desc.length);
 assert(d.title.length>30&&d.title.length<=100,'PR title length');
 // the same groups, in the same order, as the English page
 const ids=doc2=>[...doc2.querySelectorAll('main > section[id]')].map(s=>s.id).filter(i=>i!=='national');
 const enIds=(()=>{const e=doc('states/puerto-rico.html');return [...e.querySelectorAll('main > section[id]')].map(s=>s.id);})();
 const esDoc=doc('discapacidad-puerto-rico.html');
 assert.deepEqual(ids(esDoc),enIds,'PR groups match the English page');
 // every record's phone appears as a call link, and every phone number on the page is a record's, a national line's or one read on an official Spanish page
 const nat=JSON.parse(fs.readFileSync('data/local-programs.json','utf8')).records.filter(r=>r.id in ES.national);
 const ok=new Set([...recs,...nat].flatMap(r=>[r.phone,r.phone_note,r.description].join(' ').match(/\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}|1-800-\d{3}-\d{4}/g)||[]).map(digits));
 for(const o of ES.official_es)if(o.phone){assert.equal(o.phone,o.phone_on_source,o.id+' phone read on its page');ok.add(digits(o.phone));}
 for(const r of recs)if(r.phone)assert(esDoc.querySelector(`main a[href="tel:${r.phone.replace(/[^0-9+]/g,'')}"]`),'PR call link for '+r.id);
 for(const m of esDoc.querySelector('main').textContent.matchAll(/\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}/g))assert(ok.has(digits(m[0])),'PR unsourced phone number: '+m[0]);
 for(const a of esDoc.querySelectorAll('a[href^="tel:"]')){assert(/^Llamar al /.test(text(a))||/^Marque/.test(text(a)),'PR call links in Spanish: '+text(a));}
 // Spanish words on every card
 const cards=[...esDoc.querySelectorAll('article.card h3')].map(text);
 for(const r of recs.filter(r=>r.scope==='statewide'))assert(cards.includes(ES.records[r.id].name),'PR card in Spanish for '+r.id);
 assert(!/Next step:|Good to know|Report a problem|Call \d/.test(esDoc.querySelector('main').textContent),'PR card labels in Spanish');
 // each official Spanish page: linked as Spanish, in its group, with the date it shows and "revisado el 30 de noviembre de 2026"
 for(const o of ES.official_es){const a=esDoc.querySelector(`a[href="${o.url}"][hreflang="es"]`);assert(a,'PR official page '+o.id);
  assert(/se abre en otra pestaña/.test(a.textContent),o.id+' new tab said in Spanish');
  const li=a.closest('li');assert(li.textContent.includes('revisado el 30 de noviembre de 2026'),o.id+' revisado el 30 de noviembre de 2026');
  assert(li.textContent.includes(o.page_date),o.id+' page date');
  assert.equal(a.closest('section').id,o.category==='national'?'national':o.category.replace(/_/g,'-'),o.id+' in its group');}
 // links: new tabs say so, English pages marked as English, anchors land, ids unique, icons hidden
 for(const a of esDoc.querySelectorAll('a[target="_blank"]')){assert.equal(a.getAttribute('rel'),'noopener');if(!a.closest('.featured-org'))assert(/se abre en otra pestaña/.test(a.textContent),'PR new tab said in Spanish: '+a.href);}
 for(const a of esDoc.querySelectorAll('a[href^="http:"]'))assert.fail('PR insecure link '+a.href);
 const SP=new Set(Object.keys(PAIRS));
 for(const a of esDoc.querySelectorAll('a[href]')){const h=a.getAttribute('href');if(/^(https?:|mailto:|tel:|#)/.test(h)||a.closest('.featured-org'))continue;const file=h.split(/[?#]/)[0]||'index.html';
  assert(fs.existsSync(file==='./'?'index.html':file),'PR internal link '+h);if(!SP.has(file))assert.equal(a.getAttribute('hreflang'),'en','PR link to an English page is marked: '+h);}
 for(const a of esDoc.querySelectorAll('a[href^="#"]'))if(a.getAttribute('href').length>1)assert(esDoc.getElementById(a.getAttribute('href').slice(1)),'PR anchor '+a.getAttribute('href'));
 const all=[...esDoc.querySelectorAll('[id]')].map(e=>e.id);assert.equal(new Set(all).size,all.length,'PR ids unique');
 for(const s of esDoc.querySelectorAll('svg'))assert.equal(s.getAttribute('aria-hidden'),'true','PR icon hidden from screen readers');
 const hs=[...esDoc.querySelectorAll('h1,h2,h3,h4')].map(h=>+h.tagName[1]);hs.reduce((p,c)=>{assert(c<=p+1,'PR heading order');return c;},1);
 // the footer: Spanish crisis lines link, Spanish privacy link, general information and not yet reviewed
 const foot=esDoc.querySelector('footer');
 assert(foot.querySelector('a.crisis-link[href="espanol.html#ahora-h"]')&&foot.querySelector('a.privacy-link[hreflang="en"]'),'PR footer links');
 assert(/todavía no ha sido revisado/.test(foot.textContent)&&/no asesoría/.test(foot.textContent),'PR footer notes');
 // the Spanish help page and the Spanish guides link it
 assert(doc('espanol.html').querySelector('#guias-h ~ ul a[href="discapacidad-puerto-rico.html"]'),'the Spanish help page links the PR page');
 out.push(`Puerto Rico: ${recs.length} programs, ${ES.official_es.length} official Spanish pages`);}
console.log('PASS Spanish pages: '+out.join('; ')+'.');
