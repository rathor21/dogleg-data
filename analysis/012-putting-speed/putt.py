"""Tool 012, putting speed lab: how hard should I hit a putt, and how far past the hole?

The model in CONTRACT.md, "Interface the tests import". SI units inside: metres, m/s, m/s^2.
Stimp in feet. Slope in percent grade, uphill positive. Closed form, no integration.

1. Level deceleration from the Stimpmeter (S1, S2, S4): a0 = VS^2 / (2 * FT * stimp), with the
   calculated exit speed VS = 1.83 m/s. rho_g = a0 / ((5/7) g).
2. Slope (S1 eq. 36): a = (5/7) g (rho_g cos(phi) + sin(phi)), phi = atan(grade / 100).
   a <= 0: the ball does not stop (S1 eq. 18).
3. Launch speed v0 = sqrt(2 a (d + r)); hole speed sqrt(2 a r).
4. Capture (S6, Penner's fit to Holmes): vc(delta) = 1.63 (1 - (delta / RH)^2); effective width
   2 RH sqrt(1 - v / 1.63). Held at 1.63 m/s on slopes (contract decision 3).
5. Same stroke on another green or grade: hold v0, roll-past v0^2 / (2 a) - d.

site/putting-speed/putt.js is the browser port; tests/parity.mjs checks it at 1e-9.
"""

import math

VS = 1.83  # m/s, Stimpmeter exit speed, calculated (S1, S2)
G = 9.81
FT = 0.3048
IN = 0.0254
VC0 = 1.63  # m/s, capture speed at center, flagstick out (S6, S7)
RH = 0.054  # m, hole radius (S6, S7, S9)
BALL_D_M = 0.04267  # S8
HOLE_D_M = 0.108  # S9

STIMP = (6.0, 14.0)
LENGTH_M = (0.3048, 18.288)
SLOPE_PCT = (-10.0, 10.0)
ROLL_M = (0.0, 2.4384)
OFFSET_M = (0.0, RH)
SPEED_MPS = (0.0, 10.0)

DEFAULTS = {"stimp": 10.0, "length_m": 3.048, "slope_pct": 0.0, "roll_m": 0.4318, "offset_m": 0.0}
LADDER_IN = (0, 6, 17, 18, 36, 72)
STROKE_STIMPS = (8.0, 10.0, 12.0)
SLOPE_PANEL_PCT = (-4.0, -2.0, 0.0, 2.0, 4.0)
HOLE_GRADE_GUIDE_PCT = 3.0  # S16

CLAIMS = [
    {"key": "pelz", "roll_m": 0.4318, "who": "Dave Pelz", "kind": "vendor claim",
     "source": "S10 (Pelz Golf, 17 in past the hole; no data shown)"},
    {"key": "broadie", "roll_m": 0.4572, "who": "Mark Broadie", "kind": "model assumption",
     "source": "S13 (Broadie's Tour model fixes the target at 1.5 ft past)"},
    {"key": "hyvarinen", "roll_m": 0.5, "who": "Martin Hyvärinen", "kind": "model output",
     "source": "S11 (3 m putt, stimp 10, 2% slope: 0.5 m past)"},
]

MPS_TO_MPH = 1 / 0.44704

_ROLL_FACTOR = 5 / 7


# ---------------------------------------------------------------- input checks

def _num(x, name, lo, hi):
    if isinstance(x, bool) or not isinstance(x, (int, float)):
        raise ValueError(f"{name} must be a number, got {x!r}")
    x = float(x)
    if not math.isfinite(x):
        raise ValueError(f"{name} must be finite, got {x!r}")
    if x < lo or x > hi:
        raise ValueError(f"{name} {x!r} is outside {lo} to {hi}")
    return x


def _stimp(s):
    return _num(s, "stimp", *STIMP)


def _slope(p):
    return _num(p, "slope_pct", *SLOPE_PCT)


def _length(d):
    return _num(d, "length_m", *LENGTH_M)


def _roll(r):
    return _num(r, "roll_m", *ROLL_M)


def _offset(o):
    return _num(o, "offset_m", *OFFSET_M)


def _speed(v, name):
    return _num(v, name, *SPEED_MPS)


# ---------------------------------------------------------------- deceleration

def decel_level(stimp):
    s = _stimp(stimp)
    return VS ** 2 / (2 * FT * s)


def rho_g(stimp):
    return decel_level(stimp) / (_ROLL_FACTOR * G)


