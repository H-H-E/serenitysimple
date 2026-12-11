# Independent illustration and composition review

Review date: 2026-12-11. Reviewer: implementation illustration agent, independently checking the compiled website after illustration production.

## Scope and evidence

The review covers the complete generated library, its source-versus-production comparisons, the ten larger replacement subjects, and the actual compiled `dist` site. The first frozen build was captured at 1440 × 900 and 390 × 844: the opening plus all 16 scene rests at each size, for **34 screenshots**. The capture report contains no runtime errors, broken visible images, horizontal overflow, or reported text-boundary issues.

The captured index SHA-256 is `2864c5182f60dc302f96265e4fd45d7de9120770752b06369971fce9c8313578`. These are real Chromium headless-shell screenshots of the built files served from the same process tree, not design mockups. All 34 frames and six overview sheets are under `docs/qa-art-review/`. The runner is `tools/qa/art-review.py`.

This review is a visual and illustration-quality pass. It supplements the full accessibility, transition, WebKit, keyboard, reduced-motion, network, and performance tests elsewhere in the repository. It does not claim physical iPhone Safari testing or field Core Web Vitals.

## Exact production inventory

The actual image-generation provider was **OpenAI's built-in image-generation tool**. Nano Banana's skill, compositional approach, alpha workflow, and QA guidance were used, and its native scripts were installed, but native Gemini generation was unavailable because no Gemini credential was configured. The manifests state the actual provider.

There are **280 unique generated assets**, produced as fourteen sheets of twenty objects. Two subsequent four-object refinement sheets and a final two-object sheet replace ten of those existing IDs; they do not inflate the total. Forty separately engineered SVG assets bring the complete scene library to **320 unique assets**. Photographs, the hero plate, alternate formats, and superseded generations are excluded from that count.

| Generated category | Count |
| --- | ---: |
| Landscape and geology | 40 |
| Industrial infrastructure | 40 |
| Fuel-cell and machinery components | 40 |
| Scientific material illustrations | 20 |
| Industrial applications | 40 |
| Foreground and transition framing | 40 |
| Editorial and milestone illustrations | 20 |
| Environmental comparison illustrations | 20 |
| Technical details and symbols | 20 |
| **Total generated** | **280** |

The selected generated delivery library is **21 SVGs and 259 WebPs**, totaling **3,790,128 uncompressed file bytes** and an estimated **3,610,548 compressed transfer bytes**. All 280 optimized SVG alternatives remain outside deployment, totaling 9,749,801 bytes. Selected SVGs contain 520 paths in total, with a maximum of 59 paths in one selected file. The public generated-asset folder contains exactly 280 files and no unselected format duplicates.

Every generated asset has all required manifest fields. Selected and source hashes, selected byte sizes, source paths, reference paths, and all 280 SVG candidate paths were checked by `tools/assets/audit-library.py`. `artwork/registry-validation.json` records zero errors. No original artwork or source-crop directory appears in the compiled public site.

The component count represents distinct usable objects: separate machinery, architectural elements, terrain forms, scientific specimens, or transition framing. Objects were not split into arbitrary fragments to reach the count. Two originally requested basalt aperture halves actually rendered as steel flanges; their IDs and names were corrected to describe the generated artwork rather than retaining a misleading description.

## Export quality

All fourteen final source-versus-production comparison sheets were visually reviewed. The isolated silhouettes are intact, their objects remain recognizable, and extraction gutters do not carry adjacent objects into a crop. The upper-left lighting, restrained copper, mineral surfaces, and graphite linework remain coherent across categories. The source-to-export contact sheets are retained under `artwork/review/`.

The ten larger replacement subjects were reviewed individually at their intended large scale: gas processing installation, data-center architectural section, mining terrace, community housing cluster, laboratory workbench, fuel-cell enclosure, planar stack, base frame, lifted enclosure roof, and ventilated side panel. Their final raster widths are 539–640 px. Their new sources retain the same IDs, and the registry preserves both generation histories.

Core scene WebPs retain native resolution up to 640 px at quality 80. Secondary details are limited to a 200 px maximum edge at quality 72. Every final WebP passes SSIM ≥ .94 on both ivory and midnight backgrounds and silhouette IoU ≥ .95 at its export resolution; the minimum observed two-background SSIM is **.952065**. These are export fidelity checks, not a guarantee of lossless conversion or unlimited enlargement.

The pilot's simpler five-color SVG silhouettes use their documented visual acceptance contract. The remaining native SVG candidates are retained as editable alternatives; not all are preferable for public delivery. Fine industrial engraving often becomes more faithful and less expensive as WebP than as traced paths. The public format mix is therefore intentionally raster-heavy, despite the availability of all 280 SVG candidates.

## Scene assessment

### Opening and identity

The opening clearly explains that Serenity is developing compact fuel-cell systems using suitable gas to make local electricity. The large wordmark sits between the mountain planes, and the small industrial installation supplies a concrete destination for the visual journey. The retained brand mark remains legible. The warm ivory, deep graphite, restrained color, and disciplined text placement establish a coherent industrial editorial identity.

