#!/usr/bin/env python3
"""One-time, resumable archival copy and responsive optimization of actual source media.
This is compression and resizing only. No generated faces or substituted documentary media.
"""
from pathlib import Path
from urllib.parse import urlsplit
import json,urllib.request,hashlib
from io import BytesIO
from PIL import Image,ImageOps
ROOT=Path(__file__).resolve().parents[2]
data=json.loads((ROOT/'data/site-content.json').read_text())
source=ROOT/'artwork/source-company/news';out=ROOT/'assets/news';source.mkdir(parents=True,exist_ok=True);out.mkdir(parents=True,exist_ok=True)
records=[]
for release in data['companyReleases']:
 images=[('primary',release['imageUrl'])]
 if release.get('secondaryImage'):images.append(('secondary',release['secondaryImage']['src']))
 for role,u in images:
  u=u if u.startswith('http') else data['source'].rstrip('/')+u
  suffix=Path(urlsplit(u).path).suffix;name=release['slug']+('-secondary' if role=='secondary' else '')
  original=source/(name+suffix)
  if not original.exists():
   req=urllib.request.Request(u,headers={'User-Agent':'SerenityPowerMigration/1.0'})
   original.write_bytes(urllib.request.urlopen(req,timeout=40).read())
  im=ImageOps.exif_transpose(Image.open(original)).convert('RGB');original_dimensions=im.size;full=im.copy()
  # All seven images are original company editorial media. Keep their whole frame.
  im.thumbnail((800,800),Image.Resampling.LANCZOS)
  large=out/(name+'.v1.webp');im.save(large,'WEBP',quality=76,method=6)
  small=full;small.thumbnail((400,400),Image.Resampling.LANCZOS);smallfile=out/(name+'.small.v1.webp');small.save(smallfile,'WEBP',quality=76,method=6)
  entry={'sourceUrl':u,'sourceFile':str(original.relative_to(ROOT)),'sourceSha256':hashlib.sha256(original.read_bytes()).hexdigest(),'sourceBytes':original.stat().st_size,'originalDimensions':original_dimensions,'file':str(large.relative_to(ROOT)),'bytes':large.stat().st_size,'dimensions':im.size,'quality':76,'smallFile':str(smallfile.relative_to(ROOT)),'smallBytes':smallfile.stat().st_size,'smallDimensions':small.size,'smallQuality':76,'operation':'EXIF orientation, whole-frame resize and WebP compression only','release':release['slug'],'role':role}
  entry.update(id='company-editorial-'+release['slug']+'-'+role,classification='actual-company-editorial-media',generated=False,animationCapabilities=[],format='webp')
  records.append(entry)
  descriptor={'src':'/'+entry['file'],'srcset':f'/{entry["smallFile"]} {small.width}w, /{entry["file"]} {im.width}w','sizes':'(max-width: 700px) calc(100vw - 44px), 850px','width':im.width,'height':im.height}
  if role=='primary':release['optimizedImage']=descriptor
  else:release['secondaryImage']['optimizedImage']=descriptor
(ROOT/'data/editorial-media.json').write_text(json.dumps({'version':1,'auditedAt':'2026-12-11','rights':'Actual editorial images from Serenity Power’s current website, reused for the company redesign.','items':records,'optimizedTotalBytes':sum(r['bytes']+r['smallBytes'] for r in records)},ensure_ascii=False,indent=2)+'\n')
(ROOT/'data/site-content.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
for r in records:print(r['release'],r['role'],r['originalDimensions'],'->',r['dimensions'],r['bytes'],'small',r['smallBytes'])
print('Combined public editorial bytes',sum(r['bytes']+r['smallBytes'] for r in records))
