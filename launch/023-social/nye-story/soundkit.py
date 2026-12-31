"""Synthesised sound kit for a playful New Year's Eve golf putting ad.

48 kHz, stereo float64 arrays shaped (n, 2). Everything is generated here from
sines and seeded noise: no samples. numpy plus the ffmpeg binary (metering only).
See README.md for the signatures.
"""
import json
import re
import subprocess
import wave
from functools import lru_cache

import numpy as np

SR = 48000
PEAK_DB = -3.0
FIREWORK_BURST = 0.55  # seconds from the start of firework() to its thump
SWING = 0.57           # position of the off 16th inside its 8th (0.5 = straight)

# ---------------------------------------------------------------- basics


def db(x):
    return 10.0 ** (x / 20.0)


def _t(dur):
    return np.arange(int(round(dur * SR))) / SR


def _rng(*seed):
    return np.random.default_rng([2027, *seed])


def _biquad(w, kind, f, q=0.707, gain=0.0):
    """Complex response of an RBJ biquad on the unit circle at angles w."""
    w0 = 2 * np.pi * min(f, SR * 0.49) / SR
    c, al = np.cos(w0), np.sin(w0) / (2 * q)
    a0, a1, a2 = 1 + al, -2 * c, 1 - al
    if kind == "lp":
        b0, b1, b2 = (1 - c) / 2, 1 - c, (1 - c) / 2
    elif kind == "hp":
        b0, b1, b2 = (1 + c) / 2, -(1 + c), (1 + c) / 2
    elif kind == "bp":
        b0, b1, b2 = al, 0.0, -al
    else:
        A = 10 ** (gain / 40)
        if kind == "peak":
            b0, b1, b2 = 1 + al * A, -2 * c, 1 - al * A
            a0, a2 = 1 + al / A, 1 - al / A
        else:
            s = 2 * np.sqrt(A) * al
            k = 1 if kind == "ls" else -1  # "ls" low shelf, "hs" high shelf
            b0 = A * ((A + 1) - k * (A - 1) * c + s)
            b1 = k * 2 * A * ((A - 1) - k * (A + 1) * c)
            b2 = A * ((A + 1) - k * (A - 1) * c - s)
            a0 = (A + 1) + k * (A - 1) * c + s
            a1 = -k * 2 * ((A - 1) + k * (A + 1) * c)
            a2 = (A + 1) + k * (A - 1) * c - s
    z = np.exp(-1j * w)
    return (b0 + b1 * z + b2 * z * z) / (a0 + a1 * z + a2 * z * z)


def eq(x, *stages, pad=0.25):
    """Causal IIR filtering done in the FFT domain. stage = (kind, f[, q[, gain]])."""
    n = len(x)
    m = int(2 ** np.ceil(np.log2(n + pad * SR)))
    w = 2 * np.pi * np.arange(m // 2 + 1) / m
    H = np.ones(len(w), complex)
    for s in stages:
        H = H * _biquad(w, *s)
    if x.ndim == 2:
        H = H[:, None]
    return np.fft.irfft(np.fft.rfft(x, m, axis=0) * H, m, axis=0)[:n]


def _conv(x, h):
    n = len(x) + len(h) - 1
    m = int(2 ** np.ceil(np.log2(n)))
    return np.fft.irfft(np.fft.rfft(x, m, axis=0) * np.fft.rfft(h, m, axis=0), m, axis=0)[:n]


def _tvfilt(x, gainfn, size=2048):
    """Time-varying magnitude filter. gainfn(t[frames,1], f[1,bins]) -> gain."""
    if x.ndim == 2:
        return np.stack([_tvfilt(x[:, c], gainfn, size) for c in range(x.shape[1])], 1)
    hop = size // 4
    p = np.concatenate([np.zeros(size), x, np.zeros(2 * size)])
    k = (len(p) - size) // hop
    idx = np.arange(size)[None] + hop * np.arange(k)[:, None]
    win = np.hanning(size + 1)[:-1]
    S = np.fft.rfft(p[idx] * win, axis=1)
    t = ((np.arange(k) * hop + size / 2 - size) / SR)[:, None]
    f = (np.fft.rfftfreq(size) * SR)[None]
    y = np.fft.irfft(S * gainfn(t, f), size, axis=1) * win
    out = np.zeros(len(p))
    np.add.at(out, idx, y)
    return out[size:size + len(x)] / 1.5


def _st(x, pan=0.0):
    """Mono to stereo at constant power (unity in the centre), or balance a stereo array."""
    a = (pan + 1) * np.pi / 4
    g = np.array([np.cos(a), np.sin(a)]) * np.sqrt(2)
    return (x[:, None] if x.ndim == 1 else x) * g


def _add(buf, t, x, gain=1.0, pan=0.0):
    i = int(round(t * SR))
    s = _st(x, pan) * gain
    if i < 0:
        s, i = s[-i:], 0
    e = min(len(buf), i + len(s))
    if e > i:
        buf[i:e] += s[:e - i]


def _fade(x, fin=0.0004, fout=0.012):
    x = x.copy()
    a, b = max(2, int(fin * SR)), max(2, int(fout * SR))
    ra = 0.5 - 0.5 * np.cos(np.pi * np.arange(a) / a)
    rb = 0.5 + 0.5 * np.cos(np.pi * np.arange(1, b + 1) / b)
    if x.ndim == 2:
        ra, rb = ra[:, None], rb[:, None]
    x[:a] *= ra
    x[-b:] *= rb
    return x


def _finish(x, fin=0.0004, fout=0.012, hp=28.0):
    """DC removal, clean fades, stereo, peak at PEAK_DB."""
    if x.ndim == 1:
        x = _st(x)
    x = _fade(eq(x, ("hp", hp)), fin, fout)
    return x * db(PEAK_DB) / np.max(np.abs(x))


@lru_cache(None)
def _ir(t60=0.45, bright=5200, pre=0.008, seed=1):
    """Small synthesised room: early taps, then a noise tail whose highs die first."""
    r = _rng(90, seed)
    t = _t(t60 * 1.3)
    tail = np.zeros((len(t), 2))
    for lo, hi, k in [(180, 700, 1.0), (700, 2400, 0.85), (2400, bright * 1.6, 0.5)]:
        n = eq(r.standard_normal((len(t), 2)), ("hp", lo), ("lp", hi))
        tail += n * np.exp(-6.91 * t / (t60 * k))[:, None]
    tail *= (1 - np.exp(-t / 0.006))[:, None]
    tail /= np.sqrt(np.sum(tail ** 2) / 2)
    out = np.zeros((len(t) + int(pre * SR) + 1, 2))
    out[-len(t):] += tail * 0.8
    for _ in range(7):
        i = int(r.uniform(0.004, 0.032) * SR)
        out[i] += r.uniform(-1, 1, 2) * 0.28
    return eq(out, ("lp", bright))


def reverb(x, wet=0.2, t60=0.45, bright=5200, tail=True):
    """Return x plus its room, longer than x by the reverb tail."""
    if x.ndim == 1:
        x = _st(x)
    w = _conv(x, _ir(t60, bright)) * wet
    w[:len(x)] += x
    return w if tail else w[:len(x)]


def _modes(dur, modes, attack=0.0):
    """Struck body: modes = [(hz, amp, decay_seconds)]."""
    t = _t(dur)
    y = sum(a * np.exp(-t / d) * np.sin(2 * np.pi * f * t) for f, a, d in modes)
    m = len(t) // 5
    y[-m:] *= 0.5 + 0.5 * np.cos(np.pi * np.arange(1, m + 1) / m)  # no step where the ring is cut
    return y * (1 - np.exp(-t / attack)) if attack else y


def _burst(dur, decay, lo, hi, *seed):
    t = _t(dur)
    n = eq(_rng(*seed).standard_normal(len(t)), ("hp", lo), ("lp", hi))
    return n * np.exp(-t / decay)


def _phase(f):
    return 2 * np.pi * np.cumsum(f) / SR


def _smooth_noise(n, rate, *seed):
    """Slow random curve, roughly unit range."""
    k = int(n / SR * rate) + 4
    pts = _rng(*seed).uniform(-1, 1, k)
    return np.interp(np.arange(n) / SR * rate, np.arange(k), pts)


def note(name):
    """'F#4' -> Hz."""
    m = re.fullmatch(r"([A-G])([#b]?)(-?\d)", name)
    s = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}[m[1]]
    s += {"": 0, "#": 1, "b": -1}[m[2]]
    return 440.0 * 2 ** ((s + 12 * (int(m[3]) + 1) - 69) / 12)


