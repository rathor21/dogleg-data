"""Tool 006: distance by handicap gapping chart. See CONTRACT.md.

    driver_speed(handicap, golfer)                    -> {mph, basis}
    bag_table(driver_mph, clubs=None, target_gap_yd=10) -> [{club, club_speed_mph, carry_yd, gap_yd, flag}]
    reference_carry(club, handicap, golfer)           -> {yd, band, source, ...} or None
    carry_by_handicap(club, handicap, golfer)         -> {yd, basis, source_id} or None

Driver club speed by handicap comes from TrackMan (S1 men, S2 women), straight
lines between the published points. Beyond the last published point the last
segment's line continues to handicap 30 and the value is MODELED.

TrackMan's "bogey" point (92 mph, S1) carries no handicap. BOGEY_HANDICAP_MEN
places it at 20, the R&A/USGA "Bogey Player" Handicap Index for men (S16).
Reading TrackMan's bogey golfer as the USGA bogey player is an ASSUMPTION,
disclosed on the page.

Every club's speed is the 004 amateur preset ladder scaled by driver speed / 94
(MODELED, no calibration fit: see CONTRACT.md decision 1). Carry is the 004
flight model at standard air. Measured carries (Shot Scope via Golf Monthly:
S4 men's 7-iron, S5 women's 7-iron, S6 PW, gender not stated) sit beside the
model and never replace it.

No edit to the 004 files: this module imports presets from
analysis/004-ball-flight-laws (conftest.py puts it on sys.path; _ensure_path
does the same for a direct import).
"""

import functools
import math
import os
import sys


def _ensure_path():
    here = os.path.dirname(os.path.abspath(__file__))
    model_004 = os.path.normpath(os.path.join(here, "..", "004-ball-flight-laws"))
    if model_004 not in sys.path:
        sys.path.insert(0, model_004)


_ensure_path()

import presets  # noqa: E402  (004 model)

GOLFERS = ("men", "women")

# S16: R&A/USGA Rules of Handicapping, "Bogey Player", Handicap Index about 20.0 for men.
BOGEY_HANDICAP_MEN = 20.0

# The 004 amateur preset driver speed (TrackMan Combine average golfer, 14.5 hcp, S1).
LADDER_DRIVER_MPH = 94.0

HANDICAP_RANGE = (0.0, 30.0)
DRIVER_MPH_RANGE = (60.0, 125.0)
TARGET_GAP_RANGE = (8.0, 15.0)
OVERLAP_YD = 6.0
HOLE_FACTOR = 1.5

# (handicap, driver club speed mph), TrackMan blog "What is club speed".
SPEED_POINTS = {
    "men": ((0.0, 110.0), (5.0, 101.0), (10.0, 95.0), (14.5, 94.0), (BOGEY_HANDICAP_MEN, 92.0)),  # S1, S16
    "women": ((0.0, 90.0), (5.0, 87.0), (10.0, 83.0), (15.0, 79.0)),  # S2
}
SPEED_SOURCE = {"men": "S1", "women": "S2"}

# Measured carry (yd) by handicap band, Shot Scope data as reported by Golf Monthly.
REFERENCES = {
    ("7i", "men"): {
        "source_id": "S4",
        "source": "Shot Scope via Golf Monthly (S4)",
        "note": "",
        "bands": {0: 178, 5: 164, 10: 161, 15: 154, 20: 146, 25: 132},
    },
    ("7i", "women"): {
        "source_id": "S5",
        "source": "Shot Scope via Golf Monthly (S5)",
        "note": "",
        "bands": {0: 149, 5: 138, 10: 126, 15: 119, 20: 107, 25: 103, 30: 98},
    },
    ("pw", "men"): {
        "source_id": "S6",
        "source": "Shot Scope via Golf Monthly (S6)",
        "note": "Gender not stated in the source. The 5 handicap value (126) sits below the 10 handicap value (127).",
        "bands": {0: 141, 5: 126, 10: 127, 15: 121, 20: 108, 25: 90},
    },
}


def _is_number(x):
    return isinstance(x, (int, float)) and not isinstance(x, bool)


def _check_handicap(handicap):
    lo, hi = HANDICAP_RANGE
    if not (_is_number(handicap) and math.isfinite(handicap) and lo <= handicap <= hi):
        raise ValueError(f"handicap must be a finite number within {lo:g} to {hi:g}, got {handicap!r}")


def _check_golfer(golfer):
    if golfer not in GOLFERS:
        raise ValueError(f"golfer must be one of {GOLFERS}, got {golfer!r}")


def driver_speed(handicap, golfer):
    """Driver club speed (mph) for a handicap and golfer group, with its basis:
    "measured" at a published point, "interpolated" between two, "modeled"
    beyond the last (the last segment's line continued)."""
    _check_handicap(handicap)
    _check_golfer(golfer)
    pts = SPEED_POINTS[golfer]
    for h, v in pts:
        if handicap == h:
            return {"mph": float(v), "basis": "measured"}
    for (h0, v0), (h1, v1) in zip(pts, pts[1:]):
        if h0 < handicap < h1:
            return {"mph": v0 + (v1 - v0) * (handicap - h0) / (h1 - h0), "basis": "interpolated"}
    (h0, v0), (h1, v1) = pts[-2], pts[-1]
    return {"mph": v0 + (v1 - v0) * (handicap - h0) / (h1 - h0), "basis": "modeled"}


