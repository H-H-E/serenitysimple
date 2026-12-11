#!/usr/bin/env python3
"""Verify committed generated-asset provenance and delivery files without mutation."""
from pathlib import Path
from collections import Counter
import hashlib
import json

ROOT = Path(__file__).resolve().parents[2]
assets = json.loads((ROOT / "artwork/registry.json").read_text())["assets"]
required = ["id", "category", "sourceImage", "generationPrompt", "referenceImage",
            "intendedScenes", "viewBox", "anchors", "physicalOrConceptualScale",
            "depthPlane", "palette", "boundingBox", "fileFormat", "optimizedBytes",
            "svgPathCount", "animationCapabilities", "dependencies", "reuseOpportunities"]
errors = []
for asset in assets:
    for field in required:
        if field not in asset:
            errors.append({"id": asset["id"], "error": f"Missing {field}"})
    vector = ROOT / "artwork/processed" / asset["id"] / f"{asset['id']}.svg"
    paths = [ROOT / asset["file"], ROOT / asset["sourceImage"],
             ROOT / asset["referenceImage"], vector]
    for path in paths:
        if not path.is_file():
            errors.append({"id": asset["id"], "error": f"Missing {path.relative_to(ROOT)}"})
    for field, digest in [("file", "sha256"), ("sourceImage", "sourceSha256")]:
        path = ROOT / asset[field]
        if path.is_file() and hashlib.sha256(path.read_bytes()).hexdigest() != asset[digest]:
            errors.append({"id": asset["id"], "error": f"Hash mismatch: {field}"})
    selected = ROOT / asset["file"]
    if selected.is_file() and selected.stat().st_size != asset["optimizedBytes"]:
        errors.append({"id": asset["id"], "error": "Selected byte count mismatch"})
    if asset["fileFormat"] == "webp":
        quality = asset.get("nativeRasterQA", {})
        if (min(quality.get("ivory", {}).get("ssim", 0),
                quality.get("midnight", {}).get("ssim", 0)) < .94
                or quality.get("alphaIntersectionOverUnion", 0) < .95):
            errors.append({"id": asset["id"], "error": "Recorded delivery quality gate failed"})

if len(assets) != len({a["id"] for a in assets}):
    errors.append({"error": "Duplicate asset IDs"})

qualities = [min(a["nativeRasterQA"]["ivory"]["ssim"],
                 a["nativeRasterQA"]["midnight"]["ssim"])
             for a in assets if a.get("nativeRasterQA")]
report = {
    "uniqueGeneratedAssets": len(assets),
    "uniqueIDs": len({a["id"] for a in assets}),
    "requiredFields": required,
    "formats": dict(Counter(a["fileFormat"] for a in assets)),
    "categories": dict(Counter(a["category"] for a in assets)),
    "selectedRawBytes": sum(a["optimizedBytes"] for a in assets),
    "estimatedTransferBytes": sum(a["compressedTransferBytes"] for a in assets),
    "productionHashesAndByteSizesVerified": not errors,
    "allOriginalSourcesAndVectorCandidatesExist": not errors,
    "errors": errors,
    "minimumRasterSSIMBothBackgrounds": min(qualities),
    "selectedSVGPathCount": sum(a["svgPathCount"] for a in assets),
    "maximumSelectedSVGPathCount": max(a["svgPathCount"] for a in assets),
}
(ROOT / "artwork/registry-validation.json").write_text(json.dumps(report, indent=2) + "\n")
print(json.dumps(report, indent=2))
raise SystemExit(1 if errors else 0)
