#!/usr/bin/env python3
"""Build static news, careers and Italian reading pages from the audited source data.
No network or runtime APIs are used. Source copy is retained verbatim in archival pages.
"""
from pathlib import Path
import html, json, re
from urllib.parse import quote
ROOT=Path(__file__).resolve().parents[1]
DATA=json.loads((ROOT/'data/site-content.json').read_text())
BASE=DATA['source'].rstrip('/')
def e(s): return html.escape(str(s),quote=True)
def external(u,label,cls=''):return f'<a class="{e(cls)}" href="{e(u)}" target="_blank" rel="noopener noreferrer">{e(label)}<svg class="link-marker" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 10 10 2M3 2h7v7" fill="none" stroke="currentColor" stroke-width="1.2"/></svg></a>'
def local(u,label,cls=''):return f'<a class="{e(cls)}" href="{e(u)}">{e(label)}</a>'
def sourceurl(u):return u if u.startswith('http') else BASE+u
def editorial_image(optimized,original,alt):
 if optimized:return f'<img src="{e(optimized["src"])}" srcset="{e(optimized["srcset"])}" sizes="{e(optimized["sizes"])}" alt="{e(alt)}" width="{optimized["width"]}" height="{optimized["height"]}" loading="lazy" decoding="async">'
 return f'<img src="{e(sourceurl(original))}" alt="{e(alt)}" width="1200" height="800" loading="lazy">'
def write(route,title,body,lang='en',description='',extra=''):
 path=ROOT/route.strip('/')/'index.html';path.parent.mkdir(parents=True,exist_ok=True)
 nav= [('Technology','/#technology'),('Team','/#team'),('News','/news/'),('Careers','/careers/'),('Contact','/#contact')] if lang=='en' else [('Tecnologia','/it/#technology'),('Team','/it/#team'),('Notizie','/it/#news'),('Carriere','/careers/'),('Contatti','/it/#contact')]
 navhtml=''.join(local(u,t) for t,u in nav)
 switch=local('/it/','Italiano', 'language-link') if lang=='en' else local('/','English','language-link')
 content=f'''<!doctype html>
<html lang="{lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#f4f1e9"><meta name="robots" content="noindex,nofollow"><title>{e(title)} | Serenity Power</title><meta name="description" content="{e(description or title)}"><link rel="stylesheet" href="/assets/universe.v1.css"><link rel="stylesheet" href="/assets/documents.v1.css">{extra}</head>
<body class="document-page"><a class="document-skip" href="#document-main">{'Skip to content' if lang=='en' else 'Vai al contenuto'}</a><header class="document-header"><a class="document-brand" href="/" aria-label="Serenity Power home"><img src="/assets/brand/serenity-logo.v1.webp" alt="Serenity Power" width="160" height="90"></a><nav aria-label="{'Main navigation' if lang=='en' else 'Navigazione principale'}">{navhtml}{switch}</nav></header>
<main id="document-main" class="document-main">{body}</main><footer class="document-footer"><a href="/">Serenity Power Inc.</a><a href="mailto:contact@serenitypower.ca">contact@serenitypower.ca</a>{external('https://www.linkedin.com/company/105534097/','LinkedIn')}<p>© 2026 Serenity Power Inc.</p></footer><script src="/assets/documents.v1.js" defer></script></body></html>'''
 path.write_text(content)
 return str(path.relative_to(ROOT))

def paragraphs(a):
 out=''
 for s in a:
  if s.startswith(('About ','Media Contact:','DAIR website:')):
   label,sep,txt=s.partition(': ')
   if sep:out+=f'<section class="release-note"><h2>{e(label)}:</h2><p>{e(txt)}</p></section>';continue
  out+=f'<p>{e(s)}</p>'
 return out

