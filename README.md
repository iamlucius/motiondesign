# LUCIUS — Private Trading Hub

A private, single-user trading dashboard. It runs only on your machine.

It opens on a home screen: the dithered *Creation of Adam* arms under a faint “Trading Hub”. Click (or press Enter) and the arms slide apart to either side, revealing the hub. The hub has three cards (four if you turn on Oath), and each card opens into its own view:

- **Trades.** An animated equity curve that replays every trade, or (via the **Chart | Calendar** toggle) a monthly P&L calendar in R, plus the trade log.
- **Setups.** Your two models, IRL → ERL and ERL → IRL, as editable templates with live stats.
- **Treasury.** Evaluation costs against payouts, per account.
- **Oath** (optional). Your trading rules, marked kept or broken each day, with streaks.

Built with Vite, React, TypeScript, Tailwind and Framer Motion. Effects are drawn on HTML canvas.
All data is stored in IndexedDB (via Dexie) in your browser. There is no backend, no analytics and no external requests. The fonts are bundled locally.

---

## Run it

Requires Node 18+.

```bash
npm install
npm run dev          # → http://localhost:5173
```

On first launch, sample data is loaded so everything animates. There's no passcode: the app opens straight to the home screen.

Production build:

```bash
npm run build        # type-checks, then builds to dist/
npm run preview      # → http://localhost:4173
```

The effects test bench is at **`/lab`** (`http://localhost:5173/lab`).

## Home screen

The arms come from **`public/figures/creation-of-adam.jpg`** (1500 × 500). They're re-dithered into animated white dots that assemble on load, shimmer and push away from the cursor. The image is split into two halves at the gap between the fingertips (pixel 764). Each half rides on its own panel, and the panels slide apart to reveal the hub.

To use a different image of the same kind, replace that file and update `SPLIT` (and `IMG_W` / `IMG_H` if the size changes) at the top of `src/screens/Home.tsx`.
Click the **Lucius** monogram in the hub's top bar to go back to the home screen.

## Other figures

The faint bust behind the hub header comes from **`public/figures/`**. See [`public/figures/README.md`](public/figures/README.md):

```
public/figures/bust.png       faint figure behind the hub header
public/figures/statue.png     used if there's no bust
```

`.png`, `.webp`, `.jpg` and `.jpeg` all work. Cut-out PNGs on a transparent background dither best.
If an image is missing, a procedural fluted column or bust is drawn instead.
Reload the page after adding images, and check them at `/lab`.

## Data

- **Export / Import JSON:** Settings → Data. The backup includes trades, setups, accounts and ledger, oath and images (as data URLs). Importing replaces all current data.
- **Sample data:** the top bar shows a `Sample data` chip while it's loaded. Clear it in Settings → Data. This removes only the sample rows.
- **Currency:** GBP by default. Each treasury entry is entered in GBP or USD. The display currency and the manual USD → GBP rate are in Settings → Treasury.
- **Motion:** System, Reduced or Full, in Settings → Hub. Reduced motion shows still frames, opens the home screen instantly and skips the replay animation.

## Privacy note

Everything stays in this browser's IndexedDB, unencrypted, and there's no lock. Anyone who can use this browser profile can open the hub.
If you ever deploy it online, add real authentication first.

## Project layout

```
src/
  fx/                  shared canvas engine (one rAF loop, 60fps cap, pauses off-screen / hidden tab)
    engine.ts          ticker, motion preference, dot batching, glow sprites
    DitherFigure.tsx   <DitherFigure src mode="dots|ascii" /> — Bayer 4×4 dither, assemble, flicker, cursor push
    dither.ts          image loading, rasterising, levels, ordered dithering
    column.ts          procedural Corinthian column (SVG → canvas → dither fallback)
    bust.ts            procedural bust (SDF ray-marcher)
    presets/           steppedLine · orbitIRLERL · dotSphere · ditherBust
  screens/             Home (Creation of Adam doors) · Hub · Lab
  views/               TradesView (EquityReplay, TradesTable) · SetupsView · TreasuryView · OathView
  db/                  Dexie schema, settings, seed data, backup
  lib/                 market sessions (UK time), stats, formatting, router
public/figures/        your images
```

Keyboard: **Esc** closes the topmost layer (lightbox, then view, then settings). In the lightbox, ← / → navigate.
