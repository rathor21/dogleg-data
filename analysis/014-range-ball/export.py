"""Site export for tool 014, the range ball converter.

    python export.py

Writes:
  site/range-ball/tests/parity_fixture.json
      convert, flight and speed rows shaped per CONTRACT.md "JS port and parity", plus the constants and
      bad inputs. tests/parity.mjs replays them against rangeball.js.
  analysis/014-range-ball/results/published.json
      Every number the page prints, for its default screen ("default") and for each browser scenario in
      eval/range-ball/cases.json ("scenarios", keyed by case id), worked through rangeball.py with page_view()
      below, which mirrors site/range-ball/view.js. Text fields are the exact strings the page prints.
      parity.mjs checks view.js against them.
  analysis/014-range-ball/results/tests.csv          one row per TESTS entry with its ratio and gap
  analysis/014-range-ball/results/flight_check.csv   the flight_check() rows (MODELED)
  analysis/014-range-ball/results/speed_alone.csv    speed_alone() per group (MODELED)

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
MODEL_004 = os.path.normpath(os.path.join(HERE, "..", "004-ball-flight-laws"))
for p in (MODEL_004, HERE):
    if p not in sys.path:
        sys.path.insert(0, p)

import rangeball as R  # noqa: E402

REPO = os.path.normpath(os.path.join(HERE, "..", ".."))
SITE = os.path.join(REPO, "site", "range-ball")
FIXTURE_OUT = os.path.join(SITE, "tests", "parity_fixture.json")
RESULTS = os.path.join(HERE, "results")
PUBLISHED_OUT = os.path.join(RESULTS, "published.json")
TESTS_OUT = os.path.join(RESULTS, "tests.csv")
FLIGHT_OUT = os.path.join(RESULTS, "flight_check.csv")
SPEED_OUT = os.path.join(RESULTS, "speed_alone.csv")
CASES = os.path.join(REPO, "eval", "range-ball", "cases.json")

MINUS = "\u2212"
YD_M = 0.9144

# ---------------------------------------------------------------- words, mirrored in view.js

GROUP_LABEL = {"driver": "Driver", "mid": "Mid iron", "wedge": "Wedge"}
GROUP_CLUBS = {"driver": "", "mid": "5- to 7-iron", "wedge": "PW and 50\u00b0"}
GROUP_NOUN = {"driver": "driver", "mid": "mid iron", "wedge": "wedge"}
CLUB_TEXT = {"driver": "driver", "7i": "7-iron", "6i": "6-iron", "pw": "PW", "50": "50\u00b0 wedge"}
METHOD_TEXT = {"S1": "camera monitor", "S2": "camera monitor", "S4": "monitor not named"}
CAMERA = ("S1", "S2")
S3_CLUB = {"driver": "driver, 95 and 105 mph", "mid": "5-iron, 85 mph", "wedge": "PW, 80 mph"}
BALL_LABEL = {"standard": "Standard practice ball", "limited": "Limited flight", "unsure": "Not sure"}
CONVERTS_LABEL = {"yes": "Yes", "no": "No", "unsure": "Not sure"}
COUNT_WORD = {1: "One", 2: "Two", 3: "Three"}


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


def signed(x, dp):
    s = fmt(x, dp)
    return s if s.startswith(MINUS) or _units(x, dp) == 0 else "+" + s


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
    c = _num(p.get("c"))
    return {
        "g": p.get("g") if p.get("g") in R.GROUPS else R.DEFAULT_GROUP,
        "c": c if c is not None and R.CARRY_INPUT[0] <= c <= R.CARRY_INPUT[1] else float(R.DEFAULT_CARRY_YD),
        "b": p.get("b") if p.get("b") in R.BALLS else "unsure",
        "s": p.get("s") if p.get("s") in R.CONVERTS else "unsure",
        "m": p.get("m") == "1",
    }


def page_view(st):
    """Everything the page prints for a state; mirrors pageView in site/range-ball/view.js."""
    metric = st["m"]
    u = "m" if metric else "yd"
    u_word = "metre" if metric else "yard"
    u_words = "metres" if metric else "yards"

    def conv(yd):
        return yd * YD_M if metric else yd

    def ln(yd):
        return fmt(conv(yd), 0)

    g, c = st["g"], st["c"]
    x = R.convert(g, c, st["b"], st["s"])
    state = x["state"]
    b = R.band(g, c)  # the strip shows it, greyed, under "screen converts"
    lo, hi = ln(b["lo_yd"]), ln(b["hi_yd"])
    band_text = lo if lo == hi else f"{lo} to {hi}"
    c_text = fmt(conv(c), 0) if metric else trim(c, 1)
    noun = GROUP_NOUN[g]
    v = {"unit": u, "metric": metric, "group": g, "ball": st["b"], "converts": st["s"], "state": state,
         "disagree": x["disagree"], "carry_yd": c, "carry_text": c_text, "carry_field": c_text,
         "group_label": GROUP_LABEL[g], "group_clubs": GROUP_CLUBS[g],
         "ball_label": BALL_LABEL[st["b"]], "converts_label": CONVERTS_LABEL[st["s"]], "band_text": band_text}

    pts = [p for p in b["points"]]
    srcs = [p["source"] for p in pts]
    n = len(pts)
    how = "camera launch monitors" if all(s in CAMERA for s in srcs) else "launch monitors"
    count = f"{COUNT_WORD[n]} tests, {'both' if n == 2 else 'all'} on {how} ({', '.join(srcs)})."
    if state == "band":
        v["big_label"] = "Course carry, premium ball"
        v["big_text"] = band_text
        v["big_unit"] = u
        v["headline"] = (f"A {c_text}-{u_word} range carry with a {noun} works out to about {band_text} {u_words} "
                         f"with a premium ball. {count}")
    elif state == "no_correction":
        v["big_label"] = "Course carry, no correction needed"
        v["big_text"] = c_text
        v["big_unit"] = u
        v["headline"] = (f"Your bay screen already converts to a premium ball, so your {c_text}-{u_word} {noun} carry "
                         f"is your course carry (S5 to S7).")
    else:
        v["big_label"] = "Limited flight ball"
        v["big_text"] = "No number"
        v["big_unit"] = ""
        v["headline"] = (f"No test measured a limited flight ball, so the tool gives no course carry for your "
                         f"{c_text}-{u_word} range {noun} shot.")
    v["limited_note"] = ("TrackMan puts a limited flight ball at 2 percent or more less ball speed than a premium "
                         "ball (S5). One seller claims about 30 percent less distance (S10, a seller claim with no "
                         "test method).") if state == "limited" else ""
    v["ball_note"] = ("Not sure of the ball? The band assumes a standard practice ball. A limited flight ball flies "
                      "shorter still, by an amount no test measured.") if state == "band" and st["b"] == "unsure" else ""

    off = R.OFFSETS[g]
    off_text = f"{ln(abs(off))} {u}"
    v["warning"] = (f"Tests disagree on direction. The S3 robot had the range ball {off_text} longer with a PW; S1 and "
                    f"S4 had it shorter. Spin split too: the S1 range ball spun more, the S3 one half as much, the S4 "
                    f"one about 400 rpm less.") if x["disagree"] else ""

    shots = {t["id"]: t["shots"] for t in R.TESTS}
    v["points"] = [{
        "id": p["id"], "source": p["source"], "club_text": CLUB_TEXT[p["club"]], "method_text": METHOD_TEXT[p["source"]],
        "shots_text": "" if shots[p["id"]] is None else f"{shots[p['id']]} shots per ball",
        "carry_text": ln(p["carry_yd"]),
    } for p in pts]
    v["s3"] = {"carry_text": ln(b["s3_yd"]), "club_text": S3_CLUB[g],
               "gap_text": f"range ball {off_text} {'shorter' if off > 0 else 'longer'}"}
    v["strip_label"] = {"band": "Course carry by test, for your range carry",
                        "no_correction": "If your screen did not convert",
                        "limited": "No test covers limited flight"}[state]
    v["strip_empty"] = ("Pick standard practice ball or not sure above to see each test. No test here measured a "
                        "limited flight ball.") if state == "limited" else ""
    v["strip_band"] = f"Band {band_text} {u}, {COUNT_WORD[n].lower()} tests"

    # why: the launch table and the flight check
    fc = R.flight_check()
    in_group = {"driver": ("driver",), "mid": ("7i", "6i"), "wedge": ("pw",)}[g]
    v["why_rows"] = [{
        "source": r["source"], "club_text": CLUB_TEXT[r["club"]], "ball_text": "Premium" if r["ball"] == "premium" else "Range",
        "speed_text": fmt(row[3], 1), "launch_text": fmt(row[4], 1), "spin_text": fmt(row[5], 0),
        "printed_text": fmt(conv(r["printed_yd"]), 0),
        "modeled_text": ln(r["modeled_yd"]), "diff_text": f"{signed(r['diff_pct'], 1)}%",
        "flagged": r["flagged"], "mine": r["club"] in in_group,
    } for r, row in zip(fc, R.LAUNCH)]
    pcts = [abs(r["diff_pct"]) for r in fc]
    club = R.S1_CLUB[g]
    s1 = [r for r in fc if r["source"] == "S1" and r["club"] == club]
    mod_gap, prn_gap = s1[0]["modeled_yd"] - s1[1]["modeled_yd"], s1[0]["printed_yd"] - s1[1]["printed_yd"]
    v["why_lead"] = (f"The lab model flies every printed row {fmt(min(pcts), 1)} to {fmt(max(pcts), 1)} percent short. "
                     f"Both balls move together, so with the S1 {CLUB_TEXT[club]} the modeled gap is "
                     f"{fmt(conv(mod_gap), 1)} {u} against {fmt(conv(prn_gap), 1)} {u} printed.")
    n_flag = sum(1 for r in fc if r["flagged"])
    v["why_flag"] = f"Flagged: the model misses {n_flag} rows by more than {trim(R.FLAG_PCT, 1)} percent of the printed carry."
    sa = R.speed_alone(g)
    v["speed_text"] = (f"The S1 {CLUB_TEXT[club]} premium row flies {ln(sa['base_yd'])} {u} in the model. With 2 percent "
                       f"less ball speed and the same launch and spin, it flies {ln(sa['slow_yd'])} {u}, "
                       f"{fmt(conv(sa['loss_yd']), 1)} {u} shorter.")

    # coach card
    gaps = [r["gap_pct"] for r in R.ratios(g)]
    g_lo, g_hi = fmt(min(gaps), 0), fmt(max(gaps), 0)
    caution = {
        "driver": f"Tests split from {g_lo} to {g_hi} percent shorter. S4 traced most of its gap to mishits.",
        "mid": f"Both tests had the range ball {g_lo} to {g_hi} percent shorter.",
        "wedge": f"Tests disagree on direction: the S3 robot had the range ball {off_text} longer.",
    }[g]
    course = {"band": f"{band_text} {u}, premium ball", "no_correction": f"{c_text} {u}, the screen converts",
              "limited": "No number for limited flight"}[state]
    group_full = f"{GROUP_LABEL[g]} ({GROUP_CLUBS[g]})" if GROUP_CLUBS[g] else GROUP_LABEL[g]
    v["group_full"] = group_full
    # The caution comes before the course carry, as the wedge warning comes before the band.
    v["coach"] = [["Club group", group_full], ["Range carry", f"{c_text} {u}, range ball"],
                  ["Caution", caution], ["Course carry", course]]
    return v


# ---------------------------------------------------------------- parity fixture

CARRIES = [30, 54.5, 100, 128, 150, 150.25, 165, 199.9, 240, 254, 270, 287.7, 320]


def constants():
    return {
        "TESTS": [dict(t) for t in R.TESTS], "OFFSETS": dict(R.OFFSETS), "LAUNCH": [list(r) for r in R.LAUNCH],
        "GROUPS": list(R.GROUPS), "BALLS": list(R.BALLS), "CONVERTS": list(R.CONVERTS),
        "CARRY_INPUT": list(R.CARRY_INPUT), "DEFAULT_CARRY_YD": R.DEFAULT_CARRY_YD, "DEFAULT_GROUP": R.DEFAULT_GROUP,
        "SPEED_DROP": R.SPEED_DROP, "FLAG_PCT": R.FLAG_PCT,
    }


def fixture():
    cv = []
    for g in R.GROUPS:
        for c in CARRIES:
            for ball in R.BALLS:
                for conv in R.CONVERTS:
                    args = {"group": g, "carry": c, "ball": ball, "converts": conv}
                    cv.append({"args": args, "result": R.convert(g, c, ball, conv)})
    ratios = [{"args": {"group": g}, "result": R.ratios(g)} for g in R.GROUPS]
    speed = [{"args": {"group": g}, "result": R.speed_alone(g)} for g in R.GROUPS]
    errors = [
        {"fn": "band", "args": ["wood", 165]}, {"fn": "band", "args": ["mid", 29.9]}, {"fn": "band", "args": ["mid", 320.5]},
        {"fn": "band", "args": ["mid", True]}, {"fn": "band", "args": ["mid", "165"]}, {"fn": "band", "args": ["mid", None]},
        {"fn": "convert", "args": ["mid", 165, "floater", "no"]}, {"fn": "convert", "args": ["mid", 165, "unsure", "maybe"]},
        {"fn": "convert", "args": ["hybrid", 165, "unsure", "unsure"]}, {"fn": "ratios", "args": ["putter"]},
        {"fn": "speed_alone", "args": ["3w"]},
    ]
    for e in errors:  # every bad input must raise in Python too
        try:
            getattr(R, e["fn"])(*e["args"])
        except ValueError:
            continue
        raise AssertionError(f"{e['fn']}{e['args']} did not raise")
    return {"constants": constants(), "convert": cv, "ratios": ratios, "flight": R.flight_check(), "speed": speed,
            "errors": errors}


# ---------------------------------------------------------------- results

def published():
    with open(CASES) as fh:
        cases = json.load(fh)
    return {
        "about": ("Generated by analysis/014-range-ball/export.py: every number the range ball page prints, for its "
                  "default screen and each browser scenario (keyed by case id), worked through rangeball.py. Text "
                  "fields are the exact strings the page prints. Fixed numbers in the page's static text trace to "
                  "SOURCES.md."),
        "constants": constants(),
        "default": {"url": "", "view": page_view(parse_query(""))},
        "scenarios": {c["id"]: {"url": c.get("url", ""), "view": page_view(parse_query(c.get("url", "")))} for c in cases},
    }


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
    tests = []
    for t in R.TESTS:
        r = next(r for r in R.ratios(t["group"]) if r["id"] == t["id"])
        tests.append({**{k: ("" if v is None else v) for k, v in t.items()}, "ratio": repr(r["ratio"]),
                      "gap_pct": repr(r["gap_pct"])})
    _write_csv(TESTS_OUT, tests)
    _write_csv(FLIGHT_OUT, [{k: repr(v) if isinstance(v, float) else v for k, v in r.items()} for r in R.flight_check()])
    _write_csv(SPEED_OUT, [{"group": g, **{k: repr(v) if isinstance(v, float) else v for k, v in R.speed_alone(g).items()}}
                           for g in R.GROUPS])
    print(f"wrote {FIXTURE_OUT}\nwrote {PUBLISHED_OUT}\nwrote {TESTS_OUT}\nwrote {FLIGHT_OUT}\nwrote {SPEED_OUT}")


if __name__ == "__main__":
    main()
