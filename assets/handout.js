/* Printable one-page handout. Reads the public directory files (national, then the chosen state's); nothing typed or chosen is saved or sent. */
(function(){
  'use strict';
  var $=function(i){return document.getElementById(i);};
  var STATES=JSON.parse($('state-data').textContent),TERR={};
  try{TERR=JSON.parse(($('territory-data')||{}).textContent||'{}');}catch(e){TERR={};}
  var THE={MP:1,VI:1};
  var ORDER=['crisis','benefits','independent_living','equipment','rights_legal','work_school','children','sensory','dd_board','navigation','transportation','funding','peer_support','ramps_home'];
  var NATIONAL=['us-988-lifeline','us-211','us-711-relay','us-ssa-disability-apply','us-ada-information-line','us-hud-housing-agency','us-medicare-equipment-repair','us-ship-medicare-counseling','us-wipa-benefits-counseling','us-icanconnect','us-tsa-cares'];
  var MAX_STATE=12,PER_CAT=2,records=[],cats={};
  var sel=$('h-state');
  function group(label,map){
    var g=document.createElement('optgroup');g.label=label;
    Object.keys(map).forEach(function(k){var o=document.createElement('option');o.value=k;o.textContent=map[k];g.appendChild(o);});
    sel.appendChild(g);
  }
  group('States and D.C.',STATES);
  if(Object.keys(TERR).length)group('U.S. territories',TERR);
  function isTerr(st){return Object.prototype.hasOwnProperty.call(TERR,st);}
  function nameOf(st){return STATES[st]||TERR[st]||st;}
  function place(st){return (THE[st]?'the ':'')+nameOf(st);}
  function el(tag,text,cls){var e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;}
  function first(text){
    var s=String(text||'').replace(/\s+/g,' ').trim(),re=/[.!?](?=\s|$)/g,m,cut=0;
    while((m=re.exec(s))){
      var pre=s.slice(0,m.index);
      if(m[0]==='.'&&(/(^|[\s(])(?:[A-Z]\.)*[A-Z]$/.test(pre)||/\b(?:St|Dr|Mr|Mrs|Ms|Inc|Jr|Sr|No|vs|etc)$/.test(pre)))continue;
      cut=m.index+1;break;
    }
    s=cut?s.slice(0,cut):s;return s.length>150?s.slice(0,147).replace(/\s+\S*$/,'')+'…':s;
  }
  function host(r){var w=r.web&&/^https:\/\//.test(r.web)?r.web:'';if(!w)return '';try{return new URL(w).hostname.replace(/^www\./,'');}catch(e){return '';}}
  function rank(r){return (r.record_status==='official_source_reviewed'?0:r.record_status==='official_search_extract_only'?1:2);}
  function item(r){
    var d=el('div',null,'sheet-item');
    d.appendChild(el('p',r.name,'sheet-name'));
    d.appendChild(el('p',first(r.description),'sheet-desc'));
    var c=[];if(r.phone)c.push('Phone: '+r.phone);var h=host(r);if(h)c.push(h);
    d.appendChild(el('p',c.join('  ·  '),'sheet-contact'));
    return d;
  }
  function pick(st){
    var pool=records.filter(function(r){return r.state===st&&r.scope==='statewide'&&r.category!=='veterans'&&r.phone;});
    var out=[];
    ORDER.forEach(function(k){
      pool.filter(function(r){return r.category===k;}).sort(function(a,b){return rank(a)-rank(b)||a.name.localeCompare(b.name);}).slice(0,PER_CAT).forEach(function(r){out.push(r);});
    });
    return out.slice(0,MAX_STATE);
  }
  function draw(){
    var st=sel.value,sheet=$('sheet');
    if(!st||!records.length){sheet.hidden=true;$('h-print').disabled=!st;return;}
    var name=place(st),terr=isTerr(st);
    $('sheet-title').textContent='Mobility and disability help in '+name;
    $('sheet-us-h').textContent=terr?'National lines (ask whether each one serves '+name+')':'Anywhere in the United States';
    var a=$('sheet-state');a.textContent='';pick(st).forEach(function(r){a.appendChild(item(r));});
    var b=$('sheet-us');b.textContent='';
    NATIONAL.forEach(function(id){var r=records.filter(function(x){return x.id===id;})[0];if(r&&r.phone)b.appendChild(item(r));});
    var n=a.children.length;
    $('sheet-foot').textContent='Printed from mobilitytalk.org/handout.html?state='+st+'. More programs'+(terr?' are':', rules and county-level help are')+' at mobilitytalk.org/local-help.html?state='+st+'. Confirm hours and eligibility by phone.';
    sheet.hidden=false;$('h-print').disabled=false;
    var wide=terr?'territory-wide':'statewide';
    $('h-status').textContent=n?'Showing '+n+' '+wide+' contacts for '+name+' and '+b.children.length+' national hotlines.':'No '+wide+' phone contacts are listed for '+name+' yet. The national hotlines below still apply.';
    history.replaceState(null,'','?state='+encodeURIComponent(st));
  }
  // National lines come from data/local/US.json; each state's own contacts load when that state is chosen (data/local/<code>.json)
  var got={},failed={};
  function show(){
    var st=sel.value;
    if(!st||got[st]){draw();return;}
    $('sheet').hidden=true;$('h-status').textContent='Loading the contacts for '+place(st)+'…';
    getJSON('data/local/'+st+'.json').then(function(d){if(!got[st]){records=records.concat(d.records||[]);got[st]=true;}if(sel.value===st)draw();})
      .catch(function(){if(sel.value===st)$('h-status').textContent='The contacts for '+place(st)+' could not load. Please reload, or use the local help finder.';});
  }
  function getJSON(u){return fetch(u).then(function(r){if(!r.ok)throw 0;return r.json();});}
  sel.addEventListener('change',show);
  $('h-print').addEventListener('click',function(){window.print();});
  $('h-copy').addEventListener('click',function(){
    var link='https://mobilitytalk.org/handout.html'+(sel.value?'?state='+encodeURIComponent(sel.value):'');
    var ok=function(){$('h-status').textContent='Link copied.';};
    var fail=function(){$('h-status').textContent='Copy this link: '+link;};
    if(navigator.clipboard&&window.isSecureContext)navigator.clipboard.writeText(link).then(ok,fail);else fail();
  });
  var want=(new URLSearchParams(location.search).get('state')||'').toUpperCase();
  if(Object.prototype.hasOwnProperty.call(STATES,want)||isTerr(want))sel.value=want;
  $('h-print').disabled=!sel.value;
  getJSON('data/local/US.json').then(function(d){records=d.records;cats=d.categories;show();}).catch(function(){$('h-status').textContent='The directory could not load. Please reload, or use the local help finder.';});
})();
