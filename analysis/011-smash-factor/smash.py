"""Tool 011, smash factor check: a golfer's smash factor beside the TrackMan averages, priced in carry.

    smash_factor(club_speed, ball_speed)     ball speed over club speed
    ball_speed(club_speed, smash)            club speed times smash
    ladder(club, group)                      the benchmark rungs for a club (S1 driver, S5 Tour otherwise)
    shot(club, club_speed, smash)            the lab's center shot with the smash forced (decision 2)
    price(club, club_speed, ball_speed, g)   the user's shot and the carry each rung would buy
    strike_losses()                          the S19 robot losses beside the lab's off-center rule

The flight is the 004 lab's model, imported read only (presets, launch, flight). The forced smash
keeps the lab's launch angle, launch direction and spin axis, sets ball speed to club speed x smash
and scales spin by smash / lab smash (CONTRACT.md decision 2). See CONTRACT.md for the interface.
"""

import math

import flight
import launch
import presets

CLUBS = tuple(presets.CLUBS)
GROUPS = ("men", "women")
DEFAULT_CLUB = "driver"
DEFAULT_GROUP = "men"
DEFAULT_RUNG = "14.5"
DEFAULT_RUNG_BY_GROUP = {"men": "14.5", "women": "15"}

_S1 = "S1 (TrackMan Combine averages; sample size not published); speeds S2, S3"


def _rung(key, label, smash, cs, bs):
    return {"key": key, "label": label, "smash": smash, "club_speed_mph": cs, "ball_speed_mph": bs, "source": _S1}


# S1 smash, S2 club speed, S3 ball speed, scratch first.
RUNGS = {
    "men": [
        _rung("scratch", "Scratch or better", 1.49, 110, 161),
        _rung("5", "5 handicap", 1.45, 101, 147),
        _rung("10", "10 handicap", 1.45, 95, 138),
        _rung("14.5", "Average golfer (14.5)", 1.44, 94, 133),
        _rung("bogey", "Bogey golfer", 1.43, 92, 131),
    ],
    "women": [
        _rung("scratch", "Scratch or better", 1.46, 90, 131),
        _rung("5", "5 handicap", 1.45, 87, 125),
        _rung("10", "10 handicap", 1.44, 83, 119),
        _rung("15", "15 handicap", 1.41, 79, 111),
    ],
}

# S5, PGA Tour 2023 averages by club.
TOUR_SMASH = dict(zip(CLUBS, (1.49, 1.47, 1.47, 1.47, 1.46, 1.44, 1.41, 1.39, 1.34, 1.33, 1.29, 1.24)))
TOUR_SOURCE = "S5 (PGA Tour, TrackMan 2023 averages)"
TOUR_LABEL = "PGA Tour average"

CLUB_SPEED_MPH = (60.0, 130.0)
SMASH_INPUT = (1.0, 1.6)
SMASH_WARN_ABOVE = 1.50

# S19, R&A robot face mapping, modern 457 cc driver at 109 mph. Ball speed lost against center, mph.
ROBOT_CENTER_MPH = 158.4
ROBOT_CLUB_SPEED_MPH = 109.0
ROBOT_LOST_MPH = {
    ("toe", 12.7): -0.7,
    ("toe", 25.4): 2.5,
    ("heel", 12.7): 3.4,
    ("heel", 25.4): 10.7,
    ("high", 12.7): 4.5,
    ("low", 12.7): 3.0,
}

CT_LIMIT_US, CT_TOLERANCE_US = 239, 18  # S11
COR_LIMIT, COR_TOLERANCE = 0.822, 0.008  # S14
MPH_TO_MS = 0.44704


def _num(name, v, lo=None, hi=None):
    if isinstance(v, bool) or not isinstance(v, (int, float)) or not math.isfinite(v):
        raise ValueError(f"{name} must be a finite number, got {v!r}")
    if lo is not None and not (lo <= v <= hi):
        raise ValueError(f"{name} must be within {lo:g} to {hi:g}, got {v!r}")
    return float(v)


def _club(club):
    if not isinstance(club, str) or club not in CLUBS:
        raise ValueError(f"club must be one of {CLUBS}, got {club!r}")
    return club


