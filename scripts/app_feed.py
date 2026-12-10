#!/usr/bin/env python3
"""The app feed: app/v1/manifest.json plus one file per state, D.C. and territory, one for help open across the U.S.
and one for help outside the U.S.

The free Mobility Talk phone app (the shared guide-app template, also used by Afromaps and the Veteran Resource Guide)
downloads these files so a state's listings work with no signal. The format is "guide-feed" version 1, the same for
every guide in the family.

Built from the same canonical files as the pages, never from the pages:
  - programs: data/local-programs.json (every state, D.C., territory and U.S.-wide record)
  - county veterans offices: data/county-veterans-offices.json
  - outside the U.S.: data/world.json (each country's listings and the help that works in any country)
Every field a record has is kept: the common fields the app shows, and everything else under "more".

Points: programs that serve named counties get the area-weighted middle of each county's outline in data/geo/<ST>.json
("county"), which the app labels as approximate. Statewide and nationwide help has no point. Nothing is placed at a
street address.

Compact JSON with sorted keys and no clock times, so a build with no data change writes the same bytes.
Run by `npm run build`; `python3 scripts/app_feed.py --check` says whether app/v1/ is up to date.
Checked by tests/app-feed.cjs.
"""
import hashlib
import json
import re
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parents[1]
FOLDER = 'app/v1'
FORMAT = 'guide-feed'
VERSION = 1
BASE = 'https://mobilitytalk.org/'
TERRITORIES = {'AS', 'GU', 'MP', 'PR', 'VI'}
STATUS = {
    'official_search_extract_only': 'Only a search excerpt was read; confirm the details.',
    'directory_listed': 'Taken from a directory listing, not the program’s own page; confirm the details.',
    'published_directory': 'Taken from a published directory; confirm the details.',
    'news_reported': 'Taken from a news report; confirm the details.',
}
# Fields carried in the common listing fields; everything else a record has goes under "more".
USED = ('id', 'name', 'category', 'description', 'next_step', 'constraints', 'phone', 'phone_note', 'contact_how',
        'email', 'web', 'url', 'reviewed_on')
EMAIL = re.compile(r'^[^@\s]+@[^@\s]+\.[a-z]{2,}$', re.I)
UNIT_END = re.compile(r'(County|Parish|Borough|Census Area|Municipality|City)$')
# What a "county" is called in each place; the districts of the small territories, D.C. and Alaska's boroughs and
# census areas are named on their own.
UNIT = {'LA': ('Parish', 'parishes'), 'PR': ('Municipio', 'municipios')}
NO_UNIT = {'AK', 'DC', 'GU', 'AS', 'MP', 'VI'}


def _dump(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(',', ':'), sort_keys=True) + '\n'


def _load(rel):
    return json.loads((ROOT / rel).read_text(encoding='utf-8'))


def _join(items):
    items = list(items)
    return ', '.join(items[:-1]) + ' and ' + items[-1] if len(items) > 1 else ''.join(items)


def slug(name):
    """The state page slug, as scripts/build_state_pages.py makes it."""
    return re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')


def county_label(name, st):
    if st in NO_UNIT or UNIT_END.search(name):
        return name
    return f'{name} {UNIT.get(st, ("County",))[0]}'


def place(r, state_name):
    if r['scope'] == 'national':
        return 'Across the U.S.'
    names = r.get('counties') or []
    if r['scope'] != 'counties' or not names:
        return f'Anywhere in {state_name}'
    st = r['state']
    if len(names) > 4:
        plural = 'areas' if st in NO_UNIT else UNIT.get(st, ('', 'counties'))[1]
        return f'{len(names)} {plural} in {state_name}'
    if st in NO_UNIT:
        return f'{_join(names)}, {state_name}'
    if len(names) == 1:
        return f'{county_label(names[0], st)}, {state_name}'
    return f'{_join(names)} {UNIT.get(st, ("", "counties"))[1]}, {state_name}'


def centroid(multipolygon):
    """Area-weighted middle of a county outline (lon/lat rings; the first ring of each polygon is the outside, the
    rest are holes). Returns (lat, lon)."""
    total = cx = cy = 0.0
    for poly in multipolygon:
        for i, ring in enumerate(poly):
            a = x = y = 0.0
            for (x0, y0), (x1, y1) in zip(ring, ring[1:] + ring[:1]):
                c = x0 * y1 - x1 * y0
                a += c
                x += (x0 + x1) * c
                y += (y0 + y1) * c
            if not a:
                continue
            sign = 1 if i == 0 else -1
            w = abs(a) / 2 * sign
            total += w
            cx += x / (6 * (a / 2)) * w
            cy += y / (6 * (a / 2)) * w
    if not total:
        ring = multipolygon[0][0]
        return sum(p[1] for p in ring) / len(ring), sum(p[0] for p in ring) / len(ring)
    return cy / total, cx / total