# ---------------------------------------------------------------- one-shots


def chat_ping():
    """Generic soft work-chat notification: one rounded, slightly strummed fourth."""
    y = np.zeros((int(0.75 * SR), 2))
    for at, f, g, pan in [(0.0, note("A5"), 0.8, -0.15), (0.055, note("D6"), 1.0, 0.15)]:
        m = _modes(0.6, [(f, 1, 0.13), (2 * f, 0.22, 0.07), (3.01 * f, 0.07, 0.03),
                         (f / 2, 0.25, 0.06)], attack=0.0025)
        _add(y, at, m, g, pan)
    return _finish(reverb(y, 0.16, 0.35), fout=0.08)


def keyclick():
    """Laptop key: down click, softer release click."""
    y = np.zeros(int(0.14 * SR))
    for at, g, s in [(0.0, 1.0, 0), (0.062, 0.4, 1)]:
        b = _burst(0.05, 0.0035, 900, 6500, 2, s) * 0.5
        b += _modes(0.05, [(310, 0.8, 0.009), (1180, 0.5, 0.005), (2650, 0.3, 0.003)])
        i = int(at * SR)
        y[i:i + len(b)] += b * g
    return _finish(reverb(y, 0.05, 0.2), fout=0.03)


def pop():
    """UI tile pop: rising bubble with a soft click."""
    t = _t(0.16)
    f = 360 + 620 * (1 - np.exp(-t / 0.018))
    p = _phase(f)
    y = (np.sin(p) + 0.25 * np.sin(2 * p)) * np.exp(-t / 0.032) * (1 - np.exp(-t / 0.0012))
    y += 0.25 * _burst(0.16, 0.002, 1500, 7000, 3)
    return _finish(reverb(y, 0.08, 0.25), fout=0.04)


def whoosh(dur=0.5, up=True):
    """Air sweep. Loudest near the end when up, near the start when not."""
    n = int(dur * SR)
    x = _rng(4).standard_normal((n, 2)) * 0.6 + _rng(5).standard_normal((n, 1)) * 0.8

    def g(t, f):
        u = np.clip(t / dur, 0, 1)
        u = u if up else 1 - u
        fc = 260 * (3400 / 260) ** (u ** 1.3)
        o = np.log2(np.maximum(f, 20) / fc)
        return np.exp(-(o / 0.75) ** 2) + 0.18 * np.exp(-((o - 1.3) / 0.8) ** 2)

    y = _tvfilt(x, g)
    u = np.arange(n) / n
    u = u if up else 1 - u
    env = np.sin(np.pi * u ** 2.2) ** 1.4 + 0.02
    return _finish(y * env[:, None], fin=0.01, fout=0.02)


def rubber_stretch(dur=1.0):
    """Slingshot pull: elastic tone gliding up with stick-slip creaks. Cuts at full tension."""
    n = int(dur * SR)
    u = np.arange(n) / n
    r = _rng(6)
    pull = u ** 0.8
    f = 105 * 2 ** (1.55 * pull) * (1 + 0.012 * _smooth_noise(n, 14, 6, 1))
    p = _phase(f)
    tone = sum(np.sin(k * p + k) / k ** (1.5 - 0.6 * pull) for k in range(1, 9))
    tone *= 0.55 + 0.3 * _smooth_noise(n, 22, 6, 2)
    creak = np.zeros(n)
    at = 0.02
    while at < dur - 0.03:
        q = at / dur
        b = _modes(0.03, [(430 + 560 * q, 1, 0.006), (1040 + 900 * q, 0.6, 0.004),
                          (1900 + 900 * q, 0.25, 0.003)])
        i = int(at * SR)
        m = min(len(b), n - i)
        creak[i:i + m] += b[:m] * r.uniform(0.4, 1.0)
        at += r.uniform(0.7, 1.3) / (16 + 46 * q)
    y = eq(tone, ("peak", 700, 1.0, 5), ("lp", 3000)) * 0.32 + creak * 0.7
    y *= 0.25 + 0.75 * u ** 0.9
    return _finish(reverb(y, 0.06, 0.2, tail=False), fin=0.02, fout=0.012, hp=70)


def putt_tap():
    """Putter on ball: contact click, urethane 'tock', short metallic ring."""
    y = _modes(0.22, [(1240, 1.0, 0.010), (2310, 0.55, 0.008), (3720, 0.25, 0.012),
                      (5350, 0.09, 0.014), (520, 0.75, 0.016), (235, 0.5, 0.020)], attack=0.0002)
    y += 0.5 * _burst(0.22, 0.0012, 1200, 9000, 7)
    return _finish(reverb(y, 0.10, 0.25), fin=0.0002, fout=0.05)


def ball_roll(dur=2.0):
    """Ball on short grass: brushed grain, a faint body tone, brighter and tighter to the end."""
    n = int(dur * SR)
    u = np.arange(n) / n
    r = _rng(8)
    grain = np.zeros((n, 2))
    k = int(420 * dur)
    pos = np.sort(r.integers(0, n, k))
    grain[pos] += r.normal(0, 1, (k, 2)) * r.uniform(0.3, 1, (k, 1)) * 9
    hiss = r.standard_normal((n, 2)) * 0.5
    x = eq(grain + hiss, ("hp", 180), ("lp", 5200))

    def g(t, f):
        fc = 520 * 3.0 ** np.clip(t / dur, 0, 1)
        o = np.log2(np.maximum(f, 20) / fc)
        return np.exp(-(o / 0.95) ** 2)

    y = _tvfilt(x, g)
    y *= (0.8 + 0.2 * np.sin(_phase(7 + 6 * u)))[:, None]
    hum = np.sin(_phase(150 * 2 ** (0.9 * u))) * u ** 1.5
    y = y / np.std(y) + (hum * 0.35)[:, None]
    y *= (0.35 + 0.65 * u ** 1.2)[:, None]
    return _finish(y, fin=0.05, fout=0.03, hp=90)


