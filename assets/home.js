/* Home page: carry the chosen state into the need links. Nothing is saved or sent; the choice lives only in the links on this page. */
(function(){
  'use strict';
  var sel=document.getElementById('need-state');if(!sel)return;
  var links=document.querySelectorAll('#needgrid a[href^="local-help.html"],#whorow a[href^="local-help.html"]');
  var finder=document.getElementById('home-state');
  var page=document.getElementById('need-statepage');
  function slug(t){return String(t).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');}
  var county='';
  function apply(){
    var st=sel.value;
    for(var i=0;i<links.length;i++){
      var a=links[i],u=a.getAttribute('href').split('?'),q=new URLSearchParams(u[1]||'');
      if(st)q.set('state',st);else q.delete('state');
      if(st&&county)q.set('county',county);else q.delete('county');
      a.setAttribute('href',u[0]+'?'+q.toString());
    }
    // the state page card goes straight to the chosen state's own page
    if(page)page.setAttribute('href',st?'states/'+slug(sel.options[sel.selectedIndex].text)+'.html':'states/index.html');
    // keep the next-step finder below in step when it has this state (it covers the 50 states and D.C.)
    if(finder&&st&&finder.querySelector('option[value="'+st+'"]'))finder.value=st;
  }
  sel.addEventListener('change',function(){county='';var s=document.getElementById('need-zip-status');if(s)s.textContent='';apply();});
  // A ZIP code fills in the state and the county (assets/zip-lookup.js). The lookup runs on this page and the
  // ZIP code is not sent; without the lookup the form simply opens the local help page, which does the same.
  var zf=document.getElementById('need-zip-form'),zin=document.getElementById('need-zip'),zst=document.getElementById('need-zip-status');
  function cname(st,c){if(/\bcity$/i.test(c)||st==='AK'||st==='DC')return c;return c+(st==='LA'?' Parish':' County');}
  if(zf&&zin&&zst&&window.MTZip&&window.fetch){
    zf.addEventListener('submit',function(e){
      e.preventDefault();
      var raw=zin.value.trim(),z=window.MTZip.clean(raw);
      if(!z){zst.textContent='A ZIP code has five numbers, like 43334. You can also choose your state from the list.';zin.focus();return;}
      zst.textContent='Looking up '+z+'…';
      window.MTZip.find(z).then(function(hit){
        var opt=hit&&sel.querySelector('option[value="'+hit.state+'"]');
        if(!opt){zst.textContent='We could not find ZIP code '+z+'. Please choose your state from the list. ZIP codes in Puerto Rico and the other U.S. territories are not in this lookup yet.';return;}
        sel.value=hit.state;county=hit.county;apply();
        zst.textContent=(hit.county?z+' is in '+cname(hit.state,hit.county)+', '+opt.text+'.':z+' is in '+opt.text+'.')+' Now choose what you need below, and the list will open for '+(hit.county?'that county':'that state')+'.';
      },function(){zst.textContent='The ZIP code list could not load. Please choose your state from the list.';});
    });
  }
  var want=(new URLSearchParams(location.search).get('state')||'').toUpperCase();
  if(want&&sel.querySelector('option[value="'+want+'"]'))sel.value=want;
  apply();
})();
