#!/usr/bin/env python3
"""Deterministic browser QA for Serenity's 16-scene vector site.

Extends the Nano Banana parallax QA protocol: six viewports, every rest,
transition boundaries, reverse scrolling, pixel contrast, reading fallback,
keyboard and local-only contact drafting. Does not submit any message.
Pixel statistics follow Google's Apache-2.0 nano-banana-parallax recipe.
Requires Python playwright, Pillow and numpy. Install browser engines with
`python -m playwright install chromium webkit`.
"""
from pathlib import Path
from io import BytesIO
import argparse, asyncio, hashlib, json, math, os, re, time
import urllib.request, urllib.parse
import numpy as np
from PIL import Image
from playwright.async_api import async_playwright

ROOT=Path(__file__).resolve().parents[2]
VIEWPORTS=[(1920,1080),(1440,900),(1366,768),(768,1024),(390,844),(375,667)]
DIAGNOSTICS=r'''() => {
 const vw=innerWidth,vh=innerHeight;
 const opacity=el=>{let o=1;for(let n=el;n&&n.nodeType===1;n=n.parentElement){const s=getComputedStyle(n);if(s.display==='none'||s.visibility==='hidden'||s.visibility==='collapse'||n.hidden||n.getAttribute('aria-hidden')==='true')return 0;o*=Number(s.opacity)}return o};
 const boxes=[];const overflow=[];const broken=[];
 const sels='h1,h2,h3,h4,p,a,button,label,dt,dd,figcaption,.cover-title,[data-qa-text],.metric strong,.metric span,.team-grid strong,.team-grid figcaption span,.chart-row span,.chart-row b,.key,.mechanism-labels span,.mechanism-labels b,.milestones time,.milestones strong,.milestones span,.research-progress span,.research-progress strong,th,td,caption';
 for(const el of document.querySelectorAll(sels)){
  if(el.closest('dialog:not([open])')||opacity(el)<.95)continue;
  const text=(el.innerText||el.textContent||'').trim();if(!text)continue;
  if(el.querySelector('h1,h2,h3,p,a,button')&&!Array.from(el.childNodes).some(n=>n.nodeType===3&&n.textContent.trim()))continue;
  const r=el.getBoundingClientRect(),s=getComputedStyle(el);if(r.width<4||r.height<4||r.right<=0||r.left>=vw||r.bottom<=0||r.top>=vh)continue;
  boxes.push({label:el.getAttribute('data-qa-label')||el.tagName.toLowerCase()+': '+text.replace(/\s+/g,' ').slice(0,70),color:s.color,fontSize:parseFloat(s.fontSize),fontWeight:parseInt(s.fontWeight)||400,x0:Math.max(0,Math.round(r.left)),y0:Math.max(0,Math.round(r.top)),x1:Math.min(vw,Math.round(r.right)),y1:Math.min(vh,Math.round(r.bottom))});
  if(el.closest('.chapter')&&(r.left< -2||r.right>vw+2||r.top< -2||r.bottom>vh+2))overflow.push({tag:el.tagName,text:text.slice(0,90),left:r.left,right:r.right,top:r.top,bottom:r.bottom});
 }
 for(const img of document.images){const r=img.getBoundingClientRect();if(opacity(img)>.05&&r.right>0&&r.left<vw&&r.bottom>0&&r.top<vh&&(!img.complete||img.naturalWidth===0))broken.push(img.getAttribute('src'))}
 return {boxes,overflow,brokenImages:broken,horizontalOverflow:document.documentElement.scrollWidth>vw+1,scrollWidth:document.documentElement.scrollWidth,viewport:[vw,vh],activeScene:window.__SERENITY_QA__?.sceneIndex,loadedSVGs:document.querySelectorAll('#scene-stage svg,.scene-stage svg,.scene-slot svg').length,domElements:document.querySelectorAll('*').length};
}'''
PERF_INIT=r'''(()=>{
 window.__LAB_PERF__={lcp:0,cls:0,events:[]};
 try{new PerformanceObserver(l=>{for(const e of l.getEntries())window.__LAB_PERF__.lcp=e.startTime}).observe({type:'largest-contentful-paint',buffered:true})}catch{}
 try{new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.__LAB_PERF__.cls+=e.value}).observe({type:'layout-shift',buffered:true})}catch{}
 try{new PerformanceObserver(l=>{for(const e of l.getEntries())if(e.interactionId)window.__LAB_PERF__.events.push({name:e.name,duration:e.duration,interactionId:e.interactionId})}).observe({type:'event',buffered:true,durationThreshold:16})}catch{}
})();'''

