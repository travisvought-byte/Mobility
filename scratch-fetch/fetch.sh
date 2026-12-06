#!/bin/bash
# Temporary: fetch official state transit provider lists (sandbox proxy can't reach these hosts).
set -u
cd scratch-fetch; mkdir -p out; rm -f out/status.txt
while read -r name url; do
  hdr=(); case "$name" in ky-api) hdr=(-H 'Accept: application/json;odata=nometadata');; esac
  code=$(curl -sL --max-time 90 "${hdr[@]}" -A 'mobilitytalk.org data pipeline (+https://mobilitytalk.org/about.html)' -o "out/$name.raw" -w '%{http_code} %{content_type}' "$url")
  echo "$name $code $url" >> out/status.txt
  case "$name" in ky-api|ga-programs-raw) mv "out/$name.raw" "out/$name.keep"; continue;; esac
  if file "out/$name.raw" | grep -q PDF; then pdftotext -layout "out/$name.raw" "out/$name.txt"; rm "out/$name.raw";
  else python3 -c "import sys,html,re;t=open(sys.argv[1],errors='ignore').read();t=re.sub(r'(?s)<(script|style)[^>]*>.*?</\1>','',t);links=re.findall(r'href=\"(https?://[^\"]+)\"[^>]*>([^<]{2,80})<',t);t=re.sub(r'<br\s*/?>|</(p|li|tr|div|h\d)>','\n',t);t=html.unescape(re.sub(r'<[^>]+>',' ',t));t=re.sub(r'[ \t]+',' ',t);t=re.sub(r'\n\s*\n+','\n',t);open(sys.argv[2],'w').write(t+'\n\nLINKS\n'+'\n'.join(u+' | '+x.strip() for u,x in links))" "out/$name.raw" "out/$name.txt"; rm "out/$name.raw"; fi
done < urls.txt
python3 ky_pages.py
