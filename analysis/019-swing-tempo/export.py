"""Site export for tool 019, swing tempo trainer.

    python export.py

Writes:
  site/swing-tempo/data/reference.json
      The measured points ("Where this sits") and the 3 to 1 figures, the rows of results/points.csv and
      results/ratios.csv as numbers. app.js and scripts/seo/prerender.mjs read it; tests/parity.mjs checks it against
      the two CSV files.
  site/swing-tempo/tests/parity_fixture.json
      schedule, beat, locked_edit, text and url rows per CONTRACT.md "JS port and parity", plus round_half_up rows,
      bad inputs and share links. tests/parity.mjs replays them against tempo.js.
  analysis/019-swing-tempo/results/published.json
      Every text the page prints, for its default screen ("default") and for each browser scenario in
      eval/swing-tempo/cases.json ("scenarios", keyed by case id), worked through tempo.py with page_view() below,
      which mirrors site/swing-tempo/view.js. "headline" holds the figures the prerendered answer prints.
  analysis/019-swing-tempo/results/presets.csv, points.csv, ratios.csv
      The columns and rows CONTRACT.md lists.

Deterministic: sorted keys, floats as Python repr (full precision).
"""

import csv
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import tempo as T  # noqa: E402

REPO = os.path.normpath(os.path.join(HERE, "..", ".."))
SITE = os.path.join(REPO, "site", "swing-tempo")
REF_OUT = os.path.join(SITE, "data", "reference.json")
FIXTURE_OUT = os.path.join(SITE, "tests", "parity_fixture.json")
RESULTS = os.path.join(HERE, "results")
PUBLISHED_OUT = os.path.join(RESULTS, "published.json")
PRESETS_OUT = os.path.join(RESULTS, "presets.csv")
POINTS_OUT = os.path.join(RESULTS, "points.csv")
RATIOS_OUT = os.path.join(RESULTS, "ratios.csv")
CASES = os.path.join(REPO, "eval", "swing-tempo", "cases.json")

KEYS = T.PRESET_KEYS["full"] + T.PRESET_KEYS["putt"]

# Mirrors view.js PRESET_INFO. 18/6 comes from the vendor's app page (S6); 21/7 to 30/10 from the book via S1 (S5).
PRESET_INFO = {
    "18-6": {"chip": "18/6", "label": "18/6 frames at 30 fps", "src": "S6"},
    "21-7": {"chip": "21/7", "label": "21/7 frames at 30 fps", "src": "S5"},
    "24-8": {"chip": "24/8", "label": "24/8 frames at 30 fps", "src": "S5"},
    "27-9": {"chip": "27/9", "label": "27/9 frames at 30 fps", "src": "S5"},
    "30-10": {"chip": "30/10", "label": "30/10 frames at 30 fps", "src": "S5"},
    "sam": {"chip": "Tour mean", "label": "SAM PuttLab tour mean, n=99", "src": "S15"},
}

# results/points.csv (CONTRACT R3 to R6, SOURCES.md S4, S7, S10, S11, S15). Times in s; ratio derived = back / down.
def _pt(id_, source, label, kind, n, back_s, down_s, ratio=None, lo=None, hi=None):
    derived = ratio is None
    return {"id": id_, "source": source, "label": label, "kind": kind, "n": n, "back_s": back_s, "down_s": down_s,
            "down_lo_s": lo, "down_hi_s": hi, "ratio": back_s / down_s if derived else ratio,
            "ratio_basis": "derived" if derived else "stated"}


