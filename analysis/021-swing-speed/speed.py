"""Tool 021, swing speed gain calculator: driver club speed now and a gain in mph, the carry and total from the 004
ball flight model (amateur driver preset, MODELED, S8), the yards between them as the page prints them, and the
strokes per round those yards are worth on average (R&A/USGA value of distance, S16). Standard library plus the 004
modules, read only. See CONTRACT.md for the interface and SOURCES.md for every figure.

site/swing-speed/speed.js is the browser port; it reads the model through site/swing-speed/table.js, which export.py
writes from model() below. tests/parity.mjs replays export.py's fixture against it to 1e-9. Change one, change both.
"""

import math
import re
from urllib.parse import unquote

import flight
import presets

SPEED_MPH = (75, 125)   # decision 6: the 004 roll cap sets the total below 75 mph
GAIN_MPH = (1, 15)
TABLE_MPH = (75, 140)   # SPEED_MPH[1] + GAIN_MPH[1]
SMASH_RANGE = (1.30, 1.52)
KINDS = ("club", "ball")
UNITS = ("yd", "m")
DEFAULT_SPEED = 94      # S9 average man
DEFAULT_GAIN = 5
DEFAULT_SMASH = 1.44    # S9 average man
DEFAULT_KIND = "club"
DEFAULT_UNITS = "yd"
GAIN_PRESETS = (2, 5, 10)  # 2: S20 pooled controlled trials
STROKES_PER_YD_HOLE = {"amateur": 0.0070, "tour": 0.0050}  # S16, Game Golf (handicap controlled) and PGA TOUR rows
DRIVES_PER_ROUND = 14
TOUR_FROM_MPH = 110     # S9 men scratch or better
YD_M = 0.9144
MODEL_SOURCE = "analysis/004-ball-flight-laws (presets.preset('driver', 'amateur'), scale_speed, fly, flight.roll)"

# S9: TrackMan Combine, driver, in SOURCES.md order; S10: TrackMan 2023 Tour averages.
LADDER = (
    ("men-scratch", "Men scratch or better", 110, 161, "S9"),
    ("men-5", "Men 5 handicap", 101, 147, "S9"),
    ("men-10", "Men 10 handicap", 95, 138, "S9"),
    ("men-avg", "Men average (14.5)", 94, 133, "S9"),
    ("men-bogey", "Men bogey", 92, 131, "S9"),
    ("women-scratch", "Women scratch or better", 90, 131, "S9"),
    ("women-5", "Women 5 handicap", 87, 125, "S9"),
    ("women-10", "Women 10 handicap", 83, 119, "S9"),
    ("women-15", "Women 15 handicap", 79, 111, "S9"),
    ("pga", "PGA Tour", 115, 171, "S10"),
    ("lpga", "LPGA Tour", 96, 143, "S10"),
)


# ---------------------------------------------------------------- checks

def _real(x, name):
    if isinstance(x, bool) or not isinstance(x, (int, float)):
        raise ValueError(f"{name} must be a number, got {x!r}")
    if not math.isfinite(x):
        raise ValueError(f"{name} must be finite, got {x!r}")
    return x


def _whole(x, name, lo, hi):
    x = _real(x, name)
    if x != math.floor(x):
        raise ValueError(f"{name} must be a whole number, got {x!r}")
    x = int(x)
    if not lo <= x <= hi:
        raise ValueError(f"{name} {x} mph is outside {lo} to {hi} mph")
    return x


def _smash(s):
    s = _real(s, "smash")
    if not SMASH_RANGE[0] <= s <= SMASH_RANGE[1]:
        raise ValueError(f"smash {s!r} is outside {SMASH_RANGE[0]:.2f} to {SMASH_RANGE[1]:.2f}")
    return s


def _choice(v, allowed, name):
    if not isinstance(v, str) or v not in allowed:
        raise ValueError(f"unknown {name} {v!r}")
    return v


# ---------------------------------------------------------------- rounding

