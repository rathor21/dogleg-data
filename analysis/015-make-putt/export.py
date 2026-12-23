"""Site export for tool 015, make-putt odds.

    python export.py

Writes:
  site/make-putt/tests/parity_fixture.json
      make, p1, fit and half rows shaped per CONTRACT.md "JS port and parity", plus the constants, bad inputs and
      extra page states. tests/parity.mjs replays them against makeputt.js and view.js.
  analysis/015-make-putt/results/published.json
      Every number the page prints, for its default screen ("default") and for each browser scenario in
      eval/make-putt/cases.json ("scenarios", keyed by case id), worked through makeputt.py with page_view()
      below, which mirrors site/make-putt/view.js. Text fields are the exact strings the page prints.
  analysis/015-make-putt/results/fit.csv      one row per handicap in HCPS: sa, RMS, each band printed and modeled
  analysis/015-make-putt/results/curves.csv   ft 2 to 40 by 0.5: Tour and hcp 0 to 30 (MODELED, blank past 14 ft)

Deterministic: sorted keys, floats as Python repr (full precision).
"""

import csv
import json
import math
import os
import re
import sys
from urllib.parse import parse_qs

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import makeputt as M  # noqa: E402

REPO = os.path.normpath(os.path.join(HERE, "..", ".."))
SITE = os.path.join(REPO, "site", "make-putt")
FIXTURE_OUT = os.path.join(SITE, "tests", "parity_fixture.json")
RESULTS = os.path.join(HERE, "results")
PUBLISHED_OUT = os.path.join(RESULTS, "published.json")
FIT_OUT = os.path.join(RESULTS, "fit.csv")
CURVES_OUT = os.path.join(RESULTS, "curves.csv")
CASES = os.path.join(REPO, "eval", "make-putt", "cases.json")

MINUS = "\u2212"
FT_M = 0.3048
LADDER_FT = (3, 4, 5, 6, 8, 10, 12, 14, 20, 30)
HALF_ROWS = (
    ("Tour, ShotLink 2003 to 2010", 8, "S1"),
    ("Golfers who shoot 90", 5, "S1"),
    ("Pros, rounds of 64 to 79", 8.2, "S5"),
    ("Amateurs, rounds of 70 to 83", 5.8, "S5"),
    ("Amateurs, rounds of 84 to 97", 5.1, "S5"),
    ("Amateurs, rounds of 97 to 120", 3.8, "S5"),
)


# ---------------------------------------------------------------- number formats, mirrored in view.js

def _units(x, dp):
    return int(math.floor(abs(x) * math.pow(10, dp) + 0.5 + 1e-9))


def fmt(x, dp):
    k = _units(x, dp)
    sign = MINUS if x < 0 and k != 0 else ""
    if dp == 0:
        return f"{sign}{k:,}"
    p = int(math.pow(10, dp))
    return f"{sign}{k // p:,}.{str(k % p).rjust(dp, '0')}"


def trim(x, dp):
    s = fmt(x, dp)
    if "." in s:
        s = s.rstrip("0").rstrip(".")
    return s


def art(h):
    return "an" if h in (8, 11, 18) or 80 <= h < 90 else "a"


NUM_RE = re.compile(r"[+-]?(\d+(\.\d*)?|\.\d+)", re.ASCII)


def _num(v):
    if v is None:
        return None
    s = v.strip()
    if not NUM_RE.fullmatch(s):
        return None
    x = float(s)
    return x if math.isfinite(x) else None


def parse_query(q):
    p = {k: v[-1] for k, v in parse_qs(q or "", keep_blank_values=True).items()}
    d, h, g = _num(p.get("d")), _num(p.get("h")), _num(p.get("g"))
    return {
        "d": d if d is not None and M.LENGTH_FT[0] <= d <= M.LENGTH_FT[1] else M.DEFAULT_FT,
        "h": int(h) if h is not None and h == int(h) and M.HCP_INPUT[0] <= h <= M.HCP_INPUT[1] else M.DEFAULT_HCP,
        "m": p.get("m") == "1",
        "v": p.get("v") == "1",
        "g": g if g is not None and 0 <= g <= 100 else None,
    }


