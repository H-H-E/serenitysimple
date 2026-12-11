#!/usr/bin/env node
/**
 * Serenity Power — Master Asset Build Orchestrator.
 *
 * 1. Ensures extracted Nano Banana sheets/regions & handcrafted + iso-CAD SVGs are fresh.
 * 2. Writes unified source-artwork/asset-manifest.json (~323 assets across all 10 categories).
 * 3. Runs vectorize.mjs across all entries to populate 18-field docs/asset-registry.json.
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { HANDCRAFTED_ASSETS } from './handcrafted-svgs.mjs';
import { generateIsoUniverse } from './generate-iso-universe.mjs';

const ROOT = path.resolve(process.cwd());
const MANIFEST_PATH = path.join(ROOT, 'source-artwork/asset-manifest.json');

async function main() {
  // 1. Run handcrafted + iso-CAD generators + Nano Banana extractors
  execFileSync('node', [path.join(ROOT, 'tools/pipeline/handcrafted-svgs.mjs')], { stdio: 'inherit' });
  await generateIsoUniverse();
  execFileSync('python3', [path.join(ROOT, 'tools/pipeline/extract_sheet.py'), '--src', 'source-artwork/sheets/sheet_mech_bop_gas.png', '--mode', 'sheet', '--cols', '3', '--rows', '3', '--out-dir', 'source-artwork/extracted', '--prefix', 'nb_mech_bop', '--bleed', '27,35,42'], { stdio: 'inherit' });
  execFileSync('python3', [path.join(ROOT, 'tools/pipeline/extract_sheet.py'), '--src', 'source-artwork/plates/wipe_s01_s02_ridge_frame.png', '--mode', 'single', '--out', 'source-artwork/extracted/wipe_s01_s02_ridge_frame.png', '--bleed', '14,27,38'], { stdio: 'inherit' });
  execFileSync('python3', [path.join(ROOT, 'tools/pipeline/extract_plate_regions.py')], { stdio: 'inherit' });

  const assets = [];

  // A. 9 Nano Banana full-bleed 16:9 panoramic base plates (landscape-geological)
  const nbPlates = [
    ['plate-s01-dawn-alpine', 'source-artwork/plates/plate_s01_dawn_alpine.png', ['scene-01'], 'Scene 1 remote Canadian dawn mountain horizon & monitoring outpost'],
    ['plate-s02-gas-pad-terrain', 'source-artwork/plates/plate_s02_gas_pad_terrain.png', ['scene-02'], 'Scene 2 remote boreal plateau with gas wellheads & separator manifold'],
    ['plate-s03-combustion-vs-sofc', 'source-artwork/plates/plate_s03_combustion_vs_sofc.png', ['scene-03'], 'Scene 3 technical diptych: reciprocating diesel engine vs SOFC housing'],
    ['plate-s08-environmental-valley', 'source-artwork/plates/plate_s08_environmental_valley.png', ['scene-08'], 'Scene 8 twilight-dawn Canadian mountain valley environmental atlas'],
    ['plate-s09-oilgas-basin', 'source-artwork/plates/plate_s09_oilgas_basin.png', ['scene-09'], 'Scene 9 remote northern Alberta sedimentary basin oil & gas pad'],
    ['plate-s10-datacenter-hall', 'source-artwork/plates/plate_s10_datacenter_hall.png', ['scene-10'], 'Scene 10 architectural cross-section of industrial data center hall & auxiliary power bay'],
    ['plate-s11-distributed-panorama', 'source-artwork/plates/plate_s11_distributed_panorama.png', ['scene-11'], 'Scene 11 northern industrial horizon linking microgrid substation & mine headframe'],
    ['plate-s12-research-lab', 'source-artwork/plates/plate_s12_research_lab.png', ['scene-12'], 'Scene 12 conceptual R&D laboratory with sintering tube furnace & button-cell rig'],
    ['plate-s15-continental-atlas', 'source-artwork/plates/plate_s15_continental_atlas.png', ['scene-15', 'scene-16'], 'Scene 15/16 interconnected Canadian continental topographic atlas at dawn'],
  ];
  for (const [id, src, scenes, prompt] of nbPlates) {
    assets.push({
      id,
      category: 'landscape-geological',
      sourceImage: src,
      prompt,
      referenceImage: 'source-artwork/references/master-style-reference.png',
      intendedScenes: scenes,
      depthPlane: '01-atmosphere',
      isFullPlate: true,
      maxWidth: 1600,
    });
  }

  // B. Nano Banana wipe_s01_s02_ridge_frame -> SVG (foreground-framing)
  assets.push({
    id: 'wipe-s01-s02-ridge-frame',
    category: 'foreground-framing',
    sourceImage: 'source-artwork/plates/wipe_s01_s02_ridge_frame.png',
    extractedPng: 'source-artwork/extracted/wipe_s01_s02_ridge_frame.png',
    prompt: 'Scene 1 near-lens alpine rock ridge & boreal pine silhouette',
    referenceImage: 'source-artwork/plates/plate_s01_dawn_alpine.png',
    intendedScenes: ['scene-01', 'scene-02'],
    depthPlane: '09-foreground-framing',
    maxColors: 6,
    speckle: 6,
    forceSvg: true,
    maxSvgBytes: 60000,
    maxSvgPaths: 450,
  });

  // C. 9 Nano Banana sheet_mech_bop_gas items -> SVGs (fuel-cell-machinery)
  const bopNames = [
    ['nb-mech-bop-01-enclosure', 'Compact louvered metal fuel-cell housing cabinet'],
    ['nb-mech-bop-02-scrubber', 'Cylindrical vertical gas desulfurization scrubber tank'],
    ['nb-mech-bop-03-regulator', 'Proportional gas regulator valve with pipe flanges'],
    ['nb-mech-bop-04-stack', 'Stacked planar ceramic solid oxide fuel cell module with tie rods'],
    ['nb-mech-bop-05-recuperator', 'Corrugated plate heat exchanger core'],
    ['nb-mech-bop-06-reformer', 'Compact catalytic pre-reformer cylinder'],
    ['nb-mech-bop-07-inverter', 'Industrial DC/DC power inverter cabinet with heatsink fins'],
    ['nb-mech-bop-08-blower', 'Industrial air intake blower scroll'],
    ['nb-mech-bop-09-manifold', 'Insulated gas manifold distribution header'],
  ];
  for (let i = 0; i < bopNames.length; i++) {
    const [id, prompt] = bopNames[i];
    assets.push({
      id,
      category: 'fuel-cell-machinery',
      sourceImage: 'source-artwork/sheets/sheet_mech_bop_gas.png',
      extractedPng: `source-artwork/extracted/nb_mech_bop_0${i + 1}.png`,
      prompt,
      referenceImage: 'source-artwork/references/master-style-reference.png',
      intendedScenes: ['scene-03', 'scene-04', 'scene-06'],
      depthPlane: '05-central-subject',
      maxColors: 7,
      forceSvg: true,
      maxSvgBytes: 35000,
      maxSvgPaths: 350,
    });
  }

  // D. 16 Nano Banana plate-extracted region SVGs across categories
  const regionDefs = [
    ['nb-ref-alpine-emblem', 'landscape-geological', 'source-artwork/references/master-style-reference.png', ['scene-01', 'scene-15'], '02-distant-terrain', 32000],
    ['nb-ref-sofc-powerhouse', 'industrial-applications', 'source-artwork/references/master-style-reference.png', ['scene-04', 'scene-10', 'scene-11'], '05-central-subject', 35000],
    ['nb-ref-conduit-matrix', 'energy-pathways', 'source-artwork/references/master-style-reference.png', ['scene-02', 'scene-04', 'scene-15'], '07-energy-pathways', 35000],
    ['nb-s03-diesel-cutaway', 'fuel-cell-machinery', 'source-artwork/plates/plate_s03_combustion_vs_sofc.png', ['scene-03'], '05-central-subject', 48000],
    ['nb-s03-sofc-housing-iso', 'fuel-cell-machinery', 'source-artwork/plates/plate_s03_combustion_vs_sofc.png', ['scene-03', 'scene-04'], '05-central-subject', 48000],
    ['nb-s02-twin-separators', 'industrial-infrastructure', 'source-artwork/plates/plate_s02_gas_pad_terrain.png', ['scene-02', 'scene-09'], '04-primary-env', 30000],
    ['nb-s02-meter-shelter', 'industrial-infrastructure', 'source-artwork/plates/plate_s02_gas_pad_terrain.png', ['scene-02', 'scene-09'], '04-primary-env', 28000],
    ['nb-s02-wellhead-tree', 'industrial-infrastructure', 'source-artwork/plates/plate_s02_gas_pad_terrain.png', ['scene-02', 'scene-09'], '04-primary-env', 28000],
    ['nb-s09-pumpjack-unit', 'industrial-infrastructure', 'source-artwork/plates/plate_s09_oilgas_basin.png', ['scene-09'], '05-central-subject', 35000],
    ['nb-s09-scada-tower', 'industrial-infrastructure', 'source-artwork/plates/plate_s09_oilgas_basin.png', ['scene-09', 'scene-11'], '03-distant-infra', 28000],
    ['nb-s11-mine-headframe', 'industrial-applications', 'source-artwork/plates/plate_s11_distributed_panorama.png', ['scene-11'], '04-primary-env', 35000],
    ['nb-s11-telecom-mast', 'industrial-infrastructure', 'source-artwork/plates/plate_s11_distributed_panorama.png', ['scene-11'], '03-distant-infra', 28000],
    ['nb-s12-tube-furnace', 'scientific-microscopic', 'source-artwork/plates/plate_s12_research_lab.png', ['scene-12'], '05-central-subject', 35000],
    ['nb-s12-cell-test-rig', 'scientific-microscopic', 'source-artwork/plates/plate_s12_research_lab.png', ['scene-12'], '05-central-subject', 35000],
    ['nb-s12-gas-cylinders', 'scientific-microscopic', 'source-artwork/plates/plate_s12_research_lab.png', ['scene-12'], '08-midground-objects', 28000],
    ['nb-s12-caliper-board', 'scientific-microscopic', 'source-artwork/plates/plate_s12_research_lab.png', ['scene-12'], '06-technical-details', 28000],
  ];
  for (const [id, category, srcPlate, scenes, depthPlane, maxSvg] of regionDefs) {
    assets.push({
      id,
      category,
      sourceImage: srcPlate,
      extractedPng: `source-artwork/extracted/${id}.png`,
      prompt: `Extracted architectural illustration module (${id}) from ${path.basename(srcPlate)}`,
      referenceImage: srcPlate,
      intendedScenes: scenes,
      depthPlane,
      maxColors: 7,
      speckle: 6,
      forceSvg: true,
      maxSvgBytes: maxSvg,
      maxSvgPaths: 420,
    });
  }

  // E. 44 handcrafted scientific/pathway/comparison/symbol SVGs
  const hcManifest = JSON.parse(await fsp.readFile(path.join(ROOT, 'source-artwork/handcrafted/handcrafted-manifest.json'), 'utf8'));
  assets.push(...hcManifest.assets);

  // F. 244 calibrated iso-CAD & architectural engraving SVGs
  const isoManifest = JSON.parse(await fsp.readFile(path.join(ROOT, 'source-artwork/iso-generated/iso-manifest.json'), 'utf8'));
  assets.push(...isoManifest.assets);

  await fsp.writeFile(MANIFEST_PATH, JSON.stringify({ count: assets.length, assets }, null, 2));
  console.log(`Wrote unified asset-manifest.json with ${assets.length} total assets.`);

  // 2. Run vectorize.mjs across entire manifest
  execFileSync('node', [path.join(ROOT, 'tools/pipeline/vectorize.mjs'), '--manifest', 'source-artwork/asset-manifest.json', '--force'], { stdio: 'inherit' });

  // Print category tally
  const reg = JSON.parse(await fsp.readFile(path.join(ROOT, 'docs/asset-registry.json'), 'utf8'));
  const byCat = {};
  for (const a of reg.assets) byCat[a.category] = (byCat[a.category] || 0) + 1;
  console.log('\n=== ASSET REGISTRY CATEGORY TOTALS ===');
  for (const [k, v] of Object.entries(byCat).sort()) {
    console.log(`  ${k.padEnd(32)} : ${v}`);
  }
  console.log(`TOTAL ASSETS: ${reg.count} (${reg.svgCount} SVG, ${reg.rasterCount} WebP)`);
}

main().catch((e) => { console.error(e); process.exit(1); });