_TICKS = {5: "C5", 4: "D5", 3: "F5", 2: "G5", 1: "C6"}


def tick(n=5):
    """Countdown tick, n = 5..1. Wood block plus marimba on C5 D5 F5 G5 C6."""
    n = int(np.clip(n, 1, 5))
    f = note(_TICKS[n])
    y = _marimba(f, 0.5, 1.0)
    y = y + _pad(_modes(0.06, [(f * 2, 0.7, 0.012), (f * 3.1, 0.3, 0.007)], 0.0002), len(y))
    y += _pad(0.3 * _burst(0.02, 0.0015, 1500, 8000, 9), len(y))
    if n == 1:
        y += 0.35 * _bell(note("C7"), 0.5)
    return _finish(reverb(y, 0.14, 0.35), fout=0.08)


def cup_drop():
    """The money sound. First hit at t = 0, then four quickening bounces and a settle."""
    y = np.zeros((int(0.75 * SR), 2))
    r = _rng(10)
    #        time   level  pan   brightness
    hits = [(0.000, 1.00, 0.00, 1.0), (0.104, 0.86, -0.22, 0.9), (0.182, 0.70, 0.20, 1.0),
            (0.239, 0.54, -0.12, 0.85), (0.279, 0.38, 0.10, 0.95), (0.306, 0.24, 0.0, 0.85)]
    for i, (at, lev, pan, br) in enumerate(hits):
        j = r.uniform(0.975, 1.025, 7)
        air = 698.5 * (1.0 + 0.022 * (i % 2))          # cup cavity, tuned to F5
        h = _modes(0.30, [(air, 1.0, 0.034), (air * 0.5, 0.55 * lev, 0.030),
                          (1175 * j[0], 0.50, 0.020), (1790 * j[1], 0.42 * br, 0.014),
                          (2640 * j[2], 0.30 * br, 0.010), (3900 * j[3], 0.13 * br, 0.007),
                          (air * 3.02, 0.22, 0.018)], attack=0.0002)
        h += _pad(0.45 * br * _burst(0.02, 0.0011, 1800, 9000, 10, i), len(h))
        if i == 0:
            t = _t(0.30)
            h += 0.7 * np.sin(_phase(135 + 90 * np.exp(-t / 0.02))) * np.exp(-t / 0.045)
        _add(y, at, h, lev, pan)
    return _finish(reverb(y, 0.17, 0.32), fin=0.0002, fout=0.1)


def firework(seed=0):
    """Soft whistle, thump at FIREWORK_BURST seconds, then crackle. seed varies it."""
    r = _rng(11, seed)
    b = FIREWORK_BURST
    y = np.zeros((int((b + 1.7) * SR), 2))
    t = _t(b)
    u = t / b
    f = (620 + 900 * u ** 0.7) * r.uniform(0.92, 1.1) * (1 + 0.008 * np.sin(2 * np.pi * 17 * t))
    up = np.sin(_phase(f)) * 0.10 + eq(r.standard_normal(len(t)), ("bp", 1500, 1.2)) * 0.22
    _add(y, 0, _fade(up * np.sin(np.pi * u ** 0.8) ** 1.5, 0.02, 0.03), 0.8)
    t = _t(0.9)
    boom = np.tanh(2.2 * np.sin(_phase(58 + 120 * np.exp(-t / 0.035))) * np.exp(-t / 0.13))
    _add(y, b, boom + 0.5 * np.sin(_phase(116 + 150 * np.exp(-t / 0.035))) * np.exp(-t / 0.10), 0.42)
    air = np.stack([_burst(0.9, 0.11, 160, 2200, 11, seed, c) for c in (1, 2)], 1)
    _add(y, b, air, 0.42)
    crack = np.zeros((int(1.4 * SR), 2))
    for _ in range(190):
        at = r.gamma(2.0, 0.17)
        if at > 1.3:
            continue
        d = r.uniform(0.0006, 0.003)
        g = _burst(0.02, d, r.uniform(900, 2500), r.uniform(4500, 9000), 12, int(r.integers(1 << 30)))
        _add(crack, at, g, r.uniform(0.1, 1) ** 2 * np.exp(-at / 0.55), r.uniform(-0.9, 0.9))
    _add(y, b + 0.07, crack, 0.62)
    return _finish(reverb(y, 0.30, 0.9, 4200), fin=0.01, fout=0.4)


def crowd_cheer(dur=2.0):
    """Small crowd: 34 gliding formant voices, breath noise and loose applause."""
    n = int(dur * SR)
    y = np.zeros((n, 2))
    vow = {"woo": [(330, 820, 2300), (300, 700, 2200)], "yeah": [(480, 1950, 2600), (740, 1350, 2500)],
           "aah": [(780, 1250, 2550), (700, 1150, 2500)], "hey": [(620, 1700, 2500), (430, 2050, 2700)]}
    keys = list(vow)
    for v in range(34):
        r = _rng(13, v)
        at = min(r.gamma(1.6, 0.12), dur * 0.5)
        L = min(r.uniform(0.6, 1.5), dur - at - 0.02)
        if L < 0.15:
            continue
        m = int(L * SR)
        u = np.arange(m) / m
        f0 = r.choice([r.uniform(150, 230), r.uniform(260, 430)])
        f = f0 * (1 + 0.28 * np.sin(np.pi * u ** r.uniform(0.5, 1.0)) - 0.15 * u)
        f *= 1 + 0.018 * _smooth_noise(m, 24, 13, v, 1) + 0.008 * np.sin(2 * np.pi * 5.5 * u * L)
        p = _phase(f)
        A, B = vow[keys[r.integers(4)]]
        w = np.clip(u * 1.8, 0, 1)
        F = [a + (c - a) * w for a, c in zip(A, B)]
        s = np.zeros(m)
        for k in range(1, int(4200 / f0)):
            h = k * f
            g = sum(ga / (1 + ((h - fc) / bw) ** 2) for fc, bw, ga in zip(F, (110, 150, 220), (1, 0.6, 0.3)))
            s += g / k ** 0.35 * np.sin(k * p + k * k)
        br = eq(r.standard_normal(m), ("bp", 1200, 0.8), ("lp", 4000))
        s = s * (1 + 0.25 * _smooth_noise(m, 60, 13, v, 2)) + 0.8 * br
        env = np.minimum(1, u * L / 0.07) * np.cos(np.pi / 2 * u) ** 0.8
        _add(y, at, s * env, r.uniform(0.3, 1), r.uniform(-0.85, 0.85))
    y /= np.std(y)
    cl = np.zeros((n, 2))
    for c in range(14):
        r = _rng(14, c)
        at, rate = r.uniform(0.05, 0.45), r.uniform(3.6, 5.4)
        fc, pan = r.uniform(900, 1900), r.uniform(-0.9, 0.9)
        base = _burst(0.05, 0.006, 500, 6000, 14, c)
        clap = _pad(eq(base, ("bp", fc, 1.1)), int(0.05 * SR))
        while at < dur - 0.06:
            _add(cl, at, clap, r.uniform(0.5, 1), pan)
            at += r.uniform(0.85, 1.15) / rate
    y += 1.0 * cl / np.std(cl)
    u = np.arange(n) / n
    env = np.minimum(1, (u * dur / 0.35) ** 0.8) * (1 - 0.75 * u ** 1.5)
    y = reverb(eq(y, ("hp", 200), ("peak", 3000, 0.8, -4), ("lp", 5200)) * env[:, None], 0.5, 0.8, tail=False)
    return _finish(y, fin=0.03, fout=min(0.5, dur * 0.3), hp=120)


