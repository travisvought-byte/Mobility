#!/usr/bin/env python3
"""Build the national topic guides that answer one question each, from one data file per page:

  accessible-vehicles.html         data/accessible-vehicles.json        paying for an accessible vehicle or adaptations
  free-medical-equipment.html      data/free-medical-equipment.json     borrowing, reusing or paying for equipment
  social-security-disability.html  data/social-security-disability.json applying for SSDI or SSI, and appealing
  accessible-travel.html           data/accessible-travel.json          flying, trains, buses, rental cars and parks
  paid-family-caregiver.html       data/paid-family-caregiver.json      getting paid to care for a family member
  home-modifications.html          data/home-modifications.json         paying for ramps, stairlifts, bathrooms, doors
  disability-housing.html          data/disability-housing.json         vouchers, Section 811, public housing, fair housing
  disability-jobs.html             data/disability-jobs.json            vocational rehab, Ticket to Work, work incentives
  disability-parking.html          data/disability-parking.json         placards and plates, other states, each state's page

and the core topics a gap review found missing (November 30, 2026), with SSDI and SSI appeals merged into the Social
Security guide's appeal section instead of a page of their own:

  medicaid-waivers.html            data/medicaid-waivers.json           HCBS waivers: what they cover, who qualifies, waiting lists, applying
  special-education.html           data/special-education.json          IEP and Section 504 plans, evaluations, disagreements, Parent Centers
  able-accounts.html               data/able-accounts.json              ABLE accounts: who can open one (before age 46 from 2026), limits, SSI and Medicaid
  paratransit.html                 data/paratransit.json                ADA paratransit: what it must provide, eligibility, applying, fares, complaints
  voting-disability.html           data/voting-disability.json          accessible voting, help at the polls, voting by mail, reporting problems
  dental-coverage.html             data/dental-coverage.json            when Medicare pays for dental work, Medicare Advantage, Medicaid, nursing homes (December 11, 2026)
  rides.html                       data/rides.json                      rides to medical care: each state's Medicaid ride lines, booking, paratransit, Medicare (December 20, 2026)
  diabetes-disability.html         data/diabetes-disability.json        diabetes complications: rights, Social Security, feet, limb loss, vision, kidneys, supplies, alert dogs, driving (December 21, 2026)

A section may carry "ride_lines" (December 20, 2026): one block per state or territory with the line or lines its Medicaid
agency's own page gives for booking rides, each line's counties where the page names them, a how-to sentence and the
page's booking notice, each block citing its source. A block may also be built from a directory record ("record"),
taking the record's phone, page and review date. Where a block names a directory record (the state's statewide Medicaid
rides record), the build stops unless that record's phone is one of the block's lines. assets/rides.js then lets a
visitor pick a state or type a ZIP code and shows that state's block, with the lines for their county first.

A section may list one line per state from the directory's own records ("directory_list": a record id pattern, the state
page group to link and the link's words), so a by-state list never repeats or contradicts the state pages.

and their Spanish versions (November 27, 2026), each built from a data file that holds only the Spanish words:

  vehiculos-adaptados.html         data/vehiculos-adaptados.json        (accessible-vehicles)
  equipo-medico-gratis.html        data/equipo-medico-gratis.json       (free-medical-equipment)
  incapacidad-seguro-social.html   data/incapacidad-seguro-social.json  (social-security-disability)
  cuidador-familiar-pagado.html    data/cuidador-familiar-pagado.json   (paid-family-caregiver)
  modificaciones-hogar.html        data/modificaciones-hogar.json       (home-modifications)
  vivienda-discapacidad.html       data/vivienda-discapacidad.json      (disability-housing)
  empleo-discapacidad.html         data/empleo-discapacidad.json        (disability-jobs)
  estacionamiento-discapacidad.html data/estacionamiento-discapacidad.json (disability-parking)

and the Spanish versions of the core topics (November 30, 2026), built the same way:

  exenciones-medicaid.html         data/exenciones-medicaid.json        (medicaid-waivers)
  educacion-especial.html          data/educacion-especial.json         (special-education)
  cuentas-able.html                data/cuentas-able.json               (able-accounts)
  paratransito.html                data/paratransito.json               (paratransit)
  votar-discapacidad.html          data/votar-discapacidad.json         (voting-disability)
  cobertura-dental.html            data/cobertura-dental.json           (dental-coverage)
  viajes-accesibles.html           data/viajes-accesibles.json          (accessible-travel)

and the Spanish version of the diabetes guide (December 21, 2026):

  diabetes-discapacidad.html       data/diabetes-discapacidad.json      (diabetes-disability)

A by-state directory list on a Spanish page links each state's page marked as English, except Puerto Rico, which links
the Spanish Puerto Rico page (discapacidad-puerto-rico.html, built by build_puerto_rico_es.py before this script).

Each page follows the caregiver and service animal pages: jump tiles, "where to start" paths, sections of short
statements each with a numbered citation, program cards, a numbered step list where order matters, quick answers
(with FAQ structured data built from the same questions and answers shown on the page) and a full source list.
A section may also carry one small table of figures ("table": caption, column headers, rows and the sources it cites),
drawn with a caption, column and row headers, and its citations in the caption.
Every source carries the date it was read and the page's own date. A phone number appears only where its source page
showed it (phone_on_source); where the same line is a directory record in data/local-programs.json (record), the build
stops if the directory number differs. Run via `npm run build` (from the scripts directory, like the other page
builders); finalize_pages.py then adds the landing copy, canonical, social, language and breadcrumb tags, the featured
organization block, the menu, the ad code and the visit counter.

A Spanish data file names the English guide it translates (translation_of). Its sources keep the English page's address,
title and checked date, which are taken from the English file so they cannot drift; the Spanish file gives the publisher
and page date in Spanish and, where the agency publishes one, the Spanish-language version of that page ("es", with
"related" when it is a companion page rather than the same page in Spanish). The build stops unless the translation has
the same sections, statements, steps, cards, phone numbers, records, quick answers and citations as the English guide,
and every number in each statement is the same; a table must have the same sources, columns and rows, with the same
numbers in its caption, headers and each row; a by-state list must name the same states, each with the English list's
address (taken from the English file, like the sources) and the same numbers in its Spanish title and agency, and a
Spanish page marks each of those links as English. A source's Spanish version may say when it was read ("read"), for a page read from a stored copy. An item marked es_note adds a fact read on a Spanish-language page (such
as "press 7 for Spanish"); the note says which.
"""
import html,json,re
from pathlib import Path
from site_parts import RELAY,ABOUT_LINK,tel,icon,ICON_PATHS
ROOT=Path(__file__).resolve().parents[1]
E=lambda s:html.escape(str(s),quote=True)
digits=lambda s:re.sub(r'\D','',str(s or ''))[-10:]
# state and territory names for by-state lists built from the directory (state pages are named by these, slugged)
STATE_NAMES=dict(s.split(':',1) for s in ('AL:Alabama|AK:Alaska|AS:American Samoa|AZ:Arizona|AR:Arkansas|CA:California|CO:Colorado|CT:Connecticut|DE:Delaware|'
  'DC:District of Columbia|FL:Florida|GA:Georgia|GU:Guam|HI:Hawaii|ID:Idaho|IL:Illinois|IN:Indiana|IA:Iowa|KS:Kansas|KY:Kentucky|LA:Louisiana|ME:Maine|'
  'MD:Maryland|MA:Massachusetts|MI:Michigan|MN:Minnesota|MS:Mississippi|MO:Missouri|MT:Montana|NE:Nebraska|NV:Nevada|NH:New Hampshire|NJ:New Jersey|'
  'NM:New Mexico|NY:New York|NC:North Carolina|ND:North Dakota|MP:Northern Mariana Islands|OH:Ohio|OK:Oklahoma|OR:Oregon|PA:Pennsylvania|PR:Puerto Rico|'
  'RI:Rhode Island|SC:South Carolina|SD:South Dakota|TN:Tennessee|TX:Texas|VI:U.S. Virgin Islands|UT:Utah|VT:Vermont|VA:Virginia|WA:Washington|'
  'WV:West Virginia|WI:Wisconsin|WY:Wyoming').split('|'))
