#!/usr/bin/env python3
"""Focused final review of application-tab art and the two refined enclosure panels."""
from pathlib import Path
import asyncio
import functools
import hashlib
import http.server
import json
import os
import threading
from PIL import Image, ImageDraw
from playwright.async_api import async_playwright
from review import ready, capture, ROOT

OUT = ROOT / "docs/qa-art-review/corrections"
OUT.mkdir(parents=True, exist_ok=True)

class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

server = http.server.ThreadingHTTPServer(("127.0.0.1", 8196),
    functools.partial(QuietHandler, directory=str(ROOT / "dist")))
threading.Thread(target=server.serve_forever, daemon=True).start()

async def main():
    report = {"captures": [], "checks": [], "issues": [], "runtimeErrors": [],
              "reviewTarget": "dist", "indexSHA256": hashlib.sha256((ROOT / "dist/index.html").read_bytes()).hexdigest()}
    async with async_playwright() as p:
        shell = Path('/home/agent/.cache/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-linux64/chrome-headless-shell')
        executable = os.environ.get("SERENITY_CHROMIUM", str(shell) if shell.exists() else p.chromium.executable_path)
        browser = await p.chromium.launch(headless=True, executable_path=executable,
            args=["--no-sandbox", "--disable-dev-shm-usage"])
        for vp in [(1440, 900), (390, 844)]:
            ctx = await browser.new_context(viewport={"width": vp[0], "height": vp[1]},
                device_scale_factor=1, is_mobile=vp[0] < 500, has_touch=vp[0] < 500)
            page = await ctx.new_page()
            page.on("pageerror", lambda e: report["runtimeErrors"].append(str(e)))
            await ready(page, "http://127.0.0.1:8196/?screenshot=1&p=0")
            await capture(page, OUT, report, vp, (3 + .42) / 16, "s04_refined_panels", False)
            await page.evaluate('(p)=>window.__SERENITY_QA__.setProgress(p)', (10 + .42) / 16)
            for mode in ['utilities', 'rental', 'mining']:
                await page.locator(f'button[data-application="{mode}"]').click()
                await capture(page, OUT, report, vp, (10 + .42) / 16, f"s11_{mode}", False)
                visibility = await page.evaluate('''() => [...document.querySelectorAll('#scene-a g[data-application]')].map(g=>({application:g.dataset.application,hidden:g.hasAttribute('hidden'),display:getComputedStyle(g).display}))''')
                passed = bool(visibility) and all((v['display'] != 'none') == (v['application'] == mode) for v in visibility)
                report['checks'].append({'name':f'{vp[0]}-application-art-{mode}', 'passed':passed, 'visibility':visibility})
            await ctx.close()
        await browser.close()
    (OUT / 'report.json').write_text(json.dumps(report, indent=2) + '\n')
    for vp, width in [((1440, 900), 420), ((390, 844), 270)]:
        height = round(vp[1] / vp[0] * width) + 24
        canvas = Image.new('RGB', (width * 4, height), '#f4f1e9')
        draw = ImageDraw.Draw(canvas)
        for i, label in enumerate(['s04_refined_panels', 's11_utilities', 's11_rental', 's11_mining']):
            im = Image.open(OUT / f'{vp[0]}x{vp[1]}_{label}.webp');im.thumbnail((width, height-24))
            draw.text((width*i+5, 5), label, fill='#172f3b');canvas.paste(im,(width*i,24))
        canvas.save(OUT / f'overview-{vp[0]}.webp', quality=93)
    print(json.dumps({'captures':len(report['captures']), 'checksPassed':sum(c['passed'] for c in report['checks']), 'checksTotal':len(report['checks']), 'issues':report['issues'], 'runtimeErrors':report['runtimeErrors'], 'indexSHA256':report['indexSHA256']}, indent=2))

try:
    asyncio.run(main())
finally:
    server.shutdown()
