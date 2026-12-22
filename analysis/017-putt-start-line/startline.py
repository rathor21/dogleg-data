"""Tool 017: why do I miss putts left or right? Putt start-line lab.

Contract: CONTRACT.md. Sources: SOURCES.md (S-numbers below).

- Start direction: 0.83 face plus 0.17 path (S1, S5), right positive, decision 1.
- Start spread: a normal spread of start angles, SD from four presets (S1, S10) or the reader's number, decision 2.
- Effective half width of the hole at the hole speed, from 012's capture speed (012 S6, here S17), decision 3.
- Make chance from start line alone: the share of starts inside the start tolerance atan(w / d).
- Miss at the hole for one putt at the mean start: d tan(start) past the effective edge.

The browser port is site/putt-start-line/startline.js; export.py writes the parity fixture.
"""

import math
import numbers

# S1, S5: face and path share of the start direction; S2 to S6 give 0.80 to 0.92. S1: impact point, deg per mm.
WF = 0.83
WF_RANGE = (0.80, 0.92)
IMPACT_DEG_PER_MM = 0.034

# 012 S1, S6, S9 and S16 here: hole radius, capture speed, Stimpmeter exit speed; one foot and one inch in metres
RH = 0.054
VC = 1.63
VS = 1.83
FT = 0.3048
IN = 0.0254

# Speed at the hole, m/s: dying, and firm (17 in past at stimp 10), 012 S6 (S17)
SPEEDS = {"dying": 0.0, "firm": 0.69}

# Start-direction spread presets, deg: (key, SD, source). S1 relative to the aim; S10 relative to the target.
PRESETS = (("tour", 0.39, "S1"), ("elite", 0.59, "S1"), ("hcp10", 0.81, "S1"), ("amateur", 0.87, "S10"))

LEN_M = (0.5, 6.1)
URL_M = (0.5, 6.0)
LEN_FT = (2, 20)
FACE = (-3.0, 3.0)
PATH = (-5.0, 5.0)
SD = (0.2, 2.0)
DEFAULT_FT = 10
DEFAULT_M = 3.0
DEFAULT_PRESET = "amateur"
DEFAULT_SPEED = "firm"
LADDER_M = (1, 2, 3, 4, 6)
LADDER_FT = (3, 6, 10, 15, 20)

# S3: robot table, largest start angle that still holes and the face angle at 92%, (ft, start deg, face deg)
S3_TOL = ((3, 2.80, 2.60), (4, 2.20, 2.02), (5, 1.90, 1.75), (6, 1.60, 1.47), (7, 1.40, 1.29),
          (8, 1.20, 1.10), (9, 1.00, 0.92), (10, 0.90, 0.83), (12, 0.75, 0.69))


# ---------------------------------------------------------------- checks

def _num(x, name):
    if isinstance(x, bool) or not isinstance(x, numbers.Real):
        raise ValueError(f"{name} must be a number, got {x!r}")
    x = float(x)
    if not math.isfinite(x):
        raise ValueError(f"{name} must be finite, got {x!r}")
    return x


def _in(x, box, name):
    x = _num(x, name)
    if not box[0] <= x <= box[1]:
        raise ValueError(f"{name} {x} outside {box[0]} to {box[1]}")
    return x


def _speed(speed):
    if not isinstance(speed, str) or speed not in SPEEDS:
        raise ValueError(f"speed must be one of {sorted(SPEEDS)}, got {speed!r}")
    return SPEEDS[speed]


def _erfc_tail(x):
    """0.5 erfc(x / sqrt 2): the upper tail of the standard normal past x."""
    return 0.5 * math.erfc(x / math.sqrt(2))


# ---------------------------------------------------------------- model

def start_deg(face, path):
    """Start direction, deg, right positive: WF face + (1 - WF) path."""
    face = _in(face, FACE, "face")
    path = _in(path, PATH, "path")
    return WF * face + (1 - WF) * path


def half_width_m(speed):
    """Effective half width of the hole at that speed, m: RH sqrt(1 - v / VC)."""
    return RH * math.sqrt(1 - _speed(speed) / VC)


def tol_deg(d, speed):
    """Largest start error that still drops, deg, for a putt of d m aimed at the hole centre."""
    d = _in(d, LEN_M, "d")
    return math.degrees(math.atan(half_width_m(speed) / d))


def p_make(d, mu, sd, speed):
    """Make chance from start line alone: Phi((t - mu) / sd) - Phi((-t - mu) / sd), t = tol_deg(d, speed).

    Worked on |mu| (the chance is symmetric in mu) and from the tails, so tiny chances keep their digits."""
    t = tol_deg(d, speed)
    mu = abs(_num(mu, "mu"))
    sd = _in(sd, SD, "sd")
    a = (t - mu) / sd  # upper edge, in SDs
    b = (t + mu) / sd  # lower edge, in SDs, mirrored
    if a <= 0:
        return _erfc_tail(-a) - _erfc_tail(b)
    return 1 - _erfc_tail(a) - _erfc_tail(b)


def make(d, face, path, sd, speed="firm"):
    """One putt: where it starts, the result at the hole on that start line, and the make chance. CONTRACT.md step 5."""
    d = _in(d, LEN_M, "d")
    face = _in(face, FACE, "face")
    path = _in(path, PATH, "path")
    sd = _in(sd, SD, "sd")
    w = half_width_m(speed)
    from_face = WF * face
    from_path = (1 - WF) * path
    start = start_deg(face, path)
    offset = d * math.tan(math.radians(start))
    drops = abs(offset) <= w
    return {
        "start": start,
        "from_face": from_face,
        "from_path": from_path,
        "w_m": w,
        "tol": tol_deg(d, speed),
        "offset_m": offset,
        "miss_m": max(0.0, abs(offset) - w),
        "drops": drops,
        "side": "right" if start > 0 else "left" if start < 0 else "centre",
        "p": p_make(d, start, sd, speed),
    }


# ---------------------------------------------------------------- texts

def round_half_up(x, dp):
    """x rounded half up on its absolute value to dp places, sign kept."""
    x = _num(x, "x")
    k = 10.0 ** dp
    r = math.floor(abs(x) * k + 0.5) / k
    return -r if x < 0 else r


def _units(x, dp):
    return int(math.floor(abs(x) * 10.0 ** dp + 0.5))


def deg_text(x):
    """'0.83 deg right', '0.17 deg left', or 'straight' when it rounds to 0.00."""
    x = _num(x, "x")
    k = _units(x, 2)
    if k == 0:
        return "straight"
    return f"{k // 100}.{k % 100:02d} deg {'right' if x > 0 else 'left'}"


def pct_text(p):
    """'62 in 100', 'more than 99 in 100', 'fewer than 1 in 100'."""
    p = _num(p, "p")
    if not 0 <= p <= 1:
        raise ValueError(f"p {p} outside 0 to 1")
    n = int(math.floor(100 * p + 0.5))
    if n >= 100:
        return "more than 99 in 100"
    if n <= 0:
        return "fewer than 1 in 100"
    return f"{n} in 100"


def miss_text(m, unit):
    """'1.7 cm' for unit 'm', '0.7 in' for unit 'ft', to one decimal, rounded half up."""
    m = _num(m, "m")
    if m < 0:
        raise ValueError(f"m {m} must not be negative")
    if unit == "m":
        k, u = _units(m * 100, 1), "cm"
    elif unit == "ft":
        k, u = _units(m / IN, 1), "in"
    else:
        raise ValueError(f"unit must be 'm' or 'ft', got {unit!r}")
    return f"{k // 10}.{k % 10} {u}"
