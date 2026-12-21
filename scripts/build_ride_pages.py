#!/usr/bin/env python3
"""A page for every ride service and every Ohio county (December 21, 2026), the way Find Bingo gives each hall a page.

Built only from data already in the repository:

  data/local-programs.json   the directory records (category "transportation"): every record read on its provider's own
                             page (official_source_reviewed), every Ohio ride record whatever its status (so all 88
                             counties have a page), and each statewide Medicaid rides record that rides.html names
  data/rides.json            each state's Medicaid ride lines block (lines, counties, when to book, what to have ready,
                             and the state Medicaid page they were read on): shown on that state's Medicaid rides page
  data/ride-addresses.json   street addresses copied from a record's own words; the build stops unless they are there
  data/geo/OH.json           Ohio's 88 county names

Pages written (all under rides/, so every link back to the site starts with ../):

  rides/index.html                 every state and territory with ride service pages
  rides/<state>.html               one state's ride services: Medicaid lines, county lines, transit and paratransit
  rides/<record id>.html           one ride service: phone and TTY, area served, who can ride, hours and fare where its
                                   description gives them, address and map link only where the data has a street
                                   address, how to book, its sources and checked date, other services nearby
  rides/ohio-<county>-county.html  one Ohio county: every service that serves it, Ohio's Medicaid ride lines, statewide help

Hours, fare and who can ride are the record's own description sentences, sorted under those headings (nothing is
reworded); the rest of the description stays under "About this service". finalize_pages.py then adds the menu, the
footer links, the sister guides, the read-aloud control and the visit counter, and lists every page in sitemap.xml.
"""
import html, json, re
from datetime import date
from pathlib import Path
from urllib.parse import quote
from site_parts import tel, icon, RELAY, ABOUT_LINK, sister
from build_topic_guides import STATE_NAMES

ROOT = Path(__file__).resolve().parents[1]
BASE = 'https://mobilitytalk.org/'
OUT = ROOT / 'rides'
E = lambda s: html.escape(str(s), quote=True)
digits = lambda s: re.sub(r'\D', '', str(s or ''))[-10:]
# transportation records that are not a ride: parking placards, and the Section 5310 funding program
NOT_RIDES = {'parking-placard', 'section-5310'}


def slug(name): return re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')


def load():
    recs = {r['id']: r for r in json.loads((ROOT / 'data/local-programs.json').read_text())['records']}
    rides = json.loads((ROOT / 'data/rides.json').read_text())
    blocks = {b['record']: b for b in next(s for s in rides['sections'] if s.get('ride_lines'))['ride_lines']['states']}
    return recs, rides, blocks


def ride_records(recs=None, blocks=None):
    """The records that get a page: transportation records read on their own page, every Ohio ride record, and each
    statewide Medicaid rides record that rides.html names. National records stay on rides.html."""
    if recs is None: recs, _, blocks = load()
    out = {i: r for i, r in recs.items() if r.get('category') == 'transportation' and r['state'] != 'US'
           and r.get('family') not in NOT_RIDES and (r['record_status'] == 'official_source_reviewed' or r['state'] == 'OH')}
    for i in blocks: out[i] = recs[i]
    return dict(sorted(out.items()))


def record_href(rid): return f'rides/{rid}.html'
def state_href(code): return f'rides/{slug(STATE_NAMES[code])}.html'
def county_href(county): return f'rides/ohio-{slug(county)}-county.html'


def nice(d):
    y, m, dd = map(int, d.split('-'))
    return date(y, m, dd).strftime('%B ') + str(dd) + f', {y}'


def the(code): return ('the ' if code in ('MP', 'VI', 'DC') else '') + STATE_NAMES[code]


def short(s, n):
    s = str(s)
    return s if len(s) <= n else s[:n - 1].rsplit(' ', 1)[0].rstrip(',;:') + '…'


# --- splitting a description into its sentences, so hours, fare and who can ride can be shown under those headings ---
ABBR = {'st', 'dr', 'ave', 'mt', 'u.s', 'inc', 'no', 'co', 'ft', 'rd', 'blvd', 'jr', 'sr', 'vs', 'dept', 'ext', 'approx', 'e.g', 'i.e', 'n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw', 'mr', 'ms', 'mrs', 'rt', 'hwy'}
DAYS = r'(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|Weekdays|Eastern|Central|Mountain|Pacific|ET|CT|MT|PT)\b'


