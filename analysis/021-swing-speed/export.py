"""Site export for tool 021, swing speed gain calculator.

    python export.py

Writes:
  site/swing-speed/table.js
      The 004 model's carry and total at every whole mph in TABLE_MPH, as speed.model() computes them. speed.js reads
      the model through this table (CONTRACT.md, "JS port and parity").
  site/swing-speed/tests/parity_fixture.json
      model, answer, convert and url rows per CONTRACT.md, plus share links and bad inputs. tests/parity.mjs replays
      them against speed.js.
  analysis/021-swing-speed/results/published.json
      Every text the page prints from the model, for its default screen ("default") and for each browser scenario in
      eval/swing-speed/cases.json ("scenarios", keyed by case id), worked through speed.py with page_view() below,
      which mirrors site/swing-speed/view.js; plus "answers", the prerendered table (scripts/seo/prerender.mjs).
  analysis/021-swing-speed/results/speed_table.csv, ladder.csv, strokes.csv
      The columns and rows CONTRACT.md lists.

Deterministic: sorted keys, floats as Python repr (full precision).
"""

import csv
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
LAB = os.path.normpath(os.path.join(HERE, "..", "004-ball-flight-laws"))
for p in (LAB, HERE):
    if p not in sys.path:
        sys.path.insert(0, p)

import speed as S  # noqa: E402

REPO = os.path.normpath(os.path.join(HERE, "..", ".."))
SITE = os.path.join(REPO, "site", "swing-speed")
TABLE_OUT = os.path.join(SITE, "table.js")
FIXTURE_OUT = os.path.join(SITE, "tests", "parity_fixture.json")
RESULTS = os.path.join(HERE, "results")
CASES = os.path.join(REPO, "eval", "swing-speed", "cases.json")

# ---------------------------------------------------------------- page texts, mirrors view.js

GROUP_TEXT = {"men": "Men", "women": "Women", "tour": "Tour", "you": "You"}


def _group(key):
    return "men" if key.startswith("men") else "women" if key.startswith("women") else "tour"


def _strokes_word(s):
    return f"{s} {'stroke' if s == '1.0' else 'strokes'}"


def page_view(st):
    a = S.answer(st["speed"], st["gain"], st["smash"], st["kind"], st["units"])
    u = st["units"]
    g = st["gain"]
    sm = S.smash_text(st["smash"])
    blo, bhi = S.ball_range(st["smash"])
    ladder = [{"key": k, "label": lbl, "club": c, "ball": b, "src": src, "group": _group(k),
               "group_text": GROUP_TEXT[_group(k)]} for k, lbl, c, b, src in S.LADDER]
    you = [
        {"key": "you-now", "label": "You now", "club": a["club_now"], "ball": a["ball_now"], "src": "", "group": "you",
         "group_text": "You"},
        {"key": "you-after", "label": f"You, +{g} mph", "club": a["club_after"], "ball": a["ball_after"], "src": "",
         "group": "you", "group_text": "You"},
    ]
    rows = sorted(you + ladder, key=lambda r: (-r["club"], 0 if r["group"] == "you" else 1))
    tour = a["strokes_round_tour"]
    return {
        "kind": st["kind"],
        "units": u,
        "unit_word": "metres" if u == "m" else "yards",
        "speed_text": f"{st['speed']} mph",
        "speed_label": "Ball speed now" if st["kind"] == "ball" else "Club speed now",
        "gain": g,
        "gain_text": f"+{g} mph",
        "smash_text": sm,
        "convert": f"{a['club_now']} mph club speed at smash {sm}" if st["kind"] == "ball" else "",
        "ball_range": f"At smash {sm}, type a ball speed from {blo} to {bhi} mph (club speed 75 to 125 mph).",
        "headline": a["headline"],
        "head_gain": f"+{g} mph",
        "head_dist": f"{a['total_gain']} {u}",
        "head_strokes": _strokes_word(a["strokes_round"]),
        "tour_line": "" if tour is None else f"Tour value of the same {a['total_gain']} {u}: about {_strokes_word(tour)} a round",
        "tour_note": "" if a["club_now"] >= S.TOUR_FROM_MPH else f"The Tour line shows from {S.TOUR_FROM_MPH} mph.",
        "strip": {
            "after_label": f"With +{g} mph",
            "ball_head": f"Ball mph at {sm}",
            "carry_head": f"Carry {u}",
            "total_head": f"Total {u}",
            "now": [str(x) for x in (a["club_now"], a["ball_now"], a["carry_now"], a["total_now"])],
            "after": [str(x) for x in (a["club_after"], a["ball_after"], a["carry_after"], a["total_after"])],
            "gain": [f"+{x}" for x in (a["club_after"] - a["club_now"], a["ball_after"] - a["ball_now"], a["carry_gain"],
                                       a["total_gain"])],
        },
        "per_mph": f"{a['per_mph_total']} {u} total and {a['per_mph_carry']} {u} carry per mph",
        "thumb_own": f"{a['per_mph_total']} {u} total, {a['per_mph_carry']} {u} carry",
        "thumb_span": f"per mph of club speed from {a['club_now']} to {a['club_after']} mph",
        # Metres: strokes still come from the printed gain in yards (CONTRACT.md decision 11); the note names the metres gain.
        "strokes_math": (
            f"the {a['total_gain']} m gained are worth about {_strokes_word(a['strokes_round'])} a round, at 0.098 strokes per yard, or 0.107 per metre"
            if u == "m" else f"{a['total_gain_yd']} yd x 0.098 strokes per yard a round = {a['strokes_round']}"
        ),
        "ladder": rows,
    }


