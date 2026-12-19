// Home: the "Rather talk to a person?" helplines come from directory records, with their source and checked date.
const assert=require('node:assert/strict'),fs=require('node:fs'),{JSDOM}=require('jsdom');
const d=new JSDOM(fs.readFileSync('index.html','utf8')).window.document;
const recs=Object.fromEntries(JSON.parse(fs.readFileSync('data/local-programs.json','utf8')).records.map(r=>[r.id,r]));
const box=d.querySelector('#needs .helplines');assert(box,'helplines sit inside "What do you need help with?"');
const items=[...box.querySelectorAll('.helpline-list li')];assert.equal(items.length,6);
const want={'211':'us-211','Eldercare Locator':'us-eldercare-locator','Social Security':'us-ssa-disability-apply','ADA National Network':'us-ada-national-network','Job Accommodation Network':'us-jan','Ticket to Work Help Line':'us-ticket-to-work-find-help'};
for(const li of items){const name=li.querySelector('strong').textContent,r=recs[want[name]];assert(r,'record for '+name);
 const call=li.querySelector('a.callbtn');assert.equal(call.textContent,'Call '+r.phone);assert.equal(call.getAttribute('href'),'tel:'+r.phone.replace(/\D/g,''));
 assert.equal(li.querySelector('small a').getAttribute('href'),r.url,'source link for '+name);
 const [y,m,dd]=r.reviewed_on.split('-');assert(li.querySelector('small').textContent.includes(+dd+', '+y),'checked date for '+name);
 assert.equal(li.querySelector('svg').getAttribute('aria-hidden'),'true','icon is decorative');}
assert(box.querySelector('a[href="tel:711"]'),'relay note');
console.log('PASS home helplines: six free national lines from directory records, each with source and checked date');
