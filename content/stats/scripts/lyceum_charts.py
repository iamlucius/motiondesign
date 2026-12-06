"""
SVG charts in the Lucius / Lyceum style (see content/brand/LYCEUM_STYLE.md §6).

Default width 1248 = the slide's safe area (1600 − 2×176), so a chart inlined into a
slide renders 1:1. Fonts are named, not embedded: inlined into a slide they use the
bundled @font-face from lyceum.css.

    from lyceum_charts import strip, bars, candles
    strip(values, path, ...)   one dot per case + median marker
    bars(rows, path, ...)      thin horizontal bars with labels
    candles(df, path, ...)     thin candles + liquidity levels + marks
"""
from __future__ import annotations

import html
import math
import pathlib

INK, HAIR, FG, MUTED, FAINT = "#0A0A0A", "#1F1F1F", "#EDEDED", "#8C8C8C", "#5A5A5A"
ACCENT, BULL, BEAR, ZERO = "#A9B4D0", "#9FC7A9", "#CF948C", "#2C2C2C"
MONO = "JetBrains Mono, ui-monospace, monospace"
SANS = "Inter Tight, system-ui, sans-serif"


def _t(x, y, s, size=26, color=MUTED, anchor="start", family=MONO, weight=400, spacing=0.0, extra=""):
    ls = f' letter-spacing="{spacing}em"' if spacing else ""
    return (
        f'<text x="{x:.1f}" y="{y:.1f}" font-family="{family}" font-size="{size}" font-weight="{weight}" '
        f'fill="{color}" text-anchor="{anchor}"{ls}{extra}>{html.escape(str(s))}</text>'
    )


