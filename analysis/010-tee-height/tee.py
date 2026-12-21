"""Tool 010, tee height lab: what a change of tee height does to a driver shot.

    shift(usual_in, new_in, set)                  tee change -> strike, attack, club speed change (S6)
    base_delivery(club_speed, attack)             the lab's amateur driver at this club speed
    tee_shot(club_speed, usual_in, new_in, ...)   one modeled shot at the new tee height
    compare(club_speed, usual_in, new_in, ...)    usual, new, strike lever only, attack lever only
    modeled_carry_per_inch(club_speed, usual_in)  carry lost per inch lowered, both levers
    in_tested_range(tee_in)                       inside the heights the sources cover
    rule_of_thumb_in(face_height_mm)              "half the ball above the crown" as a tee height

Tee height is measured from the ground to the BOTTOM of the ball (S2). Sensitivities per inch
come from R22-08 Tables 3, 5 and 6 (S6). The flight is the 004 lab's model, imported read only
(presets, chart, launch, flight). Club speed is held (CONTRACT.md decision 3): its slope is
reported by shift() and never applied. See CONTRACT.md for the interface and reference values.
"""

import math

import chart
import flight
import launch
import presets

BALL_RADIUS_IN = 0.84  # S2, R08 p.6
MM_PER_IN = 25.4
TEE_INPUT_IN = (0.25, 2.5)  # CONTRACT.md decision 5
TESTED_RANGE_IN = (0.6, 1.669)  # lowest robot height (S8) to highest US Open estimate (S4)
TEE_LENGTH_MAX_IN = 4.0  # S15
CLUB_SPEED_MPH = (60.0, 130.0)
ATTACK_DEG = (-5.0, 6.0)
STRIKE_UP_MM = (-10.0, 10.0)
FACE_HEIGHT_MM = (40.0, 71.12)  # 71.12 mm: sole to crown limit (S16)
DEFAULT_FACE_HEIGHT_MM = 53.0  # S17, R07 test driver
SHIFTED_STRIKE_MM = (-15.0, 15.0)  # the lab's strike_up domain
SHIFTED_ATTACK_DEG = (-10.0, 10.0)  # the lab's attack domain
LEVERS = ("both", "strike", "attack", "none")

DEFAULT_SET = "men_p1_all"

# S6, per inch of tee LOWERED; positive means the value falls when the tee drops.
SETS = {
    "men_p1_all": {
        "strike_mm_per_in": 4.2,  # stated, R08 p.13
        "attack_deg_per_in": (6 * 1.847 + 3 * 1.69) / 9,
        "club_speed_mph_per_in": (6 * 0.630 + 3 * -0.021) / 9,
        "carry_yd_per_in": (6 * 15.4 + 3 * 5.94) / 9,
        "total_yd_per_in": (6 * 6.57 + 3 * -1.39) / 9,
        "n": 9,
        "driver_only": False,
        "label": "Men Phase I, all 9 (driver; 6 of the 9 slopes include shots off turf)",
        "source": "R22-08 Table 3, p.17, 6:3 weighted mean; strike 4.2 mm stated on p.13 (S6)",
    },
    "men_p1_driver": {
        "strike_mm_per_in": 3.65,
        "attack_deg_per_in": 1.69,
        "club_speed_mph_per_in": -0.021,
        "carry_yd_per_in": 5.94,
        "total_yd_per_in": -1.39,
        "n": 3,
        "driver_only": True,
        "label": "Men Phase I, driver only, no turf shots (3 players)",
        "source": "R22-08 Table 3, p.17, no-turf group (S6)",
    },
    "men_p2": {
        "strike_mm_per_in": 2.2,
        "attack_deg_per_in": 1.78,
        "club_speed_mph_per_in": 0.58,
        "carry_yd_per_in": 12.8,
        "total_yd_per_in": 6.2,
        "n": 7,
        "driver_only": False,
        "label": "Men Phase II (7 players, driver and 3-wood mixed)",
        "source": "R22-08 Table 5, p.21 (S6)",
    },
    "women_p2": {
        "strike_mm_per_in": 1.6,
        "attack_deg_per_in": 1.8,
        "club_speed_mph_per_in": 1.3,
        "carry_yd_per_in": 27.2,
        "total_yd_per_in": 13.0,
        "n": 7,
        "driver_only": False,
        "label": "Women Phase II (7 players, driver and 3-wood mixed)",
        "source": "R22-08 Table 6, p.25 (S6)",
    },
}

_PRESET = presets.preset("driver", "amateur")


def _num(name, v, lo=None, hi=None):
    if isinstance(v, bool) or not isinstance(v, (int, float)) or not math.isfinite(v):
        raise ValueError(f"{name} must be a finite number, got {v!r}")
    if lo is not None and not (lo <= v <= hi):
        raise ValueError(f"{name} must be within {lo:g} to {hi:g}, got {v!r}")
    return float(v)


def _set(key):
    if not isinstance(key, str) or key not in SETS:
        raise ValueError(f"set must be one of {tuple(SETS)}, got {key!r}")
    return SETS[key]


def _loft_offset():
    return _PRESET["dyn_loft"] - chart.optimal_loft(_PRESET["club_speed"], _PRESET["attack"]).dyn_loft_deg


_OFFSET = _loft_offset()


def shift(usual_in, new_in, set=DEFAULT_SET):
    """Change in strike (mm), attack (deg) and club speed (mph) for a tee move. Lowering gives negatives."""
    u = _num("usual_in", usual_in, *TEE_INPUT_IN)
    n = _num("new_in", new_in, *TEE_INPUT_IN)
    s = _set(set)
    d = n - u
    return {
        "delta_in": d,
        "strike_mm": s["strike_mm_per_in"] * d,
        "attack_deg": s["attack_deg_per_in"] * d,
        "club_speed_mph": s["club_speed_mph_per_in"] * d,
    }


