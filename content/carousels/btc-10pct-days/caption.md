# Caption: btc-10pct-days

> **Before posting:** if MyForexFunds' relaunch isn't live (with its rules on its own site) on the posting day, delete every line marked ⟨ad⟩ **and** the "Get funded" row on slide 10 (VOICE.md, CTA rules). With the referral in, "#ad" stays as the very first thing in the caption.
>
> The numbers below are typed out, so each one is listed with its findings key at the bottom. Re-check them if the script is rerun.

---

## X: first post (≤ 280 chars, attach slides 1–10)

```
#ad ⟨ad⟩

The crash-day low never held.

I checked every 10% Bitcoin down day since 2014. In 34 of 34 crash episodes, price traded below the crash-day low within 30 days.

Direction after? 18 of 34 higher. A coin flip.

Hit rates, not trading results.
```

## X: reply (links go here, not in the first post)

```
How I use it (external → internal liquidity): {{LINK_EXTERNAL_LIQUIDITY}}

{{MFF_REFERRAL_CTA}} ⟨ad⟩

Education, not financial advice. Leveraged trading carries a high risk of loss.
```

---

## Instagram / LinkedIn

```
#ad: I earn a commission if you sign up through my link (affiliate link). ⟨ad⟩

The crash-day low never held.

Bitcoin just had two 10% down days. So I pulled every 10% down day since 2014: 46 days, 35 episodes, 34 with a full 30 days of data after.

What happened next:
→ Higher 30 days later: 18 of 34. A coin flip.
→ Traded below the crash-day low within 30 days: 34 of 34.
→ Came back to the crash gap's midpoint within 30 days: 22 of 28 (weaker since 2019: 8 of 13).

That low isn't support. It's liquidity. Mark the levels, don't guess the direction. Slide 8 is how I use it.

Save this for the next one.

Learn the model: {{LINK_EXTERNAL_LIQUIDITY}}
{{MFF_REFERRAL_CTA}} ⟨ad⟩

Hit rates, not trading results. BTC-USD daily (UTC), Jan 2015 – 05 Feb 2026, n = 34.
Education, not financial advice. Leveraged trading carries a high risk of loss.

#Bitcoin #ICT #SmartMoneyConcepts
```

---

## Numbers used (findings key → value)

From `content/stats/findings/btc_10pct_days.json`:

| In the caption | Key | Value |
|---|---|---|
| 34 of 34 | `low_taken_of` | 34 of 34 |
| 18 of 34 | `up_30d_of` | 18 of 34 |
| 22 of 28 | `fvg_ce_of` | 22 of 28 |
| 8 of 13 | `since2019_fvg_ce_of` | 8 of 13 |
| 46 days | `n_crash_days` | 46 |
| 35 episodes | `n_episodes` | 35 |
| 34 with 30 days after / n = 34 | `n_complete` | 34 |
| Jan 2015 – 05 Feb 2026 | `first_episode`, `last_complete_episode` | Jan 2015, 05 Feb 2026 |

"Two 10% down days" = 3 Dec (−10.4%) and 4 Dec (−14.0%), `btc_dec3_change` / `btc_dec4_change` in `trend_factcheck_2026_12_06.json`.
