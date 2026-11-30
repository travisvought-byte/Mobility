#!/usr/bin/env python3
"""Build discapacidad-puerto-rico.html: the Puerto Rico page in Spanish (added November 30, 2026).

It is built from the same directory records as states/puerto-rico.html (data/local-programs.json, state PR), in the
same groups and order, so phone numbers, emails, addresses, municipalities and review dates can never drift between the
two pages. Only the words come from data/puerto-rico-es.json. The build stops when:
  - a Puerto Rico record or a national line has no Spanish entry, or an entry names a record that is gone;
  - an entry's list of good-to-know notes is not the same length as the record's;
  - any number in a record's name, description, next step, notes, phone note or contact line differs in Spanish
    (the same check the Spanish topic guides use);
  - a link to another page of this site points at a page that does not exist.
'official_es' adds, inside each group, the Puerto Rico government and federal Spanish-language pages that were opened
and confirmed, each with the date the page itself shows and the date it was checked. A phone number beside one of them
appears only where it was read on that page.

The opening (header .lede and its buttons) is filled from data/landing.json by finalize_pages.py, like every page.
English links carry hreflang="en" and say "(en inglés)"; the page links states/puerto-rico.html and back.
Run via `npm run build` (before build_topic_guides.py, whose Spanish guides link this page).
"""
import html,json,re
from pathlib import Path
import build_state_pages as S
from build_mobility_routes import TERRITORIES
from build_topic_guides import NAV_ES,RELAY_ES,UI,nums,exists
from site_parts import tel,icon

ROOT=Path(__file__).resolve().parents[1]
E=lambda s:html.escape(str(s),quote=True)
ES=json.loads((ROOT/'data/puerto-rico-es.json').read_text())
PAGE=ES['page'];EN_PAGE=ES['translation_of'];CODE=ES['state']
U=UI['es'];NEW=U['new'];IN_EN=U['in_en']
MAIL='travis@vethomeguard.org'
LINK_ES={'official':'Sitio oficial','gov':'Página del gobierno','directory':'Listado en directorio','news':'Artículo de prensa','rule':'Texto de la regla','social':'Página de Facebook','source':'Página de la fuente'}
LINK_ES_SHORT={**LINK_ES,'official':'Sitio web'}
MONTHS=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre']
FIELDS=('name','org','description','next_step','phone_note','contact_how')
def fecha(iso):
    y,m,d=(int(x) for x in iso.split('-'));return f'{d} de {MONTHS[m-1]} de {y}'
def internal(href,label,hl=None):
    assert not href.startswith(('http:','https:','//')) and exists(href),f'link to a missing page: {href}'
    return f'<a href="{E(href)}"'+(f' hreflang="{hl}"' if hl else '')+f'>{E(label)}</a>'+(IN_EN if hl=='en' else '')
def check(r,t):
    """The Spanish words for one record: complete, same notes, and no number changed."""
    assert t.get('name') and t.get('description'),r['id']
    for f in FIELDS:
        if r.get(f):assert t.get(f) or f=='org',f'{r["id"]}: no Spanish {f}'
        if r.get(f) and t.get(f):assert nums(r[f])==nums(t[f]),f'{r["id"]} {f}: numbers differ {nums(r[f])} != {nums(t[f])}'
    en=r.get('constraints') or [];es=t.get('constraints') or []
    assert len(en)==len(es),f'{r["id"]}: {len(en)} notes in English, {len(es)} in Spanish'
    for a,b in zip(en,es):assert nums(a)==nums(b),f'{r["id"]} note: numbers differ {nums(a)} != {nums(b)}'