GUIDES=['accessible-vehicles','free-medical-equipment','social-security-disability','accessible-travel','paid-family-caregiver','home-modifications',
        'disability-housing','disability-jobs','disability-parking',
        'medicaid-waivers','special-education','able-accounts','paratransit','voting-disability','dental-coverage','rides','diabetes-disability']
ES_GUIDES=['vehiculos-adaptados','equipo-medico-gratis','incapacidad-seguro-social','cuidador-familiar-pagado','modificaciones-hogar',
           'vivienda-discapacidad','empleo-discapacidad','estacionamiento-discapacidad',
           'exenciones-medicaid','educacion-especial','cuentas-able','paratransito','votar-discapacidad','cobertura-dental','viajes-accesibles','diabetes-discapacidad']
# the Spanish Puerto Rico page (build_puerto_rico_es.py), which the Spanish guides and menu link
PR_ES='discapacidad-puerto-rico.html'
NAV='<nav aria-label="Main"><a href="./">Home</a><a href="mobility-rights.html">Find your next step</a><a href="local-help.html">Local help &amp; programs</a><a href="know-your-rights.html">Know your rights</a><a href="ramps-home-access.html">Ramps &amp; home access</a><a href="disability-advocacy.html">Advocacy</a><a href="mobility-independence.html">Repair &amp; adapt</a></nav>'
# The Spanish pages keep their own short menu, like the Spanish help page: the rest of the site is in English
NAV_ES=[('./','Inicio (en inglés)','en'),('espanol.html','Ayuda en español',None),('vehiculos-adaptados.html','Vehículos adaptados',None),
        ('equipo-medico-gratis.html','Equipo médico',None),('incapacidad-seguro-social.html','Incapacidad del Seguro Social',None),
        ('cuidador-familiar-pagado.html','Pago a cuidadores',None),('modificaciones-hogar.html','Modificaciones del hogar',None),
        ('vivienda-discapacidad.html','Vivienda',None),('empleo-discapacidad.html','Empleo',None),('estacionamiento-discapacidad.html','Estacionamiento',None),
        ('exenciones-medicaid.html','Exenciones de Medicaid',None),('educacion-especial.html','Educación especial',None),('cuentas-able.html','Cuentas ABLE',None),
        ('paratransito.html','Paratránsito',None),('votar-discapacidad.html','Votar',None),('cobertura-dental.html','Cobertura dental',None),('viajes-accesibles.html','Viajes accesibles',None),('diabetes-discapacidad.html','Diabetes',None),('discapacidad-puerto-rico.html','Puerto Rico',None),
        ('local-help.html','Directorio de ayuda (en inglés)','en')]