def release_page(release,lang='en'):
 r=dict(release)
 if lang=='it':
  translated=DATA['italianNews'].get(str(release['id']),{});r.update(translated)
  if release.get('secondaryImage'):r['secondaryImage']={**release['secondaryImage'],**translated.get('secondaryImage',{})}
 original=sourceurl(release['articleUrl'])
 body=f'<a class="back-link" href="/{"it/#news" if lang=="it" else "news/"}">{"Tutte le notizie" if lang=="it" else "All news"}</a><article class="release"><header class="document-title"><p class="document-label">{e(r["publication"])}</p><h1>{e(r["headline"])}</h1><p class="document-date"><time datetime="{e(release["publishAt"][:10])}">{e(release["date"])}</time></p><p class="document-lead">{e(r["summary"])}</p></header>'
 if release['slug']=='dair-aviation-funding':body+='<p class="editor-note">Published November 5, 2026. The original release carries a November 3 dateline; both dates are retained.</p>'
 if release['slug']=='alberta-innovates-grant':body+='<p class="editor-note">The original date field and release dateline are April 20, 2026. The previous site could display April 19 in a Pacific-time browser because its date formatter used the visitor’s timezone.</p>'
 body+='<figure class="release-image">'+editorial_image(release.get('optimizedImage'),r['imageUrl'],r['headline'])+f'<figcaption>{"Immagine del comunicato originale di Serenity Power." if lang=="it" else "Image from Serenity Power’s original company release."}</figcaption></figure>'
 body+='<div class="document-prose">'+paragraphs(r['content'])+'</div>'
 if r.get('secondaryImage'):
  im=r['secondaryImage'];body+='<figure class="release-image">'+editorial_image(im.get('optimizedImage'),im['src'],im['alt'])+f'<figcaption>{e(im.get("caption",""))}</figcaption></figure>'
 body+='<aside class="source-links"><h2>'+('Fonti originali' if lang=='it' else 'Original sources')+'</h2>'+external(original,'Original company release')
 if release.get('downloadUrl'):body+=external(sourceurl(release['downloadUrl']),'Download original press release (.docx)')
 body+='</aside></article>'
 return write(('/it' if lang=='it' else '')+'/news/'+r['slug'],r['headline'],body,lang,r['summary'])

outputs=[]
for r in DATA['companyReleases']:
 outputs.append(release_page(r))
 outputs.append(release_page(r,'it'))
news=sorted(DATA['companyReleases']+DATA['externalNews'],key=lambda a:a.get('publishAt',a.get('sortDate','')),reverse=True)
body='<header class="document-title"><h1>Company news.<br>Original sources.</h1><p class="document-lead">Every company announcement and external report from Serenity’s current website, with its original date and source.</p></header><div class="news-filters"><a href="#company-releases">Company releases</a><a href="#external-coverage">External coverage</a></div>'
for group,title,arr in [('company-releases','Company releases',DATA['companyReleases']),('external-coverage','External coverage',DATA['externalNews'])]:
 body+=f'<section id="{group}" class="archive-section"><h2>{title}</h2><div class="archive-list">'
 for a in sorted(arr,key=lambda a:a.get('publishAt',a.get('sortDate','')),reverse=True):
  url='/news/'+a['slug']+'/' if 'slug' in a else a['articleUrl']
  aid='release-'+a['slug'] if 'slug'in a else 'external-'+str(a['id'])
  link=local(url,'Read company release') if 'slug'in a else external(url,'Read original article')
  body+=f'<article class="archive-item" id="{aid}"><div><p class="document-label">{e(a["publication"])}</p><p class="archive-date">{e(a["date"])}</p></div><div><h3>{e(a["headline"])}</h3><p>{e(a["summary"])}</p>{link}</div></article>'
 body+='</div></section>'
outputs.append(write('/news','News archive',body))

body='<header class="document-title"><h1>Build the next<br>power system.</h1><p class="document-lead">Hands-on co-op roles at Serenity Power’s R&D laboratory in Calgary.</p><p>These openings are reproduced from Serenity’s current website. Read each role for its requirements, term and application instructions.</p></header><div class="career-list">'
for a in DATA['careers']:
 body+=f'<article class="career-card"><h2>{e(a["title"])}</h2><ul class="role-metadata">'+''.join(f'<li>{e(x)}</li>' for x in a['metadata'])+f'</ul>{local("/careers/"+a["slug"]+"/","Read the role")}</article>'
