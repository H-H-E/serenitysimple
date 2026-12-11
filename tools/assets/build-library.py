#!/usr/bin/env python3
"""Extract reviewed 4×5 image sheets, process named assets and merge registrations.

This script only processes completed source artwork. It never calls an image model.
Individual completions are resumable; image quality failures stay unregistered.
"""
from __future__ import annotations
import argparse,concurrent.futures,hashlib,json,os,subprocess,sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter1d
ROOT=Path(__file__).resolve().parents[2]
PALETTE='#f4f1e9,#e2e5df,#1d3034,#102b35,#587078,#af633d,#b97a38'
def save(path,data):
 path.parent.mkdir(parents=True,exist_ok=True);p=path.with_suffix('.tmp');p.write_text(json.dumps(data,indent=2)+'\n');os.replace(p,path)
def divisions(energy,count,length):
 """Use transparent gutters near expected grid divisions, never arbitrary components."""
 smooth=gaussian_filter1d(energy.astype(float),max(1,length/600))
 boundaries=[0]
 for n in range(1,count):
  mid=length*n/count;radius=int(length/count*.12)
  lo=max(1,int(mid)-radius);hi=min(length-1,int(mid)+radius)
  idx=int(lo+np.argmin(smooth[lo:hi+1]));boundaries.append(idx)
 boundaries.append(length);return boundaries