def lum(rgb):
 a=np.asarray(rgb,dtype=float)/255
 a=np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4)
 return a@np.array([.2126,.7152,.0722])
def patch_stats(rgb,fg):
 a=rgb.reshape(-1,3).astype(float)
 if len(a)==0:return np.array([1.]),0.
 mask=np.sum((a-fg)**2,axis=1)>38**2
 if np.sum(mask)>=max(20,.45*len(a)):a=a[mask]
 bg=lum(a);fl=lum(fg)
 ratios=(np.maximum(fl,bg)+.05)/(np.minimum(fl,bg)+.05)
 return ratios,float(np.std(bg))
def pixel_audit(path,boxes):
 rgb=np.asarray((path if isinstance(path,Image.Image) else Image.open(path)).convert('RGB'));out=[]
 for b in boxes:
  components=[float(x) for x in re.findall(r'[\d.]+',b['color'])]
  if len(components)<3:continue
  fg=np.array(components[:3]);x0,y0,x1,y1=[b[k] for k in ['x0','y0','x1','y1']]
  region=rgb[y0:y1,x0:x1];
  if region.size==0:continue
  if len(components)>3 and components[3]<1:fg=components[3]*fg+(1-components[3])*np.median(region.reshape(-1,3),axis=0)
  ratios,std=patch_stats(region,fg);med=float(np.median(ratios));p15=float(np.percentile(ratios,15));req=3. if b['fontSize']>=24 or (b['fontSize']>=18.66 and b['fontWeight']>=700) else 4.5
  last,_=patch_stats(region[int(region.shape[0]*.7):],fg);last20=float(np.percentile(last,20));cellmed=med
  if x1-x0>=30 and y1-y0>=16:
   for row in np.array_split(region,2,axis=0):
    for cell in np.array_split(row,3 if x1-x0>=90 else 2,axis=1):cellmed=min(cellmed,float(np.median(patch_stats(cell,fg)[0])))
  reasons=[]
  if med<req:reasons.append('median contrast below threshold')
  if p15<req*.85:reasons.append('worst-15% contrast below threshold')
  if cellmed<req*.85:reasons.append('subcell contrast below threshold')
  if last20<req*.85:reasons.append('last-line contrast below threshold')
  if std>.2:reasons.append('busy background across text')
  out.append(dict(label=b['label'],passed=not reasons,required=req,median=round(med,3),p15=round(p15,3),worstCell=round(cellmed,3),lastLineP20=round(last20,3),backgroundStd=round(std,3),reasons=reasons))
 return out

def add_check(report,name,passed,details=None):
 report['checks'].append({'name':name,'passed':bool(passed),'details':details})

def watch_console(page,report,label):
 def message(m):
  if m.type=='error' and ('Content Security Policy' in m.text or 'Refused to' in m.text or 'violates' in m.text):report.setdefault('cspErrors',[]).append({'scope':label,'message':m.text})
 page.on('console',message)

async def wait_for_js(page,expression,arg=None,timeout=30000):
 # wait_for_function invokes page-side eval in some same-document navigations.
 # CDP evaluate polling works without asking the application to allow unsafe-eval.
 started=time.monotonic()
 script=expression if '=>' in expression else '() => Boolean('+expression+')'
 while True:
  if await page.evaluate(script,arg):return
  if (time.monotonic()-started)*1000>timeout:raise TimeoutError('Condition did not become ready: '+expression[:180])
  await asyncio.sleep(.04)

async def ready(page,url):
 await page.goto(url,wait_until='networkidle',timeout=40000)
 await wait_for_js(page,"window.__SERENITY_QA__?.ready",timeout=30000)
 await page.evaluate('document.fonts.ready')

async def anchor_ready(page,anchor):
 await wait_for_js(page,'''id=>{const chapters=[...document.querySelectorAll('.chapter')],index=chapters.findIndex(e=>e.id===id);return window.__SERENITY_QA__?.ready&&window.__SERENITY_QA__.sceneIndex===index&&document.querySelector('.chapter.is-active')?.id===id&&Number(document.querySelector('#scene-a')?.dataset.index)===index}''',arg=anchor,timeout=15000)
 await page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')