POINTS = [
    _pt("s4-pro", "S4", "Pro golfer", "one_golfer", 1, 0.731, 0.258),
    _pt("s4-pga", "S4", "PGA Tour pro", "one_golfer", 1, 0.724, 0.248),
    _pt("s4-college", "S4", "College player", "one_golfer", 1, 0.692, 0.201),
    _pt("s4-hcp10", "S4", "10 handicap", "one_golfer", 1, 0.817, 0.385),
    _pt("s4-hcp25", "S4", "25 handicap", "one_golfer", 1, 0.830, 0.433),
    _pt("s4-longdrive", "S4", "Long drive pro", "one_golfer", 1, 0.750, 0.310),
    _pt("s10-skilled", "S10", "Scratch group", "group_mean", 10, 0.80, 0.29),
    _pt("s10-unskilled", "S10", "20 handicap group", "group_mean", 10, 1.04, 0.34),
    _pt("s7-tour", "S7", "PGA Tour, driver", "tour_figure", None, 0.847, None, ratio=3.2, lo=0.233, hi=0.296),
    _pt("s11-girls", "S11", "Elite junior girls, 7 iron", "group_mean", 11, 1.14, 0.32, ratio=3.56),
    _pt("s15-putt", "S15", "Tour putting stroke", "group_mean", 99, 0.670, 0.317, ratio=2.1),
]

# results/ratios.csv, the "Is 3 to 1 right?" figures, in page order (CONTRACT R6, R7; SOURCES.md).
RATIOS = [
    {"source": "S1", "label": "Tour pros, 5 iron, n=12, preprint", "ratio": 3.0, "lo": 2.5, "hi": 3.5, "verified": "yes"},
    {"source": "S8", "label": "Tour average, vendor help page", "ratio": 3.0, "lo": None, "hi": None, "verified": "yes"},
    {"source": "S7", "label": "PGA Tour, driver, TPI 3D database", "ratio": 3.2, "lo": None, "hi": None, "verified": "yes"},
    {"source": "S11", "label": "Elite junior girls, 7 iron, n=11", "ratio": 3.56, "lo": None, "hi": None, "verified": "yes"},
    {"source": "S11", "label": "Elite junior girls, driver, n=11", "ratio": 3.67, "lo": None, "hi": None, "verified": "yes"},
    {"source": "S9", "label": "Tour players, 4 groups of 100, vendor database", "ratio": None, "lo": 3.7, "hi": 3.9,
     "verified": "no"},
    {"source": "S15", "label": "Tour putting, n=99", "ratio": 2.1, "lo": None, "hi": None, "verified": "yes"},
]

KIND_TEXT = {"one_golfer": "one golfer", "group_mean": "group mean", "tour_figure": "tour database"}
fixed = T._fixed
time_text = T.time_text


# ---------------------------------------------------------------- page texts, mirrors view.js

def beats_text(r):
    t = fixed(r, 1)
    if t.endswith(".0"):
        t = t[:-2]
    return f"{t} {'beat' if t == '1' else 'beats'}"


def kind_text(p):
    k = KIND_TEXT[p["kind"]]
    if p["kind"] == "one_golfer":
        return k
    return f"{k}, n not stated" if p["n"] is None else f"{k}, n={p['n']}"


def point_times(p):
    if p["down_s"] is None:
        d = f"{fixed(p['down_lo_s'], 2)} to {time_text(p['down_hi_s'])}"
    else:
        d = time_text(p["down_s"])
    return f"{time_text(p['back_s'])} + {d}"


def mid_down(p):
    return (p["down_lo_s"] + p["down_hi_s"]) / 2 if p["down_s"] is None else p["down_s"]


