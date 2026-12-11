#!/usr/bin/env node
/**
 * Serenity Power — Scene Bundle & Responsive Plate Builder.
 *
 * Reads docs/asset-registry.json and produces:
 *   - site/assets/bundles/shared-symbols.svg (symbols reused in >= 3 scenes or brand/ui essentials)
 *   - site/assets/bundles/scene-01.svg .. scene-16.svg (lazy-loaded per-scene <symbol> sprites)
 *   - site/assets/plates/<id>-1600.webp & <id>-800.webp (responsive raster base plates ONLY where raster wins)
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

const ROOT = path.resolve(process.cwd());
const REGISTRY_PATH = path.join(ROOT, 'docs/asset-registry.json');
const BUNDLES_DIR = path.join(ROOT, 'site/assets/bundles');
const PLATES_DIR = path.join(ROOT, 'site/assets/plates');

function svgToSymbol(svgStr, id) {
  const vbM = /viewBox="([^"]+)"/.exec(svgStr);
  const viewBox = vbM ? vbM[1] : '0 0 240 210';
  const inner = svgStr
    .replace(/^<\?xml[^>]*>\s*/i, '')
    .replace(/<svg\b[^>]*>/i, '')
    .replace(/<\/svg>\s*$/i, '')
    .trim();
  return `<symbol id="${id}" viewBox="${viewBox}">${inner}</symbol>`;
}

async function main() {
  await fsp.mkdir(BUNDLES_DIR, { recursive: true });
  await fsp.mkdir(PLATES_DIR, { recursive: true });

  const reg = JSON.parse(await fsp.readFile(REGISTRY_PATH, 'utf8'));
  const scenesJsonPath = path.join(ROOT, 'site/assets/scenes.json');
  const scenesCfg = fs.existsSync(scenesJsonPath) ? JSON.parse(await fsp.readFile(scenesJsonPath, 'utf8')) : { scenes: [] };
  const refMap = new Map();
  for (const sc of scenesCfg.scenes || []) {
    const ids = [...(sc.layers || []).map((l) => l.symbol), sc.wipeLayer, sc.wipeLayerRight].filter(Boolean);
    for (const id of ids) {
      if (!refMap.has(id)) refMap.set(id, []);
      refMap.get(id).push(sc.id);
    }
  }

  const sharedSymbols = [];
  const sceneBuckets = new Map();
  for (let i = 1; i <= 16; i++) {
    sceneBuckets.set(`scene-${String(i).padStart(2, '0')}`, []);
  }

  let rasterCount = 0;
  for (const asset of reg.assets) {
    if (asset.format === 'svg') {
      const svgContent = await fsp.readFile(path.resolve(ROOT, asset.outputPath), 'utf8');
      const sym = svgToSymbol(svgContent, asset.id);
      const activeRefs = refMap.get(asset.id) || [];
      const scenes = activeRefs.length ? activeRefs : (asset.intendedScenes || []);
      const isShared =
        asset.category === 'decorative-technical-symbols' ||
        asset.category === 'energy-pathways' ||
        activeRefs.length >= 2;
      if (isShared) {
        sharedSymbols.push(sym);
      } else {
        const primary = scenes[0] && sceneBuckets.has(scenes[0]) ? scenes[0] : 'scene-02';
        sceneBuckets.get(primary).push(sym);
      }
    } else if (asset.isFullPlate || asset.id.startsWith('plate-')) {
      // Export responsive 1600w desktop and 800w mobile WebP plates for full plates
      const srcAbs = path.resolve(ROOT, asset.sourceImage);
      const out1600 = path.join(PLATES_DIR, `${asset.id}-1600.webp`);
      const out800 = path.join(PLATES_DIR, `${asset.id}-800.webp`);
      execFileSync('cwebp', ['-q', '82', '-m', '6', '-resize', '1600', '0', srcAbs, '-o', out1600], { stdio: 'ignore' });
      execFileSync('cwebp', ['-q', '78', '-m', '6', '-resize', '800', '0', srcAbs, '-o', out800], { stdio: 'ignore' });
      rasterCount++;
    } else {
      // Extracted sprite that chose WebP: ship directly in site/assets/plates/ at native size
      const srcAbs = path.resolve(ROOT, asset.webpAltPath || asset.outputPath);
      const outWebp = path.join(PLATES_DIR, `${asset.id}.webp`);
      await fsp.copyFile(srcAbs, outWebp);
      rasterCount++;
    }
  }

  // Write shared sprite
  const sharedPath = path.join(BUNDLES_DIR, 'shared-symbols.svg');
  await fsp.writeFile(
    sharedPath,
    `<svg xmlns="http://www.w3.org/2000/svg" style="display:none"><defs>${sharedSymbols.join('')}</defs></svg>`,
    'utf8'
  );

  // Write per-scene sprites
  for (const [sceneId, syms] of sceneBuckets.entries()) {
    const p = path.join(BUNDLES_DIR, `${sceneId}.svg`);
    await fsp.writeFile(
      p,
      `<svg xmlns="http://www.w3.org/2000/svg" style="display:none"><defs>${syms.join('')}</defs></svg>`,
      'utf8'
    );
  }

  console.log(`Built shared-symbols.svg (${sharedSymbols.length} symbols, ${(fs.statSync(sharedPath).size / 1024).toFixed(1)} KB)`);
  for (const [sceneId, syms] of sceneBuckets.entries()) {
    const p = path.join(BUNDLES_DIR, `${sceneId}.svg`);
    console.log(`  ${sceneId}.svg: ${syms.length} symbols (${(fs.statSync(p).size / 1024).toFixed(1)} KB)`);
  }
  console.log(`Exported ${rasterCount} responsive dual-width WebP plates into site/assets/plates/.`);
}

main().catch((e) => { console.error(e); process.exit(1); });
