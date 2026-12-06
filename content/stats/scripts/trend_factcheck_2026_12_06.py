"""
Fact-check the price moves quoted in content/trends/2026-12-06_trend-report.md.

News sources disagree on exact levels (e.g. BTC's Dec 3 low is reported as $50.9k, $51k
and $52k). This script reads the moves straight from the data so the report and every
post can quote one consistent number, with its source.

Run:  python3 content/stats/scripts/trend_factcheck_2026_12_06.py
Out:  content/stats/findings/trend_factcheck_2026_12_06.json
"""
from _data import coinbase, describe, save_findings, yahoo

SLUG = "trend_factcheck_2026_12_06"
END = "2026-12-06"  # exclusive: data through Fri/Sat 5 Dec 2026 (UTC)

n = {}
datasets = []


def on(obj, day):
    """Row (or value) of a daily series/frame on a calendar date, whatever the index's time of day."""
    return obj[obj.index.strftime("%Y-%m-%d") == day].iloc[0]


def money(x, d=0):
    return f"${x:,.{d}f}"


# ── Bitcoin (Yahoo BTC-USD daily, UTC candles) ─────────────────────────────
btc = yahoo("BTC-USD", "1d", "2014-09-17", END)
datasets.append(describe(btc, "Yahoo Finance", "BTC-USD", "1d (UTC days)"))
ret = btc["close"].pct_change()
n["btc_dec3_change"] = f"{on(ret, '2026-12-03') * 100:.1f}%"
n["btc_dec3_low"] = money(on(btc, '2026-12-03')["low"])
recent = btc.loc["2026-12-01":]
low_i = recent["low"].idxmin()
n["btc_week_low"] = money(recent["low"].min())
n["btc_week_low_date"] = low_i.strftime("%d %b %Y")
n["btc_last_close"] = money(btc["close"].iloc[-1])
n["btc_last_close_date"] = btc.index[-1].strftime("%d %b %Y")
ath_i = btc["high"].idxmax()
n["btc_ath"] = money(btc["high"].max())
n["btc_ath_date"] = ath_i.strftime("%d %b %Y")
n["btc_drawdown_from_ath_to_week_low"] = f"{(recent['low'].min() / btc['high'].max() - 1) * 100:.0f}%"
n["btc_dec4_change"] = f"{on(ret, '2026-12-04') * 100:.1f}%"
n["btc_dec5_change"] = f"{on(ret, '2026-12-05') * 100:.1f}%"
n["btc_3day_change_dec2_close_to_dec5_close"] = f"{(on(btc, '2026-12-05')['close'] / on(btc, '2026-12-02')['close'] - 1) * 100:.1f}%"
# The week's worst UTC day, and the last earlier day that was worse.
wk = ret.loc["2026-12-01":]
worst_day = wk.idxmin()
n["btc_week_worst_day"] = worst_day.strftime("%d %b %Y")
n["btc_week_worst_day_change"] = f"{wk.min() * 100:.1f}%"
earlier = ret.loc[: "2026-11-30"]
worse = earlier[earlier <= wk.min()]
n["btc_week_worst_day_worst_since"] = worse.index[-1].strftime("%d %b %Y") if len(worse) else "start of data"
# Aug 2024 low (the "lowest since Aug 2024" headline) and whether it was taken.
aug24 = btc.loc["2024-08-01":"2024-08-31"]
aug_low_i = aug24["low"].idxmin()
n["btc_aug2024_low"] = money(aug24["low"].min())
n["btc_aug2024_low_date"] = aug_low_i.strftime("%d %b %Y")
n["btc_aug2024_low_taken"] = "yes" if recent["low"].min() < aug24["low"].min() else "no"
# Lowest price since when?
before = btc.loc[: "2026-11-30"]
lower_before = before[before["low"] <= recent["low"].min()]
n["btc_week_low_lowest_since"] = lower_before.index[-1].strftime("%b %Y") if len(lower_before) else "start of data"

# Cross-check on Coinbase (also UTC days).
cb = coinbase("BTC/USD", "1d", "2026-11-01", END)
datasets.append(describe(cb, "Coinbase Exchange (ccxt)", "BTC/USD", "1d (UTC days)"))
cb_ret = cb["close"].pct_change()
n["cb_btc_dec3_change"] = f"{on(cb_ret, '2026-12-03') * 100:.1f}%"
n["cb_btc_week_low"] = money(cb.loc["2026-12-01":]["low"].min())

# ── Gold (Yahoo GC=F = front-month COMEX futures, not spot) ────────────────
gc = yahoo("GC=F", "1d", "2025-01-01", END)
datasets.append(describe(gc, "Yahoo Finance", "GC=F (COMEX gold futures, front month)", "1d"))
g26 = gc.loc["2026-01-01":]
g_ath_i = g26["high"].idxmax()
n["gold_2026_high"] = money(g26["high"].max())
n["gold_2026_high_date"] = g_ath_i.strftime("%d %b %Y")
nov = gc.loc["2026-11-01":"2026-11-30"]
g_low_i = nov["low"].idxmin()
n["gold_nov_low"] = money(nov["low"].min())
n["gold_nov_low_date"] = g_low_i.strftime("%d %b %Y")
n["gold_high_to_nov_low"] = f"{(nov['low'].min() / g26['high'].max() - 1) * 100:.0f}%"
n["gold_last_close"] = money(gc["close"].iloc[-1])
n["gold_last_close_date"] = gc.index[-1].strftime("%d %b %Y")
n["gold_bounce_from_nov_low"] = f"{(gc['close'].iloc[-1] / nov['low'].min() - 1) * 100:.1f}%"

# ── USD/JPY ────────────────────────────────────────────────────────────────
uj = yahoo("JPY=X", "1d", "2026-01-01", END)
datasets.append(describe(uj, "Yahoo Finance", "JPY=X (USD/JPY)", "1d"))
n["usdjpy_last_close"] = f"{uj['close'].iloc[-1]:.2f}"
n["usdjpy_last_close_date"] = uj.index[-1].strftime("%d %b %Y")
n["usdjpy_2026_high"] = f"{uj['high'].max():.2f}"
n["usdjpy_2026_high_date"] = uj["high"].idxmax().strftime("%d %b %Y")

# ── US indices, Friday 4 Dec 2026 ──────────────────────────────────────────
for sym, key in [("^IXIC", "nasdaq_comp"), ("^GSPC", "sp500")]:
    ix = yahoo(sym, "1d", "2026-11-01", END)
    datasets.append(describe(ix, "Yahoo Finance", sym, "1d"))
    r = ix["close"].pct_change()
    n[f"{key}_dec4_change"] = f"{on(r, '2026-12-04') * 100:.1f}%"

save_findings(
    SLUG,
    n,
    {
        "question": "What did the main markets actually do in the week to 5 Dec 2026, per the data?",
        "datasets": datasets,
        "definitions": {
            "daily change": "close-to-close % change of the daily candle (crypto candles are UTC days)",
            "gold": "GC=F front-month COMEX futures; spot XAUUSD differs by the futures basis",
        },
        "caveats": [
            "Yahoo and Coinbase candles differ slightly; quote one source per post and name it.",
            "Gold figures are futures, not spot. Say 'gold futures' or re-run on a spot CSV.",
        ],
    },
)
for k, v in n.items():
    print(f"{k:40s} {v}")