def sentences(text):
    text = re.sub(r'\s+', ' ', str(text or '')).strip()
    out, start = [], 0
    for m in re.finditer(r'[.!?](?=\s+[A-Z0-9(“"$])', text):
        before = text[start:m.end()]
        last = re.search(r'(\S+)$', before).group(1).lower().rstrip('.')
        after = text[m.end():].lstrip()
        if last in ABBR or re.fullmatch(r'[a-z]', last): continue
        if last in ('a.m', 'p.m') and re.match(DAYS + '|to\\b|and\\b|or\\b|\\d', after): continue
        out.append(before.strip()); start = m.end()
    if text[start:].strip(): out.append(text[start:].strip())
    return out


HOURS = re.compile(r'\b(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|weekdays|weekends|daily|24 hours|hours)\b|\d\s?[ap]\.m\.', re.I)
FARE = re.compile(r'\$\d|\bfares?\b|\bfree\b|no charge|\bdonations?\b|\bcosts?\b|\bco-?pay', re.I)
WHO = re.compile(r'\beligib|\bqualif|\b(?:60|62|65|55|50) (?:and|or) (?:older|over)\b|\bolder adults\b|\bseniors?\b|\bdisabilit|\bopen to\b|\bfor anyone\b|\bthe general public\b|\bresidents?\b|\bmembers?\b|\bveterans?\b|\bwho cannot\b|\bcertified\b', re.I)


def sort_facts(r):
    """The description's sentences under Who can ride, Hours and Fare: a sentence goes under the heading whose words come
    first in it ("Rides for residents 60 and older, Monday to Friday" is about who can ride); the rest is About."""
    got = {'hours': [], 'fare': [], 'who': [], 'about': []}
    for s in sentences(r.get('description')):
        hits = [(m.start(), k) for k, rx in (('who', WHO), ('hours', HOURS), ('fare', FARE)) for m in [rx.search(s)] if m]
        got[min(hits)[1] if hits else 'about'].append(s)
    return got


TTY = re.compile(r'\b(?:TTY|TDD)\b[^0-9]{0,24}?((?:1[- .])?\(?\d{3}\)?[- .]\d{3}[- .]\d{4}|711)', re.I)


def tty_for(r):
    for t in [r.get('phone_note'), r.get('next_step'), r.get('description')] + list(r.get('constraints') or []):
        m = TTY.search(str(t or ''))
        if m: return m.group(1)
    return None


def https(u): return u if u and str(u).startswith('https://') else None


def site_link(r): return https(r.get('web')) or https(r.get('url'))


def ext(href, label):
    return f'<a href="{E(href)}" rel="noopener" target="_blank">{E(label)}<span class="vh"> (new tab)</span></a>'


def host(u): return re.sub(r'^www\.', '', u.split('/')[2])


GOV = re.compile(r'\b(?:County|City of|Village of|Township|Department|Authority|Transit District|Regional Transit|Commission|Board|State|Medicaid|Government|Metropolitan|Municipal)\b')


def addresses(r, A):
    """The record's street addresses from data/ride-addresses.json, each checked against the record's own words."""
    out = A.get(r['id']) or []
    text = re.sub(r'\s+', ' ', ' '.join([r.get('description') or '', r.get('next_step') or ''] + list(r.get('constraints') or [])))
    for a in out:
        for k in ('street', 'city', 'zip'):
            if a.get(k): assert a[k] in text, f'{r["id"]}: address {k} "{a[k]}" is not in the record text'
    return out


def one_line(a, code): return f'{a["street"]}, {a["city"]}, {code}' + (f' {a["zip"]}' if a.get('zip') else '')


def map_link(a, code):
    return 'https://www.google.com/maps/search/?api=1&query=' + quote(one_line(a, code))


def area_text(r):
    c = r['counties']
    if r['scope'] == 'statewide' or not c: return 'All of ' + the(r['state'])
    word = 'County' if len(c) == 1 else 'counties'
    if r['state'] in ('LA',): word = 'Parish' if len(c) == 1 else 'parishes'
    if r['state'] in ('AK',): word = 'Borough' if len(c) == 1 else 'boroughs and census areas'
    return (', '.join(c[:-1]) + ' and ' + c[-1] if len(c) > 1 else c[0]) + ' ' + word + ', ' + STATE_NAMES[r['state']]


