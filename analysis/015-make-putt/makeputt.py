"""Tool 015: what percentage of putts should I make from this distance? Make-putt odds.

Contract: CONTRACT.md. Sources: SOURCES.md (S-numbers below).

- p1: Broadie's one-putt probability, Appendix A eq. A1 (S1), lengths in yards inside the model.
- Tour: S1's own parameters, sa 1.46 deg and sd 0.057, not refitted (contract decision 2).
- Handicaps 0 / 5 / 10 / 15 / 20: sd fixed at 0.057 and the angle SD fitted so the band mean of p1 matches the
  Arccos bands (S6) in least squares (decisions 1 and 3). Between them, sa is interpolated in a straight line.
- Handicaps 25 and 30: Arccos stops at 20, so sa(20) is scaled by the ratio Shot Scope's 3 to 6 ft make percent
  gives (S15 at 25, S16 at 30). Basis "modeled", an estimate. See CONTRACT.md, amendment 2026-12-22.
- No handicap number above 30 hcp or past 14 ft (decision 5). Tour always has one.

The browser port is site/make-putt/makeputt.js; export.py writes the parity fixture.
"""

import math
import numbers

# S1, Appendix A
R_IN = 2.125  # hole radius, in
T_YD = 0.5  # the ball must reach the hole: target t past it, yd
H_YD = 2 / 3  # and finish no more than h past it, yd
SD = 0.057  # distance SD, fraction of the length rolled
SA_TOUR = 1.46  # angle SD, deg

HCPS = (0, 5, 10, 15, 20)
S6_BANDS = ((3, 5), (6, 9), (10, 14))  # ft, as printed (S6)
S6 = {0: (69, 39, 22), 5: (63, 34, 20), 10: (55, 32, 20), 15: (47, 28, 18), 20: (43, 26, 17)}  # percent (S6)

# (id, lo ft, hi ft, make percent, attempts): PGA Tour 2026 "Putting from" bands (S2); label = band top
S2 = (
    ("341", 0, 3, 99.50, 125376), ("342", 3, 4, 92.46, 21619), ("343", 4, 5, 81.81, 14789),
    ("344", 5, 6, 70.41, 11480), ("345", 6, 7, 61.46, 9911), ("346", 7, 8, 53.91, 8741),
    ("347", 8, 9, 48.20, 7904), ("348", 9, 10, 43.76, 7517), ("405", 10, 15, 31.86, 30429),
    ("406", 15, 20, 20.17, 21995), ("407", 20, 25, 12.62, 16684), ("408", 25, None, 5.40, 51096),
)
# (id, lo ft, hi ft, three-putt percent, three-putts, attempts): PGA Tour 2026, by first-putt band (S3)
S3 = (
    ("068", 0, 5, 0.12, 58, 44050), ("069", 5, 10, 0.30, 119, 38759), ("070", 10, 15, 0.63, 183, 29679),
    ("145", 15, 20, 1.35, 285, 21884), ("146", 20, 25, 1.84, 281, 16647), ("147", 25, None, 8.71, 4323, 51031),
)
S11 = {"1-5": 9.44, "6-10": 11.71, "11-15": 14.51, "15+": 19.58}  # three-putt rate, all putts, Arccos 2017 (S11)

BAND_STEPS = 21
LENGTH_FT = (2.0, 40.0)
HCP_INPUT = (0.0, 36.0)
HCP_MODEL = (0.0, 30.0)
SS_BAND = (3, 6)  # ft, the Shot Scope band behind the estimates past 20 (S15, S16)
# handicap: (its 3 to 6 ft make percent, the 20 handicap's in the same table)
SS_PAST_20 = {25: (48, 55), 30: (40, 48)}  # S15; S16, where the group reads "30 or higher"
AMATEUR_FT = (2.0, 14.0)
SA_BOUNDS = (1.0, 8.0)
DEFAULT_FT = 8
DEFAULT_HCP = 15

_FIT_ITER = 60  # bisection steps on the slope of the squared error: 7 deg / 2^60, far under 1e-9 deg
_HALF_ITER = 80


# ---------------------------------------------------------------- checks