def _svg(w, h, body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">{body}</svg>\n'


def _save(svg, path):
    p = pathlib.Path(path)
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(svg)
    return p


def _nice_step(span, target=5):
    raw = span / target
    mag = 10 ** math.floor(math.log10(raw))
    for m in (1, 2, 2.5, 5, 10):
        if raw <= m * mag:
            return m * mag
    return 10 * mag


def strip(values, path, *, fmt=lambda v: f"{v:+.0%}", median=None, median_label="MEDIAN", median_fmt=None, xmin=None, xmax=None,
          width=1248, height=520, r=12, zero=0.0):
    """Beeswarm strip: one dot per case (bull if > zero, bear if < zero), median as an accent hairline."""
    vals = sorted(values)
    lo = min(vals) if xmin is None else xmin
    hi = max(vals) if xmax is None else xmax
    step = _nice_step(hi - lo, 5)
    lo, hi = math.floor(lo / step) * step, math.ceil(hi / step) * step
    padl, padr = 40, 40
    X = lambda v: padl + (v - lo) / (hi - lo) * (width - padl - padr)
    base = height - 96
    body = []
    # zero line + axis ticks
    body.append(f'<line x1="{X(zero):.1f}" y1="70" x2="{X(zero):.1f}" y2="{base + 10}" stroke="{ZERO}" stroke-width="2" stroke-dasharray="4 10"/>')
    body.append(f'<line x1="{padl}" y1="{base + 10}" x2="{width - padr}" y2="{base + 10}" stroke="{HAIR}" stroke-width="2"/>')
    v = lo
    while v <= hi + 1e-9:
        body.append(_t(X(v), base + 62, fmt(v) if abs(v) > 1e-9 else "0", 24, MUTED, "middle"))
        v += step
    # beeswarm placement (stack upward from the baseline)
    placed: list[tuple[float, float]] = []
    for val in vals:
        x = X(val)
        level = 0
        while True:
            y = base - r - 4 - level * (2 * r + 6)
            if all((x - px) ** 2 + (y - py) ** 2 >= (2 * r + 4) ** 2 for px, py in placed):
                break
            level += 1
        placed.append((x, y))
        col = BULL if val > zero else BEAR if val < zero else MUTED
        body.append(f'<rect x="{x - r:.1f}" y="{y - r:.1f}" width="{2 * r}" height="{2 * r}" fill="{col}"/>')
    if median is not None:
        mx = X(median)
        top = min(py for _, py in placed) - r - 30
        body.append(f'<line x1="{mx:.1f}" y1="{top:.1f}" x2="{mx:.1f}" y2="{base + 10}" stroke="{ACCENT}" stroke-width="3"/>')
        anchor = "start" if mx < width * 0.7 else "end"
        dx = 14 if anchor == "start" else -14
        body.append(_t(mx + dx, top + 22, f"{median_label} {(median_fmt or fmt)(median)}", 26, ACCENT, anchor, weight=500, spacing=0.12))
    return _save(_svg(width, height, "".join(body)), path)


def bars(rows, path, *, width=1248, row_h=170, bar_h=16, highlight=None):
    """rows: list of (label, fraction 0..1, value_text, sub_text). highlight: index drawn in the accent colour."""
    h = row_h * len(rows)
    body = []
    for i, (label, frac, value, sub) in enumerate(rows):
        y0 = i * row_h
        col = ACCENT if i == highlight else FG
        body.append(_t(0, y0 + 38, label.upper(), 26, MUTED, spacing=0.16, weight=500))
        body.append(_t(width, y0 + 52, value, 64, col, "end", SANS, 300))
        body.append(f'<rect x="0" y="{y0 + 78}" width="{width}" height="{bar_h}" fill="{HAIR}"/>')
        body.append(f'<rect x="0" y="{y0 + 78}" width="{max(2, frac * width):.1f}" height="{bar_h}" fill="{col}"/>')
        # 50% tick
        body.append(f'<line x1="{width / 2:.1f}" y1="{y0 + 72}" x2="{width / 2:.1f}" y2="{y0 + 78 + bar_h + 6}" stroke="{FAINT}" stroke-width="2"/>')
        if sub:
            body.append(_t(0, y0 + 136, sub, 24, MUTED))
    return _save(_svg(width, h, "".join(body)), path)


def candles(df, path, *, width=1248, height=760, levels=(), marks=(), date_fmt="%b %Y", n_dates=4, price_fmt=lambda p: f"${p / 1000:.0f}k"):
    """df: OHLC with a DatetimeIndex. levels: [{price, label, color?}] dashed lines.
    marks: [{when, price, label, anchor?}] a small square + label."""
    padr, padt, padb = 150, 30, 70
    n = len(df)
    lo, hi = float(df["low"].min()), float(df["high"].max())
    for lv in levels:
        lo, hi = min(lo, lv["price"]), max(hi, lv["price"])
    span = hi - lo
    lo, hi = lo - span * 0.06, hi + span * 0.06
    plot_w = width - padr
    stepx = plot_w / n
    X = lambda i: (i + 0.5) * stepx
    Y = lambda p: padt + (hi - p) / (hi - lo) * (height - padt - padb)
    body = []
    bw = max(2.0, stepx * 0.62)
    for i, (_, row) in enumerate(df.iterrows()):
        o, h_, l, c = row["open"], row["high"], row["low"], row["close"]
        up = c >= o
        col = BULL if up else BEAR
        body.append(f'<line x1="{X(i):.1f}" y1="{Y(h_):.1f}" x2="{X(i):.1f}" y2="{Y(l):.1f}" stroke="{col}" stroke-width="2"/>')
        top, bot = Y(max(o, c)), Y(min(o, c))
        body.append(f'<rect x="{X(i) - bw / 2:.1f}" y="{top:.1f}" width="{bw:.1f}" height="{max(2, bot - top):.1f}" fill="{col}"/>')
    # price axis (right)
    step = _nice_step(hi - lo, 4)
    p = math.ceil(lo / step) * step
    while p < hi:
        body.append(_t(width, Y(p) + 8, price_fmt(p), 24, MUTED, "end"))
        p += step
    for lv in levels:
        y = Y(lv["price"])
        col = lv.get("color", ACCENT)
        body.append(f'<line x1="0" y1="{y:.1f}" x2="{plot_w:.1f}" y2="{y:.1f}" stroke="{col}" stroke-width="2" stroke-dasharray="10 10"/>')
        body.append(_t(lv.get("x", 8), y - 16, lv["label"], 24, col, lv.get("anchor", "start"), weight=500, spacing=0.12))
    for mk in marks:
        i = df.index.get_indexer([mk["when"]], method="nearest")[0]
        x, y = X(i), Y(mk["price"])
        anchor = mk.get("anchor", "end")
        dy = mk.get("dy", 44)
        body.append(f'<rect x="{x - 7:.1f}" y="{y - 7:.1f}" width="14" height="14" fill="none" stroke="{FG}" stroke-width="2"/>')
        body.append(_t(x + (-18 if anchor == "end" else 18), y + dy, mk["label"], 24, FG, anchor, weight=500, spacing=0.12))
    # dates
    base = height - padb + 44
    for k in range(n_dates):
        i = round(k * (n - 1) / (n_dates - 1))
        anchor = "start" if k == 0 else "end" if k == n_dates - 1 else "middle"
        body.append(_t(X(i), base, df.index[i].strftime(date_fmt), 22, MUTED, anchor))
    body.append(f'<line x1="0" y1="{height - padb + 10}" x2="{plot_w:.1f}" y2="{height - padb + 10}" stroke="{HAIR}" stroke-width="2"/>')
    return _save(_svg(width, height, "".join(body)), path)