def area_html(r, pre):
    """Service area; in Ohio each county name links to that county's ride page."""
    if r['state'] != 'OH' or r['scope'] == 'statewide' or not r['counties']: return E(area_text(r))
    c = [f'<a href="{pre}{county_href(x)}">{E(x)}</a>' for x in r['counties']]
    return (', '.join(c[:-1]) + ' and ' + c[-1] if len(c) > 1 else c[0]) + (' County' if len(c) == 1 else ' counties') + ', Ohio'


# --- page chrome: the same menu and footer as the state pages, written for pages one folder down ---
def up(s):
    return re.sub(r'(href|src)="(?!https?:|mailto:|tel:|sms:|#|\.\./)([^"]*)"', lambda m: f'{m.group(1)}="../{m.group(2) if m.group(2) not in ("./", "") else ""}"', s)


NAV = up('<nav aria-label="Main"><a href="./">Home</a><a href="mobility-rights.html">Find your next step</a><a href="local-help.html">Local help &amp; programs</a><a href="states/index.html">All states</a><a href="world.html">Worldwide</a><a href="know-your-rights.html">Know your rights</a><a href="ramps-home-access.html">Ramps &amp; home access</a><a href="disability-advocacy.html">Advocacy</a><a href="mobility-independence.html">Repair &amp; adapt</a><a href="partner.html">Partner with us</a><a href="espanol.html" lang="es" hreflang="es">Español</a></nav>')
FOOT = up('<footer><p>Created and maintained by <a href="https://travisvought.com/">Travis Vought</a>. <a href="mailto:travis@vethomeguard.org">Corrections</a> · <a href="./">Home</a> · <a href="rides.html">Rides to medical appointments</a> · ' + ABOUT_LINK + '</p><p>Each ride service comes from its own published page or an official listing, with the date it was checked. Hours, fares and rules change, so call before you rely on them. This is general information, not legal or medical advice, and it does not decide eligibility. Nothing you choose here is saved or sent.</p></footer>')


def head(title, desc, path, crumbs, extra_ld=()):
    url = BASE + path
    assert len(desc) <= 155, (path, len(desc))
    items = [{'@type': 'ListItem', 'position': 1, 'name': 'Mobility Talk', 'item': BASE},
             {'@type': 'ListItem', 'position': 2, 'name': 'Rides to medical appointments', 'item': BASE + 'rides.html'}]
    for n, (nm, u) in enumerate(crumbs, 3): items.append({'@type': 'ListItem', 'position': n, 'name': nm, 'item': u})
    ld = [{'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': items}] + [dict({'@context': 'https://schema.org'}, **x) for x in extra_ld]
    LD = json.dumps(ld if len(ld) > 1 else ld[0], ensure_ascii=False).replace('<', '\\u003c')
    return ('<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">\n'
            f'<title>{E(title)} | Mobility Talk</title><meta name="description" content="{E(desc)}">'
            '<link rel="stylesheet" href="../assets/site.css">'
            f'<link rel="canonical" href="{url}"><meta property="og:type" content="website"><meta property="og:site_name" content="Mobility Talk">'
            f'<meta property="og:title" content="{E(title)}"><meta property="og:description" content="{E(desc)}"><meta property="og:url" content="{url}"><meta property="og:image" content="{BASE}assets/social-card.png"><meta name="twitter:card" content="summary_large_image"><meta name="theme-color" content="#183449">'
            f'<script type="application/ld+json">{LD}</script></head>\n'
            '<body><a class="skip" href="#main">Skip to main content</a>\n')


def page(title, desc, path, crumbs, eyebrow, h1, intro, body, ld=(), subject=None):
    corr = (f'<section><p>Missing a ride service or see something out of date? <a href="mailto:travis@vethomeguard.org?subject={E("Correction: " + (subject or h1))}">Tell us</a> '
            'and it will be checked against the official source.</p></section>')
    return (head(title, desc, path, crumbs, ld)
            + f'<header>{NAV}<small>{E(eyebrow)}</small><h1>{E(h1)}</h1><p class="lede">{intro}</p></header>\n'
            + f'<main id="main">{body}{corr}</main>{FOOT}</body></html>\n')


