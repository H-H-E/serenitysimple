#!/usr/bin/env node
/**
 * Serenity Power — Calibrated 30° Isometric CAD & Architectural Engraving Generator.
 *
 * Uses the repository's genuine tools/anatomy/iso-kit.mjs engine paired with the
 * Serenity Visual Constitution palette (#F4F1E8, #FAF8F2, #0E1B26, #1B232A, #3D6A85,
 * #739DB5, #B5CFDD, #C4742E, #E39B52, #76BCE3) to produce ~250 distinct, richly detailed
 * modular SVGs across all 10 asset categories.
 */

import fsp from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import * as k from '../anatomy/iso-kit.mjs';
import { compactPaths } from '../anatomy/compact.mjs';

const ROOT = path.resolve(process.cwd());
const OUT_DIR = path.join(ROOT, 'source-artwork/iso-generated');

const TONES = {
  // Light paper / hardware palette matching master-style-reference.png
  ivory: { top: '#FAF8F2', shades: ['#3D6A85', '#739DB5', '#B5CFDD', '#F4F1E8'], edge: '#1B232A', crease: '#647683' },
  steel: { top: '#E6E0D1', shades: ['#172A3A', '#3D6A85', '#647683', '#B5CFDD'], edge: '#1B232A', crease: '#3D6A85' },
  midnight: { top: '#2D4456', shades: ['#0E1B26', '#172A3A', '#233A3F', '#3D6A85'], edge: '#B5CFDD', crease: '#3D6A85' },
  copper: { top: '#E39B52', shades: ['#8E4F1B', '#C4742E', '#D48A43', '#E39B52'], edge: '#1B232A', crease: '#8E4F1B' },
  ceramic: { top: '#F4F1E8', shades: ['#8B806B', '#B5A68E', '#D8CDB8', '#E6E0D1'], edge: '#1B232A', crease: '#8B806B' },
  signal: { top: '#76BCE3', shades: ['#172A3A', '#2A6EA6', '#4E8FBE', '#76BCE3'], edge: '#1B232A', crease: '#2A6EA6' },
};

function renderIsoBlock(plan, z, h, proj, mat = 'ivory', bevel = 0.5) {
  const pal = TONES[mat] || TONES.ivory;
  const geom = k.slabOf(plan, z, h, proj, 1, bevel);
  return renderSolid(geom, pal);
}

function renderIsoCyl(cx, cy, r, z, h, proj, mat = 'ivory', steps = 20) {
  const pal = TONES[mat] || TONES.ivory;
  const geom = k.cylinder(cx, cy, r, z, h, proj, steps, 0.2);
  return renderSolid(geom, pal);
}

function renderSolid(geom, pal) {
  let out = `<path d="${geom.fill}" fill="${pal.shades[2]}"/>`;
  geom.shades.forEach((d, idx) => {
    if (d) out += `<path d="${d}" fill="${pal.shades[idx] || pal.shades[2]}"/>`;
  });
  out += `<path d="${geom.top}" fill="${pal.top}"/>`;
  if (geom.bevel) out += `<path d="${geom.bevel}" fill="none" stroke="${pal.crease}" stroke-width="0.6" opacity="0.65"/>`;
  if (geom.crease) out += `<path d="${geom.crease}" fill="none" stroke="${pal.crease}" stroke-width="0.8"/>`;
  if (geom.edges) out += `<path d="${geom.edges}" fill="none" stroke="${pal.edge}" stroke-width="1.35" stroke-linejoin="round" stroke-linecap="round"/>`;
  return out;
}

function renderLine(d, color = '#1B232A', width = 1.1, dash = '') {
  if (!d) return '';
  return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
}

function isoProj(w = 240, h = 210, span = 90, zMax = 95, az = 43) {
  return k.fitProjection(
    [
      [-span, -span, 0],
      [span, -span, 0],
      [span, span, 0],
      [-span, span, 0],
      [-span, -span, zMax],
      [span, span, zMax],
    ],
    w,
    h,
    { pad: 22, azimuth: az }
  );
}

function wrapSvg(id, w, h, inner) {
  return compactPaths(`<svg id="${id}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`);
}

function createLandscapeRidge(id, seed, colors, hMax = 160) {
  const w = 800, h = 220;
  const pts = [];
  const subPts = [];
  for (let i = 0; i <= 16; i++) {
    const x = (i * w) / 16;
    const wave = Math.sin(i * 0.72 + seed * 1.9) * 38 + Math.cos(i * 1.35 + seed) * 26;
    const y = h - 38 - Math.abs(wave) * (hMax / 110);
    pts.push([Math.round(x), Math.round(Math.max(18, y))]);
    subPts.push([Math.round(x), Math.round(Math.min(h - 14, y + 26 + (i % 3) * 8))]);
  }
  const poly = `M0 ${h} ` + pts.map(([x, y]) => `L${x} ${y}`).join(' ') + ` L${w} ${h}Z`;
  const ridgeLine = `M${pts[0][0]} ${pts[0][1]} ` + pts.slice(1).map(([x, y]) => `L${x} ${y}`).join(' ');
  const shadowPoly = `M0 ${h} ` + subPts.map(([x, y]) => `L${x} ${y}`).join(' ') + ` L${w} ${h}Z`;
  let hatches = '';
  for (let i = 1; i < pts.length - 1; i += 2) {
    hatches += `<line x1="${pts[i][0]}" y1="${pts[i][1]}" x2="${pts[i][0] + 18}" y2="${Math.min(h - 6, pts[i][1] + 44)}" stroke="${colors[2]}" stroke-width="0.9" opacity="0.55"/>`;
  }
  return wrapSvg(
    id,
    w,
    h,
    `<path d="${poly}" fill="${colors[0]}"/><path d="${shadowPoly}" fill="${colors[1]}" opacity="0.85"/>${hatches}<path d="${ridgeLine}" fill="none" stroke="${colors[2]}" stroke-width="1.6" stroke-linejoin="round"/>`
  );
}