# ---------------------------------------------------------------- parity fixture

def _lcg(seed):
    x = seed
    while True:
        x = (x * 1103515245 + 12345) % 2 ** 31
        yield x


def _answer_row(speed, gain, smash, kind, units):
    return {"args": {"speed": speed, "gain": gain, "smash": smash, "kind": kind, "units": units},
            "result": S.answer(speed, gain, smash, kind, units)}


URL_CASES = [
    "", "?", "v=110", "v=74", "v=75", "v=125", "v=126", "v=0110", "v=94.5", "v=-100", "v=", "v=abc", "v=%31%30%35",
    "v=+105", "v=105+", "v=100&v=120", "v=1e2", "v=\uff19\uff14", "v=99999999999999999999",
    "g=10", "g=0", "g=1", "g=15", "g=16", "g=2.5", "g=", "g=+5", "g=05", "g=%32", "g=2&g=10",
    "u=m", "u=yd", "u=ft", "u=M", "u=", "u=m&u=yd",
    "k=ball", "k=club", "k=BALL", "k=launch", "k=", "k=ball&s=1.30", "k=ball&s=1.52", "k=ball&v=300", "k=ball&v=0",
    "k=ball&v=107", "k=ball&v=108", "k=ball&v=180", "k=ball&v=181", "k=ball&v=161&s=1.49", "k=ball&v=133",
    "k=ball&v=133&g=10&u=m", "k=launch&v=133", "k=ball&v=%31%33%33", "k=ball&v=99999999999999999999",
    "k=ball&v=200&s=1.30", "k=ball&v=98&s=1.30", "k=ball&v=163&s=1.30", "k=ball&v=162&s=1.30", "k=ball&v=94",
    "v=133&k=ball", "k=ball&v=150&k=club", "k=club&v=133",
    "s=1.5", "s=1.29", "s=1.53", "s=1.444", "s=abc", "s=1.", "s=.44", "s=1,44", "s=1.44", "s=%2E", "s=1%2E44",
    "s=01.44", "s=1.3", "s=1.52&s=1.30",
    "&&&", "=", "v", "%", "%zz", "v=%", "v=%ff", "\x00", "v=94;g=5", "#v=110", "x=1&y=2", "v=110&&g=3&",
    "k=ball&v=140&g=15&s=1.38&u=m", "v=112", "v=125&g=15&u=m", "v=75&g=15", "g=2", "v=94+&g=5",
]


