# Serenity Power — Follow the Energy

A complete static company website built as a sixteen-scene illustrated industrial atlas. This review branch does not replace the production website. It includes the cinematic experience, a complete English reading edition, the retained Italian edition, a full news archive, three complete career postings, actual leadership photographs and local email-draft inquiry forms.

The production app has no runtime dependencies, WebGL, animation framework, analytics or image-generation calls. A reversible scroll compositor mounts at most two SVG scene shells. Desktop and portrait compositions use separate coordinates. On mobile, the copy stays in a stable reading position while the illustration moves.

## Run and build

Node 22+ is sufficient to package the checked-in site. Python 3.12 is needed only to regenerate content or use development tools.

```sh
npm run build
npm run preview
```

Open `http://localhost:8124`. The build writes an allowlisted `dist/` directory. Do not publish the repository root: it contains original artwork, evidence, screenshots and private development utilities. No package installation is needed for the public app or production build.

After editing content builders or asset formats:

```sh
npm run generate
npm run build
```

`npm run dev` serves the source checkout. Never edit generated `dist/` directly.

## Binary delivery bundles

The repository stores changed binary assets in three deterministic, checksummed gzip-tar bundles under `delivery/`, split into parts of at most 2,000,000 bytes. This packaging makes the complete artwork and QA deliverable practical to upload through the connected GitHub app. Text, code, JSON and every SVG remain ordinary reviewable files. Six full-scene contact sheets and two correction overviews also remain directly visible on GitHub.

`npm run build` verifies and restores only the public binary assets before creating exactly the same `dist/` output. No network, secret, package installation or image generation is involved. To use the source server alone, run `node tools/restore-delivery.mjs` first. For the complete artwork library, source crops, all raster candidates and captured QA images:

```sh
node tools/restore-delivery.mjs --all
```

Every restored file has its original path and exact bytes. `delivery/manifest.json` records its size, SHA-256 and original Git blob SHA, plus hashes for every archive part and combined stream. Restoration refuses unsafe paths, symlinks, corrupt archives and accidental overwrites of locally edited binaries. The restored files are ignored individually; their checked-in archives are the source of record. See `delivery/README.md` for repacking after intentional edits.

## Review routes

| Route | Purpose |
| --- | --- |
| `/` | Sixteen-scene cinematic experience |
| `/?view=reading` | Complete semantic document |
| `/#technology` | Direct technology comparison |
| `/#team` | Actual leadership photographs and current roles |
| `/news/` | Five company releases and eight external news items |
| `/careers/` | Three published roles with complete descriptions |
| `/it/` | Retained Italian edition and release translations |
| `/#contact` | Company contact and inquiry entry point |

Reduced-motion preferences select the document view. With JavaScript disabled, the complete document remains visible and the direct email link works. The interactive form prepares a preview and a `mailto:` link locally. It does not send or upload a message; visitors choose whether to open their mail app or copy the draft.

## Company evidence

The live source was audited on 11 December 2026, including completed counters, navigation, news, careers, the Italian edition and mobile layouts.

| File | Contents |
| --- | --- |
| `data/content-inventory.json` | Source items and original URLs |
| `data/coverage-matrix.json` | Each source item's implemented destination |
| `data/claims.json` | Claim status, source, qualifications and uncertainty |
| `data/site-content.json` | Complete extracted release, career and team content |
| `data/source-documents.json` | Original document download references |
| `data/editorial-media.json` | Original news photographs and optimized export provenance |
| `docs/content-audit.md` | Source discrepancies and editorial decisions |
| `docs/content-verification.json` | Automated migration checks |

The compact 300 kW system is a **development target**. The company-reported 100 W integrated generator and 1 kW development work are separate milestones. The 1,000-unit environmental illustration is a **modeled scenario**, not an installed fleet. The source does not publish the rating, duty cycle or emissions factors behind every environmental estimate. Do not attach these estimates to the 300 kW comparison by inference. Funding headlines, exact body amounts, historical roles and publication/dateline differences retain their context.

Machinery and laboratory artwork is conceptual. It is not a proprietary engineering drawing, a photograph of a Serenity facility or deployment evidence. The electrochemical diagram separates gas, oxide-ion and external electron paths. Quantitative charts and volume comparisons use authored geometry.

## Illustration library

There are **320 registered illustrations**: 280 independently addressable generated components and 40 authored technical diagrams. All 280 generated components have optimized SVG candidates. The production selection is 21 generated SVGs, 259 WebP alternatives and all 40 authored SVGs. Actual leadership and news photographs are additional assets and do not count toward this total.