body+='</div>'
outputs.append(write('/careers','Careers',body))
for a in DATA['careers']:
 body=f'<a class="back-link" href="/careers/">All careers</a><article><header class="document-title"><h1>{e(a["title"])}</h1><ul class="role-metadata">'+''.join(f'<li>{e(x)}</li>' for x in a['metadata'])+'</ul></header><div class="document-prose">'
 for s in a['sections']:
  body+=f'<section class="role-section"><h2>{e(s["heading"])}</h2>'
  for b in s['blocks']:
   if b['type']=='list':body+='<ul>'+''.join(f'<li>{e(x)}</li>' for x in b['items'])+'</ul>'
   else:body+='<p>'+e(b['text'])+'</p>'
  body+='</section>'
 body+='</div><aside class="source-links"><h2>Apply and review</h2><a href="mailto:contact@serenitypower.ca?subject='+quote('Application: '+a['title'],safe='')+'">Email your application</a>'+external(a['sourceUrl'],'Original role document (access may be required)')+external(BASE+'/careers/'+a['slug'],'Original company listing')+'</aside></article>'
 outputs.append(write('/careers/'+a['slug'],a['title'],body))

it=DATA['locale']['it']
body=f'<header class="document-title"><h1>Energia dove<br>serve davvero.</h1><p class="document-lead">{e(it["metaDescription"])}</p><p>Edizione di lettura in italiano. Le specifiche sono obiettivi di sviluppo; le stime ambientali sono proiezioni modellate.</p></header>'
body+=f'<section id="technology" class="reading-section"><h2>{e(it["technology"]["title"]+" "+it["technology"]["accent"])}</h2><p>{e(it["technology"]["intro"])}</p><div class="reading-metrics"><p><strong>&lt;15 min</strong>{e(it["technology"]["metrics"][0][1])}</p><p><strong>1 m³</strong>{e(it["technology"]["metrics"][1][1])}</p><p><strong>TCO</strong>{e(it["technology"]["metrics"][2][1])}</p></div><div class="document-table-wrap" tabindex="0" role="region" aria-label="Confronto tra tecnologie"><table><caption>{e(it["technology"]["comparison"])}</caption><thead><tr>'
body+=''.join(f'<th scope="col">{e(it["technology"][k])}</th>' for k in ['feature','diesel','conventional','serenity'])+'</tr></thead><tbody>'
for row in it['technology']['rows']:body+='<tr><th scope="row">'+e(row[0])+'</th>'+''.join('<td>'+e(x)+'</td>' for x in row[1:])+'</tr>'
body+='</tbody></table></div><p class="editor-note">'+e(it['technology']['note'])+'</p></section>'
body+=f'<section id="impact" class="reading-section"><h2>{e(it["impact"]["title"]+" "+it["impact"]["accent"])}</h2><p>{e(it["impact"]["intro"])}</p><div class="reading-metrics">'
for v,m in zip(['8','<40','77%',it['impact']['low']],it['impact']['metrics']):body+=f'<p><strong>{e(v)}</strong>{e(m[0])}<small>{e(m[1])}</small></p>'
body+='</div><h3>'+e(it['impact']['scenario'])+'</h3><p>'+e(it['impact']['scale'])+'</p><div class="reading-metrics"><p><strong>8.000</strong>'+e(it['impact']['avoided'])+'</p><p><strong>1.700</strong>'+e(it['impact']['cars'])+'</p></div><p class="editor-note">Scenario ipotetico, non installazioni realizzate. I dati non costituiscono prestazioni misurate; il modello completo e le condizioni operative non sono pubblicati sul sito originale.</p></section>'
body+=f'<section id="team" class="reading-section"><h2>{e(it["leadership"]["title"]+" "+it["leadership"]["accent"])}</h2><p>{e(it["leadership"]["intro"])}</p><div class="document-team">'
for t in DATA['team']:
 photo={'Aleisha Reese Cerny':'aleisha','Yvonne Liu':'yvonne','Michael Pastula':'michael','Yifei Yan':'yifei'}[t['name']]
 body+=f'<article><img src="/assets/team/{photo}.webp" alt="{e(t["name"])}" width="300" height="375" loading="lazy"><h3>{e(t["name"])}</h3><p>{e(it["leadership"]["headRd"] if t["name"]=="Yifei Yan" else t["role"])}</p></article>'
