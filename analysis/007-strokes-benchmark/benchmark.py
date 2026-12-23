"""Tool 007: where do I lose strokes? A handicap benchmark.

Contract: CONTRACT.md in this folder. Sources: SOURCES.md (S-numbers).

The model has three parts, all straight lines:

1. Benchmark ladders. Shot Scope stat lines by handicap (S6 at 0, 10, 20; S7 GIR at 5, 15
   and 25; S21 to S24 at 5, 15 and 25; S25 at 15 and 25). Straight line between measured points. No source prints 30,
   so each ladder ends in one modeled point there (_end) and every value past the last
   measured point is modeled.
2. Category handicap. The ladder of a category's stat, inverted: the handicap whose
   benchmark equals the golfer's number, clamped to 0 and 30.
3. Gap shares. Arccos shares of the strokes gap by category: S2 at 12 and below, S1 at
   15 and above (held flat past 20), a straight-line blend between 12 and 15. The strokes
   between two handicaps split by the integral of the shares over that range. One
   handicap stroke counts as one stroke per round (an approximation the page states).
"""

import math
from functools import cmp_to_key

STATS = ("gir_pct", "putts", "up_down_pct", "driver_yd", "three_putt_pct", "fairway_pct", "doubles")
CATEGORIES = ("off_the_tee", "approach", "around_green", "putting")
CATEGORY_STAT = {"off_the_tee": "driver_yd", "approach": "gir_pct", "around_green": "up_down_pct", "putting": "putts"}

# Arccos greens in regulation per round (S2 at 0 and 12, S1 at 15 and 20, S8 at 18).
# A second reading for the "Two data sets" chart; never scored.
ARCCOS_GIR_PER_ROUND = {0: 10.08, 12: 5.58, 15: 4.9, 18: 4.0, 20: 3.6}
ARCCOS_GIR_SOURCE = {0: "S2", 12: "S2", 15: "S1", 18: "S8", 20: "S1"}

# Measured points: (handicap, value, source). Shot Scope via Golf Monthly. The 5, 15 and
# 25 points come from the same Shot Scope series as S6 (SOURCES.md, section F). Doubles have no printed 5.
LADDERS = {
    "gir_pct": ((0, 59, "S6"), (5, 41, "S7"), (10, 32, "S6"), (15, 21, "S7"), (20, 14, "S6"), (25, 9, "S7")),
    "putts": ((0, 29.9, "S6"), (5, 30.3, "S21"), (10, 31.2, "S6"), (15, 32.1, "S21"), (20, 33.4, "S6"), (25, 34.3, "S21")),
    "up_down_pct": ((0, 54, "S6"), (5, 47, "S22"), (10, 39, "S6"), (15, 34, "S22"), (20, 31, "S6"), (25, 25, "S22")),
    "driver_yd": ((0, 285, "S6"), (5, 261, "S23"), (10, 259, "S6"), (15, 236, "S23"), (20, 225, "S6"), (25, 204, "S23")),
    "three_putt_pct": ((0, 3, "S6"), (5, 6, "S24"), (10, 7, "S6"), (15, 11, "S24"), (20, 13, "S6"), (25, 13, "S24")),
    "fairway_pct": ((0, 50, "S6"), (10, 48, "S6"), (20, 45, "S6")),
    "doubles": ((0, 0.27, "S6"), (10, 2.88, "S6"), (15, 4.68, "S25"), (20, 6.66, "S6"), (25, 9.18, "S25")),
}

# How each ladder reaches 30 (MODELED, no source prints a 30 handicap stat line).
#   "line"   the last measured segment runs on at the same slope
#   "ratio"  the last segment's ratio repeats, so a share of greens stays above zero
#   "hold"   the last measured value stays: Shot Scope prints 50% (S26) and 46% (S27) fairways at
#            25 against 45 at 20, so no source supports a further fall
END_RULE = {"gir_pct": "ratio", "putts": "line", "up_down_pct": "line", "driver_yd": "line",
            "three_putt_pct": "line", "fairway_pct": "hold", "doubles": "line"}