def page_view(st, ref):
    b, d = st["back_s"], st["down_s"]
    r = T.ratio(b, d)
    bt = T.beat(d)
    info = None if st["preset"] is None else PRESET_INFO[st["preset"]]
    db, dd = T.preset_times(T.DEFAULT_PRESET["full"])
    period = b + d + st["pause_s"]

    points = [{"id": p["id"], "label": p["label"], "kind": p["kind"], "kind_text": kind_text(p), "src": p["source"],
               "back_s": p["back_s"], "down_s": p["down_s"], "down_lo_s": p["down_lo_s"], "down_hi_s": p["down_hi_s"],
               "ratio": p["ratio"], "times": point_times(p), "ratio_text": fixed(p["ratio"], 1), "mine": False}
              for p in ref["points"]]
    you = {"id": "you", "label": "Your times" if info is None else f"Your count, {info['chip']}",
           "kind": "you", "kind_text": "typed in" if info is None else info["label"],
           "src": "" if info is None else info["src"], "back_s": b, "down_s": d, "down_lo_s": None, "down_hi_s": None,
           "ratio": r, "times": f"{time_text(b)} + {time_text(d)}", "ratio_text": fixed(r, 1), "mine": True}
    rows = list(points)
    at = next((i for i, p in enumerate(rows) if p["back_s"] >= b), len(rows))
    rows.insert(at, you)
    near, best = None, float("inf")
    for p in ref["points"]:
        db2, dd2 = p["back_s"] - b, mid_down(p) - d
        dist = db2 * db2 + dd2 * dd2
        if dist < best:
            best, near = dist, p
    if near["down_s"] is None:
        near_down = f"{fixed(near['down_lo_s'], 2)} to {time_text(near['down_hi_s'])}"
    else:
        near_down = time_text(near["down_s"])
    s10 = {p["id"]: p for p in ref["points"] if p["source"] == "S10"}

    return {
        "lead": (f"Tour players swing near 3 to 1: about {time_text(db)} back and {time_text(dd)} down (S1, S5). "
                 "The ratio matters less than repeating it."),
        "count": T.count_text(b, d),
        "back_text": time_text(b),
        "down_text": time_text(d),
        "ratio_text": T.ratio_text(b, d),
        "preset_label": "Your times" if info is None else info["label"],
        "preset_src": "" if info is None else info["src"],
        "marks": [["Takeaway", "0"], ["Top", time_text(b)], ["Impact", time_text(b + d)]],
        "period_line": f"Then a {st['pause_s']} s pause. The count repeats every {time_text(period)}.",
        "beat_line": f"{time_text(bt['beat_s'])} a beat, {bt['bpm_text']}",
        "beats_line": f"Backswing {beats_text(r)}, downswing 1 beat",
        "back_field": fixed(b, 2),
        "down_field": fixed(d, 2),
        "pause_field": f"{st['pause_s']} s",
        "rows": rows,
        "where_line": (f"Closest measured times: {near['label']}, {kind_text(near)} ({near['source']}), "
                       f"{time_text(near['back_s'])} back and {near_down} down."),
        "ratios": [{"label": x["label"], "src": x["source"], "verified": x["verified"],
                    "value": f"{fixed(x['lo'], 1)} to {fixed(x['hi'], 1)}" if x["ratio"] is None else fixed(x["ratio"], 1),
                    "range": (f"range {fixed(x['lo'], 1)} to {fixed(x['hi'], 1)}"
                              if x["ratio"] is not None and x["lo"] is not None else "")}
                   for x in ref["ratios"]],
        "coach": [
            ["Measure on video",
             "Film the swing at 30 or 60 frames a second. Count the frames from takeaway to the top and from the top "
             "to impact, then divide by the frame rate: 24 frames at 30 fps is "
             f"{time_text(T.frames_to_s(24, 30))}, and 48 frames at 60 fps is the same {time_text(T.frames_to_s(48, 60))}."],
            ["Time it three times",
             "Measure three swings, not one. The spread from swing to swing tells you as much as the average (S10, S11)."],
            ["Backswing time first",
             "Work on the backswing time and its consistency before the ratio. The scratch group took "
             f"{time_text(s10['s10-skilled']['back_s'])} back and the 20 handicap group "
             f"{time_text(s10['s10-unskilled']['back_s'])}; the groups differed in backswing time, and the study tested "
             "no ratio (S10). Elite junior girls repeated their backswing to within 0.04 s (S11)."],
            ["Then pick a count",
             "Type the student's times at the top, play their count, then play a tour count beside it. Keep the one "
             "they can repeat."],
        ],
        "chips": [{"key": k, "chip": PRESET_INFO[k]["chip"], "frames": None if k == "sam" else list(T.preset_frames(k)),
                   "on": k == st["preset"]} for k in T.PRESET_KEYS[st["mode"]]],
    }


def reference():
    return {"points": POINTS, "ratios": RATIOS}


# ---------------------------------------------------------------- parity fixture

