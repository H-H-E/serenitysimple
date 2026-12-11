#!/usr/bin/env python3
"""
Serenity Power — Automated Matte Extraction & Valley-Aware Sheet Slicer.

Performs:
1. Input image validation
2. Border-flood solid white/light background removal (preserves interior white fills!)
3. Anti-aliased halo decontamination & box-sum isolated speckle cleanup
4. Valley-aware gutter detection for NxM asset sheets (never clips adjacent sprites!)
5. Alpha diagnostics matching nano-banana-parallax inspect-alpha
"""

import argparse
import json
import sys
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image


def validate_image(path: Path) -> Image.Image:
    if not path.exists():
        raise FileNotFoundError(f"Missing source image: {path}")
    im = Image.open(path)
    im.load()
    w, h = im.size
    if w < 64 or h < 64:
        raise ValueError(f"Image too small ({w}x{h}): {path}")
    return im.convert("RGBA")


def box_sum_2d(mask: np.ndarray, radius: int) -> np.ndarray:
    h, w = mask.shape
    pad = radius + 1
    padded = np.pad(mask.astype(np.int32), ((pad, radius), (pad, radius)), mode="edge")
    csum = padded.cumsum(axis=0).cumsum(axis=1)
    win = 2 * radius + 1
    return (
        csum[win : win + h, win : win + w]
        - csum[0:h, win : win + w]
        - csum[win : win + h, 0:w]
        + csum[0:h, 0:w]
    )


def extract_white_matte(
    rgba: np.ndarray,
    bg_threshold: int = 236,
    chroma_tol: int = 22,
    feather_band: int = 26,
    min_neighbors: int = 36,
    speckle_radius: int = 7,
    bleed_rgb=(27, 35, 42),
    preserve_interior: bool = True,
) -> np.ndarray:
    h, w, _ = rgba.shape
    out = rgba.copy()
    rgb = out[:, :, :3].astype(np.int16)
    alpha = out[:, :, 3]

    native_trans = float(np.mean(alpha < 10))
    if native_trans > 0.15:
        bg_mask = alpha < 12
    else:
        max_c = rgb.max(axis=2)
        min_c = rgb.min(axis=2)
        is_near_white = (min_c >= bg_threshold) & ((max_c - min_c) <= chroma_tol)

        if preserve_interior:
            bg_mask = np.zeros((h, w), dtype=bool)
            seeds = deque()
            for x in range(w):
                if is_near_white[0, x]:
                    bg_mask[0, x] = True
                    seeds.append((0, x))
                if is_near_white[h - 1, x] and not bg_mask[h - 1, x]:
                    bg_mask[h - 1, x] = True
                    seeds.append((h - 1, x))
            for y in range(h):
                if is_near_white[y, 0] and not bg_mask[y, 0]:
                    bg_mask[y, 0] = True
                    seeds.append((y, 0))
                if is_near_white[y, w - 1] and not bg_mask[y, w - 1]:
                    bg_mask[y, w - 1] = True
                    seeds.append((y, w - 1))

            while seeds:
                cy, cx = seeds.popleft()
                for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                    if 0 <= ny < h and 0 <= nx < w and not bg_mask[ny, nx] and is_near_white[ny, nx]:
                        bg_mask[ny, nx] = True
                        seeds.append((ny, nx))
        else:
            bg_mask = is_near_white

        bg_dilated = (
            np.pad(bg_mask, 1, mode="edge")[:-2, 1:-1]
            | np.pad(bg_mask, 1, mode="edge")[2:, 1:-1]
            | np.pad(bg_mask, 1, mode="edge")[1:-1, :-2]
            | np.pad(bg_mask, 1, mode="edge")[1:-1, 2:]
        )
        edge_zone = (~bg_mask) & bg_dilated
        luma = rgb.mean(axis=2)
        sat = rgb.max(axis=2) - rgb.min(axis=2)
        fringe = edge_zone & (luma >= (bg_threshold - feather_band)) & (sat <= chroma_tol + 12)
        if np.any(fringe):
            t = np.clip((255.0 - luma[fringe]) / float(255 - (bg_threshold - feather_band)), 0.08, 1.0)
            out_alpha = (t * 255.0).astype(np.uint8)
            for c in range(3):
                decont = (rgb[fringe, c] - (1.0 - t) * 255.0) / t
                out[fringe, c] = np.clip(decont, 0, 255).astype(np.uint8)
            out[fringe, 3] = out_alpha

    out[bg_mask, 3] = 0

    vis_mask = (out[:, :, 3] > 12).astype(np.int32)
    neighbors = box_sum_2d(vis_mask, speckle_radius)
    speckles = (out[:, :, 3] > 0) & (neighbors < min_neighbors)
    out[speckles, 3] = 0

    zero = out[:, :, 3] == 0
    out[zero, 0] = bleed_rgb[0]
    out[zero, 1] = bleed_rgb[1]
    out[zero, 2] = bleed_rgb[2]
    return out