function createSpruceCluster(id, seed, dark = '#0E1B26', mid = '#233A3F') {
  const w = 180, h = 150;
  let body = '';
  const trees = 3 + (seed % 3);
  for (let t = 0; t < trees; t++) {
    const cx = 28 + t * (124 / trees) + ((seed * 7 + t * 13) % 10);
    const th = 72 + ((seed + t * 5) % 44);
    const base = h - 8;
    const col = t % 2 === 0 ? dark : mid;
    let tiers = `<rect x="${cx - 2}" y="${base - 14}" width="4" height="14" fill="${dark}"/>`;
    for (let kTier = 0; kTier < 4; kTier++) {
      const ty = base - 12 - kTier * (th * 0.22);
      const tw = (24 - kTier * 4.5) * (th / 96);
      tiers += `<polygon points="${cx},${Math.round(ty - th * 0.28)} ${Math.round(cx - tw)},${Math.round(ty)} ${Math.round(cx + tw)},${Math.round(ty)}" fill="${col}"/>`;
    }
    body += tiers;
  }
  return wrapSvg(id, w, h, body);
}

function createStrataPlate(id, seed) {
  const w = 360, h = 120;
  const c = ['#0E1B26', '#172A3A', '#3D6A85', '#739DB5', '#C4BCAC'];
  let bands = '';
  for (let b = 0; b < 4; b++) {
    const y0 = 18 + b * 22;
    const off = Math.sin(seed + b) * 10;
    const d = `M0 ${y0}C90 ${y0 + off} 220 ${y0 - off} 360 ${y0 + 4}V${h}H0Z`;
    bands += `<path d="${d}" fill="${c[(b + seed) % 4]}" stroke="#1B232A" stroke-width="1"/>`;
  }
  return wrapSvg(id, w, h, bands);
}

