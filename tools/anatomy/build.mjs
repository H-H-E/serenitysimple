// Concept: a bench-mounted conceptual demonstrator, with a removable protective
// cover revealing three functions. No dimensions or internal layout are claims.
// Parts: four feet, base, perimeter groove, eight fasteners, two mounting rails,
// six rail clamps, ruler ticks, three unified stage assemblies (gas housing +
// regulator drum + cooling fins, conversion stack + tie bars + end blocks,
// output housing + terminal blocks), inter-stage flow conduits, legend plate,
// and removable cover with projected world-space movement vectors.
import { readFileSync, writeFileSync } from 'node:fs';
import * as k from './iso-kit.mjs';
import { compactPaths } from './compact.mjs';

const P = k.fitProjection(
  [...k.boxCorners({ x: -125, y: -65, w: 250, d: 130, r: 4 }, -12, 0), [-125, -65, 105], [125, 65, 105]],
  600,
  390,
  { pad: 32, azimuth: 42 }
);

const S = (plan, z, h, tone = 'mid', bevel = 0.5) =>
  k.solidSvg(k.slabOf(plan, z, h, P, 1, bevel), { tone, crease: 'faint' });
const L = (d, tone = 'lo') => k.lineSvg(d, { tone });
const dot = (points, z, opts = {}) =>
  k.dotsSvg(points.map(([x, y]) => k.iso([x, y, z], P)), { size: 1, tone: 'hi', ...opts });
const moveAttr = (vec) => {
  const [dx, dy] = k.axisVector(P, vec);
  return `${Math.round(dx * 100) / 100} ${Math.round(dy * 100) / 100}`;
};

const base = { x: -120, y: -58, w: 240, d: 116, r: 3 };
const parts = [];

// 1. Feet, base plate, inset groove, corner fasteners, mounting rails & rail ticks.
for (const [x, y] of k.corners(base, 13)) parts.push(S({ x: x - 6, y: y - 5, w: 12, d: 10, r: 1 }, -12, 5, 'lo'));
parts.push(S(base, -7, 7));
parts.push(L(k.planOutline(k.insetPlan(base, 4), 0, P), 'lo'));
parts.push(dot(k.corners(base, 8), 0));

for (const y of [-38, 30]) {
  parts.push(S({ x: -102, y, w: 204, d: 7, r: 1 }, 0, 4));
  for (const x of [-90, -12, 70]) parts.push(S({ x, y: y - 2, w: 10, d: 11, r: 1 }, 4, 3, 'lo'));
}
const railTicks = k.topTicks(-96, 96, 6, 4, 35.5, 4, [-1.8, -3.4], P, 'x');
parts.push(L(railTicks.minor, 'faint'), L(railTicks.major, 'mid'));

// 2. Stage 01 — Gas handling (backmost in painter's order).
const gasParts = [
  S({ x: -102, y: -9, w: 6, d: 18, r: 1 }, 8, 8, 'mid'),
  S({ x: -96, y: -27, w: 47, d: 52, r: 2 }, 4, 22, 'hi', 0.8),
  S({ x: -94, y: -25, w: 43, d: 48, r: 1 }, 26, 3, 'mid'),
  L(k.planOutline({ x: -91, y: -22, w: 37, d: 42, r: 1 }, 29, P), 'lo'),
  dot([[-91, -22], [-54, -22], [-91, 20], [-54, 20]], 29),
];
for (const x of [-92, -84, -76, -68]) gasParts.push(S({ x, y: -20, w: 4, d: 24, r: 0 }, 29, 1, 'lo', 0.1));
// Gas inlet regulator drum + seam + pulsing indicator pin
gasParts.push(k.solidSvg(k.cylinder(-72, 13, 6.5, 29, 7, P, 24, 0.2), { tone: 'mid', crease: 'faint' }));
gasParts.push(L(k.sideArc(-72, 13, 6.5, 32.5, P, 20), 'lo'));
gasParts.push(L(k.ring(-72, 13, 3.8, 36, P, 20), 'mid'));
gasParts.push(dot([[-72, 13]], 36, { size: 1.2, pulse: true }));
gasParts.push(S({ x: -49, y: -9, w: 6, d: 18, r: 1 }, 8, 8, 'mid'));
parts.push(`<g class="anatomy-stage stage-gas" data-stage="gas" data-move="${moveAttr([-7, 0, 11])}">${gasParts.join('')}</g>`);

