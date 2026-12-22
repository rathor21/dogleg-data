"""Tool 013: what tees should I play? The tee picker.

Contract: CONTRACT.md. Sources: SOURCES.md (S-numbers below).

- band: the Tee It Forward chart (S1), linear between its 25 yd rows (MODELED), held at the 275 yd row above it.
- verdict and plan: in band, short or long; the pick is the set in the band nearest its middle, else the
  smallest gap; ties go to the shorter set (contract decision 4).
- roll_at and carry_from_total: the Longleaf roll table (S5), linear between columns (MODELED).
- default_par4: the set's length times 361 / 5,618 (S5's driver-plus-6-iron par 4 on its 5,618 yd course; MODELED).
- approach: the club from 3-metal to lob wedge whose S5 carry (percent of driver carry) is nearest the yards left.
- compare_sets: Course Handicap per set through tool 009's shots module (S10, 009 S1), read only.

The browser port is site/tee-picker/tees.js; export.py writes the parity fixture.
"""

import math
import numbers

import shots  # analysis/009-shots-received, read only

CHART = (
    (100, 2100, 2300), (125, 2800, 3000), (150, 3500, 3700), (175, 4400, 4600),
    (200, 5200, 5400), (225, 5800, 6000), (250, 6200, 6400), (275, 6700, 6900),
)  # S1: driver distance (yd), 18-hole length band (yd)
ROLL = ((100, 25), (125, 25), (150, 23), (175, 23), (200, 20), (225, 20), (250, 15), (275, 15))  # S5: carry, roll (yd)
CLUBS = (
    ("driver", 100), ("3w", 90), ("3h", 84), ("4i", 79), ("5i", 74), ("6i", 69), ("7i", 64),
    ("8i", 59), ("9i", 54), ("pw", 50), ("gw", 46), ("sw", 42), ("lw", 39),
)  # S5: club carry as a percent of driver carry, credited to TrackMan
RA_DRIVE_YD = {
    "men": {"u6": 239.2, "6-12": 219.8, "13-20": 200.0, "21+": 176.6},
    "women": {"u6": 196.7, "6-12": 177.5, "13-20": 155.0, "21-28": 141.5, "29+": 119.8},
}  # S7: R&A measured total drive by CONGU handicap band
DEFAULT_SETS = (("Tips", 6800), ("Back", 6000), ("Middle", 5200), ("Forward", 4400), ("Family", 3600))  # S4 lengths
DEFAULT_DRIVE_YD = 225
DRIVE_INPUT = (100.0, 300.0)
SET_YARDS = (1500.0, 8000.0)
PAR4_INPUT = (150.0, 600.0)
MAX_SETS = 6
PAR4_SCALE = 361 / 5618  # S5
ROW_EPS = 1e-9  # a drive this close to a chart row reads that row
TIE_YD = 1e-6  # pick ties within this go to the shorter set
CLUB_EPS = 1e-9  # club ties within this go to the longer club


# ---------------------------------------------------------------- validation

def _num(x, name):
    if isinstance(x, bool) or not isinstance(x, numbers.Real):
        raise ValueError(f"{name} must be a number, got {x!r}")
    x = float(x)
    if not math.isfinite(x):
        raise ValueError(f"{name} must be finite, got {x!r}")
    return x


def _in(x, rng, name):
    x = _num(x, name)
    if not rng[0] <= x <= rng[1]:
        raise ValueError(f"{name} {x!r} is outside {rng[0]} to {rng[1]}")
    return x


def _drive(d):
    return _in(d, DRIVE_INPUT, "drive")


# ---------------------------------------------------------------- model

def _lerp(x, x0, x1, a, b):
    return a + (x - x0) / (x1 - x0) * (b - a)


def band(drive):
    """S1 length band for a total drive: a row as printed, linear between rows, the 275 row above 275."""
    d = _drive(drive)
    top = CHART[-1]
    if d > top[0]:
        lo, hi, exact, clamped = float(top[1]), float(top[2]), True, "high"
    else:
        lo = hi = None
        exact, clamped = False, None
        for r in CHART:
            if abs(d - r[0]) <= ROW_EPS:
                lo, hi, exact = float(r[1]), float(r[2]), True
                break
        if lo is None:
            for r0, r1 in zip(CHART, CHART[1:]):
                if r0[0] < d < r1[0]:
                    lo = _lerp(d, r0[0], r1[0], r0[1], r1[1])
                    hi = _lerp(d, r0[0], r1[0], r0[2], r1[2])
                    break
    return {"drive_yd": d, "lo_yd": lo, "hi_yd": hi, "mid_yd": (lo + hi) / 2, "exact": exact, "clamped": clamped}


def verdict(yards, b):
    y = _num(yards, "set length")
    if y < b["lo_yd"]:
        return {"status": "short", "gap_yd": b["lo_yd"] - y}
    if y > b["hi_yd"]:
        return {"status": "long", "gap_yd": y - b["hi_yd"]}
    return {"status": "in", "gap_yd": 0.0}


def roll_at(carry):
    """S5 roll (yd) at a driver carry: linear between columns, 25 below 100 yd carry, 15 above 275."""
    c = _num(carry, "carry")
    if c <= ROLL[0][0]:
        return float(ROLL[0][1])
    if c >= ROLL[-1][0]:
        return float(ROLL[-1][1])
    for (c0, r0), (c1, r1) in zip(ROLL, ROLL[1:]):
        if c0 <= c <= c1:
            if c == c1:
                return float(r1)
            return _lerp(c, c0, c1, r0, r1)
    raise AssertionError("unreachable")