On mobile, the copy and calls to action remain stable above the landscape. The smaller wordmark and portrait terrain arrangement are deliberately composed rather than simply cropping the desktop frame. The hero has the richest atmospheric treatment; later scenes are more diagrammatic.

### Machinery and scientific explanation

The combustion and fuel-cell illustrations are clearly separated and identified as conceptual. The exploded system uses the newly sharpened stack and base frame effectively. The distinction between the generated machinery and Serenity's actual proprietary configuration is present in the reading pocket.

The electrochemical scene keeps equations and pathway labels in engineered geometry and live text, separate from decorative material specimens. The mobile view retains the air-electrode and fuel-electrode reactions, distinct fuel/oxide-ion/electron keys, and the hydrogen-example qualification. No generated typography is used to carry scientific meaning.

The footprint scene displays its development target explicitly, and the 1 m³ claim is not presented as demonstrated output from the reported 100 W generator. The environmental view identifies its 1,000-unit comparison as a modeled case rather than a deployed fleet. Those qualifiers remain visible at mobile rest positions.

### Industrial applications and research

The enlarged data-center cross-section and gas-site assembly retain clean silhouettes and readable construction details. The data-center language describes potential modular, auxiliary, and distributed applications and does not imply an existing hyperscale customer or gigawatt-scale capability. The research workbench is recognizably illustrative; the scene explicitly says it is not a photograph of Serenity's facilities.

One visual/content mismatch was detected in the initial scene 11 capture: the default remote-utilities text appeared over the mining illustration. This exposed a selector defect: SVG groups had `data-application` attributes but did not have the class targeted by the hidden-state CSS. The selector was corrected so each tab selects its own illustration. Focused post-fix verification passed for all three states at both sizes, as recorded below; the initial 34-frame evidence is retained rather than silently replaced.

### People, news, future, and contact

Actual leadership photographs remain the focal point of the people scene. They have not been generated or vectorized. The news view separates dated editorial entries and points directly to the archive. The future landscape expressly calls itself a potential future, so it does not read as a map of current deployments.

The mobile contact frame keeps the inquiry action, actual email address, leadership contact, and supporting links within the viewport. Its deliberately quieter composition gives the final action room; it does not reproduce the visual density of the opening.

## Material limitations and decisions

The first full-size review found softness in two scene-4 parts: the lifted enclosure roof and ventilated side panel. Their original sources were approximately 200–300 px wide. Existing SVG alternatives were rendered at roughly 520 px and rejected because the traces introduced irregular engineering edges, uneven ventilation slats, and lost fastener detail; that comparison remains in `artwork/review/roof-panel-scene-size.webp`. The issue was then resolved with one additional two-object transparent generation, replacing the same two IDs. The selected roof is now 640 × 266 px / 34,568 bytes, and the panel is 554 × 640 px / 59,686 bytes, both quality-80 WebPs. Their combined size is 94,254 bytes; their minimum two-background SSIM is .9954, and silhouette IoU is 1.0. The cleaner final rendering is retained in `artwork/review/highres-final-panels.webp`. Neither raster is described as resolution-independent.

The detailed source engraving does not survive tracing without some simplification. The complete SVG set is useful source material and a maintained conversion deliverable, but it should not be described as 280 lossless vector reproductions. Quantitative diagrams remain separate engineered SVGs.

Later chapters use editorial object assemblies, technical detail strips, and controlled negative space. They are less densely landscape-driven than the hero. This visible art-direction choice protects reading pockets and rendering cost; it should not be advertised as a uniformly full-bleed panoramic landscape in every chapter.

The artwork's technical realism is illustrative. It has not been certified as an engineering drawing, actual equipment configuration, documentary facility record, or proof of a commercial deployment. These boundaries are stated in the website where the relevant illustrations appear.

The asset inspector is a development tool excluded from deployment. The GitHub repository is public, so committed artwork is not confidential merely because the inspector is local.

## Focused application-tab verification

The final rebuilt index SHA-256 is `a38965ae4f5615f229d007d4ec7bbdc7977067363da574acfadb33e8b4105127`. Eight further frames were captured at 1440 × 900 and 390 × 844: the corrected scene 4 at each size, plus all three application tabs at each size. They are retained under `docs/qa-art-review/corrections/`; `tools/qa/art-correction-review.py` reproduces them.

All six application-art visibility checks passed. The community houses, rental trailer, and mining terrace/truck now form distinct primary compositions matching the selected copy. Visual inspection confirmed this behavior at both sizes. The refined roof and side panel remain clean and legible in the actual exploded-system scene. The correction report records zero runtime errors and zero overflow or broken-image issues.

The combined independent review therefore retains 42 real browser frames: 34 broad baseline frames and eight targeted correction frames. The final two source replacements and selector correction resolve the two substantive issues identified during this pass. No remaining material illustration defect was identified in these reviewed views.
