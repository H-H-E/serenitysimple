#!/usr/bin/env python3
"""Deterministic illustration processing. Originals and measurements never enter dist/.

Use ``pipeline.py --help``. The processor does not invent illustration geometry:
scientific diagrams should be authored as SVG and passed to register-svg.
"""
from __future__ import annotations

import argparse
from collections import Counter
from datetime import datetime, timezone
import gzip
import hashlib
import io
import json
import math
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import time
import xml.etree.ElementTree as ET

import numpy as np
from PIL import Image, ImageOps
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[2]
TOOLS = Path(__file__).resolve().parent
SCHEMA_VERSION = 1
SVG_NS = 'http://www.w3.org/2000/svg'
ET.register_namespace('', SVG_NS)


def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def relpath(path: Path) -> str:
    try:
        return path.resolve().relative_to(ROOT).as_posix()
    except ValueError:
        return str(path.resolve())


def atomic_json(path: Path, value) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(path.suffix + '.tmp')
    temporary.write_text(json.dumps(value, indent=2, ensure_ascii=False) + '\n')
    os.replace(temporary, path)


def valid_id(value: str) -> str:
    if not re.fullmatch(r'[a-z][a-z0-9-]{1,95}', value):
        raise ValueError('Asset IDs must be 2–96 lowercase letters, digits, or hyphens and start with a letter.')
    return value


def load_image(path: Path) -> tuple[Image.Image, dict]:
    if not path.is_file():
        raise ValueError(f'Input does not exist: {path}')
    with Image.open(path) as probe:
        probe.verify()
    with Image.open(path) as opened:
        if getattr(opened, 'n_frames', 1) != 1:
            raise ValueError('Animated inputs need explicit frame extraction before processing.')
        if opened.width * opened.height > 40_000_000:
            raise ValueError('Input exceeds 40 megapixels; resample the source explicitly.')
        original_mode = opened.mode
        original_format = opened.format
        image = ImageOps.exif_transpose(opened).convert('RGBA')
    alpha = np.asarray(image)[:, :, 3]
    return image, {
        'width': image.width, 'height': image.height, 'sourceMode': original_mode,
        'sourceFormat': original_format, 'hasAlphaChannel': original_mode in ('RGBA', 'LA', 'PA'),
        'transparentFraction': float(np.mean(alpha == 0)),
        'translucentFraction': float(np.mean((alpha > 0) & (alpha < 255))),
        'opaqueFraction': float(np.mean(alpha == 255)),
        'visibleBoundingBox': list(image.getchannel('A').getbbox() or (0, 0, 0, 0)),
        'sha256': sha256(path.read_bytes()),
    }


def clean_alpha(image: Image.Image, min_component_pixels: int, alpha_floor: int) -> tuple[Image.Image, dict]:
    data = np.asarray(image).copy()
    original_alpha = data[:, :, 3].copy()
    data[:, :, 3][data[:, :, 3] < alpha_floor] = 0
    labels, number = ndimage.label(data[:, :, 3] > 0)
    counts = np.bincount(labels.ravel())
    remove = np.zeros_like(data[:, :, 3], dtype=bool)
    if number and min_component_pixels > 1:
        too_small = counts < min_component_pixels
        too_small[0] = False
        remove = too_small[labels]
        data[:, :, 3][remove] = 0
    # Zero invisible RGB to avoid hidden image data; do not alter partially visible edges.
    data[:, :, :3][data[:, :, 3] == 0] = 0
    return Image.fromarray(data), {
        'alphaFloor': alpha_floor, 'minComponentPixels': min_component_pixels,
        'removedPixels': int(np.sum((original_alpha > 0) & (data[:, :, 3] == 0))),
        'removedComponents': int(np.sum((counts[1:] < min_component_pixels))) if number else 0,
    }