# Accepted input ranges for the four scored stats.
STAT_RANGE = {"gir_pct": (0, 100), "putts": (24, 42), "up_down_pct": (0, 100), "driver_yd": (150, 320)}

# Shares of the strokes gap by category (Arccos via Golf Monthly).
SHARE_S2 = {"off_the_tee": 0.28, "approach": 0.40, "around_green": 0.16, "putting": 0.16}  # scratch vs 12
SHARE_S1 = {"off_the_tee": 0.26, "approach": 0.38, "around_green": 0.16, "putting": 0.20}  # 15 vs 20
BLEND_LO = 12
BLEND_HI = 15

HANDICAP_RANGE = (0, 30)
MEASURED_TOP = 25  # the highest handicap with a measured stat (fairways stop at 20)
SHARE_TOP = 20  # the highest handicap in an Arccos gap share; S1 holds flat past it
TIE_TOL = 1e-9


# ---------------------------------------------------------------- checks

def _is_num(x):
    return isinstance(x, (int, float)) and not isinstance(x, bool) and math.isfinite(x)


def _check_handicap(h, name="handicap"):
    lo, hi = HANDICAP_RANGE
    if not (_is_num(h) and lo <= h <= hi):
        raise ValueError(f"{name} must be a finite number within {lo} to {hi}, got {h!r}")


def _check_stat(stat):
    if stat not in LADDERS:
        raise ValueError(f"unknown stat {stat!r}; expected one of {STATS}")


def _check_category(category):
    if category not in CATEGORY_STAT:
        raise ValueError(f"unknown category {category!r}; expected one of {CATEGORIES}")


def _check_pair(handicap, target):
    _check_handicap(handicap)
    _check_handicap(target, "target")
    if not target < handicap:
        raise ValueError(f"target must be below the handicap, got target {target!r} and handicap {handicap!r}")


def _check_value(stat, value):
    lo, hi = STAT_RANGE[stat]
    if not (_is_num(value) and lo <= value <= hi):
        raise ValueError(f"{stat} must be a finite number within {lo} to {hi}, got {value!r}")


# ---------------------------------------------------------------- ladders

def _src(a, b):
    return a if a == b else f"{a},{b}"


def _line(p0, p1, h):
    (h0, v0, _), (h1, v1, _) = p0, p1
    return v0 + (v1 - v0) * (h - h0) / (h1 - h0)


def _end(stat):
    """The ladder's modeled point at 30: (30, value, source of the points it comes from)."""
    (h0, v0, s0), (h1, v1, s1) = LADDERS[stat][-2:]
    h = HANDICAP_RANGE[1]
    rule = END_RULE[stat]
    if rule == "hold":
        return (h, v1, s1)
    if rule == "ratio":
        return (h, v1 * (v1 / v0) ** ((h - h1) / (h1 - h0)), _src(s0, s1))
    return (h, v1 + (v1 - v0) * (h - h1) / (h1 - h0), _src(s0, s1))


LADDER_END = {s: _end(s) for s in STATS}


def benchmark(stat, handicap):
    """The stat's benchmark at a handicap: dict value, basis, source."""
    _check_stat(stat)
    _check_handicap(handicap)
    pts = LADDERS[stat]
    for h, v, s in pts:
        if handicap == h:
            return {"value": v, "basis": "measured", "source": s}
    for p0, p1 in zip(pts, pts[1:]):
        if p0[0] < handicap < p1[0]:
            return {"value": _line(p0, p1, handicap), "basis": "interpolated", "source": _src(p0[2], p1[2])}
    end = LADDER_END[stat]
    value = end[1] if handicap == end[0] else _line(pts[-1], end, handicap)
    return {"value": value, "basis": "modeled", "source": end[2]}


