"""Site export for tool 016, hole-in-one odds.

    python export.py

Writes:
  site/hole-in-one/tests/parity_fixture.json
      make, area, ring and round3 rows shaped per CONTRACT.md "JS port and parity", plus the constants, bad inputs and
      extra page states. tests/parity.mjs replays them against ace.js and view.js.
  analysis/016-hole-in-one/results/published.json
      Every number the page prints, for its default screen ("default") and for each browser scenario in
      eval/hole-in-one/cases.json ("scenarios", keyed by case id), worked through ace.py with page_view() below,
      which mirrors site/hole-in-one/view.js. Text fields are the exact strings the page prints. "constants" holds
      the source values the page prints as they stand (S1, S2, S4 to S7, S10, 012's capture constants).
  analysis/016-hole-in-one/results/grid.csv
      One row per length from 100 to 250 yd by 5 yd at stimp 10: tour_ft, tour_n and hcp_0_n to hcp_25_n.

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

import ace as A  # noqa: E402

REPO = os.path.normpath(os.path.join(HERE, "..", ".."))
SITE = os.path.join(REPO, "site", "hole-in-one")
FIXTURE_OUT = os.path.join(SITE, "tests", "parity_fixture.json")
RESULTS = os.path.join(HERE, "results")
PUBLISHED_OUT = os.path.join(RESULTS, "published.json")
GRID_OUT = os.path.join(RESULTS, "grid.csv")
CASES = os.path.join(REPO, "eval", "hole-in-one", "cases.json")

MINUS = "\u2212"
YD_M = 0.9144
FT_M = A.FT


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
    return "an" if h in (8, 11, 18) else "a"


NUM_RE = re.compile(r"[+-]?(\d+(\.\d*)?|\.\d+)", re.ASCII)


def _num(v):
    if v is None:
        return None
    s = v.strip()
    if not NUM_RE.fullmatch(s):
        return None
    x = float(s)
    return x if math.isfinite(x) else None


def _whole(x, box):
    return x is not None and x == int(x) and box[0] <= x <= box[1]


def parse_query(q):
    p = {k: v[-1] for k, v in parse_qs(q or "", keep_blank_values=True).items()}
    y, h, s, n = (_num(p.get(k)) for k in "yhsn")
    return {
        "y": y if y is not None and A.YD_INPUT[0] <= y <= A.YD_INPUT[1] else A.DEFAULT_YD,
        "h": int(h) if _whole(h, A.HCP_INPUT) else A.DEFAULT_HCP,
        "s": int(s) if _whole(s, A.STIMP) else A.DEFAULT_STIMP,
        "n": int(n) if _whole(n, A.PAR3S) else None,
        "m": p.get("m") == "1",
    }


CLAIM_WHO = {"average": "average player", "low": "low handicapper", "tour": "tour player"}
CLAIM_SRC = {"S1": "Registry", "S2": "Insurer"}
CLAIM_ORDER = (("S1", "average"), ("S1", "low"), ("S1", "tour"), ("S2", "average"), ("S2", "tour"))


def page_view(st):
    """Everything the page prints for a state; mirrors pageView in site/hole-in-one/view.js."""
    metric = st["m"]
    u = "m" if metric else "yd"

    def len_num(yd):
        return fmt(yd * YD_M, 0) if metric else trim(yd, 1)

    def ln(yd):
        return f"{len_num(yd)} {u}"

    def ft(x):
        return f"{fmt(x * FT_M, 1)} m" if metric else f"{fmt(x, 0)} ft"

    lo, hi = int(A.YD_MODEL[0]), int(A.YD_MODEL[1])
    rng = f"{ln(lo)} to {ln(hi)} ({lo} to {hi} yd)" if metric else f"{lo} to {hi} yd"

    y, h, s, n = st["y"], st["h"], st["s"], st["n"]
    x = A.make(y, h, s)
    state = x["state"]
    L = ln(y)
    est = h > A.S10_HCPS[-1]  # past Shot Scope's last row: an estimate
    who = f"{art(h)} {h} handicap"
    scratch = None if h <= A.HCP_MODEL[1] else A.make(y, 0, s)
    s0 = None if state == "length_no_source" else A.make(y, 0, s)
    fair = any(b["id"] == "074" for b in x["s7"])
    tour_src = "PGA Tour 2026 (S7), fairway shots, no par-3 tees" if fair else "PGA Tour 2026 (S7)"

    v = {
        "unit": u, "metric": metric, "state": state, "extrap": x["extrap"], "yd": y, "hcp": h, "stimp": s, "par3s": n,
        "len_text": L, "len_field": len_num(y), "hcp_field": str(h), "stimp_field": str(s),
        "n_field": "" if n is None else str(n),
        "ans_label": f"{h} handicap from {L}, stimp {s}",
        "cautions": [], "lead": "",
        "hcp_text": A.odds_text(x["hcp_n"]) if state == "model" else "",
        "tour_text": "" if state == "length_no_source" else A.odds_text(x["tour_n"]),
        "note": "", "misses": [], "years_text": "",
    }
    ext = ["past the data, extended"] if x["extrap"] else []
    if state == "model":
        v["cautions"] = (["ESTIMATE, past 25 handicap"] if est else ["MODELED"]) + ["upper bound"] + ext
    elif state == "hcp_no_source":
        v["lead"] = "No source covers handicaps above 30"
        v["cautions"] = ["Tour MODELED", "upper bound"] + ext
    else:
        v["lead"] = f"The data cover par 3s from {rng}"

    v["note"] = {
        "model": "Upper bound: a rolling ball with the flagstick out, no bounce, spin or fly-in. Expect longer odds in real play.",
        "hcp_no_source": (f"The par-3 misses stop at 30 handicap (S10), so the page prints no odds for "
                          f"{who}. You still get the Tour figure."),
        "length_no_source": (f"No source gives par-3 misses for {L}, so the page prints no odds, Tour included. "
                             f"Set a length from {rng}."),
    }[state]
    if state == "model":
        rows = list(A._bracket(h))
        trace = f"{rows[0]} hcp row" if len(rows) == 1 else f"{rows[0]} and {rows[1]} hcp rows{', line run on' if est else ''}"
        v["misses"].append({"who": "Your mean miss", "value": ft(x["hcp_ft"]), "src": f"Shot Scope (S10), {trace}"})
    if state != "length_no_source":
        v["misses"].append({"who": "Tour mean miss", "value": ft(x["tour_ft"]), "src": tour_src})

    if n is None:
        v["years_text"] = "Type your par 3s a year to see the years to an ace." if state == "model" else ""
    elif state == "model":
        yr = A.years(x["hcp_n"], n)
        v["years_text"] = (f"About {fmt(yr, 0) if yr >= 10 else fmt(yr, 1)} years at {n} par 3s a year, "
                           f"if every par 3 you play is {L}.")
    elif state == "hcp_no_source":
        v["years_text"] = f"No years to an ace for {who}: no source covers it."
    else:
        v["years_text"] = f"Set a length from {rng} for the years to an ace."

    claims = []
    for src, k in CLAIM_ORDER:
        c = next(c for c in A.CLAIMS if c[0] == src and c[1] == k)
        claims.append({"who": f"{CLAIM_SRC[src]}, {CLAIM_WHO[k]}", "odds": f"{fmt(c[2], 0)} to 1", "src": src})
    v["claims"] = claims
    v["counts"] = [{"who": f"{tour}, {season}", "aces": f"{aces} aces", "src": src,
                    "note": "most since 1983" if season == 1994 else ""} for src, tour, season, aces in A.COUNTS]

    p_ft = x["hcp_ft"] if state == "model" else x["tour_ft"] if state == "hcp_no_source" else None
    v["pattern_ft"] = p_ft
    v["pattern_who"] = f"{h} hcp" if state == "model" else "Tour"
    if p_ft is None:
        v["pattern_readout"] = f"Set a length from {rng} to draw the pattern."
        v["ring_50"] = ""
        v["ring_90"] = ""
    else:
        v["ring_50"] = ft(A.ring_ft(p_ft, 0.5))
        v["ring_90"] = ft(A.ring_ft(p_ft, 0.9))
        v["pattern_readout"] = (f"{h} handicap from {L}: mean miss {ft(p_ft)}, Shot Scope (S10)." if state == "model"
                                else f"No source covers {who}, so this is Tour's pattern from {L}: mean miss "
                                     f"{ft(p_ft)}, PGA Tour 2026 (S7).")
    rm = A.rmax_m(s)
    area_m2 = x["area_ft2"] * A.FT * A.FT
    cup = f"{fmt(2 * A.RH * 100, 1)} cm" if metric else "4\u00bc in"
    stop = f"{fmt(rm, 1)} m" if metric else f"{fmt(rm / A.FT, 1)} ft"
    area = f"{fmt(area_m2, 3)} m\u00b2" if metric else f"{fmt(x['area_ft2'], 2)} ft\u00b2"
    v["catch_text"] = (f"The cup, {cup} across, and its catch zone: at stimp {s} a rolling ball that would stop up to "
                       f"{stop} past the hole still drops. Area {area}, about "
                       f"{fmt(area_m2 / (math.pi * A.RH * A.RH), 0)} times the cup.")

    v["chart_hcp"] = h <= A.HCP_MODEL[1]
    exs = ", past the data, extended" if x["extrap"] else ""
    if state == "model":
        v["chart_readout"] = f"At {L}{exs}: {h} hcp {v['hcp_text']} ({'ESTIMATE' if est else 'MODELED'}), Tour {v['tour_text']}."
    elif state == "hcp_no_source":
        v["chart_readout"] = f"At {L}{exs}: Tour {v['tour_text']}. No source covers {who}."
    else:
        v["chart_readout"] = f"{L} sits outside the data. Set {rng} to mark it."
    v["legend"] = {
        "hcp": f"{h} hcp, {'ESTIMATE' if est else 'MODELED'} from Shot Scope (S10)" if v["chart_hcp"] else "",
        "tour": "Tour, MODELED from PGA Tour 2026 (S7)",
        "flat": f"Dotted: held flat under the first band midpoint, {ln(A.S10_MID_YD[0])} (Tour {ln(A.S7_MID_YD[0])})",
        "ext": f"Shaded: past {ln(A.S10_MID_YD[2])}, extended past the data",
    }

    v["ladder_tag"] = f"{h} handicap, stimp {s}"
    v["ladder_hcp_head"] = f"{h} hcp"
    rows = []
    for ly in A.LADDER_YD:
        r = A.make(ly, h, s)
        rows.append({"yd": ly, "len_text": ln(ly),
                     "hcp_text": A.odds_text(r["hcp_n"]) if r["state"] == "model" else "no source above 30",
                     "tour_text": A.odds_text(r["tour_n"]), "note": "held flat" if ly < A.S10_MID_YD[0] else "",
                     "mine": abs(ly - y) < 1e-9})
    v["ladder"] = rows

    if state == "length_no_source":
        v["tighter"] = f"Set a length from {rng} to see what a tighter pattern buys."
    elif state == "hcp_no_source":
        v["tighter"] = (f"No source covers {who}. For scale, from {L} a scratch golfer's {ft(scratch['hcp_ft'])} mean "
                        f"miss (S10) gives {A.odds_text(scratch['hcp_n'])}, and Tour's {ft(x['tour_ft'])} (S7) gives "
                        f"{v['tour_text']}.")
    elif h == 0:
        v["tighter"] = (f"From {L} your {ft(x['hcp_ft'])} mean miss (S10) gives {v['hcp_text']}. Tour's "
                        f"{ft(x['tour_ft'])} (PGA Tour 2026, S7) gives {v['tour_text']}.")
    else:
        v["tighter"] = (f"If your mean miss from {L} shrank from {ft(x['hcp_ft'])} to {ft(s0['hcp_ft'])} (a scratch "
                        f"golfer's, S10), your odds would go from {v['hcp_text']} to {A.odds_text(s0['hcp_n'])}.")

    if state == "model":
        cm = (who, x["hcp_ft"], x["hcp_n"])
    elif state == "hcp_no_source":
        cm = ("a Tour player", x["tour_ft"], x["tour_n"])
    else:
        cm = None
    in_model = h <= A.HCP_MODEL[1]
    short_who = who if in_model else "a Tour player"
    near = A.make(A.S10_MID_YD[0], min(h, A.HCP_MODEL[1]), s)
    far = A.make(200, min(h, A.HCP_MODEL[1]), s)
    near_n = near["hcp_n"] if in_model else near["tour_n"]
    far_n = far["hcp_n"] if in_model else far["tour_n"]
    v["coach"] = [
        ["Pattern", f"Set a length from {rng} to see the pattern." if cm is None else
         (f"From {L} {cm[0]} misses by {ft(cm[1])} on average. Half the tee shots stop inside "
          f"{ft(A.ring_ft(cm[1], 0.5))}, nine in ten inside {ft(A.ring_ft(cm[1], 0.9))}. The odds follow the area of "
          f"that pattern.")],
        ["Halve the miss", "Halving the mean miss makes an ace four times as likely: the odds follow the pattern's area."
         if cm is None else (f"Halve the {ft(cm[1])} miss and an ace becomes four times as likely: "
                             f"{A.odds_text(cm[2] / 4)} against {A.odds_text(cm[2])}.")],
        ["Short par 3s", (f"From {ln(A.S10_MID_YD[0])} {short_who} gets {A.odds_text(near_n)}; from {ln(200)}, "
                          f"{A.odds_text(far_n)}. The pattern widens with length, so short holes give the best "
                          f"chance.")],
        ["Try", (f"Set the student's handicap, then step the length from {ln(125)} to {ln(200)} and watch the rings "
                 f"grow on the green.")],
    ]
    return v


# ---------------------------------------------------------------- fixture

YDS = [50, 80, 95, 99.9, 100, 105, 112.5, 120, 125, 130, 137.5, 140, 150, 155 / YD_M, 162.5, 165, 175, 187.5, 190,
       200, 210, 225, 225.5, 240, 250, 250.1, 260, 300]
HS = [0, 2.5, 5, 7.5, 11, 15, 20, 23, 25, 25.5, 26, 30, 31, 36]
STIMPS = [8, 10, 13]
EXTRA_VIEWS = ["", "y=240&h=15", "y=240&h=30&n=40", "y=100&h=0&m=1", "y=300&h=36&s=13&n=500", "y=169.510061&h=8&m=1",
               "y=abc&h=wood&s=7&n=0", "y=225&h=25&s=8&n=1", "y=150&h=11&n=3", "y=112.5&h=18&m=1&n=60",
               "y=50&h=0&m=1", "y=250&h=26", "y=150&h=31&n=20", "y=175&h=28&m=1&n=40"]


def constants():
    return {
        "VS": A.VS, "VC": A.VC, "RH": A.RH, "FT": A.FT,
        "S10": {str(k): list(v) for k, v in A.S10.items()}, "S10_HCPS": list(A.S10_HCPS),
        "S10_BANDS": [list(b) for b in A.S10_BANDS], "S10_MID_YD": list(A.S10_MID_YD),
        "S7": [list(r) for r in A.S7], "S7_MID_YD": list(A.S7_MID_YD),
        "CLAIMS": [list(c) for c in A.CLAIMS], "COUNTS": [list(c) for c in A.COUNTS],
        "YD_INPUT": list(A.YD_INPUT), "YD_MODEL": list(A.YD_MODEL), "HCP_INPUT": list(A.HCP_INPUT),
        "HCP_MODEL": list(A.HCP_MODEL), "STIMP": list(A.STIMP), "PAR3S": list(A.PAR3S),
        "DEFAULT_YD": A.DEFAULT_YD, "DEFAULT_HCP": A.DEFAULT_HCP, "DEFAULT_STIMP": A.DEFAULT_STIMP,
        "LADDER_YD": list(A.LADDER_YD),
    }


def fixture():
    mk = [{"args": {"yd": y, "hcp": h, "stimp": s}, "result": A.make(y, h, s)} for y in YDS for h in HS for s in STIMPS]
    area = [{"args": {"stimp": 8 + i / 2}, "result": A.catch_area_m2(8 + i / 2)} for i in range(11)]
    ring = [{"args": {"mean_ft": m, "q": q}, "result": A.ring_ft(m, q)}
            for m in (20.1666, 26.04, 37, 74.5, 111, 190, 226.5) for q in (0.1, 0.5, 0.9, 0.99)]
    r3 = [800, 835.04, 999.4, 999.5, 999.6, 1000, 1234.5, 1235.0, 1809.3267, 2563.9103, 4807.3318, 8668.2, 9994.9,
          9995, 9999.9, 14807.849, 32871.945, 45088.5, 99949, 99950, 99960, 136500.5, 200000]
    rounds = [{"args": {"n": n}, "result": A.round3(n)} for n in r3]
    odds = [{"args": {"n": n}, "result": A.odds_text(n)} for n in r3]
    yrs = [{"args": {"n": n, "par3s": k}, "result": A.years(n, k)} for n in (1, 1809.3267, 14807.849) for k in (1, 7, 60, 500)]
    prox = [{"args": {"yd": y, "hcp": h}, "result": {"hcp": A.prox_hcp(y, h), "tour": A.prox_tour(y)}}
            for y in (100, 112.5, 125, 150, 175, 199.9, 225, 250) for h in (0, 3, 12.5, 25, 28, 30)]
    errors = [
        {"fn": "make", "args": [49, 10]}, {"fn": "make", "args": [301, 10]}, {"fn": "make", "args": [150, -1]},
        {"fn": "make", "args": [150, 37]}, {"fn": "make", "args": [150, 10, 7]}, {"fn": "make", "args": [150, 10, 14]},
        {"fn": "make", "args": [True, 10]}, {"fn": "make", "args": ["150", 10]}, {"fn": "make", "args": [150, None]},
        {"fn": "prox_hcp", "args": [80, 10]}, {"fn": "prox_hcp", "args": [150, 31]}, {"fn": "prox_tour", "args": [251]},
        {"fn": "p_ace", "args": [0]}, {"fn": "p_ace", "args": [-5]}, {"fn": "sigma_ft", "args": [0]},
        {"fn": "ring_ft", "args": [50, 0]}, {"fn": "ring_ft", "args": [50, 1]}, {"fn": "years", "args": [1000, 0]},
        {"fn": "years", "args": [1000, 501]}, {"fn": "years", "args": [0.5, 10]}, {"fn": "round3", "args": [0]},
        {"fn": "round3", "args": [-3]}, {"fn": "rmax_m", "args": [7.9]}, {"fn": "catch_area_m2", "args": [13.5]},
    ]
    for e in errors:  # every bad input must raise in Python too
        try:
            getattr(A, e["fn"])(*e["args"])
        except ValueError:
            continue
        raise AssertionError(f"{e['fn']}{e['args']} did not raise")
    views = [{"url": q, "view": page_view(parse_query(q))} for q in EXTRA_VIEWS]
    return {"constants": constants(), "make": mk, "area": area, "ring": ring, "round3": rounds, "odds_text": odds,
            "years": yrs, "prox": prox, "errors": errors, "views": views}


# ---------------------------------------------------------------- results

def published():
    with open(CASES) as fh:
        cases = json.load(fh)
    return {
        "about": ("Generated by analysis/016-hole-in-one/export.py: every number the hole-in-one page prints, for its "
                  "default screen and each browser scenario (keyed by case id), worked through ace.py. Text fields "
                  "are the exact strings the page prints. constants holds the source values the page prints."),
        "constants": constants(),
        "catch": {"rmax_m_stimp10": A.rmax_m(10), "area_m2_stimp10": A.catch_area_m2(10),
                  "area_ft2_stimp10": A.catch_area_m2(10) / A.FT ** 2,
                  "cup_ratio_stimp10": A.catch_area_m2(10) / (math.pi * A.RH * A.RH)},
        "default": {"url": "", "view": page_view(parse_query(""))},
        "scenarios": {c["id"]: {"url": c.get("url", ""), "view": page_view(parse_query(c.get("url", "")))} for c in cases},
    }


def grid_rows():
    rows = []
    for i in range(31):
        y = 100 + 5 * i
        t = A.make(y, 0)
        r = {"yd": y, "tour_ft": repr(t["tour_ft"]), "tour_n": repr(t["tour_n"])}
        for h in range(31):
            r[f"hcp_{h}_n"] = repr(A.make(y, h)["hcp_n"])
        for h in range(31):
            r[f"hcp_{h}_ft"] = repr(A.make(y, h)["hcp_ft"])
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
    _write_csv(GRID_OUT, grid_rows())
    print(f"wrote {FIXTURE_OUT}\nwrote {PUBLISHED_OUT}\nwrote {GRID_OUT}")


if __name__ == "__main__":
    main()
