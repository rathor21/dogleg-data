"""Tool 019, swing tempo trainer: the tone schedule, the ratio, frames to seconds, the steady beat, the ratio lock and
the URL state. Arithmetic only (SPEC.md "The model"); standard library only. See CONTRACT.md for the interface.

site/swing-tempo/tempo.js is the browser port. tests/parity.mjs replays export.py's fixture against it to 1e-9 s.
Change one, change both.
"""

import math
import re

FPS = 30
MODES = ("full", "putt")
DEFAULT_MODE = "full"
PRESET_KEYS = {"full": ("18-6", "21-7", "24-8", "27-9", "30-10"), "putt": ("sam",)}
DEFAULT_PRESET = {"full": "24-8", "putt": "sam"}
BACK_MS = (400, 2000)
DOWN_MS = (150, 800)
PAUSE_S = (2, 10)
DEFAULT_PAUSE_S = 4
SOUNDS = ("tones", "beat")
KINDS = ("takeaway", "top", "impact")

# S15: SAM PuttLab tour mean, n=99: 670 ms back, 317 ms from the top to impact.
SAM_MS = (670, 317)

_TOL_MS = 1e-6  # a time read in seconds may sit this far outside a range end, in ms, from float noise


# ---------------------------------------------------------------- checks

def _num(x, name="value"):
    """x as a float; ValueError for a boolean, a string, None or a value that is not finite."""
    if isinstance(x, bool) or not isinstance(x, (int, float)):
        raise ValueError(f"{name} must be a number, got {x!r}")
    x = float(x)
    if not math.isfinite(x):
        raise ValueError(f"{name} must be finite, got {x!r}")
    return x


def _in_ms(x, box, name):
    x = _num(x, name)
    if not box[0] - _TOL_MS <= x * 1000 <= box[1] + _TOL_MS:
        raise ValueError(f"{name} {x!r} s is outside {box[0]} to {box[1]} ms")
    return x


def _back(x):
    return _in_ms(x, BACK_MS, "backswing")


def _down(x):
    return _in_ms(x, DOWN_MS, "downswing")


def _pause(x):
    x = _num(x, "pause")
    if not PAUSE_S[0] <= x <= PAUSE_S[1]:
        raise ValueError(f"pause {x!r} s is outside {PAUSE_S[0]} to {PAUSE_S[1]} s")
    return x


def _count(n, name):
    if isinstance(n, bool) or not isinstance(n, (int, float)):
        raise ValueError(f"{name} must be a whole number, got {n!r}")
    if not math.isfinite(n) or n != math.floor(n) or n < 1:
        raise ValueError(f"{name} must be a whole number of at least 1, got {n!r}")
    return int(n)


# ---------------------------------------------------------------- rounding and texts