def _ms_grid(lo, hi, n):
    """n whole ms values from lo to hi, both ends included."""
    return sorted({lo + round((hi - lo) * i / (n - 1)) for i in range(n)})


def fixture():
    fx = {"schedule": [], "beat": [], "beat_schedule": [], "locked_edit": [], "text": [], "url": [], "round": [], "errors": [], "links": []}

    # schedule: every preset at pauses 2, 4 and 10 with 3 reps, then custom pairs across both ranges.
    for key in KEYS:
        b, d = T.preset_times(key)
        for p in (2, 4, 10):
            fx["schedule"].append({"args": {"back_s": b, "down_s": d, "pause_s": p, "reps": 3},
                                   "result": T.schedule(b, d, p, 3)})
    backs = _ms_grid(400, 2000, 9)
    downs = _ms_grid(150, 800, 7)
    pauses = (2, 3, 4, 5, 6, 7, 8, 9, 10)
    i = 0
    for bm in backs:
        for dm in downs:
            p = pauses[i % len(pauses)]
            reps = 1 + i % 4
            i += 1
            fx["schedule"].append({"args": {"back_s": bm / 1000, "down_s": dm / 1000, "pause_s": p, "reps": reps},
                                   "result": T.schedule(bm / 1000, dm / 1000, p, reps)})

    # beat: every preset, 32 custom downswings, and the half-bpm ties 0.32 s (187.5) and 0.192 s (312.5).
    for key in KEYS:
        d = T.preset_times(key)[1]
        fx["beat"].append({"args": {"down_s": d}, "result": T.beat(d)})
    for dm in _ms_grid(150, 800, 30) + [320, 192, 267, 233]:
        fx["beat"].append({"args": {"down_s": dm / 1000}, "result": T.beat(dm / 1000)})
    for d, n in ((0.25, 5), (8 / 30, 4), (0.15, 1), (0.8, 12), (7 / 30, 9), (0.317, 7)):
        fx["beat_schedule"].append({"args": {"down_s": d, "n": n}, "result": T.beat_schedule(d, n)})

    # locked_edit: both sides, from presets and custom times, across both ranges, clamps at all four range ends.
    starts = [T.preset_times(k) for k in KEYS] + [(1.04, 0.34), (0.45, 0.3), (2.0, 0.15), (0.4, 0.8), (0.9, 0.25),
                                                  (1.5, 0.2), (0.6, 0.6)]
    for b, d in starts:
        for which, box in (("back", T.BACK_MS), ("down", T.DOWN_MS)):
            for v in _ms_grid(box[0], box[1], 9):
                fx["locked_edit"].append({"args": {"which": which, "value_s": v / 1000, "back_s": b, "down_s": d},
                                          "result": list(T.locked_edit(which, v / 1000, b, d))})
    for which, v in (("back", 0.8005), ("down", 0.2665), ("back", 0.39951), ("down", 0.80049), ("back", 1.2344)):
        b, d = T.preset_times("24-8")
        fx["locked_edit"].append({"args": {"which": which, "value_s": v, "back_s": b, "down_s": d},
                                  "result": list(T.locked_edit(which, v, b, d))})

    # texts, half ties included.
    times = [0.265, 0.125, 0.005, 0.015, 0.8, 8 / 30, 7 / 30, 1.065, 1.0666666666666667, 0.335, 2.005, 0, 0.67, 0.317,
             0.987, 1.375, 5.066666666666666, 0.145, 0.255, 1.105, 2.8, 0.0049999]
    for s in times:
        fx["text"].append({"fn": "time_text", "args": [s], "result": T.time_text(s)})
    pairs = [T.preset_times(k) for k in KEYS] + [(0.9, 0.25), (1.04, 0.34), (0.8, 0.29), (0.731, 0.258),
                                                 (0.724, 0.248), (0.692, 0.201), (0.817, 0.385), (0.83, 0.433),
                                                 (0.75, 0.31), (0.525, 0.15), (0.575, 0.5), (2.0, 0.15), (0.4, 0.8),
                                                 (0.45, 0.3), (1.14, 0.32), (0.705, 0.2)]
    for b, d in pairs:
        fx["text"].append({"fn": "ratio_text", "args": [b, d], "result": T.ratio_text(b, d)})
        fx["text"].append({"fn": "count_text", "args": [b, d], "result": T.count_text(b, d)})
    for x, dp in ((2.5, 0), (-2.5, 0), (0.125, 2), (1.005, 2), (187.5, 0), (-0.0049, 2), (3.05, 1), (0.0, 0),
                  (224.99999999999997, 0), (1e-10, 3), (123456.0004999, 3)):
        fx["round"].append({"fn": "round_half_up", "args": [x, dp], "result": T.round_half_up(x, dp)})

    # url: empty, each key alone, bad values, a full preset in putting mode, only one of b and d.
    qs = ["", "m=putt", "m=full", "m=bogus", "t=21-7", "t=30-10", "t=sam", "t=99-1", "m=putt&t=24-8", "m=putt&t=sam",
          "b=900", "d=300", "b=900&d=300", "b=400&d=150", "b=2000&d=800", "b=399&d=300", "b=2001&d=300",
          "b=900&d=149", "b=900&d=801", "b=9.5&d=300", "b=-900&d=300", "b=abc&d=300", "b=&d=", "b=0900&d=0300",
          "l=0", "l=1", "l=no", "l=", "p=1", "p=2", "p=10", "p=11", "p=4.5", "p=-4", "p=six", "s=beat", "s=tones",
          "s=x", "s=", "m=putt&b=1000&d=473", "t=27-9&b=1040&d=340", "?t=18-6", "b=1040&d=340&l=0&p=6&s=beat",
          "m=putt&t=18-6&p=7", "t=24-8&t=21-7", "b= 900&d=300", "b=1e3&d=300", "m=PUTT", "x=1&y=2",
          "l=0&b=900&d=250&p=6", "b=1040&d=340&m=putt", "t=21-7&s=beat", "p=03"]
    for q in qs:
        fx["url"].append({"args": {"qs": q}, "result": T.state_from_url(q)})
        st = T.state_from_url(q)
        fx["links"].append({"args": {"qs": q}, "result": T.url_from_state(st)})

    # bad inputs: each must raise ValueError on both sides.
    fx["errors"] = [
        {"fn": "ratio", "args": [0.39, 0.3]}, {"fn": "ratio", "args": [2.01, 0.3]}, {"fn": "ratio", "args": [0.8, 0.149]},
        {"fn": "ratio", "args": [0.8, 0.81]}, {"fn": "ratio", "args": ["0.8", 0.3]}, {"fn": "ratio", "args": [True, 0.3]},
        {"fn": "ratio", "args": [None, 0.3]}, {"fn": "schedule", "args": [0.8, 0.3, 1, 1]},
        {"fn": "schedule", "args": [0.8, 0.3, 11, 1]}, {"fn": "schedule", "args": [0.8, 0.3, 4, 0]},
        {"fn": "schedule", "args": [0.8, 0.3, 4, 1.5]}, {"fn": "schedule", "args": [0.8, 0.3, 4, True]},
        {"fn": "beat", "args": [0.1]}, {"fn": "beat", "args": [0.9]}, {"fn": "beat_schedule", "args": [0.3, 0]},
        {"fn": "beat_schedule", "args": [0.3, 2.5]}, {"fn": "preset_times", "args": ["25-8"]},
        {"fn": "preset_times", "args": [None]}, {"fn": "locked_edit", "args": ["top", 0.8, 0.8, 0.3]},
        {"fn": "locked_edit", "args": ["back", 2.5, 0.8, 0.3]}, {"fn": "locked_edit", "args": ["down", 0.1, 0.8, 0.3]},
        {"fn": "locked_edit", "args": ["back", 0.3994, 0.8, 0.3]}, {"fn": "locked_edit", "args": ["back", 0.9, 0.3, 0.3]},
        {"fn": "frames_to_s", "args": [-1]}, {"fn": "frames_to_s", "args": [24, 0]},
        {"fn": "time_text", "args": ["0.8"]}, {"fn": "count_text", "args": [0.8, 0.1]},
        {"fn": "round_half_up", "args": [1.5, 10]}, {"fn": "period_s", "args": [0.8, 0.3, 12]},
    ]
    for e in fx["errors"]:
        fn = getattr(T, e["fn"])
        try:
            fn(*e["args"])
        except ValueError:
            continue
        raise AssertionError(f"{e['fn']}{tuple(e['args'])} did not raise ValueError")
    return fx


