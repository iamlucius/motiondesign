"""
Question: when Bitcoin fell 10% or more in one UTC day, what happened over the next 7 and 30 days?
Did the crash day's low hold, and did price come back to the gap the crash left behind?

Idea: I-001 (content/ideas/I-001_btc-10pct-days.md)
Run:  python3 content/stats/scripts/btc_10pct_days.py
Out:  content/stats/findings/btc_10pct_days.json (+ .md written by hand from this output)
      content/stats/findings/btc_10pct_days/*.svg
"""
import pandas as pd

from _data import FINDINGS, coinbase, describe, pct, sample_flag, save_findings, yahoo
from lyceum_charts import bars, candles, strip

SLUG = "btc_10pct_days"
START, END = "2014-09-17", "2026-12-06"  # Yahoo BTC-USD history starts 2014-09-17; END exclusive (data through 5 Dec 2026)
THRESH = -0.10   # a "crash day": close-to-close change ≤ −10% on the UTC daily candle
CLUSTER = 7      # crash days within 7 days of the previous one belong to the same episode
FWD = 30         # forward window, in days (BTC trades every day)

df = yahoo("BTC-USD", "1d", START, END)
df["ret"] = df["close"].pct_change()
crash_idx = [i for i in range(1, len(df)) if df["ret"].iloc[i] <= THRESH]

# ── Episodes ──────────────────────────────────────────────────────────────
episodes = []
for i in crash_idx:
    if episodes and i - episodes[-1]["days"][-1] <= CLUSTER:
        episodes[-1]["days"].append(i)
    else:
        episodes.append({"days": [i]})

rows = []
for ep in episodes:
    i = ep["days"][0]  # day 0 = first crash day of the episode
    d0 = df.iloc[i]
    o0, h0, l0, c0 = d0["open"], d0["high"], d0["low"], d0["close"]
    complete = i + FWD < len(df)
    fwd = df.iloc[i + 1 : i + 1 + FWD]
    # Bearish daily FVG around day 0: candle i-1 low above candle i+1 high.
    fvg = None
    if i + 1 < len(df):
        top, bottom = df["low"].iloc[i - 1], df["high"].iloc[i + 1]
        if bottom < top:
            fvg = (bottom, top)
    r = {
        "date": df.index[i].strftime("%Y-%m-%d"),
        "day0_change": d0["ret"],
        "crash_days": len(ep["days"]),
        "worst_day": min(df["ret"].iloc[j] for j in ep["days"]),
        "complete": complete,
    }
    if complete:
        r["ret_7d"] = df["close"].iloc[i + 7] / c0 - 1
        r["ret_30d"] = df["close"].iloc[i + FWD] / c0 - 1
        r["low_taken_30d"] = bool(fwd["low"].min() < l0)
        broke = (fwd["low"] < l0).values
        r["days_to_break"] = int(broke.argmax() + 1) if broke.any() else 0
        r["max_drawdown_30d"] = fwd["low"].min() / c0 - 1
        r["mid_candle_30d"] = bool(fwd["high"].max() >= (h0 + l0) / 2)
        r["open_30d"] = bool(fwd["high"].max() >= o0)
        if fvg:
            ce = (fvg[0] + fvg[1]) / 2
            # price must come back up to the gap's midpoint (CE) after the gap formed (from day i+2)
            r["fvg"] = True
            r["fvg_size_pct"] = (fvg[1] - fvg[0]) / c0
            r["fvg_ce_30d"] = bool(df["high"].iloc[i + 2 : i + 1 + FWD].max() >= ce)
        else:
            r["fvg"] = False
    rows.append(r)

ev = pd.DataFrame(rows)
done = ev[ev["complete"]].copy()
cur = ev[~ev["complete"]]
N = len(done)
n = {}


def share(mask, label_n=N):
    k = int(mask.sum())
    return k, f"{k} of {label_n}", pct(k / label_n) if label_n else "n/a"