def _num(x, name):
    if isinstance(x, bool) or not isinstance(x, numbers.Real):
        raise ValueError(f"{name} must be a number, got {x!r}")
    x = float(x)
    if not math.isfinite(x):
        raise ValueError(f"{name} must be finite, got {x!r}")
    return x


def _in(x, box, name):
    x = _num(x, name)
    if not box[0] <= x <= box[1]:
        raise ValueError(f"{name} {x} outside {box[0]} to {box[1]}")
    return x


# ---------------------------------------------------------------- model

def _phi(x):
    return 0.5 * math.erfc(-x / math.sqrt(2))


def _dist(ft, sd):
    """The distance factor of A1: the roll ends between the hole and h past it."""
    d = ft / 3
    s = sd * (d + T_YD)
    return _phi((H_YD - T_YD) / s) - _phi(-T_YD / s)


def _ac(ft):
    return math.degrees(math.atan((R_IN / 36) / (ft / 3)))


def p1(ft, sa_deg, sd=SD):
    """One-putt probability, a fraction (S1 eq. A1)."""
    ft = _num(ft, "ft")
    sa = _num(sa_deg, "sa_deg")
    sd = _num(sd, "sd")
    if ft <= 0 or sa <= 0 or sd <= 0:
        raise ValueError("ft, sa_deg and sd must be above zero")
    return (2 * _phi(_ac(ft) / sa) - 1) * _dist(ft, sd)


def _dp1_dsa(ft, sa, sd):
    """d p1 / d sa: 2 phi(ac/sa) (-ac/sa^2) times the distance factor."""
    ac = _ac(ft)
    z = ac / sa
    return 2 * math.exp(-z * z / 2) / math.sqrt(2 * math.pi) * (-ac / (sa * sa)) * _dist(ft, sd)


def _steps(lo, hi):
    return [lo + (hi - lo) * i / (BAND_STEPS - 1) for i in range(BAND_STEPS)]


def band_mean(lo_ft, hi_ft, sa_deg, sd=SD):
    """Mean of p1 over BAND_STEPS equal steps from lo_ft to hi_ft, both included (decision 3)."""
    lo = _num(lo_ft, "lo_ft")
    hi = _num(hi_ft, "hi_ft")
    if lo >= hi:
        raise ValueError(f"band {lo} to {hi}: lo_ft must be below hi_ft")
    return sum(p1(x, sa_deg, sd) for x in _steps(lo, hi)) / BAND_STEPS


def _slope(sa, values, bands):
    """d/d sa of the squared error sum((100 band_mean - value)^2) over the bands."""
    g = 0.0
    for (lo, hi), v in zip(bands, values):
        xs = _steps(lo, hi)
        m = sum(p1(x, sa) for x in xs) / BAND_STEPS
        dm = sum(_dp1_dsa(x, sa, SD) for x in xs) / BAND_STEPS
        g += 2 * (100 * m - v) * 100 * dm
    return g


def _fit_sa(values, bands=S6_BANDS):
    """The least squares sa: the root of the slope, by bisection inside SA_BOUNDS."""
    lo, hi = SA_BOUNDS
    g_lo = _slope(lo, values, bands)
    for _ in range(_FIT_ITER):
        mid = (lo + hi) / 2
        g = _slope(mid, values, bands)
        if (g < 0) == (g_lo < 0):
            lo, g_lo = mid, g
        else:
            hi = mid
    return (lo + hi) / 2


_FIT_SA = None


def _fitted():
    global _FIT_SA
    if _FIT_SA is None:
        _FIT_SA = tuple(_fit_sa(S6[h]) for h in HCPS)
    return _FIT_SA


_KNOTS = None


def _knots():
    """(handicap, sa) from 0 to 30: the five Arccos fits, then sa(20) times each Shot Scope ratio."""
    global _KNOTS
    if _KNOTS is None:
        sa = _fitted()
        past = [(h, sa[-1] * _fit_sa((v,), (SS_BAND,)) / _fit_sa((v20,), (SS_BAND,)))
                for h, (v, v20) in sorted(SS_PAST_20.items())]
        _KNOTS = tuple(zip(HCPS, sa)) + tuple(past)
    return _KNOTS


