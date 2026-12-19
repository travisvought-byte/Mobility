#!/usr/bin/env python3
"""Build world.html and countries/<slug>.html from data/world.json (owner direction, November 19, 2026: Mobility Talk
goes global, not only U.S.).

world.html is a root page, so finalize_pages.py adds its canonical, social tags, menu links and footer links.
Country pages are written whole here (head included, like the state pages); finalize_pages.py adds the phone menu
button, the privacy link and the visit counter. Do not edit the output by hand. Run via `npm run build`.

Phone numbers are printed the way each country writes them, and Call links dial the record's 'dial' digits from a phone
in that country. No crisis box is shown on these pages (owner direction, November 28, 2026: pages read as ordinary
resource guides); each country's emergency number opens its crisis lines group, the last group of listings.
"""
import html, json, re, unicodedata
from urllib.parse import quote
from pathlib import Path
from site_parts import ABOUT_LINK, icon_use

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'countries'
BASE = 'https://mobilitytalk.org/'
E = lambda s: html.escape(str(s), quote=True)
DATA = json.loads((ROOT / 'data/world.json').read_text())
SECTIONS = DATA['sections']
CORRECTIONS = 'travis@vethomeguard.org'
NEW_TAB = '<span class="vh"> (new tab)</span>'


def digits(s):
    return re.sub(r'\D', '', str(s or ''))


def validate():
    ids = set()
    records = [(r, None) for r in DATA['worldwide']]
    for c in DATA['countries']:
        assert re.fullmatch(r'[A-Z]{2}', c['code']) and re.fullmatch(r'[a-z-]+', c['slug']), c['code']
        assert digits(c['emergency']['number']) == c['emergency']['number'], c['code'] + ' emergency number is digits only'
        assert c['emergency']['source'].startswith('https://'), c['code']
        assert any(r['section'] == 'help-now' for r in c['resources']), c['code'] + ' needs a crisis line'
        if c.get('us_state_slug'):
            assert (ROOT / 'states' / (c['us_state_slug'] + '.html')).exists(), c['code'] + ' links a missing state page'
        records += [(r, c) for r in c['resources']]
    if True:
        for r, c in records:
            assert r['id'] not in ids, 'duplicate id ' + r['id']
            ids.add(r['id'])
            assert c is None or r['section'] in SECTIONS, r['id'] + ' section'
            assert r.get('sources') and all(u.startswith('https://') for u in r['sources']), r['id'] + ' sources'
            assert re.fullmatch(r'\d{4}-\d{2}-\d{2}', r.get('reviewed_on', '')), r['id'] + ' reviewed_on'
            assert r.get('phone') or r.get('url') or r.get('email'), r['id'] + ' has no way to reach it'
            if r.get('phone'):
                # a leading * is a mobile short code, such as Chile's *4141 crisis line
                assert re.fullmatch(r'[*+]?\d{3,15}', r['dial']), r['id'] + ' dial'
                assert digits(r['phone']) == digits(r['dial']), r['id'] + ': dial does not match the printed number'
            for u in [r.get('url')] + [l['url'] for l in r.get('links', [])]:
                assert u is None or u.startswith('https://'), r['id'] + ' link'


def link_list(urls):
    out = []
    for u in urls:
        host = u.split('//')[1].split('/')[0].removeprefix('www.')
        out.append(f'<a href="{E(u)}" rel="noopener" target="_blank">{E(host)}{NEW_TAB}</a>')
    return ', '.join(out)


def card(r, place=''):
    out = ['<article class="card">', f'<h3>{E(r["name"])}</h3>']
    if r.get('org') and r['org'].lower() != r['name'].lower():
        out.append(f'<p class="org">{E(r["org"])}</p>')
    out.append(f'<p>{E(r["what"])}</p>')
    if r.get('how'):
        out.append(f'<p><strong>Next step:</strong> {E(r["how"])}</p>')
    bits = []
    if r.get('phone'):
        bits.append(f'<a href="tel:{E(r["dial"])}">Call {E(r["phone"])}</a>')
    if r.get('text'):
        bits.append(f'<a href="sms:{E(digits(r["text"]))}">Text {E(r["text"])}</a>')
    if r.get('url'):
        bits.append(f'<a href="{E(r["url"])}" rel="noopener" target="_blank">Website{NEW_TAB}</a>')
    if r.get('email'):
        bits.append(f'<a href="mailto:{E(r["email"])}">Email</a>')
    for l in r.get('links', []):
        bits.append(f'<a href="{E(l["url"])}" rel="noopener" target="_blank">{E(l["label"])}{NEW_TAB}</a>')
    out.append('<div class="contact">' + ''.join(bits) + '</div>')
    if r.get('phone_note'):
        out.append(f'<p class="meta">{E(r["phone_note"])}</p>')
    if r.get('record_status') == 'directory_listed':
        out.append('<p class="meta">Listing: confirm details before you rely on it.</p>')
    subject = E('Correction: ' + r['name'] + (' (' + place + ')' if place else ''))
    out.append(f'<p class="meta">Checked {E(r["reviewed_on"])} against: {link_list(r["sources"])}. '
               f'<a href="mailto:{CORRECTIONS}?subject={subject}">Report a problem</a></p></article>')
    return ''.join(out)


