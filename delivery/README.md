# Complete binary delivery

The checked-in bundles preserve the exact binary assets and evidence from the cinematic redesign. Archive packaging reduces the number of binary writes required by the connected GitHub application. No artwork was omitted or recompressed: the gzip-tar layer is lossless. All code, text, JSON, HTML and SVG remain ordinary files. The six `docs/qa-final/contact-sheets/*_rest.jpg` images and two `docs/qa-art-review/corrections/overview-*.webp` images also remain unpacked for online review.

## Restore

```sh
# Public assets only; also called automatically by npm run build.
node tools/restore-delivery.mjs

# Public assets, original artwork, raster candidates and all QA captures.
node tools/restore-delivery.mjs --all

# Verify every archived byte without writing restored files.
node tools/restore-delivery.mjs --all --verify-only
```

The script uses only Node built-ins. It performs no network operations and executes no archive content. It checks each part's SHA-256 and size, the concatenated gzip stream, the expanded tar stream, each regular-file path and each file's SHA-256 and size. Only manifest-listed paths under `assets/`, `artwork/` and `docs/` can be restored. Absolute/traversal paths, symlinks, non-regular entries, unexpected members and corrupt data are rejected.

Files already matching the manifest are retained. A mismatching existing file stops restoration rather than discarding local work. Repack intentional edits; use `--force` only when the archived version should replace the local version. `--root DIRECTORY` restores into another checkout containing the same `delivery/` directory.

## Archive families

- `public-assets.tar.gz.part-*`: changed and newly added public binary images and fonts, including the four modified original leadership portraits.
- `source-artwork.tar.gz.part-*`: binary master artwork, generated sheets, crops and image-format/quality alternatives.
- `qa-documents.tar.gz.part-*`: binary audit captures and QA evidence except the eight directly reviewable images.

Parts are sequential slices of one gzip stream per family; they are not individually decompressible. Each part is at most 2,000,000 bytes. The manifest names their exact order. Public restoration loads only its own family.

`manifest.json` records the original baseline and source commit, original path, raw file size, SHA-256, Git blob SHA, canonical mode, part sizes and checksums. The original Git blob SHA allows byte-for-byte comparison with the initial local implementation commit. `verification.json` records the clean restoration and production-output comparison performed for delivery.

## Update after an edit

First restore all archived paths. Modify images or regenerate assets using the normal documented pipeline. Then run:

```sh
python tools/pack-delivery.py --base 0a7939b2553e3bab5cfdbe0f9fed72a39642fd18
```

The packer retains every path already listed in the manifest and discovers changed/new tracked binary paths relative to the original baseline. For new untracked files, repeat `--add` explicitly:

```sh
python tools/pack-delivery.py --base 0a7939b2553e3bab5cfdbe0f9fed72a39642fd18 \
  --add artwork/sources/new-sheet.png \
  --add assets/universe/new-component.webp
```

Use `--remove exact/path` only when deliberately retiring an archived file. A missing expected file is an error, not an implicit deletion. Repacking writes deterministic USTAR entries in sorted order, fixed ownership and timestamps, gzip mtime 0, and maximum-size split parts. Identical file inputs and commit arguments produce identical archives and manifest. It removes obsolete parts only from these three named families.

The generated `.gitignore` block lists each restored path exactly. Commit the changed archive parts, manifest and ignore block together with related text/SVG source changes. The packer never stages files, changes refs, uploads data or mutates Git history. Keep restored binaries out of the index; source archives are their tracked representation.

Finally run `node tools/restore-delivery.mjs --all --verify-only`, `npm run build`, and the focused checks appropriate to the change. Sources, archives, private utilities and QA evidence remain excluded from deployment.
