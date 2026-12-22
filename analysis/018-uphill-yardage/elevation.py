"""Tool 018: uphill and downhill yardage. How much club for a target above or below the ball?

Contract: CONTRACT.md in this folder. The 004 ball flight model (flight, presets, launch, data) flies each club's
preset delivery, as 005's carry.preset_launch builds it, in standard air. One change of stop rule: the flight ends
where the ball comes down through the target's height, not launch height. Every change is MODELED (G1).

    carry_to(club, player, h_yd)  carry to where the ball comes down through h_yd, or None
    change_yd(club, player, h_yd) carry_to(h) - carry_to(0)
    shot(d_yd, h_yd, player)      the shortest club that reaches, its margin, and what the shot plays like
    table(player)                 the change by club at TABLE_H_YD

The 004 modules are imported read-only. Nothing here changes them or a constant.
"""

import math
import os
import sys
from functools import lru_cache

HERE = os.path.dirname(os.path.abspath(__file__))
FLIGHT_004 = os.path.normpath(os.path.join(HERE, "..", "004-ball-flight-laws"))
if FLIGHT_004 not in sys.path:
    sys.path.append(FLIGHT_004)

import data  # noqa: E402
import flight  # noqa: E402
import launch  # noqa: E402
import presets  # noqa: E402

YD = 0.9144  # metres per yard (exact)
FT_PER_YD = 3
MINUS = "\u2212"

PLAYERS = ("pga", "lpga", "amateur")
DEFAULT_PLAYER = "amateur"
D_YD = (50, 300)
H_FT = (-100, 100)
D_M = (45, 275)
H_M = (-30, 30)
DEFAULT_D_YD = 150
DEFAULT_H_FT = 30
DEFAULT_D_M = 137
DEFAULT_H_M = 9
D_BOX_YD = (45 / YD, 275 / YD)
H_BOX_YD = (-100 / 3, 100 / 3)
TABLE_H_YD = (-30, -20, -10, 10, 20, 30)
TABLE_H_M = (-30, -20, -10, 10, 20, 30)

CLUB_NAMES = {
    "driver": "Driver", "3w": "3 wood", "5w": "5 wood", "hybrid": "Hybrid", "3i": "3 iron", "4i": "4 iron",
    "5i": "5 iron", "6i": "6 iron", "7i": "7 iron", "8i": "8 iron", "9i": "9 iron", "pw": "PW",
}

# The integration runs on below the lowest target in the box, so one stored flight answers every height.
_Z_FLOOR_M = H_BOX_YD[0] * YD - 1.0


# ---------------------------------------------------------------- checks

def _num(name, x):
    if isinstance(x, bool) or not isinstance(x, (int, float)) or not math.isfinite(x):
        raise ValueError(f"{name} must be a finite number, got {x!r}")
    return float(x)


def _in_box(name, x, box):
    x = _num(name, x)
    if not box[0] <= x <= box[1]:
        raise ValueError(f"{name} must be within {box[0]:g} to {box[1]:g}, got {x!r}")
    return x


def _player(player):
    if not isinstance(player, str) or player not in PLAYERS:
        raise ValueError(f"player must be one of {PLAYERS}, got {player!r}")
    return player


def _club(club, player):
    if not isinstance(club, str) or club not in clubs(player):
        raise ValueError(f"club must be one of {clubs(player)}, got {club!r}")
    return club


def _unit(unit):
    if unit not in ("yd", "m"):
        raise ValueError(f"unit must be 'yd' or 'm', got {unit!r}")
    return unit


# ---------------------------------------------------------------- clubs

def clubs(player):
    """The player's clubs, longest first: 004's CLUBS, without the 3 iron for Tour women (S2 has none)."""
    _player(player)
    return tuple(c for c in presets.CLUBS if not (player == "lpga" and c == "3i"))


def club_name(club):
    if club not in CLUB_NAMES:
        raise ValueError(f"club must be one of {tuple(CLUB_NAMES)}, got {club!r}")
    return CLUB_NAMES[club]


# ---------------------------------------------------------------- the flight

def _launch(club, player):
    """005's carry.preset_launch: the preset delivery's launch, standard air."""
    p = presets.preset(club, player)
    return launch.deliver(p["club_speed"], p["attack"], p["path"], p["face"], p["dyn_loft"], p["club"],
                          spin_trim=p["spin_trim"])


@lru_cache(maxsize=None)
def _flat(club, player):
    """004's own flight to launch height, for the peak."""
    ln = _launch(club, player)
    return flight.simulate(ln.ball_speed_mph, ln.launch_deg, ln.launch_dir_deg, ln.spin_rpm, ln.spin_axis_deg)


