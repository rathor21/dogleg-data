"""Tool 008, where should I aim: the approach shot aim sandbox model.

Contract: analysis/008-aim-sandbox/CONTRACT.md ("Interface the tests import").
Sources: analysis/008-aim-sandbox/SOURCES.md (S1 to S9) and 003's source log
(docs/sources/003_Source_Log.md, Anchors 1, 2, 5, 8).

The dispersion and putting come from 003 (analysis/003-augusta-12/data.py and
model.py), imported, never copied:
  - the solid-strike core's yards-per-yard scale is data.solid_strike_sigma_iso_ft
    at 1 yd over model.FT_PER_YD (003 Anchor 1, rev 7 GIR-anchored mixture);
  - the depth/lateral split is model._anisotropy_split at the modeled ratio
    data.ANISOTROPY (003 Anchor 2);
  - the mishit tail is data.MISHIT_PCT and data.MISHIT_SHORT_FRAC;
  - putts on the green are model._green_strokes (003 Anchor 8);
  - a failed up-and-down costs data.MISSED_UP_AND_DOWN_STROKES (003 Anchor 5);
  - evaluate() is 003's score_for_oval method on a generic, user-drawn green.

New numbers in this file come from SOURCES.md: S6 (Arccos proximity by handicap,
60-80 and 100-120 yd), S7 (Arccos up-and-down by handicap, rough and bunker) and
S1 (Broadie 2008 direction SD, tee shots; display only).

Frame: yards, origin at the green's center, x positive to the golfer's right,
y positive long (away from the golfer).
"""

import math
import os
import sys
from functools import lru_cache

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
D003 = os.path.normpath(os.path.join(HERE, "..", "003-augusta-12"))
if D003 not in sys.path:
    sys.path.append(D003)

import data as d3  # noqa: E402  003's anchors
import model as m3  # noqa: E402  003's model

# ---------------------------------------------------------------- constants

HANDICAP_RANGE = (0, 30)
DISTANCE_RANGE_YD = (60, 220)
RATIO_DEFAULT = d3.ANISOTROPY["ratio"]
RATIO_RANGE = tuple(d3.ANISOTROPY["range"])
TOSSUP_STROKES = 0.05  # the 002/003 tossup margin (CONTRACT.md)
FAILED_UP_AND_DOWN_STROKES = d3.MISSED_UP_AND_DOWN_STROKES
VERDICT_N_GRID = 121
REGIONS = ("green", "rough", "bunker", "water")

TIERS = tuple(d3.TIERS)  # 0, 5, 10, 15, 20
FT_PER_YD = m3.FT_PER_YD
N_STD = 4.0  # grid half-width in SDs, 003 score_for_oval default

# S6: Arccos average proximity (ft), 60-80 yd / 100-120 yd, by handicap bracket.
S6_PROXIMITY_FT = {
    "0-5": (41.38, 48.82),
    "6-10": (45.20, 54.56),
    "11-15": (50.49, 61.85),
    "16-20": (55.21, 70.76),
    "20+": (62.43, 83.46),
}
# Handicap midpoint each bracket stands for (CONTRACT.md); "20+" taken at 25.
S6_MIDPOINT = {"0-5": 2.5, "6-10": 8.0, "11-15": 13.0, "16-20": 18.0, "20+": 25.0}
S6_REF_YD = 110.0      # the radial scale is 003's at and above this distance
S6_SHORT_YD = 70.0     # S6's 60-80 yd bracket midpoint, where the full S6 ratio applies
S6_SPAN_YD = S6_REF_YD - S6_SHORT_YD

# S7: Arccos up-and-down within 25 yd, (rough, bunker) fraction by handicap.
S7_UP_AND_DOWN = {0: (0.59, 0.39), 5: (0.46, 0.28), 10: (0.37, 0.21), 15: (0.29, 0.17), 20: (0.23, 0.13)}

# S1: Broadie (2008) Table 1, SD of direction on long tee shots, degrees, with the 18-hole score range.
S1_DIRECTION_SD_DEG = {"Am1": (5.4, "70-83"), "Am2": (6.4, "84-97"), "Am3": (8.1, "97-120")}

