(function(){
'use strict';
const $=id=>document.getElementById(id);
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;};
const low=s=>String(s==null?'':s).toLowerCase();
const nk=x=>low(x).replace(/\bsaint\b/g,'st').replace(/[^a-z0-9]/g,'');
const STATES=JSON.parse($('state-data').textContent);
const GD=JSON.parse($('guide-data').textContent),GUIDES=GD.guides;
// Chips follow the order of the guide file; the results list has its own order so everyday needs come first
const ORDER=GD.results_order,NEEDS=Object.keys(GUIDES).map(k=>[k,GUIDES[k].need]).concat([['','Show everything']]);
const TERRITORIES=new Set(JSON.parse($('territory-data').textContent));
// Each need button carries the same small icon its group has on the state pages (assets/icons.svg). Decorative: the words say it.
const ICONS=new Set(GD.icons||[]),SVGNS='http://www.w3.org/2000/svg';
function needIcon(k){const s=document.createElementNS(SVGNS,'svg');s.setAttribute('class','nic');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('width','24');s.setAttribute('height','24');
 s.setAttribute('aria-hidden','true');s.setAttribute('focusable','false');const u=document.createElementNS(SVGNS,'use');u.setAttribute('href','assets/icons.svg#'+k);s.append(u);return s;}
let main=[],vso=[],cats={},auds={},mainOk=false;
// National records load first (data/local/US.json); each state's programs and county veterans offices load only when
// that state is chosen (data/local/<code>.json), so a phone downloads one state, not the whole country.
const got={},getting={},failed={};
function loadState(st){
  if(!st||got[st])return Promise.resolve();
  if(!getting[st])getting[st]=fetch('data/local/'+st+'.json').then(r=>{if(!r.ok)throw 0;return r.json();}).then(d=>{
    if(got[st])return;main=main.concat(d.records||[]);vso=vso.concat(d.vso||[]);got[st]=true;delete failed[st];
  }).catch(()=>{failed[st]=true;}).then(()=>{delete getting[st];});
  return getting[st];
}
// Choose a state, show what is already here, then fill in its programs once they arrive (if it is still the one chosen)
function chooseState(st,county){
  $('f-state').value=st;fillCounties(st,county||'');render();
  if(st&&!got[st])loadState(st).then(()=>{if($('f-state').value!==st)return;fillCounties(st,$('f-county').value||county||pendingCounty||'');render();});
}
const q=new URLSearchParams(location.search);
function sel(){return {state:$('f-state').value,county:$('f-county').value,category:$('f-cat').value,audience:$('f-aud').value,q:low($('f-q').value).trim()};}
function all(){return main.concat(vso);}
const mapCache={};let mapTok=0,zipHit=null;
// "My saved list": programs the visitor marks, kept only in the page address (?saved=id,id), so copying, emailing,
// texting or printing the link keeps the list. Nothing is stored in the browser or sent anywhere.
const saved=new Set((q.get('saved')||'').split(',').filter(x=>/^[a-z0-9][a-z0-9_-]{0,80}$/.test(x)).slice(0,60));
let onlySaved=q.get('view')==='saved'&&saved.size>0;
function fillCounties(state,keep){
  const seen=new Map();
  if(mapCache[state])for(const c of mapCache[state].counties)seen.set(nk(c.n),c.n);
  for(const r of all())if(state&&r.state===state)for(const c of r.counties||[])if(!seen.has(nk(c)))seen.set(nk(c),c);
  // a county found from a ZIP code is a real county even before its state's map outlines arrive
  if(zipHit&&zipHit.state===state&&zipHit.county&&!seen.has(nk(zipHit.county)))seen.set(nk(zipHit.county),zipHit.county);
  const sorted=[...seen.values()].sort((a,b)=>a.localeCompare(b)),box=$('f-county');box.textContent='';
  const first=el('option',state?'All counties':'Choose a state first');first.value='';box.append(first);
  for(const c of sorted){const o=el('option',c);o.value=c;box.append(o);}
  box.value=sorted.find(c=>nk(c)===nk(keep))||'';box.disabled=!sorted.length;
}
// A national record that only points to "your state office" steps aside once that state's own office is listed
function replaced(r,s){return !!(s.state&&r.hide_if_state_has&&main.some(x=>x.id===low(s.state)+r.hide_if_state_has));}
function matches(r,s){
  if(onlySaved)return (r.state==='US'||r.state===s.state)&&saved.has(r.id);
  if(r.state!=='US'&&r.state!==s.state)return false;
  if(replaced(r,s))return false;
  if(s.category&&r.category!==s.category)return false;
  if(s.audience&&!(r.audience||[]).includes(s.audience))return false;
  if(r.category==='veterans'&&r.scope==='counties'&&!s.county&&s.category!=='veterans')return false;
  if(s.county&&r.scope==='counties'&&!r.counties.some(c=>nk(c)===nk(s.county)))return false;
  if(s.q){const h=low([r.name,r.org,r.description,r.next_step,(r.counties||[]).join(' ')].join(' '));if(!s.q.split(/\s+/).every(w=>h.includes(w)))return false;}
  return true;
}
// With a group chosen, programs made for any disability (no group tag) are listed too, below the group's own
function general(r,s){return !onlySaved&&!!s.audience&&!(r.audience||[]).length&&matches(r,{...s,audience:''});}
const rank=r=>r.scope==='counties'?0:r.scope==='statewide'?1:2;
const pin=r=>r.sort==null?999:r.sort;
const LINK_LABEL={official:'Official page',gov:'Government page',directory:'Directory listing',news:'News article',rule:'Rule text',social:'Facebook page',source:'Source page'};
const SHORT={ramps_home:'ramp and home modification',equipment:'equipment',independent_living:'independent living',navigation:'navigation',funding:'funding',transportation:'transportation',rights_legal:'rights and legal',dd_board:'developmental disability',peer_support:'peer support',veterans:'veterans service',crisis:'crisis and safety',benefits:'benefits',daily_living:'in-home help and food',housing:'housing',work_school:'work and school',children:'children and family',sensory:'vision and hearing'};
const direct=r=>!!(r.phone||r.email||(r.web&&/^https:\/\//.test(r.web))||r.contact_how);
function countyNote(found,s){
  const wide=found.filter(r=>r.scope!=='counties').length,local=found.length-wide,w=SHORT[s.category]?SHORT[s.category]+' ':'',cn=s.county+' County';
  const res=wide===1?'resource':'resources',wideText=wide+' statewide or national '+w+res;
  if(!local)return wideText+'; no county-specific '+w+'programs are listed for '+cn+' yet.';
  return local+' '+(local===1?'program serves':'programs serve')+' '+cn+', and '+wideText+' also apply.';
}
function scopeText(r,s){
  if(r.scope==='national')return 'Available in every state';
  if(r.scope==='statewide')return TERRITORIES.has(r.state)?'Serves '+(STATES[r.state]||r.state):'Statewide';
  const c=r.counties;
  // With a county chosen, say first that this program serves it, so a long county list never hides the visitor's own
  if(s&&s.county){const hit=c.find(x=>nk(x)===nk(s.county));if(hit)return 'Serves '+countyName(r.state,hit)+(c.length>1?' and '+(c.length-1)+' more':'');}
  const more=c.length>8?' +'+(c.length-8)+' more':'';
  return 'Serves '+c.slice(0,8).join(', ')+more+' '+(c.length===1?'County':'counties');
}
// An extension is dialed after a pause and a lettered number becomes its keypad digits, so Call reaches the right line
function tel(p){const m=String(p).split(/\s*(?:ext\.?|extension|x)\s*(?=\d)/i);const k='22233344455566677778889999';const d=m[0].toUpperCase().replace(/[A-Z]/g,c=>k[c.charCodeAt(0)-65]).replace(/[^0-9+]/g,'');const x=m.length>1?m[1].replace(/\D/g,''):'';return d?'tel:'+d+(x?','+x:''):null;}
function card(r,s){
  const c=el('article',null,'card');c.append(el('span',scopeText(r,s),'badge'));if(r.record_status==='directory_listed'||r.record_status==='news_reported')c.append(el('span','Listing: confirm details','badge warn'));
  const who=(r.audience||[]).map(a=>auds[a]).filter(Boolean);if(who.length)c.append(el('span','For: '+who.join(', '),'badge who'));
  c.append(el('h4',r.name));
  if(r.org&&low(r.org)!==low(r.name))c.append(el('p',r.org,'org'));
  if(r.description)c.append(el('p',r.description));
  if(r.next_step){const p=el('p');p.append(el('strong','Next step: '),document.createTextNode(r.next_step));c.append(p);}
  if(r.constraints&&r.constraints.length){const d=el('details');d.append(el('summary','Good to know'));const ul=el('ul');for(const x of r.constraints)ul.append(el('li',x));d.append(ul);c.append(d);}
  const contact=el('div',null,'contact');
  if(r.phone){const a=el('a','Call '+r.phone);const t=tel(r.phone);if(t)a.href=t;contact.append(a);}
  const site=r.web&&/^https:\/\//.test(r.web)?r.web:r.url;
  if(site&&/^https?:\/\//.test(site)){const a=el('a',(LINK_LABEL[r.link_kind]||'Source page')+' (new tab)');a.href=site;a.rel='noopener';a.target='_blank';contact.append(a);}
  if(r.email){const a=el('a','Email');a.href='mailto:'+r.email;contact.append(a);}
  if(contact.children.length)c.append(contact);
  if(r.phone&&r.phone_note)c.append(el('p',r.phone_note,'meta'));
  if(r.contact_how){const p=el('p',null,'meta');p.append(el('strong','How to reach them: '),document.createTextNode(r.contact_how));c.append(p);}
  else if(!direct(r)){const p=el('p','No phone, email or website is listed for this program yet. ','meta');
    if(r.link_kind==='gov')p.append(document.createTextNode('The government page linked here has the application steps.'));
    else{const a=el('a','call 2-1-1');a.href='tel:211';p.append(document.createTextNode('The link goes to a source, not to the program itself, so '),a,document.createTextNode(' to confirm how to apply.'));}
    c.append(p);}
  const meta=el('p',null,'meta');meta.append(document.createTextNode(r.reviewed_on?'Source page checked '+r.reviewed_on+'. ':'Source page linked. '));
  const sv=el('button','Save to my list','save');sv.type='button';sv.setAttribute('aria-pressed',String(saved.has(r.id)));
  sv.addEventListener('click',()=>{if(saved.has(r.id))saved.delete(r.id);else if(saved.size<60)saved.add(r.id);sv.setAttribute('aria-pressed',String(saved.has(r.id)));
    if(onlySaved){if(!saved.size)onlySaved=false;render();}else updateLinks(sel());});
  c.append(sv);
  if(navigator.share){const sh=el('button','Share','save share');sh.type='button';sh.setAttribute('aria-label','Share '+r.name);
    sh.addEventListener('click',()=>{const u=new URL(location.href);u.search='';const p=new URLSearchParams();if(r.state!=='US')p.set('state',r.state);p.set('saved',r.id);p.set('view','saved');
      navigator.share({title:r.name,text:r.name+(r.phone?' - '+r.phone:''),url:u.href+'?'+p.toString()}).catch(()=>{});});
    c.append(document.createTextNode(' '),sh);}
  const fix=el('a','Report a problem');fix.href='send.html?about='+encodeURIComponent(r.name+' (record '+r.id+')')+'#correction';meta.append(fix);c.append(meta);
  return c;
}
// Nothing matches: offer one-tap ways to widen the search, then the national lines and directories that know every area
// (2-1-1 and the Eldercare Locator, from the national records, and the directories listed at the foot of the page)
const LOCAL_LINES=['us-211','us-eldercare-locator'];
function emptyState(s){
  const box=el('div',null,'card empty');box.id='empty';const name=STATES[s.state]||s.state;
  box.append(el('h3','Nothing matches all of these choices'));
  const tools=el('p',null,'tools'),add=(label,fn)=>{const b=el('button',label,'secondary');b.type='button';b.addEventListener('click',()=>{onlySaved=false;fn();render();toResults();});tools.append(b,document.createTextNode(' '));};
  if(s.q)add('Clear the search word “'+$('f-q').value.trim()+'”',()=>{$('f-q').value='';});
  if(s.county)add('Show all of '+name,()=>{$('f-county').value='';});
  if(s.category)add('Show every type of help',()=>{$('f-cat').value='';});
  if(s.audience)add('Show help for any disability',()=>{$('f-aud').value='';});
  if(tools.children.length){box.append(el('p','Try a wider search:'),tools);}
  if(!s.state)box.append(el('p','Choose your state above to add its local programs.'));
  box.append(el('h4','Or ask someone who knows your area'));
  const ul=el('ul');
  for(const id of LOCAL_LINES){const r=main.find(x=>x.id===id);if(!r)continue;const li=el('li');li.append(el('strong',r.name));
    const row=el('span',null,'contact');const t=r.phone&&tel(r.phone);if(t){const a=el('a','Call '+r.phone);a.href=t;row.append(a);}
    const site=r.web&&/^https:\/\//.test(r.web)?r.web:r.url;if(site&&/^https:\/\//.test(site)){const a=el('a','Website (new tab)');a.href=site;a.rel='noopener';a.target='_blank';row.append(a);}
    li.append(document.createTextNode(' '),row);ul.append(li);}
  const li=el('li'),a=el('a','National directories for every state');a.href='#locators';li.append(a,document.createTextNode(': Centers for Independent Living, assistive technology programs and disability rights agencies.'));ul.append(li);
  box.append(ul);return box;
}
// "Before you call": what to have ready and what to ask, for each kind of help
function prep(k){
  const g=GUIDES[k];if(!g||!(g.ready&&g.ready.length))return null;
  const d=el('details',null,'prep');d.append(el('summary','Before you call: what to have ready and what to ask'));
  const add=(title,items)=>{if(!items||!items.length)return;d.append(el('h4',title));const ul=el('ul');for(const x of items)ul.append(el('li',x));d.append(ul);};
  add('Have ready',g.ready);add('Ask',g.ask);
  d.append(el('p','These are general reminders. Each program sets its own rules, so ask what it needs.','meta'));
  return d;
}
function drawNeeds(s){
  // chip counts are for everything in the state, not just the saved list
  const was=onlySaved;onlySaved=false;try{drawChips(s);}finally{onlySaved=was;}
}
function drawChips(s){
  const box=$('needs');box.textContent='';
  for(const [k,label] of NEEDS){
    const t={...s,category:k,q:s.q},n=all().filter(r=>matches(r,t)||general(r,t)).length;
    const b=el('button',label+(k?' ('+n+')':''),'need');b.type='button';if(ICONS.has(k))b.prepend(needIcon(k));b.setAttribute('aria-pressed',String(s.category===k));
    if(k&&!n&&s.category!==k)b.disabled=true;
    b.addEventListener('click',()=>{onlySaved=false;$('f-cat').value=k;render();toResults();});box.append(b);
  }
}
// After a need is chosen with a button, take the reader to the list (the chips redraw, so focus would be lost anyway)
function toResults(){const h=$('results-h');if(!h)return;h.setAttribute('tabindex','-1');if(h.scrollIntoView)h.scrollIntoView();h.focus({preventScroll:true});}
// The map (assets/help-map.js, with Leaflet) follows the filters, and choosing on it sets them.
// Without it (no JavaScript map support, or the file did not load) the section stays hidden and the menus do the same job.
function pickCounty(state,c){const box=$('f-county');if(![...box.options].some(o=>o.value===c))fillCounties(state,c);box.value=(low(box.value)===low(c))?'':c;render();}
function pickState(code){chooseState(code,'');}
function paintMap(m,s){
  // The map is a way to pick a place, not a ranking: no county or state is shaded or labeled by how many programs
  // list it (owner direction, November 23, 2026).
  const sec=$('statemap'),name=STATES[s.state]||s.state;
  sec.hidden=false;
  if(!s.state){$('map-h').textContent='Map of help in every state';$('map-summary').textContent='Choose a state on the map or in the list beside it, or use your location, to see its programs.';}
  else{$('map-h').textContent='Map of help in '+name;
    $('map-summary').textContent='Help that serves all of '+name+' is listed below. Tap a county on the map, or choose it in the list beside the map, to add the local help there.';}
  const ok=window.MTMap.help({state:s.state,county:s.county,geo:m,names:STATES,
    onState:pickState,onCounty:c=>pickCounty(s.state,c),
    onLocate:(st,county,geo)=>{if(geo&&Array.isArray(geo.counties))mapCache[st]=geo;chooseState(st,county);}});
  if(!ok)sec.hidden=true;
}
let pendingCounty=q.get('county')||'';
function drawMap(s){
  const sec=$('statemap');if(!sec)return;
  if(!window.MTMap||!window.MTMap.ok()||!mainOk){sec.hidden=true;return;}
  if(!s.state){paintMap(null,s);return;}
  if(mapCache[s.state]){paintMap(mapCache[s.state],s);return;}
  const tok=++mapTok;
  (window.MTMap.counties||(st=>fetch('data/geo/'+st+'.json').then(r=>r.json())))(s.state).catch(()=>null).then(m=>{
    if(!m||!Array.isArray(m.counties)){sec.hidden=true;return;}
    mapCache[s.state]=m;if(tok!==mapTok)return;
    fillCounties(s.state,$('f-county').value||pendingCounty);pendingCounty='';render();});
}
function render(){
  const s=sel(),out=$('results');out.textContent='';
  if(mainOk&&s.state&&!got[s.state]){const name=STATES[s.state]||s.state;
    $('status').textContent=failed[s.state]&&!getting[s.state]?'The programs for '+name+' could not load. Please reload, or browse the plain list of every state.':'Loading the programs for '+name+'…';
    $('jump').hidden=true;$('needs').textContent='';drawMap(s);updateLinks(s);return;}
  const found=all().filter(r=>matches(r,s)),also=all().filter(r=>general(r,s));
  const name=STATES[s.state]||s.state,terr=TERRITORIES.has(s.state);
  const jump=[];
  const draw=(recs,pre,lvl)=>{const groups={};for(const r of recs)(groups[r.category]=groups[r.category]||[]).push(r);
    for(const k of ORDER){const g=groups[k];if(!g)continue;g.sort((a,b)=>pin(a)-pin(b)||rank(a)-rank(b)||direct(b)-direct(a)||a.name.localeCompare(b.name));
      const head=el('div',null,'cat-head');head.id=pre+k;if(!pre.startsWith('any'))jump.push([pre+k,(cats[k]||k),g.length]);head.append(el(lvl,(cats[k]||k)+' ('+g.length+')'),el('p',(GUIDES[k]&&GUIDES[k].blurb)||''));
      const pr=prep(k);if(pr)head.append(pr);
      const list=el('div',null,'list');for(const r of g)list.append(card(r,s));out.append(head,list);}};
  draw(found,'cat-','h3');
  if(mainOk&&!onlySaved&&!found.length&&!also.length)out.append(emptyState(s));
  if(also.length){const h=el('h3','Also for people with any disability ('+also.length+')','any-head');h.id='any-disability';
    out.append(h,el('p','These programs serve people with any disability, including '+(auds[s.audience]||'this group').toLowerCase()+'.','any-note'));
    draw(also,'any-cat-','h4');jump.push(['any-disability','Any disability',also.length]);}
  const nav=$('jump');nav.textContent='';nav.hidden=jump.length<2;if(jump.length>1){nav.append(el('span','Jump to: '));for(const [k,n,c] of jump){const a=el('a',n+' ('+c+')');a.href='#'+k;nav.append(a);}}
  drawNeeds(s);drawMap(s);
  const luul=$('featured-state-wa');if(luul)luul.hidden=s.state!=='WA';
  const who=s.audience&&auds[s.audience]?auds[s.audience]:'';
  let msg;
  if(!s.state)msg=(found.length+also.length?'Showing '+(found.length+also.length)+' national '+(found.length+also.length===1?'resource':'resources')+' that work in every state. ':'No national resources match these choices. ')+'Choose your state to add local programs.';
  else if(found.length||also.length)msg='Showing '+(found.length+also.length)+(found.length+also.length===1?' program':' programs')+' for '+name+(s.county?', '+s.county+' County':'')+'.'+(s.county?' '+countyNote(found,s):'');
  else msg='No programs match these choices yet for '+name+'. Try a wider search below.';
  if(who&&(found.length||also.length))msg+=' '+found.length+' made for '+who+' come first; '+also.length+' for people with any disability follow.';
  if(terr&&found.length)msg+=' This list covers the main public agencies for '+name+'; fewer community programs are listed than for the states. The DIAL database under Aging and disability navigation lists more, and national lines are shown too; ask each one whether it serves '+name+'.';
  if(s.state&&!terr&&!s.county&&!s.category&&(!s.audience||s.audience==='veterans')&&vso.some(r=>r.state===s.state))msg+=' Choose a county to also see its veterans service office.';
  if(onlySaved)msg=found.length?'Showing your '+found.length+' saved '+(found.length===1?'program':'programs')+(s.state?' for '+name:'')+'. Copy, email, text or print this list to keep it.':'None of your saved programs are in '+(name||'this list')+'. Press My saved list again to see everything.';
  if(!mainOk)msg='The directory could not load. Please reload, or browse the plain list of every state.';
  $('status').textContent=msg;
  updateLinks(s);
}
function updateLinks(s){
  const u=new URLSearchParams();if(s.state)u.set('state',s.state);if(s.county)u.set('county',s.county);if(s.category)u.set('category',s.category);if(s.audience)u.set('audience',s.audience);if($('f-q').value.trim())u.set('q',$('f-q').value.trim());
  if(saved.size)u.set('saved',[...saved].join(','));if(onlySaved)u.set('view','saved');
  const qs=u.toString();history.replaceState(null,'',qs?'?'+qs:location.pathname);
  const sb=$('f-saved');if(sb){sb.hidden=!saved.size;sb.setAttribute('aria-pressed',String(onlySaved));$('f-saved-n').textContent=String(saved.size);}
  // Email and text links carry the page link, and in the saved view the names and phone numbers too
  const place=s.state?(STATES[s.state]||s.state)+(s.county?', '+s.county:''):'every state';
  const subj='Disability help for '+place+' (Mobility Talk)';
  let body='Here is a list of disability programs for '+place+' from Mobility Talk:\n'+location.href;
  if(onlySaved){const pick=all().filter(r=>saved.has(r.id)&&(r.state==='US'||r.state===s.state)).slice(0,15);
    if(pick.length)body='My saved disability programs from Mobility Talk:\n\n'+pick.map(r=>r.name+(r.phone?' - '+r.phone:'')).join('\n')+'\n\nFull list with links: '+location.href;}
  const em=$('f-email');if(em)em.href='mailto:?subject='+encodeURIComponent(subj)+'&body='+encodeURIComponent(body);
  const sm=$('f-sms');if(sm)sm.href='sms:?&body='+encodeURIComponent(body);
  const st=s.state&&!TERRITORIES.has(s.state)?s.state:'';
  const hl=$('handout-link');if(hl)hl.href='handout.html'+(s.state?'?state='+encodeURIComponent(s.state):'');
  $('guide-link').href='https://guide.vethomeguard.org/'+(st?'?state='+encodeURIComponent(st):'');
}
function init(){
  const st=$('f-state'),cat=$('f-cat'),aud=$('f-aud');
  for(const k of ORDER){const o=el('option',cats[k]||k);o.value=k;cat.append(o);}
  for(const k of Object.keys(auds)){const o=el('option',auds[k]);o.value=k;aud.append(o);}
  const wantState=(q.get('state')||'').toUpperCase();st.value=Object.hasOwn(STATES,wantState)?wantState:'';
  if(ORDER.includes(q.get('category')))cat.value=q.get('category');
  if(Object.hasOwn(auds,q.get('audience')||''))aud.value=q.get('audience');
  $('f-q').value=q.get('q')||'';
  fillCounties(st.value,q.get('county')||'');
  render();
  // local-help.html?zip=43334 (the home page's ZIP box sends people here when it cannot look the ZIP up itself)
  const z=q.get('zip');if(z&&!st.value&&$('f-zip')){$('f-zip').value=z;useZip(z);}
}
// "Morrow" reads as Morrow County, a Louisiana parish as a parish; Virginia's independent cities and Alaska's
// boroughs and census areas already say what they are
function countyName(st,c){if(/\bcity$/i.test(c)||st==='AK'||st==='DC'||TERRITORIES.has(st))return c;return c+(st==='LA'?' Parish':' County');}
// A ZIP code fills in the state and county (assets/zip-lookup.js); the ZIP code itself is never sent anywhere
function useZip(v){
  const box=$('f-zip-status');if(!box||!window.MTZip)return;
  const raw=String(v==null?'':v).trim(),z=window.MTZip.clean(raw);
  if(!z){box.textContent=raw?'A ZIP code has five numbers, like 43334. You can also choose your state from the list.':'';return;}
  box.textContent='Looking up '+z+'…';
  window.MTZip.find(z).then(hit=>{
    if(!hit||!Object.hasOwn(STATES,hit.state)){box.textContent='We could not find ZIP code '+z+'. Please choose your state from the list. ZIP codes in Puerto Rico and the other U.S. territories are not in this lookup yet.';return;}
    const name=STATES[hit.state];zipHit=hit;pendingCounty=hit.county;
    box.textContent=hit.county?z+' is in '+countyName(hit.state,hit.county)+', '+name+'. The list shows help for that county and for all of '+name+'.':z+' is in '+name+'. You can choose your county from the list.';
    chooseState(hit.state,hit.county);
  },()=>{box.textContent='The ZIP code list could not load. Please choose your state from the list.';});
}
function wire(){
  const zip=$('f-zip');
  if(zip){$('f-zip-go').addEventListener('click',()=>useZip(zip.value));
    zip.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();useZip(zip.value);}});}
  $('f-state').addEventListener('change',()=>{pendingCounty='';zipHit=null;if($('f-zip')){$('f-zip').value='';$('f-zip-status').textContent='';}chooseState($('f-state').value,'');});
  for(const id of ['f-county','f-cat','f-aud'])$(id).addEventListener('change',render);
  $('f-q').addEventListener('input',render);
  $('f-print').addEventListener('click',()=>window.print());
  const sb=$('f-saved');if(sb)sb.addEventListener('click',()=>{onlySaved=!onlySaved&&saved.size>0;render();});
  // Phones and tablets get their own share sheet (messages, email, any app); elsewhere the copy, email and text buttons do it
  const sh=$('f-share');if(sh&&navigator.share){sh.hidden=false;sh.addEventListener('click',()=>{const s=sel();
    navigator.share({title:'Disability help'+(s.state?' for '+(STATES[s.state]||s.state):'')+' | Mobility Talk',url:location.href}).catch(()=>{});});}
  $('f-copy').addEventListener('click',()=>{const b=$('f-copy'),done=()=>{b.textContent='Link copied';setTimeout(()=>{b.textContent='Copy link to this list';},2000);};
    if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(location.href).then(done,()=>{b.textContent='Copy the address bar link';});else b.textContent='Copy the address bar link';});
  $('filters').addEventListener('submit',e=>{e.preventDefault();render();});
  $('f-clear').addEventListener('click',()=>{onlySaved=false;$('f-county').value='';$('f-cat').value='';$('f-aud').value='';$('f-q').value='';render();});
}
wire();
fetch('data/local/US.json').then(r=>{if(!r.ok)throw 0;return r.json();}).then(d=>{main=d.records;cats=d.categories;auds=d.audiences||{};mainOk=true;
  const want=(q.get('state')||'').toUpperCase();return loadState(Object.hasOwn(STATES,want)?want:'').then(init);
}).catch(()=>{init();});
}());
