"""
Procedural sound design for the LUCIUS promo. Everything is synthesised
(no samples), and placed from the frame-exact events logged during capture.
Output: 48 kHz stereo WAV.
"""
import json, sys, wave
import numpy as np

SR = 48000
rng = np.random.default_rng(1564)  # Michelangelo, roughly
ev = json.load(open(sys.argv[1]))
OUT = sys.argv[2]
DUR = ev["frames"] / ev["fps"]
N = int(DUR * SR) + SR

sfx = np.zeros((N, 2))     # goes to the reverb
bed = np.zeros((N, 2))     # dry ambient bed


def t_(d):
    return np.arange(int(d * SR)) / SR


def place(buf, sig, at, gain=1.0):
    if sig.ndim == 1:
        sig = np.stack([sig, sig], 1)
    i = int(at * SR)
    if i >= len(buf):
        return
    j = min(len(buf), i + len(sig))
    buf[i:j] += sig[: j - i] * gain


def pan(mono, p):
    """Equal-power pan, p in [-1, 1] (scalar or array)."""
    a = (np.asarray(p) + 1) * np.pi / 4
    return np.stack([mono * np.cos(a), mono * np.sin(a)], 1)


def fft_filter(x, lo=None, hi=None, order=2):
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    H = np.ones_like(f)
    if hi:
        H /= np.sqrt(1 + (f / hi) ** (2 * order))
    if lo:
        H /= np.sqrt(1 + (lo / np.maximum(f, 1e-3)) ** (2 * order))
    return np.fft.irfft(X * H, len(x))


def sweep_filter(x, fc_start, fc_end, q_oct=1.0):
    """Time-varying band-pass via short-time FFT (centre glides exponentially)."""
    n = 2048
    hop = n // 4
    win = np.hanning(n)
    pad = np.concatenate([np.zeros(n), x, np.zeros(n)])
    out = np.zeros_like(pad)
    norm = np.zeros_like(pad)
    f = np.fft.rfftfreq(n, 1 / SR)
    frames = (len(pad) - n) // hop
    for k in range(frames):
        s = k * hop
        prog = min(1.0, max(0.0, (s - n) / max(1, len(x))))
        fc = fc_start * (fc_end / fc_start) ** prog
        H = np.exp(-0.5 * (np.log2(np.maximum(f, 1) / fc) / (q_oct / 2)) ** 2)
        seg = np.fft.irfft(np.fft.rfft(pad[s : s + n] * win) * H, n)
        out[s : s + n] += seg * win
        norm[s : s + n] += win**2
    return (out / np.maximum(norm, 1e-6))[n : n + len(x)]


def env(n, attack, release, shape="sin"):
    t = np.arange(n) / SR
    d = n / SR
    a = np.clip(t / max(attack, 1e-4), 0, 1)
    r = np.clip((d - t) / max(release, 1e-4), 0, 1)
    if shape == "sin":
        a = np.sin(a * np.pi / 2) ** 2
        r = np.sin(r * np.pi / 2) ** 2
    return a * r


def norm(x, peak=1.0):
    m = np.max(np.abs(x)) or 1
    return x * (peak / m)


# ───────────────────────── voices ─────────────────────────

def bell(f0, d=1.6, partials=((1, 1, 1.2), (2.0, 0.22, 0.5), (2.76, 0.3, 0.42), (5.4, 0.1, 0.2)), attack=0.002):
    t = t_(d)
    x = np.zeros_like(t)
    for ratio, amp, tau in partials:
        ph = rng.uniform(0, 2 * np.pi)
        x += amp * np.sin(2 * np.pi * f0 * ratio * t + ph) * np.exp(-t / tau)
    x *= np.clip(t / attack, 0, 1)
    return norm(x)


def shimmer(d=4.6):
    t = t_(d)
    out = np.zeros((len(t), 2))
    for ch in range(2):
        x = np.zeros_like(t)
        for _ in range(28):
            f = rng.uniform(2200, 7400)
            start = rng.uniform(0, d * 0.6)
            trem = 0.5 + 0.5 * np.sin(2 * np.pi * rng.uniform(2.5, 9) * t + rng.uniform(0, 6))
            e = np.clip((t - start) / 0.25, 0, 1) * np.exp(-np.maximum(t - start, 0) / rng.uniform(0.6, 1.8))
            x += rng.uniform(0.3, 1) * np.sin(2 * np.pi * f * t) * trem * e
        air = fft_filter(rng.standard_normal(len(t)), 3500, 11000) * 0.6
        x = norm(x) + norm(air) * 0.35
        out[:, ch] = x * env(len(t), 1.6, 2.2)
    return norm(out)