OVERRIDE_RANGE_YD = (1.0, 40.0)
WATER_EXTRA_RANGE = (0.0, 2.0)
GREEN_SIZE_RANGE_YD = (15.0, 45.0)
HAZARD_KINDS = ("water", "bunker")
HAZARD_SIDES = ("left", "right", "short", "long")
GAP_RANGE_YD = (0.0, 15.0)
HAZARD_WIDTH_RANGE_YD = (2.0, 60.0)
HAZARD_LENGTH_RANGE_YD = (5.0, 100.0)
MAX_HAZARDS = 3
SEARCH_MARGIN_YD = 10.0

# best_aim search (any method is allowed by the contract; the JS port runs the same one).
SEARCH_COARSE_STEP_YD = 2.0    # coarse aim lattice spacing, at most this
SEARCH_COARSE_N_GRID = 21      # integration grid for the coarse lattice
SEARCH_STARTS = 4              # n_grid leaders refined by the compass search
SEARCH_COARSE_STARTS = 2       # coarse-lattice leaders refined as well
SEARCH_BASIN_STROKES = 0.25    # coarse cells this close to the coarse best get rescored at n_grid
SEARCH_BASIN_MAX = 400         # at most this many cells, lowest first
SEARCH_MID_N_GRID = 41         # the basin is ranked at this cheaper grid first
SEARCH_RESCORE = 24            # the best this many mid-grid cells get rescored at n_grid
SEARCH_POLISH = 3              # last pass: a 0.5 yd lattice this many steps each way around the best
SEARCH_MIN_SEP_YD = 3.0        # leaders must sit this far apart
SEARCH_STEPS_YD = (1.0, 0.5, 0.25, 0.125)
SEARCH_EDGE_RESCORE = 6        # per box edge, the best this many mid-grid edge cells get rescored at n_grid
SEARCH_EDGE_GATE = 0.02        # an edge whose best rescored cell is this much worse than the best so far is skipped
SEARCH_EDGE_SLACK = 0.004      # rescored edge cells this close to the edge's best get a 0.5 yd scan along the edge
SEARCH_EDGE_SPAN_YD = 2.0      # the scan runs this far each way along the edge from each such cell

# Named pins on the page: fractions of width and depth.
PIN_FRACTION = 0.3

PRESETS = {
    "water-right-pin-right": {
        "width_yd": 30, "depth_yd": 28, "pin": (9, 0),
        "hazards": [{"kind": "water", "side": "right", "gap_yd": 3, "width_yd": 40, "length_yd": None}],
    },
    "water-left-pin-left": {
        "width_yd": 30, "depth_yd": 28, "pin": (-9, 0),
        "hazards": [{"kind": "water", "side": "left", "gap_yd": 3, "width_yd": 40, "length_yd": None}],
    },
    "bunker-short-pin-front": {
        "width_yd": 30, "depth_yd": 28, "pin": (0, -8.4),
        "hazards": [{"kind": "bunker", "side": "short", "gap_yd": 0, "width_yd": 6, "length_yd": 20}],
    },
    "long-narrow-water-short": {
        "width_yd": 18, "depth_yd": 40, "pin": (0, -12),
        "hazards": [{"kind": "water", "side": "short", "gap_yd": 5, "width_yd": 30, "length_yd": None}],
    },
    "open-green": {"width_yd": 30, "depth_yd": 28, "pin": (0, 0), "hazards": []},
}


# ---------------------------------------------------------------- validation

def _num(x, name, lo=None, hi=None):
    if isinstance(x, bool) or not isinstance(x, (int, float, np.integer, np.floating)):
        raise ValueError(f"{name} must be a number, got {x!r}")
    x = float(x)
    if not math.isfinite(x):
        raise ValueError(f"{name} must be finite, got {x!r}")
    if lo is not None and x < lo:
        raise ValueError(f"{name} must be at least {lo}, got {x}")
    if hi is not None and x > hi:
        raise ValueError(f"{name} must be at most {hi}, got {x}")
    return x


def _handicap(h):
    return _num(h, "handicap", *HANDICAP_RANGE)