# Country names that read with "the" in a sentence ("in the Solomon Islands"); the list and page titles keep the bare name.
THE = ('United Kingdom', 'Philippines', 'Bahamas', 'Netherlands', 'Czech Republic', 'United Arab Emirates', 'Maldives', 'Solomon Islands',
       'Marshall Islands', 'Democratic Republic of the Congo', 'Federated States of Micronesia',
       'Dominican Republic', 'Gambia', 'Republic of the Congo')


def the(name):
    return ('the ' if name in THE else '') + name


def nav(pre, current):
    links = [('./', 'Home'), ('mobility-rights.html', 'Find your next step'), ('local-help.html', 'Local help &amp; programs'),
             ('states/index.html', 'All states'), ('world.html', 'Worldwide'), ('know-your-rights.html', 'Know your rights'),
             ('ramps-home-access.html', 'Ramps &amp; home access'), ('disability-advocacy.html', 'Advocacy'),
             ('mobility-independence.html', 'Repair &amp; adapt'), ('partner.html', 'Partner with us')]
    a = ''.join(f'<a href="{pre}{"" if h == "./" and pre else h}"' + (' aria-current="page"' if h == current else '') + f'>{t}</a>'
                for h, t in links)
    return f'<nav aria-label="Main">{a}<a href="{pre}espanol.html" lang="es" hreflang="es">Español</a></nav>'


def foot(pre):
    return (f'<footer><p>Created and maintained by <a href="https://travisvought.com/">Travis Vought</a>. <a href="mailto:{CORRECTIONS}">Corrections</a> · '
            f'<a href="{pre or "./"}">Home</a> · <a href="{pre}partner.html">Partner with us</a> · ' + ABOUT_LINK.replace('href="', f'href="{pre}') + '</p>'
            '<p>Program details come from the programs’ own published pages or official directories, each with the date it was checked. '
            'This is general information, not legal or medical advice, and it does not decide eligibility. Nothing you choose here is saved or sent.</p></footer>')


def country_head(c, title, desc, checked):
    url = f'{BASE}countries/{c["slug"]}.html'
    # the page itself, with the date its listings were last checked, so search engines can show how fresh it is
    page_ld = {'@context': 'https://schema.org', '@type': 'WebPage', '@id': url, 'url': url, 'name': title, 'description': desc,
               'inLanguage': 'en', 'dateModified': checked, 'about': {'@type': 'Country', 'name': c['name']},
               'isPartOf': {'@type': 'WebSite', 'name': 'Mobility Talk', 'url': BASE}}
    PLD = json.dumps(page_ld, ensure_ascii=False).replace('<', '\\u003c')
    ld = {'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [
        {'@type': 'ListItem', 'position': 1, 'name': 'Mobility Talk', 'item': BASE},
        {'@type': 'ListItem', 'position': 2, 'name': 'Worldwide', 'item': BASE + 'world.html'},
        {'@type': 'ListItem', 'position': 3, 'name': c['name'], 'item': url}]}
    LD = json.dumps(ld, ensure_ascii=False).replace('<', '\\u003c')
    return ('<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">\n'
            f'<title>{E(title)} | Mobility Talk</title><meta name="description" content="{E(desc)}">'
            '<link rel="stylesheet" href="../assets/site.css">'
            f'<link rel="canonical" href="{url}"><meta property="og:type" content="website"><meta property="og:site_name" content="Mobility Talk">'
            f'<meta property="og:title" content="{E(title)}"><meta property="og:description" content="{E(desc)}"><meta property="og:url" content="{url}">'
            f'<meta property="og:image" content="{BASE}assets/social-card.png"><meta name="twitter:card" content="summary_large_image"><meta name="theme-color" content="#183449">'
            f'<script type="application/ld+json">{LD}</script><script type="application/ld+json">{PLD}</script></head>\n'
            '<body><a class="skip" href="#main">Skip to main content</a>\n')


