#!/usr/bin/env python3
"""Verify preservation, local routes and source mappings without contacting outsiders."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit,unquote,urljoin
import json,hashlib,re
ROOT=Path(__file__).resolve().parents[2]
class Document(HTMLParser):
 def __init__(self,p):
  super().__init__(convert_charrefs=True);self.ids=[];self.links=[];self.parts=[];self.feed(p.read_text())
 def handle_starttag(self,tag,attrs):
  a=dict(attrs)
  if a.get('id'):self.ids.append(a['id'])
  for key in ['href','src']:
   if a.get(key):self.links.append((tag,key,a[key]))
 def handle_data(self,d):self.parts.append(d)
 @property
 def text(self):return ' '.join(self.parts)
def norm(s):return re.sub(r'\s+',' ',s).strip()
files=[ROOT/'index.html',*sorted((ROOT/'news').rglob('index.html')),*sorted((ROOT/'careers').rglob('index.html')),*sorted((ROOT/'it').rglob('index.html'))]
docs={p:Document(p) for p in files};broken=[];duplicates=[];external=set();local_checked=0
for path,doc in docs.items():
 for i in set(doc.ids):
  if doc.ids.count(i)>1:duplicates.append({'page':str(path.relative_to(ROOT)),'id':i})
 route='/'+str(path.relative_to(ROOT)).replace('index.html','')
 for tag,attr,href in doc.links:
  parsed=urlsplit(href)
  if parsed.scheme in ['mailto','tel','data']:continue
  if parsed.scheme in ['http','https'] or parsed.netloc:external.add(href);continue
  target=urlsplit(urljoin(route,href));p=(ROOT/unquote(target.path).lstrip('/')).resolve()
  if p.is_dir():p=p/'index.html'
  local_checked+=1
  if not p.is_file():broken.append({'page':str(path.relative_to(ROOT)),'href':href,'reason':'Missing local file'});continue
  if target.fragment:
   if p not in docs:docs[p]=Document(p)
   if unquote(target.fragment) not in docs[p].ids:broken.append({'page':str(path.relative_to(ROOT)),'href':href,'reason':'Missing anchor'})
data=json.loads((ROOT/'data/site-content.json').read_text());preserved=[]
for release in data['companyReleases']:
 doc=docs[ROOT/'news'/release['slug']/'index.html']
 missing=[s for s in [release['headline'],release['summary'],release['date'],*release['content']] if norm(s) not in norm(doc.text)]
 preserved.append({'type':'company-release','id':release['slug'],'passed':not missing,'missing':missing,'paragraphs':len(release['content'])})
for job in data['careers']:
 doc=docs[ROOT/'careers'/job['slug']/'index.html'];strings=[job['title'],*job['metadata']]
 for section in job['sections']:
  strings.append(section['heading'])
  for block in section['blocks']:strings.extend(block['items'] if block['type']=='list' else [block['text']])
 missing=[s for s in strings if norm(s) not in norm(doc.text)]
 preserved.append({'type':'career','id':job['slug'],'passed':not missing,'missing':missing,'blocks':len(strings)})
main=docs[ROOT/'index.html'];archive=docs[ROOT/'news/index.html']
for item in data['externalNews']:
 preserved.append({'type':'external-news','id':item['id'],'passed':all(norm(s) in norm(archive.text) for s in [item['headline'],item['date'],item['summary']]) and item['articleUrl'] in [x[2] for x in archive.links]})
photos=[]
for name in ['aleisha','yvonne','michael','yifei']:
 source=ROOT/'artwork/source-company/team'/f'{name}.webp';target=ROOT/'assets/team'/f'{name}.webp'
 photos.append({'name':name,'unchangedOriginal':source.read_bytes()==target.read_bytes(),'sha256':hashlib.sha256(target.read_bytes()).hexdigest()})
coverage=json.loads((ROOT/'data/coverage-matrix.json').read_text());mapped=[]
for item in coverage['items']:
 u=urlsplit(item['destination'])
 if u.scheme in ['http','https','mailto']:ok=any(item['destination'] in [x[2] for x in d.links] for d in docs.values());note='Original external source link retained'
 else:
  p=ROOT/u.path.lstrip('/')
  if p.is_dir():p=p/'index.html'
  ok=p.is_file() and (not u.fragment or u.fragment in docs.get(p,Document(p)).ids);note='Destination route and anchor present'
 mapped.append({'sourceId':item['sourceId'],'destination':item['destination'],'passed':ok,'verification':note})
report={'auditedAt':'2026-12-11','pages':len(files),'localLinksChecked':local_checked,'externalLinksRetained':len(external),'brokenLocalLinks':broken,'duplicateIds':duplicates,'preservation':preserved,'realPortraitChecks':photos,'coverageDestinations':mapped,'summary':{'preservationPassed':sum(x['passed'] for x in preserved),'preservationTotal':len(preserved),'destinationPassed':sum(x['passed'] for x in mapped),'destinationTotal':len(mapped),'brokenLinks':len(broken),'duplicateIds':len(duplicates)}}
(ROOT/'docs/content-verification.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
print(json.dumps(report['summary'],indent=2))
for row in broken+duplicates:print(row)
for row in mapped:
 if not row['passed']:print(row)