def geo(st):
    """(box [minLat, minLon, maxLat, maxLon], {county name: (lat, lon)}) from data/geo/<ST>.json."""
    g = _load(f'data/geo/{st}.json')
    b = g['b']  # lon/lat
    middles = {}
    for c in g['counties']:
        lat, lon = centroid(c['p'])
        if lon < -180:  # Alaska's outlines move the far Aleutians west of -180 so the state draws in one piece
            lon += 360
        for n in [c['n']] + list(c.get('a') or []):  # 'a': other spellings the outlines accept
            middles.setdefault(n, (round(lat, 4), round(lon, 4)))
    return [b[1], b[0], b[3], b[2]], middles


def notes_for(r):
    out = [c for c in (r.get('constraints') or []) if c]
    out += [r[k] for k in ('phone_note', 'contact_how') if r.get(k)]
    if STATUS.get(r.get('record_status')):
        out.append(STATUS[r['record_status']])
    return out


def _email(value):
    value = (value or '').strip()
    return value if EMAIL.match(value) else ''


def listing(r, region, state_name, middles, audiences):
    counties = (r.get('counties') or []) if r['scope'] == 'counties' else []
    points = []
    for c in counties:
        if c in middles:
            lat, lon = middles[c]
            points.append({'lat': lat, 'lon': lon, 'precision': 'county', 'label': county_label(c, r['state'])})
    if r['scope'] == 'national':
        page = f'{BASE}local-help.html?q={quote(r["name"], safe="")}'
    else:
        page = f'{BASE}local-help.html?state={r["state"]}&q={quote(r["name"], safe="")}'
        if len(counties) == 1:
            page += f'&county={quote(counties[0], safe="")}'
    source = r.get('url') or (r.get('sources') or [''])[0]
    more = {k: v for k, v in r.items() if k not in USED}
    if r.get('email') and not _email(r['email']):
        more['email'] = r['email']
    return {
        'id': r['id'],
        'name': r['name'],
        'category': r['category'],
        'categories': [r['category']],
        'group': '',
        'region': region,
        'place': place(r, state_name),
        'summary': r.get('description') or '',
        'how_to_start': r.get('next_step') or '',
        'who': '; '.join(audiences.get(a, a) for a in r.get('audience') or []),
        'notes': notes_for(r),
        'phone': r.get('phone') or '',
        'email': _email(r.get('email')),
        'web': r.get('web') or '',
        'address': None,
        'points': points,
        'source': {'url': source, 'checked': r.get('reviewed_on') or ''},
        'page': page,
        'more': more,
    }


def world_listing(r, country, sections):
    """A listing from data/world.json: country is None for help that works in any country."""
    notes = [r['phone_note']] if r.get('phone_note') else []
    if STATUS.get(r.get('record_status')):
        notes.append(STATUS[r['record_status']])
    more = {k: v for k, v in r.items() if k not in ('id', 'name', 'what', 'how', 'phone', 'phone_note', 'email', 'url', 'reviewed_on', 'section')}
    if country:
        more['section'] = sections.get(r['section'], r['section'])
        more['country'] = {k: v for k, v in country.items() if k != 'resources'}
        page, where, cat = f'{BASE}countries/{country["slug"]}.html', country['name'], 'world_' + r['section'].replace('-', '_')
    else:
        page, where, cat = f'{BASE}world.html', 'Any country', 'world_anywhere'
    return {
        'id': r['id'],
        'name': r['name'],
        'category': cat,
        'categories': [cat],
        'group': '',
        'region': 'WORLD',
        'place': where,
        'summary': r.get('what') or '',
        'how_to_start': r.get('how') or '',
        'who': '',
        'notes': notes,
        'phone': r.get('phone') or '',
        'email': _email(r.get('email')),
        'web': r.get('url') or '',
        'address': None,
        'points': [],
        'source': {'url': (r.get('sources') or [''])[0] or r.get('url') or '', 'checked': r.get('reviewed_on') or ''},
        'page': page,
        'more': more,
    }


def state_names():
    import sys
    sys.path.insert(0, str(ROOT / 'scripts'))
    from build_mobility_routes import STATES, TERRITORIES as T  # noqa: E402
    return dict(STATES, **T)


