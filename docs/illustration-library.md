# Illustration library: production and maintenance

The illustration library contains **280 distinct generated components** and a separate set of **40 engineered SVG assets**. The combined registry used by the site therefore contains 320 meaningful assets. The hero reference plate, ten replacement generations, team photographs, and alternate file formats are not counted as additional assets.

## Production facts

| Measure | Final generated library |
| --- | ---: |
| Unique generated IDs | 280 |
| Original component sheets | 14 × 20 objects |
| Additional refinement sheets | 2 × 4 and 1 × 2 replacements, same existing IDs |
| Selected production SVGs | 21 |
| Selected production WebPs | 259 |
| Selected production AVIFs | 0 |
| Selected file bytes, uncompressed total | 3,790,128 |
| Estimated compressed transfer total | 3,610,548 |
| Retained optimized SVG candidates | 280 |
| All retained SVG candidate bytes | 9,749,801 |
| Paths across the 21 selected SVGs | 520 |
| Maximum paths in one selected SVG | 59 |

These figures describe the generated component library. The site's complete asset budget also includes engineered diagrams, fonts, the hero, portraits, and editorial images. The separate measured performance report covers that complete deployment.

The original Nano Banana parallax skill and companion scripts were installed and read. The available environment did not contain a Gemini image-generation credential. The actual sheet artwork was generated using **OpenAI's built-in image-generation tool**, with the master reference and approved pilot attached. The manifests record that provider directly; they do not claim that these sheets were produced by Gemini or Nano Banana. The native Gemini generator remains available in the repository for future authorized generations.

## Meaningful categories

| Category | Generated components | Examples and purpose |
| --- | ---: | --- |
| Landscape and geology | 40 | Mountain horizons, terrain shelves, river sections, access roads, forest silhouettes |
| Industrial infrastructure | 40 | Gas regulation, wellhead equipment, switchgear, utility structures, workshops |
| Fuel-cell and machinery components | 40 | Conceptual enclosure, stack, manifolds, insulation, power electronics; combustion comparison machinery |
| Scientific materials | 20 | Ceramic specimens, porous tiles, current collectors, laboratory material holders |
| Industrial applications | 40 | Data-center architecture, remote gas processing, community utilities, rental equipment, mining |
| Foreground and transition framing | 40 | Pipeline apertures, enclosure panels, architectural columns, terrain and branch borders |
| Editorial and milestones | 20 | Research instruments, workbench, aviation context, document and collaboration symbols |
| Environmental comparison | 20 | Fuel containers, monitoring equipment, acoustic instruments, restoration illustrations |
| Technical details | 20 | Gauges, connectors, control elements, laboratory implements |
| **Generated total** | **280** | Each has its own ID, source crop, dimensions, anchors, provenance, and selected file |

The 40 separately engineered assets provide precise pathways, measured comparison geometry, electrochemical explanations, and other diagrams. Generated ceramic and machinery objects are conceptual illustrations. They do not specify Serenity's proprietary configuration, actual laboratory, product dimensions, or verified installations. Numerical claims and chemical pathways are rendered separately in HTML or engineered SVG.

## References and pilot gate

`artwork/visual-constitution.json` specifies the palette, lighting, perspective, simplification, linework, and depth conventions. `docs/storyboard.md` establishes scene purpose and continuity before mass production. `artwork/reference/` preserves the master plates.

The first 20 landscape objects were cleaned, traced, compressed, assembled into comparison evidence, and visually approved before production continued. Their intentionally simplified five-color SVGs are not lossless copies of the source engraving. The pilot retained a native SSIM screening floor of .70 and silhouette IoU floor of .95; its actual visual decision and measurements are preserved in `artwork/pilot/report.json`. The later delivery annotation records the switch from five AVIF selections to WebP for older Safari compatibility.

An initial library-finalization diagnostic compared those trimmed pilot exports with a differently trimmed crop. The 20 resulting diagnostic errors were invalid comparisons, not accepted quality failures. The original diagnostic and its correction are retained in `artwork/review/initial-finalization-crop-mismatch.json`. The finalizer now uses the explicit pilot acceptance contract and preserves all high-resolution replacements.

## Processing and selection

Every sheet was visually inspected before extraction. The sheet manifest supplies exact object ordering. The extractor locates the transparent gutters around the expected four-by-five grid, then produces one named crop per object. No arbitrary subdivision is used to increase the count.

The processing CLI validates input format, dimensions and alpha; removes low-alpha colored background debris; removes isolated pixels; quantizes the tracing input; runs VTracer and SVGO; normalizes IDs and viewBoxes; extracts bounds and anchors; produces WebP and AVIF alternatives; and records comparative quality and size. The default alpha cleanup floor is 32 out of 255. Most generated foreground pixels were near-opaque while the unwanted background debris had alpha near one.

SVG candidate quality is measured on both ivory and midnight backgrounds. After the pilot, the representative small-component gate uses SSIM ≥ .86 and silhouette IoU ≥ .95 at a 150 px maximum edge. Large replacement subjects use native detail up to 600 px for their comparison. A candidate cannot win solely because its file extension says SVG: it must retain suitable geometry and offer a reasonable byte and rendering cost. SVG receives a limited transfer premium for resolution independence, but large raw SVGs are avoided when a smaller raster preserves the engraving more faithfully.