# The page's opening: who it is for, then what is listed for that country, group by group, each linking to its cards.
# Crisis lines are not in this list; they are the last group of listings, with the emergency number (owner direction).
LEDE_LABEL = {'start': 'First step', 'money': 'Payments', 'equipment-home': 'Equipment and getting around', 'work': 'Work', 'rights': 'If you are treated unfairly'}
ORDER = ['start', 'money', 'equipment-home', 'work', 'rights', 'help-now']


# One small icon per group (November 24, 2026), beside the group's heading and its line in the opening list. Country
# pages are built by the hundred, so they point to the shared assets/icons.svg instead of carrying the drawings.
SEC_ICON = {'help-now': 'crisis', 'start': 'navigation', 'money': 'benefits', 'equipment-home': 'equipment', 'work': 'work_school', 'rights': 'rights_legal'}


def sid(k):
    return 'crisis' if k == 'help-now' else k


def country_lede(c):
    place = the(c['name'])
    items = []
    for k, label in LEDE_LABEL.items():
        rs = [r for r in c['resources'] if r['section'] == k]
        if rs:
            names = rs[0]['name'] + (f' and {rs[1]["name"]}' if len(rs) == 2 else (', and more' if len(rs) > 2 else ''))
            items.append(f'<li>{icon_use(SEC_ICON[k], "lic", "../")}<a href="#{sid(k)}">{E(label)}</a>: {E(names)}</li>')
    q = f'Living with a disability in {place}, or caring for someone who is?'
    if not items:
        return f'<!--lede--><p class="lede">{E(q)} The lines listed for {E(place)} so far are support lines; local and disability services are not listed yet.</p><!--/lede-->'
    return (f'<!--lede--><p class="lede">{E(q)} Here is what is listed for {E(place)}, checked against official pages:</p>'
            f'<ul class="lede-list">{"".join(items)}</ul><!--/lede-->')


SHORT_SECTIONS = {'help-now': 'crisis lines', 'start': 'where to start', 'money': 'disability payments', 'equipment-home': 'equipment and home grants', 'work': 'work', 'rights': 'rights and discrimination help'}


def fit_desc(lead, items, limit=155, tail='', sep=', '):
    """Search results show about 155 characters, so end on a whole item instead of cutting a word. Program names can
    hold commas and colons of their own, so a list of names is joined with semicolons."""
    def join(xs):
        return xs[0] if len(xs) == 1 else sep.join(xs[:-1]) + (sep if sep != ', ' else ' ') + 'and ' + xs[-1]
    for k in range(len(items), 0, -1):
        for t in (tail, ''):
            d = lead + (join(items) if k == len(items) else sep.join(items[:k]) + (sep if sep != ', ' else ' ') + 'and more') + '.' + t
            if len(d) <= limit:
                return d
    return lead.rstrip(', :') + '.'


# Search titles for country pages that Google already shows high for a search but that get no clicks, worded for that
# search and true to what the page lists. The page heading stays the same. Portugal (November 28, 2026): Search Console
# showed it at about position 3 for "disability insurance" (407 impressions, 0 clicks, Nov 15-26); the page lists the
# state disability payment, so the title and description say what the state pays.
# Ireland, Croatia and Belgium (December 19, 2026): the same search, shown with impressions in Search Console; each line
# is taken from the payment's own card on the page.
SEARCH_HEAD = {
    'portugal': ('Disability insurance in Portugal: state benefits',
                 'Disability insurance in Portugal: the state Social Benefit for Inclusion (PSI) at 60% incapacity or more. '
                 'Who qualifies, how to apply, free advice.'),
    'ireland': ('Disability insurance in Ireland: Disability Allowance',
                'Disability insurance in Ireland: the state Disability Allowance, a weekly means-tested payment for ages 16 to 65. '
                'Who qualifies, how to apply, free advice.'),
    'croatia': ('Disability insurance in Croatia: inclusive allowance',
                'Disability insurance in Croatia: the state inclusive allowance (inkluzivni dodatak), €138 to €720 a month. '
                'Who qualifies and where to apply.'),
    'belgium': ('Disability insurance in Belgium: federal allowances',
                'Disability insurance in Belgium: the federal income replacement and integration allowances for disabled '
                'adults. Who qualifies and who to call.'),
}