def _distance(d):
    return _num(d, "distance_yd", *DISTANCE_RANGE_YD)


def _ratio(r):
    return _num(r, "ratio", *RATIO_RANGE)


def _n_grid(n):
    if isinstance(n, bool) or not isinstance(n, (int, np.integer)):
        raise ValueError(f"n_grid must be an integer, got {n!r}")
    if n < 11:
        raise ValueError(f"n_grid must be 11 or more, got {n}")
    return int(n)


def _override(o):
    if o is None:
        return None
    try:
        lat, dep = o
    except (TypeError, ValueError):
        raise ValueError(f"override must be (lateral_sd, depth_sd), got {o!r}")
    return (_num(lat, "override lateral SD", *OVERRIDE_RANGE_YD), _num(dep, "override depth SD", *OVERRIDE_RANGE_YD))


def _aim(a):
    try:
        x, y = a
    except (TypeError, ValueError):
        raise ValueError(f"aim must be (x, y), got {a!r}")
    return _num(x, "aim x"), _num(y, "aim y")


# ---------------------------------------------------------------- interpolation helpers

def _bracket(h):
    """(lo tier, hi tier, t) for 0 <= h <= 20; t = 0 at an exact tier."""
    for a, b in zip(TIERS, TIERS[1:]):
        if h <= b:
            return a, b, (h - a) / (b - a)
    return TIERS[-2], TIERS[-1], 1.0


def _kappa_tier(t):
    """Solid-strike core, yd of isotropic SD per yd of shot, at a 003 tier."""
    return d3.solid_strike_sigma_iso_ft(t, 1.0) / FT_PER_YD


def _kappa(h):
    if h > TIERS[-1]:
        k15, k20 = _kappa_tier(TIERS[-2]), _kappa_tier(TIERS[-1])
        return k20 + (k20 - k15) * (h - TIERS[-1]) / (TIERS[-1] - TIERS[-2])
    a, b, t = _bracket(h)
    if t == 0.0:
        return _kappa_tier(a)
    return (1.0 - t) * _kappa_tier(a) + t * _kappa_tier(b)


def _s6_ratio(h):
    """S6 60-80 over 100-120 yd proximity ratio, straight line between bracket midpoints, flat outside."""
    pts = sorted((S6_MIDPOINT[k], S6_PROXIMITY_FT[k][0] / S6_PROXIMITY_FT[k][1]) for k in S6_PROXIMITY_FT)
    if h <= pts[0][0]:
        return pts[0][1]
    if h >= pts[-1][0]:
        return pts[-1][1]
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        if h <= x1:
            t = (h - x0) / (x1 - x0)
            return y0 + t * (y1 - y0)
    return pts[-1][1]


def _p_mishit(h):
    if h >= TIERS[-1]:
        return d3.MISHIT_PCT[TIERS[-1]]
    a, b, t = _bracket(h)
    if t == 0.0:
        return d3.MISHIT_PCT[a]
    return (1.0 - t) * d3.MISHIT_PCT[a] + t * d3.MISHIT_PCT[b]


# ---------------------------------------------------------------- dispersion

def dispersion(handicap, distance_yd, ratio=RATIO_DEFAULT):
    """The golfer's approach dispersion at this distance (yd): the solid core's
    isotropic SD split into depth and lateral axes, plus the short mishit tail."""
    h, d, r = _handicap(handicap), _distance(distance_yd), _ratio(ratio)
    k = _kappa(h)
    if d >= S6_REF_YD:
        s_iso = k * d
    else:
        s_iso = k * S6_REF_YD * (1.0 - (1.0 - _s6_ratio(h)) * (S6_REF_YD - d) / S6_SPAN_YD)
    s_depth, s_lat = m3._anisotropy_split(s_iso, r)
    return {
        "sigma_iso_yd": s_iso,
        "sigma_depth_yd": s_depth,
        "sigma_lateral_yd": s_lat,
        "p_mishit": _p_mishit(h),
        "mishit_short_yd": d3.MISHIT_SHORT_FRAC * d,
        "radial_basis": "derived" if (h <= 10 and d >= S6_REF_YD) else "modeled",
    }


