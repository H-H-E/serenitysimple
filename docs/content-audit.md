# Serenity Power content audit

Audit date: December 11, 2026. Source: [serenitypower.ca](https://www.serenitypower.ca/). This audit supports the separate cinematic review branch; it does not authorize changing production.

## Method and scope

The current public website was inspected in a real browser. Its deployed HTML, JavaScript content modules and route table were also read to account for content behind language switching, news pagination and article dialogs. Animated counters were allowed to finish; the final values were cross-checked against their source constants. Company news pages, downloadable press documents, external coverage and publicly accessible career descriptions were inventoried. Source HTTP responses and hashes are recorded in `data/source-checks.json`. Original press-document text is retained separately in `data/source-documents.json` for comparison; it is not used to silently override newer website wording.

The inventory contains 53 substantive content/functionality items and 21 editorial/identity image records. It covers five full company releases, eight external news items, three full career descriptions, both existing languages, all five technology comparison rows, the environmental model, target applications, team photographs and the email-draft contact behavior. The main site's historical source metadata includes a 2024 founding year; external coverage is not consistent with that date.

`data/site-content.json` contains the source content, including exact English and Italian translations available in the live site's content module. `data/content-inventory.json` identifies the source items. `data/coverage-matrix.json` maps them to the new locations. All 53 coverage destinations are now verified by the content checks and final browser review. `data/claims.json` identifies 38 claims, their evidence class, source, qualification and intended scene.

## Performance and environmental claims

| Item | Final live value | Required interpretation |
|---|---|---|
| Electrical efficiency | >60% target in the comparison; hero says 60% efficiency | Use development-target wording throughout new explanatory copy. No independently verified performance result was supplied. |
| Startup | <15 min | Development target. |
| Volume | 1 m³ for a 300 kW system | Larger-platform design target, distinct from the 100 W and 1 kW programs. |
| Cost | Lower TCO | Design objective; no percentage or payback period published. |
| Fuel flexibility | Natural gas, H₂, biogas | Site qualification and appropriate processing remain necessary. |
| CO₂ avoided | 8 metric tons per unit per year | Company model. Unit rating, duty cycle, baseline and calculation inputs are not stated in the live impact section. |
| Noise | <40 dB at 1 m | Target. No weighting, measurement protocol or operating condition published. |
| Fuel saving | 77% versus diesel | Modeled projection. Do not derive it from the efficiency table or treat it as measured. |
| NOx/SOx | Lower than combustion generators | Qualitative company claim; not zero emissions. |
| Deployment scenario | 1,000 units | Hypothetical modeled scale, not deployments, orders or customers. |
| Scenario CO₂ | 8,000 tons annually | Model arithmetic is 1,000 × 8; underlying assumptions remain unverified. |
| Car equivalent | 1,700 | Company-provided equivalence; no calculation reference given. |

All original comparison categories remain available: efficiency, startup time, system volume, fuel flexibility and emissions. Diesel and conventional SOFC values are company comparison estimates, not universal product specifications. If illustrative cubes compare 1, 15 and 20 m³, their linear dimensions must scale by the cube root, not by volume.

The illustrations must distinguish physical gases, oxide ions and external electrons. The explanatory hydrogen reaction is:

- Cathode: O₂ + 4e⁻ → 2O²⁻.
- Anode: 2H₂ + 2O²⁻ → 2H₂O + 4e⁻.
- Net: 2H₂ + O₂ → 2H₂O.

Atoms and charge balance in both half-reactions. Oxide ions travel through the electrolyte from cathode to anode. Electrons travel through the external circuit from anode to cathode. Gas streams remain separated. These are generic oxide-ion SOFC principles, supported by [NETL's operating-principle description](https://www.netl.doe.gov/carbon-management/sofc/operating-principle) and the [University of Toronto Fuel Cell Materials and Manufacturing Laboratory](https://keslerlab.mie.utoronto.ca/background/). Carbon-containing fuels require different overall accounting and can produce CO₂. Generated cutaways are conceptual, not proprietary engineering drawings.

## News and funding precision

| Release | Original publication | Amount/status |
|---|---|---|
| DAIR aviation funding | November 5, 2026; body dateline November 3 | $75,000; development of a 1 kW-class station with RXN HUB. The body refers to an existing 100 W integrated generator; this does not establish an independently validated deployment. |
| Michael Pastula CTO appointment | May 11, 2026 | Appointment announcement. Current leadership lists Yifei Yan as Head of R&D. |
| Pre-seed round | April 27, 2026 | Headline $1.16M; exact body amount $1,165,000 CAD. Led by Avatar Ventures. |
| NGIF Industry Grants award | April 23, 2026 | Headline $231,792; exact body amount $231,792.53. Funds development and field testing of the 100 W prototype. |
| Alberta Innovates | April 20, 2026 | $300,000 for first-MVP design, build and testing. |

The pre-seed release reports $2 million CAD total capital as of April 27, 2026. It is a historical total, not a number to which the already included grants should be added. The Startupfest and Elevate $100K prizes were investment prizes; they must not be relabeled as non-dilutive grants.

External articles retain the date precision displayed by the current website. In particular, the source uses “2025,” “July 2025,” “October 2025,” “November 2025” and “February 2026” for several records. Sorting timestamps are not a license to invent exact displayed publication dates. The University of Toronto article itself reports June 6, 2025, but the original Serenity archive lists 2025. Both can be recorded without silently replacing the source display date.

## Other source discrepancies and limits

- The company website and current company releases say established/launched in 2024. University of Toronto and Altitude Accelerator coverage says founded in 2023. New company copy avoids resolving this discrepancy without confirmation.
- The 2025 University of Toronto article calls Yifei Yan CTO. The current site and May 2026 appointment establish the current roles: Aleisha Reese Cerny, CEO; Yvonne Liu, COO; Michael Pastula, CTO; Yifei Yan, Head of R&D. Historical coverage is preserved as historical.
- Original DOCX press releases use earlier “clean” or “decarbonize” wording in places where current web releases say “lower-emission.” The full current web releases are reproduced; original downloadable documents remain linked and are identified as original documents.
- The four DOCX downloads total approximately 16.25 MB. They remain working original-source links so a press-document download is deliberate and does not inflate the public illustration bundle or initial page load.
- CBC's article returned HTTP 403 to the automated retrieval environment. Its original link and the current company's archive metadata are retained; the full CBC article was not independently verified in this audit.
- The three Google role documents returned HTTP 401 to unauthenticated requests. Public full role descriptions were present in Serenity's deployed website and are preserved. Original Google document links are retained with an access-required note.
- Altitude Accelerator returned an HTTP 202 challenge to direct retrieval, but its article content was accessible through web retrieval. Its founding-year discrepancy is documented above.
- No source establishes a commercial hyperscale-data-center supply contract, gigawatt capacity, zero lifecycle emissions, or the deployment of the modeled 1,000 units. The redesign must not imply any of these.

## Contact and language behavior

The original form takes full name, email, company, industry focus and message. It builds a `mailto:contact@serenitypower.ca` draft with a subject naming the sender and a body containing those fields. It does not submit to a backend and does not send a message. The new site preserves local drafting plus a visible copy fallback. Direct email remains available without JavaScript.

Italian is a first-class reading edition at `/it/`, using the live site's existing Italian strings. The source has Italian translations for older releases and external-news summaries, but not the latest DAIR release; the DAIR archive continues to expose the original English release. The career descriptions are also preserved in their original English, with Italian navigation linking to them.

## Generated content pages

Run `python tools/build-content.py` after editing audited source data. It generates the news archive, five English full release pages, five Italian release pages, the careers index, three full job pages and the Italian reading edition. The root site provides the cinematic experience and English reading mode. Static archive pages use shared fonts, `assets/documents.v1.css` and a small local-only drafting helper. Real leadership portraits and the original company logo are copied from the current website, with separate originals in `artwork/source-company/`.

## Date display discrepancy retained

The Alberta Innovates release’s source date field and body dateline both say **April 20, 2026**. Its `publishAt` value is `2026-04-20T00:00:00-06:00`. The original site calls `Intl.DateTimeFormat` without a fixed timezone, so that timestamp renders **April 19, 2026** in a Pacific-time browser; that April 19 display was observed during the real-browser audit. The archive uses the explicit editorial date, April 20, and records the observed legacy display rather than silently treating it as a different announcement. The structured release has separate `originalDate`, `publicationTimestamp`, `datelineDate`, and `legacyDisplayedDate` fields. DAIR separately retains the November 5 publication date and November 3 dateline.

## Live mobile inspection

The existing production website was also rendered in Chromium mobile emulation at 390 × 844 and 375 × 667. The hero, technology, impact, team, news and contact sections were inspected at each size. Animated technology and impact counters were waited to completion. All 12 source captures reported no document-level horizontal overflow and no JavaScript runtime errors. This is browser mobile emulation, not a physical iOS device test. The full section text and diagnostic record are in `data/live-mobile-audit.json`; three representative source screenshots are retained under `docs/qa-source/`.

## Editorial media and original downloads

All seven actual release images are mirrored locally: five lead images, the pre-seed team photograph and the NGIF cheque photograph. Their original files are preserved under `artwork/source-company/news/`; `data/editorial-media.json` records source URLs, hashes, original dimensions, optimization settings and final bytes. The public pages use whole-frame 800-pixel and 400-pixel WebP exports at quality 76, with responsive `srcset` attributes and explicit dimensions. No documentary image was generated or substituted. Combined public editorial-image transfer storage is 271,156 bytes across the 14 responsive files. These images count toward the complete local public-asset budget and load lazily only on the relevant article page.

The four original DOCX downloads remain at their original `https://www.serenitypower.ca/press/` URLs, totaling about 16.25 MB and downloading only when requested. They are separately linked documents, not automatically loaded webpage assets. If a later authorized cutover replaces the current company domain, preserve these existing `/press/` download paths or migrate the original files to a stable document origin. The separate preview correctly links to the current original downloads. No production overwrite has been performed.