def first_sentence(t):
    """The opening sentence of a listing's plain-language summary: up to the first full stop that is followed by a
    capital letter, so amounts such as 1.5 and short forms inside a sentence do not cut it."""
    m = re.match(r'(.{25,}?[.!?])\s+(?=[A-Z€£$(])', t)
    return m.group(1) if m else t


def contact_links(r, web='Official page'):
    bits = []
    if r.get('phone'):
        bits.append(f'<a href="tel:{E(r["dial"])}">Call {E(r["phone"])}</a>')
    if r.get('url'):
        bits.append(f'<a href="{E(r["url"])}" rel="noopener" target="_blank">{E(web)}{NEW_TAB}</a>')
    if r.get('email') and not r.get('phone'):
        bits.append(f'<a href="mailto:{E(r["email"])}">Email</a>')
    return '<div class="contact">' + ''.join(bits) + '</div>'


def run_by(r):
    return (f'<p class="meta">Run by: {E(r["org"])}</p>' if r.get('org') and r['org'].lower() not in r['name'].lower() else '')


def answer_box(c, checked):
    """The short answer at the top of a country page (December 19, 2026), benchmarked on gov.uk, Citizens Information
    and Expatica: the main disability payment, who to ask first, and a call button for each, from the cards below and in
    their words. Nothing here is not on a card further down the page."""
    place = the(c['name'])
    money = [r for r in c['resources'] if r['section'] == 'money']
    start = [r for r in c['resources'] if r['section'] == 'start']
    rows = []
    if money:
        r = money[0]
        more = (f' <a href="#money">{len(money) - 1} more payment{"s" if len(money) > 2 else ""} below</a>.' if len(money) > 1 else '')
        rows.append(f'<li>{icon_use("funding", "aic", "../")}<div><p><strong>Main disability payment:</strong> {E(r["name"])}</p>{run_by(r)}'
                    f'<p>{E(first_sentence(r["what"]))}{more}</p>{contact_links(r)}</div></li>')
    if start:
        r = start[0]
        rows.append(f'<li>{icon_use("navigation", "aic", "../")}<div><p><strong>Where to start:</strong> {E(r["name"])}</p>{run_by(r)}'
                    f'<p>{E(first_sentence(r["what"]))}</p>{contact_links(r, "Website")}</div></li>')
    if not rows:
        return ''
    return (f'<section class="panel answer" id="short-answer" aria-labelledby="answer-h"><h2 id="answer-h" class="cat-h">{icon_use("benefits", "hic", "../")}Disability benefits in {E(place)}: the short answer</h2>'
            f'<ul class="answer-list">{"".join(rows)}</ul>'
            f'<p class="small">Taken from the official pages listed on each card below, most recently checked on {E(checked)}. '
            'Every listing has its sources and the date it was checked.</p></section>')


# The Veteran Resource Guide's country pages (guide.vethomeguard.org/world/<slug>.html), by this site's country slug.
VHG_WORLD = {s: s for s in (
    'argentina australia belize canada colombia costa-rica croatia denmark dominica estonia finland france germany grenada '
    'iceland india israel japan kenya malaysia malta moldova netherlands new-zealand nigeria north-macedonia norway panama '
    'poland portugal slovenia south-africa south-korea sweden taiwan thailand turkey uganda ukraine united-kingdom').split()}
VHG_WORLD['czech-republic'] = 'czechia'