def category_handicap(category, value):
    """The handicap whose benchmark for the category's stat equals value, clamped to 0 to 30."""
    _check_category(category)
    stat = CATEGORY_STAT[category]
    _check_value(stat, value)
    pts = LADDERS[stat] + (LADDER_END[stat],)
    lo, hi = HANDICAP_RANGE
    falling = pts[-1][1] < pts[0][1]
    # "better" means a lower handicap: more GIR, up-and-down, distance; fewer putts.
    better = (lambda a, b: a >= b) if falling else (lambda a, b: a <= b)
    if better(value, pts[0][1]):
        return float(lo)
    for (h0, v0, _), (h1, v1, _) in zip(pts, pts[1:]):
        if better(value, v1):
            return min(hi, h0 + (value - v0) * (h1 - h0) / (v1 - v0))
    return float(hi)


# ---------------------------------------------------------------- shares

def share(handicap):
    """Share of a handicap stroke by category at this handicap (a new dict, sums to 1)."""
    _check_handicap(handicap)
    if handicap <= BLEND_LO:
        return dict(SHARE_S2)
    if handicap >= BLEND_HI:
        return dict(SHARE_S1)
    f = (handicap - BLEND_LO) / (BLEND_HI - BLEND_LO)
    return {c: SHARE_S2[c] + (SHARE_S1[c] - SHARE_S2[c]) * f for c in CATEGORIES}


def _share_integral(category, lo, hi):
    """Integral of the category's share over handicaps lo to hi (lo <= hi, both in 0 to 30)."""
    s2, s1 = SHARE_S2[category], SHARE_S1[category]
    total = 0.0
    a, b = lo, min(hi, BLEND_LO)
    if b > a:
        total += s2 * (b - a)
    a, b = max(lo, BLEND_LO), min(hi, BLEND_HI)
    if b > a:
        w = BLEND_HI - BLEND_LO
        da, db = a - BLEND_LO, b - BLEND_LO
        total += s2 * (b - a) + (s1 - s2) * (db * db - da * da) / (2 * w)
    a, b = max(lo, BLEND_HI), hi
    if b > a:
        total += s1 * (b - a)
    return total


def gap_split(handicap, target):
    """Strokes per category between two handicaps. The four values sum to handicap minus target."""
    _check_pair(handicap, target)
    return {c: _share_integral(c, target, handicap) for c in CATEGORIES}


# ---------------------------------------------------------------- strokes to the target

def _cmp_rows(a, b):
    d = a["strokes"] - b["strokes"]
    if abs(d) <= TIE_TOL:
        return CATEGORIES.index(a["category"]) - CATEGORIES.index(b["category"])
    return -1 if d > 0 else 1


def sort_rows(rows):
    """Biggest strokes first; values within 1e-9 keep CATEGORIES order.
    An insertion sort, so the JS port reproduces the order exactly."""
    out = []
    for r in sorted(rows, key=lambda r: CATEGORIES.index(r["category"])):
        i = len(out)
        while i > 0 and _cmp_rows(out[i - 1], r) > 0:
            i -= 1
        out.insert(i, r)
    return out


def strokes_to_target(stats, handicap, target):
    """Modeled strokes per round each category returns if it reached the target's benchmark."""
    _check_pair(handicap, target)
    if not isinstance(stats, dict):
        raise ValueError(f"stats must be a dict, got {type(stats).__name__}")
    scored = set(CATEGORY_STAT.values())
    for k in stats:
        if k not in scored:
            raise ValueError(f"stats key {k!r} is not a scored stat; expected one of {sorted(scored)}")
    rows = []
    for c in CATEGORIES:
        stat = CATEGORY_STAT[c]
        v = stats.get(stat)
        if v is None:
            v = benchmark(stat, handicap)["value"]
        else:
            _check_value(stat, v)
        ch = category_handicap(c, v)
        strokes = _share_integral(c, target, ch) if ch > target else 0
        rows.append({"category": c, "stat": stat, "value": v, "category_handicap": ch, "strokes": strokes})
    return sort_rows(rows)


def biggest(split):
    """The category with the most strokes in a gap_split result (ties keep CATEGORIES order)."""
    rows = [{"category": c, "strokes": split[c]} for c in CATEGORIES]
    return sort_rows(rows)[0]["category"]
