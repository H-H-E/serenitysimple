# Performance measurement and budgets

The public site has no runtime package dependencies. Sources, source artwork, private registries, inspection tools and QA captures are excluded from the deployment. The build's asset selection includes local news imagery, genuine leadership photographs, brand files, scene bundles, fonts and selected illustrations.

## Reproduce a cold-navigation lab measurement

```sh
npm ci --prefix tools/qa
npm run build
node tools/qa/performance.mjs --serve --root dist --out docs/performance
```

Set `SERENITY_CHROMIUM` or pass `--chrome /absolute/path/to/chromium` when the browser is installed elsewhere. This session uses the available headless-shell binary. The `--serve` option starts the compressed static server in the same process tree as Lighthouse, which also works in environments that isolate loopback networking between shell invocations.

The runner uses pinned Lighthouse 13.8.0 and captures complete HTML and JSON reports for two viewports:

| Mode | Viewport | Network model | CPU slowdown |
| --- | --- | --- | --- |
| Mobile | 390 × 844, device scale 1 | Simulated 150 ms RTT, 1.6 Mbps | 4× |
| Desktop | 1440 × 900, device scale 1 | Simulated 40 ms RTT, 10 Mbps | 1× |

These are repeatable lab conditions. They do not reproduce every aspect of an older iPhone, Vercel edge latency or a visitor's connection.

## What each metric includes

Initial transfer sums the actual response transfer sizes recorded during the Lighthouse navigation, including any next-scene preload. It is not inferred from file sizes. Every requested resource and HTTP status is retained in the JSON summary.

JavaScript size is measured across all public `.js` and `.mjs` files, with raw, gzip and Brotli byte counts. The compressed-JavaScript budget uses Brotli quality 11; the local server uses quality 6 to approximate practical response compression. These are explicitly separate values.

The complete public asset size uses raw deployed file bytes, including scene SVGs, all selected illustration variants, source-qualified company photographs and news images, brand files, fonts, CSS and JavaScript. It excludes original source artwork and unselected comparison variants. The metric is deliberately stricter than summing the compressed illustrations alone.

Largest Contentful Paint, Cumulative Layout Shift, Total Blocking Time and Lighthouse scores come directly from the saved Lighthouse result. A runtime error is reported as an error rather than hidden behind a score.

## Targets

| Metric | Engineering target |
| --- | ---: |
| Initial mobile transfer | <500,000 bytes |
| Initial desktop transfer | <800,000 bytes |
| Application JavaScript, compressed | <50,000 bytes |
| Complete public asset library, raw | <5,000,000 bytes |
| Mobile Lighthouse performance | ≥95 |
| LCP | <2,500 ms |
| CLS | <0.05 |
| INP | <200 ms, requires appropriate interaction/field measurement |

## Initial-layout correction

An early measurement found one material layout shift when the already visible reading layout changed into the cinematic layout after scene imagery finished loading. This was observed in Lighthouse's `layout-shifts` audit as a move of `section#edge`, not inferred from a score alone.

The correction initializes the intended first-view layout before the stylesheet paints and preserves the first composition while art warms. Reduced-motion and explicit reading mode continue to use the document layout. An initialization timeout restores the reading fallback if cinematic setup fails. The final frozen-build measurement was run after this correction and after all selected assets and local news imagery were included. It recorded CLS 0 in both mobile and desktop modes. See `docs/performance/performance-report.md` for the complete measured result.

## Honest limits

Navigation-only Lighthouse tests do not establish field INP. Total Blocking Time is useful lab evidence, but it is not interchangeable with INP. A scripted interaction duration is likewise a lab sample rather than a production 75th-percentile INP result.

The project records browser-engine coverage separately from real-device coverage. A desktop WebKit test, when available, is not a claim that the site was exercised on a physical older iPhone. Production field measurements and a physical iOS Safari pass remain distinct validation steps.
