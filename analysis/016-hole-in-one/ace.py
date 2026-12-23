"""Tool 016: what are my odds of a hole in one? Hole-in-one odds.

Contract: CONTRACT.md. Sources: SOURCES.md (S-numbers below).

- Rest-point pattern: a round normal centred on the pin, SD from the mean proximity (Rayleigh mean), decision 1.
- Catch area: S12 as written, a rolling ball that would stop up to rmax past the hole drops (012 S1, S4, S6), decision 2.
- Ace chance per tee shot: the pattern's density at the pin times the catch area, decision 3.
- Proximity by length: Shot Scope par-3 proximity by handicap (S10) at the band midpoints, PGA Tour 2026 proximity
  by distance (S7). Flat below the first midpoint, straight lines between, the last line run on past 225 yd
  (decisions 4 and 5). Handicap odds for 0 to 25 only, any odds for 100 to 250 yd only (decisions 6 and 7).

The browser port is site/hole-in-one/ace.js; export.py writes the parity fixture.
"""

import math
import numbers

# 012 S1, S6, S9: Stimpmeter exit speed, capture speed (centre hit), hole radius; one foot in metres
VS = 1.83
VC = 1.63
RH = 0.054
FT = 0.3048

# S10: Shot Scope par-3 proximity, ft, by handicap, for 100-150 / 150-200 / 200+ yd
S10 = {0: (31, 43, 56), 5: (39, 54, 81), 10: (48, 70, 92), 15: (57, 92, 130), 20: (64, 100, 175), 25: (70, 118, 190)}
S10_HCPS = (0, 5, 10, 15, 20, 25)
S10_BANDS = ((100, 150), (150, 200), (200, None))
S10_MID_YD = (125, 175, 225)

# S7: PGA Tour 2026 proximity, (id, lo yd, hi yd, ft as printed, attempts)
S7 = (
    ("074", 100, 125, 20 + 2 / 12, 17133),
    ("339", 125, 150, 23 + 7 / 12, 23886),
    ("338", 150, 175, 28 + 6 / 12, 30170),
    ("337", 175, 200, 34 + 0 / 12, 29523),
    ("336", 200, None, 50 + 5 / 12, 37322),
)
S7_MID_YD = (112.5, 137.5, 162.5, 187.5, 225)

# S1 registry, S2 insurer: claims with no method
CLAIMS = (("S1", "tour", 3000), ("S1", "low", 5000), ("S1", "average", 12000), ("S2", "tour", 2500), ("S2", "average", 12500))
# S4 to S6: aces counted in a season
COUNTS = (("S4", "PGA Tour", 1994, 44), ("S6", "PGA Tour", 2025, 25), ("S5", "LPGA", 2025, 22), ("S6", "DP World Tour", 2025, 31))

YD_INPUT = (50.0, 300.0)
YD_MODEL = (100.0, 250.0)
HCP_INPUT = (0.0, 36.0)
HCP_MODEL = (0.0, 30.0)  # S10 stops at 25; its 20 to 25 line runs on to 30, basis "modeled"
STIMP = (8.0, 13.0)
PAR3S = (1, 500)
DEFAULT_YD = 150
DEFAULT_HCP = 15
DEFAULT_STIMP = 10
LADDER_YD = (100, 125, 150, 175, 200, 225)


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


def _pos(x, name):
    x = _num(x, name)
    if x <= 0:
        raise ValueError(f"{name} must be above zero, got {x}")
    return x


# ---------------------------------------------------------------- catch area and pattern

def rmax_m(stimp):
    """The farthest a rolling ball can stop past the hole and still drop, m (S12)."""
    stimp = _in(stimp, STIMP, "stimp")
    a = VS * VS / (2 * FT * stimp)
    return VC * VC / (2 * a)


def catch_area_m2(stimp):
    """Catch area in rest-point space, m2: 2 RH (8/15) rmax (S12)."""
    return 2 * RH * (8 / 15) * rmax_m(stimp)


def sigma_ft(mean_ft):
    """Pattern SD, ft, from the mean proximity (Rayleigh mean)."""
    return _pos(mean_ft, "mean_ft") / math.sqrt(math.pi / 2)


def ring_ft(mean_ft, q):
    """Radius holding share q of the rest points, ft."""
    q = _num(q, "q")
    if not 0 < q < 1:
        raise ValueError(f"q {q} must lie between 0 and 1")
    return sigma_ft(mean_ft) * math.sqrt(-2 * math.log(1 - q))


def p_ace(mean_ft, stimp=10):
    """Ace chance per tee shot, a fraction: density at the pin times the catch area."""
    s = sigma_ft(mean_ft)
    return (catch_area_m2(stimp) / (FT * FT)) / (2 * math.pi * s * s)


# ---------------------------------------------------------------- proximity by length