def _group(group):
    if not isinstance(group, str) or group not in GROUPS:
        raise ValueError(f"group must be one of {GROUPS}, got {group!r}")
    return group


def smash_factor(club_speed, ball_speed):
    """Ball speed over club speed. ValueError outside the input box."""
    cs = _num("club_speed", club_speed, *CLUB_SPEED_MPH)
    bs = _num("ball_speed", ball_speed)
    if bs <= 0:
        raise ValueError(f"ball_speed must be positive, got {ball_speed!r}")
    s = bs / cs
    if not SMASH_INPUT[0] <= s <= SMASH_INPUT[1]:
        raise ValueError(f"smash factor {s:.4f} is outside {SMASH_INPUT[0]:g} to {SMASH_INPUT[1]:g}")
    return s


def ball_speed(club_speed, smash):
    """Club speed times smash."""
    cs = _num("club_speed", club_speed, *CLUB_SPEED_MPH)
    s = _num("smash", smash, *SMASH_INPUT)
    return cs * s


def ladder(club, group=DEFAULT_GROUP):
    """Benchmark rungs: the group's S1 rungs for the driver, one S5 Tour rung for any other club."""
    _club(club)
    _group(group)
    if club == "driver":
        return [{"key": r["key"], "label": r["label"], "smash": r["smash"], "source": r["source"]} for r in RUNGS[group]]
    return [{"key": "tour", "label": TOUR_LABEL, "smash": TOUR_SMASH[club], "source": TOUR_SOURCE}]


def _center(club, cs):
    p = presets.scale_speed(presets.preset(club, "amateur"), cs)
    return launch.deliver(cs, p["attack"], 0.0, 0.0, p["dyn_loft"], p["club"], spin_trim=p["spin_trim"])


def shot(club, club_speed, smash):
    """The lab's amateur center shot for this club at club_speed, with the smash forced to `smash`."""
    _club(club)
    cs = _num("club_speed", club_speed, *CLUB_SPEED_MPH)
    s = _num("smash", smash, *SMASH_INPUT)
    ln = _center(club, cs)
    k = s / ln.smash
    spin = ln.spin_rpm * k
    f = flight.simulate(cs * s, ln.launch_deg, ln.launch_dir_deg, spin, ln.spin_axis_deg)
    return {
        "carry_yd": f.carry_yd,
        "total_yd": flight.roll(f),
        "ball_speed_mph": cs * s,
        "launch_deg": ln.launch_deg,
        "spin_rpm": spin,
        "descent_deg": f.land_angle_deg,
        "lab_smash": ln.smash,
    }


def price(club, club_speed, ball_speed, group=DEFAULT_GROUP):
    """The user's modeled shot and, per rung, the ball speed and carry that rung's smash would give."""
    _club(club)
    _group(group)
    s = smash_factor(club_speed, ball_speed)
    cs = float(club_speed)
    bs = float(ball_speed)
    user = shot(club, cs, s)
    rungs = []
    for r in ladder(club, group):
        rs = shot(club, cs, r["smash"])
        rungs.append({
            "key": r["key"],
            "label": r["label"],
            "smash": r["smash"],
            "source": r["source"],
            "ball_speed_mph": cs * r["smash"],
            "ball_gain_mph": cs * r["smash"] - bs,
            "carry_yd": rs["carry_yd"],
            "total_yd": rs["total_yd"],
            "carry_gain_yd": rs["carry_yd"] - user["carry_yd"],
        })
    return {
        "smash": s,
        "user": user,
        "rungs": rungs,
        "amateur_benchmark": club == "driver",
        "above_published": s > SMASH_WARN_ABOVE,
    }


def strike_losses():
    """S19 robot losses (mph and percent of the center ball speed) and the lab's rule at the same distance."""
    out = []
    for (pos, mm), lost in ROBOT_LOST_MPH.items():
        out.append({
            "position": pos,
            "offset_mm": mm,
            "lost_mph": lost,
            "lost_pct": 100 * lost / ROBOT_CENTER_MPH,
            "lab_pct": 100 * (1 - launch.smash_strike_factor(mm, 0.0)),
        })
    return out