def country_page(c):
    place = the(c['name'])

    checked = max(r['reviewed_on'] for r in c['resources'])
    kinds = [SECTIONS[k].lower() for k in SECTIONS if any(r['section'] == k for r in c['resources'])]
    # A country that shares its name with a U.S. state (Georgia) says which one it is in its title and links the state page.
    title = f'Disability resources in {c.get("title_name", place)}'
    # The search title says what most people type, "disability benefits", where the page lists a payment (December 19, 2026).
    has_money = any(r['section'] == 'money' for r in c['resources'])
    search_title = f'Disability benefits and help in {c.get("title_name", place)}' if has_money else title
    have = [SHORT_SECTIONS[k] for k in SECTIONS if any(r['section'] == k for r in c['resources'])]
    # the description names what is listed for this country, not a generic list
    named = [r['name'] for k in ORDER[:-1] for r in c['resources'] if r['section'] == k][:4]
    desc = fit_desc(f'Disability help in {place}: ', named, tail=' Emergency number and crisis lines.', sep='; ')
    if desc == f'Disability help in {place}.':
        desc = fit_desc(f'Disability help in {place}: the emergency number, ', have, tail=' Phone numbers and official sources.')
    secs = []
    # the groups a visitor came for first, crisis lines last, opening with the country's emergency number
    em = c['emergency']
    for k in ORDER:
        label = SECTIONS[k]
        rs = [r for r in c['resources'] if r['section'] == k]
        if not rs:
            continue
        lead = (f'<p>In {E(place)}, the emergency number is <a href="tel:{E(em["number"])}">{E(em["number"])}</a> ({E(em["label"])}).</p>'
                if k == 'help-now' else '')
        secs.append(f'<section id="{sid(k)}"><h2 class="cat-h">{icon_use(SEC_ICON[k], "hic", "../")}{E(label)}</h2>{lead}<div class="grid">' + ''.join(card(r, c['name']) for r in rs) + '</div></section>')
    relay = ''
    if c.get('relay'):
        relay = f'<p class="relay"><strong>Calling without your voice?</strong> {E(c["relay"])}'
        if c.get('relay_url'):
            relay += f' <a href="{E(c["relay_url"])}" rel="noopener" target="_blank">Relay service website{NEW_TAB}</a>'
        relay += '</p>'
    # The page opens on the listings; the relay note for callers without a voice stays
    # up top; how far the listings go, how to dial and links to other countries sit in one panel after the listings (home page and country pages reordered, November 22, 2026).
    # U.S. veterans living abroad: the Veteran Resource Guide's page for the same country, where it has one (owner direction,
    # November 28, 2026: guides link to each other by how visitors identify). Its slugs, read from guide.vethomeguard.org/world/.
    page_url = f'{BASE}countries/{c["slug"]}.html'
    share_subject = quote(f'Disability help in {place}')
    share_body = quote(f'Disability help in {place}, with phone numbers and official links: {page_url}')
    vhg = VHG_WORLD.get(c['slug'])
    vets = (f'<p>A U.S. veteran living in {E(place)}? Our sister guide, the Veteran Resource Guide, has a page on '
            f'<a href="https://guide.vethomeguard.org/world/{vhg}.html">help for U.S. veterans in {E(c["name"])}</a>, including VA help abroad.</p>') if vhg else ''
    about = (f'<p>Mobility Talk began in the United States and is now adding other countries. These are the first listings for {E(place)}: '
             f'national programs and lines, each checked against its own page or an official directory (most recently on {E(checked)}). '
             'Local and regional services are not listed yet.</p>')
    intro = ''
    if c.get('us_state_slug'):
        intro += (f'<p>This page is for the country of {E(place)}. Looking for the U.S. state? '
                  f'<a href="../states/{E(c["us_state_slug"])}.html">{E(c["name"])} (U.S. state)</a>.</p>')
    body = (f'<header>{nav("../", "world.html")}<small>{E(c["name"].upper())} · DISABILITY RESOURCES</small><h1>{E(title)}</h1>{country_lede(c)}{intro}</header>\n'
            f'<main id="main">{answer_box(c, checked)}{relay}'
            + ''.join(secs)
            + f'{vets}<section class="panel" aria-labelledby="about-h"><h2 id="about-h">About these listings</h2>{about}'
              f'<p>Numbers are written the way they are dialed inside {E(place)}. Calling from another country? Use the country code, and note that some free numbers only work inside the country.</p>'
              f'<div class="actions"><a class="button secondary" href="../world.html">Other countries</a><a class="button secondary" href="../states/index.html">United States: every state</a>'
              f'<a class="button secondary" href="../lite/{E(c["slug"])}.html">Text-only, low-data version</a></div>'
              # share the page as anyone would on a benefits portal: the visitor's own email or text app, nothing sent by us
              f'<p class="share">Share this page: <a href="mailto:?subject={share_subject}&amp;body={share_body}">Email it</a> · '
              f'<a href="sms:?&amp;body={share_body}">Text it</a></p>'
              '<p class="small">Slow or costly connection? The text-only version is one small page with no pictures or scripts, '
              'and it has a ready-made text message to send these numbers to someone.</p></section>'
            + f'<section><p>Know a national or local service in {E(place)} that should be here, or see something out of date? '
              f'<a href="mailto:{CORRECTIONS}?subject={E("Mobility Talk: " + c["name"])}">Tell us</a> and it will be checked against the program’s own page.</p></section>'
            f'</main>{foot("../")}</body></html>\n')
    head_title, head_desc = SEARCH_HEAD.get(c['slug'], (search_title, desc))
    return country_head(c, head_title, head_desc, checked) + body