def whoosh(d, f0, f1, spread=None, q=1.1, attack_frac=0.45):
    n = int(d * SR)
    e = env(n, d * attack_frac, d * (1 - attack_frac))
    if spread is None:
        x = sweep_filter(rng.standard_normal(n), f0, f1, q) * e
        return norm(np.stack([x, x * 0.98], 1))
    # two decorrelated layers panned outward (doors) or inward
    a, b = spread
    p = np.linspace(a, b, n)
    l = sweep_filter(rng.standard_normal(n), f0, f1, q) * e
    r = sweep_filter(rng.standard_normal(n), f0 * 1.03, f1 * 0.97, q) * e
    return norm(pan(l, -p) + pan(r, p))


def thrum(d=2.2, f_start=58, f_end=46):
    t = t_(d)
    f = f_start * (f_end / f_start) ** (t / d)
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sin(ph) + 0.28 * np.sin(2 * ph) + 0.08 * np.sin(3 * ph)
    rumble = fft_filter(rng.standard_normal(len(t)), 25, 140) * 0.5
    x = (x + norm(rumble) * 0.3) * np.clip(t / 0.09, 0, 1) * np.exp(-t / 0.85)
    return norm(x)


def tick(f=2600, d=0.06, level=1.0):
    t = t_(d)
    x = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.007)
    x += fft_filter(rng.standard_normal(len(t)), 2500, 9000) * np.exp(-t / 0.003) * 0.4
    return norm(x) * level


def tock():
    t = t_(0.12)
    x = 0.8 * np.sin(2 * np.pi * 920 * t) * np.exp(-t / 0.018) + 0.6 * np.sin(2 * np.pi * 190 * t) * np.exp(-t / 0.03)
    x += fft_filter(rng.standard_normal(len(t)), 1500, 7000) * np.exp(-t / 0.004) * 0.3
    return norm(x)


PENTA = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98, 1760.0, 2093.0]


def pluck(f, win=True):
    d = 0.9 if win else 0.35
    t = t_(d)
    if win:
        x = np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t / 0.15) + 0.12 * np.sin(2 * np.pi * 3 * f * t) * np.exp(-t / 0.08)
        x += 0.4 * np.sin(2 * np.pi * f * 1.003 * t)  # gentle chorus
        x *= np.exp(-t / 0.42)
    else:
        x = np.sin(2 * np.pi * f * t) + 0.08 * np.sin(2 * np.pi * 2 * f * t)
        x = fft_filter(x * np.exp(-t / 0.14), None, 1800)
    x *= np.clip(t / 0.003, 0, 1)
    return norm(x)


def glide(f0, f1, d):
    t = t_(d)
    f = f0 * (f1 / f0) ** (t / d)
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sin(ph) + 0.25 * np.sin(2 * ph)
    return norm(x * env(len(t), d * 0.5, d * 0.5))


def thud():
    t = t_(0.5)
    f = 78 * (52 / 78) ** (t / 0.5)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.16) * np.clip(t / 0.004, 0, 1)
    x += fft_filter(rng.standard_normal(len(t)), 200, 2000) * np.exp(-t / 0.01) * 0.25
    return norm(x)


# ───────────────────────── ambient bed ─────────────────────────
t = np.arange(N) / SR
pad = np.zeros(N)
for f, a in ((110.0, 1.0), (164.81, 0.7), (220.0, 0.55), (329.63, 0.25), (440.0, 0.12)):
    lfo = 0.6 + 0.4 * np.sin(2 * np.pi * rng.uniform(0.04, 0.11) * t + rng.uniform(0, 6))
    pad += a * np.sin(2 * np.pi * f * t + rng.uniform(0, 6)) * lfo
pad = norm(pad)
air = norm(fft_filter(rng.standard_normal(N), 300, 2500))
bedmono = pad * 0.8 + air * 0.25
fade = np.clip(t / 3.0, 0, 1) * np.clip((DUR - t) / 2.5, 0, 1)
bed[:, 0] = bedmono * fade
bed[:, 1] = np.roll(bedmono, 900) * fade

# ───────────────────────── place events ─────────────────────────
trades = [e for e in ev["events"] if e["type"] == "trade"]
levels = [e["level"] for e in trades if e.get("level") is not None]
lo, hi = (min(levels), max(levels)) if levels else (0, 1)
last_trade_i = max((e["i"] for e in trades), default=-1)