def _decel(s, p):
    phi = math.atan(p / 100)
    return _ROLL_FACTOR * G * (rho_g(s) * math.cos(phi) + math.sin(phi))


def decel(stimp, slope_pct=0):
    s, p = _stimp(stimp), _slope(slope_pct)
    return _decel(s, p)


def stops(stimp, slope_pct=0):
    return decel(stimp, slope_pct) > 0


def no_stop_grade_pct(stimp):
    return 100 * rho_g(stimp)


def no_stop_slope_deg(stimp):
    return math.degrees(math.atan(rho_g(stimp)))


# ---------------------------------------------------------------- speeds

def launch_speed(stimp, length_m, roll_m, slope_pct=0):
    s, d, r, p = _stimp(stimp), _length(length_m), _roll(roll_m), _slope(slope_pct)
    a = _decel(s, p)
    if not a > 0:
        return None
    return math.sqrt(2 * a * (d + r))


def hole_speed(stimp, roll_m, slope_pct=0):
    s, r, p = _stimp(stimp), _roll(roll_m), _slope(slope_pct)
    a = _decel(s, p)
    if not a > 0:
        return None
    return math.sqrt(2 * a * r)


def capture_speed(offset_m=0):
    o = _offset(offset_m)
    return VC0 * (1 - (o / RH) ** 2)


def effective_width(v):
    v = _speed(v, "v")
    if v < VC0:
        return 2 * RH * math.sqrt(1 - v / VC0)
    return 0.0


def max_roll_past(stimp, slope_pct=0, offset_m=0):
    s, p = _stimp(stimp), _slope(slope_pct)
    vc = capture_speed(offset_m)
    a = _decel(s, p)
    if not a > 0:
        return None
    return vc ** 2 / (2 * a)


def roll_past(stimp, length_m, v0, slope_pct=0):
    s, d, p = _stimp(stimp), _length(length_m), _slope(slope_pct)
    v = _speed(v0, "v0")
    a = _decel(s, p)
    if not a > 0:
        return None
    return v ** 2 / (2 * a) - d


# ---------------------------------------------------------------- plan

def plan(stimp, length_m, roll_m, slope_pct=0, offset_m=0):
    s, d, r, p, o = _stimp(stimp), _length(length_m), _roll(roll_m), _slope(slope_pct), _offset(offset_m)
    vc = capture_speed(o)
    ok = stops(s, p)
    out = {
        "status": "ok" if ok else "no_stop",
        "decel": decel(s, p),
        "rho_g": rho_g(s),
        "no_stop_grade_pct": no_stop_grade_pct(s),
        "capture_speed": vc,
        "steep_hole": abs(p) > HOLE_GRADE_GUIDE_PCT,
    }
    if ok:
        v0 = launch_speed(s, d, r, p)
        vh = hole_speed(s, r, p)
        out.update({
            "launch_speed": v0,
            "hole_speed": vh,
            "max_roll_past_m": max_roll_past(s, p, o),
            "captured": vh <= vc,
            "effective_width_m": effective_width(vh),
        })
    else:
        v0 = None
        out.update({"launch_speed": None, "hole_speed": None, "max_roll_past_m": None, "captured": None,
                    "effective_width_m": None})

    ladder = []
    for k in LADDER_IN:
        rm = k * IN
        if ok:
            lv0 = launch_speed(s, d, rm, p)
            lvh = hole_speed(s, rm, p)
            ladder.append({"roll_in": k, "roll_m": rm, "launch_speed": lv0, "hole_speed": lvh,
                           "effective_width_m": effective_width(lvh), "captured": lvh <= vc})
        else:
            ladder.append({"roll_in": k, "roll_m": rm, "launch_speed": None, "hole_speed": None,
                           "effective_width_m": None, "captured": None})
    out["ladder"] = ladder

    same = []
    if ok:
        for gs in STROKE_STIMPS:
            same.append({"stimp": gs, "stops": stops(gs, p), "roll_past_m": roll_past(gs, d, v0, p)})
    out["same_stroke"] = same

    panel = []
    for gp in SLOPE_PANEL_PCT:
        panel.append({
            "slope_pct": gp,
            "stops": stops(s, gp),
            "launch_speed": launch_speed(s, d, r, gp),
            "hole_speed": hole_speed(s, r, gp),
            "same_stroke_roll_past_m": roll_past(s, d, v0, gp) if ok else None,
        })
    out["slope_panel"] = panel
    return out
