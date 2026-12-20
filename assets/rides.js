/* Rides page: pick a state or type a ZIP code and see that state's Medicaid ride lines, the lines for your county first.
   The ZIP code is looked up on this page (assets/zip-lookup.js) and is never sent. Without this script every state's
   card stays on the page. The choice is kept in the address (?state=OH or ?zip=43334) so the page can be shared. */
(function(){
  'use strict';
  var form=document.getElementById('ridefind');if(!form)return;
  var zip=document.getElementById('ride-zip'),sel=document.getElementById('ride-state'),status=document.getElementById('ride-status');
  var none=document.getElementById('ride-none'),noneH=document.getElementById('ride-none-h'),noneDir=document.getElementById('ride-none-dir');
  var jump=document.getElementById('ride-jump'),cards=[].slice.call(document.querySelectorAll('.ride-state'));
  var names={};[].forEach.call(sel.options,function(o){if(o.value)names[o.value]=o.textContent;});
  // county names compared the way the directory compares them ("St. Louis" and "Saint Louis" are one county)
  function nk(s){return String(s||'').toLowerCase().replace(/\bsaint\b/g,'st').replace(/[^a-z0-9]/g,'');}
  function say(t){status.textContent=t;}
  function all(){cards.forEach(function(c){c.hidden=false;reset(c);});none.hidden=true;jump.hidden=false;}
  function reset(c){[].forEach.call(c.querySelectorAll('.ridelines > li'),function(li){li.hidden=false;li.classList.remove('yours');var b=li.querySelector('.yours-badge');if(b)b.remove();});
    var more=c.querySelector('.ride-more');if(more)more.remove();}
  function show(code,county){
    var card=document.querySelector('.ride-state[data-state="'+code+'"]');
    cards.forEach(function(c){c.hidden=c!==card;reset(c);});jump.hidden=true;
    if(!card){none.hidden=false;noneH.textContent=names[code]||code;noneDir.href='local-help.html?state='+code+'&category=transportation';
      noneDir.textContent=(names[code]||code)+' rides and transportation in the directory';
      say('No ride line confirmed on '+(names[code]||code)+'\u2019s own Medicaid page yet. See below for what to do.');return;}
    none.hidden=true;
    var list=card.querySelector('.ridelines'),lis=[].slice.call(list.children),mine=[],hidden=0;
    if(county){
      lis.forEach(function(li){var cs=(li.getAttribute('data-counties')||'').split('|').filter(Boolean);
        if(!cs.length)return;
        if(cs.some(function(x){return nk(x)===nk(county);})){mine.push(li);li.classList.add('yours');var b=document.createElement('span');b.className='badge yours-badge';b.textContent='Your county';li.insertBefore(b,li.firstChild);}
        else{li.hidden=true;hidden++;}});
      for(var i=mine.length-1;i>=0;i--)list.insertBefore(mine[i],list.firstChild);
      if(hidden){var m=document.createElement('p');m.className='ride-more';var btn=document.createElement('button');btn.type='button';btn.className='secondary';
        btn.textContent='Show the lines for every '+(names[code]||code)+' county';btn.addEventListener('click',function(){lis.forEach(function(li){li.hidden=false;});m.remove();});
        m.appendChild(btn);list.parentNode.insertBefore(m,list.nextSibling);}
    }
    say((county&&mine.length?'Showing the Medicaid ride line for '+county+' County, '+(names[code]||code)+'.':'Showing Medicaid ride lines for '+(names[code]||code)+'.')+' Use the Call buttons to dial.');
  }
  function remember(k,v){try{var u=new URL(location.href);u.searchParams.delete('state');u.searchParams.delete('zip');if(v)u.searchParams.set(k,v);u.hash='find';history.replaceState(null,'',u.toString());}catch(e){}}
  function byZip(v,push){
    var z=window.MTZip&&MTZip.clean(v);
    if(!z){say('Type a 5-digit ZIP code, or choose your state.');zip.focus();return;}
    say('Looking up '+z+'\u2026');
    MTZip.find(z).then(function(hit){
      if(!hit){say('That ZIP code is not in our list. Choose your state instead.');return;}
      sel.value=hit.state;show(hit.state,hit.county);if(push)remember('zip',z);
    }).catch(function(){say('The ZIP code list did not load. Choose your state instead.');});
  }
  form.hidden=false;
  form.addEventListener('submit',function(e){e.preventDefault();byZip(zip.value,true);});
  sel.addEventListener('change',function(){if(sel.value){zip.value='';show(sel.value,'');remember('state',sel.value);}else{all();say('Showing every state.');remember('','');}});
  var q=new URLSearchParams(location.search),qs=(q.get('state')||'').toUpperCase(),qz=q.get('zip');
  if(qz){zip.value=qz;byZip(qz,false);}else if(qs&&names[qs]){sel.value=qs;show(qs,'');}
}());
