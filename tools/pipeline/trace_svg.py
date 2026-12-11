#!/usr/bin/env python3
"""
Serenity Power — Raster-to-SVG & Quality Comparison Worker (V3 — Crisp Quantized Vectorizer).

Combines:
- Hard-alpha fringe suppression (alpha >= 135) to eliminate exterior halo traces
- Clean 5-to-7 color MEDIANCUT quantization (dither=NONE) so flat color regions vectorize
  into compact, sharp contours matching the Serenity Visual Constitution
- VTracer polygon mode for isometric architecture/machinery (~8-16 KB per component)
  or spline mode for curved landscapes/organic layers
- Potrace monochrome engraving tracing for silhouettes and dark ink masks
- SVGO-ready normalized viewBox + round-trip SSIM/IoU visual diff sheet
"""

import argparse
import json
import re
import subprocess
import tempfile
from pathlib import Path

import numpy as np
import vtracer
from PIL import Image, ImageDraw


def trace_potrace(rgba_path: Path, out_svg: Path, fill_hex: str = "#1B232A", threshold: int = 165, turdsize: int = 5):
    im = Image.open(rgba_path).convert("RGBA")
    arr = np.array(im)
    luma = 0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2]
    fg_dark = (arr[:, :, 3] > 80) & (luma < threshold)
    bw = np.where(fg_dark, 0, 255).astype(np.uint8)
    with tempfile.NamedTemporaryFile(suffix=".pbm", delete=False) as tf:
        pbm_path = Path(tf.name)
    try:
        Image.fromarray(bw, mode="L").convert("1").save(pbm_path)
        raw_svg = out_svg.with_suffix(".potrace.tmp.svg")
        subprocess.run(
            ["potrace", str(pbm_path), "-s", "-o", str(raw_svg), "-t", str(turdsize), "-a", "1.0", "-O", "0.25"],
            check=True,
        )
        txt = raw_svg.read_text(encoding="utf-8").replace('fill="#000000"', f'fill="{fill_hex}"')
        out_svg.write_text(txt, encoding="utf-8")
        raw_svg.unlink(missing_ok=True)
    finally:
        pbm_path.unlink(missing_ok=True)


def trace_vtracer(
    rgba_path: Path,
    out_svg: Path,
    max_colors: int = 6,
    filter_speckle: int = 6,
    layer_diff: int = 24,
    mode: str = "polygon",
    path_precision: int = 1,
):
    im = Image.open(rgba_path).convert("RGBA")
    w, h = im.size
    arr = np.array(im)
    fg = arr[:, :, 3] >= 135

    # Clean flat color quantization without dithering so SVGs stay compact & crisp
    # Quantize ONLY foreground pixels so background RGB bleed doesn't steal palette slots!
    fg_pixels = arr[fg, :3]
    if len(fg_pixels) > 0 and max_colors >= 2:
        # Build a dense small mosaic of foreground pixels to fit exact palette cleanly
        sample_n = min(len(fg_pixels), 32768)
        idx = np.linspace(0, len(fg_pixels) - 1, sample_n, dtype=int)
        samp = fg_pixels[idx]
        side = int(np.ceil(np.sqrt(sample_n)))
        pad_len = side * side - sample_n
        if pad_len > 0:
            samp = np.vstack([samp, np.repeat(samp[-1:], pad_len, axis=0)])
        pal_img = Image.fromarray(samp.reshape(side, side, 3), "RGB").quantize(
            colors=max_colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE
        )
        pal_arr = np.array(pal_img.getpalette()[: max_colors * 3], dtype=np.float32).reshape(-1, 3)
        # Snap every foreground pixel to its nearest flat palette color
        p_f = fg_pixels.astype(np.float32)
        dists = np.sum((p_f[:, None, :] - pal_arr[None, :, :]) ** 2, axis=2)
        nearest = np.argmin(dists, axis=1)
        snapped = arr[:, :, :3].copy()
        snapped[fg] = pal_arr[nearest].astype(np.uint8)
        clean_arr = np.dstack([snapped, np.where(fg, 255, 0).astype(np.uint8)])
    else:
        clean_arr = np.dstack([arr[:, :, :3], np.where(fg, 255, 0).astype(np.uint8)])

    tmp_q = out_svg.with_suffix(".q.tmp.png")
    Image.fromarray(clean_arr, "RGBA").save(tmp_q)

    try:
        cfg = vtracer.Config(
            clustering="color-cluster",
            hierarchical="stacked",
            mode=mode,
            filter_speckle=filter_speckle,
            color_precision=5,
            layer_difference=layer_diff,
            corner_threshold=54,
            length_threshold=4.5,
            splice_threshold=45,
            path_precision=path_precision,
            optimize=1,
        )
        vtracer.convert_file(str(tmp_q), str(out_svg), config=cfg)
        svg_txt = out_svg.read_text(encoding="utf-8")
        if "viewBox=" not in svg_txt:
            svg_txt = re.sub(
                r'<svg\b([^>]*?)width="[^"]+"\s+height="[^"]+"',
                f'<svg\\1viewBox="0 0 {w} {h}"',
                svg_txt,
                count=1,
            )
            out_svg.write_text(svg_txt, encoding="utf-8")
    finally:
        tmp_q.unlink(missing_ok=True)


