"""Tool 020, drop options helper: the relief options per situation, expected strokes to hole out from each spot, the
ranking by penalty plus strokes, the headline and the URL state. Standard library only. See CONTRACT.md for the
interface and SOURCES.md for every figure.

site/drop-options/relief.js is the browser port. tests/parity.mjs replays export.py's fixture against it to 1e-9.
Change one, change both.
"""

import math
import re
from urllib.parse import unquote

SITUATIONS = ("red", "yellow", "unplayable", "bunker", "lost")
DEFAULT_SITUATION = "red"
LIES = ("tee", "fairway", "rough", "sand", "recovery")
BASELINES = ("tour", 0, 5, 10, 15, 20, 25)  # the page's menu; strokes() and the URL take any whole handicap
HCP_RANGE = (0, 30)
DEFAULT_BASELINE = 15
DIST_YD = (10, 600)
UNITS = ("yd", "m")
YD_M = 0.9144
TOUR_TO_SCRATCH = 0.20  # 002 data.py, _TOUR_TO_SCRATCH_OFFSET, MODELED

# S11: Broadie (2012), Table B.1, PGA Tour 2003-2010, the rows SOURCES.md prints. Tee from 100 yd.
_S11_YD = (10, 20, 30, 40, 60, 80, 100, 120, 140, 160, 180, 200, 220, 240, 260, 300, 400, 500, 600)
_S11 = {
    "tee": (None, None, None, None, None, None, 2.92, 2.99, 2.97, 2.99, 3.05, 3.12, 3.17, 3.25, 3.45, 3.71, 3.99, 4.41, 4.82),
    "fairway": (2.18, 2.40, 2.52, 2.60, 2.70, 2.75, 2.80, 2.85, 2.91, 2.98, 3.08, 3.19, 3.32, 3.45, 3.58, 3.78, 4.11, 4.50, 4.89),
    "rough": (2.34, 2.59, 2.70, 2.78, 2.91, 2.96, 3.02, 3.08, 3.15, 3.23, 3.31, 3.42, 3.53, 3.64, 3.74, 3.90, 4.30, 4.77, 5.25),
    "sand": (2.43, 2.53, 2.66, 2.82, 3.15, 3.24, 3.23, 3.21, 3.22, 3.28, 3.40, 3.55, 3.70, 3.84, 3.93, 4.04, 4.69, 5.40, 6.10),
    "recovery": (3.45, 3.51, 3.57, 3.71, 3.83, 3.84, 3.80, 3.78, 3.80, 3.81, 3.82, 3.87, 3.92, 3.97, 4.03, 4.20, 4.75, 5.22, 5.70),
}
TOUR_TABLE = {lie: tuple((d, v) for d, v in zip(_S11_YD, _S11[lie]) if v is not None) for lie in LIES}
TEE_FROM_YD = 100

# Copied, not imported, from analysis/002-tee-shot-distance/data.py, _tier_scale() (step 3, anchor E's GIR % and
# putts per GIR). MODELED. Same arithmetic, so the values match 002 to the last bit.
_GIR_PCT_PUB = {0: 0.52, 5: 0.44, 10: 0.36, 15: 0.27, 20: 0.15, 25: 0.09}
_PUTTS_PER_GIR_PUB = {0: 1.85, 5: 1.95, 10: 2.05, 15: 2.10, 20: 2.18, 25: 2.18}
TIER_SCALE_SOURCE = "analysis/002-tee-shot-distance/data.py, _tier_scale"


def _tier_scale():
    e_pos = {t: 1.0 + _PUTTS_PER_GIR_PUB[t] + (1.0 - _GIR_PCT_PUB[t]) for t in (0, 5, 10, 15, 20, 25)}
    return {t: e_pos[t] / e_pos[0] for t in (0, 5, 10, 15, 20, 25)}


TIER_SCALE = _tier_scale()

# 30 handicap, MODELED: no source prints it. GIR repeats the 20 to 25 ratio (0.15 to 0.09, so 0.054, never zero) and
# putts per GIR hold at 2.18, level from 20 to 25. Same arithmetic as _tier_scale().
_GIR_30 = _GIR_PCT_PUB[25] * _GIR_PCT_PUB[25] / _GIR_PCT_PUB[20]
SCALE_30 = (1.0 + _PUTTS_PER_GIR_PUB[25] + (1.0 - _GIR_30)) / (1.0 + _PUTTS_PER_GIR_PUB[0] + (1.0 - _GIR_PCT_PUB[0]))


