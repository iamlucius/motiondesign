# Compliance check: btc-10pct-days (carousel + caption)
Checked: 2026-12-06 · Verdict: **Clear with fixes** (4 fixed in this pass; 2 decisions for you before posting)
(Not legal advice. Borderline items: ask a UK financial-promotions adviser.)

| # | Where | Issue | Why (rule) | Suggested wording | Severity | Status |
|---|---|---|---|---|---|---|
| 1 | Slide 10 "Get funded" row; caption ⟨ad⟩ lines | Referral CTA for MyForexFunds, but the relaunch isn't live (site checked 6 Dec 2026, see the trend report), and this is a crash post. | VOICE.md CTA rules (no referral before the relaunch is live; crash posts low-key). Rule 9: firm's rules must be checked on its own site on the posting date. | Until MFF is live: delete the row, or swap it for `{{LINK_GETTING_FUNDED}}` with the label "Learn the model". Once live: keep it as is (last slide only, no urgency) with "#ad" first in the caption. | **High** | **Decision for you** |
| 2 | Whole post | Crypto content + a referral link in the same post. MFF is an FX/CFD prop firm (simulated evaluations), not a crypto product, and nothing here invites anyone to buy Bitcoin. Still, the combination could be read as linking market content to a paid product. | Rule 8: FSMA s21, FCA FG24/1, crypto promotions regime. | Keep the referral off the stats slides and out of the first X post (it's already in the reply only). If in doubt, run crypto posts without the referral and use `{{LINK_EXTERNAL_LIQUIDITY}}` as the only CTA. Check with a professional before making referrals standard on crypto posts. | Med | **Decision for you** |
| 3 | Slide 2 body | "Officials saw no immediate threat" was looser than the source. The wording comes from the joint NSA/CISA/ONCD statement ("do not present an immediate and widespread threat"), not the advisory itself. | Rule 4: facts match sources. | "US officials said there was no immediate, widespread threat." Fine print now names the advisory and the statement, dated 2 Dec 2026. | Med | Fixed |
| 4 | Slide 8, step III | "Then the gap is the draw", next to a price range for the live market, could read as a price target. | Rule 7: no targets presented as calls. | "Then the gap is the level I watch." The fine print keeps "My process, not a signal or a forecast… Education only." | Med | Fixed |
| 5 | Slides 6 and 7, fine print | The backtest numbers (34 of 34, 22 of 28) had their n but no date range or hit-rate label. | Rule 2. | Added "Jan 2015 – 05 Feb 2026. Hit rates, not trading results." to both. The "Gaps ≥ 1% only" result moved up into the table on slide 7. | Low | Fixed |
| 6 | Caption (IG/LinkedIn) | The hit-rate stats and the referral line are in the same caption. | VOICE.md: never pair a referral with a performance claim on the same slide. Stats are hit rates, not results, but keep them apart. | Referral sits after the website link, away from the stats block; the hit-rate label and n are in the caption. Keep it that way. | Low | OK as written |
| 7 | Slide 1 hook | "The crash-day low never held" is absolute. The data says 34 of 34 *within 30 days, since 2015*, and it's partly mechanical (crash days close near their lows). | Rule 10: hook vs delivery. | The sub-line on slide 1 carries "34 of 34 … within 30 days", and slide 6's fine print states the caveat. OK. | Low | OK |
| 8 | Slide 3 headline | "Two years of stops sat under $49,121" is an ICT reading, not something the data shows. | Rule 4 (claims vs evidence). | Optional: "The obvious stops sat under $49,121." | Low | Optional |
| 9 | Slide 8, step IV | "Risk 1%, or 0.5% in a losing streak" | Rule 7. | It's framed as the creator's own process ("How I use it"), not advice to the reader. OK. | Low | OK |
| 10 | Slide 10 + caption | Risk line present ("Education, not financial advice. Leveraged trading carries a high risk of loss."). "#ad" is first in the caption and "(affiliate link)" is next to the link. | Rules 5, 6. | — | — | OK |

No profit promises, income claims, "guaranteed"/"risk-free" wording, broker links or buy/sell calls found (rule 1, rule 8).

## Sources checked
- NSA advisory of 2 Dec 2026 and the joint NSA/CISA/ONCD statement: **matches the fixed slide 2 wording**, confirmed through search results ([Gizmodo](https://gizmodo.com/nsa-urges-immediate-encryption-upgrades-following-discoveries-by-ai-companies-2000848325), [KuCoin](https://www.kucoin.com/blog/nsa-urges-immediate-shift-to-post-quantum-cryptography-after-ai-discoveries), [BeInCrypto](https://beincrypto.com/nsa-quantum-proof-encryption-bitcoin-exposed/)). The advisory covers national security systems and does not say Bitcoin's cryptography is broken.
- [Fox Business](https://www.foxbusiness.com/markets/bitcoin-falls-below-50000-nsa-quantum-computing-warning-rattles-crypto-markets) and [Al Jazeera](https://www.aljazeera.com/economy/2026/12/3/bitcoin-plunges-on-encryption-warnings) (3 Dec 2026): **could not be opened from this environment** (hosts not reachable). They were read through search during the trend scan. Open them yourself before posting, or allow the hosts.
- Press reports disagree on BTC price levels during the sell-off. The slides only use prices from the scripts (Yahoo BTC-USD, cross-checked against Coinbase).
- "Leverage did the rest" is opinion. The ~$2bn liquidation figure is *reported* (CryptoSlate) and is not quoted on the slides.

## Numbers spot-checked
- `low_taken_of`: 34 of 34 (slides 1, 6, caption) = 34 of 34 ✓
- `up_30d_of`: 18 of 34 (slide 5, caption) = 18 of 34 ✓
- `fvg_ce_of`: 22 of 28 (slide 7, caption) = 22 of 28 ✓
- `since2019_fvg_ce_of`: 8 of 13 = 8 of 13 ✓
- `median_30d`: +2.1% = +2.1% ✓
- `current_gap_bottom` / `current_gap_top`: $53,517 – $58,740 = $53,517 / $58,740 ✓
- `btc_3day_change_dec2_close_to_dec5_close`: −26.9% = -26.9% ✓
- `n_crash_days` / `n_episodes`: 46 / 35 (caption) = 46 / 35 ✓

The slides themselves can't drift: every number on them is filled from the JSON at render time, and the render fails on unknown keys.
