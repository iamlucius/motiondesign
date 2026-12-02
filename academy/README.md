# LUCIUS Academy — Education Hub

The educational sibling of the Lucius trading hub, built in exactly the same style: the dithered *Creation of Adam* arms part under a faint "Education Hub" to reveal the hub. Instead of Trades, Setups, Treasury and Oath, the hub holds **eight lesson cards**, four on top and four below. Each card has its own live canvas animation and opens into a full lesson.

| | Card | Animation |
|---|---|---|
| I | **Internal liquidity** | A dealing range whose fair value gaps clear as price taps them |
| II | **External liquidity** | Equal highs and lows with pools of resting orders that burst when swept |
| III | **Confluence** (SMT & cross-pair) | Two correlated markets: one makes a higher high, the other a lower high |
| IV | **Entry points** | A reticle that glides in and locks onto the gap after a sweep and shift |
| V | **Invalidation points** | A level that holds one cycle and shatters (with an X) the next |
| VI | **Timeframe alignment** | Three rings (HTF, ITF, LTF) whose markers converge into one beam |
| VII | **Risk management** | A 1 : 3 position tool that fills as price climbs, or stops out small |
| VIII | **Getting funded** ✦ bonus | A shining coin, with a holographic sheen and a light running round the card |

Every lesson has: a headline and definition, *The idea*, an animated figure (with Replay), five key ideas, a tickable *How to use it* checklist, common mistakes, terms, **Mark as studied**, and previous / next navigation. Three lessons carry tools:

- **Confluence:** a table of common correlated pairings.
- **Timeframe alignment:** timeframe stacks for swing, day and intraday trading.
- **Risk management:** a position size calculator (risk, lots, target, break-even win rate, losing streaks).
- **Getting funded:** an evaluation planner (target, net wins needed, losses to fail, your daily stop).

Progress (studied lessons and ticked checklist items) is kept in this browser's localStorage. **About** in the top bar shows progress, resets it, sets the motion preference and holds the disclaimer.

Built with Vite, React, TypeScript, Tailwind and Framer Motion, sharing the trading hub's canvas engine, fonts and colours. No backend, no network requests, no tracking.

## Run it

Requires Node 18+ (20+ recommended).

```bash
npm install
npm run dev          # → http://localhost:5174
npm run build        # type-checks, then builds to dist/
npm run preview      # → http://localhost:4174
```

It's a static site: deploy `dist/` to Cloudflare Pages, Netlify or any static host.

## Customising

- **Name, tagline, home title, marquee words, clock zone and sessions:** `src/config.ts`.
- **Lesson text:** `src/lessons/lessons.ts` (wrap words in `*asterisks*` to highlight them).
- **Figures:** `src/views/Diagrams.tsx`. **Card animations:** `src/fx/presets/`.
- **Calculators and tables:** `src/views/Tools.tsx`.

## Layout

```
src/
  config.ts            branding, clock zone, market sessions
  fx/                  canvas engine, <DitherFigure>, presets (one per lesson)
  screens/             Home (the arms) · Hub (header, 4 × 2 cards, marquee)
  views/               ExpandedView · LessonView · Diagrams · Tools
  lessons/             lesson ids and content
  components/          Monogram · Marquee · FitTitle · AboutPanel
  lib/                 router, hooks, progress, motion preference, market sessions
```

Keyboard: **Esc** closes the topmost layer; on the home screen **Enter** opens the hub.

*Educational only. Nothing here is financial advice.*