All 280 components have optimized SVG candidates, but the detailed engraving in many objects produced costly path geometry. The final public generated library therefore uses 21 SVGs and 259 WebPs. This is a deliberate measured delivery choice, not a claim that the public site is composed entirely of vectors. All candidate SVGs remain available for editing, larger exports, or future simplification.

AVIF candidates are measured and preserved, but are not selected for the public scene images. Scene SVGs use image references rather than picture elements; WebP offers the intended wider Safari support without relying on an AVIF fallback inside those references.

### Raster resolution and quality

Core scene illustrations retain native dimensions, up to 640 px, and WebP quality 80. Secondary details are exported at a maximum edge of 200 px and quality 72, matching their roughly 150 px-or-smaller intended display role. The ten largest subjects were regenerated at higher resolution before export: data-center structural section, remote gas site, mining terrace, community houses, laboratory workbench, fuel-cell enclosure, planar stack, bolted base frame, lifted enclosure roof, and ventilated side panel. Their final raster widths are 539–640 px.

Every raster delivery encode starts from the immutable original RGBA crop, never from another lossy raster. It must pass SSIM ≥ .94 on ivory and midnight and silhouette IoU ≥ .95 **at its selected export resolution**. The minimum observed two-background SSIM across the final 259 WebPs is .952065. This metric measures export fidelity; it does not prove optical quality after arbitrary upscaling. The registry records each selected pixel size and its core or secondary role.

## Files and provenance

| Location | Contents |
| --- | --- |
| `artwork/sheets.json` | Fourteen base sheets, prompts, exact ordered IDs, scene roles, source hashes |
| `artwork/overrides.json` | Ten higher-resolution replacements, retaining their existing IDs |
| `artwork/registry.json` | Authoritative generated-asset metadata and selected public files |
| `artwork/asset-index.json` | Compact category and scene index |
| `artwork/sources/` | Seventeen original component/refinement sheets |
| `artwork/source-crops/` | Immutable, named, hashed individual RGBA crops |
| `artwork/prompts/` | Actual generation instructions |
| `artwork/processed/<id>/` | Optimized SVG/WebP/AVIF candidates, rendered vector previews, metrics |
| `artwork/replaced-candidates/` | Previous candidates for the ten replaced objects |
| `artwork/review/` | Source-versus-production contact sheets and visual-review evidence |
| `assets/universe/svg/` | Only the selected public component files; includes WebPs despite the historical folder name |

Each generated entry records its ID, category, name, source image, prompt, reference, intended scenes, viewBox, anchors, conceptual scale, depth, palette, bounds, selected format and bytes, path count, animation capabilities, dependencies, and reuse opportunities. Replacement entries preserve both generation histories. Source images and file sizes/hashes were verified after the final compression pass; `artwork/registry-validation.json` records the result.

The references guide palette and construction style rather than enforcing an exact set of raster pixel colors. Antialiasing and fine source engraving introduce neighboring colors. The tracing input is deliberately quantized; original raster detail remains available for delivery selection.

## Reproduction and maintenance

The ordinary website build uses committed production files and performs no image generation. To process an additional reviewed sheet, add explicit component identities to the sheet manifest, preserve the source PNG and its prompt, then run the following from the repository root:

```sh
python tools/assets/build-library.py --sheet sheet-example --workers 3
python tools/assets/finalize-library.py
python tools/assets/compress-delivery.py
python tools/assets/review-library.py
python tools/assets/audit-library.py
python tools/build-scenes.py
npm run build
```

For the existing ten high-resolution replacements, `python tools/assets/apply-highres.py` restores their reviewed extraction and processing before the compression step. Do not rerun a successful generation. SHA-based source caching prevents unnecessary processing. The initial `plan-library.py` scaffold intentionally refuses to overwrite the reviewed sheet manifest.

Normal finalization preserves reviewed delivery choices and replacement sources. `finalize-library.py --reselect` explicitly re-evaluates ordinary source candidates and must be followed by the raster compression and visual-review steps. The pilot and higher-resolution replacement contracts remain separate.

The lower-level `pipeline.py` supports single-image inspection, explicitly named sheet extraction, and single-asset processing; see `docs/asset-pipeline.md` for all CLI options and dependencies.

### Development inspector

```sh
python tools/assets/gallery.py --registry artwork/registry.json
```

The inspector binds locally, filters category and scene, sorts by bytes or SVG path count, shows dark and light backgrounds, and exposes source/production/provenance details. A static development-only gallery is also retained at `dev/asset-browser/index.html`. Neither inspector is included in deployment. The GitHub repository itself is public; “private asset browser” here means a local development tool, not a claim that committed source artwork is confidential.

### Intermediate storage

The gitignore rules exclude only reproducible duplicate crop PNGs, preoptimization traced/normalized SVGs, cleaned/tracing-input PNGs, and trial delivery encodes. Those files can remain on a working machine, but are not necessary to inspect or reproduce the library. Original sheets, named source crops, all ID-named optimized SVG/WebP/AVIF candidates, vector previews, comparison JSON, prompts, references, and before/after contact sheets remain versioned. The entire public library is separated from these source and review artifacts.