def _scaled(x, dp):
    """abs(x) rounded to 9 decimals, then half up to dp decimals, as a whole number of 10**-dp units.
    Exact integer arithmetic on the 9 decimal text, so tempo.js gets the same digits."""
    s = f"{abs(x):.9f}"
    whole, frac = s.split(".")
    n = int(whole) * 10 ** 9 + int(frac)
    unit = 10 ** (9 - dp)
    return (n + unit // 2) // unit


def round_half_up(x, dp=0):
    """x rounded half up on its absolute value after rounding to 9 decimals, sign kept. Never -0."""
    x = _num(x, "x")
    if isinstance(dp, bool) or not isinstance(dp, int) or not 0 <= dp <= 9:
        raise ValueError(f"dp must be a whole number from 0 to 9, got {dp!r}")
    k = _scaled(x, dp)
    if k == 0:
        return 0.0
    v = k / 10 ** dp
    return -v if x < 0 else v


def _fixed(x, dp):
    """The text of round_half_up(x, dp) with exactly dp decimals."""
    k = _scaled(x, dp)
    sign = "-" if x < 0 and k != 0 else ""
    if dp == 0:
        return f"{sign}{k}"
    p = 10 ** dp
    return f"{sign}{k // p}.{str(k % p).rjust(dp, '0')}"


def frames_to_s(frames, fps=FPS):
    frames = _num(frames, "frames")
    fps = _num(fps, "fps")
    if frames < 0 or fps <= 0:
        raise ValueError(f"frames must be 0 or more and fps above 0, got {frames!r}, {fps!r}")
    return frames / fps


def preset_frames(key):
    """(back_frames, down_frames) for a full swing key, None for sam."""
    if key == "sam":
        return None
    if key not in PRESET_KEYS["full"]:
        raise ValueError(f"unknown preset {key!r}")
    b, d = key.split("-")
    return int(b), int(d)


def preset_mode(key):
    for m in MODES:
        if key in PRESET_KEYS[m]:
            return m
    raise ValueError(f"unknown preset {key!r}")


def preset_times(key):
    if not isinstance(key, str):
        raise ValueError(f"unknown preset {key!r}")
    if key == "sam":
        return SAM_MS[0] / 1000, SAM_MS[1] / 1000
    b, d = preset_frames(key)
    return frames_to_s(b), frames_to_s(d)


def ratio(back_s, down_s):
    return _back(back_s) / _down(down_s)


def time_text(s):
    return f"{_fixed(_num(s, 'time'), 2)} s"


def ratio_text(back_s, down_s):
    return f"{_fixed(ratio(back_s, down_s), 1)} to 1"


def count_text(back_s, down_s):
    return f"{time_text(_back(back_s))} back, {time_text(_down(down_s))} down: {ratio_text(back_s, down_s)}"


# ---------------------------------------------------------------- schedules

def period_s(back_s, down_s, pause_s):
    return _back(back_s) + _down(down_s) + _pause(pause_s)


def schedule(back_s, down_s, pause_s, reps):
    """Three tones a rep: takeaway at k * period, top at + back_s, impact at + back_s + down_s."""
    b, d = _back(back_s), _down(down_s)
    period = period_s(b, d, pause_s)
    n = _count(reps, "reps")
    out = []
    for k in range(n):
        base = k * period
        out.append({"t": base, "kind": "takeaway", "rep": k})
        out.append({"t": base + b, "kind": "top", "rep": k})
        out.append({"t": base + b + d, "kind": "impact", "rep": k})
    return out


def beat(down_s):
    d = _down(down_s)
    bpm = 60 / d
    return {"beat_s": d, "bpm": bpm, "bpm_text": f"{_fixed(bpm, 0)} bpm"}


def beat_schedule(down_s, n):
    d = _down(down_s)
    return [k * d for k in range(_count(n, "n"))]


# ---------------------------------------------------------------- the ratio lock

def _ms(x):
    return int(round_half_up(x * 1000))


def _clamp(v, box):
    return min(box[1], max(box[0], v))


def locked_edit(which, value_s, back_s, down_s):
    """With the lock on, the edited time takes value_s (whole ms) and the other moves to hold back_s / down_s,
    rounded half up to whole ms. If the other would leave its range it stops at the range end and the edited time
    moves back to match (rounded, clamped). Returns (back_s, down_s) in whole ms."""
    if which not in ("back", "down"):
        raise ValueError(f"which must be 'back' or 'down', got {which!r}")
    b, d = _back(back_s), _down(down_s)
    r = b / d
    v = _ms(_num(value_s, "value"))
    own, other = (BACK_MS, DOWN_MS) if which == "back" else (DOWN_MS, BACK_MS)
    if not own[0] <= v <= own[1]:
        raise ValueError(f"{which} {value_s!r} s is outside {own[0]} to {own[1]} ms")
    o = int(round_half_up(v / r if which == "back" else v * r))
    if not other[0] <= o <= other[1]:
        o = _clamp(o, other)
        v = _clamp(int(round_half_up(o * r if which == "back" else o / r)), own)
    nb, nd = (v, o) if which == "back" else (o, v)
    return nb / 1000, nd / 1000


# ---------------------------------------------------------------- URL state

_WHOLE = re.compile(r"[0-9]{1,6}", re.ASCII)


def _query(qs):
    """First value of each key. No percent decoding: every value the page writes is plain ASCII."""
    s = qs if isinstance(qs, str) else ""
    if s.startswith("?"):
        s = s[1:]
    out = {}
    for part in s.split("&"):
        if not part:
            continue
        k, _, v = part.partition("=")
        if k not in out:
            out[k] = v
    return out


def _whole(v):
    if v is None or not _WHOLE.fullmatch(v):
        return None
    return int(v)


def state_from_url(qs):
    """The page state from a query string. Never raises; anything missing or not valid falls back to its default.
    Custom times need both b and d as whole ms inside their ranges, and then win over t."""
    q = _query(qs)
    mode = q.get("m") if q.get("m") in MODES else DEFAULT_MODE
    preset = q.get("t") if q.get("t") in PRESET_KEYS[mode] else DEFAULT_PRESET[mode]
    b, d = _whole(q.get("b")), _whole(q.get("d"))
    if b is not None and d is not None and BACK_MS[0] <= b <= BACK_MS[1] and DOWN_MS[0] <= d <= DOWN_MS[1]:
        preset = None
        back_s, down_s = b / 1000, d / 1000
    else:
        back_s, down_s = preset_times(preset)
    p = _whole(q.get("p"))
    pause = p if p is not None and PAUSE_S[0] <= p <= PAUSE_S[1] else DEFAULT_PAUSE_S
    return {
        "mode": mode,
        "preset": preset,
        "back_s": back_s,
        "down_s": down_s,
        "lock": q.get("l") != "0",
        "pause_s": pause,
        "sound": "beat" if q.get("s") == "beat" else "tones",
    }


def url_from_state(st):
    """The share link's query string: only what differs from the default, in a fixed key order."""
    parts = []
    if st["mode"] != DEFAULT_MODE:
        parts.append(f"m={st['mode']}")
    if st["preset"] is None:
        parts.append(f"b={_ms(st['back_s'])}")
        parts.append(f"d={_ms(st['down_s'])}")
    elif st["preset"] != DEFAULT_PRESET[st["mode"]]:
        parts.append(f"t={st['preset']}")
    if not st["lock"]:
        parts.append("l=0")
    if st["pause_s"] != DEFAULT_PAUSE_S:
        parts.append(f"p={st['pause_s']}")
    if st["sound"] == "beat":
        parts.append("s=beat")
    return "&".join(parts)