RELAY_ES=('<p class="relay"><strong>¿Es sordo, tiene dificultad para oír o una discapacidad del habla?</strong> <a href="tel:711">Marque 711</a> '
          'para hacer una llamada gratuita por el servicio de retransmisión a cualquier número de esta página.</p>')
UI={'en':{'new':'<span class="vh"> (new tab)</span>','source_n':'Source {n}: {t}','call':'Call {p}','next':'Next step:','sources_label':'Sources:',
          'on_page':'On this page','jump':'Jump to a section','quick':'Quick answers','sources':'Sources','paths':'Where to start','more':'More help on this site',
          'checked':'Sources checked {d}.','checked_one':'checked {d}','skip':'Skip to main content','in_en':'',
          'sources_p':'Sources checked {d}. Each page was read on the date shown. Programs, amounts and rules change, so check the source before you rely on it.',
          'missing':'Missing a program or see something out of date? <a href="mailto:travis@vethomeguard.org?subject={s}">Tell us</a> and it will be checked against the official source.',
          'switch':'Lea esta guía en español','corr':'Correction: '},
    'es':{'new':'<span class="vh"> (se abre en otra pestaña)</span>','source_n':'Fuente {n}: {t}','call':'Llamar al {p}','next':'Próximo paso:','sources_label':'Fuentes:',
          'on_page':'En esta página','jump':'Ir a una sección','quick':'Respuestas rápidas','sources':'Fuentes','paths':'Por dónde empezar','more':'Más ayuda en este sitio',
          'checked':'Fuentes revisadas el {d}.','checked_one':'revisada el {d}','skip':'Saltar al contenido principal','in_en':' (en inglés)',
          'sources_p':'Fuentes revisadas el {d}. Cada página se leyó en la fecha indicada. Los programas, las cantidades y las reglas cambian, así que revise la fuente antes de depender de ella. Casi todas las fuentes están en inglés; cuando la agencia publica una versión en español, también aparece.',
          'missing':'¿Falta un programa o ve algo desactualizado? <a href="mailto:travis@vethomeguard.org?subject={s}">Escríbanos</a> y lo revisaremos con la fuente oficial.',
          'switch':'Read this guide in English','corr':'Corrección: '}}
def foot(note,lang='en'):
    if lang=='es':
        return ('<footer><p>Creado y mantenido por <a href="https://travisvought.com/">Travis Vought</a>. <a href="mailto:travis@vethomeguard.org">Correcciones</a> · '
                '<a href="./" hreflang="en">Inicio (en inglés)</a> · <a href="about.html" hreflang="en">Acerca de este sitio, fuentes y accesibilidad (en inglés)</a></p>'
                f'<p>Cada afirmación de esta página indica la página oficial de donde proviene, con la fecha en que se revisó. {E(note)} Nada de lo que usted elija aquí se guarda ni se envía. '
                'El texto en español todavía no ha sido revisado por una persona hispanohablante; si encuentra un error, escríbanos.</p></footer>')
    return ('<footer><p>Created and maintained by <a href="https://travisvought.com/">Travis Vought</a>. <a href="mailto:travis@vethomeguard.org">Corrections</a> · <a href="./">Home</a> · '+ABOUT_LINK+'</p>'
            f'<p>Every statement on this page names the official page it comes from, with the date it was checked. {E(note)} Nothing you choose here is saved or sent.</p></footer>')
def exists(href):
    f=href.split('#')[0].split('?')[0]
    return (ROOT/f).exists() or f in [g+'.html' for g in GUIDES+ES_GUIDES]+[PR_ES]
def link(href,label,lang='en',hl=None):
    """An outside link opens in a new tab and says so; a link to another page of this site must point at a file that exists.
    hl='en' on a Spanish page marks a link to an English page: hreflang, and "(en inglés)" after it."""
    after=UI['es']['in_en'] if hl=='en' and lang=='es' else ''
    attr=' hreflang="en"' if hl=='en' and lang=='es' else ''
    if href.startswith('https://'):return f'<a href="{E(href)}"{attr} rel="noopener" target="_blank">{E(label)}{UI[lang]["new"]}</a>{after}'
    assert not href.startswith(('http:','//')) and exists(href),f'link to a missing page: {href}'
    return f'<a href="{E(href)}"{attr}>{E(label)}</a>{after}'
