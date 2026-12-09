// Automated WCAG 2.2 AA check with axe-core (December 7, 2026): every kind of page, on a desktop, on a 320 px phone
// (the width of 400% zoom on a 1280 px screen) and in dark mode, must have no axe violations of WCAG 2.0, 2.1 and 2.2
// A and AA or of axe's best practices. Pages are also checked after the things people do on them: a state chosen, a
// next step found, the phone menu opened and the page being read aloud. Outside requests are blocked, so only this
// site's own files load. axe cannot judge everything (text over gradients, wording, reading order): tests/visual-browser.cjs
// measures contrast over the gradients, and the manual review is in README.md under "Accessibility checks".
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const AXE=fs.readFileSync(require.resolve('axe-core/axe.min.js'),'utf8');
const TAGS=['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice'];
const PAGES=['index.html','local-help.html?state=OH','local-help.html?state=OH&county=Franklin&category=ramps_home','mobility-rights.html?state=OH',
 'disability-advocacy.html','mobility-independence.html','know-your-rights.html','ramps-home-access.html','blind-low-vision.html',
 'deaf-hard-of-hearing.html','service-animals.html','caregiver-respite.html','paratransit.html','able-accounts.html','handout.html?state=OH',
 'partner.html','about.html','privacy.html','espanol.html','equipo-medico-gratis.html','discapacidad-puerto-rico.html','world.html',
 'states/index.html','states/ohio.html','states/puerto-rico.html','countries/canada.html','countries/japan.html','404.html',
 'lite/index.html','lite/kenya.html','lite/es/mexico.html','lite/ar/egypt.html'];
// Every page on the site is also checked on the desktop (December 9, 2026: 491 pages, about three minutes), so a page
// outside the sample cannot slip through; the phone and dark mode runs use the sample above.
const SKIPDIRS=new Set(['node_modules','.git','research','docs','templates','pipeline','data','scripts','tests','dist']);
const walk=d=>fs.readdirSync(path.join(__dirname,'..',d),{withFileTypes:true}).flatMap(e=>e.isDirectory()?(d===''&&SKIPDIRS.has(e.name)?[]:walk(d+e.name+'/')):
 (e.name.endsWith('.html')&&!/^google[0-9a-f]{16}\.html$/.test(e.name)?[d+e.name]:[]));
const EVERY=[...new Set([...PAGES,...walk('')])];
(async()=>{
 const root=path.resolve(__dirname,'..'),TYPES={'.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp'};
 const server=http.createServer((req,res)=>{let f=decodeURIComponent(new URL(req.url,'http://localhost').pathname);if(f.endsWith('/'))f+='index.html';try{res.setHeader('Content-Type',TYPES[path.extname(f)]||'text/html');res.end(fs.readFileSync(path.join(root,f)))}catch{res.statusCode=404;res.end()}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({headless:true,...(process.env.PW_CHROMIUM?{executablePath:process.env.PW_CHROMIUM}:{})});
 const base='http://127.0.0.1:'+server.address().port+'/';
 // a stand-in speech engine, so the read-aloud control can be checked while it reads
 const FAKE_SPEECH=()=>{const said=[];window.__said=said;
  class U{constructor(t){this.text=t;this.lang='';this.voice=null;this.rate=1;}}
  const synth={speaking:false,paused:false,pending:false,getVoices:()=>[{name:'Test',lang:'en-US',default:true}],
   speak(u){said.push(u.text);this.speaking=true;setTimeout(()=>u.onstart&&u.onstart({}),0);},cancel(){this.speaking=false;},pause(){},resume(){},addEventListener(){},removeEventListener(){}};
  Object.defineProperty(window,'speechSynthesis',{value:synth,configurable:true});window.SpeechSynthesisUtterance=U;};
 const axe=async(p,label)=>{
  await p.addScriptTag({content:AXE});
  const v=await p.evaluate(async tags=>(await axe.run(document,{runOnly:{type:'tag',values:tags},resultTypes:['violations']})).violations
   .map(x=>x.id+' ('+x.impact+'): '+x.help+' — '+x.nodes.slice(0,3).map(n=>n.target.join(' ')).join(' | ')),TAGS);
  assert.deepEqual(v,[],label+' has no axe violations');
 };
 let checked=0;
 try{
  for(const mode of [{name:'desktop',viewport:{width:1280,height:900},colorScheme:'light'},{name:'phone',viewport:{width:320,height:720},colorScheme:'light'},{name:'dark',viewport:{width:1280,height:900},colorScheme:'dark'}]){
   const ctx=await browser.newContext({viewport:mode.viewport,colorScheme:mode.colorScheme});
   await ctx.addInitScript(FAKE_SPEECH);
   await ctx.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   for(const pg of (mode.name==='desktop'?EVERY:PAGES)){
    const p=await ctx.newPage();
    await p.goto(base+pg);await p.waitForLoadState('networkidle');await p.waitForTimeout(150);
    await axe(p,pg+' ('+mode.name+')');checked++;
    await p.close();
   }
   // after use: the phone menu open, a next step found, the page being read aloud
   const p=await ctx.newPage();
   if(mode.name==='phone'){
    await p.goto(base+'index.html');await p.waitForLoadState('networkidle');
    await p.click('#site-nav .navtoggle');assert.equal(await p.getAttribute('#site-nav .navtoggle','aria-expanded'),'true');
    await axe(p,'home with the phone menu open');checked++;
   }
   await p.goto(base+'mobility-rights.html?state=OH');await p.waitForLoadState('networkidle');
   await p.click('.ra-main');await p.waitForFunction(()=>window.__said.length>0);
   await axe(p,'mobility-rights.html while read aloud ('+mode.name+')');checked++;
   await p.close();
   await ctx.close();
  }
 }finally{await browser.close();server.close();}
 console.log('PASS accessibility (axe-core '+require('axe-core/package.json').version+'): '+checked+' checks: all '+EVERY.length+' pages on a desktop and '+PAGES.length+' page types on a 320 px phone and in dark mode, also with the phone menu open and while reading aloud, find no WCAG 2.2 A or AA or best-practice violations.');
})().catch(e=>{console.error(e);process.exit(1);});
