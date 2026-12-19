// Second look at the links the monthly check found dead (December 19, 2026). Many government and county sites
// answer an automated checker with 404 or a server error but serve the page to a person's browser, so each link
// lychee reported dead is opened once in headless Chromium. A link stays on the dead list only if the browser also
// gets 404, 410 or a server error for the page itself. Pages that show a bot or human check, time out or refuse the
// browser are left off the list as "could not check": that is not a finding about the link, and nothing here tries
// to get past such a check.
// Usage: node scripts/link_recheck.cjs report.md recheck.json
const fs=require('node:fs');const {chromium}=require('playwright');
const [src,dst]=process.argv.slice(2);
const DEAD=/^\* \[(404|410|5\d\d)\] <([^>]+)>/;
const urls=[...new Set(fs.readFileSync(src,'utf8').split('\n').map(l=>DEAD.exec(l.trim())).filter(Boolean).map(m=>m[2]))];
const CHECK=/captcha|are you a robot|verify you are human|checking your browser|access denied|request unsuccessful|incapsula|just a moment|attention required/i;
(async()=>{
  const browser=await chromium.launch();const out={};
  const ctx=await browser.newContext({userAgent:'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0 Safari/537.36',locale:'en-US',acceptDownloads:true});
  const one=async u=>{const p=await ctx.newPage();let rec;
    try{const r=await p.goto(u,{waitUntil:'domcontentloaded',timeout:45000});const code=r?r.status():0;
      const text=(await p.title().catch(()=>''))+' '+(await p.evaluate(()=>document.body?document.body.innerText.slice(0,3000):'').catch(()=>''));
      rec={code,final:p.url(),title:(await p.title().catch(()=>'')).slice(0,120),verdict:CHECK.test(text)?'blocked':(code===404||code===410||code>=500)?'dead':(code>=200&&code<400)?'alive':'unclear'};}
    catch(e){const m=String(e.message||e);rec={code:0,error:m.slice(0,160),verdict:/Download is starting/.test(m)?'alive':'unclear'};}
    await p.close();out[u]=rec;};
  const queue=[...urls];await Promise.all(Array.from({length:6},async()=>{while(queue.length)await one(queue.shift());}));
  await browser.close();fs.writeFileSync(dst,JSON.stringify(out,null,1));
  for(const [u,r] of Object.entries(out))console.log(['RECHECK',r.verdict,r.code,u,r.final&&r.final!==u?'-> '+r.final:'',r.title||r.error||''].join(' | '));
  const n=v=>Object.values(out).filter(r=>r.verdict===v).length;
  console.log(urls.length+' rechecked: '+n('dead')+' dead in a browser too, '+n('alive')+' open in a browser, '+n('blocked')+' behind a bot check, '+n('unclear')+' could not check');
})().catch(e=>{console.error(e);process.exit(1);});
