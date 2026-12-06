# LYCEUM STYLE: the visual spec

**This is the single source of truth for how Lucius / Lyceum content looks.** The CSS in `content/brand/kit/lyceum.css` and the chart colours in `content/stats/scripts/lyceum_charts.py` implement it. Change a value here first, then in those two files.

The tokens below are **copied from the LUCIUS trading hub** in this repo (`tailwind.config.js`, `src/index.css`, `src/poster/poster.ts`, `src/fx/dither.ts`, `src/components/Monogram.tsx`), so the carousels match the product. Where the hub has no equivalent (bull/bear colours), the value is new and marked **new**.

---

## 1. Mood

Dark Renaissance meets terminal. Classical subjects (marble busts, Corinthian columns, globes, the *Creation of Adam*) are rendered as **Bayer ordered-dither dots or ASCII glyphs** on near-black. There's a blueprint grid of hairlines with small crosses where the lines meet. Typography is quiet and expensive: a light italic serif for the claim, a monospace for the facts. There's a lot of black, and one cool accent.

Think *a museum plate printed by a trading terminal*, never a neon trading-bro thumbnail.

## 2. Colour tokens

| Token | Hex | Use | Contrast on ink | Source |
|---|---|---|---|---|
| `ink` | `#0A0A0A` | Canvas background | n/a | hub `--ink` |
| `hair` | `#1F1F1F` | Hairline dividers, chart tracks | 1.2:1 (decorative only) | hub `--hair` |
| `card` | `#1A1A1A` | Rare filled panels | n/a | hub `--card` |
| `cross` | `#3A3A3A` | Blueprint crosses at line intersections | 1.7:1 (decorative) | hub poster `cross()` |
| `fg` | `#EDEDED` | Primary text, dither dots | 16.9:1 | hub `--fg` |
| `muted` | `#8C8C8C` | Secondary text, labels, **fine print** | 5.9:1 | hub `--muted` |
| `faint` | `#5A5A5A` | Decorative text only (plate numbers, mottos). **Never information.** | 2.9:1 | hub `faint` |
| `accent` | `#A9B4D0` | "Steel": key numbers and highlights. **One accent per slide.** | 9.5:1 | hub default accent |
| `pos` / `neg` | `#E6E3DC` / `#8A8A8A` | The hub's neutral up/down (use for P&L in R) | 15.4 / 5.7:1 | hub `pos`/`neg` |
| `bull` | `#9FC7A9` | Bullish candles / up outcomes **only** | 10.6:1 | **new** (desaturated to sit beside Steel) |
| `bear` | `#CF948C` | Bearish candles / down outcomes **only** | 7.8:1 | **new** |

- Alternative accents from the hub's Settings → Look: Ivory `#E4DCCB`, Sand `#CBB894`, Mist `#AFC3BF`, Lilac `#BFB3D6`, Clay `#C9AFA3`. Pick one per series and keep it.
- The brief suggested `#0B0B0D` / `#161619`. We use the hub's `#0A0A0A` / `#1F1F1F` so posts and product match.
- Green and red appear **only** for bull/bear. Never for decoration, never for "good/bad" text.

## 3. Type

