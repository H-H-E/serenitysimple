#!/usr/bin/env python3
"""
Extract crisp standalone architectural/industrial components from the Nano Banana
master plates and reference sheet, passing each region through border-flood matte
removal so they vectorize cleanly as reusable modular assets.
"""

import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from extract_sheet import alpha_metrics, extract_white_matte, tight_crop

ROOT = Path(__file__).resolve().parents[2]
OUT_DIR = ROOT / "source-artwork/extracted"

# Normalized crop boxes [x0, y0, x1, y1] calibrated on 1344x756 master plates
REGIONS = [
    # From master-style-reference.png (1344x756)
    ("nb-ref-alpine-emblem", "source-artwork/references/master-style-reference.png", (0.042, 0.252, 0.318, 0.828), 220, 26),
    ("nb-ref-sofc-powerhouse", "source-artwork/references/master-style-reference.png", (0.375, 0.245, 0.625, 0.725), 226, 26),
    ("nb-ref-conduit-matrix", "source-artwork/references/master-style-reference.png", (0.688, 0.175, 0.948, 0.822), 226, 26),
    # From plate_s03_combustion_vs_sofc.png (1344x756) — ivory ground
    ("nb-s03-diesel-cutaway", "source-artwork/plates/plate_s03_combustion_vs_sofc.png", (0.075, 0.33, 0.475, 0.915), 224, 24),
    ("nb-s03-sofc-housing-iso", "source-artwork/plates/plate_s03_combustion_vs_sofc.png", (0.535, 0.31, 0.935, 0.925), 224, 24),
    # From plate_s02_gas_pad_terrain.png (1344x756) — pale ivory/slate ground
    ("nb-s02-twin-separators", "source-artwork/plates/plate_s02_gas_pad_terrain.png", (0.59, 0.41, 0.72, 0.67), 218, 28),
    ("nb-s02-meter-shelter", "source-artwork/plates/plate_s02_gas_pad_terrain.png", (0.77, 0.67, 0.87, 0.81), 218, 28),
    ("nb-s02-wellhead-tree", "source-artwork/plates/plate_s02_gas_pad_terrain.png", (0.34, 0.58, 0.51, 0.76), 218, 26),
    # From plate_s09_oilgas_basin.png (1344x756)
    ("nb-s09-pumpjack-unit", "source-artwork/plates/plate_s09_oilgas_basin.png", (0.635, 0.43, 0.845, 0.775), 214, 30),
    ("nb-s09-scada-tower", "source-artwork/plates/plate_s09_oilgas_basin.png", (0.555, 0.27, 0.625, 0.715), 214, 30),
    # From plate_s11_distributed_panorama.png (1344x756)
    ("nb-s11-mine-headframe", "source-artwork/plates/plate_s11_distributed_panorama.png", (0.695, 0.145, 0.955, 0.455), 222, 26),
    ("nb-s11-telecom-mast", "source-artwork/plates/plate_s11_distributed_panorama.png", (0.555, 0.145, 0.645, 0.445), 222, 26),
    # From plate_s12_research_lab.png (1344x756) — clean light ivory lab wall
    ("nb-s12-tube-furnace", "source-artwork/plates/plate_s12_research_lab.png", (0.445, 0.445, 0.655, 0.675), 224, 24),
    ("nb-s12-cell-test-rig", "source-artwork/plates/plate_s12_research_lab.png", (0.635, 0.365, 0.825, 0.695), 224, 24),
    ("nb-s12-gas-cylinders", "source-artwork/plates/plate_s12_research_lab.png", (0.862, 0.555, 0.975, 0.855), 224, 24),
    ("nb-s12-caliper-board", "source-artwork/plates/plate_s12_research_lab.png", (0.665, 0.385, 0.855, 0.565), 224, 24),
]


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    summary = []
    for asset_id, rel_src, (nx0, ny0, nx1, ny1), bg_thresh, chroma in REGIONS:
        src_path = ROOT / rel_src
        im = Image.open(src_path).convert("RGBA")
        w, h = im.size
        box = (int(w * nx0), int(h * ny0), int(w * nx1), int(h * ny1))
        crop = im.crop(box)
        arr = np.array(crop)
        cleaned = extract_white_matte(
            arr,
            bg_threshold=bg_thresh,
            chroma_tol=chroma,
            min_neighbors=24,
            speckle_radius=6,
            bleed_rgb=(27, 35, 42),
            preserve_interior=True,
        )
        cropped = tight_crop(cleaned, pad=10)
        diag = alpha_metrics(cropped)
        out_path = OUT_DIR / f"{asset_id}.png"
        Image.fromarray(cropped, "RGBA").save(out_path)
        summary.append({"id": asset_id, "path": str(out_path.relative_to(ROOT)), "diagnostics": diag})

    print(json.dumps({"extractedRegions": len(summary), "items": summary}, indent=2))


if __name__ == "__main__":
    main()