def extract(sheet):
 source=ROOT/sheet['sourceImage'];im=Image.open(source).convert('RGBA');a=np.asarray(im)[:,:,3]
 mask=a>=32
 xx=divisions(mask.sum(axis=0),sheet['columns'],im.width);yy=divisions(mask.sum(axis=1),sheet['rows'],im.height)
 layout=[];jobs=[]
 for i,item in enumerate(sheet['assets']):
  col=i%sheet['columns'];row=i//sheet['columns'];x0,x1=xx[col:col+2];y0,y1=yy[row:row+2]
  crop=im.crop((x0,y0,x1,y1))
  ca=np.asarray(crop).copy();ca[ca[:,:,3]<32]=0
  clean=Image.fromarray(ca);bb=clean.getchannel('A').getbbox()
  if not bb:raise ValueError('empty crop '+item['id'])
  # Trimming the bounding box is geometric extraction, not a generated-image edit.
  pad=4;trim=(max(0,bb[0]-pad),max(0,bb[1]-pad),min(crop.width,bb[2]+pad),min(crop.height,bb[3]+pad))
  dest=ROOT/'artwork/extracted'/sheet['id']/(item['id']+'.png');dest.parent.mkdir(parents=True,exist_ok=True);crop.crop(trim).save(dest,optimize=True)
  meta={**item,'generationPrompt':sheet['generationPrompt'],'referenceImage':sheet['referenceImage'],'sourceSheet':sheet['sourceImage'],'sourceSheetBox':[int(x0+trim[0]),int(y0+trim[1]),int(trim[2]-trim[0]),int(trim[3]-trim[1])],'sourceSheetSha256':hashlib.sha256(source.read_bytes()).hexdigest(),'provenance':{'method':'generated-asset-sheet; individual extraction; palette quantization; vector tracing','provider':sheet['provider'],'reviewStatus':'sheet visually inspected; automated crop/quality gates'}}
  mp=dest.with_suffix('.json');save(mp,meta)
  layout.append({'id':item['id'],'box':meta['sourceSheetBox']});jobs.append((item,dest,mp))
 save(ROOT/'artwork/extracted'/sheet['id']/'layout.json',{'sheetSize':[im.width,im.height],'gridX':xx,'gridY':yy,'assets':layout})
 # Contact sheet permits crop interpretation to be checked without opening every asset.
 thumbs=Image.new('RGB',(1000,1250),'#f4f1e9')
 for i,(_,dest,_)in enumerate(jobs):
  p=Image.open(dest).convert('RGBA');p.thumbnail((230,205));x=(i%4)*250+(250-p.width)//2;y=(i//4)*250+(225-p.height)//2
  thumbs.paste(p,(x,y),p)
 from PIL import ImageDraw
 dr=ImageDraw.Draw(thumbs)
 for i,(item,_,_)in enumerate(jobs):dr.text(((i%4)*250+9,(i//4)*250+225),item['name'][:34],fill='#1d3034')
 thumbs.save(ROOT/'artwork/extracted'/sheet['id']/'review.jpg',quality=85)
 return jobs

def run(job,force_format):
 item,image,metadata=job;reg=ROOT/'artwork/item-registry'/(item['id']+'.json')
 if reg.exists():
  old=json.loads(reg.read_text());entry=old['assets'][0]
  if (ROOT/entry['file']).exists() and entry.get('sourceSheetSha256')==json.loads(metadata.read_text())['sourceSheetSha256'] and entry.get('displayScaleQA') and entry.get('fileFormat')!='avif':return {'id':item['id'],'status':'cached'}
 cmd=[sys.executable,str(ROOT/'tools/assets/pipeline.py'),'process','--input',str(image),'--id',item['id'],'--category',item['category'],'--scenes',','.join(item['intendedScenes']),'--metadata',str(metadata),'--format',force_format,'--output-dir',str(ROOT/'assets/universe/svg'),'--source-dir',str(ROOT/'artwork/source-crops'),'--work-dir',str(ROOT/'artwork/processed'),'--registry',str(reg),'--alpha-floor','32','--min-component','2','--colors','7','--precision','1','--max-width','640','--min-ssim','.70']
 result=subprocess.run(cmd,capture_output=True,text=True,cwd=ROOT)
 log=ROOT/'artwork/processed'/item['id']/'pipeline.log';log.parent.mkdir(parents=True,exist_ok=True);log.write_text(result.stdout+result.stderr)
 if result.returncode==0:
  assess(item,image,reg)
 return {'id':item['id'],'status':'passed' if result.returncode==0 else 'failed','log':str(log.relative_to(ROOT))}

def assess(item,source,reg):
 import importlib.util,shutil,gzip
 spec=importlib.util.spec_from_file_location('serenity_pipeline',ROOT/'tools/assets/pipeline.py');mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
 cp=ROOT/'artwork/processed'/item['id']/'comparison.json';comparison=json.loads(cp.read_text())
 reference,_=mod.clean_alpha(Image.open(source).convert('RGBA'),2,32);assessment_edge=min(600,max(reference.size)) if item.get('productionRole')=='large core scene illustration' else 150;reference.thumbnail((assessment_edge,assessment_edge),Image.Resampling.LANCZOS)
 candidates=[]
 for c in comparison['candidates']:
  f=ROOT/c['path']
  rendered=mod.render_svg(f,*Image.open(source).size) if c['format']=='svg' else Image.open(f).convert('RGBA')
  rendered.thumbnail((assessment_edge,assessment_edge),Image.Resampling.LANCZOS)
  qa=mod.image_quality(reference,rendered);c['displayScaleQA']={'maxEdgePx':assessment_edge,'metrics':qa,'thresholdSSIM':.86,'thresholdAlphaIoU':.95}
  c['displayScaleEligible']=min(qa['ivory']['ssim'],qa['midnight']['ssim'])>=.86 and qa['alphaIntersectionOverUnion']>=.95
  if c['displayScaleEligible'] and c['format']!='avif':candidates.append(c)
 raster=[c for c in candidates if c['format']!='svg'];vector=[c for c in candidates if c['format']=='svg']
 if not raster and not vector:raise ValueError('No candidate passes display scale QA for '+item['id'])
 selected=min(candidates,key=lambda c:c['transferBytes'])
 # Vector scalability is worthwhile for a small, explicit transfer premium.
 if vector and (not raster or (vector[0]['transferBytes']<=min(c['transferBytes']for c in raster)*1.35 and vector[0]['bytes']<=max(12000,min(c['bytes']for c in raster)*1.20))):selected=vector[0]
 elif raster:selected=min(raster,key=lambda c:c['transferBytes'])
 dest=ROOT/'assets/universe/svg'/(item['id']+'.'+selected['format']);shutil.copy2(ROOT/selected['path'],dest)
 d=json.loads(reg.read_text());a=d['assets'][0];old=ROOT/a['file']
 a.update({'file':str(dest.relative_to(ROOT)),'fileFormat':selected['format'],'optimizedBytes':selected['bytes'],'compressedTransferBytes':selected['transferBytes'],'svgPathCount':selected['pathCount'],'sha256':hashlib.sha256(dest.read_bytes()).hexdigest(),'displayScaleQA':selected['displayScaleQA'],'vectorCandidate':next((c['path']for c in comparison['candidates']if c['format']=='svg'),None)})
 if old!=dest and old.exists():old.unlink()
 save(reg,d);comparison['selectedFormat']=selected['format'];comparison['selectionRule']='150px representative display SSIM >=0.86 on ivory and midnight, silhouette IoU >=0.95; smallest SVG/WebP transfer (AVIF retained as measured alternate for compatibility), SVG allowed up to35% premium for resolution independence. SVG raw size also <=max(12KB,1.2xWebP) to protect total library budget. Native-size details intentionally simplify in vector artwork.';save(cp,comparison)

def merge():
 rp=ROOT/'artwork/registry.json';d=json.loads(rp.read_text()) if rp.exists() else {'schemaVersion':1,'assets':[]}
 m={a['id']:a for a in d['assets']}
 for p in sorted((ROOT/'artwork/item-registry').glob('*.json')):
  for a in json.loads(p.read_text())['assets']:m[a['id']]=a
 d['assets']=sorted(m.values(),key=lambda a:a['id']);save(rp,d)
 return {'assets':len(d['assets']),'bytes':sum(a.get('optimizedBytes',0)for a in d['assets']),'svgCount':sum(a.get('fileFormat')=='svg'for a in d['assets'])}
def main():
 ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--sheet',action='append');ap.add_argument('--workers',type=int,default=3);ap.add_argument('--format',choices=['auto','svg','webp','avif'],default='auto');ap.add_argument('--extract-only',action='store_true');ap.add_argument('--merge-only',action='store_true');args=ap.parse_args()
 if args.merge_only:print(json.dumps(merge()));return
 d=json.loads((ROOT/'artwork/sheets.json').read_text());jobs=[]
 for s in d['sheets']:
  if args.sheet and s['id'] not in args.sheet:continue
  if not (ROOT/s['sourceImage']).exists():continue
  jobs.extend(extract(s))
 if args.extract_only:print(json.dumps({'extracted':len(jobs)}));return
 statuses=[]
 with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers)as pool:
  fs={pool.submit(run,j,args.format):j for j in jobs}
  for f in concurrent.futures.as_completed(fs):
   v=f.result();statuses.append(v);print(json.dumps(v),flush=True)
 save(ROOT/'artwork/library-build-report.json',{'results':statuses,'summary':merge()})
 if any(s['status']=='failed'for s in statuses):sys.exit(1)
if __name__=='__main__':main()
