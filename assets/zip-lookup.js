/* ZIP code to state and county, inside the page. The ZIP code is never sent: the page downloads this site's own
   list of ZIP codes that start with the same digit (data/zip/z<digit>.json, from the Census Bureau's 2020 ZIP Code
   Tabulation Area to county table; see scripts/build_zip_counties.py) and looks it up here. */
(function(){
  'use strict';
  var cache={};
  function load(d){
    if(!cache[d])cache[d]=fetch('data/zip/z'+d+'.json').then(function(r){if(!r.ok)throw new Error('zip table');return r.json();})
      .catch(function(e){delete cache[d];throw e;});
    return cache[d];
  }
  // "43334", "43334-1234" or " 43334 " all read as 43334; anything else is not a ZIP code
  function clean(v){var m=String(v==null?'':v).trim().match(/^(\d{5})(?:[-\s]?\d{4})?$/);return m?m[1]:'';}
  // Resolves to {zip, state, county} (county may be ''), or null when the ZIP code is not in the table.
  // Rejects only when the table could not be downloaded.
  function find(v){
    var z=clean(v);if(!z)return Promise.resolve(null);
    return load(z.charAt(0)).then(function(t){
      var i=t.z[z];if(i==null)return null;var p=String(t.c[i]).split('|');return {zip:z,state:p[0],county:p[1]||''};
    });
  }
  window.MTZip={clean:clean,find:find};
}());
