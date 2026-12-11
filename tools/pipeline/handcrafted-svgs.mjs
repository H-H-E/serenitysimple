#!/usr/bin/env node
/**
 * Serenity Power — Mathematically & Scientifically Engineered SVG Asset Generator.
 *
 * Produces precision-engineered SVGs for:
 *   - Brand emblem & Swiss drafting symbols (8)
 *   - Scientific SOFC electrochemistry & reactions (11)
 *   - Energy pathways & distinct flow primitives (16)
 *   - Exact-ratio volumetric & quantitative comparison instruments (9)
 * Total: 44 precision SVG assets registered cleanly in source-artwork/handcrafted/
 */

import fsp from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

const ROOT = path.resolve(process.cwd());
const HC_DIR = path.join(ROOT, 'source-artwork/handcrafted');

// Helper to draw an accurate 30-degree isometric cube centered at (cx, cy_bottom) with side length L
function isoCubePaths(cx, cyBot, L, fills, stroke = '#1B232A', sw = 1.5) {
  const cos30 = 0.8660254;
  const sin30 = 0.5;
  const dx = L * cos30;
  const dy = L * sin30;
  const B = [cx, cyBot];
  const R = [cx + dx, cyBot - dy];
  const Lf = [cx - dx, cyBot - dy];
  const T = [cx, cyBot - 2 * dy];
  const Bup = [cx, cyBot - L];
  const Rup = [cx + dx, cyBot - dy - L];
  const Lup = [cx - dx, cyBot - dy - L];
  const Tup = [cx, cyBot - 2 * dy - L];
  const pt = (p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`;
  return [
    `<polygon points="${pt(Tup)} ${pt(Rup)} ${pt(Bup)} ${pt(Lup)}" fill="${fills.top}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`,
    `<polygon points="${pt(Lup)} ${pt(Bup)} ${pt(B)} ${pt(Lf)}" fill="${fills.left}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`,
    `<polygon points="${pt(Bup)} ${pt(Rup)} ${pt(R)} ${pt(B)}" fill="${fills.right}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`,
  ].join('');
}