async def save_frame(page,file,full_page=False):
 raw=await page.screenshot(type='png',full_page=full_page,animations='disabled')
 im=Image.open(BytesIO(raw)).convert('RGB')
 if im.height<=16000:im.save(file,'WEBP',quality=85,method=6)
 else:
  parts=[]
  for i,y in enumerate(range(0,im.height,12000)):
   target=file if i==0 else file.with_stem(file.stem+f'_part{i+1:02d}')
   im.crop((0,y,im.width,min(y+12000,im.height))).save(target,'WEBP',quality=85,method=6)
   parts.append({'file':target.name,'top':y,'bottom':min(y+12000,im.height)})
  file.with_suffix('.parts.json').write_text(json.dumps({'width':im.width,'height':im.height,'parts':parts},indent=2))
 return hashlib.sha256(im.tobytes()).hexdigest(),im

async def capture(page,out,report,vp,p,label,contrast=False):
 await page.evaluate('(p)=>window.__SERENITY_QA__.setProgress(p)',p)
 await page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
 tag=f'{vp[0]}x{vp[1]}_{label}'
 file=out/(tag+'.webp');digest,screen=await save_frame(page,file)
 diag=await page.evaluate(DIAGNOSTICS)
 audit=[]
 if contrast:
  # A second, unretained frame removes glyph paint only. Keeping layout, borders,
  # backgrounds and artwork produces exact underlying pixels and avoids mistaking
  # antialiased glyph edges for a busy illustration behind the reading pocket.
  mask=await page.add_style_tag(content='body *{-webkit-text-fill-color:transparent!important;text-shadow:none!important}')
  backdrop=Image.open(BytesIO(await page.screenshot(type='png',animations='disabled')))
  audit=pixel_audit(backdrop,diag['boxes'])
  await mask.evaluate('(el)=>el.remove()')
 record={'tag':tag,'p':round(p,7),'path':str(file.relative_to(ROOT)) if file.is_relative_to(ROOT) else str(file),**{k:v for k,v in diag.items() if k!='boxes'},'contrastAudits':audit}
 report['captures'].append(record)
 if diag['brokenImages'] or diag['horizontalOverflow'] or diag['overflow']:report['issues'].append({'tag':tag,'brokenImages':diag['brokenImages'],'horizontalOverflow':diag['horizontalOverflow'],'textOverflow':diag['overflow']})
 (out/(tag+'.json')).write_text(json.dumps({'p':p,**diag,'contrastAudits':audit},indent=2))
 return digest

async def capture_viewport(browser,vp,args,report,sem):
 async with sem:
  context=await browser.new_context(viewport={'width':vp[0],'height':vp[1]},device_scale_factor=1,is_mobile=vp[0]<500,has_touch=vp[0]<500)
  page=await context.new_page();page.on('pageerror',lambda error:report['runtimeErrors'].append({'viewport':vp,'message':str(error)}))
  watch_console(page,report,str(vp))
  try:
   await ready(page,args.url+'?screenshot=1&p=0')
   hashes={}
   indices=[0,6,13,15] if args.smoke else range(16)
   for i in indices:
    p=(i+.42)/16
    hashes[i]=await capture(page,args.out,report,vp,p,f's{i+1:02d}_rest',True)
   if not args.smoke:
    for i in range(15):
     for name,local in [('start',.76),('middle',.88),('end',.9999)]:
      await capture(page,args.out,report,vp,(i+local)/16,f't{i+1:02d}_{name}')
   # Return to identical stops after moving in reverse. Real render comparison,
   # independent of the implementation's transform formula.
   for i in [15,6,0]:
    if i not in hashes:continue
    h=await capture(page,args.out,report,vp,(i+.42)/16,f'reverse_s{i+1:02d}')
    add_check(report,f'reversible-render-{vp[0]}x{vp[1]}-scene{i+1}',h==hashes[i],{'expected':hashes[i],'actual':h})
   print(f'Captured {vp[0]}x{vp[1]}',flush=True)
  finally:await context.close()