def alpha_metrics(rgba: np.ndarray) -> dict:
    h, w, _ = rgba.shape
    a = rgba[:, :, 3]
    total = h * w
    trans_pct = round(float(np.sum(a == 0)) * 100.0 / total, 2)
    vis_ys, vis_xs = np.where(a > 20)
    if len(vis_xs) == 0:
        return {"width": w, "height": h, "transparentPct": 100.0, "empty": True}

    bw = max(1, h * min(4, w))
    bh = max(1, w * min(4, h))
    anchored = []
    if np.sum(a[:, :4] > 200) / bw > 0.06:
        anchored.append("left")
    if np.sum(a[:, -4:] > 200) / bw > 0.06:
        anchored.append("right")
    if np.sum(a[:4, :] > 200) / bh > 0.06:
        anchored.append("top")
    if np.sum(a[-4:, :] > 200) / bh > 0.06:
        anchored.append("bottom")

    col_solid = np.sum(a > 240, axis=0) / float(h)
    row_solid = np.sum(a > 240, axis=1) / float(w)
    solid_x = np.where(col_solid > 0.85)[0]
    solid_y = np.where(row_solid > 0.85)[0]

    return {
        "width": w,
        "height": h,
        "empty": False,
        "transparentPct": trans_pct,
        "anchoredBorders": anchored,
        "visibleBBox": [int(vis_xs.min()), int(vis_ys.min()), int(vis_xs.max()) + 1, int(vis_ys.max()) + 1],
        "solidXBand": [round(float(solid_x[0]) / w, 4), round(float(solid_x[-1]) / w, 4)] if len(solid_x) else None,
        "solidYBand": [round(float(solid_y[0]) / h, 4), round(float(solid_y[-1]) / h, 4)] if len(solid_y) else None,
    }


def tight_crop(rgba: np.ndarray, pad: int = 12) -> np.ndarray:
    h, w, _ = rgba.shape
    ys, xs = np.where(rgba[:, :, 3] > 16)
    if len(xs) == 0:
        return rgba
    x0 = max(0, int(xs.min()) - pad)
    y0 = max(0, int(ys.min()) - pad)
    x1 = min(w, int(xs.max()) + 1 + pad)
    y1 = min(h, int(ys.max()) + 1 + pad)
    return rgba[y0:y1, x0:x1]


def find_split_valleys(proj: np.ndarray, count: int) -> list[int]:
    """Find clean minimum-ink gutters near ideal 1/N..N-1/N positions."""
    n = len(proj)
    cuts = [0]
    for k in range(1, count):
        target = int(round(k * n / float(count)))
        lo = max(cuts[-1] + 20, int(target - n * 0.14))
        hi = min(n - 20, int(target + n * 0.14))
        win = proj[lo:hi]
        min_val = win.min()
        # Pick center of widest zero-run or minimum plateau near target
        candidates = np.where(win <= min_val + 1)[0] + lo
        best = int(candidates[np.argmin(np.abs(candidates - target))])
        cuts.append(best)
    cuts.append(n)
    return cuts


def split_sheet(
    rgba: np.ndarray,
    cols: int,
    rows: int,
    bg_threshold: int,
    chroma_tol: int,
    pad: int = 14,
    bleed_rgb=(27, 35, 42),
) -> list:
    # Globally extract matte across entire sheet first so interior/edge cleaning is seamless
    cleaned_full = extract_white_matte(
        rgba,
        bg_threshold=bg_threshold,
        chroma_tol=chroma_tol,
        min_neighbors=28,
        speckle_radius=6,
        bleed_rgb=bleed_rgb,
        preserve_interior=True,
    )
    fg = (cleaned_full[:, :, 3] > 24).astype(np.int32)
    row_proj = fg.sum(axis=1)
    y_cuts = find_split_valleys(row_proj, rows)

    cells = []
    for r in range(rows):
        y0, y1 = y_cuts[r], y_cuts[r + 1]
        band_fg = fg[y0:y1, :]
        col_proj = band_fg.sum(axis=0)
        x_cuts = find_split_valleys(col_proj, cols)
        for c in range(cols):
            x0, x1 = x_cuts[c], x_cuts[c + 1]
            sub = cleaned_full[y0:y1, x0:x1]
            cropped = tight_crop(sub, pad=pad)
            cells.append((r * cols + c, cropped))
    return cells