def _scaled(x, dp):
    """abs(x) rounded to 9 decimals, then half up to dp decimals, as a whole number of 10**-dp units.
    Integer arithmetic on the 9 decimal text, so speed.js gets the same digits."""
    whole, frac = f"{abs(x):.9f}".split(".")
    n = int(whole) * 10 ** 9 + int(frac)
    unit = 10 ** (9 - dp)
    return (n + unit // 2) // unit


def round_half_up(x, dp=0):
    """x rounded half up on its absolute value after rounding to 9 decimals, sign kept; an int when dp is 0."""
    x = _real(x, "x")
    if isinstance(dp, bool) or not isinstance(dp, int) or not 0 <= dp <= 9:
        raise ValueError(f"dp must be a whole number from 0 to 9, got {dp!r}")
    k = _scaled(x, dp)
    if dp == 0:
        return -k if x < 0 else k
    if k == 0:
        return 0.0
    v = k / 10 ** dp
    return -v if x < 0 else v


def _text1(x):
    """x half up to one decimal, as text: "2.0"."""
    k = _scaled(x, 1)
    return f"{k // 10}.{k % 10}"


# ---------------------------------------------------------------- the model

_CACHE = {}


def model(club_mph):
    """Carry and total in yards for the 004 amateur driver at a whole club speed in TABLE_MPH. MODELED (S8)."""
    cs = _whole(club_mph, "club speed", *TABLE_MPH)
    if cs not in _CACHE:
        _, f = presets.fly(presets.scale_speed(presets.preset("driver", "amateur"), float(cs)))
        _CACHE[cs] = (f.carry_yd, flight.roll(f))
    carry, total = _CACHE[cs]
    return {"carry_yd": carry, "total_yd": total}


def ball_from_club(club_mph, smash):
    """Ball speed in whole mph: club speed times smash, half up."""
    cs = _whole(club_mph, "club speed", *TABLE_MPH)
    return round_half_up(cs * _smash(smash))


def club_from_ball(ball_mph, smash):
    """Club speed in whole mph from a whole ball speed: ball over smash, half up; inside SPEED_MPH."""
    b = _real(ball_mph, "ball speed")
    if b != math.floor(b) or b < 0:
        raise ValueError(f"ball speed must be a whole number, got {ball_mph!r}")
    cs = round_half_up(b / _smash(smash))
    if not SPEED_MPH[0] <= cs <= SPEED_MPH[1]:
        raise ValueError(f"{int(b)} mph ball speed at smash {smash} is {cs} mph club speed, outside "
                         f"{SPEED_MPH[0]} to {SPEED_MPH[1]} mph")
    return cs


def ball_range(smash):
    """The whole ball speeds that convert to a club speed inside SPEED_MPH at this smash, as (lo, hi)."""
    s = _smash(smash)
    lo = math.floor(SPEED_MPH[0] * s) - 2
    while round_half_up(lo / s) < SPEED_MPH[0]:
        lo += 1
    hi = math.ceil(SPEED_MPH[1] * s) + 2
    while round_half_up(hi / s) > SPEED_MPH[1]:
        hi -= 1
    return lo, hi


def _dist(yd, units):
    return round_half_up(yd * YD_M) if units == "m" else round_half_up(yd)


def answer(speed, gain, smash=DEFAULT_SMASH, kind=DEFAULT_KIND, units=DEFAULT_UNITS):
    """The before and after, the gains as printed, yards per mph, strokes a round and the headline (CONTRACT.md)."""
    kind = _choice(kind, KINDS, "kind")
    units = _choice(units, UNITS, "units")
    s = _smash(smash)
    g = _whole(gain, "gain", *GAIN_MPH)
    if kind == "club":
        club_now = _whole(speed, "club speed", *SPEED_MPH)
        ball_now = ball_from_club(club_now, s)
        ball_after = ball_from_club(club_now + g, s)
    else:
        club_now = club_from_ball(speed, s)
        ball_now = int(speed)
        ball_after = round_half_up(ball_now + g * s)
    club_after = club_now + g
    now, after = model(club_now), model(club_after)
    carry_now, carry_after = _dist(now["carry_yd"], units), _dist(after["carry_yd"], units)
    total_now, total_after = _dist(now["total_yd"], units), _dist(after["total_yd"], units)
    carry_gain, total_gain = carry_after - carry_now, total_after - total_now
    total_gain_yd = round_half_up(after["total_yd"]) - round_half_up(now["total_yd"])
    per_round = {k: v * DRIVES_PER_ROUND for k, v in STROKES_PER_YD_HOLE.items()}
    strokes = _text1(total_gain_yd * per_round["amateur"])
    tour = _text1(total_gain_yd * per_round["tour"]) if club_now >= TOUR_FROM_MPH else None
    word = "stroke" if strokes == "1.0" else "strokes"
    return {
        "club_now": club_now, "club_after": club_after, "ball_now": ball_now, "ball_after": ball_after,
        "carry_now": carry_now, "carry_after": carry_after, "carry_gain": carry_gain,
        "total_now": total_now, "total_after": total_after, "total_gain": total_gain,
        "total_gain_yd": total_gain_yd,
        "per_mph_carry": _text1(carry_gain / g), "per_mph_total": _text1(total_gain / g),
        "strokes_round": strokes, "strokes_round_tour": tour,
        "headline": f"+{g} mph: about {total_gain} {units} longer, worth about {strokes} {word} a round",
    }


# ---------------------------------------------------------------- URL state

_DIGITS = re.compile(r"[0-9]+", re.ASCII)
_SMASH_TEXT = re.compile(r"[0-9]\.[0-9]{1,2}", re.ASCII)


def _decode(s):
    """One key or value as URLSearchParams decodes it: '+' is a space, then percent escapes as UTF-8."""
    return unquote(s.replace("+", " "), encoding="utf-8", errors="replace")


def _query(qs):
    """First value of each key, decoded the way URLSearchParams and parse_qsl decode it."""
    s = qs if isinstance(qs, str) else ""
    if s.startswith("?"):
        s = s[1:]
    out = {}
    for part in s.split("&"):
        if not part:
            continue
        k, _, v = part.partition("=")
        k = _decode(k)
        if k not in out:
            out[k] = _decode(v)
    return out


def _int(v):
    """A whole number from ASCII digits (leading zeros allowed), else None."""
    return int(v) if v is not None and _DIGITS.fullmatch(v) else None


def state_from_url(qs):
    """The page state from a query string. Never raises on a string: each key missing or not valid falls back to its
    default on its own. k, s and u read first; v is then checked against k and s (CONTRACT.md, URL rules)."""
    q = _query(qs)
    kind = q.get("k") if q.get("k") in KINDS else DEFAULT_KIND
    units = q.get("u") if q.get("u") in UNITS else DEFAULT_UNITS
    smash = DEFAULT_SMASH
    st = q.get("s")
    if st is not None and _SMASH_TEXT.fullmatch(st) and SMASH_RANGE[0] <= float(st) <= SMASH_RANGE[1]:
        smash = float(st)
    v = _int(q.get("v"))
    if kind == "club":
        speed = v if v is not None and SPEED_MPH[0] <= v <= SPEED_MPH[1] else DEFAULT_SPEED
    else:
        speed = round_half_up(DEFAULT_SPEED * smash)
        if v is not None and v <= 10 ** 6:  # a longer digit string is never a ball speed in range
            try:
                club_from_ball(v, smash)
                speed = v
            except ValueError:
                pass
    g = _int(q.get("g"))
    gain = g if g is not None and GAIN_MPH[0] <= g <= GAIN_MPH[1] else DEFAULT_GAIN
    return {"kind": kind, "units": units, "smash": smash, "speed": speed, "gain": gain}


def smash_text(smash):
    """Smash as the page and the share link print it: two decimals."""
    return f"{_scaled(_smash(smash), 2) // 100}.{_scaled(smash, 2) % 100:02d}"


def url_from_state(st):
    """The share link's query string: every input, in a fixed key order."""
    return f"k={st['kind']}&v={st['speed']}&g={st['gain']}&s={smash_text(st['smash'])}&u={st['units']}"