def carry_from_total(total):
    """The carry c with c + roll_at(c) == total. c + roll rises with c, so the answer is unique."""
    t = _drive(total)
    g = [(c, c + r) for c, r in ROLL]
    if t <= g[0][1]:
        return t - ROLL[0][1]
    if t >= g[-1][1]:
        return t - ROLL[-1][1]
    for (c0, t0), (c1, t1) in zip(g, g[1:]):
        if t0 <= t <= t1:
            if t == t1:
                return float(c1)
            return _lerp(t, t0, t1, c0, c1)
    raise AssertionError("unreachable")


def default_par4(yards):
    """The set's example par 4: its length times 361 / 5,618, to the yard, held inside PAR4_INPUT (MODELED)."""
    y = _in(yards, SET_YARDS, "set length")
    p = float(math.floor(y * 361 / 5618 + 0.5))
    return min(max(p, PAR4_INPUT[0]), PAR4_INPUT[1])


def approach(total, par4):
    """Yards left after the drive on a par 4, and the S5 club whose carry is nearest."""
    t = _drive(total)
    p = _in(par4, PAR4_INPUT, "par 4")
    carry = carry_from_total(t)
    left = p - t
    out = {"carry_yd": carry, "left_yd": left, "state": "club", "club": None, "club_carry_yd": None, "partial": False}
    if left <= 0:
        out["state"] = "reach"
        return out
    if left > CLUBS[1][1] / 100 * carry:
        out["state"] = "beyond"
        return out
    options = [(k, pct / 100 * carry) for k, pct in CLUBS[1:]]
    best = min(abs(c - left) for _, c in options)
    for k, c in options:
        if abs(c - left) <= best + CLUB_EPS:
            out["club"], out["club_carry_yd"] = k, c
            break
    out["partial"] = left < CLUBS[-1][1] / 100 * carry - CLUB_EPS
    return out


def _set(s, i):
    if isinstance(s, dict):
        if "name" not in s or "yards" not in s:
            raise ValueError(f"set {i} needs a name and yards")
        name, yards, par4 = s["name"], s["yards"], s.get("par4")
    elif isinstance(s, (tuple, list)) and len(s) in (2, 3):
        name, yards = s[0], s[1]
        par4 = s[2] if len(s) == 3 else None
    else:
        raise ValueError(f"set {i} must be a dict with name and yards")
    yards = _in(yards, SET_YARDS, "set length")
    if par4 is not None:
        par4 = _in(par4, PAR4_INPUT, "par 4")
    return name, yards, par4


def plan(drive, sets):
    """Band, verdict per set, example par 4 and approach per set, and the pick (an index into sets)."""
    b = band(drive)
    if isinstance(sets, (str, bytes, dict)) or not hasattr(sets, "__len__"):
        raise ValueError("sets must be a list")
    if not 1 <= len(sets) <= MAX_SETS:
        raise ValueError(f"need 1 to {MAX_SETS} sets, got {len(sets)}")
    rows = []
    for i, s in enumerate(sets):
        name, yards, par4 = _set(s, i)
        v = verdict(yards, b)
        p4 = par4 if par4 is not None else default_par4(yards)
        rows.append({
            "name": name, "yards": yards, "status": v["status"], "gap_yd": v["gap_yd"],
            "par4_yd": p4, "par4_default": par4 is None, "approach": approach(b["drive_yd"], p4),
        })
    ins = [i for i, r in enumerate(rows) if r["status"] == "in"]
    pool = ins if ins else list(range(len(rows)))

    def key(i):
        return abs(rows[i]["yards"] - b["mid_yd"]) if ins else rows[i]["gap_yd"]

    pick = pool[0]
    for i in pool[1:]:
        k, kb = key(i), key(pick)
        if k < kb - TIE_YD or (abs(k - kb) <= TIE_YD and rows[i]["yards"] < rows[pick]["yards"]):
            pick = i
    return {"band": b, "sets": rows, "pick": pick}


def drive_for_band(group, key):
    """S7 average total drive for a handicap band."""
    if not isinstance(group, str) or group not in RA_DRIVE_YD:
        raise ValueError(f"unknown group {group!r}")
    if not isinstance(key, str) or key not in RA_DRIVE_YD[group]:
        raise ValueError(f"unknown band {key!r} for {group}")
    return RA_DRIVE_YD[group][key]


def _tee(t, name):
    if not isinstance(t, dict) or not all(k in t for k in ("cr", "slope", "par")):
        raise ValueError(f"{name} needs cr, slope and par")
    return t


def compare_sets(index, a, b):
    """Course Handicap from two sets (009's formula and rounding) and the change from a to b."""
    a, b = _tee(a, "set a"), _tee(b, "set b")
    ch_a = shots.course_handicap(index, a["cr"], a["slope"], a["par"])
    ch_b = shots.course_handicap(index, b["cr"], b["slope"], b["par"])
    return {
        "ch_a": ch_a, "ch_b": ch_b,
        "ch_a_round": shots.round_handicap(ch_a), "ch_b_round": shots.round_handicap(ch_b),
        "change": ch_b - ch_a, "par_diff": b["par"] - a["par"],
    }