LANG={i:'en' for i in ES['link_lang'].get('en',[])}|{i:'es' for i in ES['link_lang'].get('es',[])}
def contact(r,compact=False):
    bits=[]
    if r.get('phone') and tel(r['phone']):bits.append(f'<a href="{E(tel(r["phone"]))}">Llamar al {E(r["phone"])}</a>')
    L=S.link_for(r)
    if L:
        kind=r.get('link_kind');hl=LANG.get(r['id'])
        label=(LINK_ES_SHORT if compact else LINK_ES).get(kind,'Página de la fuente')
        bits.append(f'<a href="{E(L)}"'+(f' hreflang="{hl}"' if hl else '')+f' rel="noopener" target="_blank">{label}{NEW}</a>'+(IN_EN if hl=='en' else ''))
    if r.get('email'):bits.append(f'<a href="mailto:{E(r["email"])}">Correo electrónico</a>')
    return bits
AUD=ES['audiences']
def card(r,t):
    out=[f'<article class="card"><span class="badge">Sirve a todo Puerto Rico</span>' if r['scope']=='statewide' else '<article class="card">',f'<h3>{E(t["name"])}</h3>']
    who=[AUD[a] for a in r.get('audience') or []]
    if who:out.append(f'<p class="meta">Para: {E(", ".join(who))}</p>')
    if t.get('org') and t['org'].lower()!=t['name'].lower():out.append(f'<p class="org">{E(t["org"])}</p>')
    out.append(f'<p>{E(t["description"])}</p>')
    if t.get('next_step'):out.append(f'<p><strong>Próximo paso:</strong> {E(t["next_step"])}</p>')
    if t.get('constraints'):out.append('<details><summary>Para tener en cuenta</summary><ul>'+''.join(f'<li>{E(c)}</li>' for c in t['constraints'])+'</ul></details>')
    c=contact(r)
    if c:out.append('<div class="contact">'+''.join(c)+'</div>')
    if r.get('phone') and t.get('phone_note'):out.append(f'<p class="meta">{E(t["phone_note"])}</p>')
    if t.get('contact_how'):out.append(f'<p class="meta"><strong>Cómo comunicarse:</strong> {E(t["contact_how"])}</p>')
    elif not c:out.append('<p class="meta">Todavía no hay teléfono, correo electrónico ni sitio web para este programa.</p>')
    if r.get('record_status') in ('directory_listed','news_reported'):out.append('<p class="meta">Listado: confirme los datos antes de depender de ellos.</p>')
    out.append(f'<p class="meta">{"Página de la fuente revisada el "+fecha(r["reviewed_on"])+". " if r.get("reviewed_on") else ""}'
               f'<a href="mailto:{MAIL}?subject={E("Corrección: "+t["name"])}">Reportar un problema</a></p></article>')
    return ''.join(out)
def local_li(r,t):
    c=r['counties'];cs=', '.join(c[:6])+(f' y {len(c)-6} más' if len(c)>6 else '')
    bits=contact(r,True)
    return (f'<li><strong>{E(t["name"])}</strong>'+(f' <span class="meta">({"municipio de " if len(c)==1 else "municipios: "}{E(cs)})</span>' if c else '')
            +(' · '+' · '.join(bits) if bits else '')+f'<p class="meta">{E(t["description"])}'+(f' <strong>Próximo paso:</strong> {E(t["next_step"])}' if t.get('next_step') else '')+'</p></li>')
def official(o):
    """One Spanish-language official page, with the date it shows and the date it was checked."""
    assert o['url'].startswith('https://') and o.get('checked')==ES['checked_on'],o['id']
    ph=''
    if o.get('phone'):
        assert o['phone']==o.get('phone_on_source'),o['id']
        ph=f' · <a href="{E(tel(o["phone"]))}">Llamar al {E(o["phone"])}</a> ({E(o["phone_label"])})'
    return (f'<li><a href="{E(o["url"])}" hreflang="es" rel="noopener" target="_blank">{E(o["title"])}{NEW}</a>, {E(o["publisher"])}. {E(o["text"])}{ph} '
            f'<span class="meta">({E(o["page_date"])}; revisado el {fecha(o["checked"])})</span></li>')
def off_block(k):
    os_=[o for o in ES['official_es'] if o['category']==k]
    if not os_:return ''
    return '<div class="panel official-es"><h3>Páginas oficiales en español</h3><ul class="statelist">'+''.join(official(o) for o in os_)+'</ul></div>'