async def functional(browser,args,report):
 context=await browser.new_context(viewport={'width':390,'height':844})
 page=await context.new_page();await ready(page,args.url+'?screenshot=1')
 watch_console(page,report,'functional')
 chapters=await page.locator('.chapter[data-scene]').count();add_check(report,'sixteen-semantic-scenes',chapters==16,chapters)
 labels=await page.evaluate("()=>Array.from(document.querySelectorAll('input:not([type=hidden]),textarea,select')).filter(x=>!x.labels?.length&&!x.getAttribute('aria-label')&&!x.getAttribute('aria-labelledby')).map(x=>x.id||x.name)")
 add_check(report,'form-controls-labeled',not labels,labels)
 badImages=await page.locator('img:not([alt])').count();add_check(report,'all-images-have-alt',badImages==0,badImages)
 duplicate_ids=await page.evaluate("()=>{const ids=[...document.querySelectorAll('[id]')].map(e=>e.id);return [...new Set(ids.filter((id,i)=>ids.indexOf(id)!==i))]}")
 add_check(report,'unique-document-ids',not duplicate_ids,duplicate_ids)
 unnamed=await page.evaluate("()=>[...document.querySelectorAll('dialog')].filter(e=>!e.getAttribute('aria-label')&&!e.getAttribute('aria-labelledby')).map(e=>e.id)")
 add_check(report,'dialogs-have-accessible-names',not unnamed,unnamed)
 # Keyboard-only starts at the visible skip link; hidden scene controls must not trap focus.
 await page.keyboard.press('Tab');first=await page.evaluate("()=>({tag:document.activeElement.tagName,text:document.activeElement.textContent,href:document.activeElement.getAttribute('href')})")
 add_check(report,'keyboard-first-focus-skip-link',bool(first.get('href')) and 'skip' in first.get('text','').lower(),first)
 focus=[]
 for _ in range(18):
  await page.keyboard.press('Tab');focus.append(await page.evaluate("()=>{const e=document.activeElement,r=e.getBoundingClientRect();return {tag:e.tagName,text:(e.textContent||'').slice(0,45),hidden:!!e.closest('[inert],[hidden],[aria-hidden=true]'),inViewport:r.top>=0&&r.bottom<=innerHeight}}"))
 add_check(report,'keyboard-never-focuses-hidden-content',not any(x['hidden'] for x in focus),focus)
 # Direct anchors need to land on readable content without scrolling the full story.
 anchors={}
 for anchor in ['technology','impact','team','news','contact']:
  await page.goto(args.url+'#'+anchor,wait_until='networkidle');await wait_for_js(page,'window.__SERENITY_QA__?.ready')
  await anchor_ready(page,anchor)
  anchors[anchor]=await page.evaluate('(id)=>{const e=document.getElementById(id);if(!e)return false;const c=e.querySelector(".chapter-content")||e,r=c.getBoundingClientRect();return {exists:true,top:r.top,bottom:r.bottom,visible:getComputedStyle(c).visibility==="visible"&&r.top>=0&&r.top<innerHeight,scene:window.__SERENITY_QA__.sceneIndex}}',anchor)
 add_check(report,'deep-links-open-readable-content',all(x and x['visible'] for x in anchors.values()),anchors)
 # Scientific instrument controls must keep the stated values and status visible.
 await page.goto(args.url+'#technology',wait_until='networkidle');await wait_for_js(page,'window.__SERENITY_QA__?.ready')
 await anchor_ready(page,'technology')
 variants={}
 for metric in ['efficiency','startup','volume','fuel','emissions']:
  await page.locator(f'[data-metric="{metric}"]').click()
  variants[metric]=await page.locator('#comparison-chart').inner_text()
 add_check(report,'comparison-controls-preserve-source-values',all(token in variants[key] for key,token in [('efficiency','60'),('startup','15'),('volume','1 m³'),('fuel','biogas'),('emissions','Low')]),variants)
 await page.locator('#open-comparison').click();add_check(report,'accessible-comparison-dialog',await page.locator('#comparison-dialog').evaluate('(el)=>el.open') and await page.locator('#comparison-dialog table tbody tr').count()==5)
 await page.keyboard.press('Escape');add_check(report,'comparison-dialog-keyboard-close',not await page.locator('#comparison-dialog').evaluate('(el)=>el.open'))
 await page.goto(args.url+'#contact',wait_until='networkidle');await anchor_ready(page,'contact')
 await page.locator('#open-inquiry').click()
 add_check(report,'primary-contact-opens-inquiry-dialog',await page.locator('#inquiry-dialog').evaluate('(el)=>el.open') and await page.locator('#inquiry-dialog form input[name="name"]').is_visible())
 await page.keyboard.press('Escape');add_check(report,'inquiry-dialog-keyboard-close',not await page.locator('#inquiry-dialog').evaluate('(el)=>el.open'))
 # Contact build only. No mail app navigation or sending.
 await page.goto(args.url+'?view=reading#contact',wait_until='networkidle')
 form=page.locator('form').first
 if await form.count():
  fields={'name':'QA Review','email':'review@example.com','company':'Review only','message':'Test draft. Do not send.'}
  for name,val in fields.items():
   field=form.locator(f'[name="{name}"]');
   if await field.count():await field.fill(val)
  industry=form.locator('select[name="industry"]')
  if await industry.count():await industry.select_option(label='Other')
  await form.evaluate('(form)=>form.requestSubmit()')
  link=page.locator('#email-link')
  href=await link.get_attribute('href') if await link.count() else None
  add_check(report,'contact-prepares-mailto-without-sending',bool(href and href.startswith('mailto:contact@serenitypower.ca?') and 'review%40example.com' in href),href)
 else:add_check(report,'contact-form-present',False)
 # Reduced-motion and explicit reading modes expose the complete text and table.
 for mode,query in [('reading','?view=reading'),('reduced-motion','?reducedMotion=1')]:
  await page.emulate_media(reduced_motion='reduce' if mode=='reduced-motion' else 'no-preference')
  await page.goto(args.url+query,wait_until='networkidle')
  modeDiag=await page.evaluate("()=>({chapters:document.querySelectorAll('.chapter[data-scene]').length,table:!!document.querySelector('table'),text:document.body.innerText,scrollWidth:document.documentElement.scrollWidth,width:innerWidth})")
  add_check(report,mode+'-complete-content',modeDiag['chapters']==16 and modeDiag['table'] and all(x in modeDiag['text'] for x in ['Aleisha','1,000','77','contact@serenitypower.ca']),{k:v for k,v in modeDiag.items() if k!='text'})
  await save_frame(page,args.out/(mode+'.webp'),full_page=True)
 await context.close()
 nojs=await browser.new_context(java_script_enabled=False,viewport={'width':375,'height':667});page=await nojs.new_page();await page.goto(args.url,wait_until='networkidle')
 text=await page.locator('body').inner_text();add_check(report,'javascript-disabled-complete-reading',all(x in text for x in ['Aleisha','1,000','77','contact@serenitypower.ca']) and await page.locator('table').count()>0)
 add_check(report,'javascript-disabled-form-no-url-leak',await page.locator('form:visible').count()==0)
 await save_frame(page,args.out/'no-javascript.webp',full_page=True);await nojs.close()

