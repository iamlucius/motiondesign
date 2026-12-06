# Lyceum kit

Everything needed to turn a `slides.html` into phone-ready PNGs in the Lucius/Lyceum look. The design rules are in `../LYCEUM_STYLE.md`; this file only covers how to run things.

| File | What it does |
|---|---|
| `carousel-template.html` | Starter deck (hook, stat, chart, rows, steps, CTA). Copy it to `content/carousels/<slug>/render/slides.html`. |
| `lyceum.css` | Tokens, fonts, 1600×2000 slide grid, type and components. |
| `lyceum.js` | Adds the monogram, signature, slide counter, crosses and →/FIN. to every slide. |
| `render.mjs` | Fills numbers and placeholders, renders each slide to PNG, runs QA. |
| `dither.py` | Turns any image into a Bayer-dithered dot or ASCII PNG (the hub's algorithm). |
| `figures.mjs` | Re-renders the bust, column and globe sources from the hub's 3D code (`src/fx/`). |
| `fonts/` | Cormorant Garamond, Inter Tight, JetBrains Mono (SIL OFL, see LICENSE.txt). |

## Needs

- Node 22.18 or newer, and Playwright with Chromium (`npm i -g playwright && npx playwright install chromium` if you don't have it).
- Python 3.10+ with `pillow numpy` (dither) and `pandas yfinance ccxt` (stats scripts; charts are plain SVG).

## Render a carousel

```bash
node content/brand/kit/render.mjs content/carousels/<slug>/render/slides.html
```

Writes `render/png/slide-NN.png`, `render/contact-sheet.png` and `render/qa.json`. The command fails (exit 1) when:

- a `{{key}}` isn't in any `lyceum:data` findings JSON (numbers are never typed),
- text runs off the slide, out of the safe area, out of the header/footer band, is clipped, or overlaps other text,
- dithered art overlaps a headline, stat or anything marked `.keep-clear`,
- template text (`.todo`) is still on a slide, or an image is missing.

Brand placeholders still marked TODO in `../PLACEHOLDERS.md` stay visible and are listed as warnings.

Preview in a browser while editing: `node content/brand/kit/render.mjs <slides.html> --serve` and open the URL it prints.

## Make new art

```bash
python3 content/brand/kit/dither.py <source image> content/brand/art/<name>-dots.png --width 900 --height 1100 --cell 12
python3 content/brand/kit/dither.py <source image> content/brand/art/<name>-ascii.png --mode ascii --cell 18 --width 800 --height 800
```

Use public-domain sources (museum open-access scans of classical busts, columns, engravings). Photos dither best with a plain background; try `--contrast 1.3 --gamma 1.4` if they come out flat. Run with `--help` for every option.