def win_sting():
    """One second F major flourish: run up C F A C, landing on an open F chord."""
    y = np.zeros((int(1.25 * SR), 2))
    for i, nm in enumerate(["C5", "F5", "A5", "C6"]):
        _add(y, i * 0.07, _marimba(note(nm), 0.5, 1.0), 0.85 + 0.12 * i, -0.3 + 0.2 * i)
        _add(y, i * 0.07, _bell(note(nm), 0.5), 0.20, 0.3 - 0.2 * i)
    for nm, g, pan in [("F4", 0.45, 0), ("A4", 0.34, -0.3), ("C5", 0.34, 0.3), ("F5", 0.5, 0),
                       ("A5", 0.36, -0.4), ("C6", 0.34, 0.4), ("F6", 0.6, 0)]:
        f = note(nm)
        _add(y, 0.28, _marimba(f, 0.95, 1.0), g, pan)
        _add(y, 0.28, _bell(f, 0.95), g * 0.42, -pan)
        _add(y, 0.28, _brass(f, 0.75), g * 0.26 if f < 900 else 0, pan)
    return _finish(reverb(y, 0.2, 0.6), fout=0.3)


def sub_hit():
    """Cinematic low boom with enough second to sixth harmonic to exist on a phone."""
    t = _t(1.1)
    p = _phase(46 + 85 * np.exp(-t / 0.05))
    e = np.exp(-t / 0.24)
    y = np.tanh(2.6 * np.sin(p) * e) * 0.75
    y += (0.42 * np.sin(2 * p + 0.4) + 0.34 * np.sin(3 * p) + 0.2 * np.sin(5 * p)) * np.exp(-t / 0.13)
    y += 0.30 * _burst(1.1, 0.02, 150, 1800, 15)
    return _finish(reverb(y, 0.12, 0.7, 2500), fin=0.001, fout=0.3)


def tape_stop(dur=0.7, source=None):
    """Slow a (n, 2) array to a halt over dur seconds. Default source is the kit's own groove."""
    if source is None:
        source = music(2.0, 120, [(0, "groove")])[int(0.5 * SR):]
    u = np.arange(int(dur * SR)) / (dur * SR)
    speed = (1 - u) ** 1.25
    pos = np.cumsum(speed)
    src = source if source.ndim == 2 else _st(source)
    idx = np.arange(len(src))
    y = np.stack([np.interp(pos, idx, src[:, c], right=0) for c in range(2)], 1)
    y = _tvfilt(y, lambda t, f: 1 / np.sqrt(1 + (f / (300 + 14000 * np.clip(1 - t / dur, 0, 1) ** 1.5)) ** 4))
    return _finish(y * np.minimum(1, (1 - u) * 6)[:, None], fin=0.004, fout=0.05)


def record_scratch_stop():
    """Two vinyl-style zips, then a short tape stop of the kit's groove."""
    y = np.zeros((int(0.85 * SR), 2))
    x = _rng(16).standard_normal(SR)
    for at, L, a, b, g in [(0.0, 0.11, 500, 2600, 0.8), (0.12, 0.16, 2400, 420, 1.0)]:
        m = int(L * SR)
        u = np.arange(m) / m

        def gain(t, f, a=a, b=b, L=L):
            fc = a * (b / a) ** np.clip(t / L, 0, 1)
            o = np.log2(np.maximum(f, 20) / fc)
            return np.exp(-(o / 0.35) ** 2) + 0.4 * np.exp(-((o - 1) / 0.3) ** 2)

        z = _tvfilt(x[:m], gain, 512)
        z = z / np.std(z) * 0.25
        z += 0.25 * np.tanh(3 * np.sin(_phase(0.35 * a * (b / a) ** u)))
        _add(y, at, z * np.sin(np.pi * u) ** 0.5, g)
    _add(y, 0.24, tape_stop(0.55), 0.8)
    return _finish(y, fin=0.003, fout=0.05)


# ---------------------------------------------------------------- instruments


def _pad(x, n):
    return np.concatenate([x[:n], np.zeros(max(0, n - len(x)))])


@lru_cache(None)
def _marimba(f, dur, vel):
    k = (440 / f) ** 0.45
    y = _modes(dur, [(f, 1.0, 0.20 * k), (3.98 * f, 0.34 * vel, 0.055 * k),
                     (9.6 * f, 0.10 * vel ** 2, 0.016), (2 * f, 0.10, 0.09 * k)], attack=0.0008)
    y += _pad(0.16 * vel * _burst(0.03, 0.004, 400, 3500, 20), len(y))
    return _fade(y * vel, 0.0004, 0.03)


@lru_cache(None)
def _bell(f, dur):
    y = _modes(dur, [(f, 1.0, 0.32), (2 * f, 0.45, 0.20), (3 * f, 0.2, 0.10), (4.02 * f, 0.10, 0.07)],
               attack=0.0015)
    return _fade(y, 0.0005, 0.05)


@lru_cache(None)
def _pluck(f, dur, vel):
    """Muted guitar / pizzicato: plucked-string harmonics with frequency-dependent damping."""
    t = _t(dur)
    y = np.zeros(len(t))
    for k in range(1, 16):
        if k * f > 7000:
            break
        a = np.sin(np.pi * k * 0.21) / k ** 1.15
        y += a * np.exp(-t * (9 + 5.5 * k) / (0.6 + 0.6 * vel)) * np.sin(2 * np.pi * k * f * t * (1 + 6e-5 * k * k))
    y += _pad(0.10 * _burst(0.03, 0.003, 700, 4000, 21), len(y))
    return _fade(y * vel, 0.0006, 0.03)


@lru_cache(None)
def _bass(f, dur, vel):
    """Round bass whose 2nd to 6th harmonics carry the line on a phone speaker."""
    t = _t(dur + 0.05)
    y = np.sin(2 * np.pi * f * t) * np.exp(-t * 4.5)
    for k, a in [(2, 0.80), (3, 0.60), (4, 0.36), (5, 0.22), (6, 0.14), (8, 0.06)]:
        y += a * np.exp(-t * (4.0 + 2.0 * k)) * np.sin(2 * np.pi * k * f * t)
    y = np.tanh(1.3 * y)
    y += _pad(0.10 * _burst(0.02, 0.003, 500, 2500, 22), len(y))
    env = (1 - np.exp(-t / 0.003)) * np.clip((dur + 0.05 - t) / 0.05, 0, 1)
    return _fade(y * env * vel, 0.0008, 0.01)