for e in ev["events"]:
    T, k = e["t"], e["type"]
    if k == "home-assemble":
        place(sfx, shimmer(4.8), T, 0.20)
    elif k == "click":
        w = e.get("what")
        if w == "home":
            place(sfx, bell(1318.51, 2.4), T + 0.01, 0.30)
            place(sfx, bell(1975.53, 1.8), T + 0.03, 0.12)
            place(sfx, fft_filter(rng.standard_normal(int(0.08 * SR)), 6000, 14000) * np.exp(-t_(0.08) / 0.02), T, 0.10)
        elif w in ("card", "tab", "nav", "back", "home-back"):
            place(sfx, tock(), T + 0.005, 0.16)
    elif k == "doors-open":
        place(sfx, whoosh(2.1, 180, 1600, spread=(0.05, 0.95)), T + 0.3, 0.22)
        place(sfx, thrum(2.6), T + 0.34, 0.28)
        for i in range(3):
            place(sfx, tick(3100, level=1.0), T + 0.95 + i * 0.1 + 0.15, 0.07)
    elif k == "hover":
        place(sfx, tick(2900), T, 0.06)
    elif k == "expand":
        place(sfx, whoosh(0.75, 260, 1500, q=1.3, attack_frac=0.35), T, 0.16)
    elif k == "collapse":
        place(sfx, whoosh(0.7, 1400, 260, q=1.3, attack_frac=0.3), T, 0.14)
    elif k == "trade":
        lvl = (e["level"] - lo) / max(1e-6, hi - lo) if e.get("level") is not None else 0.5
        idx = int(round(lvl * (len(PENTA) - 2)))
        f = PENTA[idx]
        if e["pos"]:
            place(sfx, pluck(f, True), T, 0.13)
            if e["i"] == last_trade_i:  # the latest trade rings out with a fifth
                place(sfx, pluck(f * 1.5, True), T + 0.06, 0.08)
                place(sfx, bell(f / 2, 2.6), T + 0.02, 0.07)
        else:
            place(sfx, pluck(f / 2, False), T, 0.11)
    elif k == "to-calendar":
        place(sfx, whoosh(0.45, 2400, 900, q=1.6, attack_frac=0.25), T + 0.02, 0.12)
        place(sfx, whoosh(0.5, 700, 2600, q=1.6, attack_frac=0.3), T + 0.42, 0.10)
    elif k == "month":
        d = e.get("dir", 1)
        n = int(0.42 * SR)
        x = sweep_filter(rng.standard_normal(n), 1200, 4200, 1.4) * env(n, 0.08, 0.3)
        place(sfx, pan(norm(x), np.linspace(-0.6 * d, 0.6 * d, n)), T + 0.01, 0.11)
    elif k == "day":
        place(sfx, tick(2400), T, 0.10)
        place(sfx, tick(3200), T + 0.055, 0.08)
        place(sfx, bell(1567.98, 0.9, partials=((1, 1, 0.5), (2.0, 0.2, 0.2))), T + 0.12, 0.05)
    elif k == "tick":
        place(sfx, tick(2200), T, 0.10)
        place(sfx, glide(1800, 2500, 0.07), T + 0.01, 0.05)
    elif k == "schematic":
        place(sfx, glide(330, 660, 1.5), T + e["delay"], 0.05)
        place(sfx, shimmer(1.8), T + e["delay"] + 0.6, 0.05)
    elif k == "treasury":
        for j, f in enumerate((2637.0, 3135.96, 3951.07, 3520.0)):
            place(sfx, bell(f, 1.1, partials=((1, 1, 0.45), (2.76, 0.2, 0.15))), T + e["delay"] + j * 0.09, 0.045)
    elif k == "doors-close":
        place(sfx, whoosh(1.45, 1500, 220, spread=(0.95, 0.05), attack_frac=0.6), T, 0.26)
        place(sfx, thud(), T + 1.4, 0.38)
        place(sfx, bell(659.25, 3.6, partials=((1, 1, 2.2), (2.0, 0.18, 0.9), (2.76, 0.22, 0.7), (5.4, 0.06, 0.3))), T + 1.55, 0.16)
        place(sfx, bell(987.77, 3.0), T + 1.6, 0.07)
        place(sfx, shimmer(3.2), T + 1.5, 0.06)

# ───────────────────────── reverb + master ─────────────────────────
ir_len = int(2.4 * SR)
ti = np.arange(ir_len) / SR
ir = np.zeros((ir_len, 2))
for ch in range(2):
    nz = rng.standard_normal(ir_len) * np.exp(-ti / 0.42)
    ir[:, ch] = fft_filter(nz, 150, 6500)
ir[: int(0.012 * SR)] = 0  # pre-delay
ir /= np.sqrt(np.sum(ir**2, 0, keepdims=True))

L = 1 << int(np.ceil(np.log2(N + ir_len)))
wet = np.zeros_like(sfx)
for ch in range(2):
    wet[:, ch] = np.fft.irfft(np.fft.rfft(sfx[:, ch], L) * np.fft.rfft(ir[:, ch], L), L)[:N]

mix = sfx * 0.85 + wet * 0.28 + bed * 0.05
end_fade = np.clip((DUR - t) / 1.4, 0, 1)[:, None]
mix *= end_fade
mix = np.tanh(mix * 1.6) / np.tanh(1.6)  # gentle saturation / limiting
mix = norm(mix, 0.89)[: int(DUR * SR)]

with wave.open(OUT, "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((mix * 32767).astype("<i2").tobytes())
print(f"wrote {OUT}: {DUR:.2f}s, {len(trades)} trade notes, {len(ev['events'])} events")
