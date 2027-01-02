"""The sound of the film. `python3 mix.py [out.wav]`. Needs numpy and ffmpeg. All synthesized, with ../nye-story/soundkit.py.
Heavy drums and bass in eight layers. Each miss takes one away for good, so the last putt has the wind to itself."""
import json, pathlib, sys
HERE = pathlib.Path(__file__).parent
sys.path.insert(0, str(HERE.parent / "nye-story"))
sys.dont_write_bytecode = True
import numpy as np, soundkit as sk

T, SR = json.loads((HERE / "times.json").read_text()), 48000
D, M, BEAT = T["end"], T["miss"], T["beat"]
N = int(round(D * SR))
t, r = np.arange(N) / SR, np.random.default_rng(3)
env = lambda *pts: np.interp(t, *zip(*pts))
until = lambda at: env((0, 1), (at, 1), (at + .05, 0), (D, 0))


def drum(f, decay, noise, seed):
    """A big skin in a big room: a falling tone and a slap of noise."""
    u = np.arange(int(.9 * SR)) / SR
    y = np.sin(2 * np.pi * (f * u + f * .05 * (1 - np.exp(-u / .03)))) * np.exp(-u / decay)
    return sk.reverb(np.tanh(1.6 * y) + noise * sk._burst(.9, .02, 180, 2600, 61, seed), .22, .8, 2600)


def pattern(sound, steps, level, end, bar=4):
    """A sound on the given steps of a bar, in beats, until `end`."""
    out = np.zeros((N, 2))
    for b in range(int(end / BEAT / bar) + 1):
        for s in steps:
            at = (b * bar + s) * BEAT
            if at < end - .01: sk._add(out, at, sound, level)
    return out * until(end)[:, None]


tone = lambda *parts: sum(a * np.sin(2 * np.pi * f * t + p) for f, a, p in parts)
pulse = .35 + .65 * np.exp(-((t / (BEAT / 2)) % 1) * 3.2)
tick = sk._modes(.09, [(2900, 1, .012), (4310, .5, .008), (1480, .4, .015)], attack=.0003)
layers = [  # in the order the misses take them
    pattern(sk._st(tick), [x / 4 for x in range(16)], .085, M[0]),
    pattern(drum(118, .16, .35, 1), [1.5, 2.5, 3.5, 3.75], .34, M[1]),
    sk._st(sk.eq(r.standard_normal(N), ("bp", 330, 5)) * pulse * until(M[2]) * .34),
    pattern(drum(86, .2, .5, 2), [1, 3], .5, M[3]),
    sk._st(tone((220.4, .5, 0), (221.3, .5, 1), (330.6, .25, 2)) * until(M[4]) * .085),
    sk._st(np.tanh(2.2 * tone((55, 1, 0), (110.2, .6, 1))) * pulse * until(M[5]) * .20),
    pattern(drum(68, .24, .2, 3), [0, .75, 2, 2.75], .5, M[6]),
    sk._st(tone((55, 1, 0), (82.6, .5, 1), (110.4, .45, 2), (165, .2, 0)) * env((0, 1), (M[6], 1), (T["grow"] + .5, .55), (T["hit"], 0), (D, 0)) * .11),
    pattern(sk._st(sk._kick(True)), [0, 1, 2, 3], .62, T["grow"]),
]
air = np.stack([sk.eq(r.standard_normal(N), ("hp", 90), ("lp", 620)) for _ in "LR"], 1) * .055
hiss = np.stack([sk.eq(r.standard_normal(N), ("hp", 1500), ("lp", 5200)) for _ in "LR"], 1) * .010
wind = (air + hiss) * ((.7 + .3 * np.sin(t * .9) * np.sin(t * .37 + 1)) * env((0, .6), (T["grow"], 1), (T["hit"], 2.4), (T["cut"], 2.4), (T["cut"] + .03, .8), (D, .7)))[:, None]


def knock(f, d, seed):
    """A ball against the lip: dull turf, then hard plastic."""
    y = sk._modes(.16, [(f, 1, .012), (f * 2.3, .5, .008), (f * .42, .9, .022)], attack=.0003)
    return sk.reverb(y + .5 * sk._burst(.16, .003, 500, 5000, 50, seed), .12) * d


slap = lambda seed: sk.reverb(sk._modes(.3, [(96, 1, .05), (190, .5, .03)], attack=.001) + .6 * sk._burst(.3, .02, 200, 1800, 52, seed), .2)  # a box goes dark
pans = [-.5, .5, -.5, -.5, .5, 0, 0, .5]
ev = [(m, slap(i), -9, pans[i]) for i, m in enumerate(M[:7])]
ev += [(M[2] + .02, knock(640, 1, 1), -8, -.5), (M[6], knock(700, 1, 4), -8, -.1), (M[7] + .17, knock(560, 1, 5), -8, .5), (M[6] + .36, knock(800, .6, 6), -10, 0)]
# the last putt
ROLL, ARC = T["lip"] - T["hit"], 3.75 * 3.62 / 16
roll = sk.eq(sk.ball_roll(ROLL + .1)[:, 0], ("lp", 1700)); roll *= np.linspace(.3, 1, len(roll)) ** 1.4
rim = sk.eq(sk.ball_roll(ARC + .1)[:, 0], ("hp", 300), ("lp", 3200)); rim *= np.hanning(len(rim))
away = sk.eq(sk.ball_roll(.9)[:, 0], ("lp", 1100)) * np.linspace(1, 0, int(.9 * SR)) ** 1.6
L = T["lip"]
ev += [(T["hit"], sk.reverb(sk.putt_tap(), .25, .7), -1, 0), (T["hit"] + .05, roll, -5, 0), (L, knock(640, 1, 1), -1, .25), (L + .02, rim, -5, 0),
       (L + .36, knock(820, .6, 2), -3, 0), (L + .62, knock(560, .8, 3), -2, -.25), (L + ARC, knock(480, .7, 4), -2, -.2), (L + ARC + .03, away, -8, -.1)]
ev += [(T["flip"], sk.reverb(sk._modes(.2, [(310, 1, .018), (620, .5, .01), (140, .9, .03)], attack=.0003), .1), 0, 0)]  # the number turns over
u = np.arange(int(.42 * SR)) / SR  # a cart backs up, far off
beep = sk.reverb(sk.eq(sk._fade((np.sin(2 * np.pi * 1120 * u) + .3 * np.sin(2 * np.pi * 2240 * u)) * 1., .004, .01), ("lp", 1700)), .45, 1.1, 1800)
ev += [(at, beep, -18, .35) for at in np.arange(T["cut"] + .5, D - 1.0, .9)]
info = {}
out = sk.mix(ev, sum(layers) + wind, D, target_lufs=-15, duck_db=2, info=info)
sk.write_wav(sys.argv[1] if len(sys.argv) > 1 else "mix.wav", out)
print(info)
for k in range(0, int(D), 1): print(k, round(float(20 * np.log10(np.sqrt((out[k * SR:(k + 1) * SR] ** 2).mean()) + 1e-9)), 1), end=" | ")