@lru_cache(maxsize=None)
def _path(club, player, dt=0.01):
    """(x, z) in metres at every RK4 step from 004's start state until the ball falls below the box.

    The same start state, deriv and step as flight.simulate; only the stop differs. Stored as tuples."""
    ln = _launch(club, player)
    v0 = ln.ball_speed_mph * data.MPH_TO_MS
    gam = math.radians(ln.launch_deg)
    psi = math.radians(ln.launch_dir_deg)
    vhat = (math.cos(gam) * math.cos(psi), -math.cos(gam) * math.sin(psi), math.sin(gam))
    lhat = flight._lift_dir_launch(vhat, ln.spin_axis_deg)
    omega_hat = flight._cross(vhat, lhat)
    deriv = flight._make_deriv(flight.STANDARD, omega_hat, flight.DEFAULT_AERO)
    s = [0.0, 0.0, 0.0, v0 * vhat[0], v0 * vhat[1], v0 * vhat[2], ln.spin_rpm * data.RPM_TO_RADS]
    xs, zs = [s[0]], [s[2]]
    for _ in range(int(flight.MAX_FLIGHT_S / dt)):
        s = flight._rk4(deriv, s, dt)
        xs.append(s[0])
        zs.append(s[2])
        if s[2] < _Z_FLOOR_M:
            break
    else:
        raise RuntimeError("ball did not fall below the box")
    return tuple(xs), tuple(zs)


def carry_to(club, player, h_yd):
    """Carry, yd, to where the ball comes down through h_yd, or None when it never gets that high."""
    _player(player)
    _club(club, player)
    h = _in_box("h_yd", h_yd, H_BOX_YD)
    xs, zs = _path(club, player)
    H = h * data.YD_TO_M
    m2yd = 1.0 / data.YD_TO_M
    for i in range(len(zs) - 1):
        z0, z1 = zs[i], zs[i + 1]
        if z0 >= H > z1:
            f = (z0 - H) / (z0 - z1)
            return (xs[i] + f * (xs[i + 1] - xs[i])) * m2yd
        if z1 < z0 and z0 < H:  # descending, and no step so far reached H
            return None
    return None


def peak_yd(club, player):
    _player(player)
    _club(club, player)
    return _flat(club, player).max_height_yd


def change_yd(club, player, h_yd):
    c = carry_to(club, player, h_yd)
    return None if c is None else c - carry_to(club, player, 0)


def los_yd(d_yd, h_yd):
    return math.hypot(_num("d_yd", d_yd), _num("h_yd", h_yd))


def shot(d_yd, h_yd, player):
    d = _in_box("d_yd", d_yd, D_BOX_YD)
    h = _in_box("h_yd", h_yd, H_BOX_YD)
    _player(player)
    cs = clubs(player)
    carries = {c: carry_to(c, player, h) for c in cs}
    got = [c for c in cs if carries[c] is not None]
    reach = bool(got)
    fits = [c for c in got if carries[c] >= d]
    club = min(fits, key=lambda c: carries[c]) if fits else None
    beyond = reach and club is None
    ref = club if club is not None else (max(got, key=lambda c: carries[c]) if beyond else None)
    ch = None if ref is None else carries[ref] - carry_to(ref, player, 0)
    return {
        "reach": reach,
        "club": club,
        "carry_h": None if club is None else carries[club],
        "margin_yd": None if club is None else carries[club] - d,
        "beyond": beyond,
        "ref_club": ref,
        "change_yd": ch,
        "plays_like_yd": None if ch is None else d - ch,
        "per_yd": -ch / h if (h != 0 and ch is not None) else None,
        "max_peak_yd": max(peak_yd(c, player) for c in cs),
        "los_yd": math.hypot(d, h),
    }


def table(player):
    _player(player)
    return [{"club": c, "flat_yd": carry_to(c, player, 0), "peak_yd": peak_yd(c, player),
             "changes": [change_yd(c, player, h) for h in TABLE_H_YD]} for c in clubs(player)]


# ---------------------------------------------------------------- texts

def round_half_up(x, dp=0):
    x = _num("x", x)
    p = 10.0 ** dp
    k = math.floor(abs(x) * p + 0.5) / p
    return -k if x < 0 else k


def _whole(x):
    """Whole units, half up on the absolute value: (sign, magnitude) with sign 0 when it rounds to 0."""
    k = int(math.floor(abs(x) + 0.5))
    return (0 if k == 0 else (1 if x > 0 else -1)), k


def dist_text(yd, unit):
    yd = _num("yd", yd)
    _unit(unit)
    sign, k = _whole(yd if unit == "yd" else yd * YD)
    return f"{MINUS if sign < 0 else ''}{k} {unit}"


def change_text(change_yd, unit):
    """The plays-like change, -change_yd, signed: "+15 yd", "−9 yd", "0 m"."""
    c = _num("change_yd", change_yd)
    _unit(unit)
    sign, k = _whole(-c if unit == "yd" else -c * YD)
    return f"{'+' if sign > 0 else MINUS if sign < 0 else ''}{k} {unit}"


def height_text(h_yd, unit):
    h = _num("h_yd", h_yd)
    _unit(unit)
    sign, k = _whole(h * FT_PER_YD if unit == "yd" else h * YD)
    if sign == 0:
        return "level"
    return f"{k} {'ft' if unit == 'yd' else 'm'} {'up' if sign > 0 else 'down'}"