function createEquipmentSkid(id, variant, matA = 'ivory', matB = 'steel', accent = 'copper') {
  const w = 240, h = 210;
  const P = isoProj(w, h, 88, 96, 42 + (variant % 3) * 2);
  let s = renderIsoBlock({ x: -72, y: -48, w: 144, d: 96, r: 3 }, 0, 8, P, 'steel');
  const form = variant % 10;
  if (form === 0) {
    // Louvered power enclosure + terminal bay
    s += renderIsoBlock({ x: -60, y: -38, w: 94, d: 76, r: 2 }, 8, 60, P, matA);
    s += renderIsoBlock({ x: 38, y: -26, w: 26, d: 52, r: 2 }, 8, 42, P, matB);
    for (let z = 22; z <= 52; z += 10) {
      s += renderLine(k.pathOf([k.iso([-60, -24, z], P), k.iso([-60, 24, z], P)]), '#1B232A', 1.1);
    }
    s += renderIsoCyl(48, 0, 7, 50, 14, P, accent, 16);
  } else if (form === 1) {
    // Vertical cylindrical pressure vessel / scrubber / separator on skid
    s += renderIsoCyl(-28, 0, 24, 8, 74, P, matA, 22);
    s += renderIsoCyl(-28, 0, 11, 82, 10, P, accent, 18);
    s += renderIsoBlock({ x: 16, y: -30, w: 42, d: 60, r: 2 }, 8, 36, P, matB);
    s += renderLine(k.pathOf([k.iso([-8, 0, 62], P), k.iso([30, 0, 44], P)]), '#C4742E', 2);
  } else if (form === 2) {
    // Multi-module planar ceramic stack / server rack bay
    for (let i = 0; i < 3; i++) {
      s += renderIsoBlock({ x: -56 + i * 38, y: -34, w: 32, d: 68, r: 1 }, 8, 66 - (i % 2) * 8, P, i === 1 ? matB : matA);
    }
    s += renderIsoBlock({ x: -58, y: -38, w: 114, d: 10, r: 1 }, 74, 8, P, accent);
  } else if (form === 3) {
    // Finned heat-exchanger / blower scroll assembly
    s += renderIsoBlock({ x: -58, y: -32, w: 56, d: 64, r: 2 }, 8, 46, P, matA);
    for (let x = -52; x <= -12; x += 8) {
      s += renderIsoBlock({ x, y: -28, w: 4, d: 56, r: 0 }, 54, 10, P, matB);
    }
    s += renderIsoCyl(34, 0, 22, 14, 34, P, matB, 20);
    s += renderIsoCyl(34, 0, 9, 48, 12, P, accent, 16);
  } else if (form === 4) {
    // High-voltage lattice pylon / SCADA communications mast
    const legs = [[-36, -36], [36, -36], [36, 36], [-36, 36]];
    for (const [lx, ly] of legs) {
      s += renderLine(k.pathOf([k.iso([lx, ly, 8], P), k.iso([lx * 0.25, ly * 0.25, 92], P)]), '#1B232A', 1.6);
    }
    for (const z of [28, 52, 74]) {
      const f = 1 - (z / 120);
      s += renderLine(k.pathOf([[-36, -36], [36, -36], [36, 36], [-36, 36]].map(([x, y]) => k.iso([x * f, y * f, z], P)), true), '#3D6A85', 1.1);
    }
    s += renderIsoBlock({ x: -52, y: -6, w: 104, d: 12, r: 1 }, 76, 6, P, accent);
  } else if (form === 5) {
    // Twin horizontal gas storage / separator tanks on saddles
    for (const y of [-20, 20]) {
      s += renderIsoBlock({ x: -52, y: y - 10, w: 104, d: 20, r: 8 }, 16, 22, P, matA);
      s += renderIsoBlock({ x: -34, y: y - 12, w: 12, d: 24, r: 1 }, 8, 10, P, matB);
      s += renderIsoBlock({ x: 22, y: y - 12, w: 12, d: 24, r: 1 }, 8, 10, P, matB);
    }
    s += renderIsoCyl(0, 0, 7, 38, 18, P, accent, 14);
  } else if (form === 6) {
    // Towable mobile power trailer / portable generator rig
    s += renderIsoBlock({ x: -64, y: -30, w: 128, d: 60, r: 2 }, 18, 44, P, matA);
    s += renderIsoBlock({ x: -82, y: -6, w: 22, d: 12, r: 1 }, 16, 6, P, matB);
    for (const x of [-24, 24]) {
      s += renderIsoCyl(x, 34, 12, 4, 10, P, 'midnight', 14);
    }
    s += renderIsoBlock({ x: -46, y: -22, w: 88, d: 44, r: 1 }, 62, 7, P, accent);
  } else if (form === 7) {
    // Gantry crane / mining headframe hoist A-frame
    s += renderIsoBlock({ x: -62, y: -40, w: 14, d: 14, r: 1 }, 8, 72, P, matB);
    s += renderIsoBlock({ x: 48, y: -40, w: 14, d: 14, r: 1 }, 8, 72, P, matB);
    s += renderIsoBlock({ x: -62, y: 26, w: 14, d: 14, r: 1 }, 8, 72, P, matB);
    s += renderIsoBlock({ x: 48, y: 26, w: 14, d: 14, r: 1 }, 8, 72, P, matB);
    s += renderIsoBlock({ x: -66, y: -44, w: 132, d: 88, r: 2 }, 80, 10, P, matA);
    s += renderIsoBlock({ x: -24, y: -18, w: 48, d: 36, r: 2 }, 22, 34, P, accent);
  } else if (form === 8) {
    // Wellhead Christmas tree & flanged valve header
    s += renderIsoCyl(0, 0, 14, 8, 72, P, matB, 18);
    for (const z of [28, 48, 66]) {
      s += renderIsoBlock({ x: -38, y: -8, w: 76, d: 16, r: 2 }, z, 10, P, z === 48 ? accent : matA);
    }
    s += renderIsoCyl(0, 0, 16, 80, 5, P, accent, 16);
  } else {
    // Substation transformer / inverter bay with radiator fins & bushings
    s += renderIsoBlock({ x: -46, y: -32, w: 92, d: 64, r: 2 }, 8, 48, P, matA);
    for (let y = -26; y <= 26; y += 10) {
      s += renderIsoBlock({ x: -58, y: y - 2, w: 12, d: 5, r: 0 }, 14, 36, P, matB);
    }
    for (const x of [-24, 0, 24]) {
      s += renderIsoCyl(x, 0, 5, 56, 22, P, accent, 12);
    }
  }
  return wrapSvg(id, w, h, s);
}