Original sheets, master references, exact prompts, source crops, all SVG candidates, measured comparisons, anchors, depth planes, scene assignments and generation history live under `artwork/`. Only selected production files enter `dist/`.

The requested Nano Banana Parallax skill is installed verbatim with its companion scripts and Apache-2.0 license under `.agents/skills/nano-banana-parallax/`, pinned to upstream commit `482f4ef68d6faf4daca4443aca7a63d073f8f21d`. Its composition, reference, alpha-processing, continuity and QA workflow informed this implementation. No Gemini credential was available, so **the source images were generated with the available OpenAI image tool, not Nano Banana**. The manifests record that actual provider. A resumable native Gemini wrapper is included for an environment with an authorized key; the deployed site never calls it.

See `docs/asset-pipeline.md`, `docs/illustration-library.md`, `docs/illustration-review.md`, `artwork/visual-constitution.json`, both asset registries and `artwork/library-finalization.json`.

The asset gallery is a local development utility:

```sh
python -m pip install -r requirements-assets.txt
python tools/assets/gallery.py --registry artwork/registry.json --port 8190
```

Open `http://127.0.0.1:8190`. It combines the generated and engineered registries. It is excluded from deployment; the existing GitHub repository itself remains public. The source checkout also includes `dev/asset-browser/`.

## Architecture

| Source | Responsibility |
| --- | --- |
| `tools/build-site.py` | Main semantic content, controls and technical appendix |
| `tools/build-content.py` | News, careers and Italian pages |
| `tools/build-scenes.py` | Placement, portrait coordinates, precise geometry and SVG compilation |
| `data/scenes.json` | Generated scene manifest, anchors, depth, reading pockets and transitions |
| `assets/universe.v1.js` | Scroll state, culling, preloading, dialogs, comparisons and local drafts |
| `assets/boot.v1.js` | Pre-paint layout selection to prevent loading shifts |
| `assets/universe.v1.css` | Typography, responsive composition and motion preferences |
| `tools/build-production.mjs` | Public allowlist, content addressing and measured build budgets |

The packager fingerprints images, fonts, CSS and JavaScript into `/assets/cache/`, rewrites deployed references and gives these immutable caching. Source paths remain readable. Scene shells retain stable paths and shorter cache lifetimes because the compositor requests them by scene ID. `reports/production-asset-map.json` records rewritten paths.

See `docs/storyboard.md` for sightlines and continuity and `docs/deployment.md` for Vercel and maintenance. Update the evidence manifest before changing a claim. Regenerate scene shells whenever selected asset formats change. Preserve full release bodies, dates, links, photographs and downloads when adding news.

## Quality assurance

```sh
python -m pip install -r tools/qa/requirements.txt
python -m playwright install chromium webkit
npm ci --prefix tools/qa
node tools/restore-delivery.mjs --all
npm run build
python tools/qa/check-content.py
python tools/qa/review.py --serve --directory dist --out docs/qa-final
node tools/qa/performance.mjs --serve --root dist --out docs/performance
```

Use `SERENITY_CHROMIUM=/absolute/path/to/chromium` or the performance script's `--chrome` option when needed. Review tools start their own servers and never send inquiry messages.

Deterministic captures use `/?p=0.42&screenshot=1` or `await window.__SERENITY_QA__.setProgress(0.42)`. The controller reports scene intervals, reading stops, transition bounds and readiness. Readiness waits for current artwork, fonts and settled rendering frames.

The main viewports are 1920×1080, 1440×900, 1366×768, 768×1024, 390×844 and 375×667. The suite captures all 16 rests and three points in every transition at each size, plus reverse travel, reading mode, reduced motion, no JavaScript, keyboard controls, local drafts, pixel contrast, broken assets and slow loading. WebKit uses an iPhone profile; this is not a physical iPhone test.

Read the actual results in `docs/qa-final/` and `docs/performance/`. `reports/build-inventory.json` contains exact raw and compressed file sizes. Targets are under 500 KB initial mobile transfer, 800 KB desktop, 50 KB compressed app JavaScript and 5 MB of public assets, with Lighthouse mobile 95+, LCP under 2.5 seconds and CLS under 0.05. Field INP is not established by local Lighthouse.

## Typography and rights

Commissioner and Brygada 1918 Latin variable WOFF2 files are self-hosted with their SIL Open Font Licenses. The existing company identity, team portraits and news photographs are retained for this company-site redesign with source provenance. They are not presented as newly licensed stock assets. Generated imagery is separately identified. The installed skill retains its upstream Apache-2.0 license and notices.