def page_view(st):
    """Everything the page prints for a state; mirrors pageView in site/make-putt/view.js."""
    metric = st["m"]
    u = "m" if metric else "ft"

    def len_num(ft):
        return fmt(ft * FT_M, 1) if metric else trim(ft, 1)

    def ln(ft):
        return f"{len_num(ft)} {u}"

    def len1(ft):
        return f"{fmt(ft * FT_M if metric else ft, 1)} {u}"

    def band(lo, hi):
        if lo == 0:
            return f"under {ln(hi)}"
        if hi is None:
            return f"over {ln(lo)}"
        return f"{len_num(lo)}-{len_num(hi)} {u}"

    def pct(x):
        return f"{fmt(x, 0)}%"

    d, h = st["d"], st["h"]
    x = M.make(d, h)
    revealed = st["v"] or st["g"] is not None
    state = x["state"]
    est = x["basis"] == "modeled"  # past Arccos' last handicap: an estimate
    L = ln(d)
    a = art(h)
    tp = fmt(x["tour_pct"], 0)
    hp = fmt(x["hcp_pct"], 0) if state == "model" else ""
    stop = f"{ln(M.AMATEUR_FT[1])} (14 ft)" if metric else ln(M.AMATEUR_FT[1])

    v = {
        "unit": u, "metric": metric, "revealed": revealed, "state": state, "ft": d, "hcp": h,
        "len_text": L, "len_field": len_num(d), "hcp_field": str(h),
        "tour_line_note": f"8 ft is {ln(8)}." if metric else "",
        "tour_text": f"{tp}%",
        "hcp_text": f"{hp}%" if hp else "",
        "ans_label": f"{h} handicap from {L}",
        "caution": {"model": "ESTIMATE, past the Arccos data" if est else "MODELED from Arccos bands", "hcp_no_source": "No source covers handicaps above 30",
                    "past_data": f"The handicap data stop at {stop}"}[state],
        "note": {
            "model": f"No Arccos band covers {a} {h} handicap. The page widens the 20 handicap curve by how much Shot Scope's 3 to 6 ft make percent falls past 20." if est else "",
            "hcp_no_source": f"The putting data stop at 30 handicap, so the page prints no number for {a} {h} handicap. Tour still shows.",
            "past_data": f"Past {stop} the fitted curve runs at about half of what Arccos and Shot Scope print, so the page shows Tour alone.",
        }[state],
        "prompt": "" if revealed else f"Type a guess for {a} {h} handicap from {L}, or tap Show me.",
    }
    if not revealed:
        v["headline"] = ""
    elif state == "model":
        v["headline"] = f"From {L} {a} {h} handicap makes about {hp} percent of putts. A Tour player makes about {tp}."
    else:
        v["headline"] = f"From {L} a Tour player makes about {tp} percent of putts."

    gap_words = ""
    v["guess_text"] = ""
    if st["g"] is not None:
        G = trim(st["g"], 1)
        gap = M.guess_gap(st["g"], d, h)
        if gap is None:
            v["guess_text"] = f"You guessed {G} percent. The page has no number for {a} {h} handicap to check it against."
        else:
            k = fmt(abs(gap), 0)
            gap_words = "within a point" if k == "0" else f"{k} {'point' if k == '1' else 'points'} {'high' if gap > 0 else 'low'}"
            v["guess_text"] = (f"You guessed {G} percent, within a point of the model's {hp}." if k == "0"
                               else f"You guessed {G} percent. The model says {hp}, so your guess sits {gap_words}.")
            gap_words = f"Guess {G}: {gap_words}."

    v["s6_pills"] = [{"src": "Arccos", "band": band(b["lo_ft"], b["hi_ft"]), "who": f"{hh} hcp", "value": f"{val}%"}
                     for b in x["s6"] for hh, val in b["values"]] if revealed else []
    v["s2_pills"] = [{"src": "PGA Tour 2026", "band": band(b["lo_ft"], b["hi_ft"]), "value": f"{fmt(b['pct'], 2)}%",
                      "attempts": f"{fmt(b['attempts'], 0)} putts"} for b in x["s2"]] if revealed else []

    show_hcp = revealed and h <= M.HCP_MODEL[1]
    v["curve_hcp"] = show_hcp
    if not revealed:
        v["readout"] = f"At {L}: Tour {tp}%. Your handicap curve shows once you guess or tap Show me."
    elif state == "model":
        v["readout"] = f"At {L}: Tour {tp}%, {h} hcp {hp}% ({'ESTIMATE' if est else 'MODELED'})."
    elif state == "past_data":
        v["readout"] = f"At {L}: Tour {tp}%. {h} hcp: no data past {stop}."
    else:
        v["readout"] = f"At {L}: Tour {tp}%. No source covers {a} {h} handicap."
    if h <= M.HCPS[-1]:
        s6h = [h] if h in M.HCPS else [max(k for k in M.HCPS if k < h), min(k for k in M.HCPS if k > h)]
    else:
        s6h = []
    v["legend"] = {
        "tour": "Tour, Broadie model (S1)",
        "hcp": f"{h} hcp, {'MODELED' if h <= M.HCPS[-1] else 'ESTIMATE'}, {ln(M.AMATEUR_FT[0])} to {ln(M.AMATEUR_FT[1])}" if show_hcp else "",
        "s2": "PGA Tour 2026 bands (S2)",
        "s6": f"Arccos {' and '.join(str(k) for k in s6h)} hcp bands (S6)" if show_hcp and s6h else "",
    }
    v["s6_hcps"] = s6h if show_hcp else []
    v["axis_unit"] = u

    v["ladder_head"] = f"{h} hcp, {'MODELED' if h <= M.HCPS[-1] else 'ESTIMATE'}"
    v["ladder_note"] = "" if revealed else f"The {h} handicap column fills once you guess or tap Show me at the top."
    rows = []
    for ft in LADDER_FT:
        r = M.make(ft, h)
        if not revealed:
            cell = ""
        elif r["state"] == "hcp_no_source":
            cell = "no source above 30"
        elif r["state"] == "past_data":
            cell = f"no data past {ln(14)}"
        else:
            cell = pct(r["hcp_pct"])
        rows.append({"ft": ft, "len_text": ln(ft), "tour_text": pct(r["tour_pct"]), "hcp_text": cell, "mine": abs(ft - d) < 1e-9})
    v["ladder"] = rows

    hh = M.half_ft(h) if h <= M.HCP_MODEL[1] else None
    v["half"] = [{"who": who, "len_text": len1(ft), "src": src, "modeled": False} for who, ft, src in HALF_ROWS] + [
        {"who": "Tour, this page's model", "len_text": len1(M.half_ft()), "src": "S1", "modeled": True},
        {"who": f"{h} handicap, this page's model", "len_text": "no source above 30" if hh is None else len1(hh),
         "src": "S6", "modeled": True},
    ]
    v["three"] = [{"id": i, "band": band(lo, hi), "value": f"{fmt(p, 2)}%", "count": f"{fmt(n3, 0)} of {fmt(n, 0)}"}
                  for i, lo, hi, p, n3, n in M.S3]

    if not revealed:
        reveal = "Tap Show me at the top, or type the student's guess there."
    elif state == "model":
        reveal = f"{hp} of 100, {'an estimate past Arccos (S6), from Shot Scope (S15, S16)' if est else 'MODELED from Arccos (S6)'}. Tour: {tp} of 100 (S1)."
    elif state == "past_data":
        reveal = f"The handicap data stop at {stop}. Tour: {tp} of 100 (S1)."
    else:
        reveal = f"No source covers {a} {h} handicap. Tour: {tp} of 100 (S1)."
    tail = (f"Practice pace: roll each putt to finish no more than {ln(2)} past the hole, the window in Broadie's "
            f"model (S1), so the miss leaves a tap-in.")
    if revealed and state == "model":
        lag = f"From {L} {a} {h} handicap misses about {fmt(100 - x['hcp_pct'], 0)} of 100. {tail}"
    else:
        lag = f"From {L} a Tour player misses about {fmt(100 - x['tour_pct'], 0)} of 100. {tail}"
    v["drill"] = [
        ["Set", f"{L}, {h} handicap"],
        ["Ask", f"Out of 100 putts from here, how many does {a} {h} handicap hole? Write the guess down."],
        ["Reveal", reveal],
        ["The gap", gap_words or "Type the guess at the top to see the gap in points."],
        ["Lag practice", lag],
    ]
    return v