async def source_audit(browser,args):
 records=[]
 for vp in [(390,844),(375,667)]:
  ctx=await browser.new_context(viewport={'width':vp[0],'height':vp[1]},device_scale_factor=1,is_mobile=True,has_touch=True,ignore_https_errors=True)
  page=await ctx.new_page();errs=[];page.on('pageerror',lambda e:errs.append(str(e)))
  await page.goto('https://www.serenitypower.ca',wait_until='networkidle',timeout=50000);await page.evaluate('document.fonts.ready')
  for section in ['hero','technology','impact','team','news','contact']:
   if section=='hero':await page.evaluate('scrollTo(0,0)')
   else:await page.locator('#'+section).scroll_into_view_if_needed()
   if section=='impact':await wait_for_js(page,"document.querySelector('#impact').innerText.includes('1,700')",timeout=10000)
   if section=='technology':await wait_for_js(page,"() => Array.from(document.querySelectorAll('#technology h3')).some(e=>e.textContent.includes('15'))",timeout=10000)
   await page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
   file=args.out/f'live_{vp[0]}x{vp[1]}_{section}.webp';await save_frame(page,file)
   records.append({'viewport':vp,'section':section,'screenshot':str(file.relative_to(ROOT)),'horizontalOverflow':await page.evaluate('document.documentElement.scrollWidth>innerWidth+1'),'runtimeErrors':errs.copy(),'text':await (page.locator('section').first if section=='hero' else page.locator('#'+section)).inner_text()})
  await ctx.close()
 (ROOT/'data/live-mobile-audit.json').write_text(json.dumps(records,ensure_ascii=False,indent=2)+'\n')
 print('Live mobile source audit captured',len(records),'frames',flush=True)

