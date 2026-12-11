# Serenity Power — Master Visual Constitution

## 1. Aesthetic Thesis
**A cinematic industrial atlas of energy**: engineered with the discipline of contemporary Swiss graphic design, the tactile clarity of architectural engraving and technical scientific illustration, and the serene spatial restraint of Japanese editorial minimalism.

Every frame must communicate that Serenity Power builds **real physical energy infrastructure** — avoiding stock wind turbines, glowing green planets, neon gradient blobs, glassmorphism, glossy 3D renders, and gratuitous sci-fi HUD clutter.

---

## 2. Color System (Zero Pure `#000000` or `#FFFFFF` in UI)

### Mineral & Ivory Paper Surfaces (Editorial / Technical Clarity)
- **Warm Ivory (`#F4F1E8`)** — Primary light atlas ground
- **Mineral White (`#FAF8F2`)** — Elevated plate & comparison instrument surface
- **Parchment (`#E6E0D1`)** — Secondary architectural shading & section card ground
- **Limestone Rule (`#C4BCAC`)** — 1px structural hairlines & engineering grid dividers

### Graphite & Midnight Ink Surfaces (Atmospheric & Dawn Horizon)
- **Midnight Blue (`#0E1B26`)** — Deep night/dawn mountain and abyssal engineering ground
- **Deep Graphite (`#1B232A`)** — Primary ink typography on light surfaces & silhouette mass
- **Slate Midnight (`#172A3A`)** — Machinery chassis shadows & interior enclosure planes
- **Technical Dark Rule (`#2D4456`)** — Fine structural hairlines on dark surfaces

### Muted Atmospheric Blues
- **Muted Atmospheric Blue (`#3D6A85`)** — Distant mountain ridges & architectural steel panels
- **Cerulean Mist (`#739DB5`)** — Mid-distance geological haze & coolant manifolds
- **Ice Haze (`#B5CFDD`)** — Dawn sky pockets & crisp light-side bevels

### Restrained Energy & Material Accents
- **Copper / Amber (`#C4742E` on ivory, `#E39B52` on midnight)** — The continuous energy thread (`Follow the Energy`), fuel-gas supply pathways, ceramic anode highlights
- **Electrical Signal Blue (`#2A6EA6` on ivory, `#76BCE3` on midnight)** — Conditioned electrical output, external electron loop (`e⁻`), SCADA/load nodes
- **Ceramic Warm (`#D8CDB8`)** — YSZ solid oxide ceramic layers & porcelain insulator highlights
- **Industrial Steel (`#647683`)** — Pressure vessels, valves, steel structural columns

---

## 3. Line Weights & Graphic Grammar
All SVG artwork shares standardized stroke scaling inside normalized viewBoxes:
- **`0.75 px`** — Construction lines, datum ticks, elevation contours, cross-hatching
- **`1.25 px`** — Internal mechanical fasteners, pipe seams, louver slits, crystal grain contours
- **`1.75 px`** — Primary object silhouettes, enclosure perimeters, structural steel beams
- **`2.20 px`** — Active energy thread (`#C4742E` / `#E39B52`) and active electrical buses (`#2A6EA6` / `#76BCE3`)

Line caps and joins: `stroke-linecap="round"`, `stroke-linejoin="round"` for organic terrain/piping; sharp mitered corners for precision Swiss frames and architectural beams.

---

## 4. Lighting, Shadow & Perspective Rules
- **Light Direction:** Crisp low-angle dawn sunlight from **upper-left (`35°` elevation)** across all 16 scenes so separate `z-mid` and `z-near` layers always harmonize with `z-scene` base plates.
- **Shadows:** Stepped, flat geometric shade blocks (`#172A3A` or `#1B232A`). **Never** bake diffused airbrush shadows, lens flares, or glowing halos into illustrations.
- **Perspective Conventions:**
  - *Landscapes (Scenes 1, 2, 8, 9, 11, 15, 16):* Orthographic-horizon 16:9 parallax stacks with progressive atmospheric value compression.
  - *Machinery, Infrastructure & Volume Scale (Scenes 3, 4, 6, 10, 12):* Consistent **`30°` three-quarter isometric architectural projection**.
  - *Electrochemistry & Charts (Scenes 5, 7):* True orthographic cross-sections and proportional geometric primitives engineered manually in SVG.

---

## 5. Scale Relationships & Readability Guards
- Volumetric comparisons (`1 m³` Serenity target vs `15 m³` diesel vs `20 m³` conventional SOFC) MUST preserve exact mathematical edge-length ratios (`1 : 15^(1/3) : 20^(1/3)` ≈ `1.00 : 2.466 : 2.714`) alongside a `1.75 m` human scale silhouette.
- Every base plate must reserve a tall, low-variance **copy pocket** (`bg_std <= 0.20`) so display and body typography pass WCAG 2.1 pixel contrast (`>= 4.5:1` body, `>= 3.0:1` large display) down to the lowest line on `1366×768` and `1440×900` without floating boxy cards.
- Mobile viewports (`390×844`, `375×667`) compose intentional vertical portrait frames in the upper `38–42svh` and lock high-contrast reading pockets below `42svh`.

---

## 6. Vectorization & Raster Fallback Rules
1. Isolated assets are generated on pure flat `#FFFFFF` backgrounds (or native RGBA) with 3–7 flat color regions, closed contours, zero baked typography, and zero noise/paper grain.
2. Monochrome engravings use **Potrace**; multi-tone illustrations use **VTracer** + palette snapping + scale-aware **SVGO**.
3. An asset ships as **SVG** when optimized size `<= 28 KB`, path count `<= 350`, and raster-vs-SVG structural similarity (`SSIM >= 0.90`).
4. Full-bleed atmospheric landscape plates or complex multi-plane textures that exceed SVG thresholds ship as optimized responsive **AVIF + WebP** (`q=82–88`) with an SVG silhouette/overlay layer on top.
5. Genuine team portraits (`site/assets/team/*.webp`) are **never vectorized** and retain subtle architectural engraving borders in Scene 13.