# ---------------------------------------------------------------- parity fixture

FTS = [2, 2.5, 3, 3.5, 4, 4.5, 5, 5.25, 5.5, 5.75, 6, 7, 8, 9, 9.5, 10, 12, 14, 14.01, 15, 20, 25, 30, 40,
       0.9 / FT_M, 1.5 / FT_M, 2.4 / FT_M, 3.7 / FT_M]
HS = [0, 2.5, 5, 7, 10, 12, 15, 17.5, 20, 21, 25, 27.5, 30, 31, 36]
EXTRA_VIEWS = ["", "d=3&h=8&v=1", "d=12&h=11&g=11", "d=14&h=20&m=1&g=0", "d=40&h=36&g=100", "d=5.5&h=12&v=1",
               "d=2&h=0&g=99.5&m=1", "d=abc&h=7.5&g=-1&m=2", "d=1e2&h=&v=0", "d=9&h=18&g=33", "d=30&h=0&v=1&m=1",
               "d=8&h=25&g=30", "d=6&h=28&v=1&m=1", "d=20&h=30&v=1", "d=8&h=31&v=1"]


def constants():
    return {
        "R_IN": M.R_IN, "T_YD": M.T_YD, "H_YD": M.H_YD, "SD": M.SD, "SA_TOUR": M.SA_TOUR, "HCPS": list(M.HCPS),
        "S6_BANDS": [list(b) for b in M.S6_BANDS], "S6": {str(k): list(v) for k, v in M.S6.items()},
        "S2": [list(b) for b in M.S2], "S3": [list(b) for b in M.S3], "S11": dict(M.S11),
        "BAND_STEPS": M.BAND_STEPS, "LENGTH_FT": list(M.LENGTH_FT), "HCP_INPUT": list(M.HCP_INPUT),
        "HCP_MODEL": list(M.HCP_MODEL), "SS_BAND": list(M.SS_BAND),
        "SS_PAST_20": [[h, v, v20] for h, (v, v20) in sorted(M.SS_PAST_20.items())], "AMATEUR_FT": list(M.AMATEUR_FT), "SA_BOUNDS": list(M.SA_BOUNDS),
        "DEFAULT_FT": M.DEFAULT_FT, "DEFAULT_HCP": M.DEFAULT_HCP,
    }


