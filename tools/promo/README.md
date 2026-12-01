# Promo video

`render.sh` produces a 1920×1080, 60fps promo of the hub with synthesised sound effects.

**How it stays perfectly smooth.** `vtime.js` replaces the page's clocks (`requestAnimationFrame`, timers, `performance.now`, `Date`) with a virtual clock. It also steps CSS animations by hand. `capture.cjs` advances that clock by exactly 1/60 s, moves a drawn cursor, and screenshots each frame. The result is perfectly smooth no matter how fast the machine is.

**How the sound is synced.** The capture logs each event (clicks, doors, view changes, every trade point drawn in the replay) with its exact time. `sound.py` synthesises the effects from scratch: no samples, so no licensing. It places them on those times, adds a faint ambient bed and a light reverb, then masters the mix.

The storyboard (what's clicked, where and when) lives in `capture.cjs`. Edit it to change the cut.

```bash
npm i -D playwright && npx playwright install chromium   # once
pip install numpy                                         # once
tools/promo/render.sh                                     # → lucius-promo-1080p60.mp4 (full cut, with sound)
STORY=trades tools/promo/render.sh                        # → lucius-trades-1080p60.mp4 (short, silent)
```

The short cut's storyboard is in `capture-trades.cjs`. The home screen opens, the cursor hovers over the cards, then it clicks into Trades and holds once the curve finishes drawing.