def tier_scale(hcp):
    """The scale for a whole handicap 0 to 30: TIER_SCALE at the fives, a straight line between, SCALE_30 at 30."""
    h = _hcp(hcp)
    if h in TIER_SCALE:
        return TIER_SCALE[h]
    if h == HCP_RANGE[1]:
        return SCALE_30
    h0 = h - h % 5
    y0, y1 = TIER_SCALE[h0], TIER_SCALE.get(h0 + 5, SCALE_30)
    return y0 + (y1 - y0) * (h - h0) / 5


def baseline_basis(baseline):
    """Label for a baseline: tour "measured" (S11), 0 to 25 "interpolated", 26 to 30 "modeled" (past the last row)."""
    b = _baseline(baseline)
    if b == "tour":
        return "measured"
    return "interpolated" if b <= 25 else "modeled"

NAMES = {
    "sd": "Stroke and distance", "line": "Back-on-the-line", "lateral": "Lateral drop",
    "line_in": "Back-on-the-line in the bunker", "lateral_in": "Lateral drop in the bunker",
    "line_out": "Back-on-the-line outside the bunker", "e5": "E-5 fairway drop",
}

# (id, rule, penalty, fixed_lie) per situation, in options() order (S1, S3, S4, S5, S6).
_OPTIONS = {
    "red": (("sd", "17.1d(1)", 1, None), ("line", "17.1d(2)", 1, None), ("lateral", "17.1d(3)", 1, None)),
    "yellow": (("sd", "17.1d(1)", 1, None), ("line", "17.1d(2)", 1, None)),
    "unplayable": (("sd", "19.2a", 1, None), ("line", "19.2b", 1, None), ("lateral", "19.2c", 1, None)),
    "bunker": (("sd", "19.3a", 1, None), ("line_in", "19.3a", 1, "sand"), ("lateral_in", "19.3a", 1, "sand"),
               ("line_out", "19.3b", 2, None)),
    "lost": (("sd", "18.2b", 1, None), ("e5", "E-5", 2, None)),
}
LATERAL = ("lateral", "lateral_in")           # the spot sits at the reference distance
ON_LINE = ("line", "line_in", "line_out", "e5")  # never nearer the hole than the reference distance

PRESETS = {
    "red": {"ref": 150, "spots": {"sd": (400, "tee"), "line": (175, "fairway"), "lateral": (150, "rough")}},
    "yellow": {"ref": 150, "spots": {"sd": (400, "tee"), "line": (175, "fairway")}},
    "unplayable": {"ref": 140, "spots": {"sd": (390, "tee"), "line": (165, "rough"), "lateral": (140, "rough")}},
    "bunker": {"ref": 30, "spots": {"sd": (110, "fairway"), "line_in": (34, "sand"), "lateral_in": (30, "sand"),
                                    "line_out": (45, "rough")}},
    "lost": {"ref": 230, "spots": {"sd": (420, "tee"), "e5": (230, "fairway")}},
}


# ---------------------------------------------------------------- checks

def _real(x, name):
    if isinstance(x, bool) or not isinstance(x, (int, float)):
        raise ValueError(f"{name} must be a number, got {x!r}")
    if not math.isfinite(x):
        raise ValueError(f"{name} must be finite, got {x!r}")
    return x


def _whole(x, name):
    x = _real(x, name)
    if x != math.floor(x):
        raise ValueError(f"{name} must be a whole number, got {x!r}")
    return int(x)


def _yd(x, name="distance"):
    x = _whole(x, name)
    if not DIST_YD[0] <= x <= DIST_YD[1]:
        raise ValueError(f"{name} {x} yd is outside {DIST_YD[0]} to {DIST_YD[1]} yd")
    return x


def _lie(lie):
    if not isinstance(lie, str) or lie not in LIES:
        raise ValueError(f"unknown lie {lie!r}")
    return lie


def _situation(s):
    if not isinstance(s, str) or s not in SITUATIONS:
        raise ValueError(f"unknown situation {s!r}")
    return s


def _baseline(b):
    if b == "tour" and isinstance(b, str):
        return b
    return _hcp(b)


def _hcp(b):
    if isinstance(b, bool) or not isinstance(b, int) or not HCP_RANGE[0] <= b <= HCP_RANGE[1]:
        raise ValueError(f"unknown baseline {b!r}")
    return b


def _bool(e, name="e5"):
    if not isinstance(e, bool):
        raise ValueError(f"{name} must be True or False, got {e!r}")
    return e


# ---------------------------------------------------------------- rounding

