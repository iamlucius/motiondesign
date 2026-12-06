# Findings: what Bitcoin did after a 10% down day (2015–2026)

**Script:** `content/stats/scripts/btc_10pct_days.py` · **Numbers:** `btc_10pct_days.json` (key → display value) · **Charts:** `btc_10pct_days/*.svg`
**Idea:** I-001 · **Label:** *Hit rates, not trading results.*

## Question

When Bitcoin falls 10% or more in a single UTC day, what happens over the next 7 and 30 days? Does the crash day's low hold? Does price come back to the gap the crash left behind (ERL → IRL)?

## Dataset

| | |
|---|---|
| Source | Yahoo Finance `BTC-USD`, daily (UTC days) |
| Range | 17 Sep 2014 – 5 Dec 2026 (4,463 rows, fingerprint `2f9a41e3a638`) |
| Cross-check | Coinbase Exchange `BTC/USD` daily via ccxt: day-0 changes for the last 6 cases match within `coinbase_check_max_diff_pts` = 0.6 percentage points |
| Fingerprints | in the JSON (`datasets`) |

## Definitions

- **Crash day:** close-to-close change ≤ −10% on the UTC daily candle.
- **Episode:** crash days within 7 days of the previous one count as one episode. **Day 0** is its first crash day.
- **Forward window:** the 30 calendar days after day 0, measured from day 0's close.
- **Low taken:** any low in days 1–30 below day 0's low.
- **Gap (FVG):** a bearish daily fair value gap, where the low of the day *before* day 0 is above the high of the day *after*. The **midpoint** is the gap's consequent encroachment (CE).
- **Back to the gap's midpoint:** any high from day 2 to day 30 at or above the midpoint.

## Sample

- 46 crash days → **35 episodes** (first: Jan 2015). **34 are complete** (30 days of data after them). The Dec 2026 episode is reported separately.
- n = 34: above the small-sample line (30), but only just. Quote the "x of n" form, not bare percentages.

## Results

| Finding | Value | JSON key |
|---|---|---|
| Higher 7 days later | 17 of 34 (50%) | `up_7d_of`, `up_7d_pct` |
| Higher 30 days later | 18 of 34 (53%) | `up_30d_of`, `up_30d_pct` |
| Median return, 7 / 30 days | +0.1% / +2.1% | `median_7d`, `median_30d` |
| Best / worst 30 days | +116% / −36% | `best_30d`, `worst_30d` |
| **Crash-day low taken within 30 days** | **34 of 34 (100%)** | `low_taken_of`, `low_taken_pct` |
| … taken the very next day | 25 of 34 | `broke_next_day_of` |
| Median deepest low over 30 days, vs day-0 close | −14% | `median_extra_drop_30d` |
| Episodes that left a daily gap | 28 (median gap 7.3% of price) | `n_fvg`, `fvg_median_size` |
| **Back to the gap's midpoint within 30 days** | **22 of 28 (79%)** | `fvg_ce_of`, `fvg_ce_pct` |
| … gaps ≥ 1% of price only | 19 of 25 | `fvg_1pct_ce_of` |
| Back to the crash candle's midpoint within 30 days | 28 of 34 (82%) | `mid_candle_of` |
| Back to the crash day's open within 30 days | 18 of 34 | `open_30d_of` |

**Robustness (early market vs 2019 onward):**

| | Pre-2019 (n=19) | 2019 on (n=15) |
|---|---|---|
| Low taken within 30d | 19 of 19 | 15 of 15 |
| Higher 30d later | 10 of 19 | 8 of 15 |
| Back to gap midpoint | 14 of 15 | **8 of 13** |

**The current episode (incomplete):** day 0 = 3 Dec 2026 (−10.4%), worst day −14.0% (4 Dec), 2 crash days. The crash-day low was **already taken** (on 4–5 Dec). The gap it left runs from **$53,517 to $58,740** (midpoint $56,128), **not reached yet** after 2 days of data. Keys: `current_*`.

## What it means (plain English)

1. **Direction after a crash is a coin flip.** About half the episodes were higher a month later. "Buy the crash" has no edge here on its own.
2. **The crash-day low is not support. It's liquidity.** In every episode, price traded below it within 30 days, usually the next day. Stops placed just under that low were taken every single time.
3. **The gap usually gets revisited:** 22 of 28, but only 8 of 13 since 2019. It's a draw to watch, not a forecast.

## Caveats

- **Hit rates, not trading results.** No entries, stops, fees or slippage.
- **"Low taken" is partly mechanical.** Crash days close near their lows, so the next day needs only a small dip. The lesson is about stop placement, not that "it always drops more".
- Crash days cluster. Later crash days in the same episode make "low taken" more likely by construction.
- 2014–2018 BTC was a much thinner market. The gap result weakens from 2019 on (8 of 13). Say so whenever you quote 22 of 28.
- These are UTC daily candles. Headlines used other clocks (e.g. "−13.7% on 3 Dec"), so the numbers differ from the news.

## Chart suggestions

1. **Strip:** the 30-day return for each episode, with the median as an accent line (`btc_10pct_days/strip_30d.svg`). It shows the coin flip.
2. **Bars:** the four rates (higher after 7d / 30d, low taken, gap midpoint) (`btc_10pct_days/bars.svg`). Use it as the cheat sheet.
3. **Weekly candles, 2024–2026:** the Aug 2024 low as sell-side liquidity, taken in Dec 2026 (`btc_10pct_days/liquidity_weekly.svg`). Use it on the "liquidity read" slide.

## Numbers allowed in content

Every key in `content/stats/findings/btc_10pct_days.json` → `numbers`. Use them via `{{key}}` in slides. Don't retype them.
