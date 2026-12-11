# Serenity Power — Deployment, Asset Pipeline & Maintenance Guide

## 1. Repository Layout & Isolation Boundaries

All redesign deliverables live on git branch **`cinematic-vector-universe`** without overwriting `main` or live `serenitypower.ca`.

| Directory / File | Purpose | Deployed to Vercel? |
|---|---|---|
| `site/` | Production static output root (`index.html`, `/careers/*`, `/news/*`, `/assets/*`, `favicon.svg`) | **Yes** (`vercel.json` `"outputDirectory": "site"`) |
| `vercel.json` | Clean URLs, SPA/route behavior, immutable `/assets/(.*)` cache headers (`max-age=31536000, immutable`) | **Yes** (platform config) |
| `source-artwork/` | Master 4K plates, component sheets, comparison PNGs, intermediate raster/SVG outputs | **No** (source archive only) |
| `tools/` | Asset extraction (`extract_sheet.py`), VTracer/Potrace/SVGO vectorization (`vectorize.mjs`, `trace_svg.py`), 30° iso-CAD kit (`generate-iso-universe.mjs`), bundlers (`build-bundles.mjs`, `build-subpages.mjs`), budget gate (`verify-dist.mjs`), Playwright QA (`run-qa.mjs`) | **No** |
| `gallery/` | Private visual asset inspector UI (`gallery/index.html`) reading `docs/asset-registry.json` | **No** |
| `docs/` | Content audit matrix, claim provenance manifest, visual constitution, storyboard, `asset-registry.json`, performance & deployment docs | **No** |
| `qa-captures/` | Playwright screenshots across 6 viewports, WebKit, transitions & `qa-report.json` | **No** (generated QA output) |

> **Security:** Keep `.env` or API credentials strictly out of `site/`, git history, and client-side JavaScript. Zero runtime API or image-generation calls exist in production.

---

## 2. Preview Deployment on Vercel

1. Ensure `vercel.json` remains pointed to `"outputDirectory": "site"` with `"cleanUrls": true`:
   - Clean routes such as `/careers`, `/careers/mechanical-engineering`, `/news/pre-seed-funding-round`, `/news/dair-aviation-funding`, `/news/ngif-accelerator-grant`, `/news/michael-pastula-cto`, and `/news/alberta-innovates-grant` map directly to static HTML files inside `site/`.
   - Immutable `Cache-Control: public, max-age=31536000, immutable` applies cleanly to `/assets/*`; HTML routes stay un-cached (`no-cache`) or edge-revalidated so copy updates deploy immediately.
2. Connect or push branch `cinematic-vector-universe` only when ready for review (creating an isolated Vercel Preview Deployment URL) while keeping production `main` untouched until stakeholder sign-off.
3. Local preview mirroring Vercel clean URLs:
   ```bash
   npm run dev
   # Serves site/ on http://localhost:8124
   ```

---

## 3. Rebuilding Assets, Bundles & Subpages

1. **Vectorization & Component Pipeline:**
   ```bash
   # Process source plates/sheets, handcrafted scientific diagrams, and isometric CAD components -> docs/asset-registry.json
   node tools/pipeline/build-all-assets.mjs
   ```
2. **Scene SVG Symbol Bundles & Responsive Plates:**
   ```bash
   # Emits site/assets/bundles/{shared-symbols,scene-01..16}.svg and dual-width 800/1600 WebPs
   npm run pipeline:bundles
   ```
3. **Static Subpages (`/careers/*`, `/news/*`):**
   ```bash
   # Regenerates all 9 static HTML routes from docs/audit/content-inventory.json
   node tools/pipeline/build-subpages.mjs
   ```
4. **Distribution & Performance Budget Gate:**
   ```bash
   # Verifies 250–400 registered assets across 10 categories, <5 MB total assets, <50 KB gzip app.js, <500 KB mobile, <800 KB desktop
   npm run pipeline:verify
   ```

---

## 4. Private Asset Inspection Gallery

Inspect all `323` assets by category, intended scene, depth plane, optimized byte size, SVG path count, anchor coordinates, color swatches, and source-vs-vector comparison sheets:

```bash
npm run gallery
# Open http://localhost:8125/gallery/
```

---

## 5. Automated Playwright & WCAG Contrast QA

Run the complete verification suite (`Chromium 1920/1440/1366/768/390/375`, `WebKit 390/375`, transition seams, `checkPixelContrast`, Slow-4G CDP throttling, reduced motion, reading mode, no-JS fallback, keyboard flow, EN/IT toggle, and all `10` routes):

```bash
PLAYWRIGHT_BROWSERS_PATH=/opt/ms-playwright npm run qa
```

Outputs inspectable PNG frames and `qa-captures/qa-report.json`. Any future content or scene layout adjustment should pass both `npm run pipeline:verify` and `npm run qa` with `0` contrast failures and `0` runtime errors before merging.
