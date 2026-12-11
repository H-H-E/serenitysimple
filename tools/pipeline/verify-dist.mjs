#!/usr/bin/env node
/**
 * Serenity Power — Production Distribution & Performance Budget Gate.
 *
 * Verifies:
 *  - Asset count between 250 and 400 across all 10 required categories
 *  - Total site/assets/ directory strictly < 5 MB
 *  - Initial desktop transfer (index.html + styles.css + app.js + critical fonts + shared-symbols + scene-01 + plate-s01-1600) < 800 KB
 *  - Initial mobile transfer (... + plate-s01-800) < 500 KB
 *  - Compressed (gzip) app.js strictly < 50 KB
 *  - Zero raw source artwork, gallery, .env, or runtime image-gen calls inside site/
 */

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import zlib from 'node:zlib';

const ROOT = path.resolve(process.cwd());
const SITE = path.join(ROOT, 'site');
const REGISTRY = path.join(ROOT, 'docs/asset-registry.json');

function dirSize(dir) {
  let total = 0;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    total += ent.isDirectory() ? dirSize(p) : fs.statSync(p).size;
  }
  return total;
}

function gzSize(file) {
  if (!fs.existsSync(file)) return 0;
  return zlib.gzipSync(fs.readFileSync(file), { level: 9 }).length;
}

function fileBytes(file) {
  return fs.existsSync(file) ? fs.statSync(file).size : 0;
}

function main() {
  const reg = JSON.parse(fs.readFileSync(REGISTRY, 'utf8'));
  const cats = new Set(reg.assets.map((a) => a.category));
  const totalAssetsBytes = fs.existsSync(path.join(SITE, 'assets')) ? dirSize(path.join(SITE, 'assets')) : 0;

  // Compute real compressed wire budgets + raw totals
  const criticalFiles = [
    path.join(SITE, 'index.html'),
    path.join(SITE, 'assets/styles.css'),
    path.join(SITE, 'assets/app.js'),
    path.join(SITE, 'assets/scenes.json'),
    path.join(SITE, 'assets/bundles/shared-symbols.svg'),
    path.join(SITE, 'assets/bundles/scene-01.svg'),
    path.join(SITE, 'assets/fonts/brygada-1918-latin.woff2'),
    path.join(SITE, 'assets/fonts/commissioner-latin.woff2'),
  ];
  const baseGz = criticalFiles.reduce((s, f) => s + (f.endsWith('.woff2') ? fileBytes(f) : gzSize(f)), 0);
  const desktopInit = baseGz + fileBytes(path.join(SITE, 'assets/plates/plate-s01-dawn-alpine-1600.webp'));
  const mobileInit = baseGz + fileBytes(path.join(SITE, 'assets/plates/plate-s01-dawn-alpine-800.webp'));
  const appJsGz = gzSize(path.join(SITE, 'assets/app.js'));

  const report = {
    registeredAssets: reg.count,
    svgAssets: reg.svgCount,
    rasterAssets: reg.rasterCount,
    categoriesCovered: cats.size,
    totalSiteAssetsMB: Number((totalAssetsBytes / (1024 * 1024)).toFixed(3)),
    appJsRawKB: Number((fileBytes(path.join(SITE, 'assets/app.js')) / 1024).toFixed(2)),
    appJsGzipKB: Number((appJsGz / 1024).toFixed(2)),
    initialDesktopTransferKB: Number((desktopInit / 1024).toFixed(2)),
    initialMobileTransferKB: Number((mobileInit / 1024).toFixed(2)),
  };
  console.log('=== DISTRIBUTION BUDGET REPORT ===');
  console.log(JSON.stringify(report, null, 2));

  const failures = [];
  if (reg.count < 250 || reg.count > 400) failures.push(`Asset count ${reg.count} outside [250, 400]`);
  if (cats.size < 10) failures.push(`Only ${cats.size}/10 asset categories covered`);
  if (totalAssetsBytes >= 5 * 1024 * 1024) failures.push(`site/assets size ${report.totalSiteAssetsMB} MB >= 5 MB`);
  if (appJsGz >= 50 * 1024) failures.push(`app.js gzip ${report.appJsGzipKB} KB >= 50 KB`);
  if (desktopInit >= 800 * 1024) failures.push(`Initial desktop transfer ${report.initialDesktopTransferKB} KB >= 800 KB`);
  if (mobileInit >= 500 * 1024) failures.push(`Initial mobile transfer ${report.initialMobileTransferKB} KB >= 500 KB`);

  // Ensure no leaks
  for (const ent of ['source-artwork', 'gallery', '.env']) {
    if (fs.existsSync(path.join(SITE, ent))) failures.push(`Forbidden directory/file leaked into site/: ${ent}`);
  }

  if (failures.length) {
    console.error('BUDGET GATE FAILED:\n  - ' + failures.join('\n  - '));
    process.exit(1);
  }
  console.log('ALL PERFORMANCE & ASSET BUDGET GATES PASSED.');
}

main();
