"""Site export for tool 017, putt start-line lab.

    python export.py

Writes:
  site/putt-start-line/tests/parity_fixture.json
      make and text rows shaped per CONTRACT.md "JS port and parity", plus the constants, bad inputs and extra page
      states. tests/parity.mjs replays them against startline.js and view.js.
  site/putt-start-line/data/checks.json
      015's real make rates (Tour 2 to 20 ft, 15 hcp 2 to 14 ft) for the chart's dotted check lines, from checks.csv.
  analysis/017-putt-start-line/results/published.json
      Every number the page prints, for its default screen ("default") and for each browser scenario in
      eval/putt-start-line/cases.json ("scenarios", keyed by case id), worked through startline.py with page_view()
      below, which mirrors site/putt-start-line/view.js. Text fields are the exact strings the page prints.
      "constants" holds the source values the page prints as they stand.
  analysis/017-putt-start-line/results/grid.csv
      One row per length from 0.5 to 6.0 m by 0.1 m: centred make chance for each preset at each speed.
  analysis/017-putt-start-line/results/ladder.csv
      Start tolerance, dying and firm, at LADDER_M then LADDER_FT.
  analysis/017-putt-start-line/results/answers_ft.csv
      The prerendered answer table: tolerance and centred make chance by preset, firm, at LADDER_FT.
  analysis/017-putt-start-line/results/checks.csv
      015's tour_pct (2 to 20 ft) and hcp_15 (2 to 14 ft), copied from analysis/015-make-putt/results/curves.csv.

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

import startline as S  # noqa: E402

REPO = os.path.normpath(os.path.join(HERE, "..", ".."))
SITE = os.path.join(REPO, "site", "putt-start-line")
FIXTURE_OUT = os.path.join(SITE, "tests", "parity_fixture.json")
CHECKS_JSON_OUT = os.path.join(SITE, "data", "checks.json")
RESULTS = os.path.join(HERE, "results")
PUBLISHED_OUT = os.path.join(RESULTS, "published.json")
GRID_OUT = os.path.join(RESULTS, "grid.csv")
LADDER_OUT = os.path.join(RESULTS, "ladder.csv")
ANSWERS_OUT = os.path.join(RESULTS, "answers_ft.csv")
CHECKS_OUT = os.path.join(RESULTS, "checks.csv")
CASES = os.path.join(REPO, "eval", "putt-start-line", "cases.json")
CURVES_015 = os.path.join(REPO, "analysis", "015-make-putt", "results", "curves.csv")

MINUS = "\u2212"
TIMES = "\u00d7"

# S2: Tour individual SDs, deg, face at impact and path at impact
S2_SD_FACE = 0.70
S2_SD_PATH = 0.83
# S10: 31 golfers, handicap 18.7
S10_N = 31
S10_HCP = 18.7
STIMP_FIRM = 10  # the firm speed rolls about 17 in past at stimp 10 (012 S1, S6)

PRESET_INFO = {
    "tour": {"name": "Tour top", "src": "S1's fit", "rel": "relative to your aim"},
    "elite": {"name": "Elite", "src": "S1 Table I", "rel": "relative to your aim"},
    "hcp10": {"name": "10 hcp", "src": "S1's fit", "rel": "relative to your aim"},
    "amateur": {"name": "Amateur average", "src": "S10, derived", "rel": "relative to the target, aim included"},
}


# ---------------------------------------------------------------- number formats, mirrored in view.js

def _units(x, dp):
    return int(math.floor(abs(x) * 10.0 ** dp + 0.5))


def fmt(x, dp):
    """x rounded half up on its absolute value to dp places, with a typographic minus."""
    k = _units(x, dp)
    sign = MINUS if x < 0 and k != 0 else ""
    if dp == 0:
        return f"{sign}{k}"
    p = 10 ** dp
    return f"{sign}{k // p}.{str(k % p).rjust(dp, '0')}"


def paren(s):
    return f"({s})" if s.startswith(MINUS) else s


NUM_RE = re.compile(r"[+-]?(\d+(\.\d*)?|\.\d+)", re.ASCII)


def _num(v):
    if v is None:
        return None
    s = v.strip()
    if not NUM_RE.fullmatch(s):
        return None
    x = float(s)
    return x if math.isfinite(x) else None


def _step(x, box, dp):
    """x rounded half up to its step when inside box, else None. Never -0.0."""
    if x is None or not box[0] <= x <= box[1]:
        return None
    return S.round_half_up(x, dp) + 0.0


def parse_query(q):
    p = {k: v[-1] for k, v in parse_qs(q or "", keep_blank_values=True).items()}
    metric = p.get("m") == "1"
    d = _num(p.get("d"))
    if metric:
        dd = _step(d, S.URL_M, 1)
        d = dd if dd is not None else S.DEFAULT_M
    else:
        dd = _step(d, S.LEN_FT, 0)
        d = int(dd) if dd is not None else S.DEFAULT_FT
    f = _step(_num(p.get("f")), S.FACE, 1)
    pa = _step(_num(p.get("p")), S.PATH, 1)
    sd = _step(_num(p.get("sd")), S.SD, 2)
    keys = [k for k, _, _ in S.PRESETS]
    return {
        "d": d,
        "f": 0.0 if f is None else f,
        "p": 0.0 if pa is None else pa,
        "c": p.get("c") if p.get("c") in keys else S.DEFAULT_PRESET,
        "sd": sd,
        "v": p.get("v") if p.get("v") in S.SPEEDS else S.DEFAULT_SPEED,
        "m": metric,
    }


def preset_sd(key):
    return next(sd for k, sd, _ in S.PRESETS if k == key)


def page_view(st):
    """Everything the page prints for a state; mirrors pageView in site/putt-start-line/view.js."""
    metric = st["m"]
    unit = "m" if metric else "ft"
    d_m = st["d"] if metric else st["d"] * S.FT
    f, pa, v = st["f"], st["p"], st["v"]
    typed = st["sd"] is not None
    sd = st["sd"] if typed else preset_sd(st["c"])

    def ln(x):
        return f"{fmt(x, 1)} m" if metric else f"{fmt(x, 0)} ft"

    L = ln(st["d"])
    r = S.make(d_m, f, pa, sd, v)
    sd_t = fmt(sd, 2)
    if typed:
        spread_name = f"your own spread, {sd_t} deg (your number)"
        spread_short = f"your number {sd_t} deg"
        spread_note = (f"{sd_t} deg: your number. The presets come from S1, relative to your aim, and S10, relative to "
                       f"the target.")
    else:
        info = PRESET_INFO[st["c"]]
        spread_name = f"{info['name'].lower() if st['c'] != 'hcp10' else info['name']} spread {sd_t} deg ({info['src']})"
        spread_short = f"{info['name']} {sd_t} deg, {info['src']}"
        spread_note = f"{info['name']} {sd_t} deg: {info['src']}, {info['rel']}."

    start_text = "Starts " + S.deg_text(r["start"])
    unit_miss = "m" if metric else "ft"
    if r["drops"]:
        result_text = "drops"
    else:
        mt = S.miss_text(r["miss_m"], unit_miss)
        if mt.startswith("0.0 "):
            mt = "under 0.1 " + mt.split(" ")[1]
        result_text = f"misses {mt} {r['side']} of the edge"

    def side_words(x, pos, neg):
        if x > 0:
            return f"right ({pos})"
        if x < 0:
            return f"left ({neg})"
        return "square"

    vw = {
        "unit": unit, "metric": metric, "d": st["d"], "d_m": d_m, "face": f, "path": pa, "sd": sd, "typed": typed,
        "preset": st["c"], "speed": v,
        "len_text": L, "len_field": fmt(st["d"], 1) if metric else fmt(st["d"], 0),
        "face_field": fmt(f, 1), "path_field": fmt(pa, 1), "sd_field": sd_t if typed else "",
        "face_side": side_words(f, "open", "closed"), "path_side": side_words(pa, "in-to-out", "out-to-in"),
        "ans_label": f"{L} putt \u00b7 {v} speed \u00b7 {spread_short}",
        "start_text": start_text, "result_text": result_text, "drops": r["drops"],
        "spread_note": spread_note,
    }

    # the split
    vw["split"] = {
        "wf": fmt(S.WF, 2), "face": paren(fmt(f, 1)), "wp": fmt(1 - S.WF, 2), "path": paren(fmt(pa, 1)),
        "sum": fmt(r["start"], 2),
    }
    vw["split_range"] = f"{fmt(S.WF_RANGE[0], 2)} to {fmt(S.WF_RANGE[1], 2)}"

    def adds(x):
        t = S.deg_text(x)
        return "nothing" if t == "straight" else t
    vw["split_parts"] = f"Face adds {adds(r['from_face'])}, path adds {adds(r['from_path'])}."

    # the make chance
    def chance(p):
        t = S.pct_text(p)
        return f"About {t}" if t[0].isdigit() else t[0].upper() + t[1:]
    vw["caution"] = "Start line alone. Read, speed and the green add misses on top."
    vw["chance_text"] = f"{chance(r['p'])} from {L}"
    inputs = f"{L}, {v}, face {fmt(f, 1)}, path {fmt(pa, 1)}"
    vw["chance_ctx"] = f"{inputs}. {start_text}, {result_text}. {spread_name[0].upper() + spread_name[1:]}."
    rows = []
    if S.deg_text(r["start"]) != "straight":
        rows.append({"who": "Your spread, starting straight", "src": "",
                     "val": S.pct_text(S.p_make(d_m, 0, sd, v))})
    for key in [k for k in ("tour", "elite") if typed or k != st["c"]]:
        info = PRESET_INFO[key]
        rows.append({"who": f"{info['name']} {fmt(preset_sd(key), 2)} deg, your start", "src": "S1",
                     "val": S.pct_text(S.p_make(d_m, r["start"], preset_sd(key), v))})
    vw["chance_rows"] = rows

    # the picture
    hole = f"{fmt(2 * S.RH * 100, 1)} cm" if metric else f"{fmt(2 * S.RH / S.IN, 2)} in"
    catch = S.miss_text(2 * r["w_m"], unit_miss)
    off = S.miss_text(abs(r["offset_m"]), unit_miss)
    at_hole = ("At the hole the start line runs through the centre." if r["side"] == "centre" or off.startswith("0.0 ")
               else f"At the hole the start line sits {off} {r['side']} of centre.")
    width = (f"The hole is {hole} across, and a dying putt can use all of it." if v == "dying"
             else f"The hole is {hole} across; at firm speed the ball needs the middle {catch}.")
    vw["picture_readout"] = f"{inputs}. {start_text}, so it {result_text}. {at_hole}"
    vw["picture_width"] = width
    vw["picture_fan"] = f"Fans: 1 and 2 SD around the start line, {spread_name}."
    vw["catch_text"] = catch

    # the chart
    lo, hi = (1.0, 6.0) if metric else (3, 20)
    vw["chart_lo"] = min(lo, st["d"])
    vw["chart_hi"] = hi
    vw["chart_ctx"] = f"Make chance from start line alone against length, {v} speed, {L} marked."
    vw["chart_rows"] = [
        {"key": "you", "who": f"Your start and spread ({S.deg_text(r['start'])}, {sd_t} deg)", "val": S.pct_text(r["p"])},
        {"key": "tour", "who": f"Tour top {fmt(preset_sd('tour'), 2)} deg, straight (S1)",
         "val": S.pct_text(S.p_make(d_m, 0, preset_sd("tour"), v))},
        {"key": "elite", "who": f"Elite {fmt(preset_sd('elite'), 2)} deg, straight (S1)",
         "val": S.pct_text(S.p_make(d_m, 0, preset_sd("elite"), v))},
    ]
    vw["chart_at"] = f"At {L}:"
    vw["chart_checks"] = "Dotted: real make rates from 015, all causes, Tour 2 to 20 ft and 15 hcp 2 to 14 ft."

    # the ladder
    lad = []
    s3 = {ft: sdeg for ft, sdeg, _ in S.S3_TOL}
    for x in (S.LADDER_M if metric else S.LADDER_FT):
        dm = x if metric else x * S.FT
        row = {"len_text": ln(x), "dying": fmt(S.tol_deg(dm, "dying"), 2), "firm": fmt(S.tol_deg(dm, "firm"), 2),
               "s3": "", "mine": abs(x - st["d"]) < 1e-9}
        if not metric:
            row["s3"] = fmt(s3[x], 2) if x in (3, 6, 10) else ("past S3's 12 ft" if x > 12 else "")
        lad.append(row)
    vw["ladder"] = lad
    s10 = S.S3_TOL[7]
    vw["ladder_s3_line"] = ("" if not metric else
                            f"S3's robot gives {fmt(s10[1], 2)} deg at {s10[0]} ft ({fmt(s10[0] * S.FT, 2)} m), no "
                            f"speed stated; the model gives {fmt(S.tol_deg(s10[0] * S.FT, 'dying'), 2)} deg dying.")
    vw["ladder_you"] = (f"Your putt starts straight, inside the {fmt(r['tol'], 2)} deg at {L}, {v}: it {result_text}."
                        if S.deg_text(r["start"]) == "straight" else
                        f"Your putt starts {S.deg_text(r['start'])}, against {fmt(r['tol'], 2)} deg at {L}, {v}: "
                        f"it {result_text}.")

    # impact, speed, coach
    vw["impact_text"] = (f"A strike 5 mm off centre turns the start about {fmt(5 * S.IMPACT_DEG_PER_MM, 2)} deg (S1). "
                         f"The sources do not say which way toe and heel turn it.")
    a = S.VS ** 2 / (2 * S.FT * STIMP_FIRM)
    past = S.SPEEDS["firm"] ** 2 / (2 * a)
    past_t = f"{fmt(past * 100, 0)} cm" if metric else f"{fmt(past / S.IN, 0)} in"
    vw["speed_note"] = (f"Firm: {fmt(S.SPEEDS['firm'], 2)} m/s at the hole, about {past_t} past at stimp "
                        f"{STIMP_FIRM}. Dying: the ball just reaches the hole (S17).")

    def one(face, path):
        x = S.make(d_m, face, path, sd, v)
        if x["drops"]:
            res = "drops"
        else:
            mt = S.miss_text(x["miss_m"], unit_miss)
            res = f"misses {'under 0.1 ' + mt.split(' ')[1] if mt.startswith('0.0 ') else mt} {x['side']} of the edge"
        return f"starts {S.deg_text(x['start'])} and {res}"
    vw["coach"] = [
        ["Fix the face first",
         f"1 deg of face moves the start {fmt(S.WF, 2)} deg; 1 deg of path moves it {fmt(1 - S.WF, 2)} deg. On this "
         f"{L} putt at {v} speed, a face 1.0 deg open alone {one(1.0, 0.0)}. A path 1.0 deg out-to-in alone "
         f"{one(0.0, -1.0)}."],
        ["Measure the face",
         "Read the face angle at impact, relative to the aim, from SAM PuttLab, Quintic or Trackman. Type it above "
         "with the path, and the page shows where the putt starts."],
        ["Why the face",
         f"S2's Tour players vary the face {fmt(S2_SD_FACE, 2)} deg and the path {fmt(S2_SD_PATH, 2)} deg from putt "
         f"to putt. Multiply each by its share: the face spreads the start {fmt(S.WF * S2_SD_FACE, 2)} deg and the path "
         f"{fmt((1 - S.WF) * S2_SD_PATH, 2)} deg, so a steady face matters more."],
        ["The spreads",
         f"Tour top {fmt(preset_sd('tour'), 2)} and 10 hcp {fmt(preset_sd('hcp10'), 2)} deg come from S1's fit, elite "
         f"{fmt(preset_sd('elite'), 2)} deg from S1's Table I. All three count the start relative to the player's own "
         f"aim. Amateur average {fmt(preset_sd('amateur'), 2)} deg comes from S10's {S10_N} golfers and counts it "
         f"relative to the target, so aim error sits inside it."],
        ["Try",
         "Type the student's face and path, then switch the spread from Amateur average to Tour top and watch the "
         "fan narrow."],
    ]
    return vw


# ---------------------------------------------------------------- fixture

MAKE_D = [0.5, 0.6096, 1, 1.7, 2, 3, 3.048, 3.9624, 4, 6, 6.096, 6.1]
MAKE_FACE = [-3, -1, 0, 0.1, 1, 3]
MAKE_PATH = [-5, -2, 0, 2, 5]
MAKE_SD = [0.2, 0.39, 0.59, 0.81, 0.87, 2.0]
EXTRA_VIEWS = ["", "d=2&f=3&p=5&sd=0.2", "d=20&f=-3&p=-5&sd=2", "m=1&d=0.5&f=0.04&p=-0.04", "m=1&d=6&c=elite&v=dying",
               "d=abc&f=x&p=&c=pro&sd=9&v=fast&m=2", "d=12.5&f=0.25&p=-0.25&sd=0.555", "d=1&f=4&p=-6&sd=0.1",
               "m=1&d=3.05&f=-1&p=1&c=hcp10", "d=13&f=1&v=dying&m=1", "d=19.6&f=-0.05&p=0.15&c=tour",
               "f=0.17&p=-0.83", "d=6&f=0.6&p=0&c=amateur&v=dying"]


def constants():
    return {
        "WF": S.WF, "WF_RANGE": list(S.WF_RANGE), "IMPACT_DEG_PER_MM": S.IMPACT_DEG_PER_MM,
        "RH": S.RH, "VC": S.VC, "VS": S.VS, "FT": S.FT, "IN": S.IN, "SPEEDS": dict(S.SPEEDS),
        "PRESETS": [list(p) for p in S.PRESETS], "LEN_M": list(S.LEN_M), "URL_M": list(S.URL_M),
        "LEN_FT": list(S.LEN_FT), "FACE": list(S.FACE), "PATH": list(S.PATH), "SD": list(S.SD),
        "DEFAULT_FT": S.DEFAULT_FT, "DEFAULT_M": S.DEFAULT_M, "DEFAULT_PRESET": S.DEFAULT_PRESET,
        "DEFAULT_SPEED": S.DEFAULT_SPEED, "LADDER_M": list(S.LADDER_M), "LADDER_FT": list(S.LADDER_FT),
        "S3_TOL": [list(r) for r in S.S3_TOL],
    }


def text_rows():
    deg = [0, 0.004, -0.0049, 0.005, -0.005, 0.0051, 0.125, -0.125, 0.145, 0.17, -0.17, 0.33, -0.33, 0.49, 0.5,
           -0.51, 0.625, 0.83, -0.83, 0.995, 1.005, 2.49, -2.49, 3.0, 3.34, -3.34, 0.1 * 3, 0.83 * 0.6]
    pct = [0, 0.001, 0.0049, 0.005, 0.0051, 0.035, 0.125, 0.5, 0.5004114, 0.6243741, 0.625, 0.75, 0.94499, 0.945,
           0.9949, 0.99499, 0.995, 0.9951, 0.999, 1.0, 1e-30]
    miss = [0, 0.0001, 0.0005, 0.00125, 0.003948985, 0.0049, 0.00635, 0.015875, 0.016941429, 0.0254, 0.04591592,
            0.082, 0.2240836, 0.5]
    out = [{"fn": "deg_text", "args": [x], "result": S.deg_text(x)} for x in deg]
    out += [{"fn": "pct_text", "args": [p], "result": S.pct_text(p)} for p in pct]
    out += [{"fn": "miss_text", "args": [m, u], "result": S.miss_text(m, u)} for m in miss for u in ("m", "ft")]
    out += [{"fn": "round_half_up", "args": [x, dp], "result": S.round_half_up(x, dp)}
            for x in (0.125, -0.125, 0.145, 2.5, -2.5, 0.05, 6.05, 12.6, 0.555) for dp in (0, 1, 2)]
    return out


def fixture():
    mk = []
    for d in MAKE_D:
        for face in MAKE_FACE:
            for path in MAKE_PATH:
                for sd in MAKE_SD:
                    for speed in ("dying", "firm"):
                        # every preset and both speeds on a thinned grid, all of them at the default spread
                        if sd != 0.87 and (face + path) % 2 != 0:
                            continue
                        mk.append({"args": {"d": d, "face": face, "path": path, "sd": sd, "speed": speed},
                                   "result": S.make(d, face, path, sd, speed)})
    tol = [{"args": {"d": d, "speed": s}, "result": S.tol_deg(d, s)} for d in MAKE_D for s in ("dying", "firm")]
    errors = [
        {"fn": "make", "args": [0.49, 0, 0, 0.87]}, {"fn": "make", "args": [6.11, 0, 0, 0.87]},
        {"fn": "make", "args": [3, 3.1, 0, 0.87]}, {"fn": "make", "args": [3, -3.1, 0, 0.87]},
        {"fn": "make", "args": [3, 0, 5.1, 0.87]}, {"fn": "make", "args": [3, 0, -5.1, 0.87]},
        {"fn": "make", "args": [3, 0, 0, 0.19]}, {"fn": "make", "args": [3, 0, 0, 2.01]},
        {"fn": "make", "args": [3, 0, 0, 0.87, "fast"]}, {"fn": "make", "args": [3, 0, 0, 0.87, None]},
        {"fn": "make", "args": [True, 0, 0, 0.87]}, {"fn": "make", "args": ["3", 0, 0, 0.87]},
        {"fn": "make", "args": [3, 0, None, 0.87]}, {"fn": "tol_deg", "args": [0, "dying"]},
        {"fn": "half_width_m", "args": ["Firm"]}, {"fn": "p_make", "args": [3, 0, 0, "firm"]},
        {"fn": "pct_text", "args": [1.01]}, {"fn": "pct_text", "args": [-0.01]},
        {"fn": "miss_text", "args": [-0.001, "m"]}, {"fn": "miss_text", "args": [0.01, "cm"]},
        {"fn": "start_deg", "args": [3.5, 0]}, {"fn": "deg_text", "args": ["0.5"]},
    ]
    for e in errors:  # every bad input must raise in Python too
        try:
            getattr(S, e["fn"])(*e["args"])
        except ValueError:
            continue
        raise AssertionError(f"{e['fn']}{e['args']} did not raise")
    views = [{"url": q, "view": page_view(parse_query(q))} for q in EXTRA_VIEWS]
    return {"constants": constants(), "make": mk, "tol": tol, "text": text_rows(), "errors": errors, "views": views}


# ---------------------------------------------------------------- results

def published():
    with open(CASES) as fh:
        cases = json.load(fh)
    return {
        "about": ("Generated by analysis/017-putt-start-line/export.py: every number the putt start-line page "
                  "prints, for its default screen and each browser scenario (keyed by case id), worked through "
                  "startline.py. Text fields are the exact strings the page prints. constants holds the source "
                  "values the page prints."),
        "constants": constants(),
        "sources": {"S2_SD_FACE": S2_SD_FACE, "S2_SD_PATH": S2_SD_PATH, "S10_N": S10_N, "S10_HCP": S10_HCP,
                    "STIMP_FIRM": STIMP_FIRM, "half_width_firm_m": S.half_width_m("firm"),
                    "hole_mm": 2 * S.RH * 1000, "face_share_pct": round(100 * S.WF),
                    "path_share_pct": round(100 * (1 - S.WF))},
        "headline": {
            "about": "The meta description, the intro and the prerendered lead: a 1 deg open face and a 1 deg "
                     "out-to-in path alone on a dying 4 m putt, amateur average spread.",
            "face_open_4m_dying": S.make(4, 1, 0, 0.87, "dying"),
            "path_out_in_4m_dying": S.make(4, 0, -1, 0.87, "dying"),
            "face_open_texts": [S.deg_text(0.83), S.miss_text(S.make(4, 1, 0, 0.87, "dying")["miss_m"], "m")],
            "path_out_in_texts": [S.deg_text(-0.17)],
        },
        "default": {"url": "", "view": page_view(parse_query(""))},
        "scenarios": {c["id"]: {"url": c.get("url", ""), "view": page_view(parse_query(c.get("url", "")))} for c in cases},
    }


def grid_rows():
    rows = []
    for i in range(56):
        d = round(0.5 + 0.1 * i, 10)
        r = {"d_m": repr(d)}
        for key, sd, _ in S.PRESETS:
            for speed in ("dying", "firm"):
                r[f"{key}_{speed}"] = repr(S.p_make(d, 0, sd, speed))
        rows.append(r)
    return rows


def ladder_rows():
    rows = [{"unit": "m", "len": x, "tol_dying": repr(S.tol_deg(x, "dying")), "tol_firm": repr(S.tol_deg(x, "firm"))}
            for x in S.LADDER_M]
    rows += [{"unit": "ft", "len": x, "tol_dying": repr(S.tol_deg(x * S.FT, "dying")),
              "tol_firm": repr(S.tol_deg(x * S.FT, "firm"))} for x in S.LADDER_FT]
    return rows


def answer_rows():
    rows = []
    for x in S.LADDER_FT:
        d = x * S.FT
        r = {"ft": x, "tol_dying": repr(S.tol_deg(d, "dying")), "tol_firm": repr(S.tol_deg(d, "firm"))}
        for key, sd, _ in S.PRESETS:
            r[f"{key}_firm"] = repr(S.p_make(d, 0, sd, "firm"))
        rows.append(r)
    return rows


def check_rows():
    with open(CURVES_015) as fh:
        src = [r for r in csv.DictReader(fh) if float(r["ft"]) <= 20]
    return [{"ft": r["ft"], "m": repr(float(r["ft"]) * S.FT), "tour_pct": r["tour_pct"], "hcp_15": r["hcp_15"]}
            for r in src]


def _write_json(path, obj, indent=1):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w") as fh:
        json.dump(obj, fh, indent=indent, sort_keys=True, ensure_ascii=False)
        fh.write("\n")


def _write_csv(path, rows):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)


def main():
    checks = check_rows()
    _write_json(FIXTURE_OUT, fixture())
    _write_json(PUBLISHED_OUT, published())
    _write_csv(GRID_OUT, grid_rows())
    _write_csv(LADDER_OUT, ladder_rows())
    _write_csv(ANSWERS_OUT, answer_rows())
    _write_csv(CHECKS_OUT, checks)
    _write_json(CHECKS_JSON_OUT, {
        "about": "015's real make rates, all causes, percent (analysis/017-putt-start-line/results/checks.csv).",
        "ft": [float(r["ft"]) for r in checks],
        "tour_pct": [float(r["tour_pct"]) for r in checks],
        "hcp_15": [float(r["hcp_15"]) if r["hcp_15"] else None for r in checks],
    })
    for p in (FIXTURE_OUT, PUBLISHED_OUT, GRID_OUT, LADDER_OUT, ANSWERS_OUT, CHECKS_OUT, CHECKS_JSON_OUT):
        print(f"wrote {os.path.relpath(p, REPO)}")


if __name__ == "__main__":
    main()
