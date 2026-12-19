#!/usr/bin/env python3
"""Write the home page's "Rather talk to a person?" row: free national helplines with a Call button each.

Leading navigators (211, the Eldercare Locator, Benefits.gov) put a person to call next to the search. This row does
the same from records already in the directory (data/local-programs.json): the name, phone, source page and the date
that page was checked come from the record, so the row changes when the record does. The row is written into
index.html between <!--helplines--> and <!--/helplines-->, inside the "What do you need help with?" section.
"""
import html
import re
from pathlib import Path
import json

from site_parts import icon_use

ROOT = Path(__file__).resolve().parents[1]
E = lambda s: html.escape(str(s), quote=True)
# (record id, short name, what it is for, icon): everyday first calls, one per kind of question
PICKS = [
    ('us-211', '211', 'Local help with bills, food, housing and more', 'navigation'),
    ('us-eldercare-locator', 'Eldercare Locator', 'Aging and disability services near you', 'map_pin'),
    ('us-ssa-disability-apply', 'Social Security', 'Apply for disability benefits (SSDI and SSI)', 'benefits'),
    ('us-ada-national-network', 'ADA National Network', 'Questions about your rights under the ADA', 'rights_legal'),
    ('us-jan', 'Job Accommodation Network', 'Changes that help you do your job', 'work_school'),
    ('us-ticket-to-work-find-help', 'Ticket to Work Help Line', 'Working while you get SSDI or SSI', 'phone'),
]
MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October',
          'November', 'December']


def tel(p):
    p = str(p).upper()
    keys = {c: d for d, cs in zip('22233344455566677778889999', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') for c in cs}
    return 'tel:' + ''.join(keys.get(c, c) for c in p if c.isdigit() or c in keys or c == '+')


def date(d):
    y, m, dd = d.split('-')
    return f'{MONTHS[int(m) - 1]} {int(dd)}, {y}'


def row():
    recs = {r['id']: r for r in json.loads((ROOT / 'data/local-programs.json').read_text())['records']}
    items = []
    for rid, short, what, ic in PICKS:
        r = recs[rid]
        assert r.get('phone') and r.get('url') and r.get('reviewed_on'), rid
        src = r['url']
        host = re.sub(r'^www\.', '', src.split('//')[1].split('/')[0])
        items.append(
            f'<li>{icon_use(ic)}<div><strong>{E(short)}</strong><span>{E(what)}</span>'
            f'<a class="button callbtn" href="{E(tel(r["phone"]))}">Call {E(r["phone"])}</a>'
            f'<small>Source: <a href="{E(src)}" rel="noopener">{E(host)}</a>, checked {date(r["reviewed_on"])}</small></div></li>')
    return ('<!--helplines--><div class="helplines"><h3 id="helplines-h">Rather talk to a person? '
            'Free national helplines</h3><ul class="helpline-list">' + ''.join(items) + '</ul>'
            '<p class="small">Deaf, hard of hearing or have a speech disability? <a href="tel:711">Dial 711</a> to place a free '
            'relay call to any of these numbers.</p></div><!--/helplines-->')


def main():
    p = ROOT / 'index.html'
    t = p.read_text()
    new, n = re.subn(r'<!--helplines-->.*?<!--/helplines-->', lambda m: row(), t, count=1, flags=re.S)
    assert n == 1, 'index.html needs <!--helplines--><!--/helplines--> markers'
    if new != t:
        p.write_text(new)
    print(f'Home helplines: {len(PICKS)} numbers')


if __name__ == '__main__':
    main()