async def webkit_review(playwright,args,report):
 try:
  browser=await playwright.webkit.launch(headless=True)
  ctx=await browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=1,user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1')
  page=await ctx.new_page();errs=[];page.on('pageerror',lambda e:errs.append(str(e)))
  watch_console(page,report,'webkit-mobile')
  await ready(page,args.url+'?screenshot=1')
  for i in range(16):
   await page.evaluate('(p)=>window.__SERENITY_QA__.setProgress(p)',(i+.42)/16)
   diag=await page.evaluate(DIAGNOSTICS);file=args.out/f'webkit_390x844_s{i+1:02d}.webp';await save_frame(page,file)
   report.setdefault('webkitCaptures',[]).append({'scene':i,'p':(i+.42)/16,'path':str(file.relative_to(ROOT)),**{k:v for k,v in diag.items() if k!='boxes'}})
   if diag['horizontalOverflow'] or diag['overflow'] or diag['brokenImages']:report['issues'].append({'tag':f'webkit_scene{i+1}',**diag})
  add_check(report,'webkit-mobile-emulation',not errs,{'runtimeErrors':errs,'note':'WebKit desktop engine with mobile emulation; not a physical iPhone Safari measurement.'})
  add_check(report,'webkit-sixteen-active-scenes',all(r['activeScene']==r['scene'] and r['loadedSVGs']>=1 for r in report.get('webkitCaptures',[])) and len(report.get('webkitCaptures',[]))==16)
  await browser.close()
 except Exception as error:report['limitations'].append({'test':'webkit-mobile-emulation','reason':str(error)[:1800]})

async def performance(browser,args,report):
 ctx=await browser.new_context(viewport={'width':390,'height':844},device_scale_factor=1,is_mobile=True,has_touch=True)
 page=await ctx.new_page();await page.add_init_script(PERF_INIT)
 watch_console(page,report,'slow-mobile')
 cdp=await ctx.new_cdp_session(page);await cdp.send('Network.enable');await cdp.send('Network.setCacheDisabled',{'cacheDisabled':True});await cdp.send('Network.emulateNetworkConditions',{'offline':False,'latency':150,'downloadThroughput':200000,'uploadThroughput':93750});await cdp.send('Emulation.setCPUThrottlingRate',{'rate':4})
 transferred=[];cdp.on('Network.loadingFinished',lambda e:transferred.append(e.get('encodedDataLength',0)))
 started=time.monotonic();await ready(page,args.url+'?screenshot=1');elapsed=time.monotonic()-started
 stats=await page.evaluate("()=>({...window.__LAB_PERF__,resources:performance.getEntriesByType('resource').map(r=>({name:r.name,encodedBodySize:r.encodedBodySize,decodedBodySize:r.decodedBodySize,transferSize:r.transferSize})),navigation:performance.getEntriesByType('navigation')[0]?.toJSON()})")
 report['performance']={'profile':'Chromium,390x844,DPR1,4xCPU,150ms latency,1.6Mbps down,cold cache','initialTransferBytes':sum(transferred),'readySeconds':round(elapsed,3),'lcpMs':stats['lcp'],'cls':stats['cls'],'stats':stats,'notes':['Lab observation, not field Core Web Vitals.','Local server sends real gzip-encoded HTML/CSS/JS/SVG transfers when --serve is used. Vercel edge negotiation may differ. Transfer includes response headers.','INP needs representative interactions and field measurement; an unmeasured INP target is not claimed.']}
 await save_frame(page,args.out/'slow-mobile-first-frame.webp')
 # Interaction timing stays a labeled lab observation, never a field INP claim.
 await page.locator('.hero .actions a[href="#technology"]').click()
 await anchor_ready(page,'technology')
 for metric in ['startup','volume','fuel','emissions','efficiency']:
  await page.locator(f'[data-metric="{metric}"]').click()
 await page.locator('#open-comparison').click();await page.keyboard.press('Escape')
 await page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
 events=await page.evaluate('window.__LAB_PERF__.events')
 groups={}
 for event in events:groups[event['interactionId']]=max(groups.get(event['interactionId'],0),event['duration'])
 report['performance']['labInteractions']={'profile':'Same throttled mobile context; technology navigation, five comparison selections, table dialog open/close.','interactionCount':len(groups),'maximumDurationMs':max(groups.values(),default=0),'events':events,'classification':'Lab Event Timing sample; not field INP.'}
 await ctx.close()
 desktop=await browser.new_context(viewport={'width':1440,'height':900},device_scale_factor=1)
 page=await desktop.new_page();cdp=await desktop.new_cdp_session(page);await cdp.send('Network.enable');await cdp.send('Network.setCacheDisabled',{'cacheDisabled':True})
 transferred=[];cdp.on('Network.loadingFinished',lambda e:transferred.append(e.get('encodedDataLength',0)))
 await ready(page,args.url+'?screenshot=1');report['performance']['desktopInitialTransferBytes']=sum(transferred)
 await desktop.close()