def fit():
    """Five dicts, one per handicap in HCPS: the fitted sa, the RMS miss and each band printed and modeled."""
    out = []
    for h, sa in zip(HCPS, _fitted()):
        bands = [{"lo_ft": lo, "hi_ft": hi, "s6_pct": v, "modeled_pct": 100 * band_mean(lo, hi, sa)}
                 for (lo, hi), v in zip(S6_BANDS, S6[h])]
        rms = math.sqrt(sum((b["modeled_pct"] - b["s6_pct"]) ** 2 for b in bands) / len(bands))
        out.append({"hcp": h, "sa_deg": sa, "rms_pts": rms, "bands": bands})
    return out


def _bracket(hcp):
    for i in range(len(HCPS) - 1):
        if HCPS[i] <= hcp <= HCPS[i + 1]:
            return i
    raise ValueError(f"hcp {hcp} outside {HCP_MODEL}")


def sa_for(hcp):
    """Angle SD for a handicap in HCP_MODEL, deg: a straight line between the knots."""
    h = _in(hcp, HCP_MODEL, "hcp")
    knots = _knots()
    for (h0, s0), (h1, s1) in zip(knots, knots[1:]):
        if h == h0:
            return s0
        if h < h1:
            return s0 + (h - h0) / (h1 - h0) * (s1 - s0)
    return knots[-1][1]


def basis_for(hcp):
    """Label: "interpolated" from 0 to 20 (Arccos), "modeled" past 20 to 30, None past 30."""
    h = _in(hcp, HCP_INPUT, "hcp")
    if h > HCP_MODEL[1]:
        return None
    return "interpolated" if h <= HCPS[-1] else "modeled"


def _s6_values(h):
    if h in HCPS:
        return [HCPS[HCPS.index(h)]]  # the int from HCPS, so 15.0 prints as 15
    i = _bracket(h)
    return [HCPS[i], HCPS[i + 1]]


def make(ft, hcp):
    """Tour and handicap make percent at a length, the state, the basis, and the S2 and S6 bands that hold it."""
    ft = _in(ft, LENGTH_FT, "ft")
    h = _in(hcp, HCP_INPUT, "hcp")
    tour = 100 * p1(ft, SA_TOUR)
    if h > HCP_MODEL[1]:
        state, sa, pct = "hcp_no_source", None, None
    else:
        sa = sa_for(h)
        if ft > AMATEUR_FT[1]:
            state, pct = "past_data", None
        else:
            state, pct = "model", 100 * p1(ft, sa)
    s2 = [{"id": i, "lo_ft": lo, "hi_ft": hi, "pct": pct2, "attempts": n}
          for i, lo, hi, pct2, n in S2 if lo <= ft and (hi is None or ft <= hi)]
    s6 = []
    if h <= HCPS[-1]:
        for k, (lo, hi) in enumerate(S6_BANDS):
            if lo <= ft <= hi:
                s6.append({"lo_ft": lo, "hi_ft": hi, "values": [[x, S6[x][k]] for x in _s6_values(h)]})
    return {"tour_pct": tour, "hcp_pct": pct, "state": state,
            "basis": None if pct is None else basis_for(h), "sa_deg": sa, "s2": s2, "s6": s6}


def guess_gap(guess, ft, hcp):
    """The guess minus the handicap make percent, points; None when the page prints no handicap number."""
    g = _in(guess, (0.0, 100.0), "guess")
    pct = make(ft, hcp)["hcp_pct"]
    return None if pct is None else g - pct


def half_ft(hcp=None):
    """The length where p1 = 0.5, ft: Tour over LENGTH_FT, or a handicap over AMATEUR_FT. None outside it."""
    if hcp is None:
        sa, (lo, hi) = SA_TOUR, LENGTH_FT
    else:
        sa, (lo, hi) = sa_for(hcp), AMATEUR_FT
    f = lambda x: p1(x, sa) - 0.5
    if f(lo) < 0 or f(hi) > 0:
        return None
    for _ in range(_HALF_ITER):
        mid = (lo + hi) / 2
        if f(mid) > 0:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2