# Every number in a statement (amounts, dates, ages, percentages, form numbers), so a translation cannot change one
NUM=re.compile(r'\d[\d,]*(?:\.\d+)?')
def nums(s):return sorted(n.replace(',','') for n in NUM.findall(str(s or '')))
def parity(es,en):
    """Stop the build unless the Spanish file says what the English file says: same structure, citations, phones, numbers."""
    w=es['page']
    def same(a,b,where,item=None):
        if item and item.get('es_note'):return
        assert nums(a)==nums(b),f'{w}: {where}: numbers differ from the English guide: {nums(a)} vs {nums(b)}'
    for k in ('checked_on',):assert es[k]==en[k],f'{w}: {k} differs from the English guide'
    assert set(es['sources'])==set(en['sources']),f'{w}: sources differ from the English guide: {sorted(set(es["sources"])^set(en["sources"]))}'
    for k,s in es['sources'].items():
        assert set(s)<={'publisher','page_date','es'},f'{w}: source {k} may only give the publisher, page date and Spanish version'
        same(s['page_date'],en['sources'][k]['page_date'],f'source {k} page date')
        if s.get('es'):assert s['es']['url'].startswith('https://') and s['es'].get('title') and s['es'].get('page_date'),f'{w}: source {k} Spanish version'
    same(es['start'],en['start'],'start')
    assert [(p['icon'],p['href']) for p in es['start_paths']]==[(p['icon'],p['href']) for p in en['start_paths']],f'{w}: start paths'
    for a,b in zip(es['start_paths'],en['start_paths']):same(a['who']+' '+a['text'],b['who']+' '+b['text'],'start path '+b['href'])
    assert [s['id'] for s in es['sections']]==[s['id'] for s in en['sections']],f'{w}: sections differ from the English guide'
    for a,b in zip(es['sections'],en['sections']):
        sid=b['id']
        for k in ('icon','lead_src','cards_first'):assert a.get(k)==b.get(k),f'{w}: {sid} {k}'
        same(a['lead'],b['lead'],sid+' lead',a)
        for kind in ('steps','points'):
            assert len(a.get(kind) or [])==len(b.get(kind) or []),f'{w}: {sid} has a different number of {kind}'
            for i,(x,y) in enumerate(zip(a.get(kind) or [],b.get(kind) or [])):
                assert x['src']==y['src'],f'{w}: {sid} {kind} {i} cites different sources'
                same(x['text'],y['text'],f'{sid} {kind} {i}',x)
        # a table of figures: same sources and shape, and the same numbers in the caption, the headers and every row
        assert bool(a.get('table'))==bool(b.get('table')),f'{w}: {sid} table'
        if b.get('table'):
            x,y=a['table'],b['table']
            assert x['src']==y['src'],f'{w}: {sid} table cites different sources'
            assert len(x['headers'])==len(y['headers']) and len(x['rows'])==len(y['rows']),f'{w}: {sid} table shape'
            same(x['caption'],y['caption'],sid+' table caption');same(' '.join(x['headers']),' '.join(y['headers']),sid+' table headers')
            for i,(r,q) in enumerate(zip(x['rows'],y['rows'])):
                assert len(r)==len(q),f'{w}: {sid} table row {i} cells'
                for j,(c1,c2) in enumerate(zip(r,q)):same(c1,c2,f'{sid} table row {i} cell {j}')
        # a by-state list: the same states, each once; the address comes from the English file, and the Spanish title and
        # agency keep every number (form numbers) of the English ones
        assert bool(a.get('state_links'))==bool(b.get('state_links')),f'{w}: {sid} state list'
        if b.get('state_links'):
            enl={x['code']:x for x in b['state_links']}
            codes=[x['code'] for x in a['state_links']]
            assert len(codes)==len(set(codes)) and set(codes)==set(enl),f'{w}: {sid} state list names different states: {sorted(set(codes)^set(enl))}'
            for x in a['state_links']:
                assert set(x)<={'code','state','agency','title'},f'{w}: {x["code"]} may only give the state, agency and title in Spanish'
                y=enl[x['code']];same(x['title']+' '+x['agency'],y['title']+' '+y['agency'],f'{sid} {x["code"]}')
        assert [c['id'] for c in a.get('cards') or []]==[c['id'] for c in b.get('cards') or []],f'{w}: {sid} cards'
        for x,y in zip(a.get('cards') or [],b.get('cards') or []):
            for k in ('src','record','phone_src','phone_on_source'):assert x.get(k)==y.get(k),f'{w}: card {y["id"]} {k}'
            assert digits(x.get('phone'))==digits(y.get('phone')),f'{w}: card {y["id"]} phone'
            # a card's es_note sentence goes in "more"; every other field keeps the English numbers
            ks=('name','text','next','phone_label')+(() if x.get('es_note') else ('more',))
            same(' '.join(str(x.get(k) or '') for k in ks),' '.join(str(y.get(k) or '') for k in ks),'card '+y['id'])
            assert len(x['links'])>=1,f'{w}: card {y["id"]} links'
    assert len(es['faq'])==len(en['faq']),f'{w}: quick answers'
    for i,(x,y) in enumerate(zip(es['faq'],en['faq'])):
        assert x['src']==y['src'],f'{w}: quick answer {i} cites different sources'
        same(x['q']+' '+x['a'],y['q']+' '+y['a'],f'quick answer {i}',x)
