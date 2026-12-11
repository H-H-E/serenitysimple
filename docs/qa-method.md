# Review method

The source audit and new-site review are separate. `data/live-mobile-audit.json` records the existing live website in two mobile viewports, with its counters allowed to finish. `docs/content-verification.json` verifies the migrated routes, complete release/career copy, external-news entries, source links and actual portrait file identity.

## Reproduce the cinematic review

Install the pinned Python packages in `tools/qa/requirements.txt`, then install the Playwright browser engines:

```sh
python -m pip install -r tools/qa/requirements.txt
python -m playwright install chromium webkit
npm run build
python tools/qa/review.py --serve --directory dist
python tools/qa/check-content.py
```

`--serve` starts a local static server inside the same process as the review. This supports executors that isolate network sockets across shell invocations. It applies real gzip transfer compression to HTML, CSS, JavaScript, SVG and JSON and uses the production security/cache headers from `vercel.json`. The public site remains a static Vercel build; the review server is a development utility. `SERENITY_CHROMIUM` can override the Chromium executable. No application credentials are needed.

The default matrix uses 1920 × 1080, 1440 × 900, 1366 × 768, 768 × 1024, 390 × 844 and 375 × 667. Each viewport captures 16 reading stops plus the start, middle and end of all 15 transitions: 61 principal frames per viewport, or 366 principal frames total. Additional reverse-travel frames, WebKit mobile frames, reading modes and slow-network frames provide focused evidence beyond that matrix.

Each frame uses `window.__SERENITY_QA__.setProgress(p)`, waits for the active artwork, fonts and two rendering frames, and captures an actual lossless browser screenshot. In `?screenshot=1` mode, scroll progress is held exactly, pointer motion is ignored, and header/chart transitions are captured in their settled state. No objects or substantive content are removed for screenshots. Normal user scrolling and its header transition are separately checked for reversibility with one-scroll-pixel progress tolerance. Committed presentation copies are full-resolution WebP at quality 85. Contrast calculations operate on lossless pixels. Very long reading screenshots, if they exceed WebP's dimensional limit, are split into full-resolution vertical parts with an accompanying part manifest.

## Contrast and reading pockets

The test extends the Apache-2.0 Nano Banana parallax QA method. For each visible text region, it compares the computed foreground color with underlying pixel luminance, including median contrast, the worst 15 percent, spatial subcells, the last-line region and background luminance variance. Normal text requires 4.5:1 and qualifying large text 3:1. Lower-percentile and subcell checks flag localized problems that averages can miss.

To avoid mistaking text antialiasing for a busy illustration, a second unretained frame temporarily suppresses glyph paint without altering layout, borders, backgrounds or illustration geometry. That frame supplies the true background pixels. The public screenshot remains unchanged. Numeric metrics, labels, captions, chart values, navigation and source notes are included. Automated flags require visual review; successful execution alone does not establish visual quality or WCAG conformance.

## Functionality and source integrity

The runner checks direct navigation, keyboard focus, hidden/inert content, comparison controls and the complete five-row HTML comparison. It opens and closes the comparison dialog by keyboard. Contact tests use clearly fictional review data and verify only local `mailto:` preparation. They never follow the mail link, submit to an external endpoint or send a message. The Italian edition has an equivalent local draft test.

Reading mode, reduced-motion mode and JavaScript-disabled rendering are checked for complete substantive content. The no-JavaScript form cannot accidentally submit visitor details through a URL; direct email remains available. Source claims retain their status as targets, company announcements, modeled projections or general technical explanations.

## Performance interpretation

The mobile laboratory profile uses a 390 × 844 viewport, device scale factor 1, a cold cache, fourfold CPU slowdown, 150 ms network latency and 1.6 Mbit/s download throughput. Network transfer is measured through Chrome DevTools Protocol, including headers; LCP and CLS come from browser PerformanceObserver records. These are laboratory observations, not field Core Web Vitals. The desktop transfer is captured separately at 1440 × 900 with a cold cache.

The runner also samples browser Event Timing during technology navigation, comparison controls and dialog interaction. That result is labeled a laboratory interaction sample. It does not substitute for field INP. Vercel's edge compression, real visitor devices, network conditions, browser caches and future content changes can alter results.

WebKit review uses Playwright's WebKit engine with an iPhone user agent and mobile viewport. It exercises the relevant engine family but is not a physical iPhone or an installed iOS Safari build. A real-device check remains a deployment follow-up when such a device is available; no unsupported claim of physical-device testing is made.
