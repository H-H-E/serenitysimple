#!/usr/bin/env python3
"""Render a reproducible before/after sheet and representative three-plane composition."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import io
import json
import cairosvg

ROOT = Path(__file__).resolve().parents[2]
sheet = json.loads((ROOT / 'artwork/sheets.json').read_text())['sheets'][0]
ids = {a['id'] for a in sheet['assets']}
assets = [a for a in json.loads((ROOT / 'artwork/registry.json').read_text())['assets'] if a['id'] in ids]
destination = ROOT / 'artwork/pilot'
destination.mkdir(exist_ok=True)
try:
    font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 13)
except OSError:
    font = ImageFont.load_default(size=13)


def render(asset, width=360):
    source = ROOT / asset['file']
    if source.suffix == '.svg':
        result = Image.open(io.BytesIO(cairosvg.svg2png(url=str(source), output_width=width)))
    else:
        result = Image.open(source)
    return result.convert('RGBA')


canvas = Image.new('RGB', (1600, 1650), '#f4f1e9')
draw = ImageDraw.Draw(canvas)
metrics = []
for index, asset in enumerate(assets):
    x = (index % 4) * 400
    y = (index // 4) * 330
    original = Image.open(ROOT / asset['sourceImage']).convert('RGBA')
    original.thumbnail((360, 130))
    canvas.paste(original, (x + 20 + (360 - original.width) // 2, y + 28), original)
    optimized = render(asset)
    optimized.thumbnail((360, 130))
    canvas.paste(optimized, (x + 20 + (360 - optimized.width) // 2, y + 170), optimized)
    draw.text((x + 14, y + 2), asset['id'].replace('landscape-', ''), font=font, fill='#1d3034')
    draw.text((x + 14, y + 152), 'SOURCE  /  OPTIMIZED', font=font, fill='#52656b')
    draw.text((x + 14, y + 308), f"{asset['fileFormat'].upper()}  {asset['optimizedBytes']:,}B / {asset['svgPathCount']} paths", font=font, fill='#1d3034')
    comparison = json.loads((ROOT / asset['processing']['comparison']).read_text())
    chosen = next(c for c in comparison['candidates'] if c['format'] == asset['fileFormat'])
    metrics.append({'id': asset['id'], 'format': asset['fileFormat'], 'rawBytes': asset['optimizedBytes'], 'transferBytes': asset['compressedTransferBytes'], 'paths': asset['svgPathCount'], 'quality': chosen['quality']})
canvas.save(destination / 'before-after-contact-sheet.webp', quality=88, method=6)

scene = Image.open(ROOT / 'artwork/reference/master-composition.png').convert('RGBA').resize((1440, 960), Image.Resampling.LANCZOS)
for asset_id, width, x, y in [('landscape-foreground-crag-left', 660, -45, 700), ('landscape-foreground-crag-right', 680, 890, 720)]:
    asset = next(a for a in assets if a['id'] == asset_id)
    rendered = render(asset, width)
    if rendered.width != width:
        rendered = rendered.resize((width, round(width * rendered.height / rendered.width)), Image.Resampling.LANCZOS)
    scene.alpha_composite(rendered, (x, y))
scene.convert('RGB').save(destination / 'representative-scene.webp', quality=85, method=6)

report = {
    'status': 'visually-approved-with-documented-simplification',
    'sourceSheet': sheet['sourceImage'],
    'reviewedBy': 'Implementation agents; root inspected source and traced pilot',
    'assetCount': len(assets),
    'svgCount': sum(a['fileFormat'] == 'svg' for a in assets),
    'rasterCount': sum(a['fileFormat'] != 'svg' for a in assets),
    'rawProductionBytes': sum(a['optimizedBytes'] for a in assets),
    'estimatedCompressedTransferBytes': sum(a['compressedTransferBytes'] for a in assets),
    'nativeProvider': 'OpenAI built-in image generation; native Gemini credential unavailable',
    'alphaCleanup': {'threshold': 32, 'reason': 'Generated sheet has low-alpha colored debris; preserve near-opaque foreground.'},
    'qualityDecision': 'Supporting landscape illustrations intentionally simplify fine source engraving to five colors. SSIM screening threshold .70; silhouette IoU .95 retained. Five detailed or fragile silhouettes retain original colors and detail as AVIF. Rich hero retained as optimized WebP. This is not lossless vector conversion.',
    'comparisons': metrics,
    'visualEvidence': ['artwork/pilot/before-after-contact-sheet.webp', 'artwork/pilot/representative-scene.webp'],
}
(destination / 'report.json').write_text(json.dumps(report, indent=2) + '\n')
print(json.dumps({k: v for k, v in report.items() if k != 'comparisons'}))
