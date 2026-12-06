"""
Shared helpers for every stats script.

Rule: a number may appear in content only if a script in this folder produced it.
Scripts import from here so that sources, caching, time zones and session
definitions are the same everywhere.

    from _data import yahoo, coinbase, user_csv, save_findings, SESSIONS_NY

Sources
  yahoo()     Yahoo Finance through yfinance. Gold = GC=F (front-month COMEX futures,
              NOT spot XAUUSD), FX = EURUSD=X etc. (no real volume), indices = ^NDX, ^GSPC.
              Intraday limits: 1h goes back ~730 days, 5m/15m ~60 days.
  coinbase()  Coinbase Exchange through ccxt (BTC/USD, ETH/USD). Works from US servers.
  user_csv()  CSV exports you drop into content/stats/data/ (e.g. spot XAUUSD from your broker).
              Columns: time,open,high,low,close[,volume]. Say the file's time zone.

Downloads are cached in content/stats/data/cache/ (gitignored). Findings record the
exact date range, row count and a fingerprint so a rerun can be checked.
"""
from __future__ import annotations

import hashlib
import json
import os
import pathlib
import datetime as dt

import pandas as pd

ROOT = pathlib.Path(__file__).resolve().parents[3]
DATA = ROOT / "content" / "stats" / "data"
CACHE = DATA / "cache"
FINDINGS = ROOT / "content" / "stats" / "findings"
NY = "America/New_York"

# ICT killzones in New York local time (DST handled by converting to America/New_York).
# Edit these if your definitions differ; every findings file prints the ones it used.
SESSIONS_NY = {
    "asia": ("20:00", "00:00"),
    "london": ("02:00", "05:00"),
    "ny_am": ("07:00", "10:00"),
    "london_close": ("10:00", "12:00"),
}


def _cache_path(*parts: str) -> pathlib.Path:
    CACHE.mkdir(parents=True, exist_ok=True)
    safe = "_".join(p.replace("/", "-").replace("=", "").replace("^", "") for p in parts)
    return CACHE / f"{safe}.csv"


def _read_cache(p: pathlib.Path) -> pd.DataFrame:
    df = pd.read_csv(p, index_col=0)
    df.index = pd.to_datetime(df.index, utc=True)
    return df


def yahoo(symbol: str, interval: str = "1d", start: str | None = None, end: str | None = None) -> pd.DataFrame:
    """OHLCV from Yahoo Finance, index in UTC. `end` is exclusive. Pin both dates for reproducible results."""
    p = _cache_path("yahoo", symbol, interval, start or "na", end or "na")
    if p.exists():
        return _read_cache(p)
    import yfinance as yf

    df = yf.download(symbol, start=start, end=end, interval=interval, auto_adjust=False, progress=False, threads=False)
    if df.empty:
        raise RuntimeError(f"Yahoo returned no rows for {symbol} {interval} {start}..{end} (blocked host or bad symbol?)")
    if isinstance(df.columns, pd.MultiIndex):
        df.columns = df.columns.get_level_values(0)
    df = df.rename(columns=str.lower)[["open", "high", "low", "close", "volume"]]
    df.index = pd.to_datetime(df.index, utc=True)
    df.to_csv(p)
    return df


def coinbase(symbol: str = "BTC/USD", timeframe: str = "1d", start: str = "2015-07-20", end: str | None = None) -> pd.DataFrame:
    """OHLCV from Coinbase Exchange via ccxt (paged), index in UTC. `end` is exclusive."""
    p = _cache_path("coinbase", symbol, timeframe, start, end or "na")
    if p.exists():
        return _read_cache(p)
    import ccxt

    opts = {"enableRateLimit": True}
    if os.environ.get("HTTPS_PROXY"):  # ccxt ignores the env proxy unless told
        opts["httpsProxy"] = os.environ["HTTPS_PROXY"]
    ex = ccxt.coinbaseexchange(opts)
    since = ex.parse8601(f"{start}T00:00:00Z")
    stop = ex.parse8601(f"{end}T00:00:00Z") if end else ex.milliseconds()
    step = ex.parse_timeframe(timeframe) * 1000
    rows: list[list[float]] = []
    while since < stop:
        batch = ex.fetch_ohlcv(symbol, timeframe, since=since, limit=300)
        if not batch:
            since += step * 300
            continue
        rows += [r for r in batch if r[0] < stop]
        since = batch[-1][0] + step
    df = pd.DataFrame(rows, columns=["t", "open", "high", "low", "close", "volume"]).drop_duplicates("t")
    df.index = pd.to_datetime(df.pop("t"), unit="ms", utc=True)
    df.to_csv(p)
    return df


def user_csv(name: str, tz: str = "UTC") -> pd.DataFrame:
    """A CSV you exported (content/stats/data/<name>.csv). `tz` = the time zone the file's times are in."""
    df = pd.read_csv(DATA / f"{name}.csv")
    df.columns = [c.strip().lower() for c in df.columns]
    t = pd.to_datetime(df.pop("time"))
    t = t.dt.tz_localize(tz) if t.dt.tz is None else t
    df.index = t.dt.tz_convert("UTC")
    return df.sort_index()


def to_ny(df: pd.DataFrame) -> pd.DataFrame:
    out = df.copy()
    out.index = out.index.tz_convert(NY)
    return out


def describe(df: pd.DataFrame, source: str, symbol: str, interval: str) -> dict:
    """Dataset block for a findings file: what, when, how many rows, and a fingerprint of the data."""
    fp = hashlib.sha1(pd.util.hash_pandas_object(df[["open", "high", "low", "close"]].round(6), index=True).values.tobytes()).hexdigest()[:12]
    return {
        "source": source,
        "symbol": symbol,
        "interval": interval,
        "first": str(df.index[0]),
        "last": str(df.index[-1]),
        "rows": int(len(df)),
        "fingerprint": fp,
    }


def save_findings(slug: str, numbers: dict, meta: dict) -> pathlib.Path:
    """Write content/stats/findings/<slug>.json. `numbers` holds every value content may quote
    (already rounded for display, as strings), `meta` holds dataset, definitions and caveats."""
    FINDINGS.mkdir(parents=True, exist_ok=True)
    out = FINDINGS / f"{slug}.json"
    payload = {
        "slug": slug,
        "generated_by": f"content/stats/scripts/{slug}.py",
        "generated_at": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%MZ"),
        "label": "Hit rates, not trading results.",
        **meta,
        "numbers": numbers,
    }
    out.write_text(json.dumps(_clean(payload), indent=2, default=str, allow_nan=False) + "\n")
    return out


def _clean(o):
    """NaN/inf → null so the JSON stays valid (pandas leaves NaN in incomplete rows)."""
    if isinstance(o, dict):
        return {k: _clean(v) for k, v in o.items()}
    if isinstance(o, (list, tuple)):
        return [_clean(v) for v in o]
    if isinstance(o, float) and (o != o or o in (float("inf"), float("-inf"))):
        return None
    if hasattr(o, "item") and not isinstance(o, (str, bytes)):  # numpy scalars
        return _clean(o.item())
    return o


def pct(x: float, digits: int = 0) -> str:
    return f"{x * 100:.{digits}f}%"


def sample_flag(n: int) -> str:
    if n < 10:
        return "anecdotal (n<10): do not headline a percentage, show the cases instead"
    if n < 30:
        return "small sample (n<30): say the n next to every percentage"
    return "ok"