FOOT=('<footer><p>Creado y mantenido por <a href="https://travisvought.com/">Travis Vought</a>. <a href="mailto:travis@vethomeguard.org">Correcciones</a> · '
      '<a href="./" hreflang="en">Inicio (en inglés)</a> · <a href="about.html" hreflang="en">Acerca de este sitio, fuentes y accesibilidad (en inglés)</a></p>'
      '<p>Los datos de cada programa vienen de las páginas publicadas por los propios programas o de directorios nacionales, con la fecha en que se revisaron. '
      'Esta es información general, no asesoría legal ni médica, y no decide la elegibilidad. Nada de lo que usted elija aquí se guarda ni se envía. '
      'El texto en español todavía no ha sido revisado por una persona hispanohablante; si encuentra un error, escríbanos.</p></footer>')
def build():
    recs=S.DATA['records']
    mine=[r for r in recs if r['state']==CODE and r['category']!='veterans']
    T=ES['records']
    ids={r['id'] for r in mine}
    assert ids==set(T),f'Spanish entries differ from the Puerto Rico records: missing {sorted(ids-set(T))}, extra {sorted(set(T)-ids)}'
    for r in mine:check(r,T[r['id']])
    national=[r for i in S.NATIONAL for r in recs if r['id']==i]
    assert {r['id'] for r in national if r.get('phone')}==set(ES['national']),'national lines differ'
    for o in ES['official_es']:
        if o.get('record'):assert o['record'] in ids or o['record'] in ES['national'],o['id']
    wide=[r for r in mine if r['scope']=='statewide'];local=[r for r in mine if r['scope']=='counties']
    cats=ES['categories'];secs=[];shown=[]
    for k in S.ORDER:
        w=sorted([r for r in wide if r['category']==k],key=S.sort_key);l=sorted([r for r in local if r['category']==k],key=S.sort_key)
        if not (w or l):continue
        c=cats[k];sid=k.replace('_','-')
        s=f'<section id="{sid}" aria-labelledby="{sid}-h"><h2 id="{sid}-h" class="cat-h">{icon(k,"hic")}{E(c["title"])}</h2><p class="lead">{E(c["lead"])}</p>'
        s+=off_block(k)
        if w:s+='<div class="grid">'+''.join(card(r,T[r['id']]) for r in w)+'</div>'
        if l:s+='<h3>Programas por municipio o región</h3><ul class="statelist">'+''.join(local_li(r,T[r['id']]) for r in l)+'</ul>'
        g=ES['guide_links'].get(k)
        if g:s+='<p class="meta">Guías en español: '+' · '.join(internal(h,t) for h,t in g)+'</p>'
        secs.append(s+'</section>');shown.append(k)
    assert all(o['category'] in shown+['national'] for o in ES['official_es']),'an official page sits in a group the page does not show'
    toc=''.join(f'<a href="#{k.replace("_","-")}">{icon(k,"tic")}<span class="tl">{E(cats[k]["title"])}</span></a>' for k in shown)
    # the offices to call first, the same ones and in the same order as the English page
    fc=S.first_calls(CODE,wide);byname={T[r['id']]['name']:r for r in wide}
    rows=[]
    for label,anchor,nm,call in fc:
        r=next(x for x in wide if x['category']==anchor and (x['name']==nm or S.first_org(x)==nm or nm in x['name'] or x['name'].startswith(nm)))
        t=T[r['id']];shown_name=re.split(r'\s*;\s*',t['org'])[0] if anchor in ('children','benefits') and t.get('org') else t['name']
        ph=f' · <a href="{E(tel(r["phone"]))}">Llamar al {E(r["phone"])}</a>' if r.get('phone') and tel(r['phone']) else ''
        rows.append(f'<li><strong>{E(ES["first_calls"][anchor])}:</strong> {E(shown_name)}{ph} · <a href="#{anchor.replace("_","-")}">{E(cats[anchor]["title"])}</a></li>')
    calls=f'<h2 id="first-h">¿No sabe por dónde empezar en Puerto Rico?</h2><ul class="statelist firstcalls">{"".join(rows)}</ul>'
    actions=('<div class="actions">'+f'<a class="button" href="local-help.html?state={CODE}" hreflang="en">Filtrar por necesidad (en inglés)</a>'
             f'<a class="button secondary" href="handout.html?state={CODE}" hreflang="en">Imprimir una lista de ayuda (en inglés)</a>'
             '<a class="button secondary" href="espanol.html">Líneas de ayuda en español</a></div>'
             '<p class="meta">Esta lista incluye las principales agencias públicas de Puerto Rico; hay menos programas comunitarios que para los estados. '
             'La base de datos federal <a href="https://dial.acl.gov/home" hreflang="en" rel="noopener" target="_blank">DIAL'+NEW+'</a>'+IN_EN+
             ' indica los Centros de Vida Independiente, el programa de tecnología de asistencia, el consejo de deficiencias en el desarrollo y la agencia de Protección y Defensa de cada territorio.</p>')
    for h in ('local-help.html','handout.html','espanol.html'):assert exists(h),h
    nat=''.join(f'<li><strong>{E(ES["national"][r["id"]])}</strong> · '+' · '.join(contact(r,True))+'</li>' for r in national if r.get('phone'))
    ssa=off_block('national').replace('<h3>Páginas oficiales en español</h3>','<h3>Página oficial en español</h3>')
    everywhere=(f'<section class="panel" id="national" aria-labelledby="national-h"><h2 id="national-h">Líneas nacionales</h2>'
                '<p>Estas líneas atienden a todo el país. Pregunte en cada una si sirve a Puerto Rico y si atiende en español.</p>'
                f'<ul class="statelist">{nat}</ul>{ssa}'
                '<p class="meta">¿Cuida a un familiar? '+internal('cuidador-familiar-pagado.html','Cómo recibir pago por cuidar a un familiar')+'.</p></section>')
    switch=f'<p class="meta lang-switch"><a href="{E(EN_PAGE)}" lang="en" hreflang="en">Read this page in English</a></p>'
    assert exists(EN_PAGE) or EN_PAGE.startswith('states/'),EN_PAGE
    nav='<nav aria-label="Principal">'+''.join(f'<a href="{E(h)}"'+(f' hreflang="{hl}"' if hl else '')+(' aria-current="page"' if h==PAGE else '')+f'>{E(t)}</a>' for h,t,hl in NAV_ES)+'</nav>'
    out=('<!doctype html>\n<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">\n'
      f'<title>{E(ES["title"])} | Mobility Talk</title><meta name="description" content="{E(ES["description"])}"><link rel="stylesheet" href="assets/site.css"></head>\n'
      f'<body><a class="skip" href="#main">{U["skip"]}</a>\n'
      f'<header>{nav}<small>{E(ES["eyebrow"])}</small><h1>{E(ES["h1"])}</h1><!--lede--><!--/lede-->'
      f'<p class="meta" id="checked-line">Páginas oficiales en español revisadas el {E(ES["checked_label"])}. Cada programa indica la fecha en que se revisó su fuente.</p>{switch}</header>\n'
      f'<main id="main"><nav class="toc tiles" aria-label="¿Qué necesita? Vaya a un grupo de programas">{toc}</nav>'
      f'<section class="panel" aria-labelledby="first-h">{calls}{actions}{RELAY_ES}</section>'
      +''.join(secs)+everywhere
      +f'<section><p>¿Falta un programa o ve algo desactualizado? <a href="mailto:{MAIL}?subject={E("Corrección: Puerto Rico en español")}">Escríbanos</a> y lo revisaremos con la página del propio programa.</p></section>'
      f'</main>{FOOT}</body></html>\n')
    ids_=re.findall(r'\bid="([^"]+)"',out);assert len(ids_)==len(set(ids_)),'duplicate ids'
    return out
if __name__=='__main__':
    (ROOT/PAGE).write_text(build());print('Built',PAGE)
