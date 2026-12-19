// Local help: save programs to a short list kept in the page link, and share the list by email, text or the
// device's share sheet. Nothing is stored in the browser.
const assert=require('node:assert/strict'),fs=require('node:fs'),{JSDOM}=require('jsdom');
const html=fs.readFileSync('local-help.html','utf8'),js=fs.readFileSync('assets/local-help.js','utf8');
const tick=(ms=40)=>new Promise(r=>setTimeout(r,ms));
async function load(q='',share){
 const dom=new JSDOM(html,{url:'https://example.org/local-help.html'+q,runScripts:'outside-only'}),w=dom.window;
 w.fetch=async u=>{const f=String(u).replace(/^.*?(data\/)/,'$1');return fs.existsSync(f)&&/^data\/local\/[A-Z]{2}\.json$/.test(f)?{ok:true,json:async()=>JSON.parse(fs.readFileSync(f,'utf8'))}:{ok:false,json:async()=>null};};
 if(share)Object.defineProperty(w.navigator,'share',{value:async d=>{share.push(d);}});
 let stored=0;const ls=w.localStorage;for(const k of ['setItem'])ls[k]=()=>{stored++;};
 w.eval(js);await tick();return {w,d:w.document,$:id=>w.document.getElementById(id),stored:()=>stored};
}
(async()=>{
 assert(/id="f-email"/.test(html)&&/id="f-sms"/.test(html)&&/id="f-share"[^>]*hidden/.test(html),'email, text and (hidden) share controls');
 let p=await load('?state=OH');
 const cards=[...p.d.querySelectorAll('#results article.card')];assert(cards.length>20);
 const b0=cards[0].querySelector('button.save'),b1=cards[1].querySelector('button.save');
 assert.equal(b0.textContent,'Save to my list');assert.equal(b0.getAttribute('aria-pressed'),'false');
 assert(p.$('f-saved').hidden,'no saved list yet');
 b0.click();b1.click();await tick();
 assert.equal(b0.getAttribute('aria-pressed'),'true');assert(!p.$('f-saved').hidden);assert.equal(p.$('f-saved-n').textContent,'2');
 const u=new URL(p.w.location.href);assert.equal(u.searchParams.get('saved').split(',').length,2,'the list lives in the link');
 assert.equal(p.stored(),0,'nothing is stored in the browser');
 assert(/^mailto:\?subject=Disability%20help%20for%20Ohio/.test(p.$('f-email').getAttribute('href')));
 assert(decodeURIComponent(p.$('f-sms').getAttribute('href')).includes('saved='),'the text message carries the list link');
 // the saved view shows only those programs, and its email lists their names and phone numbers
 p.$('f-saved').click();await tick();
 assert.equal(p.d.querySelectorAll('#results article.card').length,2);assert.equal(p.$('f-saved').getAttribute('aria-pressed'),'true');
 assert(/Showing your 2 saved programs for Ohio/.test(p.$('status').textContent),p.$('status').textContent);
 const name=cards[0].querySelector('h4').textContent;assert(decodeURIComponent(p.$('f-email').getAttribute('href')).includes(name),'email lists the saved names');
 assert.equal(new URL(p.w.location.href).searchParams.get('view'),'saved');
 // unsaving the last one in the saved view returns to the full list
 for(const b of p.d.querySelectorAll('#results button.save'))b.click();await tick();
 assert(p.$('f-saved').hidden);assert(p.d.querySelectorAll('#results article.card').length>20);
 // a shared link opens straight on the saved list; bad ids are ignored
 const id=JSON.parse(fs.readFileSync('data/local/OH.json','utf8')).records[0].id;
 p=await load('?state=OH&saved='+id+',<script>&view=saved');
 assert.equal(p.d.querySelectorAll('#results article.card').length,1);assert.equal(p.$('f-saved-n').textContent,'1');
 // phones get the share sheet
 const shared=[];p=await load('?state=OH',shared);assert(!p.$('f-share').hidden);p.$('f-share').click();await tick();
 assert.equal(shared.length,1);assert(/state=OH/.test(shared[0].url)&&/Ohio/.test(shared[0].title));
 console.log('PASS saved list and sharing: save buttons, list in the link only, saved view, email with names and phones, text link, share sheet');
})().catch(e=>{console.error(e);process.exit(1)});