def fixture():
    fx = {"model": [], "answer": [], "convert": [], "url": [], "links": [], "views": [], "errors": []}
    for cs in range(S.TABLE_MPH[0], S.TABLE_MPH[1] + 1):
        fx["model"].append({"args": {"club_mph": cs}, "result": S.model(cs)})

    for v in range(S.SPEED_MPH[0], S.SPEED_MPH[1] + 1):
        for g in range(S.GAIN_MPH[0], S.GAIN_MPH[1] + 1):
            fx["answer"].append(_answer_row(v, g, 1.44, "club", "yd"))
    for _, _, cs, _, _ in S.LADDER:
        if S.SPEED_MPH[0] <= cs <= S.SPEED_MPH[1]:
            for g in S.GAIN_PRESETS:
                for u in S.UNITS:
                    fx["answer"].append(_answer_row(cs, g, 1.44, "club", u))
    rnd = _lcg(21)
    smashes = [round(1.30 + i / 100, 2) for i in range(23)]
    n = 0
    for sm in smashes:  # each smash at both ends of its ball range
        lo, hi = S.ball_range(sm)
        for b in (lo, hi):
            fx["answer"].append(_answer_row(b, 1 + next(rnd) % 15, sm, "ball", S.UNITS[next(rnd) % 2]))
            n += 1
    while n < 240:
        sm = smashes[next(rnd) % len(smashes)]
        lo, hi = S.ball_range(sm)
        b = lo + next(rnd) % (hi - lo + 1)
        fx["answer"].append(_answer_row(b, 1 + next(rnd) % 15, sm, "ball", S.UNITS[next(rnd) % 2]))
        n += 1
    for _ in range(60):  # club input at other smash values, both units
        sm = smashes[next(rnd) % len(smashes)]
        fx["answer"].append(_answer_row(75 + next(rnd) % 51, 1 + next(rnd) % 15, sm, "club", S.UNITS[next(rnd) % 2]))

    for cs in (75, 80, 92, 94, 99, 101, 110, 115, 125, 130, 140):
        for sm in (1.30, 1.41, 1.44, 1.45, 1.49, 1.52):
            fx["convert"].append({"fn": "ball_from_club", "args": [cs, sm], "result": S.ball_from_club(cs, sm)})
    # half-up cases: 125 x 1.30 = 162.5, 75 x 1.30 = 97.5, 105 x 1.30 = 136.5, 85 x 1.50 = 127.5
    for cs, sm in ((125, 1.30), (75, 1.30), (105, 1.30), (85, 1.50), (95, 1.50), (115, 1.50)):
        fx["convert"].append({"fn": "ball_from_club", "args": [cs, sm], "result": S.ball_from_club(cs, sm)})
    for sm in (1.30, 1.40, 1.44, 1.49, 1.50, 1.52):
        lo, hi = S.ball_range(sm)
        for b in sorted({lo, lo + 1, (lo + hi) // 2, hi - 1, hi, 133, 135, 161}):
            if lo <= b <= hi:
                fx["convert"].append({"fn": "club_from_ball", "args": [b, sm], "result": S.club_from_ball(b, sm)})
    # half-up cases: 97.5 / 1.30 = 75, 142.5 / 1.50 = 95 from the whole numbers below
    for b, sm in ((117, 1.30), (130, 1.30), (138, 1.50), (147, 1.40)):
        fx["convert"].append({"fn": "club_from_ball", "args": [b, sm], "result": S.club_from_ball(b, sm)})

    for q in URL_CASES:
        st = S.state_from_url(q)
        fx["url"].append({"args": {"qs": q}, "result": st})
        fx["links"].append({"args": {"qs": q}, "result": S.url_from_state(st)})
    for q in ("", "g=2", "k=ball&v=133", "u=m", "v=112", "g=10", "k=ball&v=181&s=1.52&g=15&u=m", "v=75&g=1",
              "v=125&g=15", "k=ball&v=98&s=1.30&u=m"):
        fx["views"].append({"args": {"qs": q}, "result": page_view(S.state_from_url(q))})

    fx["errors"] = [
        {"fn": "model", "args": [74]}, {"fn": "model", "args": [141]}, {"fn": "model", "args": [94.5]},
        {"fn": "model", "args": ["94"]}, {"fn": "model", "args": [True]},
        {"fn": "ball_from_club", "args": [94, 1.6]}, {"fn": "ball_from_club", "args": [94, 1.29]},
        {"fn": "ball_from_club", "args": [74, 1.44]}, {"fn": "ball_from_club", "args": [94, "1.44"]},
        {"fn": "club_from_ball", "args": [100, 1.44]}, {"fn": "club_from_ball", "args": [185, 1.44]},
        {"fn": "club_from_ball", "args": [133.5, 1.44]}, {"fn": "club_from_ball", "args": [-133, 1.44]},
        {"fn": "club_from_ball", "args": [133, 1.53]},
        {"fn": "answer", "args": [74, 5]}, {"fn": "answer", "args": [126, 5]}, {"fn": "answer", "args": [94, 0]},
        {"fn": "answer", "args": [94, 16]}, {"fn": "answer", "args": [94.5, 5]}, {"fn": "answer", "args": [94, 2.5]},
        {"fn": "answer", "args": [True, 5]}, {"fn": "answer", "args": [94, True]}, {"fn": "answer", "args": ["94", 5]},
        {"fn": "answer", "args": [94, "5"]}, {"fn": "answer", "args": [94, 5, 1.29]},
        {"fn": "answer", "args": [94, 5, 1.53]}, {"fn": "answer", "args": [94, 5, "1.44"]},
        {"fn": "answer", "args": [94, 5, 1.44, "launch"]}, {"fn": "answer", "args": [94, 5, 1.44, "club", "ft"]},
        {"fn": "answer", "args": [300, 5, 1.44, "ball"]}, {"fn": "answer", "args": [90, 5, 1.44, "ball"]},
        {"fn": "answer", "args": [133.5, 5, 1.44, "ball"]},
        {"fn": "round_half_up", "args": [1.5, 10]}, {"fn": "round_half_up", "args": ["1.5"]},
    ]
    for e in fx["errors"]:
        fn = getattr(S, e["fn"])
        try:
            fn(*e["args"])
        except ValueError:
            continue
        raise AssertionError(f"{e['fn']}{tuple(e['args'])} did not raise ValueError")
    return fx


# ---------------------------------------------------------------- published numbers

def answers():
    """The prerendered answer table (scripts/seo/prerender.mjs): +5 mph at each ladder club speed in range."""
    out = []
    for key, label, cs, _, src in S.LADDER:
        if not S.SPEED_MPH[0] <= cs <= S.SPEED_MPH[1]:
            continue
        a = S.answer(cs, 5)
        out.append({"key": key, "label": label, "club": cs, "src": src, "total_now": a["total_now"],
                    "total_gain": a["total_gain"], "carry_gain": a["carry_gain"], "per_mph_total": a["per_mph_total"],
                    "per_mph_carry": a["per_mph_carry"], "strokes_round": a["strokes_round"],
                    "strokes_round_tour": a["strokes_round_tour"]})
    return out


def published():
    with open(CASES) as fh:
        cases = json.load(fh)
    view = lambda url: page_view(S.state_from_url(url))  # noqa: E731
    return {
        "about": ("Generated by analysis/021-swing-speed/export.py: every text the swing speed page prints from the "
                  "model, for its default screen and each browser scenario (keyed by case id), worked through "
                  "speed.py, plus the prerendered answer table. Text fields are the exact strings the page prints. "
                  "Static numbers in the page's HTML come from SOURCES.md (S-numbers) or the other files in this "
                  "folder."),
        "default": {"url": "", "view": view("")},
        "answers": answers(),
        "scenarios": {c["id"]: {"url": c.get("url", ""), "view": view(c.get("url", ""))} for c in cases},
    }


def table_rows():
    rows = []
    for cs in range(S.TABLE_MPH[0], S.TABLE_MPH[1] + 1):
        m = S.model(cs)
        rows.append({"club_mph": cs, "carry_yd": repr(m["carry_yd"]), "total_yd": repr(m["total_yd"]),
                     "source": S.MODEL_SOURCE, "status": "MODELED"})
    return rows


def ladder_rows():
    return [{"key": k, "label": lbl, "club_mph": c, "ball_mph": b, "source": src} for k, lbl, c, b, src in S.LADDER]


def strokes_rows():
    return [{"kind": k, "per_yd_hole": repr(v), "drives": S.DRIVES_PER_ROUND, "per_yd_round": repr(v * S.DRIVES_PER_ROUND),
             "per_m_round": repr(v * S.DRIVES_PER_ROUND / S.YD_M), "source": "S16"} for k, v in S.STROKES_PER_YD_HOLE.items()]


def table_js():
    rows = ",\n".join(f"  [{cs}, {repr(S.model(cs)['carry_yd'])}, {repr(S.model(cs)['total_yd'])}]"
                      for cs in range(S.TABLE_MPH[0], S.TABLE_MPH[1] + 1))
    return ("// Generated by analysis/021-swing-speed/export.py from speed.model(): the 004 ball flight model's amateur\n"
            "// driver (presets.preset('driver', 'amateur'), scale_speed, fly, flight.roll), MODELED (S8).\n"
            "// [club mph, carry yd, total yd] at every whole mph from 75 to 140. Same rows as results/speed_table.csv.\n"
            "// Do not edit by hand: rerun export.py.\n"
            f"export const TABLE = Object.freeze([\n{rows},\n].map((r) => Object.freeze(r)));\n")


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


def _write_text(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w") as fh:
        fh.write(text)


def main():
    outs = {
        TABLE_OUT: lambda p: _write_text(p, table_js()),
        FIXTURE_OUT: lambda p: _write_json(p, fixture(), indent=None),
        os.path.join(RESULTS, "published.json"): lambda p: _write_json(p, published()),
        os.path.join(RESULTS, "speed_table.csv"): lambda p: _write_csv(p, table_rows()),
        os.path.join(RESULTS, "ladder.csv"): lambda p: _write_csv(p, ladder_rows()),
        os.path.join(RESULTS, "strokes.csv"): lambda p: _write_csv(p, strokes_rows()),
    }
    for p, write in outs.items():
        write(p)
        print(f"wrote {os.path.relpath(p, REPO)}")


if __name__ == "__main__":
    main()