def more_guides(code):
    """Sister guides for the same visitors, beside the footer's full list. Ohio pages point at their Ohio sections."""
    items = [('veterans', 'https://guide.vethomeguard.org/', 'Veteran Resource Guide', 'veterans and their families: VA benefits and local veteran help')]
    if code == 'OH':
        items += [('navigation', 'https://www.findbingo.org/ohio/', 'Find Bingo: Ohio', 'bingo games and senior centers near you'),
                  ('children', 'https://www.yogamomtalk.com/ohio/', 'Yoga Mom Talk: Ohio', 'moms, parents and families')]
    else:
        items += [('navigation', 'https://www.findbingo.org/', 'Find Bingo', 'bingo games and senior centers near you'),
                  ('children', 'https://www.yogamomtalk.com/', 'Yoga Mom Talk', 'moms, parents and families')]
    items += [('globe', 'https://afromaps.org/', 'Afromaps', 'Black communities: organizing, land, funding and help'),
              ('map_pin', 'https://ninas-map.com/', "Nina's Map", 'Native and Indigenous people')]
    for _, h, _, _ in items: assert sister(h), h
    lis = ''.join(f'<li>{icon(ic)}<span>{ext(h, nm)}: {E(t)}</span></li>' for ic, h, nm, t in items)
    return f'<section aria-labelledby="guides-h"><h2 id="guides-h" class="cat-h">{icon("link", "hic")}More free guides</h2><ul class="iconlist">{lis}</ul></section>'


def status_note(r):
    d = nice(r['reviewed_on'])
    s = r['record_status']
    if s == 'official_source_reviewed': return f'Read on the provider’s own page on {d}.'
    if s == 'official_search_extract_only': return f'Taken from an official page’s search listing on {d}. Call to confirm details before you rely on them.'
    return f'From an official listing checked {d}; not yet read on the provider’s own page. Call to confirm details before you rely on them.'


def src_label(u):
    if 'data.transportation.gov' in u: return 'National Transit Database listing (Federal Transit Administration)'
    p = re.sub(r'^https?://[^/]+', '', u).split('?')[0].rstrip('/')
    return 'Source page: ' + host(u) + (short(p, 50) if p else '')


def svc_ld(r, url, adrs, lines):
    """schema.org for one ride service: a public agency or Medicaid program as a GovernmentService (its provider holding
    the address), anything else as a LocalBusiness. The address always names the state; the street only where known."""
    code = r['state']
    def pa(a=None):
        x = {'@type': 'PostalAddress', 'addressRegion': code, 'addressCountry': 'US'}
        if a:
            x['streetAddress'] = a['street']; x['addressLocality'] = a['city']
            if a.get('zip'): x['postalCode'] = a['zip']
        return x
    address = [pa(a) for a in adrs] or [pa()]
    address = address[0] if len(address) == 1 else address
    area = ([{'@type': 'State', 'name': STATE_NAMES[code]}] if r['scope'] == 'statewide' or not r['counties']
            else [{'@type': 'AdministrativeArea', 'name': f'{c} County, {STATE_NAMES[code]}' if code not in ('LA', 'AK') else f'{c}, {STATE_NAMES[code]}'} for c in r['counties']])
    phone = r.get('phone') or (lines[0]['phone'] if lines else None)
    gov = r.get('family') == 'nemt' or r['scope'] == 'statewide' or bool(GOV.search(r.get('org') or '')) or bool(GOV.search(r['name']))
    same = [u for u in [site_link(r)] if u]
    if gov:
        prov = {'@type': 'GovernmentOrganization', 'name': r.get('org') or r['name'], 'address': address}
        if phone: prov['telephone'] = phone
        x = {'@type': 'GovernmentService', '@id': url + '#service', 'name': r['name'], 'url': url,
             'serviceType': 'Medicaid rides to medical care' if r.get('family') == 'nemt' else 'Public transportation and paratransit',
             'provider': prov, 'areaServed': area}
        if same: x['sameAs'] = same
    else:
        x = {'@type': 'LocalBusiness', '@id': url + '#service', 'name': r['name'], 'url': url, 'address': address, 'areaServed': area}
        if phone: x['telephone'] = phone
        if same: x['sameAs'] = same
    if r.get('description'): x['description'] = short(r['description'], 300)
    return x


def call(p, label=None):
    t = tel(p)
    return f'<a href="{E(t)}">{E(label or "Call " + p)}</a>' if t else E(p)


def mini_card(r, pre, show_area=True):
    """A short card for one service on a list: name linking to its page, area, call link, and its listing status."""
    bits = []
    if r.get('phone') and tel(r['phone']): bits.append(call(r['phone']))
    bits.append(f'<a href="{pre}{record_href(r["id"])}">Details<span class="vh">: {E(r["name"])}</span></a>')
    warn = '<p class="meta">Listing: confirm details before you rely on it.</p>' if r['record_status'] in ('directory_listed', 'news_reported') else ''
    return (f'<article class="card"><h3><a href="{pre}{record_href(r["id"])}">{E(r["name"])}</a></h3>'
            + (f'<p class="meta">{E(area_text(r))}</p>' if show_area else '')
            + (f'<p>{E(short(r["next_step"], 220))}</p>' if r.get('next_step') else '')
            + f'<div class="contact">{"".join(bits)}</div>{warn}<p class="meta">Checked {E(nice(r["reviewed_on"]))}.</p></article>')


