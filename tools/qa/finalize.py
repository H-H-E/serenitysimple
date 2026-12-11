#!/usr/bin/env python3
"""Scoped regression pass after an already captured complete cinematic matrix.
Keeps the first report and replaces only affected frames/checks, then completes
functional, WebKit, CSP and laboratory performance tests against frozen dist.
"""
from pathlib import Path
import asyncio,json,os,hashlib,argparse,re,shutil
from playwright.async_api import async_playwright
from review import ROOT,VIEWPORTS,ready,capture,add_check,functional,webkit_review,performance,wait_for_js,anchor_ready,watch_console,save_frame
from serve import start_server

def build_snapshot(directory):
 return {'indexSHA256':hashlib.sha256((directory/'index.html').read_bytes()).hexdigest(),'sceneHashes':{str(p.relative_to(directory)):hashlib.sha256(p.read_bytes()).hexdigest() for p in (directory/'assets/scenes').glob('*.svg')},'publicBytes':sum(p.stat().st_size for p in directory.rglob('*') if p.is_file())}

async def scope_viewport(browser,vp,args,report,old,new,sem):
 async with sem:
  mobile=vp[0]<=700 or (vp[0]<=1000 and vp[1]>vp[0]);variant='mobile' if mobile else 'desktop'
  scenes=[x['id'] for x in json.loads((ROOT/'data/scenes.json').read_text())['scenes']]
  changed={i for i,name in enumerate(scenes) if old['sceneHashes'].get(f'assets/scenes/{name}.{variant}.svg')!=new['sceneHashes'].get(f'assets/scenes/{name}.{variant}.svg')}
  changed|={3,10}
  if vp==(375,667):changed|={11,13}
  if vp==(1440,900):changed|={12}
  rests=changed|{0,6,15};transitions=set()
  for i in changed:
   if i>0:transitions.add(i-1)
   if i<15:transitions.add(i)
  ctx=await browser.new_context(viewport={'width':vp[0],'height':vp[1]},device_scale_factor=1,is_mobile=mobile,has_touch=mobile)
  page=await ctx.new_page();page.on('pageerror',lambda e:report['runtimeErrors'].append({'scope':f'scoped-{vp}','message':str(e)}));watch_console(page,report,f'scoped-{vp}')
  await ready(page,args.url+'?screenshot=1&p=0');hashes={}
  for i in sorted(rests):hashes[i]=await capture(page,args.out,report,vp,(i+.42)/16,f's{i+1:02d}_rest',True)
  for i in sorted(transitions):
   for stop,local in [('start',.76),('middle',.88),('end',.9999)]:await capture(page,args.out,report,vp,(i+local)/16,f't{i+1:02d}_{stop}')
  for i in [15,6,0]:
   digest=await capture(page,args.out,report,vp,(i+.42)/16,f'reverse_s{i+1:02d}')
   add_check(report,f'reversible-render-{vp[0]}x{vp[1]}-scene{i+1}',digest==hashes[i],{'expected':hashes[i],'actual':digest,'comparison':'SHA256 of lossless screenshot RGB bytes; before WebP export.'})
  await page.evaluate('(p)=>window.__SERENITY_QA__.setProgress(p)',(10+.42)/16)
  for selected in ['utilities','rental','mining']:
   await page.locator(f'button[data-application="{selected}"]').click()
   display=await page.evaluate("()=>[...document.querySelectorAll('#scene-a [data-application]')].map(e=>({application:e.dataset.application,display:getComputedStyle(e).display,hidden:e.hasAttribute('hidden')}))")
   visible=[x['application'] for x in display if x['display']!='none']
   add_check(report,f'application-art-selection-{vp[0]}x{vp[1]}-{selected}',bool(visible) and all(x==selected for x in visible),display)
   await save_frame(page,args.out/f'{vp[0]}x{vp[1]}_application_{selected}.webp')
  await ctx.close();report.setdefault('scopedReview',[]).append({'viewport':vp,'sceneVariant':variant,'changedSceneIndices':sorted(changed),'restIndicesRecaptured':sorted(rests),'transitionIndicesRecaptured':sorted(transitions)})
  print(f'Scoped captures {vp[0]}x{vp[1]}',flush=True)