# ---------------------------------------------------------------- published numbers

def headline(ref):
    rows = []
    for k in KEYS:
        b, d = T.preset_times(k)
        rows.append({"key": k, "back": time_text(b), "down": time_text(d), "ratio": T.ratio_text(b, d),
                     "bpm": T.beat(d)["bpm_text"], "src": PRESET_INFO[k]["src"]})
    b, d = T.preset_times("24-8")
    pb, pd = T.preset_times("sam")
    s1 = next(x for x in ref["ratios"] if x["source"] == "S1")
    s7 = next(x for x in ref["ratios"] if x["source"] == "S7")
    return {"count_24_8": T.count_text(b, d), "impact_24_8": time_text(b + d), "bpm_24_8": T.beat(d)["bpm_text"],
            "putt_ratio": T.ratio_text(pb, pd), "s1_ratio": fixed(s1["ratio"], 1), "s7_ratio": fixed(s7["ratio"], 1),
            "presets": rows}


def published():
    with open(CASES) as fh:
        cases = json.load(fh)
    ref = reference()
    view = lambda url: page_view(T.state_from_url(url), ref)  # noqa: E731
    return {
        "about": ("Generated by analysis/019-swing-tempo/export.py: every text the swing tempo page prints, for its "
                  "default screen and each browser scenario (keyed by case id), worked through tempo.py. Text fields "
                  "are the exact strings the page prints."),
        "headline": headline(ref),
        "default": {"url": "", "view": view("")},
        "scenarios": {c["id"]: {"url": c.get("url", ""), "view": view(c.get("url", ""))} for c in cases},
    }