def quantize(image: Image.Image, colors: int, palette: list[str] | None) -> tuple[Image.Image, list[str]]:
    if not 2 <= colors <= 16:
        raise ValueError('--colors must be between 2 and 16.')
    data = np.asarray(image).copy()
    visible = data[:, :, 3] > 0
    if not np.any(visible):
        raise ValueError('Image is entirely transparent.')
    # Replace invisible RGB before palette learning so transparency cannot consume a color.
    data[:, :, :3][~visible] = data[:, :, :3][visible][0]
    rgb = Image.fromarray(data[:, :, :3])
    if palette:
        entries = [tuple(int(c.lstrip('#')[i:i + 2], 16) for i in (0, 2, 4)) for c in palette]
        if len(entries) > 16 or len(entries) < 2:
            raise ValueError('Explicit palette must have 2–16 #RRGGBB colors.')
        pal = Image.new('P', (1, 1))
        flattened = [v for triple in entries for v in triple]
        pal.putpalette(flattened + list(entries[0]) * (256 - len(entries)))
        quantized = rgb.quantize(palette=pal, dither=Image.Dither.NONE).convert('RGBA')
    else:
        quantized = rgb.quantize(colors=colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGBA')
    quantized.putalpha(image.getchannel('A'))
    result = np.asarray(quantized).copy()
    result[:, :, :3][~visible] = 0
    unique = Counter(map(tuple, result[:, :, :3][visible]))
    palette_used = ['#' + ''.join(f'{v:02x}' for v in color) for color, _ in unique.most_common()]
    return Image.fromarray(result), palette_used


def normalize_svg(source: Path, destination: Path, width: int, height: int) -> None:
    text = source.read_text()
    if '<!DOCTYPE' in text.upper() or '<!ENTITY' in text.upper():
        raise ValueError('SVG DTD/entity declarations are not accepted.')
    root = ET.fromstring(text)
    if root.tag.rsplit('}', 1)[-1] != 'svg':
        raise ValueError('Input root must be svg.')
    forbidden = {'script', 'foreignObject', 'iframe', 'audio', 'video', 'style'}
    for parent in root.iter():
        for child in list(parent):
            if child.tag.rsplit('}', 1)[-1] in forbidden:
                raise ValueError(f'Active SVG element is not allowed: {child.tag}')
        for key, value in parent.attrib.items():
            local = key.rsplit('}', 1)[-1]
            if local.lower().startswith('on'):
                raise ValueError('SVG event handlers are not allowed.')
            if local == 'href' and not value.startswith('#'):
                raise ValueError('External or embedded raster href is not allowed in a vector asset.')
            for reference in re.findall(r'url\((.*?)\)', value, re.I):
                if not reference.strip().strip('"\'').startswith('#'):
                    raise ValueError('External CSS resource references are not allowed in SVG.')
    if not root.get('viewBox'):
        root.set('viewBox', f'0 0 {width} {height}')
    root.attrib.pop('width', None)
    root.attrib.pop('height', None)
    destination.write_text(ET.tostring(root, encoding='unicode'))


def optimize_svg(source: Path, destination: Path, asset_id: str, precision: int) -> None:
    executable = TOOLS / 'node_modules' / 'svgo' / 'package.json'
    if not executable.exists():
        raise RuntimeError('SVGO is required. Run npm ci --prefix tools/assets.')
    subprocess.run(['node', str(TOOLS / 'optimize-svg.mjs'), str(source), str(destination), asset_id, str(precision)], check=True)


def trace_image(image: Image.Image, source_png: Path, output_svg: Path, args) -> str:
    if args.monochrome and shutil.which('potrace'):
        mono = Image.new('1', image.size, 1)
        mono.paste(0, mask=image.getchannel('A').point(lambda x: 255 if x > 127 else 0))
        bitmap = source_png.with_suffix('.pbm')
        mono.save(bitmap)
        subprocess.run(['potrace', str(bitmap), '--svg', '--output', str(output_svg), '--turdsize', str(args.min_component), '--opttolerance', str(args.tolerance)], check=True)
        return 'potrace'
    import vtracer
    image.save(source_png, optimize=True)
    configuration = vtracer.Config(
        clustering='color-cluster', hierarchical='cutout', mode='spline',
        filter_speckle=args.min_component, color_precision=8,
        layer_difference=0, corner_threshold=60,
        length_threshold=max(0.5, args.tolerance * 4),
        max_iterations=10, splice_threshold=45, path_precision=args.precision,
        max_colors=1 if args.monochrome else args.colors,
    )
    vtracer.convert_file(str(source_png), str(output_svg), configuration)
    return 'vtracer'


def render_svg(path: Path, width: int, height: int) -> Image.Image:
    import cairosvg
    binary = cairosvg.svg2png(url=str(path), output_width=width, output_height=height)
    return Image.open(io.BytesIO(binary)).convert('RGBA')


def image_quality(reference: Image.Image, candidate: Image.Image) -> dict:
    if candidate.size != reference.size:
        candidate = candidate.resize(reference.size, Image.Resampling.LANCZOS)
    metrics = {}
    for label, background in [('ivory', (245, 242, 232)), ('midnight', (24, 42, 51))]:
        back = Image.new('RGBA', reference.size, (*background, 255))
        a = np.asarray(Image.alpha_composite(back, reference).convert('RGB')).astype(np.float64) / 255
        b = np.asarray(Image.alpha_composite(back, candidate).convert('RGB')).astype(np.float64) / 255
        diff = np.abs(a - b)
        # Luminance SSIM, 11px Gaussian window; supplemented by alpha IoU and p95 error.
        lum_a = np.dot(a, [0.2126, 0.7152, 0.0722])
        lum_b = np.dot(b, [0.2126, 0.7152, 0.0722])
        mu_a = ndimage.gaussian_filter(lum_a, 1.5)
        mu_b = ndimage.gaussian_filter(lum_b, 1.5)
        var_a = ndimage.gaussian_filter(lum_a * lum_a, 1.5) - mu_a * mu_a
        var_b = ndimage.gaussian_filter(lum_b * lum_b, 1.5) - mu_b * mu_b
        cov = ndimage.gaussian_filter(lum_a * lum_b, 1.5) - mu_a * mu_b
        ssim_map = ((2 * mu_a * mu_b + .01 ** 2) * (2 * cov + .03 ** 2)) / ((mu_a * mu_a + mu_b * mu_b + .01 ** 2) * (var_a + var_b + .03 ** 2))
        metrics[label] = {'meanAbsoluteError': float(diff.mean()), 'p95AbsoluteError': float(np.percentile(diff, 95)), 'ssim': float(ssim_map.mean())}
    alpha_a = np.asarray(reference)[:, :, 3] > 127
    alpha_b = np.asarray(candidate)[:, :, 3] > 127
    union = np.logical_or(alpha_a, alpha_b).sum()
    metrics['alphaIntersectionOverUnion'] = float(np.logical_and(alpha_a, alpha_b).sum() / union) if union else 1.0
    return metrics


def register(path: Path, entry: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    lock = path.with_suffix(path.suffix + '.lock')
    deadline = time.monotonic() + 30
    while True:
        try:
            descriptor = os.open(lock, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
            os.write(descriptor, str(os.getpid()).encode())
            os.close(descriptor)
            break
        except FileExistsError:
            if time.monotonic() >= deadline:
                raise RuntimeError(f'Registry lock remained busy for 30 seconds: {lock}. Check for an active writer before removing a stale lock.')
            time.sleep(.05)
    try:
        document = json.loads(path.read_text()) if path.exists() else {'schemaVersion': SCHEMA_VERSION, 'assets': []}
        assets = document.get('assets')
        if not isinstance(assets, list):
            raise ValueError('Registry must have an assets array.')
        existing = next((i for i, e in enumerate(assets) if e['id'] == entry['id']), None)
        if existing is not None:
            assets[existing] = entry
        else:
            assets.append(entry)
        document['assets'] = sorted(assets, key=lambda x: x['id'])
        document['updatedAt'] = datetime.now(timezone.utc).isoformat()
        atomic_json(path, document)
    finally:
        lock.unlink(missing_ok=True)


def metadata_for(args, image: Image.Image, source: Path, palette: list[str]) -> dict:
    metadata = json.loads(Path(args.metadata).read_text()) if args.metadata else {}
    bbox = list(image.getchannel('A').getbbox() or (0, 0, image.width, image.height))
    return {
        **metadata, 'id': valid_id(args.id),
        'category': args.category or metadata.get('category', 'unclassified'),
        'sourceImage': relpath(source), 'sourceSha256': sha256(source.read_bytes()),
        'generationPrompt': metadata.get('generationPrompt'),
        'referenceImage': metadata.get('referenceImage'),
        'intendedScenes': args.scenes.split(',') if args.scenes else metadata.get('intendedScenes', []),
        'viewBox': [0, 0, image.width, image.height],
        'anchors': metadata.get('anchors', {'center': [image.width / 2, image.height / 2], 'ground': [(bbox[0] + bbox[2]) / 2, bbox[3]]}),
        'physicalOrConceptualScale': metadata.get('physicalOrConceptualScale', 'Conceptual illustration; no dimensional inference permitted.'),
        'depthPlane': metadata.get('depthPlane', 'central-subject'),
        'palette': palette, 'boundingBox': bbox,
        'animationCapabilities': metadata.get('animationCapabilities', ['transform']),
        'dependencies': metadata.get('dependencies', []),
        'reuseOpportunities': metadata.get('reuseOpportunities', []),
        'provenance': metadata.get('provenance', {'method': 'raster trace', 'provider': 'unrecorded'}),
    }


def process(args):
    asset_id = valid_id(args.id)
    source = Path(args.input)
    original, validation = load_image(source)
    effective_transparency = float(np.mean(np.asarray(original)[:, :, 3] < args.alpha_floor))
    validation['belowCleanupAlphaFraction'] = effective_transparency
    if not args.opaque_ok and not args.photograph and effective_transparency < .01:
        raise ValueError('No meaningful transparent region was found. Use a genuine RGBA export or explicitly pass --opaque-ok for an opaque plate.')
    output_dir = Path(args.output_dir)
    source_dir = Path(args.source_dir)
    work_dir = Path(args.work_dir) / asset_id
    for directory in (output_dir, source_dir, work_dir):
        directory.mkdir(parents=True, exist_ok=True)
    archived = source_dir / f'{asset_id}-{validation["sha256"][:12]}{source.suffix.lower()}'
    if source.resolve() != archived.resolve() and not archived.exists():
        shutil.copy2(source, archived)
    cleaned, cleanup = clean_alpha(original, args.min_component, args.alpha_floor)
    if args.trim:
        trim_box = cleaned.getchannel('A').getbbox()
        if not trim_box:
            raise ValueError('Nothing remains after alpha cleanup.')
        cleaned = cleaned.crop(trim_box)
        original = original.crop(trim_box)
        cleanup['sourceCropBox'] = list(trim_box)
    palette = args.palette.split(',') if args.palette else None
    if args.photograph:
        processed = original
        palette_used = []
    else:
        processed, palette_used = quantize(cleaned, args.colors, palette)
    # Processing artifacts preserve full resolution; production candidates use explicit target size.
    processed.save(work_dir / 'cleaned.png', optimize=True)
    target = processed.copy()
    target.thumbnail((args.max_width, args.max_width), Image.Resampling.LANCZOS)
    raster_target = (original if args.photograph else cleaned).copy()
    raster_target.thumbnail((args.max_width, args.max_width), Image.Resampling.LANCZOS)
    reference = original.copy()
    reference.thumbnail((args.max_width, args.max_width), Image.Resampling.LANCZOS)
    candidates = []
    for fmt in ('webp', 'avif'):
        candidate_path = work_dir / f'{asset_id}.{fmt}'
        try:
            raster_target.save(candidate_path, format=fmt.upper(), quality=args.quality, **({'method': 6, 'exact': True} if fmt == 'webp' else {'speed': 6}))
            rendered = Image.open(candidate_path).convert('RGBA')
            candidates.append({'format': fmt, 'path': candidate_path, 'bytes': candidate_path.stat().st_size, 'transferBytes': candidate_path.stat().st_size, 'quality': image_quality(reference, rendered), 'pathCount': 0})
        except (OSError, ValueError, KeyError) as error:
            if fmt == 'webp':
                raise
            print(f'AVIF unavailable: {error}', file=sys.stderr)
    if not args.photograph:
        raw_svg = work_dir / 'traced.svg'
        normalized = work_dir / 'normalized.svg'
        traced_with = trace_image(target, work_dir / 'tracing-input.png', raw_svg, args)
        normalize_svg(raw_svg, normalized, target.width, target.height)
        svg_path = work_dir / f'{asset_id}.svg'
        optimize_svg(normalized, svg_path, asset_id, args.precision)
        rendered = render_svg(svg_path, target.width, target.height)
        rendered.save(work_dir / 'vector-preview.png')
        svg_bytes = svg_path.read_bytes()
        candidates.append({'format': 'svg', 'path': svg_path, 'bytes': len(svg_bytes), 'transferBytes': len(gzip.compress(svg_bytes, mtime=0)), 'quality': image_quality(reference, rendered), 'pathCount': svg_bytes.count(b'<path'), 'tracer': traced_with})
    for candidate in candidates:
        q = candidate['quality']
        candidate['qualityEligible'] = min(q['ivory']['ssim'], q['midnight']['ssim']) >= args.min_ssim and q['alphaIntersectionOverUnion'] >= args.min_alpha_iou
    eligible = [c for c in candidates if c['qualityEligible']]
    if args.format != 'auto':
        eligible = [c for c in eligible if c['format'] == args.format]
    if not eligible:
        serialized = [{**c, 'path': relpath(c['path'])} for c in candidates]
        atomic_json(work_dir / 'comparison.json', {'input': validation, 'cleanup': cleanup, 'candidates': serialized, 'status': 'quality-gate-failed'})
        raise ValueError('No requested format passed the quality gates. Review art/processed, improve source or explicitly adjust thresholds; no asset registered.')
    selected = min(eligible, key=lambda x: x['transferBytes'])
    final = output_dir / f'{asset_id}.{selected["format"]}'
    shutil.copy2(selected['path'], final)
    entry = metadata_for(args, target, archived, palette_used)
    entry.update({
        'file': relpath(final), 'fileFormat': selected['format'],
        'optimizedBytes': selected['bytes'], 'compressedTransferBytes': selected['transferBytes'],
        'svgPathCount': selected['pathCount'], 'sha256': sha256(final.read_bytes()),
        'processing': {'validation': validation, 'cleanup': cleanup, 'colors': args.colors, 'precision': args.precision, 'tolerance': args.tolerance, 'photograph': args.photograph, 'comparison': relpath(work_dir / 'comparison.json')},
    })
    serializable = [{**c, 'path': relpath(c['path'])} for c in candidates]
    atomic_json(work_dir / 'comparison.json', {'input': validation, 'cleanup': cleanup, 'candidates': serializable, 'selectedFormat': selected['format'], 'qualityThresholds': {'minimumSsim': args.min_ssim, 'minimumAlphaIoU': args.min_alpha_iou}, 'requestedFormat': args.format, 'selectionRule': 'Smallest compressed transfer among requested formats passing recorded SSIM and alpha IoU thresholds. An explicit format request may prefer vector scalability over absolute smallest transfer.', 'status': 'passed'})
    register(Path(args.registry), entry)
    print(json.dumps({'id': asset_id, 'file': relpath(final), 'format': selected['format'], 'bytes': selected['bytes'], 'transferBytes': selected['transferBytes'], 'svgPathCount': selected['pathCount'], 'comparison': relpath(work_dir / 'comparison.json')}))


def extract(args):
    sheet, validation = load_image(Path(args.input))
    spec = json.loads(Path(args.layout).read_text())
    if spec.get('sheetSize') and spec['sheetSize'] != [sheet.width, sheet.height]:
        raise ValueError('Sheet dimensions differ from the reviewed extraction layout.')
    items = spec.get('assets')
    if not isinstance(items, list) or not items:
        raise ValueError('Extraction layout needs named assets with explicit x,y,width,height boxes.')
    output = Path(args.output_dir)
    output.mkdir(parents=True, exist_ok=True)
    results = []
    ids = set()
    for item in items:
        asset_id = valid_id(item['id'])
        if asset_id in ids:
            raise ValueError(f'Duplicate extraction ID: {asset_id}')
        ids.add(asset_id)
        x, y, width, height = item['box']
        if any(int(v) != v for v in item['box']) or x < 0 or y < 0 or width <= 0 or height <= 0 or x + width > sheet.width or y + height > sheet.height:
            raise ValueError(f'Invalid crop for {asset_id}: {item["box"]}')
        crop = sheet.crop((x, y, x + width, y + height))
        visible_bbox = crop.getchannel('A').getbbox()
        if visible_bbox is None:
            raise ValueError(f'{asset_id} crop is empty.')
        file = output / f'{asset_id}.png'
        crop.save(file, optimize=True)
        results.append({**item, 'file': relpath(file), 'sourceSheet': relpath(Path(args.input)), 'sourceSheetSha256': validation['sha256'], 'visibleBoundingBox': list(visible_bbox)})
    atomic_json(output / 'extraction.json', {'schemaVersion': SCHEMA_VERSION, 'sheet': validation, 'assets': results})
    print(json.dumps({'extracted': len(results), 'manifest': relpath(output / 'extraction.json')}))


def register_vector(args):
    source = Path(args.input)
    asset_id = valid_id(args.id)
    root = ET.fromstring(source.read_text())
    viewbox = [float(v) for v in re.split(r'[,\s]+', root.get('viewBox', '0 0 100 100').strip())]
    if len(viewbox) != 4 or viewbox[2] <= 0 or viewbox[3] <= 0:
        raise ValueError('SVG needs a valid four-number viewBox.')
    width, height = max(1, round(viewbox[2])), max(1, round(viewbox[3]))
    output = Path(args.output_dir)
    output.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as temp:
        normalized = Path(temp) / 'normalized.svg'
        normalize_svg(source, normalized, width, height)
        final = output / f'{asset_id}.svg'
        optimize_svg(normalized, final, asset_id, args.precision)
    scale = min(1, 1024 / max(width, height))
    rendered = render_svg(final, max(1, round(width * scale)), max(1, round(height * scale)))
    entry = metadata_for(args, rendered, source, [])
    bounds = entry['boundingBox']
    entry['viewBox'] = viewbox
    entry['boundingBox'] = [round(v / scale, 2) for v in bounds]
    entry['anchors'] = {'center': [viewbox[0] + width / 2, viewbox[1] + height / 2], 'ground': [(bounds[0] + bounds[2]) / (2 * scale), bounds[3] / scale]}
    if args.metadata:
        entry['anchors'] = json.loads(Path(args.metadata).read_text()).get('anchors', entry['anchors'])
    binary = final.read_bytes()
    colors = re.findall(r'#[a-fA-F0-9]{6}\b|#[a-fA-F0-9]{3}\b', binary.decode())
    entry.update({'file': relpath(final), 'fileFormat': 'svg', 'palette': list(dict.fromkeys(colors)), 'optimizedBytes': len(binary), 'compressedTransferBytes': len(gzip.compress(binary, mtime=0)), 'svgPathCount': binary.count(b'<path'), 'sha256': sha256(binary), 'provenance': {'method': 'engineered-svg', 'provider': 'authored-geometry'}})
    register(Path(args.registry), entry)
    print(json.dumps({'id': asset_id, 'file': relpath(final), 'bytes': len(binary), 'paths': entry['svgPathCount']}))


def common_options(parser):
    parser.add_argument('--input', required=True)
    parser.add_argument('--id', required=True)
    parser.add_argument('--category')
    parser.add_argument('--scenes', help='Comma-separated scene IDs.')
    parser.add_argument('--metadata', help='JSON with prompt, reference, physical scale, depth, anchors and provenance.')
    parser.add_argument('--output-dir', default='assets/illustrations')
    parser.add_argument('--registry', default='art/asset-registry.json')
    parser.add_argument('--precision', type=int, default=2)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    commands = parser.add_subparsers(dest='command', required=True)
    inspect = commands.add_parser('inspect', help='Validate an input and measure actual alpha coverage.')
    inspect.add_argument('input')
    inspect.set_defaults(function=lambda args: print(json.dumps(load_image(Path(args.input))[1], indent=2)))
    split = commands.add_parser('extract', help='Extract meaningful named components from reviewed sheet boxes.')
    split.add_argument('--input', required=True)
    split.add_argument('--layout', required=True)
    split.add_argument('--output-dir', default='art/extracted')
    split.set_defaults(function=extract)
    proc = commands.add_parser('process', help='Clean, quantize, trace, compare formats, gate quality, register.')
    common_options(proc)
    proc.add_argument('--source-dir', default='art/source')
    proc.add_argument('--work-dir', default='art/processed')
    proc.add_argument('--colors', type=int, default=7)
    proc.add_argument('--palette', help='Explicit comma-separated #RRGGBB colors.')
    proc.add_argument('--alpha-floor', type=int, default=6)
    proc.add_argument('--trim', action='store_true', help='Trim to cleaned alpha bounds; preserve crop coordinates in provenance.')
    proc.add_argument('--min-component', type=int, default=3)
    proc.add_argument('--monochrome', action='store_true')
    proc.add_argument('--opaque-ok', action='store_true')
    proc.add_argument('--photograph', action='store_true', help='Preserve the genuine photograph; skip quantization and tracing.')
    proc.add_argument('--max-width', type=int, default=1024)
    proc.add_argument('--quality', type=int, default=88)
    proc.add_argument('--tolerance', type=float, default=.5, help='Scale-aware tracing simplification in output pixels.')
    proc.add_argument('--min-ssim', type=float, default=.90)
    proc.add_argument('--min-alpha-iou', type=float, default=.95)
    proc.add_argument('--format', choices=['auto', 'svg', 'webp', 'avif'], default='auto')
    proc.set_defaults(function=process)
    vector = commands.add_parser('register-svg', help='Validate and optimize authored precise geometry, then register it.')
    common_options(vector)
    vector.set_defaults(function=register_vector)
    args = parser.parse_args()
    try:
        args.function(args)
    except (ValueError, RuntimeError, OSError, subprocess.CalledProcessError) as error:
        parser.exit(1, f'Asset pipeline error: {error}\n')


if __name__ == '__main__':
    main()
