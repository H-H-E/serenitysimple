# Final content and browser review

Review date: December 11, 2026. The deployed files reviewed were the separate Vercel-ready `dist` output, not the current production website. The content hash of the tested build and its scene files are recorded in `docs/qa-final/build-snapshot-final.json`.

## Outcome

The final review has **62 passing automated acceptance checks**, **1,206 passing pixel-level reading-region checks**, no visible image-loading failures, no document or substantive text overflow, no application runtime errors and no recorded Content Security Policy violations. The complete six-viewport matrix contains **366 principal screenshots**: 16 scene rests plus the start, middle and end of every one of the 15 transitions at each viewport. Eighteen additional reverse-travel frames, sixteen WebKit frames, application-tab states and the reading/fallback captures accompany that matrix.

The viewport matrix is 1920 × 1080, 1440 × 900, 1366 × 768, 768 × 1024, 390 × 844 and 375 × 667. Full-resolution screenshots use WebP quality 85. The screenshots and contact sheets are review evidence and are excluded from the public deployment.

| Review | Result |
| --- | --- |
| Principal cinematic capture matrix | 366 / 366 frames retained |
| Automated acceptance checks | 62 / 62 pass |
| Pixel-level reading regions | 1,206 / 1,206 pass |
| Exact reverse screenshot comparisons | 18 / 18 pass |
| Normal-scroll transform reversibility | 6 / 6 pass with one-scroll-pixel progress tolerance |
| Application illustration selection | 18 / 18 checks across all three choices and six viewports |
| WebKit mobile scenes | 16 / 16 render the expected active scene |
| Static news/careers/Italian page checks | 12 / 12 pass |
| Content destination mappings | 53 / 53 verified |
| Full news/career preservation records | 16 / 16 verified |
| Broken local links and duplicate IDs | 0 |
| Application runtime and CSP errors | 0 |

The source-preservation checks cover five complete company releases, three complete career descriptions and eight external-news records. All original publication-date precision, funding amounts and source/download links are retained. All four actual leadership portraits match their original downloaded files. Seven real company editorial images are preserved separately and locally served as responsive WebP images; no documentary photograph was generated or replaced.

## Findings corrected during review

The first complete capture pass found that the default remote-utilities application also displayed mining and rental illustrations. SVG groups did not apply the HTML `hidden` attribute through the original selector. The selector now applies directly to the application groups. The final test checks computed display states for every tab in every viewport, and its captured states show only the selected primary application illustration.

Three reading pockets needed clearer separation from foreground art: the small-phone research note, the small-phone news-archive action and a desktop team action. The scene framing was adjusted and all three regions passed the repeated pixel audit. The text itself was preserved.

The first strict reverse screenshot comparisons revealed small differences caused by scroll-pixel rounding and a header transition captured before it had settled. Deterministic capture mode now holds exact progress, ignores pointer movement and settles the header/chart transitions. Eighteen lossless image hashes now match exactly. A separate test uses normal user scroll behavior, without capture mode, and verifies that the scene transforms return to the same positions within one-scroll-pixel progress tolerance.

The browser test harness initially used an evaluation-based polling helper that was blocked by the site's strict CSP after same-document navigation. The harness now polls with browser automation evaluation. The site's CSP was retained; `unsafe-eval` was not added. The complete first-pass report remains in `docs/qa-final/history/initial-matrix-report.json`, alongside the final scoped regression evidence.

## Measured laboratory observations

The final browser sample used Chromium at 390 × 844, device scale factor 1, fourfold CPU slowdown, 150 ms latency, 1.6 Mbit/s download throughput and a cold cache. The local server sent actual gzip-compressed transfers and the production security headers. It measured:

| Observation | Measured value |
| --- | ---: |
| Initial mobile transfer, including headers | 354,887 bytes |
| Initial desktop transfer, separate 1440 × 900 cold load | 607,178 bytes |
| Mobile LCP | 948 ms |
| Mobile CLS | 0 |
| Maximum Event Timing duration in eight representative interactions | 56 ms |
| Automated scene-ready wait, including network-idle and readiness gates | 3.128 s |

The interaction sample covered technology navigation, five comparison selections and dialog open/close. Its 56 ms result is a laboratory Event Timing sample, not a field INP claim. The separate Lighthouse and full production-byte reports provide the broader performance result. Vercel edge compression and real visitor hardware/network conditions can differ from this local measurement.

## Visual and subject-matter review

The final desktop and small-phone scene sheets, transition sheets and focused reading-pocket captures were visually inspected. The engineering illustrations remain visually separate from the prose. The team uses genuine photographs, and the final contact controls remain visible against a stable reading area. Physical wipes, apertures and structural occluders carry the transition sequences; the current scene and upcoming scene are the only large scene shells mounted during ordinary travel.

From an investor's perspective, the site distinguishes the reported 100 W generator, the funded 1 kW-class development project and the separate 300 kW system-volume target. The model of 1,000 units is explicitly hypothetical. It does not present funding announcements as revenue, deployed units or customer endorsements.

From an industrial customer's perspective, the five source markets remain accessible, the fuel discussion states conditioning and suitability requirements, and the comparison preserves all five source rows. The contact process prepares an email for the visitor to review and send. Tests did not send any messages or follow a `mailto:` link.

From a fuel-cell research perspective, the oxygen-ion pathway, fuel pathway and external electron circuit are distinct. The hydrogen example uses balanced half-reactions. The illustration is labeled conceptual, carbon-containing fuels are acknowledged to produce CO₂, and generated laboratory imagery is not described as documentary photography.

From a frontend engineering perspective, the review verifies direct section navigation, limited mounted scene shells, runtime asset loading, a complete HTML comparison, labeled controls, named dialogs, keyboard closing behavior and complete reading/reduced-motion/no-JavaScript alternatives. Contact forms cannot leak details through an accidental JavaScript-disabled URL submission.

## Practical limits

WebKit testing used the Playwright engine with a mobile viewport and iPhone user agent. All sixteen expected scenes rendered. This is not a physical iPhone or an installed iOS Safari test; that hardware was not available. No field Core Web Vitals or real-user INP data were collected. The original downloadable DOCX press releases remain linked at the current company origin, as documented in the content audit; a later authorized domain cutover must retain those document URLs or migrate them deliberately.

## Evidence map

- `docs/qa-report.json` and `docs/qa-final/report.json`: final consolidated results.
- `docs/qa-final/`: all scene, transition, application-state, reverse, WebKit and fallback captures.
- `docs/qa-final/contact-sheets/`: labeled review sheets for all six viewports and all transition groups.
- `docs/qa-documents-final/`: final news, career and Italian-page captures and results.
- `docs/content-verification.json`: full-copy preservation, routes, links and portrait identity.
- `data/coverage-matrix.json`: all source content mapped to verified destinations.
- `data/claims.json`: source and qualification for each claim.
- `docs/qa-method.md`: reproducible commands, thresholds and interpretation.
