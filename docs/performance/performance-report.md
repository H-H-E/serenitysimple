# Measured performance report

The corrected frozen review build met every measured performance budget. These are local lab observations, not production field measurements. The results were captured at 2026-12-11T17:38:07.895Z against the included Brotli-enabled static server, using Lighthouse 13.8.0 and Chromium 151. This measurement includes the final application selector, contrast, deterministic-capture and high-resolution machinery updates.

| Metric | Mobile, 390 × 844 | Desktop, 1440 × 900 | Target |
| --- | ---: | ---: | ---: |
| Lighthouse performance | 100 | 100 | ≥95 mobile |
| Lighthouse accessibility | 100 | 100 | Automated audit only |
| Lighthouse best practices | 100 | 100 | Automated audit only |
| Largest Contentful Paint | 1,582.725 ms | 505.660 ms | <2,500 ms |
| Cumulative Layout Shift | 0.000 | 0.000 | <0.05 |
| First Contentful Paint | 959.725 ms | 289.660 ms | Reported observation |
| Total Blocking Time | 13.000 ms | 0.000 ms | Reported observation; not INP |
| Initial transfer | 343,530 bytes | 590,518 bytes | <500,000 / <800,000 bytes |
| Initial requests | 28 | 44 | Reported observation |

Both navigations completed without a Lighthouse runtime error or an HTTP response at 400 or above. The complete machine-readable request list is in [performance-report.json](performance-report.json).

## Static payload

| Payload | Measured size | Target | Result |
| --- | ---: | ---: | --- |
| Complete public asset library, raw | 4,733,327 bytes, 385 files | <5,000,000 bytes | Passed |
| Entire deployment output, raw | 4,916,251 bytes, 403 files | Reported observation | — |
| All application JavaScript, raw | 21,561 bytes | Reported observation | — |
| All application JavaScript, gzip level 9 | 7,857 bytes | <50,000 compressed bytes | Passed |
| All application JavaScript, Brotli quality 11 | 6,726 bytes | <50,000 compressed bytes | Passed |

The public asset count is the count of deployed files, including responsive alternatives and scene bundles. It is not the count of distinct illustrations. The separate illustration registries contain 320 distinct assets. The public asset sum includes all selected illustrations, scene SVGs, local company and news photographs, fonts, brand files, CSS and JavaScript. Source artwork, development registries, tracing alternatives and QA reports are excluded from deployment.

Initial transfer includes every resource actually requested during Lighthouse navigation, including the next-scene preload. It is measured from response transfer sizes, not derived from on-disk size. Decimal KB and MB are used for the budget thresholds.

## Test conditions

Mobile used a 390 × 844 viewport at device scale 1, simulated 1,638.4 Kbps throughput, 150 ms round-trip time and 4× CPU slowdown. Desktop used 1440 × 900 at device scale 1, 10,240 Kbps, 40 ms round-trip time and no CPU slowdown. Each mode used a new browser process and a cold navigation.

The included local server used Brotli quality 6 on compressible responses. The static JavaScript budget above was separately measured at gzip level 9 and Brotli quality 11. The complete public asset library was measured as raw deployment bytes, a stricter measure than compressed transfer.

## Correction verified

The earlier preliminary run exposed an initialization layout shift when the reading layout changed into the cinematic layout after images loaded: CLS 0.1298 mobile and 0.1091 desktop. The prepaint boot layout now reserves the initial composition before the stylesheet paints and restores reading mode if initialization fails. The final corrected frozen build recorded CLS 0 in both modes. This is the substantive issue the performance pass identified and resolved.

SEO scores were 66 in both modes because this separate review build intentionally blocks search indexing. The only failing SEO audit was `is-crawlable`. Keep that review protection until a production launch is explicitly approved; do not treat the score as a reason to index the preview.

The remaining Lighthouse suggestions concern critical request chains, render blocking and small image savings. The measured budgets already pass; no further asset degradation was applied to chase advisory estimates.

## Limits

Field INP was not measured. TBT and scripted input response are not substitutes for a production 75th-percentile INP result. Physical iOS Safari testing was not performed in this environment. A desktop viewport is not a physical older iPhone. Production CDN latency, real device thermals, geographic conditions and repeat visits may differ.

A Lighthouse accessibility score of 100 covers its automated rules, not a complete manual accessibility certification. Keyboard, reading fallback, screen sizes, scientific claims and scene continuity are documented in the separate QA evidence.

## Evidence and reproduction

- [Machine-readable summary and request inventory](performance-report.json)
- [Mobile Lighthouse HTML](lighthouse-mobile.html) and [raw JSON](lighthouse-mobile.json)
- [Desktop Lighthouse HTML](lighthouse-desktop.html) and [raw JSON](lighthouse-desktop.json)
- [Measurement method and repeat command](../performance-methodology.md)