@lru_cache(None)
def _keys(f, dur, vel):
    """Soft FM electric piano."""
    t = _t(dur + 0.12)
    y = np.sin(2 * np.pi * f * t + 0.9 * vel * np.exp(-t / 0.35) * np.sin(2 * np.pi * f * t))
    y += 0.10 * vel * np.exp(-t / 0.05) * np.sin(2 * np.pi * 7 * f * t)
    env = (1 - np.exp(-t / 0.004)) * np.exp(-t / 0.9) * np.clip((dur + 0.12 - t) / 0.12, 0, 1) ** 1.5
    return _fade(y * env * vel, 0.0008, 0.01)


@lru_cache(None)
def _padnote(f, dur):
    """Warm detuned stereo pad."""
    t = _t(dur + 0.25)
    out = np.zeros((len(t), 2))
    for i, c in enumerate((-7, -2.5, 3, 7.5)):
        g = f * 2 ** (c / 1200)
        s = sum(np.sin(2 * np.pi * k * g * t + i * 1.7 + k) / k ** 1.7 for k in range(1, 7) if k * g < 4000)
        out += _st(s, (-0.7, 0.25, -0.25, 0.7)[i])
    env = np.minimum(1, t / 0.05) * np.clip((dur + 0.25 - t) / 0.25, 0, 1)
    return out * env[:, None] / 4


@lru_cache(None)
def _brass(f, dur):
    t = _t(dur)
    y = np.zeros(len(t))
    for k in range(1, 12):
        if k * f > 5000:
            break
        y += np.sin(2 * np.pi * k * f * t * (1 + 0.002 * np.exp(-t / 0.03))) / k \
            * np.exp(-k * 0.28 * (1 - 0.7 * np.exp(-((t - 0.07) / 0.09) ** 2)))
    return _fade(y * np.minimum(1, t / 0.018) * np.exp(-t / 0.35), 0.001, 0.1)


@lru_cache(None)
def _kick(big=False):
    t = _t(0.34 if big else 0.26)
    p = _phase((50 if big else 54) + 62 * np.exp(-t / 0.045) + 260 * np.exp(-t / 0.007))
    y = np.tanh(1.9 * np.sin(p) * np.exp(-t / (0.12 if big else 0.085)))
    y += 0.30 * np.sin(2 * p) * np.exp(-t / 0.05)
    y += _pad(0.30 * _burst(0.02, 0.0025, 900, 5500, 23), len(y))
    return _fade(y, 0.0003, 0.05)


@lru_cache(None)
def _clap():
    y = np.zeros((int(0.26 * SR), 2))
    for i, (at, g) in enumerate([(0, 0.55), (0.011, 0.7), (0.021, 1.0)]):
        for c in (0, 1):
            d = 0.055 if i == 2 else 0.005
            b = eq(_rng(24, i, c).standard_normal(int(0.2 * SR)), ("bp", 1350, 0.9), ("lp", 6500))
            b *= np.exp(-_t(0.2) / d)
            j = int(at * SR)
            y[j:j + len(b), c] += b * g
    return _fade(y / np.max(np.abs(y)), 0.0005, 0.05)


@lru_cache(None)
def _snap(v=0):
    """Finger snap: damped ~1.9 kHz pocket resonance over a noise tick."""
    t = _t(0.12)
    f = (1880, 2010, 1790)[v]
    y = eq(_rng(25, v).standard_normal(len(t)), ("bp", f, 3.0)) * np.exp(-t / 0.011) * 2.2
    y += np.sin(2 * np.pi * f * 0.98 * t) * np.exp(-t / 0.008) * 0.5
    y += np.sin(2 * np.pi * 760 * t) * np.exp(-t / 0.006) * 0.4
    y += _burst(0.12, 0.0012, 1500, 9000, 26, v) * 0.5
    return _fade(y / np.max(np.abs(y)), 0.0003, 0.03)


@lru_cache(None)
def _shaker(v=0):
    t = _t(0.085)
    y = eq(_rng(27, v).standard_normal(len(t)), ("hp", 5200), ("lp", 11500))
    y *= np.minimum(1, t / 0.010) * np.exp(-np.maximum(t - 0.010, 0) / 0.016)
    return _fade(y / np.max(np.abs(y)), 0.001, 0.01)


@lru_cache(None)
def _hat(open_=False):
    t = _t(0.22 if open_ else 0.05)
    y = eq(_rng(28).standard_normal(len(t)), ("hp", 6500), ("lp", 13000))
    y *= np.exp(-t / (0.055 if open_ else 0.010))
    return _fade(y / np.max(np.abs(y)), 0.0005, 0.02)


@lru_cache(None)
def _snare():
    t = _t(0.16)
    y = eq(_rng(29).standard_normal(len(t)), ("hp", 700), ("lp", 7000)) * np.exp(-t / 0.035) * 0.45
    y += np.sin(_phase(205 + 90 * np.exp(-t / 0.01))) * np.exp(-t / 0.035)
    return _fade(y / np.max(np.abs(y)), 0.0004, 0.03)


@lru_cache(None)
def _crash(dur=1.6):
    t = _t(dur)
    y = np.stack([eq(_rng(30, c).standard_normal(len(t)), ("hp", 3200), ("lp", 11000)) for c in (0, 1)], 1)
    y *= (np.exp(-t / 0.35) * 0.7 + np.exp(-t / 0.03) * 0.5)[:, None]
    return _fade(y / np.max(np.abs(y)), 0.002, 0.3)


# ---------------------------------------------------------------- music

# chord -> bass note, warm voicing
CHORDS = {
    "F":  ("F2", ["A3", "C4", "D4", "G4"]),    # F6/9, no E so the hook's F5 never rubs
    "Dm": ("D2", ["A3", "C4", "F4"]),          # Dm7
    "Bb": ("Bb2", ["G3", "D4", "F4"]),         # Bb6
    "C":  ("C3", ["Bb3", "D4", "F4", "G4"]),   # C9sus4, resolves home to F
    "Gm": ("G2", ["Bb3", "D4", "F4"]),         # Gm7
    "Am": ("A2", ["A3", "C4", "G4"]),          # Am7
    "F6": ("F2", ["A3", "C4", "D4", "F4"]),    # last chord
}
# The hook. One two-beat cell per chord: (16th step, note, velocity).
# F and Bb climb the same shape, Dm and C tumble back down.
HOOK = {
    "F":  [(0, "C5", .85), (2, "F5", .7), (3, "A5", .9), (6, "C6", 1.0)],
    "Dm": [(0, "A5", .95), (2, "G5", .55), (3, "F5", .8), (6, "C5", .7)],
    "Bb": [(0, "D5", .85), (2, "F5", .7), (3, "Bb5", .9), (6, "D6", 1.0)],
    "C":  [(0, "C6", .95), (2, "Bb5", .6), (3, "G5", .85), (6, "D5", .65)],
}
SNEAK = [(0, "D3", 1.0), (6, "D3", .55), (8, "F3", .9), (14, "G3", .6),
         (16, "A3", 1.0), (22, "G3", .55), (24, "F3", .85), (28, "D3", .7)]
