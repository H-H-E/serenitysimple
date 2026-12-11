#!/usr/bin/env python3
"""Responsive content-page checks, including the Italian local email draft."""
from pathlib import Path
import sys,os,asyncio,json,urllib.request,urllib.parse,argparse
from types import SimpleNamespace
from playwright.async_api import async_playwright
from review import ROOT,save_frame
from serve import start_server
parser=argparse.ArgumentParser();parser.add_argument('--directory',type=Path,default=ROOT/'dist');parser.add_argument('--out',type=Path,default=ROOT/'docs/qa-documents-final');args=parser.parse_args();OUT=args.out.resolve()
async def main():
 OUT.mkdir(parents=True,exist_ok=True);start_server(args.directory);report={'captures':[],'checks':[],'errors':[],'cspErrors':[]}
 async with async_playwright() as p:
  launch={'headless':True,'executable_path':os.environ.get('SERENITY_CHROMIUM',p.chromium.executable_path),'args':['--no-sandbox']}
  proxy=urllib.request.getproxies().get('https')
  if proxy:
   u=urllib.parse.urlsplit(proxy);launch['proxy']={'server':f'{u.scheme}://{u.hostname}:{u.port}','bypass':'127.0.0.1,localhost'}
   if u.username:launch['proxy'].update(username=urllib.parse.unquote(u.username),password=urllib.parse.unquote(u.password or ''))
  browser=await p.chromium.launch(**launch)
  for vp in [(1440,900),(390,844)]:
   ctx=await browser.new_context(viewport={'width':vp[0],'height':vp[1]},ignore_https_errors=True);page=await ctx.new_page();page.on('pageerror',lambda e:report['errors'].append(str(e)))
   page.on('console',lambda m:report['cspErrors'].append(m.text) if m.type=='error' and ('Content Security Policy' in m.text or 'Refused to' in m.text or 'violates' in m.text) else None)
   for route,label in [('/news/','news-archive'),('/news/dair-aviation-funding/','dair-release'),('/careers/','careers'),('/careers/lab-technician/','laboratory-role'),('/it/','italian')]:
    await page.goto('http://127.0.0.1:8124'+route,wait_until='networkidle',timeout=45000);await page.evaluate('document.fonts.ready')
    d=await page.evaluate('''()=>({overflow:document.documentElement.scrollWidth>innerWidth+1,missingAlt:document.querySelectorAll('img:not([alt])').length,broken:[...document.images].filter(e=>e.getBoundingClientRect().top<innerHeight&&(!e.complete||!e.naturalWidth)).map(e=>e.src)})''')
    f=OUT/f'{vp[0]}x{vp[1]}_{label}.webp';await save_frame(page,f);report['captures'].append({'route':route,'viewport':vp,'path':str(f.relative_to(ROOT)),**d});report['checks'].append({'name':f'{vp[0]}-{label}','passed':not d['overflow'] and not d['missingAlt'] and not d['broken']})
   await page.locator('#contact').scroll_into_view_if_needed()
   for name,value in {'name':'QA Review','email':'review@example.com','company':'Review only','message':'Bozza di verifica. Non inviare.'}.items():await page.locator(f'form [name={name}]').fill(value)
   await page.locator('form').evaluate('(form)=>form.requestSubmit()')
   href=await page.locator('[data-mail-link]').get_attribute('href');report['checks'].append({'name':f'{vp[0]}-italian-inquiry-draft-only','passed':href.startswith('mailto:contact@serenitypower.ca?') and 'review%40example.com' in href})
   await save_frame(page,OUT/f'{vp[0]}x{vp[1]}_italian-contact.webp')
   await ctx.close()
  await browser.close()
 (OUT/'report.json').write_text(json.dumps(report,indent=2));print(json.dumps({'passed':sum(c['passed'] for c in report['checks']),'total':len(report['checks']),'errors':report['errors']}),flush=True)
asyncio.run(main())