def _cell(x):
    return "" if x is None else repr(x)


def preset_rows():
    rows = []
    for k in KEYS:
        b, d = T.preset_times(k)
        fr = T.preset_frames(k)
        rows.append({"key": k, "mode": T.preset_mode(k), "back_frames": "" if fr is None else fr[0],
                     "down_frames": "" if fr is None else fr[1], "back_s": repr(b), "down_s": repr(d),
                     "ratio": repr(T.ratio(b, d)), "bpm": repr(T.beat(d)["bpm"]), "source": PRESET_INFO[k]["src"]})
    return rows


def point_rows():
    cols = ["id", "source", "label", "kind", "n", "back_s", "down_s", "down_lo_s", "down_hi_s", "ratio", "ratio_basis"]
    return [{c: (p[c] if isinstance(p[c], str) else _cell(p[c])) for c in cols} for p in POINTS]


def ratio_rows():
    cols = ["source", "label", "ratio", "lo", "hi", "verified"]
    return [{c: (x[c] if isinstance(x[c], str) else _cell(x[c])) for c in cols} for x in RATIOS]


def _write_json(path, obj, indent=1):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w") as fh:
        json.dump(obj, fh, indent=indent, sort_keys=True, ensure_ascii=False)
        fh.write("\n")


def _write_csv(path, rows):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=list(rows[0]), lineterminator="\n")
        w.writeheader()
        w.writerows(rows)


def main():
    _write_json(REF_OUT, reference())
    _write_json(FIXTURE_OUT, fixture())
    _write_json(PUBLISHED_OUT, published())
    _write_csv(PRESETS_OUT, preset_rows())
    _write_csv(POINTS_OUT, point_rows())
    _write_csv(RATIOS_OUT, ratio_rows())
    for p in (REF_OUT, FIXTURE_OUT, PUBLISHED_OUT, PRESETS_OUT, POINTS_OUT, RATIOS_OUT):
        print(f"wrote {os.path.relpath(p, REPO)}")


if __name__ == "__main__":
    main()