All three families are bundled in `content/brand/kit/fonts/` (SIL OFL, from the hub's @fontsource packages).

| Role | Family | Weight / style | Where |
|---|---|---|---|
| Headlines | **Cormorant Garamond** | 300 *italic* (signature), 400 roman for subheads | Hook, slide titles. Same as the hub's poster month title. |
| Labels, stats labels, tickers, fine print | **JetBrains Mono** | 400 / 500, UPPERCASE for labels with **0.22em** tracking | Kickers, counters, chart labels, sources. Hub `.label` tracking. |
| Big numerals, body copy | **Inter Tight** | **200** for giant numbers (as the hub poster's NET R), 300 for body | Stats, lede, body. |

Numerals are always tabular (`font-feature-settings: 'tnum'`).

### Sizes on the 1600 × 2000 canvas

A phone shows the slide at about 400px wide (a 0.25× scale), so multiply by 0.25 to see the real size.

| Class | Size / line-height | Phone ≈ | Notes |
|---|---|---|---|
| `.h1` | 168 / 0.98, serif 300 italic | 42px | Hook only. ≤ 8 words. |
| `.h2` | 116 / 1.02, serif 300 italic | 29px | Slide titles. |
| `.stat` | 340 / 0.9, Inter Tight 200, accent | 85px | One per slide. |
| `.lede` | 56 / 1.3, Inter Tight 300, fg | 14px | |
| `.body` | 48 / 1.4, Inter Tight 300, muted (highlight in fg) | 12px | **Minimum for information.** |
| `.kicker` | 28 / 1.2, mono 500, 0.22em, muted | 7px | Labels only. |
| `.fine` | 26 / 1.45, mono 400, muted | 6.5px | Definitions, n, sources. Readable when zoomed; the render QA warns below 26px. |

## 4. Layout: the 1600 × 2000 grid (4:5)

```
 0 ┼────112──────────────────────────────────────────────1488────┼ 1600
   │ (L) LUCIUSTHE3RD                                   03 / 10   │  header band (0–160)
160┼─────+──────────────────────────────────────────────────+─────┤  hairline + crosses
   │     │  KICKER · MONO · TRACKED                          │     │
   │     │                                                   │     │
   │     │  Big serif claim.                                 │     │  safe area for text:
   │     │                                                   │     │  x 176–1424, y 224–1776
   │     │  Body copy, short.            [ art box ]         │     │
   │     │                                                   │     │
1840┼────+──────────────────────────────────────────────────+─────┤  hairline + crosses
   │ fine print: definition · n · source, date            →    │  footer band (1840–2000)
2000┴──────────────────────────────────────────────────────────────┘
```

- **Margins:** 112px. **Blueprint hairlines** run full-bleed at x = 112 / 1488 and y = 160 / 1840, with 9px crosses (`cross`) at the four intersections, as on the hub's monthly poster.
- **Signature:** the monogram (circle, serif **L**, laurel; from `Monogram.tsx`) plus **LUCIUSTHE3RD** in mono 26px, tracked, at the **top-left of every slide**. The slide counter `03 / 10` sits top-right. `lyceum.js` draws both, so they never move.
- **Footer:** fine print on the left (definition, n, source and date) and `→` on the right (`FIN.` on the last slide).
- **Negative space:** at most three text blocks per slide. Leave at least one third of the safe area empty.
- **Hierarchy:** one serif claim, one number or chart, one short supporting line.

## 5. Dither and ASCII art

**Algorithm** (ported exactly from `src/fx/dither.ts` into `content/brand/kit/dither.py`):

1. Rasterise the source at grid resolution (one sample per cell), Rec. 709 luma.
2. Levels: auto-stretch between the 2nd and 98.5th percentile, then gamma 1.0, contrast 1.15 and a floor of 0.06 (kills background noise). Add an edge fade of 0.12 for photos without transparency.
3. **Bayer 4×4** threshold: `[0,8,2,10, 12,4,14,6, 3,11,1,9, 15,7,13,5]`, normalised to (v + 0.5)/16.
4. **Dots:** off-white squares sized `2 × max(0.55, cell × (0.17 + 0.13·v))` with alpha `0.3 + 0.7·v`. **ASCII:** the ramp `" .:-=+*#%@"`, dithered across glyphs.

**Subjects:** marble busts, Corinthian columns, globes, the *Creation of Adam*, architecture. `kit/figures.mjs` renders the hub's own procedural **bust** (SDF) and **column**, plus a **globe**, as sources. Drop public-domain photos into `content/brand/art/src/` (cut-out PNGs on transparent or plain dark backgrounds work best).

**Cell size:** 10–14px dots on a 1600px slide (reads as texture on a phone, crisp when zoomed). ASCII uses 16–20px cells.

**Placement rules (readability beats art):**
- Art lives in **its own box**, at a **border/edge**, or as a **background** at ≤ 35% opacity behind body text.
- **Never behind key numbers or headlines.** Mark those elements `.keep-clear`; the render QA fails the slide if art overlaps them.
- At most one art piece per slide. Slides 3–7 (the information slides) usually have none.

## 6. Charts

Made by `content/stats/scripts/lyceum_charts.py` (SVG, inlined into the slide):
- **Minimal axes:** a dashed baseline or zero line (`#2C2C2C`, dash 2/5, as on the poster). No gridlines, no boxes, no legends if the label can sit on the data.
- **Thin bars** (16px) on a `hair` track. The value is in Inter Tight; the label above it is in mono.
- **Strip charts:** one dot per case, `bull`/`bear` by sign, and the median as an accent hairline with a mono label.
- **Candles:** thin. Bull is outlined in `bull`, bear is filled in `bear`. Liquidity levels are dashed hairlines with mono labels at the right edge.
- Labels in mono 24–28px, `muted`. Every chart's fine print states the source, interval and date range.

## 7. Components (`kit/lyceum.css`)

`.slide` (the 1600×2000 frame + grid) · `.content` (the safe area) · `.kicker` · `.h1` `.h2` `.h3` · `.lede` · `.body` · `.stat` + `.stat-label` · `.accent` `.bull` `.bear` · `.rule` (hairline) · `.steps` (Roman numerals) · `.rows` (cheat-sheet rows) · `.tag` · `.chart` · `.art` · `.keep-clear` · `.fine` (footer fine print) · `.plate` (serif italic plate caption, e.g. "Pl. III: Busto").

## 8. Motion (video), from the hub

Ease `cubic-bezier(0.22, 1, 0.36, 1)` ("calm"), durations 600 / 700 / 900ms. Callout cards glitch in with a dither texture. Then the border draws, then **LUCIUSTHE3RD** slides in, in the same place each time. Sound: soft ticks only.

## 9. Checklist before posting

- [ ] Read the contact sheet at 25% scale. Every key number must be readable there.
- [ ] The signature and counter are in the same place on every slide (automatic).
- [ ] Art doesn't touch any `.keep-clear` element (render QA: 0 errors).
- [ ] Every number traces to a findings JSON key (renderer: no unknown keys).
- [ ] The fine print on every data slide gives the n, the definition, the source and the date range.
