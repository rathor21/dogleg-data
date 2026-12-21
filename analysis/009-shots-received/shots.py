"""Tool 009: how many shots do I get? Course Handicap, Playing Handicap and stroke allocation
under the USGA and R&A Rules of Handicapping (the edition hosted by SCGA, read December 2026).

Contract: CONTRACT.md. Sources: SOURCES.md (S-numbers below).

- course_handicap: Rule 6.1a (S1), 9 holes Rule 6.1b (S1d). Unrounded (S1b).
- playing_handicap: Rule 6.2a (S1c), the allowance goes on the unrounded Course Handicap (S2).
- round_handicap: .5 rounds up (S1c); a plus half rounds away from zero (contract decision 2).
- allocate: Appendix E (S6, S6b); plus handicaps give back from stroke index 18 down (S4).
- match_strokes: Appendix C, lowest plays off zero (S3b).
- net_scores: net par and net double bogey from the Course Handicap at 100% (S7).

The browser port is site/shots-received/shots.js; export.py writes the parity fixture.
"""

import math
import numbers

FORMATS = {
    "individual_stroke": 0.95,
    "individual_stableford": 0.95,
    "individual_par_bogey": 0.95,
    "individual_max_score": 0.95,
    "fourball_stroke": 0.85,
    "fourball_stableford": 0.85,
    "fourball_par_bogey": 0.90,
    "singles_match": 1.00,
    "fourball_match": 0.90,
}  # S3, Appendix C recommended allowances
SMALL_FIELD_ALLOWANCE = 1.0  # S3 note, Interpretation C/1: individual stroke play, field under 30
STANDARD_SLOPE = 113  # S5

INDEX_RANGE = (-10.0, 54.0)  # plus 10.0 to 54.0 (S5c caps at 54.0)
SLOPE_RANGE = (55, 155)  # input bounds only (contract decision 3)
RATING_RANGE = {18: (50.0, 85.0), 9: (25.0, 42.5)}
PAR_RANGE = {18: (54, 80), 9: (27, 40)}
HOLE_PAR_RANGE = (3, 6)
HALF_EPS = 1e-9  # a value within this of a half counts as the half (test R9 / M10)


# ---------------------------------------------------------------- validation

def _num(x, name):
    if isinstance(x, bool) or not isinstance(x, numbers.Real):
        raise ValueError(f"{name} must be a number, got {x!r}")
    x = float(x)
    if not math.isfinite(x):
        raise ValueError(f"{name} must be finite, got {x!r}")
    return x


def _whole(x, name):
    v = _num(x, name)
    if v != math.floor(v):
        raise ValueError(f"{name} must be a whole number, got {x!r}")
    return int(v)


def _in(v, lo, hi, name):
    if not lo <= v <= hi:
        raise ValueError(f"{name} {v!r} is outside {lo} to {hi}")
    return v


def _holes(holes):
    if isinstance(holes, bool) or holes not in (18, 9):
        raise ValueError(f"holes must be 18 or 9, got {holes!r}")
    return int(holes)


def _tee(index, rating, slope, par, holes):
    holes = _holes(holes)
    index = _in(_num(index, "Handicap Index"), *INDEX_RANGE, "Handicap Index")
    rating = _in(_num(rating, "Course Rating"), *RATING_RANGE[holes], "Course Rating")
    slope = _in(_whole(slope, "Slope Rating"), *SLOPE_RANGE, "Slope Rating")
    par = _in(_whole(par, "par"), *PAR_RANGE[holes], "par")
    return index, rating, slope, par, holes


def _stroke_indexes(si):
    si = list(si)
    if len(si) not in (18, 9):
        raise ValueError(f"stroke indexes: need 18 or 9, got {len(si)}")
    out = [_in(_whole(k, "stroke index"), 1, 18, "stroke index") for k in si]
    if len(set(out)) != len(out):
        raise ValueError("stroke indexes repeat")
    return out


# ---------------------------------------------------------------- model

def breakdown(index, rating, slope, par, holes=18):
    """Course Handicap split into the Index (half of it for 9 holes), the slope part and the rating part."""
    index, rating, slope, par, holes = _tee(index, rating, slope, par, holes)
    base = index if holes == 18 else index / 2
    ch = base * slope / STANDARD_SLOPE + (rating - par)
    return {
        "base": base,
        "slope_part": base * (slope / STANDARD_SLOPE - 1),
        "rating_part": rating - par,
        "course_handicap": ch,
    }


def course_handicap(index, rating, slope, par, holes=18):
    """Unrounded Course Handicap (S1, S1d). A plus Index is a negative index."""
    return breakdown(index, rating, slope, par, holes)["course_handicap"]


def round_handicap(x):
    """Nearest whole number, .5 away from zero; within 1e-9 below a half counts as the half."""
    x = _num(x, "value")
    a = math.floor(abs(x) + 0.5 + HALF_EPS)
    return int(-a if x < 0 and a else a)


def allowance(format, small_field=False):
    if format not in FORMATS:
        raise ValueError(f"unknown format {format!r}")
    if format == "individual_stroke" and small_field:
        return SMALL_FIELD_ALLOWANCE
    return FORMATS[format]


def _allowance_value(a):
    a = _num(a, "allowance")
    if not 0 < a <= 1:
        raise ValueError(f"allowance {a!r} is outside (0, 1]")
    return a


def playing_handicap(course_handicap, allowance):
    """Course Handicap times the allowance, on the unrounded value, then rounded (S1c, S2)."""
    ch = _num(course_handicap, "Course Handicap")
    return round_handicap(ch * _allowance_value(allowance))


def allocate(playing_handicap, stroke_indexes):
    """Strokes per hole, in the order of stroke_indexes. Lowest index first; plus handicaps
    give back from the highest index down (S4, S6, S6b)."""
    ph = _whole(playing_handicap, "Playing Handicap")
    si = _stroke_indexes(stroke_indexes)
    n = len(si)
    rank = sorted(range(n), key=lambda i: si[i])  # rank r -> position in si
    out = [0] * n
    q, r = divmod(abs(ph), n)
    sign = 1 if ph >= 0 else -1
    for k, pos in enumerate(rank):
        extra = (k < r) if ph >= 0 else (k >= n - r)
        out[pos] = sign * (q + (1 if extra else 0))
    return out


def match_strokes(ph_a, ph_b):
    a = _whole(ph_a, "Playing Handicap")
    b = _whole(ph_b, "Playing Handicap")
    lo = min(a, b)
    return {"a": a - lo, "b": b - lo}


def net_scores(course_handicap, pars, stroke_indexes):
    pars = [_in(_whole(p, "hole par"), *HOLE_PAR_RANGE, "hole par") for p in pars]
    si = list(stroke_indexes)
    if len(pars) != len(si):
        raise ValueError("pars and stroke indexes differ in length")
    strokes = allocate(round_handicap(course_handicap), si)
    return [{"par": p, "strokes": k, "net_par": p + k, "net_double_bogey": p + 2 + k} for p, k in zip(pars, strokes)]
