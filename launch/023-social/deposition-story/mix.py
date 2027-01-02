"""The sound of the story, 20 s. `python3 mix.py [out.wav]`. Needs numpy and ffmpeg. No music.
Evening air, one low note that stops when the ball misses, and the putt. All synthesized, with filters and the roll
from ../nye-story/soundkit.py. The times match film.js."""
import pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent.parent / "nye-story"))
sys.dont_write_bytecode = True
import numpy as np, soundkit as sk

D, SR = 20, 48000
HIT, LIP, MISS, AFTER, BLACK = 5.6, 7.914, 8.762, 10.1, 15.6
t, r = np.arange(D * SR) / SR, np.random.default_rng(18)
env = lambda *pts: np.interp(t, *zip(*pts))
air = np.stack([sk.eq(r.standard_normal(D * SR), ("hp", 90), ("lp", 520)) for _ in "LR"], 1)
hiss = np.stack([sk.eq(r.standard_normal(D * SR), ("hp", 1500), ("lp", 5200)) for _ in "LR"], 1)
gust = (.7 + .3 * np.sin(t * .9) * np.sin(t * .37 + 1))[:, None]
bed = (air * .060 + hiss * .010) * gust * env((0, 1), (BLACK, 1), (BLACK + .03, 0), (D, 0))[:, None]
# the low note: two strings a hair apart and their octaves, so a phone can play it. It climbs in level and stops dead
low = sum(a * np.sin(2 * np.pi * f * t + p) for f, a, p in [(55, 1, 0), (55.4, .9, 1), (110.3, .55, 2), (110.9, .5, 0), (164.6, .22, 1), (220.9, .16, 2), (331, .06, 0)])
rasp = sk.eq(r.standard_normal(D * SR), ("bp", 220, 6)) * .5
bed += sk._st((low * (.8 + .2 * np.sin(2 * np.pi * .4 * t)) + rasp) * env((0, .25), (HIT, .6), (LIP, 1), (MISS + .05, 1), (MISS + .09, 0), (D, 0)) * .105)

def knock(f, d, seed):
    """A ball against the lip: dull turf, then hard plastic."""
    y = sk._modes(.16, [(f, 1, .012), (f * 2.3, .5, .008), (f * .42, .9, .022)], attack=.0003)
    return sk.reverb(y + .5 * sk._burst(.16, .003, 500, 5000, 50, seed), .12) * d
roll = sk.eq(sk.ball_roll(LIP - HIT + .2)[:, 0], ("lp", 1500)); roll *= np.linspace(.25, 1, len(roll)) ** 1.5
rim = sk.eq(sk.ball_roll(MISS - LIP + .1)[:, 0], ("hp", 300), ("lp", 3200)) * np.hanning(int(round((MISS - LIP + .1) * SR)))
away = sk.eq(sk.ball_roll(1.5)[:, 0], ("lp", 1100)) * np.linspace(1, 0, int(1.5 * SR)) ** 1.6
ev = [(HIT, sk.reverb(sk.putt_tap(), .25, .7), -17, 0), (HIT + .05, roll, -14, 0), (LIP, knock(640, 1, 1), -15, .25), (LIP + .02, rim, -13, 0),
      (LIP + .33, knock(820, .6, 2), -17, 0), (LIP + .60, knock(560, .8, 3), -16, -.25), (MISS, knock(480, .7, 4), -16, -.3), (MISS + .03, away, -15, -.15)]
info = {}
out = sk.mix(ev, bed, D, target_lufs=-15, duck_db=0, info=info)
sk.write_wav(sys.argv[1] if len(sys.argv) > 1 else "mix.wav", out)
print(info, len(out) / SR)