def compute_ssim_and_compare(src_rgba: Path, svg_path: Path, compare_out: Path | None = None) -> dict:
    im_src = Image.open(src_rgba).convert("RGBA")
    w, h = im_src.size
    with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as tf:
        ren_path = Path(tf.name)
    try:
        subprocess.run(
            ["rsvg-convert", "-w", str(w), "-h", str(h), str(svg_path), "-o", str(ren_path)],
            check=True,
        )
        im_ren = Image.open(ren_path).convert("RGBA")
        if im_ren.size != (w, h):
            im_ren = im_ren.resize((w, h), Image.Resampling.LANCZOS)

        bg = np.array([244.0, 241.0, 232.0])
        a1 = np.array(im_src, dtype=np.float32)
        a2 = np.array(im_ren, dtype=np.float32)

        def comp(arr):
            al = arr[:, :, 3:4] / 255.0
            return arr[:, :, :3] * al + bg[None, None, :] * (1.0 - al)

        c1 = comp(a1)
        c2 = comp(a2)
        l1 = 0.2126 * c1[:, :, 0] + 0.7152 * c1[:, :, 1] + 0.0722 * c1[:, :, 2]
        l2 = 0.2126 * c2[:, :, 0] + 0.7152 * c2[:, :, 1] + 0.0722 * c2[:, :, 2]

        mu1, mu2 = l1.mean(), l2.mean()
        s1 = l1.var()
        s2 = l2.var()
        s12 = np.mean((l1 - mu1) * (l2 - mu2))
        c_1 = (0.01 * 255) ** 2
        c_2 = (0.03 * 255) ** 2
        ssim = float(((2 * mu1 * mu2 + c_1) * (2 * s12 + c_2)) / ((mu1**2 + mu2**2 + c_1) * (s1 + s2 + c_2)))
        alpha_iou = float(np.sum((a1[:, :, 3] > 32) & (a2[:, :, 3] > 32))) / max(
            1.0, float(np.sum((a1[:, :, 3] > 32) | (a2[:, :, 3] > 32)))
        )

        if compare_out:
            compare_out.parent.mkdir(parents=True, exist_ok=True)
            pad = 16
            tw = min(480, max(200, w))
            th = int(round(tw * (h / float(w))))
            s_img = Image.fromarray(c1.astype(np.uint8), "RGB").resize((tw, th), Image.Resampling.LANCZOS)
            r_img = Image.fromarray(c2.astype(np.uint8), "RGB").resize((tw, th), Image.Resampling.LANCZOS)
            sheet = Image.new("RGB", (tw * 2 + pad * 3, th + pad * 2 + 28), (244, 241, 232))
            sheet.paste(s_img, (pad, pad + 22))
            sheet.paste(r_img, (tw + pad * 2, pad + 22))
            draw = ImageDraw.Draw(sheet)
            draw.text((pad, 6), "SOURCE RGBA", fill=(27, 35, 42))
            draw.text((tw + pad * 2, 6), f"SVG VECTOR (SSIM={ssim:.3f}, IoU={alpha_iou:.3f})", fill=(27, 35, 42))
            sheet.save(compare_out)

        return {"ssim": round(ssim, 4), "alphaIoU": round(alpha_iou, 4)}
    finally:
        ren_path.unlink(missing_ok=True)


def extract_anchors(rgba_path: Path, svg_path: Path) -> dict:
    im = Image.open(rgba_path).convert("RGBA")
    w, h = im.size
    vb = [0, 0, w, h]
    a = np.array(im)[:, :, 3]
    ys, xs = np.where(a > 24)
    if len(xs) == 0:
        return {"viewBox": vb, "boundingBox": vb, "anchors": {"center": [vb[2] / 2, vb[3] / 2]}}
    x0, y0, x1, y1 = int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1
    return {
        "viewBox": vb,
        "boundingBox": [x0, y0, x1 - x0, y1 - y0],
        "anchors": {
            "center": [round((x0 + x1) / 2.0, 1), round((y0 + y1) / 2.0, 1)],
            "base": [round((x0 + x1) / 2.0, 1), float(y1)],
            "top": [round((x0 + x1) / 2.0, 1), float(y0)],
            "inletLeft": [float(x0), round((y0 + y1) / 2.0, 1)],
            "outletRight": [float(x1), round((y0 + y1) / 2.0, 1)],
        },
    }


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--src", required=True)
    p.add_argument("--svg-out", required=True)
    p.add_argument("--tracer", choices=["vtracer", "potrace"], default="vtracer")
    p.add_argument("--trace-mode", choices=["polygon", "spline"], default="polygon")
    p.add_argument("--palette", default="")
    p.add_argument("--max-colors", type=int, default=6)
    p.add_argument("--speckle", type=int, default=6)
    p.add_argument("--layer-diff", type=int, default=24)
    p.add_argument("--fill", default="#1B232A")
    p.add_argument("--quantize", action="store_true")
    p.add_argument("--compare-out", default="")
    args = p.parse_args()

    src_path = Path(args.src)
    svg_path = Path(args.svg_out)
    svg_path.parent.mkdir(parents=True, exist_ok=True)

    if args.tracer == "potrace":
        trace_potrace(src_path, svg_path, fill_hex=args.fill)
    else:
        trace_vtracer(
            src_path,
            svg_path,
            max_colors=args.max_colors,
            filter_speckle=args.speckle,
            layer_diff=args.layer_diff,
            mode=args.trace_mode,
        )

    geom = extract_anchors(src_path, svg_path)
    metrics = compute_ssim_and_compare(
        src_path, svg_path, Path(args.compare_out) if args.compare_out else None
    )
    print(json.dumps({**geom, **metrics}))


if __name__ == "__main__":
    main()