def _dyn_loft(cs, attack):
    return launch.clamp_loft(chart.optimal_loft(cs, attack).dyn_loft_deg + _OFFSET, attack)


def base_delivery(club_speed, attack=None):
    """The lab's amateur driver at club_speed, loft following the attack angle."""
    cs = _num("club_speed", club_speed, *CLUB_SPEED_MPH)
    a = _PRESET["attack"] if attack is None else _num("attack", attack, *ATTACK_DEG)
    return {"club_speed": cs, "attack": a, "dyn_loft": _dyn_loft(cs, a), "spin_trim": _PRESET["spin_trim"]}


def _fly(cs, attack, strike):
    dl = _dyn_loft(cs, attack)
    ln, f = presets.fly(_PRESET, club_speed=cs, attack=attack, dyn_loft=dl, strike_up=strike)
    return {
        "carry_yd": f.carry_yd,
        "total_yd": flight.roll(f),
        "ball_speed_mph": ln.ball_speed_mph,
        "launch_deg": ln.launch_deg,
        "spin_rpm": ln.spin_rpm,
        "descent_deg": f.land_angle_deg,
        "dyn_loft_deg": ln.dyn_loft_deg,
        "attack_deg": attack,
        "strike_mm": strike,
    }


def _inputs(club_speed, usual_in, new_in, attack, strike_up, set):
    b = base_delivery(club_speed, attack)
    up = _num("strike_up", strike_up, *STRIKE_UP_MM)
    s = shift(usual_in, new_in, set)
    return b, up, s


def _check_shifted(attack, strike):
    if not SHIFTED_ATTACK_DEG[0] <= attack <= SHIFTED_ATTACK_DEG[1]:
        raise ValueError(f"the tee change moves the attack angle to {attack:g} deg, outside the model's range")
    if not SHIFTED_STRIKE_MM[0] <= strike <= SHIFTED_STRIKE_MM[1]:
        raise ValueError(f"the tee change moves the strike to {strike:g} mm, outside the model's range")


def tee_shot(club_speed, usual_in, new_in, attack=None, strike_up=0.0, set=DEFAULT_SET, levers="both"):
    """One modeled shot at the new tee height. levers picks which shifts apply."""
    if not isinstance(levers, str) or levers not in LEVERS:
        raise ValueError(f"levers must be one of {LEVERS}, got {levers!r}")
    b, up, s = _inputs(club_speed, usual_in, new_in, attack, strike_up, set)
    a = b["attack"] + (s["attack_deg"] if levers in ("both", "attack") else 0.0)
    st = up + (s["strike_mm"] if levers in ("both", "strike") else 0.0)
    _check_shifted(b["attack"] + s["attack_deg"], up + s["strike_mm"])
    return _fly(b["club_speed"], a, st)


def compare(club_speed, usual_in, new_in, attack=None, strike_up=0.0, set=DEFAULT_SET):
    """Usual and new shots, each lever alone, and the carry split."""
    kw = {"attack": attack, "strike_up": strike_up, "set": set}
    usual = tee_shot(club_speed, usual_in, new_in, levers="none", **kw)
    new = tee_shot(club_speed, usual_in, new_in, levers="both", **kw)
    strike_only = tee_shot(club_speed, usual_in, new_in, levers="strike", **kw)
    attack_only = tee_shot(club_speed, usual_in, new_in, levers="attack", **kw)
    change = new["carry_yd"] - usual["carry_yd"]
    sp = strike_only["carry_yd"] - usual["carry_yd"]
    ap = attack_only["carry_yd"] - usual["carry_yd"]
    return {
        "usual": usual,
        "new": new,
        "strike_only": strike_only,
        "attack_only": attack_only,
        "carry_change_yd": change,
        "strike_part_yd": sp,
        "attack_part_yd": ap,
        "interaction_yd": change - sp - ap,
        "total_change_yd": new["total_yd"] - usual["total_yd"],
    }


def modeled_carry_per_inch(club_speed, usual_in, attack=None, strike_up=0.0, set=DEFAULT_SET):
    """Carry at usual + 0.5 in minus carry at usual - 0.5 in, both levers, from the usual delivery.
    The half-inch steps may leave the 0.25 to 2.5 in input band on purpose."""
    b = base_delivery(club_speed, attack)
    up = _num("strike_up", strike_up, *STRIKE_UP_MM)
    _num("usual_in", usual_in, *TEE_INPUT_IN)
    s = _set(set)
    ka, ks = s["attack_deg_per_in"], s["strike_mm_per_in"]
    hi_a, hi_s = b["attack"] + ka / 2, up + ks / 2
    lo_a, lo_s = b["attack"] - ka / 2, up - ks / 2
    _check_shifted(hi_a, hi_s)
    _check_shifted(lo_a, lo_s)
    return _fly(b["club_speed"], hi_a, hi_s)["carry_yd"] - _fly(b["club_speed"], lo_a, lo_s)["carry_yd"]


def in_tested_range(tee_in):
    """True inside 0.6 to 1.669 in: the lowest robot height (S8) to the highest US Open estimate (S4)."""
    h = _num("tee_in", tee_in)
    return TESTED_RANGE_IN[0] <= h <= TESTED_RANGE_IN[1]


def rule_of_thumb_in(face_height_mm=DEFAULT_FACE_HEIGHT_MM):
    """Half the ball above the crown (S18), as inches to the bottom of the ball.
    ASSUMED: soled, the crown top sits at the face height, so the ball's center sits at f."""
    f = _num("face_height_mm", face_height_mm, *FACE_HEIGHT_MM)
    return f / MM_PER_IN - BALL_RADIUS_IN