def block_html(b, rides, pre, sid='medicaid-lines'):
    """A state's Medicaid ride lines from rides.html, with its own source."""
    S = rides['sources']
    lis = ''
    for l in b['lines']:
        cs = l.get('counties') or []
        where = f'<p class="meta">{"County" if len(cs) == 1 else "Counties"}: {E(", ".join(cs))}</p>' if cs else ''
        lis += f'<li><p class="rl-label"><strong>{E(l["label"])}</strong></p>{where}<div class="contact">{call(l["phone"])}</div></li>'
    extra = (f'<p><strong>When to book:</strong> {E(b["ahead"])}.</p>' if b.get('ahead') else '') + (f'<p><strong>Have ready:</strong> {E(b["ready"])}.</p>' if b.get('ready') else '')
    srcs = ' · '.join(f'{E(S[s]["publisher"])}: {ext(S[s]["url"], S[s]["title"])} ({E(S[s]["page_date"])}; checked {E(nice(S[s]["checked"]))})' for s in b['src'])
    return (f'<section id="{sid}" aria-labelledby="{sid}-h"><h2 id="{sid}-h" class="cat-h">{icon("phone", "hic")}Medicaid ride lines in {E(the(b["code"]))}</h2>'
            f'<p>{E(b["how"])}</p>{extra}<ul class="ridelines">{lis}</ul><p class="meta">Source: {srcs}.</p>'
            f'<p class="meta">Booking steps and what to have ready, every state: <a href="{pre}rides.html?state={b["code"]}#find">Rides to medical appointments</a></p></section>')


