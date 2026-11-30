# LUCIUS — Private Trading Hub

A private, single-user trading dashboard. It runs only on your machine.

It has a lock screen and a hub with three cards (four if you turn on Oath). Each card opens into its own view:

- **Trades.** An animated equity curve that replays every trade, plus the trade log.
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

On first launch you set a passcode, and sample data is loaded so everything animates.

Production build:

```bash
npm run build        # type-checks, then builds to dist/
npm run preview      # → http://localhost:4173
```

Open it via `http://localhost`. Browsers only allow the secure passcode hashing on `localhost` or `https`.

The effects test bench is at **`/lab`** (`http://localhost:5173/lab`).

## Your statue and column images

Put them in **`public/figures/`**. See [`public/figures/README.md`](public/figures/README.md) for the exact names:

```
public/figures/column-1.png   lock screen, left (tallest)
public/figures/column-2.png   lock screen, middle
public/figures/column-3.png   lock screen, right (shortest)
public/figures/bust.png       faint figure behind the hub header
public/figures/statue.png     used if there's no bust
```

`.png`, `.webp`, `.jpg` and `.jpeg` all work. Cut-out PNGs on a transparent background dither best.
If an image is missing, a procedural fluted column or bust is drawn instead.
Reload the page after adding images, and check them at `/lab`.

## Change your passcode

**Hub → Settings → Privacy → Passcode → Change…**. Enter your current passcode, then the new one twice.

The auto-lock delay is set in the same section. The default is 10 minutes idle.

**Forgot it?** Everything is local, so you can reset just the passcode and keep your data:
1. Open DevTools, then go to Application → IndexedDB → `lucius` → `settings`.
2. Delete the row with key `passcode`.
3. Reload, and you'll be asked to set a new one.

This also shows why the lock is **a privacy screen, not security**. See below.

## Data

- **Export / Import JSON:** Settings → Data. The backup includes trades, setups, accounts and ledger, oath and images (as data URLs). The passcode hash is never exported. Importing replaces all current data and keeps your current passcode.
- **Sample data:** the top bar shows a `Sample data` chip while it's loaded. Clear it in Settings → Data. This removes only the sample rows.
- **Currency:** GBP by default. Each treasury entry is entered in GBP or USD. The display currency and the manual USD → GBP rate are in Settings → Treasury.
- **Motion:** System, Reduced or Full, in Settings → Hub. Reduced motion shows still frames and skips the replay animation.

## ⚠️ Privacy note

The passcode is stored as a salted PBKDF2-SHA256 hash. **But your data in IndexedDB is not encrypted.** Anyone with access to this browser profile can read it.
The lock screen only stops casual eyes. **If you ever deploy this online, it needs real authentication** (server-side sessions, rate limiting, HTTPS, encrypted storage).
See the comments in `src/lib/auth.ts`.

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
  screens/             LockScreen · Hub · Lab
  views/               TradesView (EquityReplay, TradesTable) · SetupsView · TreasuryView · OathView
  db/                  Dexie schema, settings, seed data, backup
  lib/                 auth (passcode), market sessions (UK time), stats, formatting, router
public/figures/        your images
```

Keyboard: **Esc** closes the topmost layer (lightbox, then view, then settings). In the lightbox, ← / → navigate.