def broadie_lateral(handicap, distance_yd):
    """S1 second reading: Broadie's tee-shot direction SD turned into yards at this distance. Display only."""
    h, d = _handicap(handicap), _distance(distance_yd)
    band = "Am1" if h < 10 else ("Am2" if h < 20 else "Am3")
    deg, scores = S1_DIRECTION_SD_DEG[band]
    return {"band": band, "score_range": scores, "sigma_deg": deg, "lateral_yd": d * math.tan(math.radians(deg))}


# ---------------------------------------------------------------- pricing

def up_and_down(handicap):
    """S7 up-and-down rates (rough, bunker) with their basis."""
    h = _handicap(handicap)
    if h in S7_UP_AND_DOWN:
        r, b = S7_UP_AND_DOWN[h]
        return {"rough": r, "bunker": b, "basis": "measured"}
    if h > TIERS[-1]:
        (r15, b15), (r20, b20) = S7_UP_AND_DOWN[TIERS[-2]], S7_UP_AND_DOWN[TIERS[-1]]
        f = (h - TIERS[-1]) / (TIERS[-1] - TIERS[-2])
        return {"rough": max(0.0, r20 + (r20 - r15) * f), "bunker": max(0.0, b20 + (b20 - b15) * f), "basis": "modeled"}
    a, b, t = _bracket(h)
    (ra, ba), (rb, bb) = S7_UP_AND_DOWN[a], S7_UP_AND_DOWN[b]
    return {"rough": max(0.0, ra + t * (rb - ra)), "bunker": max(0.0, ba + t * (bb - ba)), "basis": "interpolated"}


def _miss_price(u):
    """Strokes to finish from a miss: up and down in two, or 003's failed up-and-down price."""
    return 2.0 * u + (1.0 - u) * FAILED_UP_AND_DOWN_STROKES


def _putt_tiers(h):
    """[(tier, weight)] for the putting tables: 003 tiers 0 to 20, the 20 tier above 20."""
    if h >= TIERS[-1]:
        return [(TIERS[-1], 1.0)]
    a, b, t = _bracket(h)
    if t == 0.0:
        return [(a, 1.0)]
    return [(a, 1.0 - t), (b, t)]


def expected_putts(handicap, distance_ft):
    """Expected putts from distance_ft (003 _green_strokes at the tiers, straight line between)."""
    h = _handicap(handicap)
    ft = _num(distance_ft, "distance_ft", 0.0)
    tw = _putt_tiers(h)
    if len(tw) == 1:
        return m3._green_strokes(tw[0][0], ft)
    (a, wa), (b, wb) = tw
    return wa * m3._green_strokes(a, ft) + wb * m3._green_strokes(b, ft)


@lru_cache(maxsize=None)
def _putt_curves(tier):
    """003's one-putt table for the tier and its Tour three-putt table, as (keys, values) arrays."""
    def arrays(table):
        keys = sorted(table)
        return np.array(keys, float), np.array([table[k] for k in keys], float)
    return arrays(d3.AMATEUR_MAKE_PCT_BY_BAND[tier]), arrays(d3.TOUR_THREE_PUTT_PCT_BY_FT)


def _green_strokes_vec(tier, ft):
    """003 model._green_strokes (putt_probabilities) on an array of distances in ft."""
    one, three = _putt_curves(tier)  # np.interp: straight line between keys, flat outside, as 003 model._lerp_table
    p1 = np.interp(ft, *one)
    shape = np.where(ft <= 5.0, 0.0, np.interp(ft, *three))
    p3_raw = shape * d3.AMATEUR_THREE_PUTT_SHAPE_SCALE[tier]
    p3 = np.minimum(p3_raw, np.maximum(0.0, 1.0 - p1))
    p2 = np.maximum(0.0, 1.0 - p1 - p3)
    return p1 + 2.0 * p2 + 3.0 * p3


def _putts_vec(h, ft):
    out = 0.0
    for t, w in _putt_tiers(h):
        out = out + w * _green_strokes_vec(t, ft)
    return out


# ---------------------------------------------------------------- geometry