def record_page(r, P, rides, blocks, A, ohio_counties):
    code = r['state']; pre = '../'; path = record_href(r['id']); url = BASE + path
    adrs = addresses(r, A)
    b = blocks.get(r['id'])
    facts = sort_facts(r)
    rows = []
    def row(ic, label, val): rows.append(f'<div><dt>{icon(ic)}{E(label)}</dt><dd>{val}</dd></div>')
    if r.get('phone'):
        row('phone', 'Phone', f'<span class="contact">{call(r["phone"])}</span>' + (f' <span class="meta">{E(r["phone_note"])}</span>' if r.get('phone_note') else ''))
    elif b:
        row('phone', 'Phone', 'See the ride lines below.')
    t = tty_for(r)
    if t: row('sensory', 'TTY', call(t, 'TTY ' + t))
    row('map_pin', 'Area served', area_html(r, pre))
    if facts['who']: row('yes', 'Who can ride', E(' '.join(facts['who'])))
    if facts['hours']: row('clock', 'Hours', E(' '.join(facts['hours'])))
    if facts['fare']: row('funding', 'Fare', E(' '.join(facts['fare'])))
    for a in adrs:
        row('door_out', a['label'], f'{E(one_line(a, code))} · {ext(map_link(a, code), "Map")}')
    L = site_link(r)
    if L: row('link', 'Website', ext(L, host(L)))
    elif r.get('url') or r.get('web'):
        row('link', 'Website', E((r.get('web') or r.get('url')).split('://', 1)[-1]) + ' <span class="meta">(listed address; not a secure link)</span>')
    row('book', 'Checked', E(nice(r['reviewed_on'])))
    glance = f'<section class="panel" aria-labelledby="glance-h"><h2 id="glance-h">At a glance</h2><dl class="facts">{"".join(rows)}</dl>{RELAY.replace("listed here", "on this page")}</section>'
    body = glance
    if r.get('next_step'):
        body += f'<section aria-labelledby="book-h"><h2 id="book-h" class="cat-h">{icon("document", "hic")}How to book</h2><p>{E(r["next_step"])}</p></section>'
    if b: body += block_html(b, rides, pre)
    about = facts['about']
    if about or r.get('constraints'):
        body += (f'<section aria-labelledby="about-h"><h2 id="about-h" class="cat-h">{icon("transportation", "hic")}About this service</h2>'
                 + (f'<p>{E(" ".join(about))}</p>' if about else '')
                 + (('<h3>Good to know</h3><ul>' + ''.join(f'<li>{E(c)}</li>' for c in r['constraints']) + '</ul>') if r.get('constraints') else '') + '</section>')
    # sources: the record's page and any other page it was read on, with the checked date
    us = []
    for u in [r.get('url')] + list(r.get('sources') or []):
        if u and u not in us: us.append(u)
    sl = ''.join(f'<li>{ext(u, src_label(u)) if https(u) else E(src_label(u)) + " (" + E(u) + ")"}</li>' for u in us)
    body += (f'<section class="panel" id="sources" aria-labelledby="sources-h"><h2 id="sources-h">Source</h2><p>{E(status_note(r))}</p>'
             f'<ul class="sources">{sl}</ul></section>')
    # other services: the same county first, then statewide services in the same state
    near = []
    if r['scope'] != 'statewide' and r['counties']:
        near = [x for x in P.values() if x['id'] != r['id'] and x['state'] == code and x['scope'] != 'statewide' and set(x['counties']) & set(r['counties'])]
    wide = [x for x in P.values() if x['id'] != r['id'] and x['state'] == code and (x['scope'] == 'statewide' or not x['counties'])]
    order = lambda x: (0 if x['record_status'] == 'official_source_reviewed' else 1, x['name'].lower())
    near.sort(key=order); wide.sort(key=order)
    oth = ''
    if near:
        word = 'the same county' if len(r['counties']) == 1 else 'the same counties'
        oth += f'<h3>Also serving {E(word)}</h3><div class="grid">' + ''.join(mini_card(x, pre) for x in near[:24]) + '</div>'
        if len(near) > 24: oth += f'<p class="meta">And {len(near) - 24} more on <a href="{pre}{state_href(code)}">all ride services in {E(the(code))}</a>.</p>'
    if wide:
        oth += f'<h3>Across {E(the(code))}</h3><div class="grid">' + ''.join(mini_card(x, pre, False) for x in wide[:12]) + '</div>'
    links = [f'<a href="{pre}{state_href(code)}">All ride services in {E(the(code))}</a>']
    if code == 'OH': links += [f'<a href="{pre}{county_href(c)}">Rides in {E(c)} County</a>' for c in r['counties'] if c in ohio_counties]
    links += [f'<a href="{pre}rides.html?state={code}#find">{E(STATE_NAMES[code])} Medicaid ride lines</a>',
              f'<a href="{pre}states/{slug(STATE_NAMES[code])}.html#transportation">{E(STATE_NAMES[code])} disability programs: rides</a>',
              f'<a href="{pre}paratransit.html">ADA paratransit rights</a>']
    body += (f'<section aria-labelledby="other-h"><h2 id="other-h" class="cat-h">{icon("map_pin", "hic")}Other ride services nearby</h2>{oth}'
             f'<p class="meta">{" · ".join(links)}</p></section>')
    body += more_guides(code)
    place = area_text(r) if r['scope'] != 'statewide' and r['counties'] else STATE_NAMES[code]
    desc = f'{short(r["name"], 70)}: phone, area served and how to book a ride. {short(place, 60)}.'
    if len(desc) > 155: desc = f'{short(r["name"], 90)}: phone, area served and how to book a ride.'
    intro = E(f'{"Medicaid rides" if r.get("family") == "nemt" else "Ride service"} for {area_text(r)}.') + (f' Run by {E(r["org"])}.' if r.get('org') and r['org'].lower() != r['name'].lower() else '')
    crumbs = [(f'Rides in {STATE_NAMES[code]}', BASE + state_href(code)), (short(r['name'], 80), url)]
    return page(short(r['name'], 80), desc, path, crumbs, f'RIDES · {STATE_NAMES[code].upper()}', r['name'], intro, body,
                [svc_ld(r, url, adrs, b['lines'] if b else [])], r['name'])


