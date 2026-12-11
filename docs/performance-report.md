# Serenity Power — Measured Performance, QA & Persona Review Report

**Branch:** `cinematic-vector-universe`  
**Generated:** 2026-12-11 (`qa-report.json` timestamp `2026-12-11T20:20:32.379Z`)  
**Methodology:** Static bundle analysis (`tools/pipeline/verify-dist.mjs`) paired with headless Playwright Chromium (`159.0.8154.6`) & WebKit measurements over local gzip-enabled HTTP mirror of Vercel production routing.

---

## 1. Performance Budgets vs. Measured Metrics

| Metric | Target Budget | Measured Result | Status | Notes / Scope |
|---|---:|---:|---|---|
| Initial Mobile Transfer (wire) | `< 500 KB` | **178.05 KB** | PASS | Measured via Playwright CDP on `390×844` Slow-4G (`11` requests; static bundle estimate `149.77 KB`) |
| Initial Desktop Transfer (wire) | `< 800 KB` | **303.41 KB** | PASS | Measured on `1440×900` across `14` requests (includes reading-mode click INP check fetching 3 lazy fallback plates; initial `11`-request static estimate `188.33 KB`) |
| Compressed App JS (`app.js`) | `< 50 KB` | **9.99 KB** | PASS | `35.51 KB` minified/raw, level-9 gzip (`9.99 KB`) |
| Public Asset Library (`site/assets/`) | `< 5 MB` | **3.195 MB** | PASS | All scene bundles, dual-width WebP plates, 4 team portraits, CSS/JS, subsets & i18n JSON |
| Mobile LCP (Slow-4G 1.6 Mbps / 150 ms RTT) | `< 2.5 s` | **1416 ms** | PASS | `PerformanceObserver` `largest-contentful-paint` |
| Desktop LCP (`1440×900`) | `< 2.5 s` | **244 ms** | PASS | Unthrottled local HTTP/gzip |
| Cumulative Layout Shift (CLS) | `< 0.05` | **0** | PASS | Both `1440×900` and `390×844` Slow-4G |
| Simulated Interaction Delay (INP proxy) | `< 200 ms` | **34–36 ms** | PASS | Measured click latency toggling `Reading mode` (`35 ms` desktop, `34 ms` mobile Slow-4G) |
| Runtime Image-Generation Calls | `0` | **0** | PASS | All assets pre-built into static SVGs/WebPs |
| Registered Library Assets | `250–400` | **323** | PASS | `310` SVG + `13` raster WebP across all `10` categories |
| Active Scene SVG Node Budget | Minimal | **18 nodes** max | PASS | Strictly single-scene SVG stack + shared `<use>` symbol instancing |

> **Caveat on Lighthouse Score:** Full Google Lighthouse CLI audit was skipped in favor of direct Playwright Chromium CDP Core Web Vitals (`LCP`, `CLS`), Slow-4G throttling telemetry, gzip wire-byte accounting, and automated WebKit verification; all raw component metrics sit well inside 95+ Lighthouse performance bounds.

---

## 2. Initial Transfer Breakdown (Wire Size — Gzip Enabled)

### Mobile Portrait (`390×844`, Slow-4G `1.6 Mbps / 750 Kbps / 150 ms RTT`) — `178.05 KB` (`11` requests)
- `/` HTML document: `11.81 KB`
- `/assets/styles.css`: `6.93 KB`
- `/assets/app.js`: `9.99 KB`
- `/assets/scenes.json`: `2.87 KB`
- `/assets/bundles/shared-symbols.svg`: `15.62 KB`
- `/assets/bundles/scene-01.svg`: `22.54 KB`
- `/assets/plates/plate-s01-dawn-alpine-800.webp`: `21.20 KB`
- Fonts (`commissioner-latin.woff2` `35.84 KB`, `brygada-1918-latin.woff2` `22.97 KB`, `brygada-1918-italic-latin.woff2` `23.82 KB`, `serenity-wordmark-italic.v1.woff` `4.46 KB`): `87.09 KB`

### Desktop (`1440×900`) — `303.41 KB` (`14` requests including INP toggle check)
- Initial `11` Beat-0 requests mirror mobile above with `/assets/plates/plate-s01-dawn-alpine-1600.webp` (`59.76 KB`) instead of `-800.webp` (`21.20 KB`), totaling `~216.6 KB` before toggling `#reading-toggle`.
- Distant scenes (`02–16`) hydrate only upon scrolling (`hydrateSceneMedia` + lazy `injectSpriteBundle`).

---

## 3. Multi-Viewport, WebKit & WCAG Contrast Matrix

- **Total Rendered Frames Verified:** `101` PNG captures (with `0` console errors, `0` page errors, `0` failed HTTP `>=400` responses, `0` broken visible images, `0` header overlaps, and `0 px` horizontal overflow across every frame):
  - `1440×900` (Chromium): All `16` resting scenes + contrast audit
  - `1366×768` (Chromium Laptop): `10` representative scenes + contrast audit
  - `1920×1080` (Chromium Wide Desktop): `7` representative scenes
  - `768×1024` (Chromium Tablet): `7` representative scenes
  - `390×844` (Chromium Mobile): All `16` resting scenes + contrast audit
  - `375×667` (Chromium Compact Phone): `6` representative scenes
  - `390×844` & `375×667` (**WebKit** mobile iOS engine): `9` frames across key scenes (`01, 04, 07, 08, 13, 16`)
  - Physical Transitions (`1440×900`): `30` boundary frames (`pre`, `t01`, `t25`, `t50`, `t95`) across `aperture-zoom`, `vertical-column-wipe`, `parting-doors`, `horizontal-ledge-tilt`, and `ridge-wipe`
