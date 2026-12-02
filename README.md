# LUCIUS — Private Trading Hub

A private, local-first trading journal. It opens on a home screen: the dithered *Creation of Adam* arms under a faint "Trading Hub". Click (or press Enter) and the arms part to reveal the hub. The hub has up to four cards, and each opens into its own view:

- **Trades.** An animated equity-curve replay of every trade, or a monthly P&L calendar in R (use the **Chart | Calendar** toggle), plus the trade log.
- **Setups.** Your models (as many as you like), each with editable rules, a checklist, example charts and live stats.
- **Treasury.** Evaluation costs against payouts per prop-firm account, in any of GBP / USD / EUR / AUD / CAD / CHF.
- **Oath** (optional). Your trading rules, marked kept or broken each day, with streaks.

**Sibling site:** [iamlucius/lucius-academy](https://github.com/iamlucius/lucius-academy) is an *Education Hub* in exactly the same style, with eight lesson cards (internal and external liquidity, confluence, entries, invalidation, timeframe alignment, risk management, and a bonus "Getting funded" card).

Built with Vite, React, TypeScript, Tailwind and Framer Motion; effects are drawn on canvas. All data lives in IndexedDB (via Dexie) in the browser. There's no backend, no analytics and no tracking, and the fonts are bundled.

---

## Run it

Requires Node 18+ (20+ recommended).

```bash
npm install
npm run dev          # → http://localhost:5173
npm run build        # type-checks, then builds to dist/
npm run preview      # → http://localhost:4173 (production build, works offline once loaded)
```

On a fresh install, sample data is loaded and a short **setup wizard** runs: name, models, markets, money, look. Existing journals upgrade automatically and skip the wizard.

The effects test bench is at `/lab`.

## Two builds: yours and the one you sell

| | Your copy | The sold build |
|---|---|---|
| Config | nothing | `VITE_LICENSING=lemonsqueezy` + store/product ids (see `.env.example`) |
| Without a key | full app | **demo**: sample data, read-only, `Unlock` button |
| With a key | — | full app; the setup wizard runs after activation |

Licensing uses Lemon Squeezy licence keys. The browser calls `/api/licenses/*`, a small Cloudflare Pages Function (`functions/api/licenses/[action].js`) that forwards to Lemon Squeezy and re-checks the key belongs to your product. The app re-checks the key about once a week, so a refunded key returns to the demo. Offline, it keeps working.

> It's a client-side check, so a determined developer could bypass it. That's the usual trade-off for a one-time-fee app with no accounts.

**Step-by-step launch guide: [`docs/LAUNCH.md`](docs/LAUNCH.md)** (domain, Lemon Squeezy, Cloudflare Pages, testing, legal review).

## Customising

Everything lives in **Settings**:

- **Branding:** name (also the monogram initial and page title), tagline, home-screen title, marquee words, and the home image. Upload any wide image; the split between its two halves is detected automatically and adjustable.
- **Look:** accent colour, which cards appear, and motion (System / Reduced / Full).
- **Markets:** your time zone and the sessions to watch (any zone, any hours).
- **Money:** display currency and manual exchange rates.
- **Data:** export/import JSON, sample data, run the setup wizard again, storage status, and erase.
- **Licence** (sold build): status, check now, deactivate this device.

Models are added, renamed and removed in the **Setups** view. Each model's schematic arrow can point inside → out, outside → in, or not at all.

## Data and privacy

- Everything is stored in this browser's IndexedDB, on this device. Export a backup from Settings → Data now and then; a `BACK UP` chip appears in the top bar after two weeks without one.
- On first entry the app asks the browser to keep its storage permanently. Settings → Data shows the status.
- It's an installable app with offline support (`public/manifest.webmanifest`, `public/sw.js`).
- There's no passcode, so anyone who can use this browser profile can open it.

## Legal pages

Drafts are at `/legal/terms`, `/legal/privacy`, `/legal/refunds` and `/legal/disclaimer` (`src/screens/Legal.tsx`). They're written for a UK seller using a merchant of record and fill in your business name and email from env vars. They show a "Draft" banner until `VITE_LEGAL_REVIEWED=true`. **They are not legal advice; have them reviewed before launch.**

## Images

- `public/figures/creation-of-adam.jpg`: the home screen (or upload your own in Settings).
- `public/figures/bust.*` / `statue.*`: the faint figure behind the hub header (falls back to a drawn bust). See [`public/figures/README.md`](public/figures/README.md).

## Project layout

```
src/
  fx/                  canvas engine, <DitherFigure>, presets (steppedLine · orbitIRLERL · dotSphere · ditherBust)
  screens/             Home · Hub · SetupWizard · Legal · Lab
  views/               TradesView (EquityReplay, TradeCalendar, TradesTable) · SetupsView · TreasuryView · OathView
  licence/             licence.ts (Lemon Squeezy) · guard.ts (demo write-guard) · LicenceDialog
  db/                  Dexie schema + migrations, settings, models, seed data, backup
  lib/                 market sessions & time zones, stats, currency, formatting, storage, router
functions/api/licenses Cloudflare Pages Function: licence proxy
public/                manifest, service worker, icons, _headers, figures
docs/LAUNCH.md         launch checklist
```

Keyboard: **Esc** closes the topmost layer; on the home screen **Enter** opens the hub.
