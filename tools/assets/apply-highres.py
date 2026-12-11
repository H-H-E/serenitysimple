#!/usr/bin/env python3
from pathlib import Path
import concurrent.futures,importlib.util,json,shutil,argparse
ROOT=Path(__file__).resolve().parents[2]
s=importlib.util.spec_from_file_location('lib',ROOT/'tools/assets/build-library.py');lib=importlib.util.module_from_spec(s);s.loader.exec_module(lib)
all_overrides=json.loads((ROOT/'artwork/overrides.json').read_text())['sheets'];jobs=[]
parser=argparse.ArgumentParser(description='Apply reviewed high-resolution same-ID replacements.');parser.add_argument('--sheet',action='append',help='Limit processing to named refinement sheet(s).');args=parser.parse_args()
overrides=[sheet for sheet in all_overrides if not args.sheet or sheet['id'] in args.sheet]
for sheet in overrides:
 for a in sheet['assets']:
  old=ROOT/'artwork/processed'/a['id'];backup=ROOT/'artwork/replaced-candidates'/a['id']
  if old.exists()and not backup.exists():
   backup.mkdir(parents=True,exist_ok=True)
   for f in old.iterdir():
    if f.suffix in ['.svg','.webp','.avif','.json']:shutil.copy2(f,backup/f.name)
 jobs.extend(lib.extract(sheet))
results=[]
with concurrent.futures.ThreadPoolExecutor(max_workers=3)as ex:
 for r in ex.map(lambda j:lib.run(j,'auto'),jobs):print(json.dumps(r),flush=True);results.append(r)
lib.merge()
report_path=ROOT/'artwork/highres-processing-report.json';previous=json.loads(report_path.read_text()).get('results',[])if report_path.exists()else[]
updated={r['id']for r in results};combined=[r for r in previous if r.get('id')not in updated]+results
lib.save(report_path,{'replacements':sum(len(sheet['assets'])for sheet in all_overrides),'uniqueAssetCountIncrease':0,'results':combined})