def world_page():
    countries = sorted(DATA['countries'], key=lambda c: c['name'])
    # a row of first letters above the list, so a phone user reaches their country in one tap instead of
    # scrolling past more than a hundred (December 7, 2026); each letter goes to the first country that starts with it
    first = lambda c: unicodedata.normalize('NFD', c['name'])[0].upper()
    letters, rows = [], ''
    for c in countries:
        anchor = ''
        if first(c) not in letters:
            letters.append(first(c))
            anchor = f' id="c-{first(c).lower()}"'
        rows += (f'<li{anchor}><a href="countries/{c["slug"]}.html">{E(c["name"])}</a> <span class="meta">Emergency: '
                 f'<a href="tel:{E(c["emergency"]["number"])}">{E(c["emergency"]["number"])}</a></span></li>')
    az = ('<nav class="az" aria-label="Countries by first letter">'
          + ''.join(f'<a href="#c-{x.lower()}">{x}</a>' for x in letters) + '</nav>')
    cards = ''.join(card(r) for r in DATA['worldwide'])
    head = ('<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">\n'
            '<title>Disability help outside the United States | Mobility Talk</title>'
            f'<meta name="description" content="{E(f"Disability help in {len(countries)} countries outside the U.S.: emergency numbers, crisis lines, disability benefits, equipment grants and rights bodies.")}">'
            '<link rel="stylesheet" href="assets/site.css"></head>\n<body><a class="skip" href="#main">Skip to main content</a>\n')
    nav_local = '<nav aria-label="Main"><a href="./">Home</a><a href="mobility-rights.html">Find your next step</a><a href="local-help.html">Local help &amp; programs</a><a href="know-your-rights.html">Know your rights</a><a href="ramps-home-access.html">Ramps &amp; home access</a><a href="disability-advocacy.html">Advocacy</a><a href="mobility-independence.html">Repair &amp; adapt</a></nav>'
    return (head + f'<header>{nav_local}<small>WORLDWIDE · DISABILITY RESOURCES</small><h1>Disability help outside the United States</h1><!--lede--><!--/lede--></header>\n'
            '<main id="main">'
            f'<section aria-labelledby="countries-h"><h2 id="countries-h">Choose a country</h2>'
            '<p class="small">On a slow connection or a basic phone? Use the <a href="lite/index.html">text-only, low-data version</a>.</p>'
            f'{az}<ul class="statelist cols" id="country-list">{rows}</ul></section>'
            f'<section aria-labelledby="anywhere-h"><h2 id="anywhere-h">Help that works in any country</h2><div class="grid">{cards}</div></section>'
            '<section class="panel" aria-labelledby="us-h"><h2 id="us-h">In the United States?</h2><p>Every state, D.C. and the U.S. territories have their own page with phone numbers and official links.</p>'
            '<div class="actions"><a class="button" href="states/index.html">Choose your state</a><a class="button secondary" href="local-help.html">Search the directory</a></div></section>'
            f'<section><p>Don’t see your country, or know a service that belongs here? <a href="mailto:{CORRECTIONS}?subject={E("Mobility Talk: add a country")}">Tell us</a>. '
            'Countries are added as their listings are checked against official sources.</p></section>'
            '</main>'
            '<footer><p>Created and maintained by Travis Vought. <a href="mailto:travis@vethomeguard.org">Corrections</a> · <a href="./">Home</a> · ' + ABOUT_LINK + '</p>'
            '<p>Program details come from the programs’ own published pages or official directories, each with the date it was checked. This is general information, not legal or medical advice, and it does not decide eligibility. Nothing you choose here is saved or sent.</p></footer></body></html>\n')


def outputs():
    validate()
    out = {'world.html': world_page()}
    for c in DATA['countries']:
        out[f'countries/{c["slug"]}.html'] = country_page(c)
    return out


if __name__ == '__main__':
    OUT.mkdir(exist_ok=True)
    for f in OUT.glob('*.html'):
        f.unlink()
    pages = outputs()
    for p, t in pages.items():
        (ROOT / p).write_text(t)
    print(f'Built world.html and {len(pages) - 1} country pages.')
