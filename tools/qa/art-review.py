#!/usr/bin/env python3
"""Independent final illustration/composition review of the built dist site."""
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

OUT = ROOT / "docs/qa-art-review"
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
        browser = await p.chromium.launch(headless=True,
            executable_path=executable, args=["--no-sandbox", "--disable-dev-shm-usage"])
        for vp in [(1440, 900), (390, 844)]:
            ctx = await browser.new_context(viewport={"width": vp[0], "height": vp[1]},
                device_scale_factor=1, is_mobile=vp[0] < 500, has_touch=vp[0] < 500)
            page = await ctx.new_page()
            page.on("pageerror", lambda e: report["runtimeErrors"].append(str(e)))
            await ready(page, "http://127.0.0.1:8196/?screenshot=1&p=0")
            await capture(page, OUT, report, vp, 0, "hero_open", False)
            for i in range(16):
                await capture(page, OUT, report, vp, (i + .42) / 16, f"s{i + 1:02d}_rest", False)
            await ctx.close()
        await browser.close()
    (OUT / "report.json").write_text(json.dumps(report, indent=2) + "\n")
    for vp, per_sheet, cols, width in [((1440, 900), 8, 4, 360), ((390, 844), 4, 4, 270)]:
        height = round(vp[1] / vp[0] * width) + 24
        for batch in range(16 // per_sheet):
            sheet = Image.new("RGB", (cols * width, height * (per_sheet // cols)), "#f4f1e9")
            draw = ImageDraw.Draw(sheet)
            for offset in range(per_sheet):
                index = batch * per_sheet + offset + 1
                im = Image.open(OUT / f"{vp[0]}x{vp[1]}_s{index:02d}_rest.webp")
                im.thumbnail((width, height - 24))
                x = offset % cols * width
                y = offset // cols * height
                draw.text((x + 5, y + 5), f"Scene {index:02d}", fill="#172f3b")
                sheet.paste(im, (x, y + 24))
            sheet.save(OUT / f"overview-{vp[0]}-{batch}.webp", quality=90)
    print(json.dumps({"captures": len(report["captures"]), "issues": report["issues"],
                      "runtimeErrors": report["runtimeErrors"], "indexSHA256": report["indexSHA256"]}, indent=2))

try:
    asyncio.run(main())
finally:
    server.shutdown()