n["n_crash_days"] = str(len(crash_idx))
n["n_episodes"] = str(len(ev))
n["n_complete"] = str(N)
n["first_episode"] = pd.Timestamp(ev["date"].iloc[0]).strftime("%b %Y")
n["last_complete_episode"] = pd.Timestamp(done["date"].iloc[-1]).strftime("%d %b %Y")
k, n["up_7d_of"], n["up_7d_pct"] = share(done["ret_7d"] > 0)
k, n["up_30d_of"], n["up_30d_pct"] = share(done["ret_30d"] > 0)
n["median_7d"] = f"{done['ret_7d'].median() * 100:+.1f}%"
n["median_30d"] = f"{done['ret_30d'].median() * 100:+.1f}%"
n["best_30d"] = f"{done['ret_30d'].max() * 100:+.0f}%"
n["worst_30d"] = f"{done['ret_30d'].min() * 100:+.0f}%"
k, n["low_taken_of"], n["low_taken_pct"] = share(done["low_taken_30d"])
n["median_days_to_break"] = f"{done.loc[done['low_taken_30d'], 'days_to_break'].median():g}" if k else "n/a"
n["broke_within_3d_of"] = f"{int((done['days_to_break'].between(1, 3)).sum())} of {N}"
n["broke_next_day_of"] = f"{int((done['days_to_break'] == 1).sum())} of {N}"
# Robustness: the early, thinner market vs 2019 onwards
for tag, part in [("pre2019", done[done["date"] < "2019-01-01"]), ("since2019", done[done["date"] >= "2019-01-01"])]:
    n[f"{tag}_n"] = str(len(part))
    n[f"{tag}_low_taken_of"] = f"{int(part['low_taken_30d'].sum())} of {len(part)}"
    n[f"{tag}_up_30d_of"] = f"{int((part['ret_30d'] > 0).sum())} of {len(part)}"
    pf = part[part["fvg"]]
    n[f"{tag}_fvg_ce_of"] = f"{int(pf['fvg_ce_30d'].sum())} of {len(pf)}"
k, n["mid_candle_of"], n["mid_candle_pct"] = share(done["mid_candle_30d"])
k, n["open_30d_of"], n["open_30d_pct"] = share(done["open_30d"])
fv = done[done["fvg"]]
n["n_fvg"] = str(len(fv))
k, n["fvg_ce_of"], n["fvg_ce_pct"] = share(fv["fvg_ce_30d"], len(fv))
big = fv[fv["fvg_size_pct"] >= 0.01]
n["fvg_median_size"] = f"{fv['fvg_size_pct'].median() * 100:.1f}%"
n["n_fvg_1pct"] = str(len(big))
n["fvg_1pct_ce_of"] = f"{int(big['fvg_ce_30d'].sum())} of {len(big)}"
n["median_extra_drop_30d"] = f"{done['max_drawdown_30d'].median() * 100:.0f}%"
n["sample_flag"] = sample_flag(N)

# Current (incomplete) episode
if len(cur):
    c = cur.iloc[-1]
    n["current_start"] = pd.Timestamp(c["date"]).strftime("%d %b %Y")
    n["current_day0_change"] = f"{c['day0_change'] * 100:.1f}%"
    n["current_crash_days"] = str(c["crash_days"])
    n["current_worst_day"] = f"{c['worst_day'] * 100:.1f}%"
    i0 = df.index.get_loc(pd.Timestamp(c["date"], tz="UTC"))
    after = df.iloc[i0 + 1 :]
    n["current_low_taken"] = "yes" if after["low"].min() < df["low"].iloc[i0] else "not yet"
    n["current_days_observed"] = str(len(after))
    # The gap the current crash left (day before day 0 low vs day after day 0 high), if any
    top, bottom = df["low"].iloc[i0 - 1], df["high"].iloc[i0 + 1]
    if bottom < top:
        n["current_gap_top"] = f"${top:,.0f}"
        n["current_gap_bottom"] = f"${bottom:,.0f}"
        n["current_gap_mid"] = f"${(top + bottom) / 2:,.0f}"
        n["current_gap_mid_reached"] = "yes" if df["high"].iloc[i0 + 2 :].max() >= (top + bottom) / 2 else "not yet"
    else:
        n["current_gap_top"] = "no daily gap"

# The last 6 completed episodes (for a "show the cases" slide)
for j, (_, r) in enumerate(done.tail(6).iloc[::-1].iterrows(), start=1):
    n[f"case{j}_date"] = pd.Timestamp(r["date"]).strftime("%d %b %Y")
    n[f"case{j}_day0"] = f"{r['day0_change'] * 100:.0f}%"
    n[f"case{j}_7d"] = f"{r['ret_7d'] * 100:+.0f}%"
    n[f"case{j}_30d"] = f"{r['ret_30d'] * 100:+.0f}%"
    n[f"case{j}_low"] = "taken" if r["low_taken_30d"] else "held"