def _scaled(x, dp):
    """abs(x) rounded to 9 decimals, then half up to dp decimals, as a whole number of 10**-dp units.
    Integer arithmetic on the 9 decimal text, so relief.js gets the same digits."""
    whole, frac = f"{abs(x):.9f}".split(".")
    n = int(whole) * 10 ** 9 + int(frac)
    unit = 10 ** (9 - dp)
    return (n + unit // 2) // unit


def round_half_up(x, dp=0):
    """x rounded half up on its absolute value after rounding to 9 decimals, sign kept. Never -0."""
    x = _real(x, "x")
    if isinstance(dp, bool) or not isinstance(dp, int) or not 0 <= dp <= 9:
        raise ValueError(f"dp must be a whole number from 0 to 9, got {dp!r}")
    k = _scaled(x, dp)
    if k == 0:
        return 0.0
    v = k / 10 ** dp
    return -v if x < 0 else v


def _cents_text(c):
    return f"{c // 100}.{c % 100:02d}"


# ---------------------------------------------------------------- expected strokes

def tee_fallback(yd, lie):
    """True when a tee lie under 100 yd reads the fairway column (S11 has no tee value there)."""
    return _lie(lie) == "tee" and _yd(yd) < TEE_FROM_YD


def tour_strokes(yd, lie):
    """S11 value, linear between the printed rows (MODELED between rows)."""
    yd = _yd(yd)
    lie = _lie(lie)
    if lie == "tee" and yd < TEE_FROM_YD:
        lie = "fairway"
    rows = TOUR_TABLE[lie]
    for (x0, y0), (x1, y1) in zip(rows, rows[1:]):
        if yd == x0:
            return y0
        if yd < x1:
            return y0 + (y1 - y0) * (yd - x0) / (x1 - x0)
    return rows[-1][1]


def strokes(yd, lie, baseline):
    """Tour: S11. Handicap h: (tour + 0.20) * tier_scale(h), one scale for every lie (MODELED)."""
    b = _baseline(baseline)
    t = tour_strokes(yd, lie)
    if b == "tour":
        return t
    return (t + TOUR_TO_SCRATCH) * tier_scale(b)


# ---------------------------------------------------------------- options and ranking

def options(situation, e5=False):
    sit = _situation(situation)
    e5 = _bool(e5)
    out = []
    for oid, rule, pen, fixed in _OPTIONS[sit]:
        if oid == "e5" and not e5:
            continue
        out.append({"id": oid, "name": NAMES[oid], "rule": rule, "penalty": pen, "fixed_lie": fixed})
    return out


def _spot(spots, oid):
    if not isinstance(spots, dict) or oid not in spots:
        raise ValueError(f"missing spot for {oid}")
    sp = spots[oid]
    if isinstance(sp, (str, bytes)) or not hasattr(sp, "__len__") or len(sp) != 2:
        raise ValueError(f"spot for {oid} must be (yd, lie), got {sp!r}")
    return _yd(sp[0], f"{oid} distance"), _lie(sp[1])


def rank(situation, e5, baseline, ref_yd, spots):
    """Every option as a row, best first: sorted by the printed total, then by options() order."""
    opts = options(situation, e5)
    b = _baseline(baseline)
    ref = _yd(ref_yd, "reference distance")
    rows = []
    for i, o in enumerate(opts):
        yd, lie = _spot(spots, o["id"])
        if lie == "tee" and o["id"] != "sd":
            raise ValueError(f"{o['id']} cannot take a tee lie")
        if o["fixed_lie"] is not None and lie != o["fixed_lie"]:
            raise ValueError(f"{o['id']} must be {o['fixed_lie']}, got {lie}")
        if o["id"] in LATERAL and yd != ref:
            raise ValueError(f"{o['id']} sits at the reference distance {ref} yd, got {yd}")
        if o["id"] in ON_LINE and yd < ref:
            raise ValueError(f"{o['id']} at {yd} yd is nearer the hole than {ref} yd")
        s = strokes(yd, lie, b)
        sc = _scaled(s, 2)
        tc = o["penalty"] * 100 + sc
        row = dict(o)
        row.update({"yd": yd, "lie": lie, "strokes": s, "strokes_text": _cents_text(sc), "total": o["penalty"] + s,
                    "total_text": _cents_text(tc), "tee_fallback": lie == "tee" and yd < TEE_FROM_YD,
                    "tied": False, "_tc": tc, "_i": i})
        rows.append(row)
    rows.sort(key=lambda r: (r["_tc"], r["_i"]))
    for r in rows:
        r["tied"] = sum(1 for q in rows if q["_tc"] == r["_tc"]) > 1
    for r in rows:
        del r["_tc"], r["_i"]
    return rows


def _lower(row):
    return row["name"] if row["id"] == "e5" else row["name"][:1].lower() + row["name"][1:]


def _cents(text):
    whole, frac = text.split(".")
    return int(whole) * 100 + int(frac)


def headline(rows):
    if not rows:
        raise ValueError("headline needs at least one row")
    best = rows[0]
    head = f"{best['name']}: {best['penalty']} + {best['strokes_text']} = {best['total_text']} strokes to hole out"
    if len(rows) == 1:
        gap = "The only option"
    else:
        nxt = rows[1]
        d = _cents(nxt["total_text"]) - _cents(best["total_text"])
        gap = f"Tied with {_lower(nxt)}" if d == 0 else f"{_cents_text(d)} better than {_lower(nxt)}"
    return {"headline": head, "gap": gap}


# ---------------------------------------------------------------- units

def yd_to_m(yd):
    return int(round_half_up(_yd(yd) * YD_M))


M_RANGE = (yd_to_m(DIST_YD[0]), yd_to_m(DIST_YD[1]))  # 9 to 549 m


def m_to_yd(m):
    m = _whole(m, "metres")
    if not M_RANGE[0] <= m <= M_RANGE[1]:
        raise ValueError(f"{m} m is outside {M_RANGE[0]} to {M_RANGE[1]} m")
    return int(round_half_up(m / YD_M))


# ---------------------------------------------------------------- URL state

_DIGITS = re.compile(r"[0-9]+", re.ASCII)
_HCP = {"tour": "tour", **{str(h): h for h in range(HCP_RANGE[0], HCP_RANGE[1] + 1)}}
SPOT_KEYS = ("sd", "line", "lateral", "line_in", "lateral_in", "line_out", "e5")


def _decode(s):
    """One key or value as URLSearchParams decodes it: '+' is a space, then percent escapes as UTF-8."""
    return unquote(s.replace("+", " "), encoding="utf-8", errors="replace")


def _query(qs):
    """First value of each key, decoded the way URLSearchParams and parse_qsl decode it."""
    s = qs if isinstance(qs, str) else ""
    if s.startswith("?"):
        s = s[1:]
    out = {}
    for part in s.split("&"):
        if not part:
            continue
        k, _, v = part.partition("=")
        k = _decode(k)
        if k not in out:
            out[k] = _decode(v)
    return out


def _dist(v):
    """A distance in whole yards from ASCII digits (leading zeros allowed) inside 10 to 600, else None."""
    if v is None or not _DIGITS.fullmatch(v):
        return None
    n = int(v)
    return n if DIST_YD[0] <= n <= DIST_YD[1] else None


def state_from_url(qs):
    """The page state from a query string. Never raises on a string: each key missing or not valid falls back to its
    default on its own, then the spot rules apply (CONTRACT.md, URL rules)."""
    q = _query(qs)
    sit = q.get("s") if q.get("s") in SITUATIONS else DEFAULT_SITUATION
    preset = PRESETS[sit]
    ref = _dist(q.get("r"))
    if ref is None:
        ref = preset["ref"]
    spots = {}
    for oid, _rule, _pen, fixed in _OPTIONS[sit]:
        p_yd, p_lie = preset["spots"][oid]
        v = q.get(oid)
        if oid in LATERAL:
            yd, lie = ref, (v if v in LIES else p_lie)
        else:
            d, _, l = (v or "").partition("-")
            yd = _dist(d)
            yd = p_yd if yd is None else yd
            lie = l if l in LIES else p_lie
        if lie == "tee" and oid != "sd":
            lie = p_lie
        if fixed is not None:
            lie = fixed
        if oid in ON_LINE and yd < ref:
            yd = ref
        spots[oid] = (yd, lie)
    return {
        "situation": sit,
        "e5": q.get("e") == "1",
        "baseline": _HCP.get(q.get("h"), DEFAULT_BASELINE),
        "units": q.get("u") if q.get("u") in UNITS else "yd",
        "ref": ref,
        "spots": spots,
    }


def url_from_state(st):
    """The share link's query string: every input, in a fixed key order."""
    parts = [f"s={st['situation']}"]
    if st["situation"] == "lost" and st["e5"]:
        parts.append("e=1")
    parts.append(f"h={st['baseline']}")
    parts.append(f"u={st['units']}")
    parts.append(f"r={st['ref']}")
    for oid, _rule, _pen, _fixed in _OPTIONS[st["situation"]]:
        yd, lie = st["spots"][oid]
        parts.append(f"{oid}={lie}" if oid in LATERAL else f"{oid}={yd}-{lie}")
    return "&".join(parts)
