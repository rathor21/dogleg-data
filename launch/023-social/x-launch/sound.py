"""The sound of a clip: python3 sound.py '<marks from film.mjs>' out.wav. All of it is synthesized in ../nye-story/soundkit.py."""
import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "nye-story"))
import soundkit as sk  # noqa: E402

SR = 48000
at = json.loads(sys.argv[1])
length, roll = at["end"], max(1, at["rest"] - at["hit"] - 0.6)


def cut(sound, seconds, fade=0.05):
    sound, n = sound[: int(seconds * SR)].copy(), int(fade * SR)
    sound[-n:] *= np.linspace(1, 0, n)[:, None]
    return sound


events = [
    (at["go"], sk.pop(), -10, 0),
    (at["pull"], cut(sk.rubber_stretch(1.2), 1.2), -16, 0.1),
    (at["hit"], sk.putt_tap(), 0, 0),
    (at["hit"] + 0.1, cut(sk.ball_roll(roll), roll), -14, 0),
    (at["rest"] - 0.5, sk.cup_drop(), 0, 0),
]
for k, (after, gain, pan) in enumerate([(0.35, -7, 0), (0.9, -12, -0.4), (1.4, -12, 0.4)]):
    t = at["rest"] + after
    events.append((t, sk.firework(4 + k)[: int((length - t) * SR)], gain, pan))
sk.write_wav(sys.argv[2], sk.mix(events, np.zeros((int(length * SR), 2)), length, info={}))
