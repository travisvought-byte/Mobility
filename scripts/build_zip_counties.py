#!/usr/bin/env python3
"""Write the ZIP code table that lets a visitor type a ZIP code instead of choosing a state and county.

Source: U.S. Census Bureau, 2020 ZCTA to County Relationship File
(https://www2.census.gov/geo/docs/maps-data/data/rel2020/zcta520/tab20_zcta520_county20_natl.txt).
Each ZIP Code Tabulation Area is given to the county that holds most of its land. That reduction was already made
by the sister guide Yoga Mom Talk (repository travisvought-byte/Ohiomom, scripts/county_data.py, files
assets/us/z<digit>.json and the county names in assets/us/<state>.json, built November 16, 2026). This script
reads those files from a checkout of that repository, so the same Census table serves both sites:

    python3 scripts/build_zip_counties.py ../ohiomom

Output: data/zip/z<first digit>.json, {"asof", "source", "c": ["OH|Morrow", ...], "z": {"43334": index}}.
County names are the ones this directory uses (data/geo/<ST>.json). A ZIP whose county this directory names
differently (Connecticut's planning regions, which replaced its counties in 2022, and Alaska's 2019 split of
Valdez-Cordova) keeps its state and no county, so the visitor still lands on the right state.
A ZIP Code Tabulation Area is the Census Bureau's version of a ZIP code; a handful of post-office-box-only ZIP
codes are not in it, and the page then asks for the state instead. Nothing here is an address.
"""
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_geo import FIPS  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'data' / 'zip'
SOURCE = 'https://www2.census.gov/geo/docs/maps-data/data/rel2020/zcta520/tab20_zcta520_county20_natl.txt'
SUFFIX = re.compile(r'\s+(County|Parish|City and Borough|Borough|Census Area|Municipality|Municipio|Planning Region)$')


def nk(s):
    s = s.lower().replace('saint ', 'st. ').replace('sainte ', 'ste. ')
    return re.sub(r'[^a-z0-9]', '', s)


def main(src):
    src = Path(src)
    names = {}
    for f in sorted((src / 'assets' / 'us').glob('[a-z][a-z].json')):
        for fips, c in json.loads(f.read_text()).get('c', {}).items():
            if c.get('n'):
                names[fips] = c['n']
    asof = json.loads((src / 'assets' / 'us' / 'oh.json').read_text()).get('asof', '')
    ours = {}
    for st in set(FIPS.values()):
        p = ROOT / 'data' / 'geo' / f'{st}.json'
        if not p.exists():
            continue
        idx = {}
        for c in json.loads(p.read_text())['counties']:
            for n in [c['n']] + list(c.get('a') or []):
                idx[nk(n)] = c['n']
        ours[st] = idx

    def county(fips):
        st = FIPS.get(fips[:2])
        if not st:
            return None, None
        full = names.get(fips, '')
        idx = ours.get(st, {})
        for cand in (full, SUFFIX.sub('', full)):
            if cand and nk(cand) in idx:
                return st, idx[nk(cand)]
        return st, ''

    tables = {}
    missed = {}
    for d in '0123456789':
        p = src / 'assets' / 'us' / f'z{d}.json'
        for z, fips in json.loads(p.read_text()).items():
            st, c = county(fips)
            if not st:
                continue
            if not c:
                missed[fips] = names.get(fips, fips)
            tables.setdefault(z[0], {})[z] = f'{st}|{c}'
    OUT.mkdir(parents=True, exist_ok=True)
    total = 0
    for d, t in sorted(tables.items()):
        keys = sorted(set(t.values()))
        pos = {k: i for i, k in enumerate(keys)}
        body = {'asof': asof, 'source': SOURCE, 'c': keys, 'z': {z: pos[v] for z, v in sorted(t.items())}}
        (OUT / f'z{d}.json').write_text(json.dumps(body, separators=(',', ':')) + '\n')
        total += len(t)
    print(f'{total} ZIP codes; {len(missed)} counties kept at state level: '
          + ', '.join(sorted(set(missed.values())))[:600])


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