# Context levels for the liquidity chart
aug24 = df.loc["2024-08-01":"2024-08-31"]
n["aug2024_low"] = f"${aug24['low'].min():,.0f}"
wk = df.loc["2026-12-01":]
n["dec2026_low"] = f"${wk['low'].min():,.0f}"
n["dec2026_low_date"] = wk["low"].idxmin().strftime("%d %b %Y")
n["ath"] = f"${df['high'].max():,.0f}"
n["ath_date"] = df["high"].idxmax().strftime("%d %b %Y")

# Cross-check day-0 changes on Coinbase (from 2015-07-20) for the last 6 cases
cb = coinbase("BTC/USD", "1d", "2015-07-20", END)
cb["ret"] = cb["close"].pct_change()
diffs = []
for d in done.tail(6)["date"]:
    m = cb.index.strftime("%Y-%m-%d") == d
    if m.any():
        diffs.append(abs(cb.loc[m, "ret"].iloc[0] - ev.loc[ev["date"] == d, "day0_change"].iloc[0]) * 100)
n["coinbase_check_max_diff_pts"] = f"{max(diffs):.1f}" if diffs else "n/a"

# ── Charts ────────────────────────────────────────────────────────────────
out = FINDINGS / SLUG
strip(done["ret_30d"].tolist(), out / "strip_30d.svg", median=done["ret_30d"].median(), median_label="MEDIAN", median_fmt=lambda v: f"{v * 100:+.1f}%", height=600, r=14)
bars(
    [
        ("Higher 7 days later", (done["ret_7d"] > 0).mean(), n["up_7d_pct"], f"{n['up_7d_of']} episodes"),
        ("Higher 30 days later", (done["ret_30d"] > 0).mean(), n["up_30d_pct"], f"{n['up_30d_of']} episodes"),
        ("Crash-day low taken within 30 days", done["low_taken_30d"].mean(), n["low_taken_pct"], f"{n['low_taken_of']} episodes"),
        ("Back to the gap's midpoint within 30 days", fv["fvg_ce_30d"].mean() if len(fv) else 0, n["fvg_ce_pct"], f"{n['fvg_ce_of']} episodes that left a daily gap"),
    ],
    out / "bars.svg",
    highlight=2,
)
wkly = df.loc["2024-01-01":].resample("W-SUN").agg({"open": "first", "high": "max", "low": "min", "close": "last"}).dropna()
candles(
    wkly,
    out / "liquidity_weekly.svg",
    height=820,
    levels=[{"price": aug24["low"].min(), "label": f"SSL · AUG 2024 LOW {n['aug2024_low']}", "x": 560}],
    marks=[
        {"when": df["high"].idxmax(), "price": df["high"].max(), "label": f"ATH {n['ath']}", "anchor": "end", "dy": -22},
        {"when": wk["low"].idxmin(), "price": wk["low"].min(), "label": f"TAKEN · {n['dec2026_low']}", "anchor": "end", "dy": 10},
    ],
    n_dates=4,
)

meta = {
    "question": "When BTC fell ≥10% in one UTC day, what happened over the next 7 and 30 days?",
    "datasets": [describe(df, "Yahoo Finance", "BTC-USD", "1d (UTC days)"), describe(cb, "Coinbase Exchange (ccxt)", "BTC/USD", "1d (UTC days)")],
    "definitions": {
        "crash day": "close-to-close change ≤ −10% on the UTC daily candle",
        "episode": f"crash days within {CLUSTER} days of the previous crash day are one episode; day 0 = its first crash day",
        "forward window": f"{FWD} calendar days after day 0 (measured from day 0's close)",
        "low taken": "any low in days 1–30 below day 0's low",
        "gap (FVG)": "bearish daily fair value gap: low of the day before day 0 is above the high of the day after; midpoint = consequent encroachment",
        "back to gap midpoint": "any high from day 2 to day 30 at or above the gap's midpoint",
        "complete": "episodes with 30 days of data after day 0; the Dec 2026 episode is reported separately",
    },
    "caveats": [
        f"n = {N} episodes: {sample_flag(N)}.",
        "Hit rates, not trading results: no entries, stops, fees or slippage.",
        "UTC daily candles. News quoted other clocks (e.g. −13.7% for 3 Dec), so numbers differ from headlines.",
        "2014–2018 BTC was a much smaller, thinner market; early episodes may not compare well with today.",
        "Episodes overlap with later crash days in the same cluster, which makes 'low taken' more likely by construction.",
    ],
    "episodes": ev.round(4).to_dict(orient="records"),
}
save_findings(SLUG, n, meta)
pd.set_option("display.width", 200)
print(ev.round(3).to_string())
print()
for k_, v_ in n.items():
    print(f"{k_:32s} {v_}")
