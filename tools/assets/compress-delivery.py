#!/usr/bin/env python3
"""Re-encode selected raster illustrations from originals, with native-size QA."""
from pathlib import Path
import concurrent.futures,hashlib,importlib.util,json,shutil,argparse
from PIL import Image
ROOT=Path(__file__).resolve().parents[2]
spec=importlib.util.spec_from_file_location('pipeline',ROOT/'tools/assets/pipeline.py');mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
scenes=json.loads((ROOT/'data/scenes.json').read_text())['scenes'];core_ids={a['id'] for scene in scenes for a in scene.get('assets',[])}
rp=ROOT/'artwork/registry.json';r=json.loads(rp.read_text());original_total=sum(a['optimizedBytes']for a in r['assets'])
parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--only',action='append',help='Only re-encode this existing asset ID (repeatable).');args=parser.parse_args()
def encode(a):
 if args.only and a['id']not in args.only:return a
 if a['fileFormat']!='webp':return a
 cleanup=a['processing']['cleanup'];im,_=mod.clean_alpha(Image.open(ROOT/a['sourceImage']).convert('RGBA'),cleanup['minComponentPixels'],cleanup['alphaFloor'])
 if cleanup.get('sourceCropBox'):im=im.crop(tuple(cleanup['sourceCropBox']))
 target=(int(a['viewBox'][2]),int(a['viewBox'][3]))
 if im.size!=target:im=im.resize(target,Image.Resampling.LANCZOS)
 if a['id'] not in core_ids:im.thumbnail((200,200),Image.Resampling.LANCZOS)
 a['rasterPixelDimensions']=list(im.size);a['productionResolutionPolicy']='Full native illustration up to 640 px for core scene objects' if a['id'] in core_ids else 'Maximum 200 px for secondary objects displayed at roughly 150 px or less; original and SVG retained'
 a['productionRole']='core-scene' if a['id'] in core_ids else 'secondary-detail'
 dest=ROOT/a['file'];compare=ROOT/a['processing']['comparison'];doc=json.loads(compare.read_text());trials=[]
 for quality in ([80,88] if a['id'] in core_ids else [72,80,88]):
  candidate=compare.parent/('delivery-q'+str(quality)+'.webp');im.save(candidate,format='WEBP',quality=quality,method=6,exact=True)
  decoded=Image.open(candidate).convert('RGBA');metrics=mod.image_quality(im,decoded)
  trials.append({'quality':quality,'bytes':candidate.stat().st_size,'metrics':metrics,'path':str(candidate.relative_to(ROOT))})
  if min(metrics['ivory']['ssim'],metrics['midnight']['ssim'])>=.94 and metrics['alphaIntersectionOverUnion']>=.95:
   shutil.copy2(candidate,dest);a.update({'optimizedBytes':dest.stat().st_size,'compressedTransferBytes':dest.stat().st_size,'sha256':hashlib.sha256(dest.read_bytes()).hexdigest(),'rasterDeliveryQuality':quality,'nativeRasterQA':metrics});break
 else:raise ValueError('No raster encoding passes native qualitygate: '+a['id'])
 doc['rasterDeliveryTrials']=trials;doc['selectedRasterDelivery']=trials[-1];doc['rasterDeliveryThresholds']={'nativeSSIM':.94,'alphaIoU':.95};mod.atomic_json(compare,doc)
 item=ROOT/'artwork/item-registry'/(a['id']+'.json')
 if item.exists():mod.atomic_json(item,{'schemaVersion':1,'assets':[a]})
 return a
with concurrent.futures.ThreadPoolExecutor(max_workers=3)as pool:r['assets']=list(pool.map(encode,r['assets']))
mod.atomic_json(rp,r)
from collections import Counter
report={'assets':len(r['assets']),'formats':dict(Counter(a['fileFormat']for a in r['assets'])),'beforeRawBytes':original_total,'afterRawBytes':sum(a['optimizedBytes']for a in r['assets']),'compressedTransferBytes':sum(a['compressedTransferBytes']for a in r['assets']),'rasterEncodingCounts':dict(Counter(a.get('rasterDeliveryQuality')for a in r['assets']if a['fileFormat']=='webp')),'qualityGate':'At selected export resolution SSIM >=.94 on both backgrounds and alphaIoU >=.95; originalsource used, never lossy-to-lossy reencoding.'}
mod.atomic_json(ROOT/'artwork/raster-delivery-report.json',report);print(json.dumps(report,indent=2))
