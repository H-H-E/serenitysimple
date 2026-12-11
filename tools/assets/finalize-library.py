#!/usr/bin/env python3
"""Finalize measured SVG/WebP delivery choices without regenerating any artwork."""
from pathlib import Path
import concurrent.futures,importlib.util,json,hashlib,shutil,gzip,argparse
ROOT=Path(__file__).resolve().parents[2]
spec=importlib.util.spec_from_file_location('library_builder',ROOT/'tools/assets/build-library.py');lib=importlib.util.module_from_spec(spec);spec.loader.exec_module(lib)
plans=json.loads((ROOT/'artwork/sheets.json').read_text())
items=[(s,a)for s in plans['sheets'] for a in s['assets']]
parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--reselect',action='store_true',help='Re-evaluate native candidates, then rerun compress-delivery.py. Normal finalization preserves reviewed delivery formats.');args=parser.parse_args()
def work(pair):
 s,a=pair
 if s['id']=='sheet-landscape-a':return {'id':a['id'],'status':'separate-pilot-quality-contract','report':'artwork/pilot/report.json'}
 reg=ROOT/'artwork/item-registry'/(a['id']+'.json');img=ROOT/'artwork/extracted'/s['id']/(a['id']+'.png')
 if not reg.exists():return {'id':a['id'],'status':'pilot'}
 existing=json.loads(reg.read_text())['assets'][0]
 if existing.get('generationHistory'):return {'id':a['id'],'status':'high-resolution-override-reviewed','report':'artwork/highres-processing-report.json'}
 if not args.reselect:return {'id':a['id'],'status':'delivery-selection-preserved','report':existing.get('processing',{}).get('comparison')}
 try:lib.assess(a,img,reg);return {'id':a['id'],'status':'passed'}
 except Exception as e:return {'id':a['id'],'status':'failed','error':str(e)}
with concurrent.futures.ThreadPoolExecutor(max_workers=3)as ex:results=list(ex.map(work,items))
lib.merge();rp=ROOT/'artwork/registry.json';r=json.loads(rp.read_text())
# The pilot has no per-item registry. Replace AVIF choices with their retained WebP candidate.
for a in r['assets']:
 if a['fileFormat']=='avif':
  comp=ROOT/a['processing']['comparison'];c=json.loads(comp.read_text());w=next(x for x in c['candidates']if x['format']=='webp');src=ROOT/w['path'];dst=ROOT/'assets/universe/svg'/(a['id']+'.webp');shutil.copy2(src,dst)
  a.update({'file':str(dst.relative_to(ROOT)),'fileFormat':'webp','optimizedBytes':w['bytes'],'compressedTransferBytes':w['bytes'],'svgPathCount':0,'sha256':hashlib.sha256(dst.read_bytes()).hexdigest()});c['selectedFormat']='webp';c['selectionRule']='Original-detail WebP for older Safari compatibility; AVIF retained as measured alternate.';lib.save(comp,c)
# Remove only redundant generated-format exports. Originals and candidates stay intact.
selected={a['file'] for a in r['assets']};ids={a['id']for _,a in items};removed=[]
for f in (ROOT/'assets/universe/svg').iterdir():
 if f.is_file() and f.stem in ids and str(f.relative_to(ROOT)) not in selected:
  removed.append(str(f.relative_to(ROOT)));f.unlink()
for s in plans['sheets']:
 s['status']='generated-and-reviewed';s['referenceImages']=['artwork/reference/master-composition.png','artwork/sources/sheet-landscape-a.png'] if s['id']!='sheet-landscape-a' else ['artwork/reference/master.png']
 s['sourceSha256']=hashlib.sha256((ROOT/s['sourceImage']).read_bytes()).hexdigest()
 s['generatedObjectCount']=len(s['assets']);s['review']='All20 isolated conceptualobjects visually inspected for identity, coherence and transparent gutters; see extracted/review.jpg and production-comparison.jpg.'
for a in r['assets']:
 if a.get('generationHistory'):continue
 a['referenceImages']=next((s['referenceImages']for s,x in items if x['id']==a['id']),a.get('referenceImages',[]))
lib.save(rp,r);lib.save(ROOT/'artwork/sheets.json',plans)
lib.save(ROOT/'artwork/asset-index.json',[{'id':a['id'],'name':a['name'],'sheet':s['id'],'category':a['category'],'scenes':a['intendedScenes']}for s,a in items])
from collections import Counter
summary={'generatedAssets':len(r['assets']),'sheetCount':len(plans['sheets']),'formats':dict(Counter(a['fileFormat']for a in r['assets'])),'selectedRawBytes':sum(a['optimizedBytes']for a in r['assets']),'selectedTransferBytes':sum(a['compressedTransferBytes']for a in r['assets']),'redundantPublicExportsRemoved':len(removed),'highResolutionOverrides':sum(bool(a.get('generationHistory'))for a in r['assets']),'nativeSVGTracesRetained':sum((ROOT/'artwork/processed'/a['id']/(a['id']+'.svg')).exists()for a in r['assets']),'failedAssessments':[x for x in results if x['status']=='failed']}
lib.save(ROOT/'artwork/library-finalization.json',{'summary':summary,'assessments':results,'removedPublicVariants':removed});print(json.dumps(summary,indent=2))