// 3. Flow conduit: Gas handling -> Conversion
parts.push(
  `<g class="stage-link stage-link-gas">${k.wireSvg(k.iso([-43, 0, 12], P), k.iso([-35, 0, 12], P), {
    tone: 'hi',
    flow: true,
    ends: 'both',
    size: 1.2,
  })}</g>`
);

// 4. Stage 02 — Fuel-cell conversion (middle in painter's order).
const convParts = [
  S({ x: -35, y: -27, w: 72, d: 52, r: 2 }, 4, 22, 'hi', 0.8),
  S({ x: -33, y: -25, w: 68, d: 48, r: 1 }, 26, 3, 'mid'),
  L(k.planOutline({ x: -30, y: -22, w: 62, d: 42, r: 1 }, 29, P), 'lo'),
  dot([[-30, -22], [32, -22], [-30, 20], [32, 20]], 29),
];
for (let i = 0; i < 8; i++) convParts.push(S({ x: -28 + i * 8, y: -20, w: 3, d: 38, r: 0 }, 29, 4, 'mid', 0.2));
for (const y of [-23, 20]) convParts.push(S({ x: -31, y, w: 64, d: 3, r: 0 }, 33, 3, 'hi', 0.2));
for (const x of [-31, 28]) for (const y of [-24, 19]) convParts.push(S({ x, y, w: 5, d: 5, r: 0 }, 36, 3, 'mid', 0.2));
convParts.push(dot([[0, 21.5]], 36, { size: 1.2, pulse: true }));
convParts.push(S({ x: 37, y: -9, w: 6, d: 18, r: 1 }, 8, 8, 'mid'));
parts.push(`<g class="anatomy-stage stage-conversion" data-stage="conversion" data-move="${moveAttr([0, 0, 14])}">${convParts.join('')}</g>`);

// 5. Flow conduit: Conversion -> Electrical output
parts.push(
  `<g class="stage-link stage-link-power">${k.wireSvg(k.iso([43, 0, 12], P), k.iso([52, 0, 12], P), {
    tone: 'hi',
    flow: true,
    ends: 'both',
    size: 1.2,
  })}</g>`
);

// 6. Stage 03 — Electrical output (frontmost in painter's order).
const outParts = [
  S({ x: 52, y: -27, w: 45, d: 52, r: 2 }, 4, 22, 'hi', 0.8),
  S({ x: 54, y: -25, w: 41, d: 48, r: 1 }, 26, 3, 'mid'),
  L(k.planOutline({ x: 57, y: -22, w: 35, d: 42, r: 1 }, 29, P), 'lo'),
  dot([[57, -22], [92, -22], [57, 20], [92, 20]], 29),
];
for (const x of [57, 65, 73, 81]) outParts.push(S({ x, y: -20, w: 4, d: 24, r: 0 }, 29, 1, 'lo', 0.1));
outParts.push(dot([[65, 13], [73, 13], [81, 13]], 29, { size: 1.2, pulse: true }));
outParts.push(S({ x: 97, y: -9, w: 6, d: 18, r: 1 }, 8, 8, 'mid'));
parts.push(`<g class="anatomy-stage stage-output" data-stage="output" data-move="${moveAttr([7, 0, 11])}">${outParts.join('')}</g>`);

// 7. Front legend plate.
parts.push(S({ x: -43, y: 44, w: 86, d: 7, r: 1 }, 0, 1, 'lo', 0.2));
parts.push(dot([[-38, 47], [38, 47]], 1));

// 8. Removable protective cover with true Z-lift vector.
const cover =
  S({ x: -107, y: -42, w: 214, d: 84, r: 3 }, 39, 12, 'hi', 1) +
  L(k.planOutline({ x: -102, y: -37, w: 204, d: 74, r: 2 }, 51, P), 'lo') +
  dot([[-98, -33], [98, -33], [-98, 33], [98, 33]], 51);

const svg = k
  .figureSvg({
    width: 600,
    height: 390,
    label:
      'Conceptual bench-mounted fuel-cell system study. Opening the cover reveals illustrative gas handling, conversion and electrical output stages.',
    body: [...parts, `<g class="anatomy-cover" data-move="${moveAttr([0, 0, 74])}">${cover}</g>`],
  })
  .replace('viewBox="0 0 600 390"', 'viewBox="100 0 400 360"')
  .replace('height="390"', 'height="540"');

const htmlPath = new URL('../../index.html', import.meta.url);
let html = readFileSync(htmlPath, 'utf8');
const start = '<!-- ANATOMY FIGURE START -->';
const end = '<!-- ANATOMY FIGURE END -->';
if (!html.includes(start) || !html.includes(end)) throw Error('Figure markers missing');

