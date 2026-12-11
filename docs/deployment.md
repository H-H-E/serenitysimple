# Deployment and maintenance

## Review boundary

This work belongs on `feat/cinematic-vector-universe` in `H-H-E/serenitysimple`. Do not merge into production or change its domain as part of this review. An existing Vercel integration may create a preview when the branch is pushed. A preview URL is verified only after the integration reports a successful deployment.

`vercel.json` uses `npm run build`, output directory `dist`, clean URLs and trailing slashes. Node 22+ is sufficient. No environment variables or secrets are needed to build or serve the checked-in site. Python and image-generation credentials are development-tool concerns only.

## Restoring archived binary assets

Public binary files are checked in as deterministic split gzip-tar bundles in `delivery/`, with a complete checksummed manifest. The production build begins by calling the dependency-free `tools/restore-delivery.mjs` for the public group only. This restores the original paths before the existing allowlist and content-addressing steps run. Deployment does not download artwork or call an external service. Source-artwork and QA bundles are excluded from `dist/`.

Run `node tools/restore-delivery.mjs --all` before using the full private asset gallery or browsing captured evidence locally. Run `node tools/restore-delivery.mjs --all --verify-only` to verify all bundled bytes without extracting files. Six rest contact sheets and two correction overviews are kept as ordinary GitHub-viewable images.

After an intentional binary edit, run `python tools/pack-delivery.py --base 0a7939b2553e3bab5cfdbe0f9fed72a39642fd18`; use `--add path/to/new-file.webp` for each new untracked binary. Commit the changed parts, manifest and generated exact-path ignore block. The packer does not stage files or change Git history. Existing restored binaries are ignored because their canonical repository representation is the archive. See `delivery/README.md` for the complete update procedure.

## Public output and caching

The Node build includes only public HTML routes, selected production assets, fonts and the preview crawler policy. Original artwork, private galleries, SDKs, tests, inventories and screenshots stay out. Asset leaves are content addressed; changes automatically receive new URLs. Source and generated HTML/SVG remain checked in for review.

The build fails above 50,000 gzip bytes of application JavaScript or 5,000,000 raw bytes in public assets. It writes a byte inventory and path map under `reports/`. The performance runner separately measures initial transfer, including near-scene preloading.

## Headers and documents

The preview sends `X-Robots-Tag: noindex, nofollow` and a disallow-all `robots.txt`. Keep these for review. A separately authorized production launch should deliberately change them, set the final canonical URL and add an appropriate sitemap.

The Content Security Policy permits same-origin scripts, fonts, connections and images, plus data images and animation's inline styles. No analytics or third-party runtime is present. Forms prepare local mail drafts rather than HTTP submissions.

Actual news images and leadership portraits are local with original provenance. Press downloads and external reports keep original source links. If the original source domain is eventually replaced, retain its `/press/file/` document paths or move each document to an explicitly chosen stable origin. A preview must not disrupt existing documents.

## Changes

1. Update evidence and claim status: measured result, company-reported milestone, target, model or technical explanation.
2. Edit the main builder, document builder or scene compiler. Preserve complete information in reading view and archives.
3. Run `npm run generate`. If illustration dimensions or format change, check anchors and portrait placement.
4. Run `npm run build`. Deploying checked-in assets never requires fresh generation.
5. Run focused checks for the edited scenes, and full scene QA when compositor or typography changes. Inspect screenshots.
6. Commit generated HTML/SVG alongside sources, manifests and verification, then push a review branch.

Do not silently alter target thresholds, funding dates, current versus historical roles or the status of an estimate. Do not attach environmental estimates to a system rating without evidence. Conceptual art is not actual hardware documentation.

## New artwork

Follow the visual constitution and named plan. Generate and verify a pilot, inspect alpha and gutters, compare SVG against responsive raster, and register useful independently addressable objects. Keep the original, provider, prompt, reference, hash and measurements. Use authored geometry for equations and quantities. Never replace actual faces with generated ones.

The native Nano Banana wrapper reads credentials from the environment. Never commit them in code, manifests or `.env` files. Its checkpoint skips successful unchanged outputs and permits resuming interrupted batches.

## Device follow-up

Automated Chromium and WebKit cover the browser matrix. A connected physical iPhone was unavailable. Before production launch, check Safari's address-bar resize, safe areas, touch navigation, orientation changes and mail-app handoff on an actual device. Lab event timing is not field INP. Add production field collection only if an analytics approach is separately approved.