def build():
    """[(code, name, kind, page, rows, box)] in order: the states and D.C., the territories, U.S.-wide, outside the U.S."""
    programs = _load('data/local-programs.json')
    offices = _load('data/county-veterans-offices.json')
    audiences = dict(programs.get('audiences') or {})
    records = programs['records'] + offices['records']
    names = state_names()
    codes = sorted({r['state'] for r in records} - {'US'}, key=lambda c: (c in TERRITORIES, names[c]))
    out = []
    for code in codes:
        name = names[code]
        page = f'{BASE}states/{slug(name)}.html'
        if not (ROOT / 'states' / f'{slug(name)}.html').exists():
            raise SystemExit(f'app feed: no state page for {code} at states/{slug(name)}.html')
        box, middles = geo(code)
        rows = [listing(r, code, name, middles, audiences) for r in records if r['state'] == code]
        out.append((code, name, 'territory' if code in TERRITORIES else 'state', page, rows, box))
    us = [listing(r, 'US', 'the U.S.', {}, audiences) for r in records if r['state'] == 'US']
    out.append(('US', 'Across the U.S.', 'national', f'{BASE}local-help.html', us, None))
    world = _load('data/world.json')
    sections = world['sections']
    rows = [world_listing(r, None, sections) for r in world['worldwide']]
    rows += [world_listing(r, c, sections) for c in world['countries'] for r in c['resources']]
    out.append(('WORLD', 'Outside the U.S.', 'world', f'{BASE}world.html', rows, None))
    return out, programs['categories'], sections


def outputs():
    """{path: text} for app/v1/."""
    regions, categories, sections = build()
    result = {}
    listed = []
    for code, name, kind, page, rows, box in regions:
        seen = set()
        for row in rows:
            if row['id'] in seen:
                raise SystemExit(f'app feed {code}: two listings share the id {row["id"]}')
            seen.add(row['id'])
        rows.sort(key=lambda x: (x['name'].lower(), x['id']))
        body = _dump({'format': FORMAT, 'version': VERSION, 'region': code, 'listings': rows})
        fname = f'regions/{code.lower()}.json'
        result[f'{FOLDER}/{fname}'] = body
        data = body.encode('utf-8')
        dates = [x['source']['checked'] for x in rows if x['source']['checked']]
        listed.append({
            'code': code, 'name': name, 'kind': kind, 'page': page, 'file': fname,
            'count': len(rows), 'with_points': sum(1 for x in rows if x['points']), 'at_street_address': 0,
            'bytes': len(data), 'sha1': hashlib.sha1(data).hexdigest(), 'box': box,
            'updated': max(dates) if dates else '',
        })
    cats = [{'key': k, 'label': v, 'group': ''} for k, v in categories.items()]
    cats += [{'key': 'world_' + k.replace('-', '_'), 'label': v, 'group': ''} for k, v in sections.items()]
    cats.append({'key': 'world_anywhere', 'label': 'Help in any country', 'group': ''})
    manifest = {
        'format': FORMAT, 'version': VERSION,
        # Changes whenever any region file changes; no clock time, so a build with nothing new writes the same files.
        'edition': hashlib.sha1(''.join(x['sha1'] for x in listed).encode()).hexdigest()[:12],
        'updated': max(x['updated'] for x in listed),
        'guide': {
            'id': 'mobility', 'name': 'Mobility Talk', 'tagline': 'Keep moving. Find your next step.',
            'description': ('Free, source-linked disability help in every state: benefits, equipment repair, ramps, '
                            'rides, in-home help, work, vision and hearing, and your rights.'),
            'site': BASE, 'corrections': 'travis@vethomeguard.org',
        },
        'groups': [],
        'categories': cats,
        'regions': listed,
        'points_note': ('Programs for named counties are placed at the middle of the county, so distances are '
                        'approximate. Statewide and nationwide help has no point.'),
        'credits': [
            {'name': 'us-atlas 3.0.1 (U.S. Census Bureau cartographic boundaries, ISC license)',
             'url': 'https://github.com/topojson/us-atlas', 'for': 'county outlines and county middle points'},
        ],
    }
    result[f'{FOLDER}/manifest.json'] = _dump(manifest)
    return result


if __name__ == '__main__':
    import sys
    files = outputs()
    folder = ROOT / FOLDER
    keep = {ROOT / n for n in files}
    if '--check' in sys.argv:
        stale = [n for n, t in files.items() if not (ROOT / n).exists() or (ROOT / n).read_text(encoding='utf-8') != t]
        stale += [str(p.relative_to(ROOT)) for p in (folder / 'regions').glob('*.json') if p not in keep]
        if stale:
            raise SystemExit('app feed out of date (run npm run build): ' + ', '.join(stale[:5]))
        print(f'{FOLDER} is up to date.')
        sys.exit(0)
    for old in (folder / 'regions').glob('*.json') if (folder / 'regions').exists() else []:
        if old not in keep:
            old.unlink()
    for name, text in files.items():
        path = ROOT / name
        path.parent.mkdir(parents=True, exist_ok=True)
        if not path.exists() or path.read_text(encoding='utf-8') != text:
            path.write_text(text, encoding='utf-8')
    print(f'Wrote {FOLDER}: {len(files) - 1} regions, {sum(len(t.encode()) for t in files.values()):,} bytes.')
