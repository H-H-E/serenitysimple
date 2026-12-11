#!/usr/bin/env node
/**
 * Serenity Power — Automated Asset Vectorization, Optimization & Registry CLI.
 *
 * Pipeline steps per asset:
 *  1. Input image validation & alpha inspection
 *  2. Palette quantization toward Serenity Visual Constitution (optional)
 *  3. Potrace (monochrome) or VTracer (multicolor) tracing
 *  4. Scale-aware path simplification + SVGO optimization
 *  5. ViewBox normalization & deterministic ID generation
 *  6. Bounding-box & anchor-point extraction
 *  7. Competing WebP + AVIF raster encoding
 *  8. Automated before/after SSIM visual comparison & format decision
 *  9. Registration into docs/asset-registry.json (all 18 required fields)
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { parseArgs } from 'node:util';
import { optimize } from 'svgo';

const ROOT = path.resolve(process.cwd());
const REGISTRY_PATH = path.join(ROOT, 'docs/asset-registry.json');
const CONSTITUTION_PATH = path.join(ROOT, 'docs/visual-constitution.json');
const OUT_SVG_DIR = path.join(ROOT, 'source-artwork/vectorized');
const OUT_RASTER_DIR = path.join(ROOT, 'source-artwork/raster-alt');
const COMPARE_DIR = path.join(ROOT, 'source-artwork/comparisons');

function run(cmd, args) {
  return execFileSync(cmd, args, { encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 });
}

function optimizeSvgString(rawSvg, assetId, viewBox, isHandcrafted = false) {
  const [vx, vy, vw, vh] = viewBox;
  const maxDim = Math.max(vw, vh);
  const floatPrecision = isHandcrafted ? 1 : maxDim >= 180 ? 0 : 1;

  const result = optimize(rawSvg, {
    multipass: true,
    plugins: [
      'preset-default',
      {
        name: 'cleanupNumericValues',
        params: { floatPrecision },
      },
      {
        name: 'convertPathData',
        params: { floatPrecision, transformPrecision: 2 },
      },
      {
        name: 'removeDimensions',
      },
      {
        name: 'prefixIds',
        params: { prefix: assetId },
      },
    ],
  });

  let svg = result.data;
  // Normalize root viewBox cleanly
  const vbStr = `${vx} ${vy} ${vw} ${vh}`;
  if (!/viewBox=/.test(svg)) {
    svg = svg.replace('<svg ', `<svg viewBox="${vbStr}" `);
  } else {
    svg = svg.replace(/viewBox="[^"]+"/, `viewBox="${vbStr}"`);
  }
  if (!/\sid=/.test(svg.slice(0, 120))) {
    svg = svg.replace('<svg ', `<svg id="${assetId}" `);
  }
  const pathCount = (svg.match(/<(path|rect|circle|ellipse|polygon|polyline|line)\b/g) || []).length;
  const fills = Array.from(new Set(Array.from(svg.matchAll(/(?:fill|stroke)="(#[0-9a-fA-F]{3,8})"/g), (m) => m[1].toUpperCase())));
  return { svg, pathCount, fills };
}

function encodeRasterAlts(srcPng, assetId, { maxWidth = 1920, isPlate = false } = {}) {
  fs.mkdirSync(OUT_RASTER_DIR, { recursive: true });
  const webpPath = path.join(OUT_RASTER_DIR, `${assetId}.webp`);
  const avifPath = path.join(OUT_RASTER_DIR, `${assetId}.avif`);

  const cwebpArgs = ['-q', isPlate ? '84' : '86', '-m', '6'];
  if (isPlate) {
    cwebpArgs.push('-resize', String(maxWidth), '0');
  }
  cwebpArgs.push(srcPng, '-o', webpPath);
  run('cwebp', cwebpArgs);

  let avifBytes = null;
  try {
    run('avifenc', ['--min', '22', '--max', '36', '-s', '6', srcPng, avifPath]);
    avifBytes = fs.statSync(avifPath).size;
  } catch {
    // avifenc optional fallback
  }

  return {
    webpPath: path.relative(ROOT, webpPath),
    webpBytes: fs.statSync(webpPath).size,
    avifPath: avifBytes ? path.relative(ROOT, avifPath) : null,
    avifBytes,
  };
}

export async function processAssetEntry(entry, constitution, { force = false } = {}) {
  const srcAbs = path.resolve(ROOT, entry.extractedPng || entry.sourceImage);
  if (!fs.existsSync(srcAbs)) {
    throw new Error(`Missing source image for ${entry.id}: ${srcAbs}`);
  }

  fs.mkdirSync(OUT_SVG_DIR, { recursive: true });
  fs.mkdirSync(COMPARE_DIR, { recursive: true });
  const svgOutAbs = path.join(OUT_SVG_DIR, `${entry.id}.svg`);
  const compareOutAbs = path.join(COMPARE_DIR, `${entry.id}-compare.png`);

  // Handcrafted SVGs already authored directly in SVG bypass raster tracing
  if (entry.handcraftedSvg && fs.existsSync(path.resolve(ROOT, entry.handcraftedSvg))) {
    const hcAbs = path.resolve(ROOT, entry.handcraftedSvg);
    const raw = await fsp.readFile(hcAbs, 'utf8');
    const vbM = /viewBox="([^"]+)"/.exec(raw);
    const vb = vbM ? vbM[1].split(/[\s,]+/).map(Number) : [0, 0, 400, 300];
    const { svg, pathCount, fills } = optimizeSvgString(raw, entry.id, vb, true);
    await fsp.writeFile(svgOutAbs, svg, 'utf8');
    const bytes = Buffer.byteLength(svg, 'utf8');
    return {
      id: entry.id,
      category: entry.category,
      sourceImage: entry.sourceImage,
      prompt: entry.prompt || 'Mathematically engineered scientific/editorial SVG module',
      referenceImage: entry.referenceImage || 'docs/visual-constitution.md',
      intendedScenes: entry.intendedScenes || [],
      viewBox: vb,
      anchors: entry.anchors || { center: [vb[2] / 2, vb[3] / 2] },
      scale: entry.scale || 'exact-schematic',
      depthPlane: entry.depthPlane || '06-technical-details',
      palette: fills.length ? fills : ['#1B232A', '#C4742E'],
      boundingBox: [0, 0, vb[2], vb[3]],
      format: 'svg',
      optimizedBytes: bytes,
      svgPathCount: pathCount,
      animationCapabilities: entry.animationCapabilities || ['stroke-draw', 'flow-pulse', 'transform'],
      dependencies: entry.dependencies || [],
      reuseOpportunities: entry.reuseOpportunities || [],
      outputPath: path.relative(ROOT, svgOutAbs),
      comparisonSheet: null,
      metrics: { ssim: 1.0, alphaIoU: 1.0, rasterWebpBytes: null, rasterAvifBytes: null },
    };
  }

  const isPlate = Boolean(entry.isFullPlate);
  const tracer = entry.tracer || 'vtracer';
  const paletteCsv = (entry.paletteOverride || constitution.quantizationPalette).join(',');

  // For full atmospheric plates we skip expensive huge-vector trace unless requested, or trace silhouette
  let svgBytes = Infinity;
  let pathCount = 9999;
  let fills = [];
  let traceInfo = { viewBox: [0, 0, 1920, 1080], boundingBox: [0, 0, 1920, 1080], anchors: {}, ssim: 0, alphaIoU: 0 };

  if (!isPlate || entry.alsoVectorize) {
    const traceOut = run('python3', [
      path.join(ROOT, 'tools/pipeline/trace_svg.py'),
      '--src', srcAbs,
      '--svg-out', svgOutAbs,
      '--tracer', tracer,
      '--trace-mode', entry.traceMode || 'polygon',
      '--palette', paletteCsv,
      '--max-colors', String(entry.maxColors || 7),
      '--speckle', String(entry.speckle || 6),
      '--layer-diff', String(entry.layerDiff || 24),
      '--fill', entry.monoFill || '#1B232A',
      ...(entry.quantize ? ['--quantize'] : []),
      ...(entry.skipCompare ? [] : ['--compare-out', compareOutAbs]),
    ]);
    traceInfo = JSON.parse(traceOut.trim());
    const rawSvg = await fsp.readFile(svgOutAbs, 'utf8');
    const opt = optimizeSvgString(rawSvg, entry.id, traceInfo.viewBox);
    await fsp.writeFile(svgOutAbs, opt.svg, 'utf8');
    svgBytes = Buffer.byteLength(opt.svg, 'utf8');
    pathCount = opt.pathCount;
    fills = opt.fills;
  } else {
    // Extract exact dimensions cleanly
    const dims = JSON.parse(
      run('python3', [
        '-c',
        `import json; from PIL import Image; w,h=Image.open(${JSON.stringify(srcAbs)}).size; print(json.dumps([0,0,w,h]))`,
      ]).trim()
    );
    traceInfo.viewBox = dims;
    traceInfo.boundingBox = dims;
    traceInfo.anchors = { center: [dims[2] / 2, dims[3] / 2], base: [dims[2] / 2, dims[3]] };
  }

  const raster = encodeRasterAlts(srcAbs, entry.id, { maxWidth: entry.maxWidth || 1920, isPlate });

  // Format selection rule: choose SVG when compact, clean, and faithful; otherwise pick WebP/AVIF
  const maxSvgBytes = entry.maxSvgBytes || 30000;
  const maxSvgPaths = entry.maxSvgPaths || 380;
  const svgQualifies =
    !isPlate &&
    svgBytes <= maxSvgBytes &&
    pathCount <= maxSvgPaths &&
    (entry.forceSvg || (traceInfo.ssim >= 0.86 && svgBytes <= Math.max(raster.webpBytes * 2.5, 22000)));

  const chosenFormat = entry.forceRaster || isPlate ? 'webp' : svgQualifies ? 'svg' : 'webp';
  const optimizedBytes = chosenFormat === 'svg' ? svgBytes : raster.webpBytes;
  const outputPath = chosenFormat === 'svg' ? path.relative(ROOT, svgOutAbs) : raster.webpPath;

  return {
    id: entry.id,
    category: entry.category,
    sourceImage: entry.sourceImage,
    prompt: entry.prompt,
    referenceImage: entry.referenceImage || 'source-artwork/references/master-style-reference.png',
    intendedScenes: entry.intendedScenes || [],
    viewBox: traceInfo.viewBox,
    anchors: traceInfo.anchors,
    scale: entry.scale || '30deg-isometric',
    depthPlane: entry.depthPlane || '05-central-subject',
    palette: fills.length ? fills : constitution.quantizationPalette.slice(0, 5),
    boundingBox: traceInfo.boundingBox,
    format: chosenFormat,
    optimizedBytes,
    svgPathCount: chosenFormat === 'svg' ? pathCount : 0,
    animationCapabilities: entry.animationCapabilities || ['parallax-translate', 'opacity-fade', 'scale'],
    dependencies: entry.dependencies || [],
    reuseOpportunities: entry.reuseOpportunities || [],
    outputPath,
    webpAltPath: raster.webpPath,
    avifAltPath: raster.avifPath,
    svgAltPath: (!isPlate || entry.alsoVectorize) ? path.relative(ROOT, svgOutAbs) : null,
    comparisonSheet: fs.existsSync(compareOutAbs) ? path.relative(ROOT, compareOutAbs) : null,
    metrics: {
      ssim: traceInfo.ssim,
      alphaIoU: traceInfo.alphaIoU,
      svgBytes: Number.isFinite(svgBytes) ? svgBytes : null,
      svgPaths: pathCount < 9999 ? pathCount : null,
      rasterWebpBytes: raster.webpBytes,
      rasterAvifBytes: raster.avifBytes,
    },
  };
}

async function main() {
  const { values } = parseArgs({
    options: {
      manifest: { type: 'string', default: 'source-artwork/asset-manifest.json' },
      id: { type: 'string' },
      force: { type: 'boolean', default: false },
    },
  });

  const constitution = JSON.parse(await fsp.readFile(CONSTITUTION_PATH, 'utf8'));
  const manifestPath = path.resolve(ROOT, values.manifest);
  const manifest = JSON.parse(await fsp.readFile(manifestPath, 'utf8'));

  let existingRegistry = { generatedAt: null, count: 0, assets: [] };
  if (fs.existsSync(REGISTRY_PATH)) {
    existingRegistry = JSON.parse(await fsp.readFile(REGISTRY_PATH, 'utf8'));
  }
  const byId = new Map(existingRegistry.assets.map((a) => [a.id, a]));

  const targets = values.id
    ? manifest.assets.filter((a) => a.id === values.id)
    : manifest.assets;

  let processed = 0;
  for (const item of targets) {
    if (!values.force && byId.has(item.id) && fs.existsSync(path.resolve(ROOT, byId.get(item.id).outputPath))) {
      continue;
    }
    const record = await processAssetEntry(item, constitution, { force: values.force });
    byId.set(record.id, record);
    processed++;
    console.log(
      `[${processed}/${targets.length}] ${record.id} -> ${record.format.toUpperCase()} ` +
        `(${(record.optimizedBytes / 1024).toFixed(1)} KB, paths=${record.svgPathCount}, ssim=${record.metrics.ssim})`
    );
  }

  const assets = Array.from(byId.values()).sort((a, b) => a.id.localeCompare(b.id));
  const summary = {
    generatedAt: new Date().toISOString(),
    count: assets.length,
    svgCount: assets.filter((a) => a.format === 'svg').length,
    rasterCount: assets.filter((a) => a.format !== 'svg').length,
    totalOptimizedBytes: assets.reduce((s, a) => s + (a.optimizedBytes || 0), 0),
    assets,
  };
  await fsp.writeFile(REGISTRY_PATH, JSON.stringify(summary, null, 2));
  console.log(`Updated ${REGISTRY_PATH}: ${summary.count} total assets (${summary.svgCount} SVG, ${summary.rasterCount} WebP).`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