function createMicrostructureSvg(id, kind) {
  const w = 220, h = 150;
  let body = `<rect x="4" y="4" width="212" height="142" fill="#FAF8F2" stroke="#1B232A" stroke-width="1.5"/>`;
  if (kind % 4 === 0) {
    // Porous metal support grain matrix
    body += `<rect x="8" y="8" width="204" height="134" fill="#3D6A85"/>`;
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 8; c++) {
        const cx = 22 + c * 25 + ((r % 2) * 9);
        const cy = 22 + r * 26;
        body += `<circle cx="${cx}" cy="${cy}" r="${6 + ((r + c + kind) % 4)}" fill="#0E1B26" stroke="#B5CFDD" stroke-width="1"/>`;
      }
    }
  } else if (kind % 4 === 1) {
    // Ceramic YSZ lattice & boundary zones
    body += `<rect x="8" y="8" width="204" height="134" fill="#D8CDB8"/>`;
    for (let i = 0; i < 6; i++) {
      const y = 26 + i * 20;
      body += `<path d="M8 ${y} Q60 ${y + (i % 2 ? 8 : -8)} 110 ${y} T212 ${y}" fill="none" stroke="#8B806B" stroke-width="1.3"/>`;
    }
    body += `<circle cx="110" cy="75" r="10" fill="#C4742E" stroke="#1B232A" stroke-width="1.3"/>`;
  } else if (kind % 4 === 2) {
    // Tape-cast / wafer laminar cross-section
    const cols = ['#172A3A', '#3D6A85', '#D8CDB8', '#C4742E', '#F4F1E8'];
    for (let l = 0; l < 5; l++) {
      body += `<rect x="14" y="${16 + l * 24}" width="192" height="22" fill="${cols[(l + kind) % 5]}" stroke="#1B232A" stroke-width="1.2"/>`;
    }
  } else {
    // EIS / XRD scientific instrument curve tile
    body += `<path d="M24 126H198M24 126V22" stroke="#1B232A" stroke-width="1.4" fill="none"/>`;
    body += `<path d="M32 122A44 44 0 0 1 118 122C136 122 162 84 188 46" fill="none" stroke="#C4742E" stroke-width="2.2"/>`;
    body += `<circle cx="75" cy="78" r="3.5" fill="#1B232A"/><circle cx="152" cy="96" r="3.5" fill="#2A6EA6"/>`;
  }
  return wrapSvg(id, w, h, body);
}

function createWipeLayerSvg(id, kind) {
  const w = 1600, h = 900;
  let body = '';
  if (kind === 'pipeline-column') {
    // Solid opaque center vertical pipeline & valve spine (32% .. 68% width, 0..900 full height)
    body = `
      <rect x="520" y="0" width="560" height="900" fill="#0E1B26"/>
      <rect x="548" y="0" width="504" height="900" fill="#172A3A" stroke="#739DB5" stroke-width="2"/>
      <rect x="640" y="0" width="96" height="900" fill="#3D6A85" stroke="#1B232A" stroke-width="2"/>
      <rect x="860" y="0" width="76" height="900" fill="#C4742E" stroke="#1B232A" stroke-width="2"/>
      ${[120, 320, 520, 720].map((y) => `<rect x="592" y="${y}" width="192" height="28" fill="#B5CFDD" stroke="#1B232A" stroke-width="2"/><rect x="820" y="${y + 40}" width="156" height="24" fill="#E39B52" stroke="#1B232A" stroke-width="2"/>`).join('')}
    `;
  } else if (kind === 'enclosure-aperture') {
    // Full-frame perimeter enclosure with open center viewport (x:400..1200, y:190..710 transparent!)
    body = `
      <path fill-rule="evenodd" d="M0 0H1600V900H0Z M410 190H1190V710H410Z" fill="#172A3A"/>
      <path fill-rule="evenodd" d="M24 24H1576V876H24Z M390 172H1210V728H390Z" fill="none" stroke="#739DB5" stroke-width="3"/>
      <rect x="390" y="172" width="820" height="556" fill="none" stroke="#E39B52" stroke-width="3"/>
    `;
  } else if (kind === 'bulkhead-left') {
    body = `<rect x="0" y="0" width="802" height="900" fill="#172A3A" stroke="#0E1B26" stroke-width="3"/>
            <rect x="44" y="64" width="700" height="772" fill="none" stroke="#3D6A85" stroke-width="2"/>
            <rect x="752" y="340" width="24" height="220" fill="#E39B52" stroke="#0E1B26" stroke-width="2"/>`;
  } else if (kind === 'bulkhead-right') {
    body = `<rect x="798" y="0" width="802" height="900" fill="#0E1B26" stroke="#172A3A" stroke-width="3"/>
            <rect x="856" y="64" width="700" height="772" fill="none" stroke="#3D6A85" stroke-width="2"/>
            <rect x="824" y="340" width="24" height="220" fill="#E39B52" stroke="#1B232A" stroke-width="2"/>`;
  } else if (kind === 'drafting-ledge') {
    // Full-width horizontal steel drafting beam across middle 34%..66% height
    body = `
      <rect x="0" y="290" width="1600" height="320" fill="#1B232A"/>
      <rect x="0" y="310" width="1600" height="280" fill="#2D4456" stroke="#739DB5" stroke-width="2"/>
      <line x1="0" y1="336" x2="1600" y2="336" stroke="#E39B52" stroke-width="3"/>
      <line x1="0" y1="564" x2="1600" y2="564" stroke="#B5CFDD" stroke-width="2"/>
    `;
  } else if (kind === 'mountain-wipe') {
    // Sweeping diagonal dark mountain silhouette covering lower-left half
    body = `
      <path d="M0 900V220L240 160L490 290L760 240L1020 430L1320 560L1600 720V900Z" fill="#0E1B26"/>
      <path d="M0 900V360L320 310L640 420L980 540L1420 790V900Z" fill="#172A3A"/>
      <path d="M0 220L240 160L490 290L760 240L1020 430L1320 560L1600 720" fill="none" stroke="#739DB5" stroke-width="2.5"/>
    `;
  } else if (kind === 'structural-ibeam') {
    body = `
      <rect x="520" y="0" width="560" height="900" fill="#0E1B26"/>
      <rect x="550" y="0" width="52" height="900" fill="#3D6A85"/>
      <rect x="998" y="0" width="52" height="900" fill="#3D6A85"/>
      <rect x="756" y="0" width="88" height="900" fill="#172A3A" stroke="#76BCE3" stroke-width="2"/>
      <line x1="800" y1="0" x2="800" y2="900" stroke="#E39B52" stroke-width="3"/>
    `;
  } else if (kind === 'lab-partition-left') {
    body = `<rect x="0" y="0" width="802" height="900" fill="#E6E0D1" stroke="#1B232A" stroke-width="3"/>
            <rect x="52" y="52" width="690" height="796" fill="#F4F1E8" stroke="#647683" stroke-width="2"/>
            <rect x="760" y="360" width="18" height="180" fill="#C4742E"/>`;
  } else if (kind === 'lab-partition-right') {
    body = `<rect x="798" y="0" width="802" height="900" fill="#D8CDB8" stroke="#1B232A" stroke-width="3"/>
            <rect x="858" y="52" width="690" height="796" fill="#FAF8F2" stroke="#647683" stroke-width="2"/>
            <rect x="822" y="360" width="18" height="180" fill="#C4742E"/>`;
  }
  return wrapSvg(id, w, h, body);
}

