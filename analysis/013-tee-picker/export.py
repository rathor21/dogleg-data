"""Site export for tool 013, the tee picker.

    python export.py

Writes:
  site/tee-picker/tests/parity_fixture.json
      plan, carry and compare rows shaped per CONTRACT.md "JS port and parity", plus the constants,
      scalar functions and bad inputs. tests/parity.mjs replays them against tees.js.
  analysis/013-tee-picker/results/published.json
      Every number the page prints, for its default screen ("default") and for each browser scenario
      in eval/tee-picker/cases.json ("scenarios", keyed by case id), worked through tees.py with
      page_view() below, which mirrors site/tee-picker/view.js. Text fields are the exact strings
      the page prints. parity.mjs checks view.js against them.
  analysis/013-tee-picker/results/bands.csv
      For drives 100 to 300 yd by 5: the band, the pick under the default sets, and Back's approach.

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
SHOTS_DIR = os.path.normpath(os.path.join(HERE, "..", "009-shots-received"))
for p in (SHOTS_DIR, HERE):
    if p not in sys.path:
        sys.path.insert(0, p)

import shots  # noqa: E402
import tees as T  # noqa: E402

REPO = os.path.normpath(os.path.join(HERE, "..", ".."))
SITE = os.path.join(REPO, "site", "tee-picker")
FIXTURE_OUT = os.path.join(SITE, "tests", "parity_fixture.json")
RESULTS = os.path.join(HERE, "results")
PUBLISHED_OUT = os.path.join(RESULTS, "published.json")
BANDS_OUT = os.path.join(RESULTS, "bands.csv")
CASES = os.path.join(REPO, "eval", "tee-picker", "cases.json")

MINUS = "\u2212"
YD_M = 0.9144
NAME_MAX = 20
GROUP_WORD = {"men": "men", "women": "women"}
BAND_LABEL = {"u6": "under 6", "6-12": "6 to 12", "13-20": "13 to 20", "21+": "21 and over", "21-28": "21 to 28",
              "29+": "29 and over"}
CLUB_NAME = {"driver": "driver", "3w": "3-metal", "3h": "3-hybrid", "4i": "4-iron", "5i": "5-iron", "6i": "6-iron",
             "7i": "7-iron", "8i": "8-iron", "9i": "9-iron", "pw": "pitching wedge", "gw": "gap wedge",
             "sw": "sand wedge", "lw": "lob wedge"}
LONGLEAF_CLUB = "6i"


# ---------------------------------------------------------------- page text, mirrored in view.js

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


def hcp(x, dp):
    s = fmt(x, dp)
    return "+" + s[1:] if s.startswith(MINUS) else s


def signed1(x):
    s = fmt(x, 1)
    return s if s.startswith(MINUS) or s == "0.0" else "+" + s


def an_a(word):
    return f"{'an' if re.match(r'(8|11(?![\d.,])|18(?![\d.,])|[aeiou])', word, re.I) else 'a'} {word}"


def plural(text, one, many):
    return one if text == "1" else many


NUM_RE = re.compile(r"[+-]?(\d+(\.\d*)?|\.\d+)", re.ASCII)


def _num(v):
    if v is None:
        return None
    s = v.strip()
    if not NUM_RE.fullmatch(s):
        return None
    x = float(s)
    return x if math.isfinite(x) else None


def _inside(x, r):
    return x is not None and r[0] <= x <= r[1]


def _whole(x):
    return x is not None and x == math.floor(x)


def default_name(i, custom):
    return f"Set {i + 1}" if custom else T.DEFAULT_SETS[i][0]


def clean_name(s):
    s = re.sub(r"[,<>]", " ", s)
    s = re.sub(r"\s+", " ", s).strip()
    return s[:NAME_MAX].strip()


def parse_query(q):
    p = {k: v[-1] for k, v in parse_qs(q or "", keep_blank_values=True).items()}

    def lst(k):
        return [] if k not in p else p[k].split(",")

    def at(a, i):
        return a[i] if i < len(a) else None

    st = {}
    d = _num(p.get("d"))
    st["d"] = d if _inside(d, T.DRIVE_INPUT) else None
    st["g"] = "women" if p.get("g") == "women" else "men"
    hb = p.get("hb")
    st["hb"] = hb if st["d"] is None and hb is not None and hb in T.RA_DRIVE_YD[st["g"]] else None
    ys = [_num(x) for x in lst("y")]
    st["custom"] = 1 <= len(ys) <= T.MAX_SETS and all(_inside(y, T.SET_YARDS) for y in ys)
    st["y"] = ys if st["custom"] else [float(s[1]) for s in T.DEFAULT_SETS]
    names = lst("n")
    st["n"] = [clean_name(at(names, i) or "") or default_name(i, st["custom"]) for i in range(len(st["y"]))]
    p4 = lst("p4")
    st["p4"] = [x if _inside(x, T.PAR4_INPUT) else None for x in (_num(at(p4, i)) for i in range(len(st["y"])))]
    hi = _num(p.get("hi"))
    st["hi"] = hi if _inside(hi, shots.INDEX_RANGE) else None
    cr, sl, par = lst("cr"), lst("sl"), lst("par")
    n = len(st["y"])
    st["cr"] = [x if _inside(x, shots.RATING_RANGE[18]) else None for x in (_num(at(cr, i)) for i in range(n))]
    st["sl"] = [x if _whole(x) and _inside(x, shots.SLOPE_RANGE) else None for x in (_num(at(sl, i)) for i in range(n))]
    st["par"] = [x if _whole(x) and _inside(x, shots.PAR_RANGE[18]) else None for x in (_num(at(par, i)) for i in range(n))]
    st["m"] = p.get("m") == "1"
    return st


def drive_of(st):
    if st["d"] is not None:
        return st["d"], "typed"
    if st["hb"]:
        return T.RA_DRIVE_YD[st["g"]][st["hb"]], "band"
    return T.DEFAULT_DRIVE_YD, "default"


def _int(x):
    return str(int(x))


def page_view(st):
    """Everything the page prints for a state; mirrors pageView in site/tee-picker/view.js."""
    metric = st["m"]
    u = "m" if metric else "yd"
    u_word = "metre" if metric else "yard"
    u_words = "metres" if metric else "yards"

    def conv(yd):
        return yd * YD_M if metric else yd

    def ln(yd):
        return fmt(conv(yd), 0)

    d, src = drive_of(st)
    d_text = fmt(conv(d), 1) if src == "band" else fmt(conv(d), 0) if metric else trim(d, 1)
    sets = [{"name": st["n"][i], "yards": y} if st["p4"][i] is None else {"name": st["n"][i], "yards": y, "par4": st["p4"][i]}
            for i, y in enumerate(st["y"])]
    pl = T.plan(d, sets)
    b = pl["band"]
    pick = pl["sets"][pl["pick"]]
    v = {"unit": u, "metric": metric, "drive_src": src, "drive_yd": d, "drive_text": d_text, "group": st["g"],
         "hb": st["hb"]}
    v["drive_field"] = d_text
    v["hb_text"] = f"R&A average for {GROUP_WORD[st['g']]} with handicaps {BAND_LABEL[st['hb']]}" if st["hb"] else ""

    lo, hi = ln(b["lo_yd"]), ln(b["hi_yd"])
    v["band_lo_text"], v["band_hi_text"], v["band_text"] = lo, hi, f"{lo} to {hi}"
    kind, row_a, row_b = "row", None, None
    if b["clamped"] == "high":
        kind = "top"
    elif not b["exact"]:
        kind = "modeled"
        i = next(i for i, r in enumerate(T.CHART) if r[0] > d)
        row_a, row_b = T.CHART[i - 1][0], T.CHART[i][0]
    top = T.CHART[-1][0]
    v["band_kind"] = kind
    if kind == "modeled":
        v["band_note"] = f"Modeled between the {row_a} and {row_b} yd chart rows."
    elif kind == "top":
        v["band_note"] = f"The chart stops at {top} yd. This is its top row."
    else:
        row = next(r for r in T.CHART if abs(r[0] - d) <= 1e-9)
        v["band_note"] = f"As printed on the {row[0]} yd chart row (S1)."

    def gap_text(g):
        return f"under 1 {u}" if _units(conv(g), 0) == 0 else f"{ln(g)} {u}"

    v["sets"] = [{
        "name": r["name"],
        "yards_text": ln(r["yards"]),
        "yards_field": fmt(conv(r["yards"]), 0) if metric else trim(r["yards"], 1),
        "status": r["status"],
        "verdict_text": "in band" if r["status"] == "in" else f"{gap_text(r['gap_yd'])} {r['status']}",
        "pick": i == pl["pick"],
    } for i, r in enumerate(pl["sets"])]
    v["pick"] = pl["pick"]
    v["pick_name"] = pick["name"]
    v["pick_len_text"] = ln(pick["yards"])
    v["pick_verdict_text"] = v["sets"][pl["pick"]]["verdict_text"]
    v["any_in"] = any(r["status"] == "in" for r in pl["sets"])

    def len_paren(yd):
        return f"{ln(yd)} {u}" if metric else ln(yd)

    head = f"With {an_a(f'{d_text}-{u_word}')} drive"
    head += f", the {v['hb_text']}," if src == "band" else ","
    head += f" play {lo} to {hi} {u_words}"
    if kind == "modeled":
        head += f", a modeled band between the {row_a} and {row_b} yd chart rows."
    elif kind == "top":
        head += f". The chart stops at {top} yd, so this is its top row."
    else:
        head += "."
    if v["any_in"]:
        head += f" On this card that is {pick['name']} ({len_paren(pick['yards'])})."
    else:
        g = gap_text(pick["gap_yd"]).replace(f" {u}", "")
        g_words = f"{g} {u_word}" if g.startswith("under") else f"{g} {plural(g, u_word, u_words)}"
        head += (f" No set on this card sits in that band. The nearest is {pick['name']} ({len_paren(pick['yards'])}), "
                 f"{g_words} {pick['status']}")
        head += f" ({fmt(pick['gap_yd'], 0)} yd)." if metric else "."
    v["headline"] = head

    def club_phrase(a):
        if a["state"] == "reach":
            return "the drive reaches the green"
        if a["state"] == "beyond":
            return "more than a 3-metal"
        return "less than a full lob wedge" if a["partial"] else an_a(CLUB_NAME[a["club"]])

    def club_text(a):
        if a["state"] == "reach":
            return "Drive reaches the green"
        if a["state"] == "beyond":
            return "More than a 3-metal"
        if a["partial"]:
            return "Less than a full lob wedge"
        n = CLUB_NAME[a["club"]]
        return n[0].upper() + n[1:]

    v["carry_text"] = ln(pl["sets"][0]["approach"]["carry_yd"])
    v["approach_lead"] = f"{d_text} {u} total drive, about {v['carry_text']} {u} of it carry (modeled from the S5 roll table)."
    v["approach"] = [{
        "name": r["name"],
        "yards_text": ln(r["yards"]),
        "pick": i == pl["pick"],
        "par4_text": ln(r["par4_yd"]),
        "par4_field": fmt(conv(r["par4_yd"]), 0) if metric else trim(r["par4_yd"], 1),
        "par4_default": r["par4_default"],
        "par4_kind": "default, modeled" if r["par4_default"] else "typed",
        "state": r["approach"]["state"],
        "partial": r["approach"]["partial"],
        "left_text": "none" if r["approach"]["state"] == "reach" else ln(r["approach"]["left_yd"]),
        "club_text": club_text(r["approach"]),
        "club_carry_text": ln(r["approach"]["club_carry_yd"]) if r["approach"]["state"] == "club" else "",
    } for i, r in enumerate(pl["sets"])]
    pa = pick["approach"]
    p4_text = f"{ln(pick['par4_yd'])} {u} ({'default, modeled' if pick['par4_default'] else 'typed'})"
    if pa["state"] == "reach":
        v["proof"] = f"From {pick['name']}, the drive reaches the green on the example par 4 of {p4_text}."
    else:
        v["proof"] = f"From {pick['name']}, the example par 4 of {p4_text} leaves {ln(pa['left_yd'])} {u}: {club_phrase(pa)}."
    order = [c[0] for c in T.CLUBS]
    if pa["state"] == "reach":
        cmp = f"From {pick['name']} the drive reaches the green."
    elif pa["state"] == "beyond":
        cmp = f"From {pick['name']} it leaves more than a 3-metal."
    else:
        diff = order.index(LONGLEAF_CLUB) - order.index(pa["club"])
        n = str(abs(diff))
        cmp = (f"From {pick['name']} it leaves a 6-iron too." if diff == 0 else
               f"From {pick['name']} it leaves {club_phrase(pa)}, {n} {plural(n, 'club', 'clubs')} "
               f"{'longer' if diff > 0 else 'shorter'}.")
    v["longleaf"] = f"Longleaf sizes a par 4 so the golfer it fits hits a driver and a 6-iron (S5). {cmp}"

    # handicap
    hi_x = st["hi"]
    v["hi_text"] = "" if hi_x is None else hcp(hi_x, 1)
    n_sets = len(st["y"])
    ready = [hi_x is not None and st["cr"][i] is not None and st["sl"][i] is not None and st["par"][i] is not None
             for i in range(n_sets)]
    pk = pl["pick"]

    def tee(i):
        return {"cr": st["cr"][i], "slope": st["sl"][i], "par": st["par"][i]}

    rows = []
    for i in range(n_sets):
        row = {
            "name": st["n"][i], "pick": i == pk, "ready": ready[i],
            "cr_field": "" if st["cr"][i] is None else trim(st["cr"][i], 1),
            "sl_field": "" if st["sl"][i] is None else _int(st["sl"][i]),
            "par_field": "" if st["par"][i] is None else _int(st["par"][i]),
            "ch_text": "", "ch_round_text": "", "change_text": "",
        }
        if ready[i]:
            ch = shots.course_handicap(hi_x, st["cr"][i], st["sl"][i], st["par"][i])
            row["ch_text"] = hcp(ch, 1)
            row["ch_round_text"] = hcp(shots.round_handicap(ch), 0)
            if i != pk and ready[pk]:
                row["change_text"] = signed1(T.compare_sets(hi_x, tee(pk), tee(i))["change"])
        rows.append(row)
    v["handicap"] = rows
    lines = []
    if sum(ready) == 0:
        lines.append("Type your Handicap Index, then a set's Course Rating, Slope and par from the card, to see your "
                     "Course Handicap from that set." if hi_x is None else
                     "Type a set's Course Rating, Slope and par from the card to see your Course Handicap from that set.")
    elif not ready[pk]:
        lines.append(f"Type the Course Rating, Slope and par for {pick['name']} to see the change from the set the chart "
                     "points to.")
    else:
        a = shots.round_handicap(shots.course_handicap(hi_x, st["cr"][pk], st["sl"][pk], st["par"][pk]))
        lines.append(f"From {pick['name']} your Course Handicap is {hcp(a, 0)}.")
        for i in range(n_sets):
            if i == pk or not ready[i]:
                continue
            c = T.compare_sets(hi_x, tee(pk), tee(i))
            dd = c["ch_b_round"] - c["ch_a_round"]
            n = str(abs(dd))
            pars = (f" {st['n'][i]} plays to par {_int(st['par'][i])}, {pick['name']} to par {_int(st['par'][pk])}."
                    if c["par_diff"] != 0 else "")
            if dd == 0:
                lines.append(f"From {st['n'][i]} you get the same {hcp(c['ch_b_round'], 0)}.{pars}")
            else:
                lines.append(f"From {st['n'][i]} you get {hcp(c['ch_b_round'], 0)}, {n} {plural(n, 'shot', 'shots')} "
                             f"{'fewer' if dd < 0 else 'more'}.{pars}")
    v["handicap_lines"] = lines
    pars = {st["par"][i] for i in range(n_sets) if ready[i]}
    v["rule_text"] = ("These sets have different pars. Under Rule 6.2b (S10b), in stroke play and match play the player on "
                      "the higher-par set receives the difference as extra strokes. A result scored against par needs no "
                      "change.") if len(pars) > 1 else ""

    # ladder
    v["ladder"] = [{"drive_text": ln(r[0]), "band_text": f"{ln(r[1])} to {ln(r[2])}",
                    "yours": kind == "row" and abs(r[0] - d) <= 1e-9} for r in T.CHART]
    v["ladder_yours"] = None if kind == "row" else {"drive_text": d_text, "band_text": v["band_text"],
                                                    "note": "top row" if kind == "top" else "modeled"}
    n_in = sum(1 for r in pl["sets"] if r["status"] == "in")
    v["ladder_caption"] = f"Your {d_text} {u} drive reads {lo} to {hi} {u}. Sets inside it: {n_in} of {len(pl['sets'])}."

    # coach card
    band_tail = ", modeled" if kind == "modeled" else ", chart top row" if kind == "top" else ""
    v["coach"] = [
        ["Drive", f"{d_text} {u} total" + (f", {v['hb_text']}" if src == "band" else "")],
        ["Length band", f"{lo} to {hi} {u}{band_tail}"],
        ["Play", f"{pick['name']}, {ln(pick['yards'])} {u}, {v['pick_verdict_text']}"],
        ["Example par 4", f"{p4_text}, drive reaches" if pa["state"] == "reach" else f"{p4_text}, {ln(pa['left_yd'])} {u} left"],
        ["Approach club", v["approach"][pk]["club_text"]],
    ]
    return v


# ---------------------------------------------------------------- parity fixture

def constants():
    return {
        "CHART": [list(r) for r in T.CHART], "ROLL": [list(r) for r in T.ROLL], "CLUBS": [list(c) for c in T.CLUBS],
        "RA_DRIVE_YD": {g: dict(t) for g, t in T.RA_DRIVE_YD.items()},
        "DEFAULT_SETS": [list(s) for s in T.DEFAULT_SETS], "DEFAULT_DRIVE_YD": T.DEFAULT_DRIVE_YD,
        "DRIVE_INPUT": list(T.DRIVE_INPUT), "SET_YARDS": list(T.SET_YARDS), "PAR4_INPUT": list(T.PAR4_INPUT),
        "MAX_SETS": T.MAX_SETS, "PAR4_SCALE": T.PAR4_SCALE,
    }


DEFAULT = [{"name": n, "yards": y} for n, y in T.DEFAULT_SETS]
CARDS = [
    DEFAULT,
    [{"name": "Only", "yards": 4000}],
    [{"name": "A", "yards": 5388}, {"name": "B", "yards": 5788}],  # equal gaps off the band at 212
    [{"name": "lo", "yards": 5800}, {"name": "hi", "yards": 6000}],  # both edges of the 225 band, equal distance from its middle
    [{"name": "Blue", "yards": 6520}, {"name": "White", "yards": 6110}, {"name": "Red", "yards": 5240}],
    [{"name": "A", "yards": 5900, "par4": 420}, {"name": "B", "yards": 5700}, {"name": "C", "yards": 6100, "par4": 150}],
    [{"name": n, "yards": y} for n, y in zip("ABCDEF", (7400, 6900, 6400, 5800, 5000, 4200))],
    [{"name": n, "yards": y, "par4": p} for n, y, p in zip("ABCDEF", (8000, 6700, 5200, 3500, 2100, 1500),
                                                           (600, 480, 361, 300, 220, 150))],
    [{"name": "X", "yards": 2300}, {"name": "Y", "yards": 3500}, {"name": "Z", "yards": 4600}, {"name": "W", "yards": 6900}],
]
DRIVES = [100, 105.5, 112.5, 125, 137, 150, 163.3, 175, 188, 200, 212, 225, 239.2, 240, 250, 262.5, 275, 280, 290, 300]


def fixture():
    pl = []
    for d in DRIVES:
        for card in CARDS:
            pl.append({"args": {"drive": d, "sets": card}, "result": T.plan(d, card)})
    # every set on a band edge: the low and high edge at each chart row and off a row
    for d in (100, 137, 200, 212, 275, 300):
        b = T.band(d)
        card = [{"name": "lo", "yards": b["lo_yd"]}, {"name": "hi", "yards": b["hi_yd"]}, {"name": "mid", "yards": b["mid_yd"]}]
        pl.append({"args": {"drive": d, "sets": card}, "result": T.plan(d, card)})
    carry = [{"args": {"total": t}, "result": T.carry_from_total(t)} for t in [100 + 4 * i for i in range(51)]]
    carry += [{"args": {"total": t}, "result": T.carry_from_total(t)} for t in (124.9, 125, 173, 198, 220.5, 245, 265, 289.99, 290)]
    cp = []
    tees_ = [
        {"cr": 71.8, "slope": 131, "par": 72}, {"cr": 69.4, "slope": 124, "par": 72}, {"cr": 70.1, "slope": 128, "par": 72},
        {"cr": 72.6, "slope": 127, "par": 74}, {"cr": 66.2, "slope": 112, "par": 70}, {"cr": 74.9, "slope": 141, "par": 71},
        {"cr": 63.0, "slope": 100, "par": 70},
    ]
    for k, i in enumerate((14.2, 20.0, -2.4, 0.0, 36.5, 54.0, -10.0, 8.7)):
        for j in range(4):
            a, b = tees_[(k + j) % len(tees_)], tees_[(k + 2 * j + 1) % len(tees_)]
            cp.append({"args": {"index": i, "a": a, "b": b}, "result": T.compare_sets(i, a, b)})
    scalars = []
    for d in (100, 112.5, 150, 199.999, 225, 260, 275, 275.5, 300):
        scalars.append({"fn": "band", "args": [d], "result": T.band(d)})
    for c in (0, 50, 99, 100, 112.5, 150, 187.5, 237.5, 262.5, 275, 290):
        scalars.append({"fn": "roll_at", "args": [c], "result": T.roll_at(c)})
    for y in (1500, 2809, 3600, 5618, 6000, 8000):
        scalars.append({"fn": "default_par4", "args": [y], "result": T.default_par4(y)})
    for t in (100, 200, 220, 225, 262.5, 300):
        for p in (150, 230, 300, 361, 386, 480, 600):
            scalars.append({"fn": "approach", "args": [t, p], "result": T.approach(t, p)})
    for g, tbl in T.RA_DRIVE_YD.items():
        for k in tbl:
            scalars.append({"fn": "drive_for_band", "args": [g, k], "result": T.drive_for_band(g, k)})
    b225 = T.band(225)
    for y in (5799, 5800, 5900, 6000, 6001):
        scalars.append({"fn": "verdict", "args": [y, b225], "result": T.verdict(y, b225)})

    errors = [
        {"fn": "band", "args": [99.9]}, {"fn": "band", "args": [300.1]}, {"fn": "band", "args": [True]},
        {"fn": "band", "args": ["225"]}, {"fn": "band", "args": [None]},
        {"fn": "approach", "args": [225, 149]}, {"fn": "approach", "args": [225, 601]}, {"fn": "approach", "args": [None, 300]},
        {"fn": "plan", "args": [225, []]}, {"fn": "plan", "args": [225, DEFAULT + DEFAULT[:2]]},
        {"fn": "plan", "args": [225, [{"name": "x", "yards": 1499}]]}, {"fn": "plan", "args": [225, [{"name": "x", "yards": 8001}]]},
        {"fn": "plan", "args": [225, [{"name": "x", "yards": 6000, "par4": 100}]]},
        {"fn": "plan", "args": [225, [{"name": "x", "yards": False}]]}, {"fn": "plan", "args": [225, [{"name": "x"}]]},
        {"fn": "drive_for_band", "args": ["men", "29+"]}, {"fn": "drive_for_band", "args": ["juniors", "u6"]},
        {"fn": "compare_sets", "args": [14.2, {"cr": 71.8, "slope": 200, "par": 72}, {"cr": 69.4, "slope": 124, "par": 72}]},
        {"fn": "compare_sets", "args": [60, {"cr": 71.8, "slope": 131, "par": 72}, {"cr": 69.4, "slope": 124, "par": 72}]},
        {"fn": "carry_from_total", "args": [301]}, {"fn": "default_par4", "args": [1499]},
    ]
    for e in errors:  # every bad input must raise in Python too
        try:
            getattr(T, e["fn"])(*e["args"])
        except ValueError:
            continue
        raise AssertionError(f"{e['fn']}{e['args']} did not raise")
    return {"constants": constants(), "plan": pl, "carry": carry, "compare": cp, "scalars": scalars, "errors": errors}


# ---------------------------------------------------------------- results

def published():
    with open(CASES) as fh:
        cases = json.load(fh)
    return {
        "about": ("Generated by analysis/013-tee-picker/export.py: every number the tee picker page prints, for its "
                  "default screen and each browser scenario (keyed by case id), worked through tees.py. Text fields are "
                  "the exact strings the page prints. Fixed numbers in the page's static text trace to SOURCES.md."),
        "constants": constants(),
        "default": {"url": "", "view": page_view(parse_query(""))},
        "scenarios": {c["id"]: {"url": c.get("url", ""), "view": page_view(parse_query(c.get("url", "")))} for c in cases},
    }


def band_rows():
    rows = []
    for d in range(100, 301, 5):
        p = T.plan(float(d), DEFAULT)
        b, pick = p["band"], p["sets"][p["pick"]]
        back = next(r for r in p["sets"] if r["name"] == "Back")
        a = back["approach"]
        rows.append({
            "drive_yd": d, "lo_yd": repr(b["lo_yd"]), "hi_yd": repr(b["hi_yd"]), "exact": str(b["exact"]),
            "clamped": b["clamped"] or "", "pick": pick["name"], "pick_yards": repr(pick["yards"]),
            "pick_status": pick["status"], "pick_gap_yd": repr(pick["gap_yd"]), "carry_yd": repr(a["carry_yd"]),
            "back_par4_yd": repr(back["par4_yd"]), "back_left_yd": repr(a["left_yd"]), "back_state": a["state"],
            "back_club": a["club"] or "", "back_partial": str(a["partial"]),
            "source": "S1 row" if b["exact"] and not b["clamped"] else "S1 top row (clamped)" if b["clamped"] else "MODELED (S1 interpolated)",
        })
    return rows


def _write_json(path, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w") as fh:
        json.dump(obj, fh, indent=1, sort_keys=True, ensure_ascii=False)
        fh.write("\n")


def main():
    _write_json(FIXTURE_OUT, fixture())
    _write_json(PUBLISHED_OUT, published())
    rows = band_rows()
    os.makedirs(RESULTS, exist_ok=True)
    with open(BANDS_OUT, "w", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)
    print(f"wrote {FIXTURE_OUT}\nwrote {PUBLISHED_OUT}\nwrote {BANDS_OUT} ({len(rows)} rows)")


if __name__ == "__main__":
    main()
