"""The sound of the story, 24 s. `python3 mix.py [out.wav]`. Needs numpy and ffmpeg.
All of it is synthesized with ../nye-story/soundkit.py. The tune is original. The times match film.js."""
import pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent.parent / "nye-story"))
sys.dont_write_bytecode = True
import numpy as np, soundkit as sk

D, SR = 24, 48000
DROP, LAND = 16.55, 16.85
bed = np.zeros((D * SR, 2))
t = np.arange(D * SR) / SR
env = lambda *pts: np.interp(t, *zip(*pts))

# ---- the air above the hole: wind, then crickets, then morning birds. It all goes dull when the ball lands ----
open_ = env((0, 1), (LAND - .02, 1), (LAND + .05, .18), (D, .18))[:, None]
wind = sk.eq(np.random.default_rng(1).standard_normal((D * SR, 2)).T[0], ("hp", 180), ("lp", 900))
bed += sk._st(wind * (.6 + .4 * np.sin(t * 1.3) * np.sin(t * .47)) * .016) * open_
chirp = np.sin(2 * np.pi * 4300 * t) * (np.sin(2 * np.pi * 24 * t) > .1) * (np.sin(2 * np.pi * 1.6 * t) > .15)
bed += sk._st(sk.eq(chirp * env((0, 0), (12.1, 0), (12.6, 1), (13.7, 1), (14.3, 0), (D, 0)) * .022, ("bp", 4300, 2)), .35)
def bird(seed):
    r, n = np.random.default_rng(seed), int(.1 * SR); out = []
    for _ in range(r.integers(3, 6)):
        u = np.arange(n) / n; f = r.uniform(2600, 3600) + r.uniform(-900, 900) * u + 250 * np.sin(u * 18)
        out += [np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * u) ** 2, np.zeros(int(r.uniform(.02, .07) * SR))]
    return sk.reverb(np.concatenate(out), .35)

# ---- a small, patient tune: plucked bass on one, two soft plucks, a marimba on top. 3/4 time ----
BEAT = .41
def tune(start, bars, level=1.0):
    for b, (root, chord, mel) in enumerate(bars):
        at = start + b * 3 * BEAT
        sk._add(bed, at, sk._bass(sk.note(root), .5, .8), .16 * level)
        for k in (1, 2):
            for c in chord: sk._add(bed, at + k * BEAT, sk._pluck(sk.note(c), .3, .5), .050 * level, -.3)
        for beat, n in mel: sk._add(bed, at + beat * BEAT, sk._marimba(sk.note(n), .7, .7), .15 * level, .2)
F, C7, Bb = ("F2", ("A3", "C4")), ("C2", ("Bb3", "E4")), ("Bb1", ("D4", "F4"))
tune(.05, [(*F, [(0, "C5"), (1, "A4"), (2, "F4")]), (*F, [(0, "C5"), (2, "D5")]), (*C7, [(0, "Bb4"), (1, "G4"), (2, "E4")]),
           (*C7, [(0, "Bb4"), (2, "C5")]), (*F, [(0, "A4"), (1, "F4"), (2, "A4")]), (*Bb, [(0, "D5"), (1, "Bb4")])])
# nobody plays while four people stare into a hole. Then a lullaby
for at, n in [(12.25, "F5"), (12.66, "C5"), (13.07, "A4"), (13.48, "C5"), (13.89, "F4")]: sk._add(bed, at, sk.reverb(sk._bell(sk.note(n), 1.0), .5), .085, -.1)
tune(18.35, [(*Bb, [(0, "D5"), (1, "F5"), (2, "D5")]), (*C7, [(0, "E5"), (1, "G5"), (2, "Bb5")])], 1.1)
END = 18.35 + 6 * BEAT
for i, n in enumerate(["F4", "A4", "C5", "F5"]): sk._add(bed, END + .05 * i, sk.reverb(sk._marimba(sk.note(n), 1.4, .8), .4), .16, -.3 + .2 * i)
sk._add(bed, END, sk._bass(sk.note("F2"), 1.2, .8), .2)
for c in ("F3", "A3", "C4"): sk._add(bed, END, sk._padnote(sk.note(c), D - END - .4), .022)
for i, n in enumerate(["C5", "A4", "F4"]): sk._add(bed, 22.1 + i * BEAT, sk.reverb(sk._marimba(sk.note(n), 1.2, .5), .5), .09, .2)

def hum(f, d=.38, bend=-.12):
    """One golfer thinking: a closed-mouth hm."""
    u = np.arange(int(d * SR)) / (d * SR); ph = 2 * np.pi * np.cumsum(f * (1 + bend * u)) / SR
    y = sum(np.sin(k * ph) / k ** 1.3 for k in range(1, 14))
    return sk.reverb(sk.eq(y, ("lp", 620), ("bp", 330, .7)) * np.sin(np.pi * u ** .6) ** 1.2, .3)
def roll(d, lo=420):
    y = sk.eq(sk.ball_roll(d)[:, 0], ("lp", lo * 3)); return y * np.sin(np.pi * np.arange(len(y)) / len(y)) ** .8

ev = [(.95, sk.whoosh(.8, True), -13, .4), (1.0, sk.pop(), -14, 0),                                 # the flag leaves
      (1.75, sk.putt_tap(), -14, -.5), (2.05, roll(.85), -5, 0),                                      # close
      (4.0, sk.whoosh(.8, False), -9, 0),                                                            # over the top
      (5.5, sk.putt_tap(), -14, .5), (5.85, roll(2.3), -4, 0),                                        # around and out
      *[(6.34 + i * .115, sk.eq(sk.putt_tap()[:, 0], ("lp", 2600)), -15 + 3 * np.sin(i), .7 * np.cos(2.2 + i * .73)) for i in range(10)],
      *[(a + .12, hum(f), -18, p) for a, f, p in [(8.65, 118, .4), (8.95, 205, -.4), (9.2, 98, -.4), (9.4, 150, .4)]],
      *[(b, sk.pop(), -19, 0) for b in (9.93, 10.93, 11.1)],                                          # blinks
      (11.35, sk.whoosh(.55, False), -15, 0), (14.5, bird(3), -17, -.5), (15.2, bird(5), -20, .5),
      (14.35, roll(1.1), -8, .3), (15.95, bird(8), -18, -.3),
      (LAND, sk.cup_drop(), -2, 0), (LAND, sk.sub_hit(), -12, 0)]
info = {}
out = sk.mix(ev, bed, D, info=info)
sk.write_wav(sys.argv[1] if len(sys.argv) > 1 else "mix.wav", out)
print(info, sk.measure(out), len(out) / SR)
