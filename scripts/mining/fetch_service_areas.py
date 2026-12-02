#!/usr/bin/env python3
"""Find the counties each transit agency actually serves, from its published stops.

Usage: python3 scripts/mining/fetch_service_areas.py

Needs ordinary internet access (GitHub's runners; the cloud sessions behind this site cannot reach the source).
Reads the U.S. DOT Bureau of Transportation Statistics National Transit Map stops layer (NTAD, built from the
agencies' own GTFS feeds, U.S. government work), places every stop in its county with data/geo, and writes
pipeline/raw/ntm-service-counties.json: NTD ID -> {"ST|County": stop count}. An agency that runs only
demand-response rides with no published stops does not appear.
"""
import json, sys, time, urllib.parse, urllib.request
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
LAYER = ('https://services.arcgis.com/xOi1kZaI0eWDREZv/arcgis/rest/services/'
         'NTAD_National_Transit_Map_Stops/FeatureServer/0/query')
UA = {'User-Agent': 'mobilitytalk.org open-data pipeline (+https://mobilitytalk.org/about.html)'}
OUT = ROOT / 'pipeline' / 'raw' / 'ntm-service-counties.json'


def get(params):
    url = LAYER + '?' + urllib.parse.urlencode(params)
    for attempt in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r:
                return json.load(r)
        except Exception as e:
            print('retry', attempt, e, file=sys.stderr); time.sleep(5 * (attempt + 1))
    raise SystemExit('source unreachable')


def bbox(ring):
    xs = [p[0] for p in ring]; ys = [p[1] for p in ring]
    return min(xs), min(ys), max(xs), max(ys)


def inside(x, y, ring):
    hit = False
    for (x1, y1), (x2, y2) in zip(ring, ring[1:] + ring[:1]):
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1: hit = not hit
    return hit


def counties():
    out = []
    for f in sorted((ROOT / 'data' / 'geo').glob('[A-Z][A-Z].json')):
        for c in json.load(open(f))['counties']:
            for poly in c['p']:
                out.append((bbox(poly[0]), poly, f.stem + '|' + c['n']))
    return out


def main():
    geo = counties()
    n = get({'where': "ntd_id IS NOT NULL AND ntd_id <> ''", 'returnCountOnly': 'true', 'f': 'json'}).get('count')
    print('stops in layer', n, file=sys.stderr)
    found, seen, offset, total, last = {}, set(), 0, 0, -1
    while True:
        d = get({'where': f"OBJECTID > {last} AND ntd_id IS NOT NULL AND ntd_id <> ''",
                 'outFields': 'OBJECTID,ntd_id,stop_lat,stop_lon', 'returnGeometry': 'false',
                 'orderByFields': 'OBJECTID', 'resultRecordCount': 2000, 'f': 'json'})
        feats = d.get('features', [])
        for ft in feats:
            a = ft['attributes']; last = max(last, a['OBJECTID'])
            try: x, y = float(a['stop_lon']), float(a['stop_lat'])
            except (TypeError, ValueError): continue
            key = (a['ntd_id'], round(x, 3), round(y, 3))
            if key in seen: continue
            seen.add(key)
            for (x0, y0, x1, y1), poly, name in geo:
                if x0 <= x <= x1 and y0 <= y <= y1 and inside(x, y, poly[0]) and not any(inside(x, y, h) for h in poly[1:]):
                    s = found.setdefault(str(a['ntd_id']), {}); s[name] = s.get(name, 0) + 1
                    break
        total += len(feats); offset += len(feats)
        if not feats: break
        if offset % 50000 < 2000: print('read', offset, file=sys.stderr)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    json.dump({'source': 'https://www.arcgis.com/home/item.html?id=NTAD_National_Transit_Map_Stops',
               'read_on': time.strftime('%Y-%m-%d'), 'stops_read': total, 'agencies': found},
              open(OUT, 'w'), indent=0, sort_keys=True)
    print('stops', total, 'agencies', len(found), 'agency-counties', sum(len(v) for v in found.values()))


if __name__ == '__main__':
    main()