const rendered = compactPaths(svg)
  .replaceAll('iso-shade', 's-sh')
  .replaceAll('iso-fill', 's-fi')
  .replaceAll('iso-top', 's-t')
  .replaceAll('iso-line', 's-li')
  .replaceAll('iso-edge', 's-e')
  .replaceAll('iso-crease', 's-cr')
  .replaceAll('iso-solid', 's-s')
  .replaceAll('iso-dots', 's-d')
  .replaceAll('data-shade', 'data-s')
  .replaceAll('data-tone', 'data-t');

html = html.slice(0, html.indexOf(start) + start.length) + '\n' + rendered + '\n' + html.slice(html.indexOf(end));
writeFileSync(htmlPath, html);
console.log(`Rendered ${parts.length} parts + unified stage assemblies into index.html`);

// The first screen reuses this same model as a static exploded study. Leaders
// are projected from real part coordinates, so they track changes to the model.
const point = (xyz) => k.iso(xyz, P).map((v) => v.toFixed(1)).join(' ');
const from = (a, b) => 'M' + point(a) + 'L' + point(b);
const grid = [];
for (let x = -180; x <= 180; x += 30) grid.push(from([x, -100, -14], [x, 100, -14]));
for (let y = -100; y <= 100; y += 25) grid.push(from([-180, y, -14], [180, y, -14]));
const leaders = [
  { point: [-72, 13, 36], bend: '157 169', end: '119 169', x: 109, y: 169, n: '01' },
  { point: [0, 20, 36], bend: '335 145', end: '391 145', x: 401, y: 145, n: '02' },
  { point: [75, 13, 30], bend: '399 245', end: '435 245', x: 445, y: 245, n: '03' },
].map(({point: xyz, bend, end, x, y, n}) => {
  const [cx, cy] = point(xyz).split(' ');
  return `<path d="M${cx} ${cy}L${bend} ${end}"/><circle class="pin" cx="${cx}" cy="${cy}" r="2.2"/><circle class="badge" cx="${x}" cy="${y}" r="10"/><text x="${x}" y="${y + 3.1}">${n}</text>`;
}).join('');
const shrink = (svg) => compactPaths(svg).replaceAll(/\s(?:data-pulse|data-flow)="[^"]*"/g, '');
const hero = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="58 0 484 377">
<title>Fuel-cell system concept</title>
<style>
.iso-fill{fill:#426258}.iso-shade{fill:#668678}.iso-shade[data-shade="0"]{fill:#34564b}.iso-shade[data-shade="2"]{fill:#537567}.iso-top{fill:#93ac97}
.iso-line{stroke:#273f36;stroke-width:.8;fill:none;stroke-linejoin:round;stroke-linecap:round}.iso-line[data-tone="hi"]{stroke:#314b3f}.iso-line[data-tone="faint"]{stroke:#a4b9a1;stroke-width:.55}.iso-dots circle,.iso-wire-end{fill:#334d40}
.stage-conversion .iso-top{fill:#d5ba86}.stage-conversion .iso-shade{fill:#9a845f}
.ghost{opacity:.54}.ghost .iso-fill,.ghost .iso-shade,.ghost .iso-top{fill:#29483f}.ghost .iso-line,.ghost .iso-dots circle{stroke:#a6b7a2;stroke-width:.75}
.leaders{fill:none;stroke:#d3bd96;stroke-width:.85;stroke-linejoin:round}.pin{fill:#e4c291;stroke:#254439}.badge{fill:#18322c}.leaders text{fill:#f1e2c4;stroke:none;font:600 8.5px system-ui,sans-serif;text-anchor:middle;font-variant-numeric:tabular-nums}
</style>
<g fill="none" stroke="#465f50" opacity=".55" stroke-width=".6"><path d="${grid.join('')}"/></g>
<g fill="none" stroke="#a1b09b" opacity=".58" stroke-width=".8" stroke-dasharray="2 4"><path d="${[[-100,-33],[-100,33],[98,-33],[98,33]].map(([x,y])=>from([x,y,0],[x,y,110])).join('')}"/></g>
${shrink(parts.join(''))}
<g class="ghost" transform="translate(0 -80)">${shrink(cover)}</g>
<g class="leaders">${leaders}</g>
</svg>\n`;
writeFileSync(new URL('../../assets/pilot-study.v1.svg', import.meta.url), hero);