def fixture():
    mk = [{"args": {"ft": ft, "hcp": h}, "result": M.make(ft, h)} for ft in FTS for h in HS]
    p1 = [{"args": {"ft": ft, "sa_deg": sa, "sd": sd}, "result": M.p1(ft, sa, sd)}
          for ft in (2, 3, 4, 5.5, 8, 9.75, 12.25, 14, 20, 30, 40) for sa, sd in ((1.0, 0.057), (1.46, 0.057), (2.6, 0.057), (3.9, 0.08), (6.5, 0.04))]
    p1 += [{"args": {"ft": ft, "sa_deg": 7.9, "sd": 0.2}, "result": M.p1(ft, 7.9, 0.2)} for ft in (0.5, 2, 60)]
    half = [{"args": {"hcp": h}, "result": M.half_ft(h)} for h in (None, *M.HCPS)]
    gaps = [{"args": {"guess": g, "ft": ft, "hcp": h}, "result": M.guess_gap(g, ft, h)}
            for g, ft, h in ((60, 8, 15), (0, 2, 0), (100, 14, 20), (50, 20, 10), (50, 8, 25), (50, 8, 31), (33.3, 6.5, 12.5))]
    errors = [
        {"fn": "make", "args": [1.99, 15]}, {"fn": "make", "args": [40.01, 15]}, {"fn": "make", "args": [8, -1]},
        {"fn": "make", "args": [8, 36.5]}, {"fn": "make", "args": [True, 15]}, {"fn": "make", "args": ["8", 15]},
        {"fn": "make", "args": [8, None]}, {"fn": "sa_for", "args": [30.5]}, {"fn": "sa_for", "args": [-0.1]},
        {"fn": "half_ft", "args": [31]}, {"fn": "guess_gap", "args": [101, 8, 15]}, {"fn": "guess_gap", "args": [-1, 8, 15]},
        {"fn": "guess_gap", "args": [50, 1, 15]}, {"fn": "guess_gap", "args": [False, 8, 15]}, {"fn": "p1", "args": [0, 1.46]},
        {"fn": "p1", "args": [8, 0]}, {"fn": "p1", "args": [8, -1]}, {"fn": "band_mean", "args": [5, 3, 2.0]},
        {"fn": "band_mean", "args": [3, 3, 2.0]},
    ]
    for e in errors:  # every bad input must raise in Python too
        try:
            getattr(M, e["fn"])(*e["args"])
        except ValueError:
            continue
        raise AssertionError(f"{e['fn']}{e['args']} did not raise")
    views = [{"url": q, "view": page_view(parse_query(q))} for q in EXTRA_VIEWS]
    return {"constants": constants(), "make": mk, "p1": p1, "fit": M.fit(), "half": half, "gap": gaps,
            "errors": errors, "views": views}