async def normal_reversibility(browser,args,report):
 for vp in [(1440,900),(390,844)]:
  ctx=await browser.new_context(viewport={'width':vp[0],'height':vp[1]},device_scale_factor=1);page=await ctx.new_page();await ready(page,args.url)
  async def stop(p):
   await page.evaluate('(p)=>window.scrollTo(0,p*(document.documentElement.scrollHeight-innerHeight))',p)
   await wait_for_js(page,'i=>window.__SERENITY_QA__.sceneIndex===i&&Number(document.querySelector("#scene-a")?.dataset.index)===i',arg=min(15,int(p*16)))
   await page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
   return await page.evaluate("()=>({p:window.__SERENITY_QA__.p,range:document.documentElement.scrollHeight-innerHeight,transforms:[...document.querySelectorAll('#scene-a [data-depth]')].map(e=>e.getAttribute('transform'))})")
  baseline={}
  for i in [0,6,10]:baseline[i]=await stop((i+.42)/16)
  for i in [10,6,0]:
   current=await stop((i+.42)/16);before=baseline[i]
   b=[float(n) for t in before['transforms'] for n in re.findall(r'-?\d+(?:\.\d+)?',t or '')];c=[float(n) for t in current['transforms'] for n in re.findall(r'-?\d+(?:\.\d+)?',t or '')]
   delta=max((abs(x-y) for x,y in zip(b,c)),default=0);tolerance=1/max(1,current['range'])+1e-7
   passed=len(b)==len(c) and abs(before['p']-current['p'])<=tolerance and delta<=.05
   add_check(report,f'normal-scroll-reversibility-{vp[0]}x{vp[1]}-{i+1}',passed,{'progressBefore':before['p'],'progressAfter':current['p'],'scrollPixelTolerance':tolerance,'largestTransformDifference':delta,'transformTolerance':.05,'captureMode':False})
  await ctx.close()

async def main(args):
 args.out.mkdir(parents=True,exist_ok=True);first=args.out/'report.json';history=args.out/'history';history.mkdir(exist_ok=True)
 if not (history/'initial-matrix-report.json').exists():shutil.copy2(first,history/'initial-matrix-report.json')
 report=json.loads(first.read_text());initial=json.loads((history/'initial-matrix-report.json').read_text());old=json.loads((args.out/'build-snapshot-initial.json').read_text());new=build_snapshot(args.directory)
 report['reviewHistory']=[{'stage':'Initial complete366-frame matrix plus18 reversals','summary':initial['summary'],'issuesIdentified':['Default utility tab showed unselected mining/rental SVG groups because SVG does not apply HTML hidden semantics.','Three localized reading-pocket contrast flags.','Five strict reverse hashes differed because of fractional scroll positions and a header fade captured before settling.','The test harness used a page-side eval polling helper incompatible with the strict CSP after hash navigation.'],'resolution':'CSS selector, scene framing and deterministic settled capture controls corrected; affected captures and checks repeated. The CSP itself remains strict. Full first-pass report retained in history/.'}]
 report['checks']=[];report['runtimeErrors']=[];report['issues']=[];report['cspErrors']=[];report['limitations']=[];report['finalBuild']=new
 start_server(args.directory,int(args.url.split(':')[-1].strip('/')))
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True,executable_path=os.environ.get('SERENITY_CHROMIUM',p.chromium.executable_path),args=['--no-sandbox'])
  try:
   sem=asyncio.Semaphore(2)
   await asyncio.gather(*(scope_viewport(browser,vp,args,report,old,new,sem) for vp in VIEWPORTS))
   await functional(browser,args,report)
   await normal_reversibility(browser,args,report)
   await webkit_review(p,args,report)
   await performance(browser,args,report)
   add_check(report,'no-content-security-policy-violations',not report['cspErrors'],report['cspErrors'])
  except Exception as error:report['runtimeErrors'].append({'test':'scoped-runner','message':str(error)});raise
  finally:
   await browser.close();records={r['tag']:r for r in report['captures']};report['captures']=list(records.values())
   report['summary']={'captureCount':len(report['captures']),'principalFrameCount':sum('_reverse_' not in r['tag'] for r in report['captures']),'functionalPassed':sum(x['passed'] for x in report['checks']),'functionalTotal':len(report['checks']),'contrastPassed':sum(x['passed'] for r in report['captures'] for x in r.get('contrastAudits',[])),'contrastTotal':sum(len(r.get('contrastAudits',[])) for r in report['captures']),'issueCount':len(report['issues']),'runtimeErrorCount':len(report['runtimeErrors']),'cspErrorCount':len(report['cspErrors']),'webkitCaptureCount':len(report.get('webkitCaptures',[]))}
   encoded=json.dumps(report,ensure_ascii=False,indent=2)+'\n';first.write_text(encoded);(ROOT/'docs/qa-report.json').write_text(encoded);(args.out/'build-snapshot-final.json').write_text(json.dumps(new,indent=2)+'\n');print(json.dumps(report['summary']),flush=True)
if __name__=='__main__':
 ap=argparse.ArgumentParser();ap.add_argument('--url',default='http://127.0.0.1:8124/');ap.add_argument('--directory',type=Path,default=ROOT/'dist');ap.add_argument('--out',type=Path,default=ROOT/'docs/qa-final');a=ap.parse_args();a.directory=a.directory.resolve();a.out=a.out.resolve();asyncio.run(main(a))