def load(slug):
    """A guide's data. A Spanish file is completed from the English one it translates (sources' addresses, titles, dates)."""
    d=json.loads((ROOT/f'data/{slug}.json').read_text())
    assert d['page']==slug+'.html',d['page']
    d.setdefault('lang','en')
    if d['lang']=='es':
        en=json.loads((ROOT/f'data/{d["translation_of"]}.json').read_text())
        parity(d,en)
        d['alternate']=en['page']
        d['sources']={k:{**en['sources'][k],**d['sources'][k]} for k in en['sources']}
        for s,e in zip(d['sections'],en['sections']):
            if s.get('state_links'):
                enl={x['code']:x for x in e['state_links']}
                s['state_links']=[{**x,'url':enl[x['code']]['url']} for x in s['state_links']]
    return d
def translations():
    """English guide page -> its Spanish version, for the hreflang tags and the language links."""
    out={}
    for s in ES_GUIDES:
        d=json.loads((ROOT/f'data/{s}.json').read_text())
        out[d['translation_of']+'.html']=d['page']
    return out
def build(slug):
    d=load(slug);lang=d['lang'];U=UI[lang]
    page=d['page']
    recs={r['id']:r for r in json.loads((ROOT/'data/local-programs.json').read_text())['records']}
    S=d['sources']
    for k,s in S.items():
        assert s['url'].startswith('https://') and s.get('checked')>=d['checked_on'] and s.get('page_date') and s.get('title') and s.get('publisher'),k
    order=[]
    def cite(ids):
        assert ids,'every statement needs a source'
        out=[]
        for i in ids:
            assert i in S,f'{slug}: unknown source {i}'
            if i not in order:order.append(i)
            n=order.index(i)+1
            out.append(f'<a class="cite" href="#src-{E(i)}" aria-label="{E(U["source_n"].format(n=n,t=S[i]["title"]))}">[{n}]</a>')
        return ' <span class="meta">'+''.join(out)+'</span>'
    def card(c):
        bits=[]
        if c.get('phone'):
            # the number must be the one read on its source page, and the directory's own record must agree
            assert digits(c['phone'])==digits(c['phone_on_source']),f'{c["id"]}: {c["phone"]} is not the number read on the source page'
            assert c['phone_src'] in S,c['id']
            if c.get('record'):
                assert digits(recs[c['record']]['phone'])==digits(c['phone']),f'{c["id"]}: directory record {c["record"]} has {recs[c["record"]]["phone"]}'
            bits.append(f'<a href="{E(tel(c["phone"]))}">{E(U["call"].format(p=c["phone"]))}</a>')
        elif c.get('record'):assert c['record'] in recs,c['id']
        bits+=[link(l['href'],l['label'],lang,l.get('lang')) for l in c['links']]
        src=c['src']+([c['phone_src']] if c.get('phone') and c['phone_src'] not in c['src'] else [])
        return (f'<article class="card" id="{E(c["id"])}"><h3>{E(c["name"])}</h3>'+(f'<p class="org">{E(c["org"])}</p>' if c['org']!=c['name'] else '')
                +f'<p>{E(c["text"])}</p>'+(f'<p>{E(c["more"])}</p>' if c.get('more') else '')
                +(f'<p><strong>{U["next"]}</strong> {E(c["next"])}</p>' if c.get('next') else '')
                +f'<div class="contact">{"".join(bits)}</div>'+(f'<p class="meta">{E(c["phone_label"])}.</p>' if c.get('phone_label') else '')
                +f'<p class="meta">{U["sources_label"]}{cite(src)}</p></article>')
    ids=[s['id'] for s in d['sections']]
    tile=lambda i,t,ic:f'<a href="#{E(i)}">{icon(ic,"tic")}<span class="tl">{E(t)}</span></a>'
    secs=[];toc=[]
    for s in d['sections']:
        assert s['icon'] in ICON_PATHS,s['id']
        toc.append(tile(s['id'],s['title'],s['icon']))
        body=(f'<section id="{E(s["id"])}" aria-labelledby="{E(s["id"])}-h"><h2 id="{E(s["id"])}-h" class="cat-h">{icon(s["icon"],"hic")}{E(s["title"])}</h2>'
              f'<p class="lead">{E(s["lead"])}'+(cite(s['lead_src']) if s.get('lead_src') else '')+'</p>')
        if s.get('table'):
            # a small table of figures, with a caption, column headers and row headers; its sources are cited in the caption
            tb=s['table'];n=len(tb['headers'])
            assert n>=2 and tb['rows'] and all(len(r)==n for r in tb['rows']),f'{s["id"]}: table rows must match its headers'
            body+=(f'<div class="table-wrap" role="region" aria-labelledby="{E(s["id"])}-table-cap" tabindex="0"><table class="data">'
                   f'<caption id="{E(s["id"])}-table-cap">{E(tb["caption"])}{cite(tb["src"])}</caption>'
                   '<thead><tr>'+''.join(f'<th scope="col">{E(h)}</th>' for h in tb['headers'])+'</tr></thead><tbody>'
                   +''.join('<tr><th scope="row">'+E(r[0])+'</th>'+''.join(f'<td>{E(c)}</td>' for c in r[1:])+'</tr>' for r in tb['rows'])
                   +'</tbody></table></div>')
        if s.get('steps'):
            # a step diagram where the order matters; each step is words on the page with its own citation
            assert len(s['steps'])>=2,s['id']
            body+=(f'<h3 id="{E(s["id"])}-steps">{E(s["steps_title"])}</h3>' if s.get('steps_title') else '')
            body+='<ol class="stepper" role="list">'+''.join(f'<li>{E(p["text"])}{cite(p["src"])}</li>' for p in s['steps'])+'</ol>'
        pts='<ul>'+''.join(f'<li>{E(p["text"])}{cite(p["src"])}</li>' for p in s['points'])+'</ul>' if s.get('points') else ''
        cards='<div class="grid">'+''.join(card(c) for c in s['cards'])+'</div>' if s.get('cards') else ''
        body+=(cards+pts) if s.get('cards_first') else (pts+cards)
        if s.get('state_links'):
            # one line per state: that state's own motor vehicle agency page, opened and confirmed on the checked date.
            # Wrapped in a div so it is not counted as the section's statements.
            seen=set()
            for x in s['state_links']:
                host=x['url'].split('/')[2]
                assert x['url'].startswith('https://') and (host.endswith('.gov') or host.endswith('.us')),f'{x["state"]}: official page must be a government site'
                assert x['code'] not in seen,x['code'];seen.add(x['code'])
            # on a Spanish page the label is in Spanish and the state's page, which is in English, is marked as English
            body+=('<div class="statelinks"><ul>'+''.join(f'<li><strong>{E(x["state"])}:</strong> {link(x["url"],x["title"]+", "+x["agency"],lang,"en" if lang=="es" else None)}</li>'
                   for x in s['state_links'])+'</ul></div>')
        if s.get('ride_lines'):
            body+=ride_lines(s['ride_lines'],recs,cite)
        if s.get('directory_list'):
            # one line per state from the site's own directory records (for example every state's Parent Center), each
            # linking that state's page at the matching group, where the same records are listed with their contacts
            dl=s['directory_list'];pat=re.compile(dl['pattern']);by={}
            for r in recs.values():
                if pat.fullmatch(r['id']):by.setdefault(r['state'],[]).append(r)
            assert len(by)>=50,f'{s["id"]}: directory list covers only {len(by)} states'
            lis=[]
            for code in sorted(by,key=lambda c:STATE_NAMES[c]):
                nm=STATE_NAMES[code];sp=re.sub(r'[^a-z0-9]+','-',nm.lower()).strip('-')
                page_html=ROOT/f'states/{sp}.html'
                assert page_html.exists() and f'id="{dl["group"].replace("_","-")}"' in page_html.read_text(),f'{s["id"]}: {nm} page has no {dl["group"]} group'
                orgs=sorted({r['org'] for r in by[code]})
                g=dl["group"].replace("_","-")
                if lang=='es' and code=='PR':
                    # the Spanish page sends Puerto Rico to the Spanish Puerto Rico page, at the same group
                    assert f'id="{g}"' in (ROOT/PR_ES).read_text(),f'{s["id"]}: {PR_ES} has no {g} group'
                    a=f'<a href="{PR_ES}#{g}">{E(dl["label"].format(state=nm))}</a>'
                elif lang=='es':a=f'<a href="states/{sp}.html#{g}" hreflang="en">{E(dl["label"].format(state=nm))}</a>{UI["es"]["in_en"]}'
                else:a=f'<a href="states/{sp}.html#{g}">{E(dl["label"].format(state=nm))}</a>'
                lis.append(f'<li><strong>{E(nm)}:</strong> {E("; ".join(orgs))} · {a}</li>')
            body+=(f'<h3 id="{E(s["id"])}-list">{E(dl["title"])}</h3><div class="statelinks"><ul>'+''.join(lis)+'</ul></div>')
        if s.get('after'):
            # links to this site must point at a page that exists; a sister guide's page is checked against its own repo
            for h in re.findall(r'href="([^"#]+)',s['after']):assert h.startswith('https://') or exists(h),f'{s["id"]}: link to a missing page {h}'
            body+=s['after']
        secs.append(body+'</section>')
    # where to start: one line per kind of visitor, each pointing at the section that answers them (no new facts here)
    paths=''
    if d.get('start_paths'):
        lis=[]
        for p in d['start_paths']:
            assert p['icon'] in ICON_PATHS and p['href'][1:] in ids,p
            sec=next(s for s in d['sections'] if s['id']==p['href'][1:])
            lis.append(f'<li>{icon(p["icon"])}<span><strong>{E(p["who"])}</strong> {E(p["text"])} <a href="{E(p["href"])}">{E(sec["title"])}</a></span></li>')
        paths=f'<h3 id="paths-h">{U["paths"]}</h3><ul class="iconlist" aria-labelledby="paths-h">{"".join(lis)}</ul>'
    faq=''.join(f'<div class="faq-item"><h3>{E(f["q"])}</h3><p>{E(f["a"])}{cite(f["src"])}</p></div>' for f in d['faq'])
    unused=set(S)-set(order);assert not unused,f'{slug}: sources never cited: {sorted(unused)}'
    def src_li(i):
        s=S[i];date=s['page_date'][0].upper()+s['page_date'][1:]
        if lang=='en':
            return f'<li id="src-{E(i)}">{E(s["publisher"])}: {link(s["url"],s["title"])}. {E(date)}; {U["checked_one"].format(d=E(s["checked"]))}.</li>'
        # Spanish page: the English page the statement was read on, then the agency's Spanish-language page where it has one
        out=(f'<li id="src-{E(i)}">{E(s["publisher"])}: <a href="{E(s["url"])}" hreflang="en" rel="noopener" target="_blank"><span lang="en">{E(s["title"])}</span>{U["new"]}</a> (en inglés). '
             f'{E(date)}; {U["checked_one"].format(d=E(d["checked_label"]))}.')
        if s.get('es'):
            x=s['es']
            # "read" says when the Spanish page itself was read, where that differs from the guide's checked date (a stored copy)
            out+=(f' {"Página relacionada en español" if x.get("related") else "Versión en español"}: <a href="{E(x["url"])}" hreflang="es" rel="noopener" target="_blank">{E(x["title"])}{U["new"]}</a>, '
                  f'{E(x["page_date"])}; {E(x["read"]) if x.get("read") else U["checked_one"].format(d=E(d["checked_label"]))}.')
        return out+'</li>'
    srcs='<ol class="sources">'+''.join(src_li(i) for i in order)+'</ol>'
    ld={'@context':'https://schema.org','@type':'FAQPage','inLanguage':lang,'mainEntity':[{'@type':'Question','name':f['q'],'acceptedAnswer':{'@type':'Answer','text':f['a']}} for f in d['faq']]}
    faqld='<!--faqld--><script type="application/ld+json">'+json.dumps(ld,ensure_ascii=False).replace('<','\\u003c')+'</script><!--/faqld-->'
    related=''.join(f'<li>{icon(r["icon"])}<span>{link(r["href"],r["label"],lang,r.get("lang"))}: {E(r["text"])}</span></li>' for r in d['related'])
    checked=d['checked_label']
    # the language link: an English guide that has a Spanish version points to it, and the Spanish version points back
    other=d.get('alternate') or translations().get(page)
    switch=''
    if other:
        ol='en' if lang=='es' else 'es'
        assert exists(other),other
        switch=f'<p class="meta lang-switch"><a href="{E(other)}" lang="{ol}" hreflang="{ol}">{U["switch"]}</a></p>'
    # the opening is filled from data/landing.json by finalize_pages.py
    intro=('<!--lede--><!--/lede-->'
           f'<p class="meta" id="checked-line">{U["checked"].format(d=E(checked))}</p>{switch}')
    if lang=='es':
        nav='<nav aria-label="Principal">'+''.join(f'<a href="{E(h)}"'+(f' hreflang="{hl}"' if hl else '')+(' aria-current="page"' if h==page else '')+f'>{E(t)}</a>' for h,t,hl in NAV_ES)+'</nav>'
    else:nav=NAV
    out=(f'<!doctype html>\n<html lang="{lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">\n'
      f'<title>{E(d["title"])} | Mobility Talk</title><meta name="description" content="{E(d["description"])}"><link rel="stylesheet" href="assets/site.css">{faqld}</head>\n'
      f'<body><a class="skip" href="#main">{U["skip"]}</a>\n'
      f'<header>{nav}<small>{E(d["eyebrow"])}</small><h1>{E(d["h1"])}</h1>{intro}</header>\n'
      f'<main id="main"><section class="panel" aria-labelledby="start-h"><h2 id="start-h">{U["on_page"]}</h2>'
      f'<nav class="toc tiles guide" aria-label="{U["jump"]}">{"".join(toc)}{tile("questions",U["quick"],"chat_q")}{tile("sources",U["sources"],"book")}</nav>'
      f'<p>{E(d["start"])}</p>{paths}{RELAY_ES if lang=="es" else RELAY}</section>'
      +''.join(secs)
      +f'<section id="questions" aria-labelledby="questions-h"><h2 id="questions-h" class="cat-h">{icon("chat_q","hic")}{U["quick"]}</h2>{faq}</section>'
      +f'<section id="related" aria-labelledby="related-h"><h2 id="related-h" class="cat-h">{icon("link","hic")}{U["more"]}</h2><ul class="iconlist">{related}</ul></section>'
      +f'<section id="sources" class="panel" aria-labelledby="sources-h"><h2 id="sources-h">{U["sources"]}</h2><p>{U["sources_p"].format(d=E(checked))}</p>{srcs}</section>'
      +f'<section><p>{U["missing"].format(s=E(U["corr"]+d["correction_subject"]))}</p></section>'
      f'</main>{foot(d["footer_note"],lang)}'
      +('<script src="assets/zip-lookup.js"></script><script src="assets/rides.js"></script>' if any(x.get('ride_lines') for x in d['sections']) else '')
      +'</body></html>\n')
    return page,out