async def main(args):
 args.out.mkdir(parents=True,exist_ok=True)
 report={'auditedAt':'2026-12-11','url':args.url,'captures':[],'checks':[],'issues':[],'runtimeErrors':[],'limitations':[],'pixelMethod':'Extends Nano Banana protocol: glyph paint removed in a second unretained frame to measure actual underlying artwork; original computed foreground color compared with median, p15, spatial subcells, last-line p20 and luminance variance. Committed WebP85 screenshots are presentation copies; checks use lossless screenshot pixels.'}
 async with async_playwright() as p:
  launch_args={'headless':True,'executable_path':os.environ.get('SERENITY_CHROMIUM',p.chromium.executable_path),'args':['--no-sandbox']}
  if args.source:
   configured_proxy=urllib.request.getproxies().get('https') or urllib.request.getproxies().get('http')
   if configured_proxy:
    proxy_url=urllib.parse.urlsplit(configured_proxy);launch_args['proxy']={'server':f'{proxy_url.scheme}://{proxy_url.hostname}:{proxy_url.port}'}
    if proxy_url.username:launch_args['proxy'].update(username=urllib.parse.unquote(proxy_url.username),password=urllib.parse.unquote(proxy_url.password or ''))
  browser=await p.chromium.launch(**launch_args)
  if args.source:await source_audit(browser,args);await browser.close();return
  sem=asyncio.Semaphore(2)
  try:
   await asyncio.gather(*(capture_viewport(browser,vp,args,report,sem) for vp in ([VIEWPORTS[1],VIEWPORTS[4]] if args.smoke else VIEWPORTS)))
   await functional(browser,args,report)
   await webkit_review(p,args,report)
   await performance(browser,args,report)
  except Exception as e:report['runtimeErrors'].append({'test':'runner','message':str(e)});raise
  finally:
   await browser.close();report['summary']={'captureCount':len(report['captures']),'functionalPassed':sum(x['passed'] for x in report['checks']),'functionalTotal':len(report['checks']),'contrastPassed':sum(x['passed'] for c in report['captures'] for x in c.get('contrastAudits',[])),'contrastTotal':sum(len(c.get('contrastAudits',[])) for c in report['captures']),'issueCount':len(report['issues']),'runtimeErrorCount':len(report['runtimeErrors'])};encoded=json.dumps(report,ensure_ascii=False,indent=2)+'\n';(ROOT/'docs/qa-report.json').write_text(encoded);(args.out/'report.json').write_text(encoded);print(json.dumps(report['summary']),flush=True)

if __name__=='__main__':
 ap=argparse.ArgumentParser();ap.add_argument('--url',default='http://127.0.0.1:8124/');ap.add_argument('--out',type=Path,default=ROOT/'docs/qa-screenshots');ap.add_argument('--smoke',action='store_true');ap.add_argument('--source',action='store_true');ap.add_argument('--serve',action='store_true',help='Start a local gzip-capable server in this process for isolated executors.');ap.add_argument('--directory',type=Path,default=ROOT);a=ap.parse_args();a.out=a.out.resolve()
 if a.serve:
  from serve import start_server
  start_server(a.directory,int(urllib.parse.urlsplit(a.url).port or 8124))
 asyncio.run(main(a))