# ---------------------------------------------------------------- results

def published():
    with open(CASES) as fh:
        cases = json.load(fh)
    return {
        "about": ("Generated by analysis/015-make-putt/export.py: every number the make-putt page prints, for its "
                  "default screen and each browser scenario (keyed by case id), worked through makeputt.py. Text "
                  "fields are the exact strings the page prints. Fixed numbers in the page's static text trace to "
                  "SOURCES.md."),
        "constants": constants(),
        "fit": M.fit(),
        "default": {"url": "", "view": page_view(parse_query(""))},
        "scenarios": {c["id"]: {"url": c.get("url", ""), "view": page_view(parse_query(c.get("url", "")))} for c in cases},
    }


def fit_rows():
    rows = []
    for f in M.fit():
        r = {"hcp": f["hcp"], "sa_deg": repr(f["sa_deg"]), "rms_pts": repr(f["rms_pts"])}
        for b in f["bands"]:
            tag = f"{b['lo_ft']}_{b['hi_ft']}ft"
            r[f"s6_{tag}"] = b["s6_pct"]
            r[f"modeled_{tag}"] = repr(b["modeled_pct"])
        rows.append(r)
    return rows


def curve_rows():
    rows = []
    for i in range(77):
        ft = 2 + i / 2
        r = {"ft": repr(ft), "tour_pct": repr(M.make(ft, 0)["tour_pct"])}
        for h in range(31):
            p = M.make(ft, h)["hcp_pct"]
            r[f"hcp_{h}"] = "" if p is None else repr(p)
        rows.append(r)
    return rows


def _write_json(path, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w") as fh:
        json.dump(obj, fh, indent=1, sort_keys=True, ensure_ascii=False)
        fh.write("\n")


def _write_csv(path, rows):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)


def main():
    _write_json(FIXTURE_OUT, fixture())
    _write_json(PUBLISHED_OUT, published())
    _write_csv(FIT_OUT, fit_rows())
    _write_csv(CURVES_OUT, curve_rows())
    print(f"wrote {FIXTURE_OUT}\nwrote {PUBLISHED_OUT}\nwrote {FIT_OUT}\nwrote {CURVES_OUT}")


if __name__ == "__main__":
    main()