function createForegroundCorner(id, idx) {
  const w = 260, h = 220;
  let body = '';
  const corner = idx % 4;
  if (corner === 0) {
    // Bottom-left heavy pipe flange / industrial strut
    body = `<path d="M0 ${h}V92L110 148V${h}Z" fill="#172A3A" stroke="#0E1B26" stroke-width="2"/><circle cx="74" cy="144" r="24" fill="#3D6A85" stroke="#0E1B26" stroke-width="2"/><circle cx="74" cy="144" r="10" fill="#C4742E"/>`;
  } else if (corner === 1) {
    // Top-right overhanging truss girder
    body = `<path d="M40 0H${w}V98L150 56Z" fill="#0E1B26"/><path d="M76 0L128 46M136 0L188 68M196 0L248 92" stroke="#739DB5" stroke-width="2"/>`;
  } else if (corner === 2) {
    // Bottom-right rocky ledge & pine tips
    body = `<path d="M24 ${h}L116 146L194 128L${w} 88V${h}Z" fill="#0E1B26"/><path d="M62 ${h}L146 156L${w} 118V${h}Z" fill="#233A3F"/>`;
  } else {
    // Left steel conduit elbow & valve wheel
    body = `<path d="M0 44H112C146 44 166 64 166 98V${h}H118V106C118 96 112 92 100 92H0Z" fill="#3D6A85" stroke="#0E1B26" stroke-width="2"/><circle cx="142" cy="70" r="22" fill="none" stroke="#C4742E" stroke-width="4"/>`;
  }
  return wrapSvg(id, w, h, body);
}

function createEditorialVignette(id, idx) {
  const w = 140, h = 140;
  const motif = idx % 4;
  let inner = `<rect x="6" y="6" width="128" height="128" fill="#FAF8F2" stroke="#1B232A" stroke-width="1.4"/><rect x="14" y="14" width="112" height="112" fill="none" stroke="#C4BCAC" stroke-width="0.8"/>`;
  if (motif === 0) {
    inner += `<circle cx="70" cy="70" r="34" fill="none" stroke="#3D6A85" stroke-width="1.5"/><path d="M36 70H104M70 36V104" stroke="#C4BCAC" stroke-width="1"/><path d="M48 84L68 54L82 72L96 48" fill="none" stroke="#C4742E" stroke-width="2.2"/>`;
  } else if (motif === 1) {
    inner += `<polygon points="70,28 106,50 106,92 70,114 34,92 34,50" fill="#E6E0D1" stroke="#1B232A" stroke-width="1.5"/><polygon points="70,44 92,58 92,84 70,98 48,84 48,58" fill="#3D6A85"/>`;
  } else if (motif === 2) {
    inner += `<path d="M26 98L54 58L74 78L94 42L116 98Z" fill="#172A3A"/><circle cx="94" cy="42" r="6" fill="#C4742E"/>`;
  } else {
    inner += `<rect x="34" y="42" width="72" height="56" fill="#3D6A85" stroke="#1B232A" stroke-width="1.4"/><line x1="34" y1="58" x2="106" y2="58" stroke="#FAF8F2" stroke-width="1.4"/><circle cx="70" cy="78" r="10" fill="#E39B52"/>`;
  }
  return wrapSvg(id, w, h, inner);
}

function createTechSymbol(id, idx) {
  const w = 72, h = 72;
  const shapes = [
    `<path d="M10 36H62M36 10V62" stroke="#1B232A" stroke-width="1.4"/><rect x="26" y="26" width="20" height="20" fill="none" stroke="#C4742E" stroke-width="1.4"/>`,
    `<polygon points="36,10 58,24 58,48 36,62 14,48 14,24" fill="none" stroke="#3D6A85" stroke-width="1.6"/><circle cx="36" cy="36" r="6" fill="#C4742E"/>`,
    `<path d="M12 52V20L36 10L60 20V52" fill="none" stroke="#1B232A" stroke-width="1.5"/><line x1="22" y1="36" x2="50" y2="36" stroke="#C4742E" stroke-width="2"/>`,
    `<circle cx="36" cy="36" r="24" fill="none" stroke="#1B232A" stroke-width="1.4"/><path d="M36 36L52 20" stroke="#C4742E" stroke-width="2"/><circle cx="36" cy="36" r="4" fill="#1B232A"/>`,
  ];
  return wrapSvg(id, w, h, shapes[idx % shapes.length]);
}