- **Automated WCAG 2.1 Pixel Contrast (`checkPixelContrast`):**
  - **Scenes / Viewports Audited:** `42` (`16` @ `1440×900`, `10` @ `1366×768`, `16` @ `390×844`)
  - **Text Regions Audited:** `795` bounding boxes (`h1`–`h4`, `p`, `a`, `button`, `label`, `li`, `th`, `td`, `.qualifier-tag`, `.brand-text`, `#cover-z-title`)
  - **Pass Rate:** **`795 / 795` (`100%`, `contrastFailureFrames: 0`)**

---

## 4. Accessibility, Interactive Functionality & Route Integrity

- **Reduced Motion (`?reducedMotion=1` + `prefers-reduced-motion: reduce`):** Confirmed `#scene-wipe-overlay` stays inactive during mid-transition progress (`p = 0.2580`), preserving legible static rests (`reducedMotionWipeDisabled: true`).
- **Reading Mode (`?reading=1`) & No-JS Fallback (`javaScriptEnabled: false`):** Confirmed `#stage-loader` stays hidden cleanly, `.scroll-spacer` stays collapsed so above-the-fold opens directly on hero content, all `16` sections stack with `0 px` overflow, and the accessible HTML comparison tables remain visible (`visibleSecs: 16`, `overflowPx: 0`).
- **Keyboard & Interactive Flow:** Verified `Tab` hits `.skip-link` first; Scene 4 Inspector transitions cleanly from `gas` to `conversion` (`ArrowRight`) and toggles enclosure cover (`aria-pressed="false"`); Scene 7 switches to `100 W` monitoring panel; Scene 11 switches to `Aviation GSE (1 kW DAIR)`; Scene 14 filters `Funding & Grants` to `7` cards; `EN | IT` toggle swaps dictionary strings cleanly (`html[lang="it"]`, `Tecnologia`) and back to `en`; Scene 16 pre-fills draft preview and generates valid `mailto:contact@serenitypower.ca?subject=...` link.
- **All 10 Live Routes Verified (`HTTP 200`, `0` errors, `0` overflow):** `/`, `/careers`, `/careers/mechanical-engineering`, `/careers/fabrication-materials`, `/careers/lab-technician`, `/news/pre-seed-funding-round`, `/news/dair-aviation-funding`, `/news/ngif-accelerator-grant`, `/news/michael-pastula-cto`, and `/news/alberta-innovates-grant`.

---

## 5. Six-Persona Review & Iterative Fixes Executed

1. **Skeptical Energy Investor:** Caught and prevented rectangular scrim ghosting over the Scene 7 spec table (moving `#cmp-efficiency-bars` and `#cmp-startup-scale` beside `.spec-table` in `.comparison-layout`); preserved clear distinctions between verified metrics (`100 W` pilot, `1 kW` DAIR, `$2M CAD`), development targets (`300 kW` `1 m³` / `>60%` / `<15 min`), and the modeled `1,000`-unit scenario.
2. **Prospective Industrial Customer:** Fixed `.site-header` collision over Scene 1/3/4/15 copy pockets at `1366×768` and `1440×900`, added `scrollToScene()` exact progress centering, and ensured Scene 16 prefilled `mailto:` draft generation works without requiring backend form handlers.
3. **Fuel-Cell Researcher:** Moved Scene 5 `threadPath` out of `"H₂O / CO₂"` and `"CATHODE"` label text lines, lifted bottom reaction formula cards `22px` for full `triple-phase-boundary` clearance, and tightened Scene 5 chemical equation display sizing.
4. **Creative Director:** Eliminated baked-sky rectangular cutout sprites on Scenes `01, 02, 03, 09, 10, 11, 12, 15` so painted master plates integrate seamlessly with transparent `iso-*`, `sym-*`, `flow-*`, and `nb-mech-bop-*` overlays; added cross-dissolve HUD hiding behind closing bulkhead doors and circular iris reveal out of the remote gas pad.
5. **Frontend Performance Engineer:** Added `hydrateSceneMedia()` and interaction-triggered preloading (`app.js`), hid `.doc-visual-fallback` during `.js-boot`, switched external favicon references to local `/favicon.svg`, and collapsed `1600vh` `.scroll-spacer` outside active cinematic mode.
6. **Ordinary Visitor on Older iPhone / WebKit:** Compacted mobile top header to fit `375px` (`[Logo] [EN|IT] [Menu]`), fixed Scene 1 midnight button selector (`.atlas-scene[data-theme="midnight"] .btn-action.primary`), restored ivory proof strip text color, expanded data-heavy scenes (`07, 13, 14`) above mobile fold, and moved Reading Mode toggle cleanly into `#mobile-nav-dialog`.