def main():
    parser = argparse.ArgumentParser(description="Extract clean RGBA layers and valley-aware grid sheets")
    parser.add_argument("--src", required=True, help="Input raster PNG/WebP")
    parser.add_argument("--mode", choices=["single", "sheet", "split-doors"], default="single")
    parser.add_argument("--out", help="Output PNG (for single mode)")
    parser.add_argument("--out-dir", help="Output directory (for sheet mode)")
    parser.add_argument("--prefix", default="item", help="Output file prefix (for sheet mode)")
    parser.add_argument("--cols", type=int, default=3)
    parser.add_argument("--rows", type=int, default=3)
    parser.add_argument("--count", type=int, default=0, help="Max items to emit from sheet (0 = cols*rows)")
    parser.add_argument("--bg-threshold", type=int, default=234)
    parser.add_argument("--chroma-tol", type=int, default=24)
    parser.add_argument("--bleed", default="27,35,42")
    parser.add_argument("--crop", action="store_true", help="Tight-crop single output")
    parser.add_argument("--flip-x", action="store_true")
    parser.add_argument("--split-left", help="Left door half PNG out (split-doors mode)")
    parser.add_argument("--split-right", help="Right door half PNG out (split-doors mode)")
    args = parser.parse_args()

    bleed = tuple(int(x.strip()) for x in args.bleed.split(","))
    im = validate_image(Path(args.src))
    if args.flip_x:
        im = im.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    arr = np.array(im)

    if args.mode in ("single", "split-doors"):
        if not args.out:
            raise ValueError("--out is required for single/split-doors mode")
        cleaned = extract_white_matte(
            arr,
            bg_threshold=args.bg_threshold,
            chroma_tol=args.chroma_tol,
            bleed_rgb=bleed,
            preserve_interior=True,
        )
        if args.crop:
            cleaned = tight_crop(cleaned)
        out_path = Path(args.out)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        Image.fromarray(cleaned, "RGBA").save(out_path)
        diag = alpha_metrics(cleaned)

        if args.mode == "split-doors":
            if not (args.split_left and args.split_right):
                raise ValueError("--split-left and --split-right required for split-doors mode")
            mid = cleaned.shape[1] // 2
            left = cleaned.copy()
            left[:, mid:, :3] = bleed
            left[:, mid:, 3] = 0
            right = cleaned.copy()
            right[:, :mid, :3] = bleed
            right[:, :mid, 3] = 0
            Path(args.split_left).parent.mkdir(parents=True, exist_ok=True)
            Image.fromarray(left, "RGBA").save(args.split_left)
            Image.fromarray(right, "RGBA").save(args.split_right)

        print(json.dumps({"mode": args.mode, "out": str(out_path), "diagnostics": diag}))
        return

    if not args.out_dir:
        raise ValueError("--out-dir is required for sheet mode")
    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    cells = split_sheet(
        arr,
        cols=args.cols,
        rows=args.rows,
        bg_threshold=args.bg_threshold,
        chroma_tol=args.chroma_tol,
        bleed_rgb=bleed,
    )
    limit = args.count if args.count > 0 else len(cells)
    results = []
    for idx, cell_arr in cells[:limit]:
        diag = alpha_metrics(cell_arr)
        if diag.get("empty") or cell_arr.shape[0] < 24 or cell_arr.shape[1] < 24:
            print(f"WARN: cell {idx} appears empty ({cell_arr.shape})", file=sys.stderr)
            continue
        item_path = out_dir / f"{args.prefix}_{idx+1:02d}.png"
        Image.fromarray(cell_arr, "RGBA").save(item_path)
        results.append({"index": idx + 1, "path": str(item_path), "diagnostics": diag})

    print(json.dumps({"mode": "sheet", "extracted": len(results), "items": results}))


if __name__ == "__main__":
    main()