def _line(x, xs, ys):
    """Flat below xs[0], straight lines between, the last line run on past xs[-1]."""
    if x <= xs[0]:
        return ys[0]
    i = len(xs) - 1
    for k in range(1, len(xs)):
        if x <= xs[k]:
            i = k
            break
    if x == xs[i]:
        return ys[i]
    return ys[i - 1] + (ys[i] - ys[i - 1]) * (x - xs[i - 1]) / (xs[i] - xs[i - 1])


def _bracket(hcp):
    """The S10 handicaps behind hcp: one when hcp is a row, two otherwise (the last two past 25)."""
    if hcp in S10_HCPS:
        return (int(hcp),)
    if hcp > S10_HCPS[-1]:
        return S10_HCPS[-2:]
    lo = max(h for h in S10_HCPS if h < hcp)
    hi = min(h for h in S10_HCPS if h > hcp)
    return (lo, hi)


def prox_hcp(yd, hcp):
    """Mean par-3 proximity for a handicap, ft (S10)."""
    yd = _in(yd, YD_MODEL, "yd")
    hcp = _in(hcp, HCP_MODEL, "hcp")
    hs = _bracket(hcp)
    per = [_line(yd, S10_MID_YD, S10[h]) for h in hs]
    if len(hs) == 1:
        return per[0]
    return per[0] + (per[1] - per[0]) * (hcp - hs[0]) / (hs[1] - hs[0])


def basis_for(yd, hcp):
    """Label of a handicap's mean miss: "interpolated" inside S10's midpoints and rows, "modeled" past them."""
    yd = _in(yd, YD_MODEL, "yd")
    hcp = _in(hcp, HCP_MODEL, "hcp")
    return "modeled" if hcp > S10_HCPS[-1] or yd > S10_MID_YD[-1] else "interpolated"


def prox_tour(yd):
    """PGA Tour mean proximity, ft (S7)."""
    yd = _in(yd, YD_MODEL, "yd")
    return _line(yd, S7_MID_YD, [r[3] for r in S7])


# ---------------------------------------------------------------- one hole

def _s7_rows(yd):
    return [{"id": i, "lo_yd": lo, "hi_yd": hi, "ft": ft, "attempts": n}
            for i, lo, hi, ft, n in S7 if lo <= yd and (hi is None or yd <= hi)]


def _s10_rows(yd, hcp):
    hs = _bracket(hcp)
    return [{"lo_yd": lo, "hi_yd": hi, "values": [[h, S10[h][k]] for h in hs]}
            for k, (lo, hi) in enumerate(S10_BANDS) if lo <= yd and (hi is None or yd <= hi)]


def make(yd, hcp, stimp=10):
    """Odds for one tee shot at a par 3 of yd yards, for a handicap and for Tour. See CONTRACT.md step 7."""
    yd = _in(yd, YD_INPUT, "yd")
    hcp = _in(hcp, HCP_INPUT, "hcp")
    stimp = _in(stimp, STIMP, "stimp")
    out = {
        "state": "model", "extrap": False, "area_ft2": catch_area_m2(stimp) / (FT * FT),
        "tour_ft": None, "tour_p": None, "tour_n": None, "hcp_ft": None, "hcp_p": None, "hcp_n": None,
        "basis": None,
        "s7": [], "s10": [],
    }
    if not YD_MODEL[0] <= yd <= YD_MODEL[1]:
        out["state"] = "length_no_source"
        return out
    out["extrap"] = yd > S10_MID_YD[-1]
    t = prox_tour(yd)
    tp = p_ace(t, stimp)
    out.update(tour_ft=t, tour_p=tp, tour_n=1 / tp, s7=_s7_rows(yd))
    if hcp > HCP_MODEL[1]:
        out["state"] = "hcp_no_source"
        return out
    m = prox_hcp(yd, hcp)
    hp = p_ace(m, stimp)
    out.update(hcp_ft=m, hcp_p=hp, hcp_n=1 / hp, basis=basis_for(yd, hcp), s10=_s10_rows(yd, hcp))
    return out


def years(n_odds, par3s):
    """Years to one ace at par3s tee shots a year, every one at this length."""
    n = _num(n_odds, "n_odds")
    if n < 1:
        raise ValueError(f"n_odds {n} must be 1 or more")
    k = _in(par3s, PAR3S, "par3s")
    return n / k


def round3(n):
    """n rounded half up to three significant figures."""
    n = _pos(n, "n")
    q = 10.0 ** (math.floor(math.log10(n)) - 2)
    return math.floor(n / q + 0.5) * q


def odds_text(n):
    """'1 in 14,800'."""
    r = round3(n)
    if r >= 100:
        return f"1 in {int(round(r)):,}"
    return "1 in " + (f"{r:.2f}".rstrip("0").rstrip("."))