def county_page(county, P, rides, blocks, ohio_counties):
    pre = '../'; path = county_href(county); url = BASE + path
    here = sorted([x for x in P.values() if x['state'] == 'OH' and x['scope'] != 'statewide' and county in x['counties']],
                  key=lambda x: (0 if x['record_status'] == 'official_source_reviewed' else 1, len(x['counties']), x['name'].lower()))
    wide = sorted([x for x in P.values() if x['state'] == 'OH' and (x['scope'] == 'statewide' or not x['counties'])], key=lambda x: x['name'].lower())
    assert here, f'{county} County has no ride service'
    body = (f'<section aria-labelledby="here-h"><h2 id="here-h" class="cat-h">{icon("transportation", "hic")}Ride services in {E(county)} County</h2>'
            f'<p class="lead">{len(here)} {"service" if len(here) == 1 else "services"} listed. Ask each one who can ride, the hours and the fare; the details page for each has what its own page says.</p>'
            f'<div class="grid">' + ''.join(mini_card(x, pre) for x in here) + '</div></section>')
    oh = next(b for b in blocks.values() if b['code'] == 'OH')
    body += block_html(oh, rides, pre)
    if wide:
        body += (f'<section aria-labelledby="wide-h"><h2 id="wide-h" class="cat-h">{icon("map_pin", "hic")}Across Ohio</h2>'
                 f'<div class="grid">' + ''.join(mini_card(x, pre, False) for x in wide) + '</div></section>')
    i = ohio_counties.index(county)
    nb = [ohio_counties[j] for j in (i - 1, i + 1) if 0 <= j < len(ohio_counties)]
    body += (f'<section aria-labelledby="more-h"><h2 id="more-h" class="cat-h">{icon("link", "hic")}More rides in Ohio</h2><p class="meta">'
             + ' · '.join([f'<a href="{pre}rides/ohio.html#counties">All 88 Ohio counties</a>'] + [f'<a href="{pre}{county_href(c)}">{E(c)} County</a>' for c in nb]
                          + [f'<a href="{pre}states/ohio.html#transportation">Ohio disability programs: rides</a>', f'<a href="{pre}paratransit.html">ADA paratransit rights</a>'])
             + '</p></section>')
    body += more_guides('OH')
    ld = {'@type': 'ItemList', 'name': f'Ride services in {county} County, Ohio', 'itemListElement':
          [{'@type': 'ListItem', 'position': n, 'url': BASE + record_href(x['id']), 'name': x['name']} for n, x in enumerate(here, 1)]}
    desc = f'Transit, paratransit and senior and disability rides in {county} County, Ohio, with phone numbers, how to book and Medicaid ride lines.'
    intro = (f'Every ride service we list for {E(county)} County, with phone numbers and how to book, from each provider’s own page or an official '
             'listing. Medicaid members can also book rides through their health plan or the county Job and Family Services office.')
    return page(f'Rides in {county} County, Ohio', desc, path,
                [('Rides in Ohio', BASE + state_href('OH')), (f'{county} County', url)], 'RIDES · OHIO COUNTIES', f'Rides in {county} County, Ohio', intro, body, [ld],
                f'Rides in {county} County, Ohio')


def state_page(code, P, rides, blocks, ohio_counties):
    pre = '../'; path = state_href(code); url = BASE + path
    mine = [x for x in P.values() if x['state'] == code]
    b = next((x for x in blocks.values() if x['code'] == code), None)
    nemt = sorted([x for x in mine if x.get('family') == 'nemt'], key=lambda x: (x['scope'] != 'statewide', x['name'].lower()))
    rest = sorted([x for x in mine if x.get('family') != 'nemt'], key=lambda x: (x['scope'] != 'statewide', x['counties'][:1], x['name'].lower()))
    body = ''
    if b:
        body += block_html(b, rides, pre)
    if nemt:
        body += (f'<section aria-labelledby="nemt-h"><h2 id="nemt-h" class="cat-h">{icon("medical", "hic")}Medicaid ride services</h2>'
                 '<div class="grid">' + ''.join(mini_card(x, pre) for x in nemt) + '</div></section>')
    if code == 'OH':
        lis = ''.join(f'<li><a href="{pre}{county_href(c)}">{E(c)} County</a></li>' for c in ohio_counties)
        body += (f'<section id="counties" aria-labelledby="counties-h"><h2 id="counties-h" class="cat-h">{icon("map_pin", "hic")}Rides county by county: all 88 Ohio counties</h2>'
                 f'<div class="statelinks"><ul class="cols">{lis}</ul></div></section>')
    if rest:
        body += (f'<section aria-labelledby="transit-h"><h2 id="transit-h" class="cat-h">{icon("transportation", "hic")}Transit, paratransit and community rides</h2>'
                 '<div class="grid">' + ''.join(mini_card(x, pre) for x in rest) + '</div></section>')
    body += (f'<section aria-labelledby="more-h"><h2 id="more-h" class="cat-h">{icon("link", "hic")}More rides in {E(the(code))}</h2><p class="meta">'
             + ' · '.join([f'<a href="{pre}rides/index.html">Ride services in every state</a>', f'<a href="{pre}rides.html?state={code}#find">{E(STATE_NAMES[code])} Medicaid ride lines</a>',
                           f'<a href="{pre}local-help.html?state={code}&amp;category=transportation">Every {E(STATE_NAMES[code])} ride listing in the directory</a>',
                           f'<a href="{pre}states/{slug(STATE_NAMES[code])}.html#transportation">{E(STATE_NAMES[code])} disability programs</a>'])
             + '</p></section>')
    body += more_guides(code)
    ld = {'@type': 'ItemList', 'name': f'Ride services in {STATE_NAMES[code]}', 'itemListElement':
          [{'@type': 'ListItem', 'position': n, 'url': BASE + record_href(x['id']), 'name': x['name']} for n, x in enumerate(nemt + rest, 1)]}
    n = len(mine)
    desc = f'Rides in {the(code)}: Medicaid ride lines, transit and paratransit, {n} ride {"service" if n == 1 else "services"} with phone numbers and how to book.'
    intro = (f'Medicaid ride lines and the transit, paratransit and community ride services we list for {E(the(code))}, each from its own page or an official listing.'
             + (' Pick your county for every service that serves it.' if code == 'OH' else '') + ' The full directory has more local listings.')
    return page(f'Rides in {STATE_NAMES[code]}', desc, path, [(f'Rides in {STATE_NAMES[code]}', url)], 'RIDES · BY STATE', f'Rides in {STATE_NAMES[code]}', intro, body, [ld],
                f'Rides in {STATE_NAMES[code]}')


