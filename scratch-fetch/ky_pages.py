# Temporary: page through Kentucky's public list view the way its own Next link does.
import re, subprocess, html, sys
base='https://transportation.ky.gov/TransportationDelivery/Lists/Public%20Transportation%20Providers/AllItems.aspx'
url=base; seen=set()
for i in range(25):
    out=f'out/ky-p{i:02d}.keep'
    code=subprocess.run(['curl','-sL','--max-time','90','-A','mobilitytalk.org data pipeline (+https://mobilitytalk.org/about.html)','-o',out,'-w','%{http_code}',url],capture_output=True,text=True).stdout
    open('out/status.txt','a').write(f'ky-p{i:02d} {code} {url}\n')
    t=open(out,errors='ignore').read()
    m=re.search(r'(\?Paged=TRUE[^"\'\\]*?PageFirstRow=\d+[^"\'\\]*)',t.replace('\\u0026','&'))
    if not m: break
    nxt=html.unescape(m.group(1))
    if nxt in seen: break
    seen.add(nxt); url=base+nxt
