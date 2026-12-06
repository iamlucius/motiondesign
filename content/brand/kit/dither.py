#!/usr/bin/env python3
"""
Image → Bayer-dither PNG in the Lucius / Lyceum style.

A direct port of the hub's pipeline (src/fx/dither.ts + ditherFigure.ts):
  raster at grid resolution → levels (auto-stretch, gamma, contrast, edge fade, floor)
  → Bayer 4×4 threshold → off-white square dots (size and alpha follow brightness)
  or ASCII glyphs from the ramp " .:-=+*#%@".

Output is a transparent PNG (dots only), so it sits on the #0A0A0A slide.

Examples
  python3 content/brand/kit/dither.py content/brand/art/src/bust.png content/brand/art/bust-dots.png --width 900 --height 1100 --cell 12
  python3 content/brand/kit/dither.py public/figures/creation-of-adam.jpg content/brand/art/adam-dots.png --width 1376 --height 460 --cell 10 --fit cover
  python3 content/brand/kit/dither.py content/brand/art/src/globe.png content/brand/art/globe-ascii.png --mode ascii --cell 18 --width 800 --height 800
"""
from __future__ import annotations

import argparse
import pathlib

import numpy as np
from PIL import Image, ImageDraw, ImageFont

BAYER4 = (np.array([0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], dtype=np.float32) + 0.5) / 16
ASCII_RAMP = " .:-=+*#%@"
FG = (0xED, 0xED, 0xED)
FONT_CANDIDATES = [
    pathlib.Path(__file__).with_name("fonts") / "JetBrainsMono-Regular.ttf",
    pathlib.Path("/usr/share/fonts/truetype/jetbrains-mono/JetBrainsMono-Regular.ttf"),
    pathlib.Path("/Library/Fonts/JetBrainsMono-Regular.ttf"),
]


def rasterize(img: Image.Image, cols: int, rows: int, fit: str, align: str):
    """One sample per cell (supersampled 4× then averaged), returning luma, alpha and hasAlpha."""
    img = img.convert("RGBA")
    W, H = cols * 4, rows * 4
    s = min(W / img.width, H / img.height) if fit == "contain" else max(W / img.width, H / img.height)
    dw, dh = max(1, round(img.width * s)), max(1, round(img.height * s))
    canvas = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    dx = (W - dw) // 2
    dy = H - dh if align == "bottom" else 0 if align == "top" else (H - dh) // 2
    canvas.paste(img.resize((dw, dh), Image.LANCZOS), (dx, dy))
    a = np.asarray(canvas, dtype=np.float32) / 255.0
    a = a.reshape(rows, 4, cols, 4, 4).mean(axis=(1, 3))
    alpha = a[..., 3]
    with np.errstate(invalid="ignore", divide="ignore"):
        rgb = np.where(alpha[..., None] > 0, a[..., :3] / np.maximum(alpha[..., None], 1e-6), 0)
    lum = 0.2126 * rgb[..., 0] + 0.7152 * rgb[..., 1] + 0.0722 * rgb[..., 2]
    covered = alpha > 0.02
    transparent = covered & (alpha < 0.98)
    has_alpha = transparent.sum() > covered.sum() * 0.02
    return lum, alpha, bool(has_alpha)


def smooth(t):
    return t * t * (3 - 2 * t)


def levels(lum, alpha, has_alpha, contrast=1.15, gamma=1.0, floor=0.06, invert=False, auto=True, edge_fade=None):
    rows, cols = lum.shape
    lo, hi = 0.0, 1.0
    if auto:
        vals = lum[alpha > 0.5]
        if vals.size > 16:
            lo, hi = np.percentile(vals, 2), np.percentile(vals, 98.5)
            if hi - lo < 0.1:
                lo, hi = 0.0, 1.0
    v = np.clip((lum - lo) / (hi - lo), 0, 1)
    if invert:
        v = 1 - v
    if gamma != 1:
        v = v**gamma
    v = (v - 0.5) * contrast + 0.5
    fade = (0.0 if has_alpha else 0.12) if edge_fade is None else edge_fade
    if fade > 0:
        y = np.arange(rows)[:, None] + 0.5
        x = np.arange(cols)[None, :] + 0.5
        fy = np.minimum(1, np.minimum(y, rows - y) / (rows * fade))
        fx = np.minimum(1, np.minimum(x, cols - x) / (cols * fade))
        v = v * smooth(fx) * smooth(fy)
    v = v * alpha
    v[alpha <= 0.02] = 0
    v[v < floor] = 0
    return np.clip(v, 0, 1)


