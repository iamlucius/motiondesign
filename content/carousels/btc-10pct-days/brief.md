# Brief: btc-10pct-days (I-001)

- **Idea:** `content/ideas/I-001_btc-10pct-days.md` · **Format:** carousel, 10 slides · **Pillar:** stats + timely
- **Trend:** Bitcoin's quantum-scare crash, 3–5 Dec 2026 (trend report #1)
- **Data:** `content/stats/findings/btc_10pct_days.md` / `.json` (script `content/stats/scripts/btc_10pct_days.py`)
- **Promise:** what actually happens after a 10%+ Bitcoin day, from 12 years of data: direction, the crash-day low and the gap it leaves, plus how the ERL → IRL model frames it.

---

## Concept
*(ict-educator)*

**After a big drop, the obvious low gets run, and then price often comes back to fill the hole it left.** In ICT terms: the crash takes **external range liquidity (ERL)** and leaves **internal range liquidity (IRL)**, a fair value gap, behind. Price often draws from one to the other: **ERL → IRL**.

## Explanation

1. **Liquidity first.** Most traders put their stop just under an obvious low. Those stops cluster, and ICT calls that cluster **sell-side liquidity (SSL)**.
2. **Bitcoin's obvious low was Aug 2024's.** Two years of stops sat under it. The Dec 2026 crash ran through it with **displacement** (big-bodied candles, no pause).
3. **A crash day makes a new obvious low.** That low is fresh SSL, not support. The data says it was taken in every episode since 2015.
4. **Fast moves leave gaps.** A crash usually leaves a **fair value gap (FVG)**, a price range the market skipped. That gap is **internal liquidity**.
5. **Price often comes back for the gap.** In the data, most gaps were revisited at their **midpoint** (ICT: consequent encroachment) within 30 days. Fewer since 2019.
6. **None of that tells you direction.** Higher 30 days later was a coin flip. The model gives you levels to watch, not a call.

## Setup tie-in

His **ERL → IRL liquidity model**: wait for external liquidity to be taken (✓ the crash-day low, ✓ the Aug 2024 low), then for **displacement up + a market structure shift (MSS)** on the 4H. Only then is the gap above (IRL) a valid draw. **Invalidation:** a new low after the MSS. **Risk:** 1% funded, 0.5% in a losing streak. It's a crypto example of the same model he uses on gold.

## Chart example

- `content/stats/findings/btc_10pct_days/liquidity_weekly.svg`: weekly BTC-USD from Jan 2024 to 5 Dec 2026, with the Aug 2024 low ($49,121) marked as SSL and the Dec 2026 low marked as taken. Real data, from the script.
- The **4H MSS** chart for the "my model" slide doesn't exist yet. It's schematic text only; don't draw a fake chart. TODO: if a 4H MSS forms, export it and add it in a follow-up post.

## Common mistake

Putting your stop "safely" just under the crash-day low. That's exactly where the liquidity is.

## Website links

`{{LINK_EXTERNAL_LIQUIDITY}}` (main), `{{LINK_INTERNAL_LIQUIDITY}}`

---

## Hooks (ranked)
*(hook-writer)*

| Rank | Hook | Format | Pays off on | Why it should work |
|---|---|---|---|---|
| 1 | **The crash-day low never held.** / "34 of 34 Bitcoin crashes since 2015 traded below it." | Stat shock | Slide 6 (34 of 34) | Clear, surprising, and the data backs it fully. It reframes "support" as liquidity, which is the brand's whole lens. |
| 2 | Bitcoin just had two 10% days. I checked every one since 2014. | Timely + stat | Slides 4–7 | Rides the week's biggest story. "Every one" signals rigour. |
| 3 | After a 10% Bitcoin day, the direction is a coin flip. The low isn't. | Contrarian | Slides 5–6 | Kills "buy the crash", then gives the real edge (where the stops are). |
| 4 | Don't put your stop under the crash-day low. | Mistake | Slide 6 | Useful, but weaker without the number. |
| 5 | What ICT traders saw in the Bitcoin crash. | Timely | Slides 3, 8 | Proven format, but vague on its own. |
| 6 | Quantum didn't crash Bitcoin. Leverage did. | Contrarian | Slide 2 only | Catchy, but the carousel isn't about quantum. That would be a broken promise. |
| 7 | The Bitcoin crash cheat sheet (save this). | Save-bait | Slide 9 | Good as slide 9's title, too soft for slide 1. |

## Chosen hook

**Slide 1:** "The crash-day low never held." · **Sub-hook:** "34 of 34 Bitcoin crashes since 2015 traded below it within 30 days." (the numbers come from `low_taken_of` and `first_episode`)
