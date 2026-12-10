// The phone app's offline data (app/v1/, guide-feed version 1, built by scripts/app_feed.py): one file per state,
// D.C. and territory with listings, plus U.S.-wide and outside the U.S.; each file matches the manifest's count, size
// and SHA-1; every listing names its source and the date it was checked and uses a known category; county points sit
// inside their region's box and are labeled as county middles, never as street addresses; app/ stays out of the
// sitemap and is not blocked by robots.txt; and the files on disk are exactly what the builder makes.
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process');
const DIR='app/v1',DATE=/^\d{4}-\d{2}-\d{2}$/,sha1=b=>crypto.createHash('sha1').update(b).digest('hex');
const m=JSON.parse(fs.readFileSync(DIR+'/manifest.json','utf8'));
assert.equal(m.format,'guide-feed');assert.equal(m.version,1);
assert.equal(m.guide.id,'mobility');assert.equal(m.guide.site,'https://mobilitytalk.org/');assert.equal(m.guide.corrections,'travis@vethomeguard.org');
assert(m.guide.tagline&&m.guide.description,'guide wording');
assert.deepEqual(m.groups,[]);assert(m.points_note&&m.credits.length,'points note and credits');
assert(DATE.test(m.updated),'updated');
assert.equal(m.edition,sha1(m.regions.map(r=>r.sha1).join('')).slice(0,12),'edition follows the region files');
const cats=new Set(m.categories.map(c=>c.key));assert.equal(cats.size,m.categories.length,'category keys are unique');
for(const c of m.categories)assert(c.label&&c.group==='',c.key);
// Every state code in the data has a region; territories, U.S.-wide and outside the U.S. have the right kinds.
const recs=[...JSON.parse(fs.readFileSync('data/local-programs.json','utf8')).records,...JSON.parse(fs.readFileSync('data/county-veterans-offices.json','utf8')).records];
for(const k of Object.keys(JSON.parse(fs.readFileSync('data/local-programs.json','utf8')).categories))assert(cats.has(k),'category '+k);
const codes=new Set(recs.map(r=>r.state));
assert.deepEqual(new Set(m.regions.map(r=>r.code)),new Set([...codes,'WORLD']),'one region per state code, plus WORLD');
const TERR=new Set(['AS','GU','MP','PR','VI']);
const files=fs.readdirSync(DIR+'/regions');assert.equal(files.length,m.regions.length,'no stray region files');
let total=0,points=0;const ids=new Set(),dataIds=new Set(recs.map(r=>r.id));
for(const r of m.regions){
 assert.equal(r.kind,r.code==='US'?'national':r.code==='WORLD'?'world':TERR.has(r.code)?'territory':'state',r.code+' kind');
 assert.equal(r.file,'regions/'+r.code.toLowerCase()+'.json');
 const body=fs.readFileSync(DIR+'/'+r.file);
 assert.equal(body.length,r.bytes,r.code+' bytes');assert.equal(sha1(body),r.sha1,r.code+' sha1');
 const f=JSON.parse(body);
 assert.equal(f.format,'guide-feed');assert.equal(f.version,1);assert.equal(f.region,r.code);
 assert.equal(f.listings.length,r.count,r.code+' count');assert(r.count>0,r.code+' has listings');
 assert.equal(r.with_points,f.listings.filter(x=>x.points.length).length,r.code+' with_points');assert.equal(r.at_street_address,0);
 assert(r.page.startsWith('https://mobilitytalk.org/'),r.code+' page');
 if(r.kind==='state'||r.kind==='territory'){
  assert(/^https:\/\/mobilitytalk\.org\/states\/[a-z-]+\.html$/.test(r.page)&&fs.existsSync(r.page.slice(25)),r.code+' state page '+r.page);
  assert(Array.isArray(r.box)&&r.box.length===4&&r.box[0]<r.box[2]&&r.box[1]<r.box[3],r.code+' box');
 }else assert.equal(r.box,null,r.code+' box');
 assert.equal(r.updated,f.listings.map(x=>x.source.checked).sort().at(-1),r.code+' updated');
 for(const x of f.listings){
  const where=r.code+'/'+x.id;
  assert(x.id&&x.name&&!ids.has(x.id),where+' id');ids.add(x.id);
  if(r.kind!=='world')assert(dataIds.has(x.id),where+' comes from the data');
  assert.equal(x.region,r.code,where);
  assert(cats.has(x.category)&&x.categories.includes(x.category)&&x.categories.every(c=>cats.has(c)),where+' category '+x.category);
  assert.equal(x.group,'',where);
  assert(/^https?:\/\//.test(x.source.url),where+' source url');assert(DATE.test(x.source.checked),where+' check date');
  assert(x.page.startsWith('https://mobilitytalk.org/'),where+' page');
  assert(x.place&&typeof x.summary==='string'&&Array.isArray(x.notes)&&x.notes.every(n=>typeof n==='string'&&n),where+' text');
  assert(x.more&&typeof x.more==='object'&&x.address===null,where);
  for(const k of ['phone','email','web','who','how_to_start'])assert.equal(typeof x[k],'string',where+' '+k);
  if(x.email)assert(/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(x.email),where+' email');
  for(const p of x.points){
   assert.equal(p.precision,'county',where+' precision');assert(p.label,where+' label');
   assert(p.lat>=-90&&p.lat<=90&&p.lon>=-180&&p.lon<=180,where+' coordinates');
   const [a,b,c,d]=r.box,inLon=[p.lon,p.lon-360].some(l=>l>=b&&l<=d); // Alaska's box runs past -180
   assert(p.lat>=a&&p.lat<=c&&inLon,where+' point inside '+r.code);points++;
  }
  if(r.kind==='national'||r.kind==='world')assert.equal(x.points.length,0,where+' no point');
 }
 total+=r.count;
}
assert.equal(total,ids.size);
assert(total>8000,'listings '+total);
// Ohio: a county program sits at its county's middle and links the local help page filtered to that county.
const oh=JSON.parse(fs.readFileSync(DIR+'/regions/oh.json','utf8')).listings;
const del=oh.find(x=>x.points.length===1&&x.points[0].label==='Delaware County');
assert(del&&Math.abs(del.points[0].lat-40.28)<0.1&&Math.abs(del.points[0].lon+83.0)<0.1,'Delaware County, Ohio middle');
assert(del.page.includes('state=OH')&&del.page.includes('&county=Delaware'),del.page);
// Served, not indexed: robots.txt does not block app/, and the sitemap does not list it.
const robots=fs.readFileSync('robots.txt','utf8');assert(!/Disallow:\s*\/(app|\s*$)/m.test(robots),'robots.txt blocks the feed');
assert(!fs.readFileSync('sitemap.xml','utf8').includes('/app/'),'feed in sitemap');
assert(!fs.readFileSync('.gitignore','utf8').split('\n').some(l=>/^\/?app\/?/.test(l.trim())),'.gitignore drops the feed');
// The files on disk are exactly what scripts/app_feed.py makes (also proves rebuilds are byte-identical).
execFileSync('python3',['scripts/app_feed.py','--check'],{stdio:'pipe'});
console.log(`PASS: app feed, ${m.regions.length} regions, ${total} listings and ${points} county points, each with its source and check date.`);