body+='</div></section><section id="news" class="reading-section"><h2>'+e(it['news']['title']+' '+it['news']['accent'])+'</h2><p>'+e(it['news']['intro'])+'</p><div class="archive-list">'
for original in news:
 a=dict(original);a.update(DATA['italianNews'].get(str(a['id']),{}))
 url='/it/news/'+a['slug']+'/' if 'slug'in a else a['articleUrl']
 link=local(url,it['news']['readRelease']) if 'slug'in a else external(url,it['news']['readArticle'])
 body+=f'<article class="archive-item"><div><p class="document-label">{e(a["publication"])}</p><p>{e(original["date"])}</p></div><div><h3>{e(a["headline"])}</h3><p>{e(a["summary"])}</p>{link}</div></article>'
body+='</div></section><section class="reading-section"><h2>Carriere</h2><p>Opportunità co-op a Calgary. Le descrizioni originali sono disponibili in inglese.</p><ul>'+''.join('<li>'+local('/careers/'+a['slug']+'/',a['title'])+'</li>' for a in DATA['careers'])+'</ul></section>'
c=it['contact']
body+='<section id="contact" class="reading-section"><h2>'+e(c['title']+' '+c['accent'])+'</h2><p>'+e(c['intro'])+'</p><p><strong>Aleisha Cerny</strong><br>'+e(c['role'])+'<br><a href="mailto:contact@serenitypower.ca">contact@serenitypower.ca</a></p><h3>'+e(c['marketsHeading'])+'</h3><ul>'+''.join('<li>'+e(x)+'</li>' for x in c['markets'])+'</ul>'
body+='<noscript><p>Invia un messaggio a <a href="mailto:contact@serenitypower.ca">contact@serenitypower.ca</a>.</p></noscript><form class="document-form" hidden data-inquiry-form data-locale="it"><label for="doc-name">'+e(c['fullName'])+'</label><input id="doc-name" name="name" autocomplete="name" required><label for="doc-email">'+e(c['email'])+'</label><input id="doc-email" name="email" type="email" autocomplete="email" required><label for="doc-company">'+e(c['company'])+'</label><input id="doc-company" name="company" autocomplete="organization" required><label for="doc-industry">'+e(c['industry'])+'</label><select id="doc-industry" name="industry"><option value="">'+e(c['selectIndustry'])+'</option>'+''.join(f'<option value="{e(v)}">{e(v)}</option>' for k,v in c['industries'].items())+'</select><label for="doc-message">'+e(c['message'])+'</label><textarea id="doc-message" name="message" rows="6" required></textarea><button type="submit">Prepara email</button><p>'+e(c['note'])+'</p><noscript><p>Invia un messaggio a <a href="mailto:contact@serenitypower.ca">contact@serenitypower.ca</a>.</p></noscript><div class="document-draft" hidden><label for="doc-draft">Bozza del messaggio</label><textarea id="doc-draft" data-draft-text rows="11" readonly></textarea><a data-mail-link href="mailto:contact@serenitypower.ca">Apri l’app email</a><button type="button" data-copy-draft>'+e(c['copyDetails'])+'</button><p data-copy-status role="status"></p></div></form></section>'
outputs.append(write('/it','Serenity Power — Edizione italiana',body,'it',it['metaDescription']))
print('Generated',len(outputs),'static content pages')
for f in outputs: print(f)