SNEAK_TOP = [(3, "A4", .5), (10, "D5", .55), (11, "F5", .4), (19, "A4", .5), (26, "D5", .55), (27, "C5", .4)]
SECTION_NAMES = ("sneaky", "groove", "build", "drop", "out", "silence")


def section_grid(sections, duration, bpm):
    """[(start, end, name, beats, seconds_per_beat)]. A section is nudged up to 7 percent in
    tempo so that it holds whole beats and the next downbeat lands on its start."""
    out = []
    s = sorted((float(a), n) for a, n in sections)
    for i, (a, n) in enumerate(s):
        if n not in SECTION_NAMES:
            raise ValueError(f"unknown section {n!r}, use one of {SECTION_NAMES}")
        b = min(duration, s[i + 1][0] if i + 1 < len(s) else duration)
        if b <= a:
            continue
        spb, L = 60 / bpm, b - a
        k = max(1, round(L / spb))
        if n not in ("out", "silence") and abs(L / k / spb - 1) <= 0.07:
            spb = L / k
        out.append((a, b, n, L / spb, spb))
    return out


def chord_plan(name, beats):
    """[(beat, chord, length in beats)]. Partial phrases still end on C so they lead home."""
    beats = int(np.ceil(beats - 1e-6))
    if name == "build":
        seq = ["Gm", "Am", "Bb"] + ["C"] * 40
        if beats < 7:
            seq = ["Bb"] + ["C"] * 40
    else:
        full, rest = divmod(beats, 8)
        tail = {0: [], 1: ["C"], 2: ["C"], 3: ["F", "C"], 4: ["F", "C"], 5: ["F", "Dm", "C"],
                6: ["F", "Bb", "C"], 7: ["F", "Dm", "Bb", "C"]}[rest]
        seq = ["F", "Dm", "Bb", "C"] * full + tail
    return [(2 * i, c, min(2, beats - 2 * i)) for i, c in enumerate(seq) if 2 * i < beats]


