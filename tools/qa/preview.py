#!/usr/bin/env python3
"""Twelve initial composition checks; separate from the final full QA run."""
from pathlib import Path
import asyncio,json,os
import threading,http.server,functools
from PIL import Image,ImageDraw,ImageFont
from playwright.async_api import async_playwright
from review import ready,capture,ROOT
OUT=ROOT/'docs/qa-initial'
try:
 server=http.server.ThreadingHTTPServer(('127.0.0.1',8124),functools.partial(http.server.SimpleHTTPRequestHandler,directory=str(ROOT)))
 threading.Thread(target=server.serve_forever,daemon=True).start()
except OSError:pass
async def main():
 OUT.mkdir(parents=True,exist_ok=True)
 report={'captures':[],'checks':[],'issues':[],'runtimeErrors':[]}
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True,executable_path=os.environ.get('SERENITY_CHROMIUM',p.chromium.executable_path),args=['--no-sandbox'])
  for vp in [(1440,900),(390,844)]:
   ctx=await browser.new_context(viewport={'width':vp[0],'height':vp[1]},device_scale_factor=1,is_mobile=vp[0]<500,has_touch=vp[0]<500)
   page=await ctx.new_page();page.on('pageerror',lambda e:report['runtimeErrors'].append(str(e)))
   page.on('console',lambda m:print(m.type,m.text[:300],flush=True) if m.type in ['error','warning'] else None)
   await ready(page,'http://127.0.0.1:8124/?screenshot=1&p=0')
   for val,label in [(0,'hero'),(.21,'system'),(.28,'electrochemistry'),(.44,'performance'),(.78,'team'),(.84,'news')]:
    await capture(page,OUT,report,vp,val,label,True)
   await ctx.close()
  await browser.close()
 (OUT/'report.json').write_text(json.dumps(report,indent=2))
 cellw=460; cellh=1070; sheet=Image.new('RGB',(cellw*6,cellh),(244,241,233));draw=ImageDraw.Draw(sheet)
 for i,label in enumerate(['hero','system','electrochemistry','performance','team','news']):
  draw.text((i*cellw+12,10),label,fill=(29,48,52))
  desktop=Image.open(OUT/f'1440x900_{label}.webp');desktop.thumbnail((436,280));sheet.paste(desktop,(i*cellw+12,40))
  mobile=Image.open(OUT/f'390x844_{label}.webp');mobile.thumbnail((320,690));sheet.paste(mobile,(i*cellw+70,342))
 sheet.save(OUT/'contact-sheet.jpg',quality=87)
 print(json.dumps({'captures':len(report['captures']),'issues':len(report['issues']),'runtimeErrors':report['runtimeErrors'],'sheet':str(OUT/'contact-sheet.jpg')}),flush=True)
asyncio.run(main())