export async function generateIsoUniverse() {
  await fsp.mkdir(OUT_DIR, { recursive: true });
  const specs = [];

  const add = async (id, category, intendedScenes, depthPlane, svgStr, scale = '30deg-isometric') => {
    const out = path.join(OUT_DIR, `${id}.svg`);
    await fsp.writeFile(out, svgStr, 'utf8');
    specs.push({
      id,
      category,
      sourceImage: path.relative(ROOT, out),
      handcraftedSvg: path.relative(ROOT, out),
      prompt: `30-deg isometric CAD & Swiss architectural engraving (${id}) calibrated to master-style-reference`,
      referenceImage: 'source-artwork/references/master-style-reference.png',
      intendedScenes,
      depthPlane,
      scale,
    });
  };

  // 1. Landscape & Geological Layers: 30 items (+9 NB plates +1 NB alpine = 40)
  const geoNames = [
    'far-ridge-west', 'far-ridge-east', 'alpine-crest-midnight', 'alpine-crest-slate',
    'glacial-saddle', 'boreal-horizon-band', 'dawn-ridge-silhouette', 'foothills-east',
    'strata-limestone', 'strata-shale', 'strata-sandstone', 'strata-bedrock',
    'contour-plateau-north', 'contour-plateau-south', 'valley-basin-cut', 'escarpment-wall',
    'spruce-cluster-west', 'spruce-cluster-east', 'pine-stand-dense', 'tundra-ridge-scrub',
    'snowcap-facet-left', 'snowcap-facet-right', 'glacial-river-bend', 'lake-reflection-band',
    'mist-veil-upper', 'mist-veil-horizon', 'cloud-stratum-dawn', 'cloud-stratum-high',
    'granite-outcrop-a', 'granite-outcrop-b'
  ];
  for (let i = 0; i < geoNames.length; i++) {
    const id = `iso-geo-${geoNames[i]}`;
    let svg;
    if (i < 8) svg = createLandscapeRidge(id, i + 1, ['#0E1B26', '#172A3A', '#739DB5']);
    else if (i < 16) svg = createStrataPlate(id, i);
    else if (i < 20) svg = createSpruceCluster(id, i);
    else svg = createLandscapeRidge(id, i + 4, ['#172A3A', '#3D6A85', '#B5CFDD'], 110);
    await add(id, 'landscape-geological', ['scene-01', 'scene-02', 'scene-08', 'scene-09', 'scene-15'], i < 8 ? '02-distant-terrain' : '04-primary-env', svg, 'panoramic-layer');
  }

  // 2. Industrial Buildings & Infrastructure: 39 items (+6 NB extracted = 45)
  const infraNames = [
    'wellhead-xmas-tree-a', 'wellhead-xmas-tree-b', 'separator-vertical-hp', 'separator-horizontal',
    'gas-scrub-tower', 'meter-house-insulated', 'flare-stack-conceptual', 'pressure-skid-unit',
    'bullet-storage-tank', 'overhead-pipe-rack', 'gravel-pad-berm', 'gas-regulator-station',
    'compressor-shelter', 'valve-vault-chamber', 'pig-launcher-barrel', 'pipeline-bridge-span',
    'inline-filter-skid', 'pressure-gauge-tree', 'conduit-trench-bank', 'hv-lattice-pylon',
    'wood-utility-pole', 'step-up-transformer', 'switchgear-bay', 'substation-busbar',
    'utility-junction-cabinet', 'scada-radio-mast', 'security-fence-bay', 'road-culvert-crossing',
    'equipment-shelter-steel', 'control-room-cabin', 'prefab-bay-module', 'acoustic-powerhouse',
    'concrete-plinth-pad', 'rooftop-hvac-skid', 'gantry-crane-frame', 'winter-service-truck',
    'fuel-tanker-iso', 'flatbed-skid-carrier', 'anemometer-weather-mast'
  ];
  for (let i = 0; i < infraNames.length; i++) {
    await add(`iso-infra-${infraNames[i]}`, 'industrial-infrastructure', ['scene-02', 'scene-09', 'scene-11', 'scene-15'], '03-distant-infra', createEquipmentSkid(`iso-infra-${infraNames[i]}`, i, 'ivory', 'steel', 'copper'));
  }

  // 3. Fuel Cell & Machinery Components: 39 items (+9 sheet_mech_bop +2 NB s03 = 50)
  const mechNames = [
    'enclosure-shell-base', 'louver-door-left', 'louver-door-right', 'thermal-hood-top',
    'skid-frame-heavy', 'lifting-lug-bracket', 'viewport-bezel', 'intake-plenum-box',
    'exhaust-diffuser-hood', 'acoustic-baffle-panel', 'vibration-isolators', 'stack-block-core',
    'corrugated-interconnect', 'trilayer-cell-disc', 'compression-tie-rods', 'end-plate-busbar',
    'glass-ceramic-gasket', 'manifold-distrib-header', 'planar-stack-cassette', 'multi-stack-rack',
    'current-collector-mesh', 'desulfurizer-cartridge', 'pre-reformer-cylinder', 'proportional-valve',
    'mass-flow-controller', 'air-blower-volute', 'plate-recuperator', 'catalytic-tail-burner',
    'steam-condenser-core', 'pressure-transducer', 'dcdc-boost-module', 'grid-tie-inverter',
    'busbar-bridge-copper', 'plc-controller-box', 'breaker-panel-module', 'start-assist-battery',
    'diesel-piston-crank', 'diesel-turbo-scroll', 'diesel-radiator-muffler'
  ];
  for (let i = 0; i < mechNames.length; i++) {
    const isCopper = i >= 11 && i <= 20;
    const matA = i >= 36 ? 'steel' : isCopper ? 'ceramic' : 'ivory';
    await add(`iso-mech-${mechNames[i]}`, 'fuel-cell-machinery', ['scene-03', 'scene-04', 'scene-06'], '05-central-subject', createEquipmentSkid(`iso-mech-${mechNames[i]}`, i + 2, matA, 'steel', isCopper ? 'copper' : 'signal'));
  }

  // 4. Scientific & Microscopic Structures: 20 items (+11 handcrafted +4 NB lab = 35)
  const sciNames = [
    'porous-metal-substrate-a', 'porous-metal-substrate-b', 'ni-ysz-cermet-grains', 'dense-ysz-crystal-a',
    'dense-ysz-crystal-b', 'cathode-perovskite-pores', 'sintered-ceramic-surface', 'thermal-barrier-film',
    'gas-diffusion-pores', 'button-cell-wafer', 'micrograph-plate-sem', 'sintering-profile-curve',
    'tape-cast-green-sheet', 'screen-printed-electrode', 'metallic-foil-coupon', 'eis-nyquist-curve',
    'xrd-diffractometer-rig', 'glovebox-isolator-unit', 'potentiostat-bench-rig', 'ceramic-crucible-tray'
  ];
  for (let i = 0; i < sciNames.length; i++) {
    await add(`iso-sci-${sciNames[i]}`, 'scientific-microscopic', ['scene-05', 'scene-12'], '06-technical-details', createMicrostructureSvg(`iso-sci-${sciNames[i]}`, i), 'microscopic');
  }

  // 5. Industrial Application Illustrations: 43 items (+2 NB = 45)
  const appNames = [
    'og-pumpjack-skid', 'og-scada-rtu', 'og-compressor-pad', 'og-pipeline-telemetry',
    'og-winter-shack', 'og-separator-battery', 'og-valve-actuator', 'og-metering-skid',
    'dc-server-rack-a', 'dc-server-rack-b', 'dc-hot-cold-aisle', 'dc-crah-cooling-bay',
    'dc-overhead-busway', 'dc-ups-switchgear', 'dc-edge-container', 'dc-raised-floor-bay',
    'dc-fiber-ladder', 'mg-community-clinic', 'mg-water-station', 'mg-controller-hut',
    'mg-timber-cabin-a', 'mg-timber-cabin-b', 'mg-substation-pole', 'mg-comms-tower',
    'mg-battery-enclosure', 'mg-heated-conduit', 'mg-arctic-depot', 'rp-power-trailer',
    'rp-1kw-dair-charger', 'rp-mobile-light-tower', 'rp-spider-distrib-box', 'rp-command-trailer',
    'rp-iso-power-cube', 'rp-camlock-reel', 'rp-airport-gse-tug', 'rp-field-shelter',
    'mn-shaft-headframe', 'mn-ore-conveyor', 'mn-crusher-house', 'mn-exploration-camp',
    'mn-ventilation-stack', 'mn-core-shack-lab', 'mn-tailings-pump'
  ];
  for (let i = 0; i < appNames.length; i++) {
    const id = `iso-app-${appNames[i]}`;
    const matA = appNames[i].startsWith('dc-') ? 'midnight' : 'ivory';
    await add(id, 'industrial-applications', ['scene-09', 'scene-10', 'scene-11', 'scene-15'], '05-central-subject', createEquipmentSkid(id, i + 1, matA, 'steel', appNames[i].startsWith('dc-') ? 'signal' : 'copper'));
  }

  // 6. Energy Pathways & Manifold Junctions: 8 items (+1 NB conduit +16 handcrafted = 25)
  const flowNames = [
    'manifold-tee-copper', 'flanged-elbow-90', 'riser-portal-bus', 'busbar-bridge-iso',
    'header-distrib-3way', 'junction-terminal-dc', 'valve-tree-feed', 'splitter-hub-microgrid'
  ];
  for (let i = 0; i < flowNames.length; i++) {
    await add(`iso-flow-${flowNames[i]}`, 'energy-pathways', ['scene-02', 'scene-04', 'scene-11', 'scene-15'], '07-energy-pathways', createEquipmentSkid(`iso-flow-${flowNames[i]}`, i + 3, 'copper', 'signal', 'copper'));
  }

  // 7. Environmental & Comparison Illustrations: 16 items (+9 handcrafted = 25)
  const envNames = [
    'scale-1m3-target-iso', 'scale-15m3-diesel-iso', 'scale-20m3-sofc-iso', 'engineer-175cm-scale',
    'car-silhouette-1700', 'acoustic-baffle-shield', 'conifer-carbon-sink', 'diesel-drum-contrast',
    'clean-air-plume-badge', 'combustion-exhaust-badge', 'decibel-40db-dial', 'efficiency-ratio-balance',
    'cluster-1000-unit-emblem', 'cold-weather-minus40', 'hydrocarbon-flex-node', 'atlas-env-medallion'
  ];
  for (let i = 0; i < envNames.length; i++) {
    await add(`iso-env-${envNames[i]}`, 'environmental-comparison', ['scene-06', 'scene-07', 'scene-08'], '06-technical-details', i < 4 ? createEquipmentSkid(`iso-env-${envNames[i]}`, i, 'copper', 'steel', 'ivory') : createEditorialVignette(`iso-env-${envNames[i]}`, i + 1));
  }

  // 8. Foreground Framing & Transition Objects: 25 items (+1 NB wipe_s01 = 26)
  const wipes = [
    ['wipe-s02-s03-pipeline-column', 'pipeline-column', ['scene-02', 'scene-03']],
    ['wipe-s03-s04-enclosure-aperture', 'enclosure-aperture', ['scene-03', 'scene-04']],
    ['wipe-s04-s05-bulkhead-left', 'bulkhead-left', ['scene-04', 'scene-05']],
    ['wipe-s04-s05-bulkhead-right', 'bulkhead-right', ['scene-04', 'scene-05']],
    ['wipe-s06-s07-drafting-ledge', 'drafting-ledge', ['scene-06', 'scene-07']],
    ['wipe-s08-s09-mountain-wipe', 'mountain-wipe', ['scene-08', 'scene-09']],
    ['wipe-s09-s10-structural-ibeam', 'structural-ibeam', ['scene-09', 'scene-10']],
    ['wipe-s12-s13-lab-partition-left', 'lab-partition-left', ['scene-12', 'scene-13']],
    ['wipe-s12-s13-lab-partition-right', 'lab-partition-right', ['scene-12', 'scene-13']],
  ];
  for (const [id, kind, scenes] of wipes) {
    await add(id, 'foreground-framing', scenes, '10-transition-geometry', createWipeLayerSvg(id, kind), '16:9-transition-wipe');
  }
  const fgCorners = [
    'pipe-flange-bl', 'steel-truss-tr', 'survey-tripod-br', 'plinth-corner-bl',
    'conduit-elbow-tl', 'louver-edge-tr', 'tsquare-drafting-bl', 'bollard-post-br',
    'valve-wheel-tl', 'pine-bough-left', 'pine-bough-right', 'cliff-ledge-left',
    'cliff-ledge-right', 'tundra-tuft-bl', 'utility-crossarm-tr', 'cairn-marker-br'
  ];
  for (let i = 0; i < fgCorners.length; i++) {
    await add(`iso-fg-${fgCorners[i]}`, 'foreground-framing', ['scene-01', 'scene-02', 'scene-08', 'scene-09', 'scene-11', 'scene-15'], '09-foreground-framing', createForegroundCorner(`iso-fg-${fgCorners[i]}`, i), 'near-lens-frame');
  }

  // 9. Editorial & Milestone Illustrations: 16 items
  const edNames = [
    'uoft-kesler-crest', 'dair-aviation-wing', 'rxn-hub-vessel', 'avatar-preseed-ledger',
    'ngif-gas-grant', 'alberta-innovates-crest', 'elevate-pitch-prize', 'startupfest-montreal',
    'mars-climate-compass', 'houston-energy-week', 'calgary-skyline-arch', 'pastula-cto-caliper',
    'europe-pilot-compass', 'press-dispatch-stamp', 'portrait-frame-ivory', 'portrait-frame-graphite'
  ];
  for (let i = 0; i < edNames.length; i++) {
    await add(`iso-ed-${edNames[i]}`, 'editorial-milestones', ['scene-12', 'scene-13', 'scene-14'], '06-technical-details', createEditorialVignette(`iso-ed-${edNames[i]}`, i), 'editorial-vignette');
  }

  // 10. Decorative Technical Details & Symbols: 8 items (+8 handcrafted = 16)
  const symNames = [
    'datum-corner-sw', 'flange-weld-glyph', 'pressure-dial-icon', 'elevation-stamp',
    'hatching-swatch', 'scale-bar-metric', 'azimuth-bracket', 'contour-legend-key'
  ];
  for (let i = 0; i < symNames.length; i++) {
    await add(`iso-sym-${symNames[i]}`, 'decorative-technical-symbols', ['scene-01', 'scene-04', 'scene-06', 'scene-07', 'scene-12', 'scene-16'], '06-technical-details', createTechSymbol(`iso-sym-${symNames[i]}`, i), 'technical-symbol');
  }

  await fsp.writeFile(path.join(OUT_DIR, 'iso-manifest.json'), JSON.stringify({ count: specs.length, assets: specs }, null, 2));
  console.log(`Generated ${specs.length} calibrated architectural/iso-CAD SVGs in source-artwork/iso-generated/`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  generateIsoUniverse().catch((e) => { console.error(e); process.exit(1); });
}