def ride_lines(rl,recs,cite):
    """Each state's Medicaid ride lines, one card per state, with a state and ZIP code picker that assets/rides.js runs.
    Without JavaScript every state's card is shown, in alphabetical order, with the jump list of states above them."""
    # each state's Medicaid rides page and its list of ride services (build_ride_pages.py, December 21, 2026)
    from build_ride_pages import ride_records,record_href,state_href
    pages=ride_records()
    blocks=[];seen=set()
    for b in sorted(rl['states'],key=lambda x:STATE_NAMES[x['code']]):
        code=b['code'];assert code in STATE_NAMES and code not in seen,code;seen.add(code)
        assert b['lines'],code
        if b.get('record') and recs[b['record']].get('phone'):
            r=recs[b['record']];assert r['state']==code,b['record']
            assert any(digits(l['phone'])==digits(r['phone']) for l in b['lines']),f'{code}: directory record {b["record"]} has {r["phone"]}, not one of the lines'
        lis=''
        for l in b['lines']:
            t=tel(l['phone']);assert t and len(digits(l['phone']))==10,f'{code}: phone {l["phone"]}'
            cs=l.get('counties') or []
            where=(f'<p class="meta rl-where">{"County" if len(cs)==1 else "Counties"}: {E(", ".join(cs))}</p>' if cs else '')
            lis+=(f'<li data-counties="{E("|".join(cs))}"><p class="rl-label"><strong>{E(l["label"])}</strong></p>{where}'
                  f'<div class="contact"><a href="{E(t)}">Call {E(l["phone"])}</a></div></li>')
        extra=''
        if b.get('ahead'):extra+=f'<p><strong>When to book:</strong> {E(b["ahead"])}.</p>'
        if b.get('ready'):extra+=f'<p><strong>Have ready:</strong> {E(b["ready"])}.</p>'
        blocks.append(f'<article class="card ride-state" id="ride-{code.lower()}" data-state="{code}" aria-labelledby="ride-{code.lower()}-h">'
                      f'<h3 id="ride-{code.lower()}-h">{E(STATE_NAMES[code])}</h3><p>{E(b["how"])}{cite(b["src"])}</p>{extra}'
                      f'<ul class="ridelines">{lis}</ul>'
                      f'<p class="meta">More rides near you: <a href="local-help.html?state={code}&amp;category=transportation">{E(STATE_NAMES[code])} rides and transportation in the directory</a>.</p>'
                      +(f'<p class="meta">Each service’s own page: <a href="{record_href(b["record"])}">{E(STATE_NAMES[code])} Medicaid rides in detail</a> · <a href="{state_href(code)}">All ride services in {E(STATE_NAMES[code])}</a>'
                        +(' · <a href="rides/ohio.html#counties">Ohio rides county by county</a>' if code=='OH' else '')+'</p>' if b['record'] in pages else '')+'</article>')
    opts=''.join(f'<option value="{c}">{E(STATE_NAMES[c])}</option>' for c in sorted(STATE_NAMES,key=lambda c:STATE_NAMES[c]))
    jump=' · '.join(f'<a href="#ride-{c.lower()}">{E(STATE_NAMES[c])}</a>' for c in sorted(seen,key=lambda c:STATE_NAMES[c]))
    # the picker is hidden until the script runs; the fallback text is for a state with no confirmed line yet
    return (f'<form class="ridefind panel" id="ridefind" role="search" aria-label="Find your ride line" hidden>'
            f'<div class="filters"><div class="zipfield"><label for="ride-zip">ZIP code</label><div class="zipbox"><input id="ride-zip" type="text" inputmode="numeric" autocomplete="postal-code" maxlength="10" aria-describedby="ride-zip-help"><button type="submit">Find my line</button></div>'
            f'<p class="meta" id="ride-zip-help">Your ZIP code is looked up on this page and is not sent anywhere.</p></div>'
            f'<div><label for="ride-state">Or choose your state</label><select id="ride-state"><option value="">Choose your state</option>{opts}</select></div></div>'
            f'<p id="ride-status" class="meta" role="status" aria-live="polite"></p></form>'
            f'<div id="ride-none" class="card ride-none" hidden><h3 id="ride-none-h"></h3><p>{E(rl["fallback"])}</p><p class="contact"><a id="ride-none-dir" href="local-help.html?category=transportation">Rides and transportation in the directory</a></p></div>'
            f'<p class="meta ride-jump" id="ride-jump">States with a ride line confirmed on the state’s own Medicaid page: {jump}.</p>'
            f'<div class="ride-states" id="ride-states">{"".join(blocks)}</div>'
            f'<p class="meta">Every ride service with a page of its own, state by state, and each of Ohio’s 88 counties: <a href="rides/index.html">Ride services by state</a>.</p>')
def outputs():return dict(build(g) for g in GUIDES+ES_GUIDES)
if __name__=='__main__':
    for p,t in outputs().items():(ROOT/p).write_text(t)
    print('Built',len(GUIDES),'topic guides and',len(ES_GUIDES),'Spanish versions.')