def _on_green(w, d, x, y):
    return (x / (w / 2.0)) ** 2 + (y / (d / 2.0)) ** 2 <= 1.0


def make_hole(width_yd, depth_yd, pin, hazards=()):
    """A validated hole: an ellipse green (width on x, depth on y), a pin on it, up to 3 hazard bands."""
    w = _num(width_yd, "green width", *GREEN_SIZE_RANGE_YD)
    d = _num(depth_yd, "green depth", *GREEN_SIZE_RANGE_YD)
    px, py = _aim(pin)
    if not _on_green(w, d, px, py):
        raise ValueError(f"the pin {pin!r} is off the green")
    hazards = list(hazards or [])
    if len(hazards) > MAX_HAZARDS:
        raise ValueError(f"at most {MAX_HAZARDS} hazards, got {len(hazards)}")
    out = []
    for z in hazards:
        if not isinstance(z, dict):
            raise ValueError(f"a hazard must be a dict, got {z!r}")
        kind, side = z.get("kind"), z.get("side")
        if kind not in HAZARD_KINDS:
            raise ValueError(f"unknown hazard kind {kind!r}")
        if side not in HAZARD_SIDES:
            raise ValueError(f"unknown hazard side {side!r}")
        gap = _num(z.get("gap_yd"), "hazard gap", *GAP_RANGE_YD)
        width = _num(z.get("width_yd"), "hazard width", *HAZARD_WIDTH_RANGE_YD)
        length = z.get("length_yd")
        if length is not None:
            length = _num(length, "hazard length", *HAZARD_LENGTH_RANGE_YD)
        out.append({"kind": kind, "side": side, "gap_yd": gap, "width_yd": width, "length_yd": length})
    return {"width_yd": w, "depth_yd": d, "pin": (px, py), "hazards": out}


def _hazard_mask(z, w, d, x, y):
    """Where hazard z covers (x, y). Works on floats and arrays alike."""
    side, gap, width, length = z["side"], z["gap_yd"], z["width_yd"], z["length_yd"]
    if side in ("left", "right"):
        lo = w / 2.0 + gap
        hi = lo + width
        across = x if side == "right" else -x
        along = y
    else:
        lo = d / 2.0 + gap
        hi = lo + width
        across = y if side == "long" else -y
        along = x
    m = (across >= lo) & (across <= hi)
    if length is not None:
        m = m & (np.abs(along) <= length / 2.0)
    return m


def _region_codes(hole, x, y):
    """Region index into REGIONS for arrays x, y: water, then bunker, then green, then rough."""
    w, d = hole["width_yd"], hole["depth_yd"]
    code = np.ones(np.broadcast(x, y).shape, dtype=np.int8)  # rough
    code[_on_green(w, d, x, y)] = 0
    for kind, c in (("bunker", 2), ("water", 3)):
        for z in hole["hazards"]:
            if z["kind"] == kind:
                code[_hazard_mask(z, w, d, x, y)] = c
    return code


def region_at(hole, x, y):
    """The region a ball at (x, y) finishes in."""
    x, y = _num(x, "x"), _num(y, "y")
    return REGIONS[int(_region_codes(hole, np.array(x), np.array(y)))]


# ---------------------------------------------------------------- evaluation

def _components(h, d, ratio, override):
    """[(weight, sigma_lateral, sigma_depth, mean shift in y)] for the dispersion mixture."""
    if override is not None:
        lat, dep = override
        return [(1.0, lat, dep, 0.0)]
    g = dispersion(h, d, ratio)
    p = g["p_mishit"]
    comps = [(1.0 - p, g["sigma_lateral_yd"], g["sigma_depth_yd"], 0.0)]
    if p > 0.0:
        comps.append((p, g["sigma_lateral_yd"], g["sigma_depth_yd"], -g["mishit_short_yd"]))
    return comps


@lru_cache(maxsize=4096)  # a search scores one row or column of aims at a time, on the same axis
def _axis(mean, sd, n):
    pts = np.linspace(mean - N_STD * sd, mean + N_STD * sd, n)
    w = np.exp(-0.5 * ((pts - mean) / sd) ** 2)
    w = w / w.sum()
    pts.flags.writeable = w.flags.writeable = False  # every caller shares them
    return pts, w