@functools.lru_cache(maxsize=None)
def _ladder_preset(club):
    return presets.preset(club, "amateur")


def ladder():
    """The 004 amateur preset per club, the deliveries the bag table scales."""
    return {c: dict(_ladder_preset(c)) for c in presets.CLUBS}


def _check_bag(clubs):
    if clubs is None:
        return list(presets.CLUBS)
    clubs = list(clubs)
    if not clubs:
        raise ValueError("the bag must hold at least one club")
    seen = set()
    for c in clubs:
        if c not in presets.CLUBS:
            raise ValueError(f"club must be one of {presets.CLUBS}, got {c!r}")
        if c in seen:
            raise ValueError(f"club {c!r} appears twice in the bag")
        seen.add(c)
    return [c for c in presets.CLUBS if c in seen]


def flag_for(gap_yd, target_gap_yd):
    """"overlap" under 6 yd, "hole" over 1.5 x the target gap, else None."""
    if gap_yd is None:
        return None
    if gap_yd < OVERLAP_YD:
        return "overlap"
    if gap_yd > HOLE_FACTOR * target_gap_yd:
        return "hole"
    return None


def club_speed(club, driver_mph):
    return _ladder_preset(club)["club_speed"] * driver_mph / LADDER_DRIVER_MPH


def bag_table(driver_mph, clubs=None, target_gap_yd=10):
    """One row per club in the bag, longest first: club speed (the 004 amateur
    ladder scaled by driver_mph / 94), modeled carry at standard air, the gap to
    the next club in the bag (None for the last), and the gap flag."""
    lo, hi = DRIVER_MPH_RANGE
    if not (_is_number(driver_mph) and math.isfinite(driver_mph) and lo <= driver_mph <= hi):
        raise ValueError(f"driver_mph must be within {lo:g} to {hi:g} mph, got {driver_mph!r}")
    tlo, thi = TARGET_GAP_RANGE
    if not (_is_number(target_gap_yd) and math.isfinite(target_gap_yd) and tlo <= target_gap_yd <= thi):
        raise ValueError(f"target_gap_yd must be within {tlo:g} to {thi:g} yd, got {target_gap_yd!r}")
    bag = _check_bag(clubs)
    rows = []
    for c in bag:
        p = _ladder_preset(c)
        speed = club_speed(c, driver_mph)
        _, f = presets.fly(presets.scale_speed(p, speed))
        rows.append({"club": c, "club_speed_mph": speed, "carry_yd": f.carry_yd, "gap_yd": None, "flag": None})
    for a, b in zip(rows, rows[1:]):
        a["gap_yd"] = a["carry_yd"] - b["carry_yd"]
        a["flag"] = flag_for(a["gap_yd"], target_gap_yd)
    return rows


def reference_carry(club, handicap, golfer):
    """Shot Scope's measured carry for the club at the published band nearest the
    handicap (ties go to the lower handicap), or None where none is published."""
    if club not in presets.CLUBS:
        raise ValueError(f"club must be one of {presets.CLUBS}, got {club!r}")
    _check_handicap(handicap)
    _check_golfer(golfer)
    ref = REFERENCES.get((club, golfer))
    if ref is None:
        return None
    band = min(ref["bands"], key=lambda b: (abs(handicap - b), b))
    return {
        "yd": ref["bands"][band],
        "band": band,
        "source": ref["source"],
        "source_id": ref["source_id"],
        "note": ref["note"],
        "label": f"Shot Scope, {band} handicaps",
    }


def carry_by_handicap(club, handicap, golfer):
    """Shot Scope's carry as a line over handicap 0 to 30, with its basis:
    "measured" at a published band, "interpolated" between two, "modeled" past
    the last (the last segment's line continued). None where nothing is
    published. reference_carry() stays the nearest printed band."""
    if club not in presets.CLUBS:
        raise ValueError(f"club must be one of {presets.CLUBS}, got {club!r}")
    _check_handicap(handicap)
    _check_golfer(golfer)
    ref = REFERENCES.get((club, golfer))
    if ref is None:
        return None
    pts = sorted(ref["bands"].items())
    out = {"yd": None, "basis": "measured", "source_id": ref["source_id"]}
    for h, v in pts:
        if handicap == h:
            return {**out, "yd": float(v)}
    i = next((k for k in range(1, len(pts)) if handicap < pts[k][0]), None)
    (h0, v0), (h1, v1) = (pts[-2], pts[-1]) if i is None else (pts[i - 1], pts[i])
    return {**out, "yd": v0 + (v1 - v0) * (handicap - h0) / (h1 - h0),
            "basis": "modeled" if i is None else "interpolated"}