def index_page(P, codes):
    pre = '../'; path = 'rides/index.html'; url = BASE + 'rides/'
    cnt = {c: sum(1 for x in P.values() if x['state'] == c) for c in codes}
    lis = ''.join(f'<li><a href="{pre}{state_href(c)}">{E(STATE_NAMES[c])}</a> <span class="meta">({cnt[c]})</span></li>' for c in codes)
    body = (f'<section aria-labelledby="st-h"><h2 id="st-h" class="cat-h">{icon("map_pin", "hic")}Choose your state or territory</h2>'
            f'<div class="statelinks"><ul class="cols">{lis}</ul></div>'
            f'<p class="meta">Ohio has a page for each of its 88 counties: <a href="{pre}rides/ohio.html#counties">Ohio rides county by county</a>. '
            f'Not listed, or no line yet? <a href="{pre}rides.html#find">Rides to medical appointments</a> has each state’s Medicaid ride line and booking steps.</p></section>')
    body += more_guides('')
    desc = f'Ride services by state: Medicaid ride lines, county transit and ADA paratransit, {len(P)} services, each with its phone and how to book.'
    intro = 'Every ride service on this site with a page of its own: Medicaid ride lines, county transit and paratransit, and senior and disability rides, state by state.'
    return page('Ride services by state', desc, path, [('Ride services by state', url)], 'RIDES · EVERY STATE', 'Ride services by state', intro, body, [], 'Ride services by state')


def outputs():
    recs, rides, blocks = load()
    P = ride_records(recs, blocks)
    A = json.loads((ROOT / 'data/ride-addresses.json').read_text())['addresses']
    for i in A: assert i in P, f'ride-addresses.json: {i} has no ride page'
    oc = sorted(c['n'] for c in json.loads((ROOT / 'data/geo/OH.json').read_text())['counties'])
    assert len(oc) == 88, len(oc)
    codes = sorted({x['state'] for x in P.values()}, key=lambda c: STATE_NAMES[c])
    for c in codes: assert (ROOT / f'states/{slug(STATE_NAMES[c])}.html').exists(), c
    out = {}
    for r in P.values(): out[record_href(r['id'])] = record_page(r, P, rides, blocks, A, oc)
    for c in oc: out[county_href(c)] = county_page(c, P, rides, blocks, oc)
    for c in codes: out[state_href(c)] = state_page(c, P, rides, blocks, oc)
    out['rides/index.html'] = index_page(P, codes)
    return out


if __name__ == '__main__':
    o = outputs()
    OUT.mkdir(exist_ok=True)
    for f in OUT.glob('*.html'):
        if f'rides/{f.name}' not in o: f.unlink()
    for p, t in o.items():
        (ROOT / p).write_text(t)
    print(f'Built {len(o)} ride pages: {sum(1 for p in o if p.startswith("rides/") and re.match(r"rides/[a-z]{2}-", p))} services, 88 Ohio counties, the state lists and the index.')
