"""Tool 014: how much shorter are range balls? The range ball converter.

Contract: CONTRACT.md. Sources: SOURCES.md (S-numbers below).

- ratios and band: premium carry / range carry from each test that prints both (S1, S2, S4); the band runs
  from the smallest to the largest ratio times the typed range carry (contract decision 3).
- S3 (robot, yard gaps only) is a fixed yard offset from the typed carry, outside the band (decision 2).
- convert: "screen converts: yes" wins and keeps the typed carry (S5 to S7); limited flight prints no number
  (S5, S10); otherwise the band (decision 5).
- flight_check and speed_alone fly the printed S1 and S2 launch rows through the 004 ball flight model,
  read only (MODELED).

The browser port is site/range-ball/rangeball.js; export.py writes the parity fixture.
"""

import math
import numbers

import flight  # analysis/004-ball-flight-laws, read only

# (id, source, group, club, premium carry yd, range carry yd, method, shots): S1, S2, S4
_TESTS = (
    ("S1-driver", "S1", "driver", "driver", 284, 254, "monitor", None),
    ("S2-driver", "S2", "driver", "driver", 298, 280, "monitor", None),
    ("S4-driver", "S4", "driver", "driver", 290.1, 284.2, "monitor", 10),
    ("S1-7i", "S1", "mid", "7i", 177, 165, "monitor", None),
    ("S2-6i", "S2", "mid", "6i", 190.75, 181.5, "monitor", None),
    ("S1-pw", "S1", "wedge", "pw", 132, 128, "monitor", None),
    ("S4-50", "S4", "wedge", "50", 128.1, 124.8, "monitor", 10),
)
_KEYS = ("id", "source", "group", "club", "premium_yd", "range_yd", "method", "shots")
TESTS = tuple(dict(zip(_KEYS, t)) for t in _TESTS)

OFFSETS = {"driver": 12, "mid": 8, "wedge": -4}  # S3: premium carry minus range carry, yd

# (source, club, ball, ball speed mph, launch deg, spin rpm, carry yd): S1 then S2, as printed
LAUNCH = (
    ("S1", "driver", "premium", 163, 13.1, 2239, 284),
    ("S1", "driver", "range", 154, 14.5, 3364, 254),
    ("S1", "7i", "premium", 124, 18.9, 6430, 177),
    ("S1", "7i", "range", 121, 21.1, 7495, 165),
    ("S1", "pw", "premium", 102, 24.4, 9129, 132),
    ("S1", "pw", "range", 101, 25.7, 10569, 128),
    ("S2", "driver", "premium", 168.7, 11.7, 2470, 298),
    ("S2", "driver", "range", 162.7, 10.23, 2628, 280),
    ("S2", "6i", "premium", 131.5, 15.83, 6347, 190.75),
    ("S2", "6i", "range", 126.5, 15.0, 6606, 181.5),
)

GROUPS = ("driver", "mid", "wedge")
BALLS = ("standard", "limited", "unsure")
CONVERTS = ("yes", "no", "unsure")
CARRY_INPUT = (30.0, 320.0)
DEFAULT_CARRY_YD = 165
DEFAULT_GROUP = "mid"
SPEED_DROP = 0.98  # S5: a limited flight ball has ball speed 2 percent or more lower
FLAG_PCT = 5.0
S1_CLUB = {"driver": "driver", "mid": "7i", "wedge": "pw"}  # the S1 row speed_alone flies per group


# ---------------------------------------------------------------- validation

def _key(x, allowed, name):
    if not isinstance(x, str) or x not in allowed:
        raise ValueError(f"{name} must be one of {allowed}, got {x!r}")
    return x


def _carry(c):
    if isinstance(c, bool) or not isinstance(c, numbers.Real):
        raise ValueError(f"carry must be a number, got {c!r}")
    c = float(c)
    if not math.isfinite(c):
        raise ValueError(f"carry must be finite, got {c!r}")
    if not CARRY_INPUT[0] <= c <= CARRY_INPUT[1]:
        raise ValueError(f"carry {c!r} is outside {CARRY_INPUT[0]} to {CARRY_INPUT[1]}")
    return c


# ---------------------------------------------------------------- model

def ratios(group):
    """Each ratio test in the group: premium carry / range carry, and the gap as a percent of premium carry."""
    g = _key(group, GROUPS, "group")
    return [{
        "id": t["id"], "source": t["source"], "club": t["club"],
        "ratio": t["premium_yd"] / t["range_yd"],
        "gap_pct": (t["premium_yd"] - t["range_yd"]) / t["premium_yd"] * 100,
    } for t in TESTS if t["group"] == g]


def band(group, carry):
    """The on-course carry band for a range carry: each ratio test's point, min to max, and the S3 marker."""
    rs = ratios(group)
    c = _carry(carry)
    points = [{"id": r["id"], "source": r["source"], "club": r["club"], "carry_yd": c * r["ratio"]} for r in rs]
    ys = [p["carry_yd"] for p in points]
    return {"lo_yd": min(ys), "hi_yd": max(ys), "n_tests": len(points), "points": points, "s3_yd": c + OFFSETS[group]}


def _disagree(group):
    off = OFFSETS[group]
    rs = [r["ratio"] for r in ratios(group)]
    return any(r > 1 for r in rs) and off < 0 or any(r < 1 for r in rs) and off > 0


def convert(group, carry, ball="unsure", converts="unsure"):
    """The page's answer: no correction when the screen converts, no number for limited flight, else the band."""
    b = band(group, carry)
    _key(ball, BALLS, "ball")
    _key(converts, CONVERTS, "converts")
    dis = _disagree(group)
    if converts == "yes":
        return {"state": "no_correction", "band": b, "course_yd": float(carry), "disagree": dis}
    if ball == "limited":
        return {"state": "limited", "band": None, "course_yd": None, "disagree": dis}
    return {"state": "band", "band": b, "course_yd": None, "disagree": dis}


def _fly(speed, launch, spin):
    return flight.simulate(speed, launch, 0.0, spin, 0.0).carry_yd


def flight_check():
    """Every printed S1 and S2 row flown through the 004 model from its own launch numbers (MODELED)."""
    out = []
    for source, club, ball, v, la, sp, carry in LAUNCH:
        m = _fly(v, la, sp)
        d = m - carry
        pct = d / carry * 100
        out.append({"source": source, "club": club, "ball": ball, "printed_yd": carry, "modeled_yd": m,
                    "diff_yd": d, "diff_pct": pct, "flagged": abs(pct) > FLAG_PCT})
    return out


def speed_alone(group):
    """The group's S1 premium row flown as printed and with ball speed x SPEED_DROP, all else held (MODELED)."""
    g = _key(group, GROUPS, "group")
    club = S1_CLUB[g]
    row = next(r for r in LAUNCH if r[0] == "S1" and r[1] == club and r[2] == "premium")
    base = _fly(row[3], row[4], row[5])
    slow = _fly(row[3] * SPEED_DROP, row[4], row[5])
    return {"club": club, "base_yd": base, "slow_yd": slow, "loss_yd": base - slow, "ratio": slow / base}