def _evaluate(hole, h, comps, ax, ay, water_extra, n):
    """Core of evaluate() on validated inputs: 003's score_for_oval method on this hole."""
    u = up_and_down(h)
    rough = _miss_price(u["rough"])
    price = (None, rough, _miss_price(u["bunker"]), 1.0 + water_extra + rough)
    px, py = hole["pin"]
    probs = np.zeros(4)
    total = 0.0
    for cw, sl, sd, shift in comps:
        xs, wx = _axis(ax, sl, n)
        ys, wy = _axis(ay + shift, sd, n)
        X, Y = np.meshgrid(xs, ys)
        W = wy[:, None] * wx[None, :]
        code = _region_codes(hole, X, Y)
        cost = np.empty_like(X)
        on = code == 0
        cost[on] = _putts_vec(h, FT_PER_YD * np.hypot(X[on] - px, Y[on] - py))
        for c in (1, 2, 3):
            cost[code == c] = price[c]
        total += cw * float((W * cost).sum())
        for c in range(4):
            probs[c] += cw * float(W[code == c].sum())
    return {
        "expected": 1.0 + total,
        "p_green": float(probs[0]),
        "p_rough": float(probs[1]),
        "p_bunker": float(probs[2]),
        "p_water": float(probs[3]),
    }


def _check_hole(hole):
    return make_hole(hole["width_yd"], hole["depth_yd"], hole["pin"], hole.get("hazards", ()))


def evaluate(hole, handicap, distance_yd, aim, *, ratio=RATIO_DEFAULT, override=None, water_extra=0.0, n_grid=VERDICT_N_GRID):
    """Expected strokes to hole out and the region rates for one aim point."""
    hole = _check_hole(hole)
    h, d, r = _handicap(handicap), _distance(distance_yd), _ratio(ratio)
    ov = _override(override)
    we = _num(water_extra, "water_extra", *WATER_EXTRA_RANGE)
    n = _n_grid(n_grid)
    ax, ay = _aim(aim)
    return _evaluate(hole, h, _components(h, d, r, ov), ax, ay, we, n)


# ---------------------------------------------------------------- best aim

def _q(v):
    """Rank key for the search: expected strokes to 1e-12, so the Python and the JS port
    break near-ties the same way (they differ in the last bits of a float)."""
    return math.floor(v * 1e12 + 0.5)


def _lattice(half, step):
    k = int(math.ceil(half / step - 1e-9))
    return [half * (i - k) / k for i in range(2 * k + 1)]


def search_box(hole):
    return hole["width_yd"] / 2.0 + SEARCH_MARGIN_YD, hole["depth_yd"] / 2.0 + SEARCH_MARGIN_YD


def coarse_surface(hole, handicap, distance_yd, *, ratio=RATIO_DEFAULT, override=None, water_extra=0.0):
    """Expected strokes on the coarse aim lattice (the map's shading and the search's first pass).
    Returns (xs, ys, rows) with rows[j][i] the expected strokes at (xs[i], ys[j])."""
    hole = _check_hole(hole)
    h, d, r = _handicap(handicap), _distance(distance_yd), _ratio(ratio)
    comps = _components(h, d, r, _override(override))
    we = _num(water_extra, "water_extra", *WATER_EXTRA_RANGE)
    return _coarse(hole, h, comps, we)


def _coarse(hole, h, comps, we):
    bx, by = search_box(hole)
    xs, ys = _lattice(bx, SEARCH_COARSE_STEP_YD), _lattice(by, SEARCH_COARSE_STEP_YD)
    rows = [[_evaluate(hole, h, comps, x, y, we, SEARCH_COARSE_N_GRID)["expected"] for x in xs] for y in ys]
    return xs, ys, rows


