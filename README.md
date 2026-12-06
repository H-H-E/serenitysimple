# Serenity Power

A static, five-chapter introduction to Serenity’s fuel-cell work. Open `index.html` through a local server. No install or build is required to serve the site.

```sh
python -m http.server 8000
```

## Typography and artwork

- [Brygada 1918](https://fonts.google.com/specimen/Brygada+1918) supplies display type and its italic. [Commissioner](https://fonts.google.com/specimen/Commissioner) supplies text, controls and technical labels.
- The Latin variable WOFF2 files are self-hosted under `assets/fonts/`. Both families were distributed through Fontsource 5.3.1 under the SIL Open Font License. Each license is included beside its fonts.
- The opening illustration and the interactive study are generated from the same isometric model. Edit `tools/anatomy/build.mjs` and run `node tools/anatomy/build.mjs` to regenerate both. The drawing illustrates system functions. It has no dimensional or performance specifications.
- Vercel caches files inside `assets/` as immutable. Use a new versioned path when changing a deployed asset. Version 3 of the script and stylesheet remains available to cached pages.

## Evidence and contact

The pilot milestone beside the headline links to [Innovate Calgary’s October 2026 report](https://innovatecalgary.com/news/serenity-power-brings-fuel-cell-technology-closer-to-the-field/). Keep pilot status separate from the larger diesel comparison. The annual CO₂ estimate belongs to the 300 kW case. The fuel comparison does not give a separate rating. Verify run hours, diesel consumption and emissions factors with the engineering team before adding numerical inputs.

The contact form prepares a draft locally. Visitors choose their mail app or copy the text. No form data is posted to a server.

## Browser checks

With Python 3.9+ and Chromium, run the release flows from the repository root. The test starts its own static server, checks normal and reduced motion, tests the JavaScript-free fallback and never sends a message.

```sh
python -m pip install playwright
python -m playwright install chromium
python tools/tests/review_flows.py
```

Use `--chromium /path/to/chromium` to select an existing browser, or `--screenshots /path/to/output` to save the desktop and phone captures.
