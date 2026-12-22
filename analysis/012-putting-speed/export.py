"""Site export for tool 012, the putting speed lab.

    python export.py

Writes:
  site/putting-speed/tests/parity_fixture.json
      plan, effective_width and roll_past rows shaped per CONTRACT.md "JS port and parity", plus the
      constants, scalar functions and bad inputs. tests/parity.mjs replays them against putt.js.
  analysis/012-putting-speed/results/published.json
      Every number the page prints, for its default screen ("default") and for each browser scenario
      in eval/putting-speed/cases.json ("scenarios", keyed by case id), worked through putt.py with
      page_view() below, which mirrors site/putting-speed/view.js. Text fields are the exact strings
      the page prints. parity.mjs checks view.js against them.
  analysis/012-putting-speed/results/grid.csv
      Launch speed, hole speed, effective width and status for stimp 6 to 14 by 0.5, lengths 3, 5, 10,
      20, 30, 40 and 60 ft, grades -10 to 10 by 2 and each LADDER_IN roll-past; plus the roll-past where
      a centered ball reaches 1.63 m/s and the no-stop grade.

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

import putt as P  # noqa: E402

REPO = os.path.normpath(os.path.join(HERE, "..", ".."))
SITE = os.path.join(REPO, "site", "putting-speed")
FIXTURE_OUT = os.path.join(SITE, "tests", "parity_fixture.json")
RESULTS = os.path.join(HERE, "results")
PUBLISHED_OUT = os.path.join(RESULTS, "published.json")
GRID_OUT = os.path.join(RESULTS, "grid.csv")
CASES = os.path.join(REPO, "eval", "putting-speed", "cases.json")

MINUS = "\u2212"

# ---------------------------------------------------------------- page text, mirrored in view.js

RANGES = {"s": (6.0, 14.0), "d": (1.0, 60.0), "p": (-10.0, 10.0), "r": (0.0, 96.0), "o": (0.0, 54.0)}
DEFAULTS = {"s": 10.0, "d": 10.0, "p": 0.0, "r": 17.0, "o": 0.0}
RUNG_NOTE = {0: "dies at the hole", 17: "Pelz, a vendor claim", 18: "Grober's convention"}
CLAIM_FIGURE = {"pelz": "17 in", "broadie": "1.5 ft", "hyvarinen": "0.5 m"}
CLAIM_SRC = {"pelz": "S10", "broadie": "S13", "hyvarinen": "S11"}
CLAIM_NOTE = {
    "pelz": "Pelz Golf dates the figure to 1991 and shows no data, green speed, slope or putt length with it.",
    "broadie": "Broadie's Tour putting model fixes the target at 1.5 ft past as an input. The model does not test it against data.",
    "hyvarinen": ("A self-published model with assumed start-line and speed errors gives 0.5 m past for a 3 m putt at "
                  "stimp 10 on a 2% slope."),
}


def _units(x, dp):
    return int(math.floor(abs(x) * math.pow(10, dp) + 0.5 + 1e-9))


def fmt_abs(x, dp):
    k = _units(x, dp)
    if dp == 0:
        return str(k)
    p = int(math.pow(10, dp))
    return f"{k // p}.{str(k % p).rjust(dp, '0')}"


def fmt(x, dp):
    return (MINUS if x < 0 and _units(x, dp) != 0 else "") + fmt_abs(x, dp)


def trim(x, dp):
    s = fmt(x, dp)
    if "." in s:
        s = s.rstrip("0").rstrip(".")
    return s


NUM_RE = re.compile(r"[+-]?(\d+(\.\d*)?|\.\d+)", re.ASCII)


def _num(v):
    if v is None:
        return None
    s = v.strip()
    if not NUM_RE.fullmatch(s):
        return None
    x = float(s)
    return x if math.isfinite(x) else None


def _clamp(x, r):
    return min(max(x, r[0]), r[1])


def parse_query(q):
    p = {k: v[-1] for k, v in parse_qs(q or "", keep_blank_values=True).items()}
    st = {}
    for k in ("s", "d", "p", "r", "o"):
        x = _num(p.get(k))
        st[k] = DEFAULTS[k] if x is None else _clamp(x, RANGES[k]) + 0.0
    st["m"] = p.get("m") == "1"
    st["mph"] = p.get("mph") == "1"
    return st


def model_args(st):
    return {
        "stimp": st["s"],
        "length_m": _clamp(st["d"] * P.FT, P.LENGTH_M),
        "slope_pct": st["p"],
        "roll_m": _clamp(st["r"] * P.IN, P.ROLL_M),
        "offset_m": _clamp(st["o"] / 1000, (0.0, P.RH)),
    }


def speed_text(v, mph):
    return fmt(v * P.MPS_TO_MPH, 1) if mph else fmt(v, 2)


def dist_text(m, metric):
    if metric:
        return f"{fmt(m, 2)} m"
    k = _units(m / P.IN, 0)
    if k < 48:
        return f"{k} in"
    return f"{trim(abs(m) / P.FT, 1)} ft"


def width_text(m, metric):
    return f"{fmt(m * 100, 1)} cm" if metric else f"{fmt(m * 100, 1)} cm ({fmt(m / P.IN, 1)} in)"


def an_a(word, capital=False):
    """"a 4%" or "an 8%": the article a number or word takes, then the word."""
    an = re.match(r"(8|11(?![\d.])|18(?![\d.]))", word) is not None
    art = "an" if an else "a"
    return f"{art[0].upper() + art[1:] if capital else art} {word}"


def grade_text(p):
    return f"{trim(abs(p), 1)}%"


def slope_words(p):
    if _units(p, 1) == 0:
        return "level"
    return f"{grade_text(p)} {'uphill' if p > 0 else 'downhill'}"


def end_text(rp, metric):
    if rp is None:
        return "does not stop"
    zero = _units(rp, 2) == 0 if metric else _units(rp / P.IN, 0) == 0
    if zero:
        return "dies at the hole"
    return f"stops {dist_text(-rp, metric)} short" if rp < 0 else f"{dist_text(rp, metric)} past"


def page_view(st):
    """Everything the page prints for a state; mirrors pageView in site/putting-speed/view.js."""
    metric, mph = st["m"], st["mph"]
    su = "mph" if mph else "m/s"
    a = model_args(st)
    pl = P.plan(a["stimp"], a["length_m"], a["roll_m"], a["slope_pct"], a["offset_m"])
    ok = pl["status"] == "ok"

    def spd(x):
        return speed_text(x, mph)

    def dist(x):
        return dist_text(x, metric)

    def wid(x):
        return width_text(x, metric)

    s_text = trim(st["s"], 2)
    len_text = dist(a["length_m"])
    roll_text = dist(a["roll_m"])
    slope = slope_words(st["p"])
    green = f"stimp {s_text}"
    a_slope = an_a(slope)
    v = {
        "status": pl["status"],
        "speed_unit": su,
        "dist_unit": "m" if metric else "ft",
        "s_text": s_text,
        "d_field": fmt(a["length_m"], 2) if metric else trim(st["d"], 2),
        "p_field": trim(st["p"], 1),
        "r_field": fmt(a["roll_m"], 2) if metric else trim(st["r"], 1),
        "o_field": trim(st["o"], 1),
        "len_text": len_text,
        "roll_text": roll_text,
        "slope_text": slope,
        "offset_text": f"{trim(st['o'], 1)} mm",
        "off_center": st["o"] > 0,
        "putt_text": f"{len_text} putt, {slope}, {green}, {roll_text} past",
        "capture_text": spd(pl["capture_speed"]),
        "limit_center_text": spd(P.VC0),
        "hole_d_text": wid(P.HOLE_D_M),
        "no_stop_grade_text": f"{fmt(pl['no_stop_grade_pct'], 1)}%",
        "steep": pl["steep_hole"],
        "steep_text": (f"{an_a(grade_text(st['p']), True)} grade is past the {trim(P.HOLE_GRADE_GUIDE_PCT, 1)}% that USGA Green "
                       "Section guidance, cited in S16, calls too steep for a hole at stimp 10.") if pl["steep_hole"] else "",
        "roll_note": ("17 in is the figure Pelz names, a vendor claim with no data shown (S10). No source measured a best "
                      "roll-past.") if st["r"] == 17 else (
            "18 in is Grober's calculation convention (S2). No source measured a best roll-past." if st["r"] == 18 else ""),
    }

    where = f"A ball {v['offset_text']} off center" if st["o"] > 0 else "A centered ball"
    if ok:
        v["hole_speed_text"] = spd(pl["hole_speed"])
        v["launch_text"] = spd(pl["launch_speed"])
        v["width_text"] = wid(pl["effective_width_m"])
        v["captured"] = pl["captured"]
        v["verdict_text"] = "drops" if pl["captured"] else "lips out"
        head = (f"To finish {roll_text} past from {len_text} on {a_slope} {green} green, the ball reaches the hole at "
                f"{v['hole_speed_text']} {su} and leaves the putter at {v['launch_text']} {su}.")
        if pl["effective_width_m"] > 0:
            head += f" At that speed the hole catches it across {v['width_text']} of its {v['hole_d_text']} width."
        else:
            head += " At that speed no part of the hole catches it."
        if st["o"] > 0:
            head += (f" {where} drops up to {v['capture_text']} {su}, so this one drops." if pl["captured"]
                     else f" {where} drops up to {v['capture_text']} {su}, so this one lips out.")
        elif not pl["captured"]:
            head += f" It arrives above the {v['limit_center_text']} {su} limit, so even a centered ball lips out."
        v["headline"] = head
        v["reason_text"] = ""
    else:
        v["hole_speed_text"] = ""
        v["launch_text"] = ""
        v["width_text"] = ""
        v["captured"] = None
        v["verdict_text"] = "does not stop"
        v["headline"] = f"On {a_slope} grade at {green}, the ball does not stop."
        v["reason_text"] = (f"From {v['no_stop_grade_text']} downhill on this green, the slope's pull beats the green's "
                            "drag, so a putt keeps rolling past any hole.")

    max_c = P.max_roll_past(a["stimp"], a["slope_pct"], 0)
    ladder = []
    for x in pl["ladder"]:
        k = x["roll_in"]
        label = "3 ft" if k == 36 and not metric else "6 ft" if k == 72 and not metric else dist(x["roll_m"])
        ladder.append({
            "roll_in": k,
            "label": label,
            "note": RUNG_NOTE.get(k, ""),
            "chosen": abs(st["r"] - k) < 1e-9,
            "launch_text": spd(x["launch_speed"]) if ok else "",
            "hole_text": spd(x["hole_speed"]) if ok else "",
            "width_cm_text": fmt(x["effective_width_m"] * 100, 1) if ok else "",
            "captured": x["captured"],
            "verdict_text": "does not stop" if not ok else "drops" if x["captured"] else "lips out at this speed",
        })
    v["ladder"] = ladder
    if ok:
        lim = (f"A centered ball reaches the {v['limit_center_text']} {su} limit at {dist(max_c)} past on this green and "
               "slope. Past that it lips out.")
        if st["o"] > 0:
            lim += (f" At {v['offset_text']} off center the limit is {v['capture_text']} {su}, reached at "
                    f"{dist(pl['max_roll_past_m'])} past.")
        v["ladder_limit_text"] = lim
    else:
        v["ladder_limit_text"] = f"The ball does not stop on {a_slope} grade at {green}, so no roll-past applies."

    if ok:
        v["greens_lead"] = (f"Your stroke for {roll_text} past at {green} leaves the putter at {v['launch_text']} {su}. "
                            f"The same stroke, {slope}, on other greens:")
        v["greens"] = [{
            "stimp_text": trim(x["stimp"], 1),
            "yours": abs(x["stimp"] - st["s"]) < 1e-9,
            "end_text": end_text(x["roll_past_m"] if x["stops"] else None, metric),
            "short": x["roll_past_m"] is not None and x["roll_past_m"] < 0,
        } for x in pl["same_stroke"]]
    else:
        v["greens_lead"] = (f"On {a_slope} grade at {green} the ball does not stop, so no stroke finishes near the hole "
                            "to compare.")
        v["greens"] = []

    v["slope_lead"] = (
        f"{len_text} putt at {green}. Speeds for {roll_text} past on each grade, and where your own "
        f"{v['launch_text']} {su} stroke ends." if ok else
        f"{len_text} putt at {green}. Speeds for {roll_text} past on each grade. Your own putt does not stop, so it has "
        "no stroke to carry across.")
    rows = []
    for x in pl["slope_panel"]:
        gp = x["slope_pct"]
        rows.append({
            "grade_text": "Level" if _units(gp, 1) == 0 else f"{grade_text(gp)} {'up' if gp > 0 else 'down'}",
            "yours": abs(gp - st["p"]) < 1e-9,
            "launch_text": spd(x["launch_speed"]) if x["stops"] else "does not stop",
            "hole_text": spd(x["hole_speed"]) if x["stops"] else "does not stop",
            "same_text": end_text(x["same_stroke_roll_past_m"], metric) if ok else "no stroke",
            "beyond_guide": abs(gp) > P.HOLE_GRADE_GUIDE_PCT,
        })
    v["slope_rows"] = rows
    v["no_stop_line"] = (f"On a stimp {s_text} green the ball does not stop on a downhill of {v['no_stop_grade_text']} "
                         "or more (S1, eq. 18).")

    claims = []
    for c in P.CLAIMS:
        x = P.plan(a["stimp"], a["length_m"], c["roll_m"], a["slope_pct"], a["offset_m"]) if ok else None
        claims.append({
            "key": c["key"],
            "who": c["who"],
            "kind": c["kind"],
            "src": CLAIM_SRC[c["key"]],
            "figure_text": CLAIM_FIGURE[c["key"]],
            "note": CLAIM_NOTE[c["key"]],
            "yours_text": (f"On your putt: {spd(x['hole_speed'])} {su} at the hole, {wid(x['effective_width_m'])} catch "
                           "width.") if ok else "On your putt: the ball does not stop.",
        })
    v["claims"] = claims

    if ok:
        lad = {x["roll_in"]: x for x in pl["ladder"]}
        cmp = lad[36] if st["r"] < 36 else lad[6]
        cmp_text = "3 ft" if cmp["roll_in"] == 36 and not metric else dist(cmp["roll_m"])
        dead = lad[0]
        dead_line = f"A ball that dies at the hole from {len_text} leaves the putter at {spd(dead['launch_speed'])} {su}."
        if abs(st["d"] - st["s"]) < 1e-9 and _units(st["p"], 1) == 0:
            dead_line = (f"A ball that dies at the hole from {len_text} leaves the putter at {spd(dead['launch_speed'])} "
                         f"{su}, the Stimpmeter's own exit speed (S1), since the putt length equals the stimp.")
        v["drill"] = [
            f"Push a tee into the green {roll_text} past the hole, on the line of a straight {slope} putt.",
            (f"From {len_text}, roll five balls to finish between the hole and the tee. Each leaves the putter at about "
             f"{v['launch_text']} {su} and reaches the hole near {v['hole_speed_text']} {su}."),
            (f"Move the tee to {cmp_text} past and roll five more. That stroke leaves the putter at "
             f"{spd(cmp['launch_speed'])} {su} and the hole catches it across {wid(cmp['effective_width_m'])}."),
            dead_line,
        ]
    else:
        v["drill"] = [
            f"On {a_slope} grade at {green} the ball does not stop, so the drill needs a flatter line.",
            f"Pick a line under {v['no_stop_grade_text']} downhill on this green and the drill comes back.",
        ]
    return v


# ---------------------------------------------------------------- parity fixture

def constants():
    return {
        "VS": P.VS, "G": P.G, "FT": P.FT, "IN": P.IN, "VC0": P.VC0, "RH": P.RH,
        "BALL_D_M": P.BALL_D_M, "HOLE_D_M": P.HOLE_D_M,
        "STIMP": list(P.STIMP), "LENGTH_M": list(P.LENGTH_M), "SLOPE_PCT": list(P.SLOPE_PCT), "ROLL_M": list(P.ROLL_M),
        "DEFAULTS": dict(P.DEFAULTS), "LADDER_IN": list(P.LADDER_IN), "STROKE_STIMPS": list(P.STROKE_STIMPS),
        "SLOPE_PANEL_PCT": list(P.SLOPE_PANEL_PCT), "HOLE_GRADE_GUIDE_PCT": P.HOLE_GRADE_GUIDE_PCT,
        "CLAIMS": [dict(c) for c in P.CLAIMS], "MPS_TO_MPH": P.MPS_TO_MPH,
    }


def fixture():
    plan_rows = []
    seen = set()

    def add(s, d, r, p, o):
        key = (s, d, r, p, o)
        if key in seen:
            return
        seen.add(key)
        plan_rows.append({"args": {"stimp": s, "length_m": d, "roll_m": r, "slope_pct": p, "offset_m": o},
                          "result": P.plan(s, d, r, p, o)})

    stimps = (6.0, 8.0, 10.0, 11.5, 12.0, 14.0)
    lengths = (0.3048, 1.2, 3.048, 9.0, 18.288)
    slopes = (-10.0, -7.0, -4.0, 0.0, 3.0, 10.0)
    rolls = (0.0, 0.4318, 1.2192, 2.4384)
    offsets = (0.0, 0.03, P.RH)
    i = 0
    for s in stimps:
        for d in lengths:
            for p in slopes:
                for r in rolls:
                    add(s, d, r, p, offsets[i % 3])
                    i += 1
    # the contract's model values and the no-stop boundary
    add(10.0, 3.048, 0.4318, 0.0, 0.0)
    add(12.0, 3.048, 0.4318, -4.0, 0.0)
    add(12.0, 3.048, 0.4318, -7.0, 0.0)
    add(10.0, 3.048, 1.2192, 0.0, 0.03)
    add(8.0, 6.096, 0.4318, 3.0, 0.0)
    for s in stimps:
        g = P.no_stop_grade_pct(s)
        if g <= 10:
            add(s, 3.048, 0.4318, -g + 1e-6, 0.0)
            add(s, 3.048, 0.4318, -g - 1e-6, 0.0)

    ew = [{"args": {"v": v}, "result": P.effective_width(v)}
          for v in [0.0, 0.1, 0.25, 0.4, 0.5, 0.6, 0.6888, 0.75, 0.9, 1.0, 1.1, 1.2, 1.3, 1.4, 1.5, 1.55, 1.6, 1.62, 1.629,
                    1.63, 1.631, 1.7, 1.8, 2.0, 3.0, 10.0]]

    rp = []
    for s in (6.0, 8.0, 10.0, 12.0, 14.0):
        for d in (0.3048, 3.048, 9.0, 18.288):
            for v0 in (0.5, 1.83, 2.5, 4.0):
                p = (-10.0, -2.0, 0.0, 4.0)[len(rp) % 4]
                rp.append({"args": {"stimp": s, "length_m": d, "v0": v0, "slope_pct": p},
                           "result": P.roll_past(s, d, v0, p)})

    scalars = []
    for s in (6.0, 7.5, 10.0, 12.25, 14.0):
        scalars.append({"fn": "decel_level", "args": [s], "result": P.decel_level(s)})
        scalars.append({"fn": "rho_g", "args": [s], "result": P.rho_g(s)})
        scalars.append({"fn": "no_stop_grade_pct", "args": [s], "result": P.no_stop_grade_pct(s)})
        scalars.append({"fn": "no_stop_slope_deg", "args": [s], "result": P.no_stop_slope_deg(s)})
        for p in (-10.0, -5.0, 0.0, 2.5, 10.0):
            scalars.append({"fn": "decel", "args": [s, p], "result": P.decel(s, p)})
            scalars.append({"fn": "stops", "args": [s, p], "result": P.stops(s, p)})
            scalars.append({"fn": "max_roll_past", "args": [s, p, 0.02], "result": P.max_roll_past(s, p, 0.02)})
            scalars.append({"fn": "launch_speed", "args": [s, 3.048, 0.4318, p], "result": P.launch_speed(s, 3.048, 0.4318, p)})
            scalars.append({"fn": "hole_speed", "args": [s, 0.4318, p], "result": P.hole_speed(s, 0.4318, p)})
    for o in (0.0, 0.01, 0.027, 0.05, P.RH):
        scalars.append({"fn": "capture_speed", "args": [o], "result": P.capture_speed(o)})

    errors = [
        {"fn": "decel_level", "args": [5.9]}, {"fn": "decel_level", "args": [14.1]},
        {"fn": "decel", "args": [10, 10.5]}, {"fn": "decel", "args": [10, -10.5]},
        {"fn": "launch_speed", "args": [10, 0.3, 0.4318]}, {"fn": "launch_speed", "args": [10, 18.3, 0.4318]},
        {"fn": "launch_speed", "args": [10, 3.048, -0.01]}, {"fn": "launch_speed", "args": [10, 3.048, 2.45]},
        {"fn": "launch_speed", "args": [10, "3", 0.4318]}, {"fn": "hole_speed", "args": [10, 2.5]},
        {"fn": "hole_speed", "args": [10, 0.4318, 11]}, {"fn": "capture_speed", "args": [-0.001]},
        {"fn": "capture_speed", "args": [0.0541]}, {"fn": "effective_width", "args": [-0.1]},
        {"fn": "effective_width", "args": [10.1]}, {"fn": "roll_past", "args": [10, 3.048, -1.0]},
        {"fn": "roll_past", "args": [10, 3.048, 10.5]}, {"fn": "roll_past", "args": [10, 3.048, False]},
        {"fn": "max_roll_past", "args": [10, 0, 0.06]}, {"fn": "plan", "args": [10, 3.048, 0.4318, 0, 0.055]},
        {"fn": "plan", "args": [15, 3.048, 0.4318]}, {"fn": "plan", "args": [10, 3.048, None]},
        {"fn": "decel_level", "args": [True]},
    ]
    for e in errors:  # every bad input must raise in Python too
        try:
            getattr(P, e["fn"])(*e["args"])
        except ValueError:
            continue
        raise AssertionError(f"{e['fn']}{e['args']} did not raise")
    return {"constants": constants(), "plan": plan_rows, "effective_width": ew, "roll_past": rp, "scalars": scalars,
            "errors": errors}


# ---------------------------------------------------------------- results

def published():
    with open(CASES) as fh:
        cases = json.load(fh)
    return {
        "about": ("Generated by analysis/012-putting-speed/export.py: every number the putting speed page prints, for its "
                  "default screen and each browser scenario (keyed by case id), worked through putt.py. Text fields are "
                  "the exact strings the page prints. Fixed numbers in the page's static text trace to SOURCES.md."),
        "constants": constants(),
        "default": {"url": "", "view": page_view(parse_query(""))},
        "scenarios": {c["id"]: {"url": c.get("url", ""), "view": page_view(parse_query(c.get("url", "")))}
                      for c in cases},
    }


def grid_rows():
    rows = []
    for i in range(17):
        s = 6 + 0.5 * i
        for d_ft in (3, 5, 10, 20, 30, 40, 60):
            d = min(d_ft * P.FT, P.LENGTH_M[1])
            for p in range(-10, 11, 2):
                p = float(p)
                ok = P.stops(s, p)
                for r_in in P.LADDER_IN:
                    r = r_in * P.IN
                    v0 = P.launch_speed(s, d, r, p)
                    vh = P.hole_speed(s, r, p)
                    mr = P.max_roll_past(s, p)
                    rows.append({
                        "stimp": s, "length_ft": d_ft, "slope_pct": p, "roll_in": r_in,
                        "status": "ok" if ok else "no_stop",
                        "launch_speed": "" if v0 is None else repr(v0),
                        "hole_speed": "" if vh is None else repr(vh),
                        "effective_width_m": "" if vh is None else repr(P.effective_width(vh)),
                        "captured_center": "" if vh is None else str(vh <= P.VC0),
                        "max_roll_past_m": "" if mr is None else repr(mr),
                        "no_stop_grade_pct": repr(P.no_stop_grade_pct(s)),
                        "source": "MODELED (S1, S4, S6)",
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
    rows = grid_rows()
    os.makedirs(RESULTS, exist_ok=True)
    with open(GRID_OUT, "w", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)
    print(f"wrote {FIXTURE_OUT}\nwrote {PUBLISHED_OUT}\nwrote {GRID_OUT} ({len(rows)} rows)")


if __name__ == "__main__":
    main()
