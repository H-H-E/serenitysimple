# Illustration production and maintenance

## What was installed and what actually generated the images

The requested [Nano Banana Parallax skill](https://github.com/google-gemini/demolab/tree/482f4ef68d6faf4daca4443aca7a63d073f8f21d/skills/nano-banana-parallax) is installed verbatim under `.agents/skills/nano-banana-parallax`. Its Apache-2.0 license, complete generation and QA scripts, prompt recipes, package lock and pinned source commit are retained. The installation adds an `UPSTREAM.json` provenance record and local ignore rules. Original upstream files are unmodified.

The build environment had no `GEMINI_API_KEY` or `GOOGLE_API_KEY`. Consequently, **no native Nano Banana generation was performed in this implementation session**. The images supplied to this pipeline were generated through the available OpenAI image tool. Each sheet records that actual provider. The reference workflow, alpha inspection, composition discipline, continuity rules and pixel-contrast checker remain based on the requested skill. This distinction must remain in future reporting.

Native Nano Banana generation is available through the installed script and the resumable wrapper described below. It requires a separately configured environment credential. Credentials are read only by the upstream SDK; the production website makes no image-generation calls.

## Directories and public boundary

| Directory | Purpose | Public deployment |
| --- | --- | --- |
| `artwork/reference/` | Generated master composition and approved style references | Excluded |
| `artwork/sources/` | Original generated sheets, untouched | Excluded |
| `artwork/extracted/` | Named source crops, reviewed crop layouts and contact sheets | Excluded |
| `artwork/source-crops/` | Content-addressed originals preserved by the processor | Excluded |
| `artwork/processed/` | Cleaned PNGs, candidate SVG/WebP/AVIF files, rendered comparisons and measurements | Excluded |
| `artwork/registry.json` | Full provenance, geometry, anchors, scene assignments, byte and path counts | Excluded |
| `assets/universe/` | Selected production images and SVG components | Included only when referenced by the build |
| `tools/assets/` | Generation, processing and local inspection tools | Excluded |
| `.agents/skills/nano-banana-parallax/` | Pinned upstream skill and QA tools | Excluded |

Source artwork is retained separately from selected production assets. A production build must use an allowlist rather than publishing the repository root. Genuine leadership photographs stay raster images and are outside the illustration quota.

## Restore the binary source library

Binary source sheets, reference plates, crops, raster candidates and visual QA evidence are retained byte-for-byte in the checked-in `delivery/` bundles. SVGs, manifests, prompts and code remain ordinary files. Restore all binary paths before inspecting or processing the full library:

```sh
node tools/restore-delivery.mjs --all
```

The restore command requires only Node 22+, verifies SHA-256 and sizes at part, combined gzip, tar and individual-file levels, and extracts only manifest-listed paths. It rejects links and traversal paths. It does not silently replace changed local images: repack an intentional edit, or use `--force` deliberately to recover the archived copy.

`npm run build` automatically restores only the public binary assets. Original/source and QA files never enter deployment. After creating or editing artwork, update the delivery bundles using `python tools/pack-delivery.py --base 0a7939b2553e3bab5cfdbe0f9fed72a39642fd18`; add explicit `--add path` arguments for new untracked binaries. `delivery/README.md` documents deterministic packing and maintenance. Original paths, per-file checksums and Git blob SHAs are listed in `delivery/manifest.json`.

## Install the development dependencies

```sh
python -m pip install -r requirements-assets.txt
npm ci --prefix tools/assets
npm ci --prefix .agents/skills/nano-banana-parallax/scripts
npx --prefix .agents/skills/nano-banana-parallax/scripts playwright install chromium webkit
```

Python dependencies are pinned in `requirements-assets.txt`. SVGO 4 and the native image SDK dependencies have package locks. No Python, tracing library, SDK or Playwright dependency is sent to the browser.

## Native generation, caching and restart behavior

Create a JSON manifest containing a `jobs` array. Each job needs `id`, `prompt`, `output`, and `phase`; optional fields are `references`, `background`, `model`, `ratio`, and `size`.

```json
{
  "pilotApproved": false,
  "jobs": [{
    "id": "gas-regulator-pilot",
    "phase": "pilot",
    "prompt": "Isolated vector-ready gas regulator assembly. Three-quarter architectural projection, graphite contours, ivory surfaces and restrained copper; clean closed shapes, no text, no texture, true transparent RGBA.",
    "output": "artwork/sources/gas-regulator-pilot.png",
    "references": ["artwork/reference/master-composition.png"],
    "background": "transparent",
    "size": "4K",
    "ratio": "16:9"
  }]
}
```

Inspect without generating:

```sh
node tools/assets/generate.mjs --manifest artwork/generation-plan.json --dry-run
```

With an appropriate credential already present in the environment, generate the pilot, inspect and vectorize it, assemble a representative scene, then approve the remaining jobs:

```sh
node tools/assets/generate.mjs --manifest artwork/generation-plan.json --limit 1
node tools/assets/generate.mjs --manifest artwork/generation-plan.json --pilot-approved
```

The wrapper runs one request at a time. A SHA-256 fingerprint includes the exact prompt, options and reference file contents. The checkpoint skips only successful files whose output hash still matches; it never silently accepts changed source material. Persistent failures stop the run after the upstream script's bounded retry policy. Use `--retry-failed` only after resolving the failure. Completed outputs are preserved. Environment values are never printed or stored in checkpoints.

## Input checks and extraction

```sh
python tools/assets/pipeline.py inspect artwork/sources/sheet-landscape-a.png
```

The processor validates the file and pixel dimensions, rejects animation and unexpectedly large inputs, applies EXIF orientation, and measures actual zero-alpha, partial-alpha and opaque pixels. An alpha channel alone does not prove transparency. An illustration with less than 1% fully transparent pixels fails unless explicitly declared an opaque plate using `--opaque-ok`.

Asset sheets are extracted from reviewed named boxes. The format is:

```json
{
  "sheetSize": [1374, 1145],
  "assets": [{ "id": "landscape-alpine-ridgeline", "box": [0, 0, 344, 229] }]
}
```

```sh
python tools/assets/pipeline.py extract \
  --input artwork/sources/sheet-landscape-a.png \
  --layout artwork/layouts/landscape-a.json \
  --output-dir artwork/extracted/sheet-landscape-a
```

The batch wrapper `build-library.py` proposes gutters near the expected 4×5 grid using alpha projections, writes each exact crop and generates a contact sheet. Review the crops before accepting them. A connected region is not automatically a meaningful asset; only the named, planned objects count toward the library. Multi-part objects such as server racks must stay grouped.

## Processing one illustration

```sh
python tools/assets/pipeline.py process \
  --input artwork/extracted/sheet-landscape-a/landscape-alpine-ridgeline.png \
  --id landscape-alpine-ridgeline \
  --category landscape --scenes edge,future,contact \
  --metadata artwork/extracted/sheet-landscape-a/landscape-alpine-ridgeline.json \
  --output-dir assets/universe/svg \
  --source-dir artwork/source-crops \
  --work-dir artwork/processed \
  --registry artwork/registry.json \
  --alpha-floor 32 --trim --colors 7 --format auto
```

The command:

1. Archives the original with a content hash and inspects actual transparency.
2. Removes low-alpha fringe and tiny disconnected pixels using explicit thresholds; records the changes.
3. Optionally trims to the cleaned bounds and records the crop coordinates.
4. Quantizes visible illustration colors; keeps invisible pixels from wasting palette entries.
5. Traces with VTracer, or Potrace when installed and requested for monochrome work.
6. Simplifies curves at a tolerance expressed in final output pixels and precision.
7. Rejects active SVG content, external references and embedded raster payloads.
8. Preserves the viewBox, optimizes using SVGO, and prefixes IDs deterministically.
9. Produces WebP and AVIF alternatives, renders the SVG back to raster, and measures all alternatives.
10. Registers only an eligible selected candidate, including geometry, palette, source hash, provenance, path count and byte sizes.

No original is overwritten. Raster candidates retain the cleaned original colors and fine detail; quantization is applied only to the tracing candidate. The actual output may be SVG, WebP or AVIF. The `--format svg` option is a deliberate vector preference; it must still satisfy the configured quality gates. Automatic selection compares SVG gzip size with actual raster size, because an uncompressed SVG byte count is not its typical network transfer. Both numbers remain available.

For real photographs use `--photograph --opaque-ok`. That bypasses quantization and tracing. For scientific diagrams use **authored geometry** and the `register-svg` command, never generated pixels as quantitative evidence:

```sh
python tools/assets/pipeline.py register-svg \
  --input artwork/geometry/electrolyte.svg --id electrolyte \
  --category science --scenes electrochemistry \
  --output-dir assets/universe/svg --registry artwork/registry.json
```

## Quality metrics and the pilot decision

Every processed asset has a `comparison.json` with actual SVG, WebP and AVIF sizes, luminance SSIM on ivory and midnight backgrounds, mean and 95th-percentile RGB error, and alpha silhouette intersection-over-union. The default processor thresholds are SSIM ≥0.90 and alpha IoU ≥0.95. These are internal screening thresholds, not measurements of design quality or user requirements.

The first generated landscape sheet contained many alpha=1 background pixels and near-opaque alpha=252/253 artwork. Alpha-floor 32 removed the colored fringe while preserving the silhouettes. The untouched original remains available.

Pilot tracing deliberately reduces generated fine engraving to five to seven flat colors. A representative seven-color ridge measured approximately 0.765 native-size SSIM and 0.980 silhouette IoU; at 150 CSS pixels wide, SSIM was approximately 0.889 on ivory and 0.902 on midnight. Visual inspection confirmed the contour remained clear while some fine source linework was simplified. A five-color variant used 11 SVG paths and 12.4 KB raw / 5.3 KB gzip. Therefore the landscape pilot uses an explicitly recorded relaxed SSIM threshold of 0.70 with the silhouette threshold retained at 0.95. This is a documented editorial choice for supporting landscape layers, not a claim of lossless conversion. Detailed hero artwork stays raster; components whose important details do not survive should remain raster or be regenerated with simpler source geometry.

Do not loosen thresholds silently to reach an SVG quota. Review the source, processed preview, intended on-screen size and byte costs. Important machinery connections, quantitative diagrams, small text and actual faces require stricter handling than distant terrain.

## Local-only visual asset browser

```sh
python tools/assets/gallery.py --registry artwork/registry.json --port 8190
```

Open `http://127.0.0.1:8190`. The gallery filters by category and scene, searches metadata, sorts by byte size or path count, switches preview backgrounds, and displays every asset's provenance and anchors. The server binds only to loopback and serves only registered image paths. It is absent from the public site and deployment output.

When opening `artwork/registry.json`, the gallery also includes its sibling `engineered-registry.json`, deduplicating by ID. Use `--extra-registry FILE` to add another explicit registry. The forty engineered assets are reproducible with `python tools/assets/engineered.py`; their source SVGs live under `artwork/geometry/`, production files under `assets/universe/engineered/`. Their source claims, formulas and geometry parameters are recorded separately from raster-generated artwork. Grid cells and individual contour lines are never counted as additional assets.

## QA integration

The original skill's pixel checker is imported from `.agents/skills/nano-banana-parallax/scripts/layer_pipeline.mjs`. The application exposes deterministic `?p=0..1`, `?screenshot=1`, and `?reducedMotion=1` controls. In screenshot mode the app must wait for fonts and visible assets, settle two animation frames, then set `body.id = "screenshot-ready"`.

`window.__QA_TEXT_BOXES__`, when supplied, contains the visible text's actual bounds, color, size and weight. The pixel checker compares the text color to the actual screenshot background, including the bottom line, low-contrast subregions and busy edges. Keep body text checks strict even when a monumental title is intentionally partially occluded.

Run the original capture tool against a local build, and use the project's extended tests for all six specified viewports, transition boundaries, keyboard navigation, no-JavaScript fallback and WebKit. A WebKit emulator provides useful Safari engine coverage but does not replace a test on an actual older iPhone.
