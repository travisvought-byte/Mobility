# Temporary: page through Kentucky's public list view the way its own Next link does.
import re, subprocess, html, sys
base='https://transportation.ky.gov/TransportationDelivery/Lists/Public%20Transportation%20Providers/AllItems.aspx'
url=base; seen=set()
import os
os.makedirs('out',exist_ok=True)
for i in range(25):
    out=f'out/ky-p{i:02d}.keep'
    code=subprocess.run(['curl','-gsL','--max-time','90','-A','mobilitytalk.org data pipeline (+https://mobilitytalk.org/about.html)','-o',out,'-w','%{http_code}',url],capture_output=True,text=True).stdout
    open('out/status.txt','a').write(f'ky-p{i:02d} {code} {url}\n')
    import os
    if not os.path.exists(out): break
    t=open(out,errors='ignore').read()
    cands=[html.unescape(x) for x in re.findall(r'(\?Paged=TRUE[^"\'\\]*?PageFirstRow=\d+[^"\'\\]*)',t.replace('\\u0026','&'))]
    cands=[x for x in cands if 'PagedPrev' not in x]
    if not cands: break
    nxt=max(cands,key=lambda x:int(re.search(r'PageFirstRow=(\d+)',x).group(1))).split('"')[0].split('&quot;')[0].replace('{','%7B').replace('}','%7D')
    if nxt in seen: break
    open('out/status.txt','a').write('ky-next '+nxt+'\n')
    seen.add(nxt); url=base+nxt