export const HANDCRAFTED_ASSETS = [
  // === 1. BRAND & TECHNICAL SYMBOLS (8) ===
  {
    id: 'sym-serenity-emblem',
    category: 'decorative-technical-symbols',
    intendedScenes: ['scene-01', 'scene-16'],
    depthPlane: '05-central-subject',
    scale: 'brand-vector',
    animationCapabilities: ['stroke-draw', 'opacity-fade'],
    svg: `<svg viewBox="0 0 180 46" xmlns="http://www.w3.org/2000/svg">
      <g transform="translate(-75.2, -1.6) scale(0.203)">
        <path d="M501.94,67.75c.84,0,1.68,0,2.54,0c15.01,.02,29.67,.95,44.52,3.25c1.11,.17,2.23,.34,3.38,.52c49.6,7.86,96.9,23.49,144.19,39.93c77.38,26.9,155.71,52.42,237.37,62.3c2,.24,3.99,.49,5.98,.75c38.37,4.7,78.79,5.03,117.08-.5c.59-.08,.59-.08,3.59-.49c38.62-5.35,76.04-16.06,111.41-32.51c.85-.39,1.69-.79,2.57-1.19c20.56-9.64,39.47-21.65,57.52-35.39c2.58-1.92,5.22-3.68,7.91-5.42c-1.52,4.87-4.31,8.06-7.62,11.81c-.57,.65-1.14,1.3-1.73,1.96C1220.61,124.07,1210,134.79,1198,144c-.5,.4-.5,.4-3.04,2.41C1118.55,206.8,1015.06,224.69,920,215c-1.24-.12-2.49-.25-3.77-.37c-81.06-8.3-160-33.16-236.72-64.55c-4.76-1.95-7.94-3.26-11.12-4.56C492.44,73.32,492.44,73.32,427.8,98.87c-17.06,7.29-30.09,19.36-39.8,35.13c-1.38-4.15,.23-6.7,1.94-10.5c.31-.71,.63-1.43,.96-2.16c2.94-6.4,6.67-11.88,11.1-17.34c.76-1.03,1.53-2.06,2.31-3.12c25.04-26.79,62.67-33.1,97.63-33.13Z" fill="#739DB5"/>
        <path d="M1250,10c1.14,3.43,.94,3.78-.52,6.89c-.36,.76-.71,1.53-1.08,2.32c-.4,.82-.8,1.63-1.21,2.48c-.41,.84-.82,1.69-1.24,2.56C1239.65,37.06,1231.9,48.84,1223,60c-.4,.5-.4,.5-2.41,3.03c-11.6,14.28-24.75,27.11-39.59,37.97c-1.09,.82-2.19,1.65-3.28,2.47c-63.73,47.42-145.89,61.09-223.33,50.26C913.57,147.67,873.95,135.42,837,117c0-.33,0-.66,0-1c8.59,.66,16.96,2.2,25.42,3.78c86.51,16.08,175.45,20.31,260.4-13.04c21.37-8.84,40.43-18.7,58.18-30.74c5.47-3.83,10.77-7.86,16-12c.98-.77,1.96-1.54,2.97-2.33C1215.03,49.63,1229.02,36.1,1241,21c1.68-2.07,3.37-4.13,5.06-6.19c.38-.46,.38-.46,2.29-2.79c.54-.67,1.09-1.33,1.65-2.02Z" fill="#E39B52"/>
        <path d="M691.85,192.48c1.66,1.49,3.31,2.99,4.95,4.5c3,2.76,6.09,5.39,9.2,8.02c-.66,.33-1.32,.66-2,1c-1.78-.64-1.78-.64-4-1.75c-.85-.41-1.7-.83-2.57-1.26c-.95-.47-1.89-.94-2.87-1.43c-2.1-1.02-4.21-2.04-6.31-3.06c-1.16-.56-2.32-1.13-3.51-1.7C631.6,171.18,576.74,150.01,518,142c-1.18-.16-2.36-.33-3.58-.5c-34.82-4.61-70.49-3.4-105.42-.5c72.35-57.24,209.41-5.56,272.48,42.92c4.12,3.25,7.27,5.86,10.37,8.56Z" fill="#F4F1E8"/>
      </g>
    </svg>`,
  },
  {
    id: 'sym-serenity-wordmark',
    category: 'decorative-technical-symbols',
    intendedScenes: ['scene-01', 'scene-16'],
    depthPlane: '05-central-subject',
    scale: 'brand-lockup',
    svg: `<svg viewBox="0 0 360 118" xmlns="http://www.w3.org/2000/svg">
      <g transform="translate(12, 2) scale(0.203)">
        <path d="M501.94,67.75c.84,0,1.68,0,2.54,0c15.01,.02,29.67,.95,44.52,3.25c1.11,.17,2.23,.34,3.38,.52c49.6,7.86,96.9,23.49,144.19,39.93c77.38,26.9,155.71,52.42,237.37,62.3c2,.24,3.99,.49,5.98,.75c38.37,4.7,78.79,5.03,117.08-.5c.59-.08,.59-.08,3.59-.49c38.62-5.35,76.04-16.06,111.41-32.51c.85-.39,1.69-.79,2.57-1.19c20.56-9.64,39.47-21.65,57.52-35.39c2.58-1.92,5.22-3.68,7.91-5.42c-1.52,4.87-4.31,8.06-7.62,11.81c-.57,.65-1.14,1.3-1.73,1.96C1220.61,124.07,1210,134.79,1198,144c-.5,.4-.5,.4-3.04,2.41C1118.55,206.8,1015.06,224.69,920,215c-1.24-.12-2.49-.25-3.77-.37c-81.06-8.3-160-33.16-236.72-64.55c-4.76-1.95-7.94-3.26-11.12-4.56C492.44,73.32,492.44,73.32,427.8,98.87c-17.06,7.29-30.09,19.36-39.8,35.13c-1.38-4.15,.23-6.7,1.94-10.5c.31-.71,.63-1.43,.96-2.16c2.94-6.4,6.67-11.88,11.1-17.34c.76-1.03,1.53-2.06,2.31-3.12c25.04-26.79,62.67-33.1,97.63-33.13Z" fill="#76BCE3"/>
        <path d="M1250,10c1.14,3.43,.94,3.78-.52,6.89c-.36,.76-.71,1.53-1.08,2.32c-.4,.82-.8,1.63-1.21,2.48c-.41,.84-.82,1.69-1.24,2.56C1239.65,37.06,1231.9,48.84,1223,60c-.4,.5-.4,.5-2.41,3.03c-11.6,14.28-24.75,27.11-39.59,37.97c-1.09,.82-2.19,1.65-3.28,2.47c-63.73,47.42-145.89,61.09-223.33,50.26C913.57,147.67,873.95,135.42,837,117c0-.33,0-.66,0-1c8.59,.66,16.96,2.2,25.42,3.78c86.51,16.08,175.45,20.31,260.4-13.04c21.37-8.84,40.43-18.7,58.18-30.74c5.47-3.83,10.77-7.86,16-12c.98-.77,1.96-1.54,2.97-2.33C1215.03,49.63,1229.02,36.1,1241,21c1.68-2.07,3.37-4.13,5.06-6.19c.38-.46,.38-.46,2.29-2.79c.54-.67,1.09-1.33,1.65-2.02Z" fill="#E39B52"/>
        <path d="M691.85,192.48c1.66,1.49,3.31,2.99,4.95,4.5c3,2.76,6.09,5.39,9.2,8.02c-.66,.33-1.32,.66-2,1c-1.78-.64-1.78-.64-4-1.75c-.85-.41-1.7-.83-2.57-1.26c-.95-.47-1.89-.94-2.87-1.43c-2.1-1.02-4.21-2.04-6.31-3.06c-1.16-.56-2.32-1.13-3.51-1.7C631.6,171.18,576.74,150.01,518,142c-1.18-.16-2.36-.33-3.58-.5c-34.82-4.61-70.49-3.4-105.42-.5c72.35-57.24,209.41-5.56,272.48,42.92c4.12,3.25,7.27,5.86,10.37,8.56Z" fill="#F4F1E8"/>
      </g>
      <text x="180" y="80" text-anchor="middle" fill="#F4F1E8" font-family="Commissioner,sans-serif" font-weight="600" font-size="30" letter-spacing="11">SERENITY</text>
      <text x="180" y="105" text-anchor="middle" fill="#B5CFDD" font-family="Commissioner,sans-serif" font-weight="400" font-size="14" letter-spacing="9">POWER</text>
    </svg>`,
  },
  {
    id: 'sym-reg-crosshair',
    category: 'decorative-technical-symbols',
    intendedScenes: ['scene-01', 'scene-04', 'scene-07', 'scene-12'],
    depthPlane: '06-technical-details',
    svg: `<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
      <circle cx="24" cy="24" r="10" fill="none" stroke="#647683" stroke-width="0.9"/>
      <line x1="24" y1="4" x2="24" y2="44" stroke="#647683" stroke-width="0.9"/>
      <line x1="4" y1="24" x2="44" y2="24" stroke="#647683" stroke-width="0.9"/>
      <circle cx="24" cy="24" r="2.2" fill="#C4742E"/>
    </svg>`,
  },
  {
    id: 'sym-coord-grid',
    category: 'decorative-technical-symbols',
    intendedScenes: ['scene-04', 'scene-06', 'scene-07', 'scene-10', 'scene-12'],
    depthPlane: '04-primary-env',
    svg: `<svg viewBox="0 0 160 160" xmlns="http://www.w3.org/2000/svg">
      <path d="M0 40H160M0 80H160M0 120H160M40 0V160M80 0V160M120 0V160" stroke="#C4BCAC" stroke-width="0.6" stroke-dasharray="2 4" fill="none"/>
      <rect x="0" y="0" width="160" height="160" fill="none" stroke="#C4BCAC" stroke-width="0.75"/>
    </svg>`,
  },
  {
    id: 'sym-topo-tile',
    category: 'decorative-technical-symbols',
    intendedScenes: ['scene-01', 'scene-02', 'scene-08', 'scene-15', 'scene-16'],
    depthPlane: '02-distant-terrain',
    svg: `<svg viewBox="0 0 320 120" xmlns="http://www.w3.org/2000/svg">
      <path d="M0 36C60 12 110 56 175 34S270 18 320 42M0 64C64 40 122 84 185 60S275 46 320 70M0 92C70 68 130 110 195 88S280 74 320 98" fill="none" stroke="#3D6A85" stroke-width="0.9" opacity="0.55"/>
    </svg>`,
  },
  {
    id: 'sym-elev-ticks',
    category: 'decorative-technical-symbols',
    intendedScenes: ['scene-06', 'scene-07', 'scene-08'],
    depthPlane: '06-technical-details',
    svg: `<svg viewBox="0 0 240 24" xmlns="http://www.w3.org/2000/svg">
      <path d="M8 18H232M8 8V18M36 13V18M64 8V18M92 13V18M120 8V18M148 13V18M176 8V18M204 13V18M232 8V18" stroke="#647683" stroke-width="1" fill="none"/>
    </svg>`,
  },
  {
    id: 'sym-compass-datum',
    category: 'decorative-technical-symbols',
    intendedScenes: ['scene-01', 'scene-09', 'scene-15'],
    depthPlane: '06-technical-details',
    svg: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
      <circle cx="40" cy="40" r="28" fill="none" stroke="#3D6A85" stroke-width="1"/>
      <circle cx="40" cy="40" r="22" fill="none" stroke="#3D6A85" stroke-width="0.6" stroke-dasharray="2 3"/>
      <polygon points="40,8 46,40 40,34 34,40" fill="#C4742E"/>
      <polygon points="40,72 46,40 40,46 34,40" fill="#1B232A"/>
      <line x1="8" y1="40" x2="72" y2="40" stroke="#3D6A85" stroke-width="0.75"/>
    </svg>`,
  },
  {
    id: 'sym-status-pulse',
    category: 'decorative-technical-symbols',
    intendedScenes: ['scene-01', 'scene-09', 'scene-11', 'scene-12'],
    depthPlane: '07-energy-pathways',
    svg: `<svg viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg">
      <circle cx="18" cy="18" r="14" fill="none" stroke="#E39B52" stroke-width="1" opacity="0.35"/>
      <circle cx="18" cy="18" r="9" fill="none" stroke="#E39B52" stroke-width="1.2" opacity="0.65"/>
      <circle cx="18" cy="18" r="4" fill="#E39B52"/>
    </svg>`,
  },

  // === 2. SCIENTIFIC & MICROSCOPIC STRUCTURES (11) ===
  {
    id: 'sci-sofc-crosssection',
    category: 'scientific-microscopic',
    intendedScenes: ['scene-05'],
    depthPlane: '05-central-subject',
    scale: 'microscopic-cross-section',
    animationCapabilities: ['ion-migrate', 'electron-loop', 'gas-flow'],
    svg: `<svg viewBox="0 0 760 440" xmlns="http://www.w3.org/2000/svg">
      <!-- External Load Electron Circuit (STRICTLY EXTERNAL TO ELECTROLYTE) -->
      <path d="M180 86V38H580V86" fill="none" stroke="#76BCE3" stroke-width="2.4" stroke-linejoin="round"/>
      <rect x="334" y="20" width="92" height="36" rx="3" fill="#0E1B26" stroke="#76BCE3" stroke-width="1.8"/>
      <text x="380" y="42" text-anchor="middle" fill="#F4F1E8" font-family="Commissioner,sans-serif" font-size="11" font-weight="600">LOAD (e⁻)</text>
      <!-- Porous Metal Support Substrate -->
      <rect x="110" y="86" width="66" height="260" fill="#3D6A85" stroke="#B5CFDD" stroke-width="1.5"/>
      <g fill="#0E1B26" opacity="0.65"><circle cx="128" cy="120" r="5"/><circle cx="152" cy="146" r="6"/><circle cx="132" cy="182" r="5"/><circle cx="156" cy="218" r="5"/><circle cx="128" cy="256" r="6"/><circle cx="154" cy="292" r="5"/><circle cx="134" cy="322" r="4"/></g>
      <!-- Porous Anode (Ni-YSZ cermet) -->
      <rect x="176" y="86" width="118" height="260" fill="#233A3F" stroke="#E39B52" stroke-width="1.5"/>
      <!-- Dense Ceramic YSZ Electrolyte (O2- ion conductor ONLY, blocks electrons and gas mixing) -->
      <rect x="294" y="86" width="172" height="260" fill="#D8CDB8" stroke="#1B232A" stroke-width="1.8"/>
      <path d="M294 150H466M294 216H466M294 282H466" stroke="#B5A68E" stroke-width="0.9" stroke-dasharray="4 4"/>
      <!-- Porous Cathode -->
      <rect x="466" y="86" width="128" height="260" fill="#172A3A" stroke="#76BCE3" stroke-width="1.5"/>
      <!-- Oxygen Ion O2- Migration Pathways (Cathode -> Electrolyte -> Anode) -->
      <g stroke="#E39B52" stroke-width="2" fill="none">
        <path d="M492 146H268"/><polygon points="268,146 278,141 278,151" fill="#E39B52"/>
        <path d="M492 216H268"/><polygon points="268,216 278,211 278,221" fill="#E39B52"/>
        <path d="M492 286H268"/><polygon points="268,286 278,281 278,291" fill="#E39B52"/>
      </g>
      <circle cx="380" cy="146" r="14" fill="#0E1B26" stroke="#E39B52" stroke-width="1.4"/>
      <text x="380" y="150" text-anchor="middle" fill="#E39B52" font-family="Commissioner,sans-serif" font-size="11" font-weight="600">O²⁻</text>
      <circle cx="380" cy="216" r="14" fill="#0E1B26" stroke="#E39B52" stroke-width="1.4"/>
      <text x="380" y="220" text-anchor="middle" fill="#E39B52" font-family="Commissioner,sans-serif" font-size="11" font-weight="600">O²⁻</text>
      <circle cx="380" cy="286" r="14" fill="#0E1B26" stroke="#E39B52" stroke-width="1.4"/>
      <text x="380" y="290" text-anchor="middle" fill="#E39B52" font-family="Commissioner,sans-serif" font-size="11" font-weight="600">O²⁻</text>
      <!-- Gas Side Flow Channels -->
      <path d="M36 146H104M36 286H104" stroke="#E39B52" stroke-width="2.2" fill="none"/>
      <polygon points="104,146 94,141 94,151" fill="#E39B52"/>
      <polygon points="104,286 94,281 94,291" fill="#E39B52"/>
      <text x="34" y="132" fill="#E39B52" font-family="Commissioner,sans-serif" font-size="11" font-weight="600">H₂ / CH₄</text>
      <text x="34" y="272" fill="#B5CFDD" font-family="Commissioner,sans-serif" font-size="10">H₂O / CO₂</text>
      <!-- Air / O2 Side Flow -->
      <path d="M722 146H600M722 286H600" stroke="#76BCE3" stroke-width="2" fill="none"/>
      <polygon points="600,146 610,141 610,151" fill="#76BCE3"/>
      <polygon points="722,286 712,281 712,291" fill="#76BCE3"/>
      <text x="634" y="132" fill="#76BCE3" font-family="Commissioner,sans-serif" font-size="11" font-weight="600">O₂ (AIR)</text>
      <!-- Layer Labels -->
      <text x="143" y="372" text-anchor="middle" fill="#B5CFDD" font-family="Commissioner,sans-serif" font-size="10">METAL SUPPORT</text>
      <text x="235" y="372" text-anchor="middle" fill="#E39B52" font-family="Commissioner,sans-serif" font-size="10" font-weight="600">ANODE</text>
      <text x="380" y="372" text-anchor="middle" fill="#F4F1E8" font-family="Commissioner,sans-serif" font-size="10" font-weight="600">YSZ ELECTROLYTE</text>
      <text x="530" y="372" text-anchor="middle" fill="#76BCE3" font-family="Commissioner,sans-serif" font-size="10" font-weight="600">CATHODE</text>
    </svg>`,
  },
  {
    id: 'sci-reaction-cathode',
    category: 'scientific-microscopic',
    intendedScenes: ['scene-05'],
    depthPlane: '06-technical-details',
    svg: `<svg viewBox="0 0 280 76" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="2" width="276" height="72" rx="2" fill="#172A3A" stroke="#76BCE3" stroke-width="1.2"/>
      <text x="16" y="25" fill="#76BCE3" font-family="Commissioner,sans-serif" font-size="10" letter-spacing="1.4">CATHODE REDUCTION</text>
      <text x="16" y="54" fill="#F4F1E8" font-family="Brygada 1918,serif" font-size="21">O₂ + 4e⁻ → 2O²⁻</text>
    </svg>`,
  },
  {
    id: 'sci-reaction-anode-h2',
    category: 'scientific-microscopic',
    intendedScenes: ['scene-05'],
    depthPlane: '06-technical-details',
    svg: `<svg viewBox="0 0 280 76" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="2" width="276" height="72" rx="2" fill="#172A3A" stroke="#E39B52" stroke-width="1.2"/>
      <text x="16" y="25" fill="#E39B52" font-family="Commissioner,sans-serif" font-size="10" letter-spacing="1.4">ANODE OXIDATION (HYDROGEN)</text>
      <text x="16" y="54" fill="#F4F1E8" font-family="Brygada 1918,serif" font-size="20">H₂ + O²⁻ → H₂O + 2e⁻</text>
    </svg>`,
  },
  {
    id: 'sci-reaction-anode-ch4',
    category: 'scientific-microscopic',
    intendedScenes: ['scene-05'],
    depthPlane: '06-technical-details',
    svg: `<svg viewBox="0 0 320 76" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="2" width="316" height="72" rx="2" fill="#172A3A" stroke="#E39B52" stroke-width="1.2"/>
      <text x="16" y="25" fill="#E39B52" font-family="Commissioner,sans-serif" font-size="10" letter-spacing="1.4">ANODE OXIDATION (METHANE)</text>
      <text x="16" y="54" fill="#F4F1E8" font-family="Brygada 1918,serif" font-size="18.5">CH₄ + 4O²⁻ → CO₂ + 2H₂O + 8e⁻</text>
    </svg>`,
  },
  {
    id: 'sci-ion-lattice',
    category: 'scientific-microscopic',
    intendedScenes: ['scene-05'],
    depthPlane: '07-energy-pathways',
    svg: `<svg viewBox="0 0 180 90" xmlns="http://www.w3.org/2000/svg">
      <rect x="10" y="10" width="160" height="70" fill="#D8CDB8" stroke="#1B232A" stroke-width="1.5"/>
      <path d="M150 45H30" stroke="#C4742E" stroke-width="2.2" stroke-dasharray="6 4"/>
      <polygon points="30,45 42,39 42,51" fill="#C4742E"/>
      <circle cx="90" cy="45" r="11" fill="#0E1B26"/><text x="90" y="49" text-anchor="middle" fill="#E39B52" font-family="Commissioner,sans-serif" font-size="10">O²⁻</text>
    </svg>`,
  },
  {
    id: 'sci-electron-loop',
    category: 'scientific-microscopic',
    intendedScenes: ['scene-05', 'scene-04'],
    depthPlane: '07-energy-pathways',
    svg: `<svg viewBox="0 0 240 72" xmlns="http://www.w3.org/2000/svg">
      <path d="M16 58V16H224V58" fill="none" stroke="#76BCE3" stroke-width="2.4"/>
      <circle cx="72" cy="16" r="4" fill="#76BCE3"/>
      <circle cx="168" cy="16" r="4" fill="#76BCE3"/>
      <polygon points="128,16 116,10 116,22" fill="#76BCE3"/>
      <text x="120" y="44" text-anchor="middle" fill="#76BCE3" font-family="Commissioner,sans-serif" font-size="11">EXTERNAL CONDUCTOR e⁻</text>
    </svg>`,
  },
  {
    id: 'sci-gas-diffusion',
    category: 'scientific-microscopic',
    intendedScenes: ['scene-05', 'scene-02'],
    depthPlane: '07-energy-pathways',
    svg: `<svg viewBox="0 0 160 80" xmlns="http://www.w3.org/2000/svg">
      <path d="M10 22C42 22 48 16 78 24S124 30 148 22M10 56C46 54 62 66 94 54S128 48 148 56" fill="none" stroke="#C4742E" stroke-width="1.8" stroke-dasharray="5 3"/>
      <polygon points="150,22 140,18 140,26" fill="#C4742E"/><polygon points="150,56 140,52 140,60" fill="#C4742E"/>
    </svg>`,
  },
  {
    id: 'sci-exhaust-plume',
    category: 'scientific-microscopic',
    intendedScenes: ['scene-05', 'scene-08'],
    depthPlane: '06-technical-details',
    svg: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
      <path d="M36 106C36 82 54 74 54 50S38 26 42 12M64 106C64 80 82 68 78 44S64 24 68 10" fill="none" stroke="#739DB5" stroke-width="1.6" stroke-dasharray="4 4"/>
    </svg>`,
  },
  {
    id: 'sci-fuel-triad',
    category: 'scientific-microscopic',
    intendedScenes: ['scene-04', 'scene-07'],
    depthPlane: '06-technical-details',
    svg: `<svg viewBox="0 0 300 90" xmlns="http://www.w3.org/2000/svg">
      <rect x="6" y="10" width="88" height="70" rx="2" fill="#FAF8F2" stroke="#1B232A" stroke-width="1.4"/>
      <rect x="106" y="10" width="88" height="70" rx="2" fill="#FAF8F2" stroke="#1B232A" stroke-width="1.4"/>
      <rect x="206" y="10" width="88" height="70" rx="2" fill="#FAF8F2" stroke="#1B232A" stroke-width="1.4"/>
      <text x="50" y="42" text-anchor="middle" fill="#1B232A" font-family="Brygada 1918,serif" font-size="20">CH₄</text>
      <text x="50" y="64" text-anchor="middle" fill="#647683" font-family="Commissioner,sans-serif" font-size="10">Natural Gas</text>
      <text x="150" y="42" text-anchor="middle" fill="#1B232A" font-family="Brygada 1918,serif" font-size="20">H₂</text>
      <text x="150" y="64" text-anchor="middle" fill="#647683" font-family="Commissioner,sans-serif" font-size="10">Hydrogen</text>
      <text x="250" y="42" text-anchor="middle" fill="#1B232A" font-family="Brygada 1918,serif" font-size="16">CH₄/CO₂</text>
      <text x="250" y="64" text-anchor="middle" fill="#647683" font-family="Commissioner,sans-serif" font-size="10">Biogas / RNG</text>
    </svg>`,
  },
  {
    id: 'sci-metal-support-thermal',
    category: 'scientific-microscopic',
    intendedScenes: ['scene-04', 'scene-05', 'scene-12'],
    depthPlane: '06-technical-details',
    svg: `<svg viewBox="0 0 240 96" xmlns="http://www.w3.org/2000/svg">
      <rect x="12" y="54" width="216" height="28" fill="#647683" stroke="#1B232A" stroke-width="1.5"/>
      <rect x="12" y="34" width="216" height="20" fill="#C4742E" stroke="#1B232A" stroke-width="1.2"/>
      <rect x="12" y="22" width="216" height="12" fill="#E6E0D1" stroke="#1B232A" stroke-width="1.2"/>
      <rect x="12" y="10" width="216" height="12" fill="#3D6A85" stroke="#1B232A" stroke-width="1.2"/>
    </svg>`,
  },
  {
    id: 'sci-triple-phase-boundary',
    category: 'scientific-microscopic',
    intendedScenes: ['scene-05'],
    depthPlane: '06-technical-details',
    svg: `<svg viewBox="0 0 180 180" xmlns="http://www.w3.org/2000/svg">
      <circle cx="90" cy="90" r="82" fill="#0E1B26" stroke="#E39B52" stroke-width="1.6"/>
      <path d="M8 90A82 82 0 0 0 90 172V90Z" fill="#D8CDB8"/>
      <path d="M90 8A82 82 0 0 0 8 90H90Z" fill="#3D6A85"/>
      <path d="M90 8A82 82 0 0 1 172 90H90Z" fill="#233A3F"/>
      <circle cx="90" cy="90" r="8" fill="#E39B52"/>
      <text x="90" y="156" text-anchor="middle" fill="#F4F1E8" font-family="Commissioner,sans-serif" font-size="9">TRIPLE-PHASE BOUNDARY</text>
    </svg>`,
  },

  // === 3. ENERGY PATHWAYS & FLOW ELEMENTS (16) ===
  ...Array.from({ length: 16 }, (_, idx) => {
    const specs = [
      { id: 'flow-thread-main', vb: '0 0 1200 180', body: `<path d="M0 120C210 120 340 46 600 90S980 142 1200 68" fill="none" stroke="#C4742E" stroke-width="2.2"/>` },
      { id: 'flow-gas-chevron-h', vb: '0 0 220 40', body: `<path d="M6 20H208" stroke="#C4742E" stroke-width="2.2" stroke-dasharray="8 6" fill="none"/><polygon points="214,20 200,13 200,27" fill="#C4742E"/>` },
      { id: 'flow-gas-chevron-iso', vb: '0 0 180 110', body: `<path d="M12 92L90 52L166 90" fill="none" stroke="#C4742E" stroke-width="2.2" stroke-dasharray="6 4"/><circle cx="12" cy="92" r="4" fill="#C4742E"/><circle cx="166" cy="90" r="4" fill="#C4742E"/>` },
      { id: 'flow-ion-stream', vb: '0 0 200 40', body: `<path d="M192 20H12" stroke="#E39B52" stroke-width="2" stroke-dasharray="3 6" fill="none"/><circle cx="150" cy="20" r="5" fill="#E39B52"/><circle cx="100" cy="20" r="5" fill="#E39B52"/><circle cx="50" cy="20" r="5" fill="#E39B52"/>` },
      { id: 'flow-elec-bus-h', vb: '0 0 240 40', body: `<path d="M6 16H234M6 24H234" stroke="#2A6EA6" stroke-width="2" fill="none"/><rect x="112" y="11" width="16" height="18" fill="#76BCE3" stroke="#1B232A" stroke-width="1.2"/>` },
      { id: 'flow-elec-bus-iso', vb: '0 0 200 120', body: `<path d="M16 32L104 76L184 36" fill="none" stroke="#76BCE3" stroke-width="2.2"/><rect x="99" y="71" width="10" height="10" fill="#76BCE3"/>` },
      { id: 'flow-branch-hub', vb: '0 0 220 140', body: `<path d="M10 70H94M94 70L198 24M94 70H204M94 70L198 116" fill="none" stroke="#2A6EA6" stroke-width="2"/><circle cx="94" cy="70" r="6" fill="#C4742E" stroke="#1B232A" stroke-width="1.5"/>` },
      { id: 'flow-microgrid-tree', vb: '0 0 260 160', body: `<path d="M24 80H108V28H224M108 80H236M108 80V132H224" fill="none" stroke="#2A6EA6" stroke-width="1.8"/><circle cx="24" cy="80" r="5" fill="#C4742E"/><rect x="220" y="23" width="10" height="10" fill="#76BCE3"/><rect x="232" y="75" width="10" height="10" fill="#76BCE3"/><rect x="220" y="127" width="10" height="10" fill="#76BCE3"/>` },
      { id: 'flow-scada-arc', vb: '0 0 120 90', body: `<circle cx="60" cy="74" r="5" fill="#76BCE3"/><path d="M40 58A28 28 0 0 1 80 58M26 44A46 46 0 0 1 94 44M14 30A62 62 0 0 1 106 30" fill="none" stroke="#76BCE3" stroke-width="1.6" stroke-linecap="round"/>` },
      { id: 'flow-thermal-loop', vb: '0 0 180 100', body: `<path d="M20 74H132C154 74 154 26 132 26H42C20 26 20 50 42 50H110" fill="none" stroke="#C4742E" stroke-width="2"/><polygon points="116,50 106,45 106,55" fill="#C4742E"/>` },
      { id: 'flow-aperture-guide', vb: '0 0 160 160', body: `<circle cx="80" cy="80" r="64" fill="none" stroke="#E39B52" stroke-width="1.4" stroke-dasharray="4 4"/><path d="M80 6V26M80 134V154M6 80H26M134 80H154" stroke="#E39B52" stroke-width="1.6"/>` },
      { id: 'flow-vertical-riser', vb: '0 0 60 220', body: `<path d="M30 8V212" stroke="#C4742E" stroke-width="2.2"/><circle cx="30" cy="56" r="4" fill="#FAF8F2" stroke="#C4742E" stroke-width="1.8"/><circle cx="30" cy="110" r="4" fill="#FAF8F2" stroke="#C4742E" stroke-width="1.8"/><circle cx="30" cy="164" r="4" fill="#FAF8F2" stroke="#C4742E" stroke-width="1.8"/>` },
      { id: 'flow-converter-tap', vb: '0 0 140 80', body: `<path d="M12 40H54L68 18L82 62L96 40H128" fill="none" stroke="#76BCE3" stroke-width="2"/>` },
      { id: 'flow-dc-waveform', vb: '0 0 200 60', body: `<line x1="10" y1="30" x2="190" y2="30" stroke="#2D4456" stroke-width="1"/><path d="M12 20H188" stroke="#76BCE3" stroke-width="2.2"/><path d="M12 42H188" stroke="#76BCE3" stroke-width="1.4" stroke-dasharray="6 4"/>` },
      { id: 'flow-network-mesh', vb: '0 0 300 180', body: `<path d="M24 140L100 92L192 128L276 48M100 92L148 36L276 48M100 92L192 128" fill="none" stroke="#E39B52" stroke-width="1.6" stroke-dasharray="5 3"/><circle cx="24" cy="140" r="5" fill="#E39B52"/><circle cx="100" cy="92" r="6" fill="#E39B52"/><circle cx="148" cy="36" r="5" fill="#76BCE3"/><circle cx="192" cy="128" r="5" fill="#76BCE3"/><circle cx="276" cy="48" r="6" fill="#76BCE3"/>` },
      { id: 'flow-horizon-arc', vb: '0 0 600 180', body: `<path d="M40 166A260 220 0 0 1 560 166" fill="none" stroke="#E39B52" stroke-width="1.6" stroke-dasharray="4 6"/><circle cx="300" cy="46" r="5" fill="#E39B52"/>` },
    ][idx];
    return {
      id: specs.id,
      category: 'energy-pathways',
      intendedScenes: ['scene-01', 'scene-02', 'scene-04', 'scene-05', 'scene-11', 'scene-15'],
      depthPlane: '07-energy-pathways',
      scale: 'diagram-overlay',
      svg: `<svg viewBox="${specs.vb}" xmlns="http://www.w3.org/2000/svg">${specs.body}</svg>`,
    };
  }),

  // === 4. QUANTITATIVE ENVIRONMENTAL & COMPARISON INSTRUMENTS (9) ===
  {
    id: 'cmp-volume-ratios',
    category: 'environmental-comparison',
    intendedScenes: ['scene-06', 'scene-07'],
    depthPlane: '05-central-subject',
    scale: 'exact-cubic-ratio-1-15-20',
    svg: (() => {
      // Exact edge lengths scaled by u = 42px for 1 m³ cube:
      // 1 m³ -> 42.0px | 15 m³ -> 42 * 15^(1/3) = 103.6px | 20 m³ -> 42 * 20^(1/3) = 114.0px
      const u1 = 42.0;
      const u15 = 42.0 * Math.cbrt(15);
      const u20 = 42.0 * Math.cbrt(20);
      const serenityCube = isoCubePaths(140, 290, u1, { top: '#E39B52', left: '#C4742E', right: '#8E4F1B' });
      const dieselCube = isoCubePaths(360, 310, u15, { top: '#E6E0D1', left: '#C4BCAC', right: '#8B9AA5' });
      const convCube = isoCubePaths(620, 320, u20, { top: '#B5CFDD', left: '#739DB5', right: '#3D6A85' });
      // 1.75 m human silhouette scaled at 42 px/m -> 73.5 px tall next to Serenity 1m³ cube
      const human = `<g transform="translate(74, 224)" fill="#1B232A"><circle cx="9" cy="6" r="5.5"/><path d="M3 16c0-3 2-5 6-5s6 2 6 5l2 22h-4l-1 28h-3v-24h-2v24h-3l-1-28H1z"/></g>`;
      return `<svg viewBox="0 0 780 370" xmlns="http://www.w3.org/2000/svg">
        <line x1="20" y1="322" x2="760" y2="322" stroke="#C4BCAC" stroke-width="1"/>
        ${human}
        ${serenityCube}
        ${dieselCube}
        ${convCube}
        <text x="140" y="346" text-anchor="middle" fill="#C4742E" font-family="Commissioner,sans-serif" font-size="12" font-weight="700">1 m³ TARGET (300 kW)</text>
        <text x="360" y="346" text-anchor="middle" fill="#1B232A" font-family="Commissioner,sans-serif" font-size="12" font-weight="600">15 m³ DIESEL</text>
        <text x="620" y="346" text-anchor="middle" fill="#3D6A85" font-family="Commissioner,sans-serif" font-size="12" font-weight="600">20 m³ CONV. SOFC</text>
        <text x="83" y="310" text-anchor="middle" fill="#647683" font-family="Commissioner,sans-serif" font-size="10">1.75 m</text>
      </svg>`;
    })(),
  },
  {
    id: 'cmp-efficiency-bars',
    category: 'environmental-comparison',
    intendedScenes: ['scene-07'],
    depthPlane: '06-technical-details',
    svg: `<svg viewBox="0 0 460 190" xmlns="http://www.w3.org/2000/svg">
      <rect x="20" y="28" width="420" height="22" fill="#E6E0D1"/><rect x="20" y="28" width="126" height="22" fill="#647683"/>
      <text x="20" y="20" fill="#1B232A" font-family="Commissioner,sans-serif" font-size="11">Diesel Generator (20–30%)</text>
      <rect x="20" y="84" width="420" height="22" fill="#E6E0D1"/><rect x="20" y="84" width="268" height="22" fill="#3D6A85"/>
      <text x="20" y="76" fill="#1B232A" font-family="Commissioner,sans-serif" font-size="11">Conventional SOFC (&gt;60%)</text>
      <rect x="20" y="140" width="420" height="22" fill="#E6E0D1"/><rect x="20" y="140" width="268" height="22" fill="#C4742E"/>
      <text x="20" y="132" fill="#C4742E" font-family="Commissioner,sans-serif" font-size="11" font-weight="700">Serenity SOFC Target (&gt;60% target)</text>
    </svg>`,
  },
  {
    id: 'cmp-startup-scale',
    category: 'environmental-comparison',
    intendedScenes: ['scene-07'],
    depthPlane: '06-technical-details',
    svg: `<svg viewBox="0 0 460 150" xmlns="http://www.w3.org/2000/svg">
      <line x1="28" y1="74" x2="432" y2="74" stroke="#1B232A" stroke-width="1.5"/>
      <circle cx="44" cy="74" r="6" fill="#647683"/><text x="44" y="102" text-anchor="middle" fill="#1B232A" font-family="Commissioner,sans-serif" font-size="11">Seconds</text><text x="44" y="54" text-anchor="middle" fill="#647683" font-family="Commissioner,sans-serif" font-size="10">Diesel</text>
      <circle cx="196" cy="74" r="8" fill="#C4742E"/><text x="196" y="102" text-anchor="middle" fill="#C4742E" font-family="Commissioner,sans-serif" font-size="12" font-weight="700">&lt; 15 min target</text><text x="196" y="52" text-anchor="middle" fill="#C4742E" font-family="Commissioner,sans-serif" font-size="10" font-weight="600">Serenity Target</text>
      <circle cx="416" cy="74" r="6" fill="#3D6A85"/><text x="416" y="102" text-anchor="middle" fill="#1B232A" font-family="Commissioner,sans-serif" font-size="11">3 Hours</text><text x="416" y="54" text-anchor="middle" fill="#3D6A85" font-family="Commissioner,sans-serif" font-size="10">Conv. SOFC</text>
    </svg>`,
  },
  {
    id: 'cmp-fuel-savings-gauge',
    category: 'environmental-comparison',
    intendedScenes: ['scene-08'],
    depthPlane: '06-technical-details',
    svg: `<svg viewBox="0 0 260 160" xmlns="http://www.w3.org/2000/svg">
      <path d="M26 128A104 104 0 0 1 234 128" fill="none" stroke="#2D4456" stroke-width="14" stroke-linecap="round"/>
      <path d="M26 128A104 104 0 0 1 198 52" fill="none" stroke="#E39B52" stroke-width="14" stroke-linecap="round"/>
      <text x="130" y="110" text-anchor="middle" fill="#F4F1E8" font-family="Brygada 1918,serif" font-size="42">77%</text>
      <text x="130" y="142" text-anchor="middle" fill="#B5CFDD" font-family="Commissioner,sans-serif" font-size="10">MODELED FUEL SAVINGS VS DIESEL</text>
    </svg>`,
  },
  {
    id: 'cmp-co2-unit-scale',
    category: 'environmental-comparison',
    intendedScenes: ['scene-08'],
    depthPlane: '06-technical-details',
    svg: `<svg viewBox="0 0 280 150" xmlns="http://www.w3.org/2000/svg">
      <rect x="22" y="24" width="236" height="92" fill="#172A3A" stroke="#2D4456" stroke-width="1.2"/>
      <text x="140" y="76" text-anchor="middle" fill="#F4F1E8" font-family="Brygada 1918,serif" font-size="44">8 t</text>
      <text x="140" y="102" text-anchor="middle" fill="#E39B52" font-family="Commissioner,sans-serif" font-size="10">MODELED CO₂ AVOIDED / UNIT / YR</text>
    </svg>`,
  },
  {
    id: 'cmp-1000-unit-matrix',
    category: 'environmental-comparison',
    intendedScenes: ['scene-08'],
    depthPlane: '06-technical-details',
    svg: (() => {
      let dots = '';
      for (let r = 0; r < 10; r++) {
        for (let c = 0; c < 10; c++) {
          dots += `<rect x="${20 + c * 18}" y="${16 + r * 14}" width="11" height="8" rx="1" fill="${(r + c) % 4 === 0 ? '#E39B52' : '#739DB5'}"/>`;
        }
      }
      return `<svg viewBox="0 0 220 180" xmlns="http://www.w3.org/2000/svg">${dots}<text x="110" y="170" text-anchor="middle" fill="#B5CFDD" font-family="Commissioner,sans-serif" font-size="10">1,000 MODELED UNITS = 8,000 t CO₂</text></svg>`;
    })(),
  },
  {
    id: 'cmp-cars-equivalent-grid',
    category: 'environmental-comparison',
    intendedScenes: ['scene-08'],
    depthPlane: '06-technical-details',
    svg: (() => {
      let dots = '';
      for (let r = 0; r < 10; r++) {
        for (let c = 0; c < 10; c++) {
          dots += `<circle cx="${26 + c * 18}" cy="${20 + r * 13}" r="3.6" fill="#76BCE3"/>`;
        }
      }
      return `<svg viewBox="0 0 220 180" xmlns="http://www.w3.org/2000/svg">${dots}<text x="110" y="170" text-anchor="middle" fill="#B5CFDD" font-family="Commissioner,sans-serif" font-size="10">~1,700 MODELED CARS EQUIVALENT</text></svg>`;
    })(),
  },
  {
    id: 'cmp-acoustic-decibel-ruler',
    category: 'environmental-comparison',
    intendedScenes: ['scene-08'],
    depthPlane: '06-technical-details',
    svg: `<svg viewBox="0 0 420 100" xmlns="http://www.w3.org/2000/svg">
      <line x1="20" y1="54" x2="400" y2="54" stroke="#739DB5" stroke-width="1.5"/>
      <rect x="20" y="42" width="128" height="24" fill="#E39B52" opacity="0.24"/><line x1="148" y1="28" x2="148" y2="74" stroke="#E39B52" stroke-width="2"/>
      <text x="84" y="34" text-anchor="middle" fill="#E39B52" font-family="Commissioner,sans-serif" font-size="11" font-weight="700">&lt; 40 dB TARGET @ 1m</text>
      <circle cx="348" cy="54" r="5" fill="#76BCE3"/>
      <text x="348" y="34" text-anchor="middle" fill="#B5CFDD" font-family="Commissioner,sans-serif" font-size="10">Typical Diesel (75–85 dB)</text>
    </svg>`,
  },
  {
    id: 'cmp-tco-conceptual',
    category: 'environmental-comparison',
    intendedScenes: ['scene-06', 'scene-07'],
    depthPlane: '06-technical-details',
    svg: `<svg viewBox="0 0 360 140" xmlns="http://www.w3.org/2000/svg">
      <rect x="16" y="34" width="144" height="32" fill="#C4BCAC"/><rect x="160" y="34" width="96" height="32" fill="#647683"/><rect x="256" y="34" width="84" height="32" fill="#3D6A85"/>
      <text x="16" y="24" fill="#1B232A" font-family="Commissioner,sans-serif" font-size="11">Conventional Baseline (Conceptual Fuel + Service + CapEx)</text>
      <rect x="16" y="92" width="76" height="32" fill="#C4742E"/><rect x="92" y="92" width="52" height="32" fill="#739DB5"/><rect x="144" y="92" width="64" height="32" fill="#172A3A"/>
      <text x="16" y="84" fill="#C4742E" font-family="Commissioner,sans-serif" font-size="11" font-weight="700">Lower TCO Design Goal (Efficiency + Lower Maintenance)</text>
    </svg>`,
  },
];