def render(values, cell: int, mode: str, flat: bool, out_w: int, out_h: int, color=FG):
    rows, cols = values.shape
    out = Image.new("RGBA", (out_w, out_h), (0, 0, 0, 0))
    ox = (out_w - cols * cell) / 2 + cell / 2
    oy = (out_h - rows * cell) / 2 + cell / 2
    yy, xx = np.mgrid[0:rows, 0:cols]
    t = BAYER4[(yy & 3) * 4 + (xx & 3)]
    if mode == "dots":
        on = values > t
        layer = Image.new("RGBA", (out_w, out_h), (0, 0, 0, 0))
        d = ImageDraw.Draw(layer)
        for y, x in zip(*np.nonzero(on)):
            v = float(values[y, x])
            r = max(0.6, cell * 0.32) if flat else max(0.55, cell * (0.17 + 0.13 * v))
            a = 255 if flat else int(255 * (0.3 + 0.7 * v))
            cx, cy = ox + x * cell, oy + y * cell
            d.rectangle([cx - r, cy - r, cx + r - 1, cy + r - 1], fill=(*color, a))
        return layer
    # ASCII
    idx = np.clip(np.floor(values * (len(ASCII_RAMP) - 1) + (t - 0.5)), 0, len(ASCII_RAMP) - 1).astype(int)
    idx[values <= 0] = 0
    font = None
    for p in FONT_CANDIDATES:
        if p.exists():
            font = ImageFont.truetype(str(p), int(cell * 1.18))
            break
    font = font or ImageFont.load_default()
    d = ImageDraw.Draw(out)
    for y, x in zip(*np.nonzero(idx)):
        v = float(values[y, x])
        a = int(255 * (0.3 + 0.7 * v))
        d.text((ox + x * cell, oy + y * cell), ASCII_RAMP[idx[y, x]], font=font, fill=(*color, a), anchor="mm")
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("src")
    ap.add_argument("out")
    ap.add_argument("--width", type=int, default=1200, help="output width in px")
    ap.add_argument("--height", type=int, default=1500, help="output height in px")
    ap.add_argument("--cell", type=int, default=12, help="cell size in px (dots 10–14, ascii 16–20 on a 1600px slide)")
    ap.add_argument("--mode", choices=["dots", "ascii"], default="dots")
    ap.add_argument("--fit", choices=["contain", "cover"], default="contain")
    ap.add_argument("--align", choices=["center", "bottom", "top"], default="center")
    ap.add_argument("--contrast", type=float, default=1.15)
    ap.add_argument("--gamma", type=float, default=1.0, help="<1 brightens")
    ap.add_argument("--floor", type=float, default=0.06)
    ap.add_argument("--edge-fade", type=float, default=None, help="0–0.5; default 0.12 for photos, 0 for cut-outs")
    ap.add_argument("--invert", action="store_true")
    ap.add_argument("--flat", action="store_true", help="uniform solid dots (the hub's gallery style)")
    ap.add_argument("--color", default="#EDEDED")
    a = ap.parse_args()

    cols, rows = a.width // a.cell, a.height // a.cell
    lum, alpha, has_alpha = rasterize(Image.open(a.src), cols, rows, a.fit, a.align)
    v = levels(lum, alpha, has_alpha, a.contrast, a.gamma, a.floor, a.invert, True, a.edge_fade)
    color = tuple(int(a.color.lstrip("#")[i : i + 2], 16) for i in (0, 2, 4))
    img = render(v, a.cell, a.mode, a.flat, a.width, a.height, color)
    pathlib.Path(a.out).parent.mkdir(parents=True, exist_ok=True)
    img.save(a.out, optimize=True)
    print(f"{a.out}: {a.width}×{a.height}, {cols}×{rows} cells, mode={a.mode}, lit={(v > 0).sum()}")


if __name__ == "__main__":
    main()