def _step(i, spb):
    """Swung time of 16th step i."""
    return (i // 2) * spb / 2 + (SWING * spb / 2 if i % 2 else 0)


def _render_section(name, beats, spb, L, bi, last):
    """One section into its own stems. bi seeds the humanising."""
    r = _rng(40, bi)
    N = int((L + 2.6) * SR)
    drums, low, chords, mel, send = (np.zeros((N, 2)) for _ in range(5))
    steps = int(np.ceil(beats * 4 - 1e-6))
    st = lambda i: _step(i, spb)
    hum = lambda i, ms=3.0: st(i) + (0 if i == 0 else r.normal(0, ms / 1000 / 2))
    vel = lambda v, d=0.08: v * r.uniform(1 - d, 1 + d)
    kicks = []

    def kick(i, g=1.0, big=False):
        if i < steps:
            kicks.append((st(i), g))
            _add(drums, st(i), _kick(big), 0.80 * g)

    def put(buf, t, x, g, pan=0.0, wet=0.0):
        if t < L - 0.02:
            _add(buf, max(t, 0), x, g, pan)
            if wet:
                _add(send, max(t, 0), x, g * wet, pan)

    if name == "sneaky":
        for i in range(steps):
            j = i % 32
            if i % 8 == 4:
                put(drums, hum(i, 4), _snap((i // 8) % 3), vel(0.80), 0.18, 0.5)
            if i % 4 == 2:
                put(drums, hum(i), _shaker(i % 3), vel(0.20), -0.3)
            pickup = i >= steps - 4 and not last
            if pickup:
                if i == steps - 4:
                    put(low, st(i), _bass(note("C3"), 0.15, 1.0), 0.50)
                    put(low, st(i), _pluck(note("C4"), 0.2, .8), 0.20, 0, 0.2)
                if i == steps - 2:
                    put(low, st(i), _bass(note("E3"), 0.14, 1.0), 0.50)
                    put(low, st(i), _pluck(note("E4"), 0.2, .8), 0.20, 0, 0.2)
                continue
            for k, nm, v in SNEAK:
                if k == j:
                    put(low, hum(i), _bass(note(nm), 0.13, 1.0), 0.52 * vel(v), 0)
                    put(low, hum(i), _pluck(2 * note(nm), 0.22, 0.8), 0.24 * v, 0, 0.25)
            for k, nm, v in SNEAK_TOP:
                if k == j:
                    put(mel, hum(i), _marimba(note(nm), 0.35, 0.8), 0.55 * v, 0.35, 0.5)

    elif name in ("groove", "drop"):
        D = name == "drop"
        plan = chord_plan(name, beats)
        fill = steps - 4 if steps >= 12 and not last else 10 ** 6
        for i in range(steps):
            j = i % 16
            if D:
                if i % 4 == 0:
                    kick(i, 1.0, True)
                if j == 14:
                    kick(i, 0.6)
            else:
                if j in (0, 8):
                    kick(i, 1.0)
                if j in (6, 11 if i >= 16 else 6):
                    kick(i, 0.62)
            if j in (4, 12) and i < fill + 2:
                put(drums, hum(i, 1.5), _clap(), vel(0.52 if D else 0.46, .05), 0, 0.30)
                if D:
                    put(drums, st(i), _snare(), 0.22, 0, 0.1)
                else:
                    put(drums, st(i), _snap(j // 8), 0.22, 0.15, 0.2)
            acc = (0.55, 0.30, 0.85, 0.36)[i % 4]
            put(drums, hum(i, 4), _shaker(i % 4), vel(acc, .15) * (0.42 if D else 0.36), 0.35)
            if D and i % 4 == 2:
                put(drums, hum(i), _hat(True), vel(0.30), -0.3)
            if i >= fill:
                put(drums, st(i), _snare(), (0.18, 0.13, 0.24, 0.30)[i - fill], (-.3, -.1, .1, .3)[i - fill], 0.2)
        if D:
            put(drums, 0, _crash(), 0.38, 0, 0.1)
        for b, c, ln in plan:
            s0, end = b * 4, b * 4 + ln * 4
            root, voic = CHORDS[c]
            f = note(root)
            for k, m, ln16, v in [(0, 1, 2.4, 1.0), (3, 1, 1.4, .72), (6, 2, 1.3, .80), (7, 1, 0.8, .5)]:
                if s0 + k < min(end, steps):
                    put(low, st(s0 + k), _bass(f * m, ln16 * spb / 4, 1.0), 0.50 * vel(v, .05))
            for nm in voic:
                put(chords, st(s0), _padnote(note(nm), ln * spb), 0.125 if D else 0.10, 0, 0.25)
            for k, v in [(2, .75), (5, .55)] + ([(7, .45)] if D else []):
                if s0 + k < min(end, steps):
                    h = hum(s0 + k)
                    for q, nm in enumerate(voic):
                        pan = -0.35 + 0.23 * q
                        put(chords, h + 0.004 * q, _keys(note(nm), 0.20, 0.8), 0.13 * vel(v), pan, 0.3)
                        put(chords, h + 0.004 * q, _pluck(note(nm) * 2, 0.2, 0.8), 0.07 * vel(v), -pan, 0.3)
            for k, nm, v in HOOK[c]:
                if s0 + k >= min(end, steps):
                    continue
                h, nf = hum(s0 + k, 2), note(nm)
                put(mel, h, _marimba(nf, 0.5, 0.9), 0.60 * vel(v, .05), -0.08, 0.35)
                put(mel, h, _pluck(nf / 2, 0.25, 0.9), 0.30 * v, 0.2, 0.2)
                if D:
                    put(mel, h, _bell(nf * 2, 0.4), 0.10 * v, 0.25, 0.6)
                    put(mel, h, _brass(nf, 0.22), 0.10 * v, -0.2, 0.3)
            if D:  # sparkle: high chord-tone arpeggio, ping-ponged
                tones = [note(x) * 4 for x in {"F": ["F4", "A3", "C4"], "Dm": ["F4", "A3", "D4"],
                         "Bb": ["F4", "D4", "Bb3"], "C": ["G4", "C4", "D4"]}[c]]
                for k in range(8):
                    if k % 2 and s0 + k < min(end, steps):
                        put(mel, hum(s0 + k), _bell(tones[(k // 2) % 3], 0.3), 0.045 * vel(1, .2),
                            0.7 if k % 4 == 1 else -0.7, 0.8)

    elif name == "build":
        plan = chord_plan(name, beats)
        for i in range(steps):
            u = i / steps
            if i % 4 == 0 and i < steps - 2:
                kick(i, 0.8 + 0.15 * u)
            if i % 8 == 4 and u < 0.7:
                put(drums, hum(i, 1.5), _clap(), 0.34, 0, 0.3)
            put(drums, hum(i, 4), _shaker(i % 4), (0.5, .3, .8, .36)[i % 4] * (0.26 + 0.14 * u), 0.35)
            hits = [0] if (u < .4 and i % 4 == 2) or (.4 <= u < .7 and i % 2 == 0) or u >= .7 else []
            if u >= 0.88:
                hits = [0, 0.5]
            for h in hits:
                put(drums, i * spb / 4 + h * spb / 4, _snare(), (0.07 + 0.30 * u ** 1.6) * r.uniform(.85, 1.1),
                    r.uniform(-.2, .2), 0.2)
        for b, c, ln in plan:
            s0, end = b * 4, b * 4 + ln * 4
            root, voic = CHORDS[c]
            f = note(root)
            for k in range(0, 8, 2):
                if s0 + k < min(end, steps):
                    put(low, st(s0 + k), _bass(f, 0.36 * spb, 1.0), 0.44 * (1 if k % 4 else .82))
            for nm in voic:
                put(chords, st(s0), _padnote(note(nm), ln * spb), 0.12, 0, 0.3)
            up = [note(x) for x in {"Gm": ["G4", "Bb4", "D5", "F5"], "Am": ["A4", "C5", "E5", "G5"],
                                    "Bb": ["Bb4", "D5", "F5", "Bb5"], "C": ["C5", "F5", "G5", "C6"]}[c]]
            for k in range(8):
                if s0 + k < min(end, steps):
                    g = 0.34 + 0.18 * (s0 + k) / steps + (0.08 if k in (0, 3, 6) else 0)
                    put(mel, hum(s0 + k, 2), _marimba(up[k % 4], 0.35, 0.9), g, -0.25 + 0.17 * (k % 4), 0.35)

    elif name == "out":
        kick(0, 1.0, True)
        ring = max(0.4, L)
        put(drums, 0, _clap(), 0.40, 0, 0.4)
        put(drums, 0, _crash(max(0.6, min(1.8, ring))), 0.36, 0, 0.1)
        root, voic = CHORDS["F6"]
        put(low, 0, _bass(note(root), min(1.0, ring * .7), 1.0), 0.55)
        for q, nm in enumerate(voic):
            put(chords, 0.006 * q, _padnote(note(nm), ring * 0.5), 0.14, 0, 0.4)
            put(chords, 0.006 * q, _keys(note(nm), ring * 0.8, 0.9), 0.17, -0.35 + .23 * q, 0.4)
            put(chords, 0.006 * q, _brass(note(nm), 0.5), 0.10, 0.35 - .23 * q, 0.4)
        for q, nm in enumerate(["A5", "C6", "F6"]):
            put(mel, 0.012 * q, _marimba(note(nm), 0.8, 1.0), 0.42, -0.2 + .2 * q, 0.5)
            put(mel, 0.012 * q, _bell(note(nm), 1.2), 0.12, 0.2 - .2 * q, 0.6)
        for q, nm in enumerate(["C6", "F6", "A6", "C7", "F7"]):
            put(mel, spb * 0.75 + q * spb / 8, _bell(note(nm), 0.8), 0.07 - 0.006 * q, (-.6, .6)[q % 2], 0.9)

    # sidechain pump from the kick: chords breathe, bass steps aside
    pump = np.zeros(N)
    t = _t(0.30)
    for at, g in kicks:
        i = int(at * SR)
        e = g * np.exp(-t / 0.075) * np.minimum(1, t / 0.004)
        pump[i:i + len(e)] = np.maximum(pump[i:i + len(e)], e[:N - i])
    p = pump[:, None]
    tonal = low * (1 - 0.45 * p) + eq(chords, ("hp", 150)) * (1 - 0.55 * p) + mel * (1 - 0.12 * p)
    if name == "build":
        def opening(tt, f):
            fc = 420 * (15000 / 420) ** np.clip(tt / L, 0, 1) ** 1.25
            return 1 / np.sqrt(1 + (f / fc) ** 4)
        tonal = _tvfilt(tonal, opening)
        n = int(L * SR)
        u = np.arange(n) / n

        def sweep(tt, f):
            fc = 500 * 14 ** np.clip(tt / L, 0, 1)
            return np.exp(-(np.log2(np.maximum(f, 20) / fc) / 0.9) ** 2)
        rise = _tvfilt(r.standard_normal((n, 2)), sweep)
        rise *= (u ** 2 * (0.75 + 0.25 * np.sin(_phase(4 + 10 * u))))[:, None] * 0.36
        # tonal riser: C4 up to C5, the note that resolves to the next downbeat
        gl = _phase(note("C4") * 2 ** (u ** 1.3))
        rise += _st(np.sin(gl) + 0.4 * np.sin(2 * gl) + .15 * np.sin(3 * gl)) * (u ** 1.8)[:, None] * 0.07
        _add(tonal, 0, _fade(rise, 0.05, 0.015))
    wet = eq(_conv(send, _ir(0.55, 6000))[:N], ("hp", 220))
    return drums + tonal + wet * 0.55


# level of each section above 200 Hz, dB RMS: what a phone speaker plays
_SECTION_DB = {"sneaky": -27.0, "groove": -23.0, "build": -22.5, "drop": -20.5, "out": -24.0}


def music(duration=15.0, bpm=122, sections=((0, "groove"),)):
    """Backing track. sections = [(start_seconds, name)], downbeats exactly on each start."""
    N = int(round(duration * SR))
    y = np.zeros((N, 2))
    grid = section_grid(sections, duration, bpm)
    for bi, (a, b, name, beats, spb) in enumerate(grid):
        i = int(round(a * SR))
        if name == "silence":
            # let 0.12 s of room breathe out, then nothing
            m = min(int(0.12 * SR), N - i)
            u = np.arange(m) / m
            y[i:i + m] *= (np.exp(-u * 5) * (1 - u) * 0.6 + 0.4 * np.maximum(0, 1 - u * 12))[:, None]
            y[i + m:] = 0
            continue
        last = bi + 1 == len(grid)
        x = _render_section(name, beats, spb, b - a, bi, last)
        x = eq(x, ("hp", 38), ("ls", 110, 0.7, -2.5), ("peak", 300, 0.8, -1.5), ("hs", 5500, 0.7, 3.0))
        x *= db(_SECTION_DB[name]) / np.sqrt(np.mean(eq(x[:int((b - a) * SR)], ("hp", 200)) ** 2))
        e = min(N, i + len(x))
        y[i:e] += x[:e - i]
    y = 0.5 * np.tanh(y / 0.5)  # rounds kick peaks, keeps the bed under -6 dBFS
    return _fade(y, 0.001, min(0.25, duration * 0.1))


def beat_times(duration=15.0, bpm=122, sections=((0, "groove"),)):
    """[(seconds, section, beat_number)] of every beat music() plays, for snapping cuts and sounds."""
    return [(round(a + k * spb, 4), n, k + 1) for a, b, n, beats, spb in section_grid(sections, duration, bpm)
            if n != "silence" for k in range(int(np.ceil(beats - 1e-6)))]


# ---------------------------------------------------------------- mixing


def measure(x):
    """ffmpeg ebur128 readings: {'lufs', 'true_peak', 'lra'}."""
    p = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-f", "f32le", "-ar", str(SR), "-ac", "2",
                        "-i", "pipe:0", "-af", "ebur128=peak=true:framelog=quiet", "-f", "null", "-"],
                       input=np.asarray(x, "<f4").tobytes(), capture_output=True, check=True)
    s = p.stderr.decode()
    s = s[s.rindex("Summary:"):]
    g = lambda k: float(re.search(k + r":\s+(-?[\d.]+|-inf)", s)[1])
    return {"lufs": g("I"), "true_peak": g("Peak"), "lra": g("LRA")}


def _oversampled_peak(x, k=4):
    """Per-sample peak across k-times interpolated points, both channels."""
    n = len(x)
    m = int(2 ** np.ceil(np.log2(n + 512)))
    X = np.fft.rfft(x, m, axis=0)
    Y = np.zeros((k * m // 2 + 1, 2), complex)
    Y[:len(X)] = X
    z = np.abs(np.fft.irfft(Y, k * m, axis=0)[:n * k]).max(1) * k
    return z.reshape(n, k).max(1)


def _limit(x, ceiling_db):
    """Look-ahead true-peak limiter: 4 ms attack, 90 ms release. Returns (y, max reduction dB)."""
    c, B = db(ceiling_db), 32
    pk = _oversampled_peak(x)
    n = len(pk)
    k = -(-n // B)
    g = np.minimum(1, c / np.maximum(np.pad(pk, (0, k * B - n)).reshape(k, B).max(1), 1e-9))
    rel, a = 1.0, 1 - np.exp(-B / (0.09 * SR))
    for i in range(k):
        rel = min(g[i], rel + (1 - rel) * a)
        g[i] = rel
    W = 6  # blocks of look-ahead, 4 ms
    w = np.lib.stride_tricks.sliding_window_view(np.pad(g, W + 1, constant_values=1), 2 * W + 3).min(1)
    h = np.hanning(2 * W + 3)[1:-1]
    s = np.convolve(np.pad(w, W, mode="edge"), h / h.sum(), "valid")
    s = np.interp(np.arange(n), np.arange(k) * B + B / 2, s)
    return x * s[:, None], -20 * np.log10(s.min())


def _duck_curve(ev, depth_db=7.0):
    """Gain for the music: dips under loud events, with 12 ms of look-ahead and 220 ms release."""
    B = 64
    n = len(ev)
    k = -(-n // B)
    lev = np.pad(np.abs(ev).max(1), (0, k * B - n)).reshape(k, B).max(1)
    e, a = 0.0, np.exp(-B / (0.22 * SR))
    out = np.zeros(k)
    for i in range(k):
        e = max(lev[i], e * a)
        out[i] = e
    red = np.clip((20 * np.log10(np.maximum(out, 1e-6)) + 20) / 16, 0, 1) * depth_db
    L = int(0.012 * SR / B)
    red = np.lib.stride_tricks.sliding_window_view(np.pad(red, (0, 2 * L)), 2 * L + 1).max(1)
    h = np.hanning(2 * L + 3)[1:-1]
    red = np.convolve(np.pad(red, L, mode="edge"), h / h.sum(), "valid")
    return db(-np.interp(np.arange(n), np.arange(k) * B + B / 2, red))[:, None]


def mix(events, music, duration, target_lufs=-14.0, ceiling_dbtp=-1.2, duck_db=7.0, info=None):
    """events = [(seconds, array, gain_db, pan)]. Pass a dict as info to get the meter readings."""
    N = int(round(duration * SR))
    ev, bed = np.zeros((N, 2)), np.zeros((N, 2))
    for at, x, g, pan in events:
        _add(ev, at, x, db(g), pan)
    if music is not None:
        m = min(N, len(music))
        bed[:m] = music[:m]
    y = eq(bed * _duck_curve(ev, duck_db) + ev, ("hp", 30))
    y = _fade(y, 0.001, 0.03)
    gain = target_lufs - measure(y)["lufs"]
    for _ in range(6):
        out, gr = _limit(y * db(gain), ceiling_dbtp)
        m = measure(out)
        err = target_lufs - m["lufs"]
        if abs(err) <= 0.1:
            break
        gain += err
    if m["true_peak"] > -1.0:
        out *= db(-1.05 - m["true_peak"])
        m = measure(out)
    if info is not None:
        info.update(m, limiter_db=round(float(gr), 2), gain_db=round(float(gain), 2))
    return out


def write_wav(path, array):
    """24-bit stereo PCM."""
    x = np.clip(np.asarray(array), -1, 1 - 2 ** -23)
    i = np.round(x * 2 ** 23).astype("<i4")
    raw = i.reshape(-1, 1).view("u1").reshape(-1, 4)[:, :3].tobytes()
    with wave.open(str(path), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(3)
        w.setframerate(SR)
        w.writeframes(raw)