async function writeAll() {
  await fsp.mkdir(HC_DIR, { recursive: true });
  const manifestEntries = [];
  for (const item of HANDCRAFTED_ASSETS) {
    const outPath = path.join(HC_DIR, `${item.id}.svg`);
    await fsp.writeFile(outPath, item.svg.trim() + '\n', 'utf8');
    manifestEntries.push({
      id: item.id,
      category: item.category,
      sourceImage: path.relative(ROOT, outPath),
      handcraftedSvg: path.relative(ROOT, outPath),
      prompt: `Mathematically engineered SVG schematic (${item.id})`,
      referenceImage: 'docs/visual-constitution.md',
      intendedScenes: item.intendedScenes,
      scale: item.scale || 'exact-schematic',
      depthPlane: item.depthPlane,
      animationCapabilities: item.animationCapabilities || ['stroke-draw', 'flow-pulse'],
    });
  }
  await fsp.writeFile(
    path.join(HC_DIR, 'handcrafted-manifest.json'),
    JSON.stringify({ count: manifestEntries.length, assets: manifestEntries }, null, 2)
  );
  console.log(`Generated ${manifestEntries.length} mathematically accurate handcrafted SVG assets in source-artwork/handcrafted/`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  writeAll().catch((e) => { console.error(e); process.exit(1); });
}