def best_aim(hole, handicap, distance_yd, *, ratio=RATIO_DEFAULT, override=None, water_extra=0.0, n_grid=VERDICT_N_GRID):
    """The aim with the lowest expected strokes inside the box |x| <= W/2 + 10, |y| <= D/2 + 10.

    Method: a coarse lattice (about 2 yd, SEARCH_COARSE_N_GRID; its rows and columns include
    the box edges). Every lattice cell within SEARCH_BASIN_STROKES of the coarse best (at most
    SEARCH_BASIN_MAX, lowest first) is ranked at SEARCH_MID_N_GRID, and the best SEARCH_RESCORE
    of those are rescored at n_grid, since the n_grid surface ripples and its optimum can sit on
    the box edge. A compass search at n_grid then runs from the best SEARCH_STARTS rescored cells
    and the SEARCH_COARSE_STARTS coarse leaders (steps 1, 0.5, 0.25, 0.125 yd, clamped to the
    box). A 0.5 yd lattice of SEARCH_POLISH steps each way around the winner comes next. Then each
    box edge gets its own search: its basin cells ranked at SEARCH_MID_N_GRID and the best
    SEARCH_EDGE_RESCORE rescored at n_grid. An edge within SEARCH_EDGE_GATE of the best so far
    gets a 0.5 yd scan SEARCH_EDGE_SPAN_YD each way around every rescored cell within
    SEARCH_EDGE_SLACK of its best, then the compass along the edge, and the 0.5 yd lattice runs
    again around the best. The flag and the center (0, 0) are scored too and the best of all is
    returned."""
    hole = _check_hole(hole)
    h, d, r = _handicap(handicap), _distance(distance_yd), _ratio(ratio)
    comps = _components(h, d, r, _override(override))
    we = _num(water_extra, "water_extra", *WATER_EXTRA_RANGE)
    n = _n_grid(n_grid)
    bx, by = search_box(hole)

    memo = {}

    def f(x, y):
        key = (x, y)
        if key not in memo:
            memo[key] = _evaluate(hole, h, comps, x, y, we, n)["expected"]
        return memo[key]

    xs, ys, rows = _coarse(hole, h, comps, we)
    cells = sorted(((_q(rows[j][i]), j, i) for j in range(len(ys)) for i in range(len(xs))))
    cut = _q(rows[cells[0][1]][cells[0][2]] + SEARCH_BASIN_STROKES)
    basin = [(xs[i], ys[j]) for k, j, i in cells[:SEARCH_BASIN_MAX] if k <= cut]
    # Rank the basin at the cheaper mid grid, then rescore its leaders at n_grid.
    mid = sorted((_q(_evaluate(hole, h, comps, x, y, we, SEARCH_MID_N_GRID)["expected"]), k, x, y) for k, (x, y) in enumerate(basin))
    ranked = sorted((_q(f(x, y)), k, x, y) for _, k, x, y in mid[:SEARCH_RESCORE])
    def leaders(points, count):
        out = []
        for p in points:
            if all(math.hypot(p[0] - q[0], p[1] - q[1]) >= SEARCH_MIN_SEP_YD for q in out):
                out.append(p)
            if len(out) == count:
                break
        return out

    # Leaders at n_grid first, then the coarse lattice's own leaders, so the search never
    # does worse than refining the coarse surface alone.
    starts = leaders([(x, y) for _, _, x, y in ranked], SEARCH_STARTS)
    for p in leaders([(xs[i], ys[j]) for _, j, i in cells], SEARCH_COARSE_STARTS):
        if p not in starts:
            starts.append(p)

    def clamp(v, lim):
        return -lim if v < -lim else (lim if v > lim else v)

    best = None
    for sx, sy in starts:
        cx, cy = sx, sy
        cv = f(cx, cy)
        for step in SEARCH_STEPS_YD:
            while True:
                nb = None
                for dx, dy in ((step, 0.0), (-step, 0.0), (0.0, step), (0.0, -step)):
                    qx, qy = clamp(cx + dx, bx), clamp(cy + dy, by)
                    if (qx, qy) == (cx, cy):
                        continue
                    v = f(qx, qy)
                    if _q(v) < _q(cv) and (nb is None or _q(v) < _q(nb[0])):
                        nb = (v, qx, qy)
                if nb is None:
                    break
                cv, cx, cy = nb
        if best is None or _q(cv) < _q(best[0]):
            best = (cv, cx, cy)

    # The n_grid surface ripples at the 0.5 yd scale and a compass step can stall on a ripple,
    # so a 0.5 yd lattice around the best gets the last word.
    def polish(best):
        _, bx0, by0 = best
        for j in range(-SEARCH_POLISH, SEARCH_POLISH + 1):
            for i in range(-SEARCH_POLISH, SEARCH_POLISH + 1):
                qx, qy = clamp(bx0 + i * 0.5, bx), clamp(by0 + j * 0.5, by)
                v = f(qx, qy)
                if _q(v) < _q(best[0]):
                    best = (v, qx, qy)
        return best

    best = polish(best)

    # The optimum can sit on the box edge by a few thousandths, where the interior search above
    # stops short of it. Search each edge (left, right, short, long) on its own: rank the coarse
    # basin's edge cells at the mid grid and rescore the best at n_grid. The edge surface ripples
    # at the 0.5 yd scale, so a 0.5 yd scan along the edge around every strong cell comes next,
    # then the compass along the edge. The fixed coordinate stays exactly on the edge.
    nx, ny = len(xs) - 1, len(ys) - 1
    edges = (  # (point on the edge at t along it, the edge's coarse cells as (j, i, t), half length)
        (lambda t: (-bx, t), [(j, 0, ys[j]) for j in range(ny + 1)], by),
        (lambda t: (bx, t), [(j, nx, ys[j]) for j in range(ny + 1)], by),
        (lambda t: (t, -by), [(0, i, xs[i]) for i in range(nx + 1)], bx),
        (lambda t: (t, by), [(ny, i, xs[i]) for i in range(nx + 1)], bx),
    )
    for pt, edge_cells, lim in edges:
        cand = [(t, k) for k, (j, i, t) in enumerate(edge_cells) if _q(rows[j][i]) <= cut]
        if not cand:
            continue
        emid = sorted((_q(_evaluate(hole, h, comps, *pt(t), we, SEARCH_MID_N_GRID)["expected"]), k, t) for t, k in cand)
        eranked = sorted((_q(f(*pt(t))), k, t) for _, k, t in emid[:SEARCH_EDGE_RESCORE])
        e0 = f(*pt(eranked[0][2]))
        if _q(e0) >= _q(best[0] + SEARCH_EDGE_GATE):
            continue
        ev, et = e0, eranked[0][2]
        for kq, _, c in eranked:
            if kq > _q(e0 + SEARCH_EDGE_SLACK):
                break
            for k in range(math.ceil((c - SEARCH_EDGE_SPAN_YD) / 0.5), math.floor((c + SEARCH_EDGE_SPAN_YD) / 0.5) + 1):
                qt = clamp(k * 0.5, lim)
                v = f(*pt(qt))
                if _q(v) < _q(ev):
                    ev, et = v, qt
        for step in SEARCH_STEPS_YD:
            while True:
                nb = None
                for dt in (step, -step):
                    qt = clamp(et + dt, lim)
                    if qt == et:
                        continue
                    v = f(*pt(qt))
                    if _q(v) < _q(ev) and (nb is None or _q(v) < _q(nb[0])):
                        nb = (v, qt)
                if nb is None:
                    break
                ev, et = nb
        if _q(ev) < _q(best[0]):
            best = (ev, *pt(et))
    # A new best from an edge gets the same polish, which may step back inside the box. When
    # the best did not change, every point of it is already scored.
    best = polish(best)

    px, py = hole["pin"]
    flag_e = f(px, py)
    center_e = f(0.0, 0.0)
    for v, x, y in ((flag_e, px, py), (center_e, 0.0, 0.0)):
        if _q(v) < _q(best[0]):
            best = (v, x, y)
    e, x, y = best
    gain = flag_e - e
    at_edge = abs(abs(x) - bx) < 1e-9 or abs(abs(y) - by) < 1e-9
    return {
        "aim": (x, y),
        "expected": e,
        "flag_expected": flag_e,
        "center_expected": center_e,
        "gain": gain,
        "verdict": "tossup" if gain < TOSSUP_STROKES else "aim_off",
        "at_edge": bool(at_edge),
    }
