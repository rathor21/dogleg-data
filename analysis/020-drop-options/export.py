"""Site export for tool 020, drop options helper.

    python export.py

Writes:
  site/drop-options/tests/parity_fixture.json
      tour_strokes, strokes, rank, headline, metres and url rows per CONTRACT.md "JS port and parity", plus share links
      and bad inputs. tests/parity.mjs replays them against relief.js.
  analysis/020-drop-options/results/published.json
      Every text the page prints from the model, for its default screen ("default") and for each browser scenario in
      eval/drop-options/cases.json ("scenarios", keyed by case id), worked through relief.py with page_view() below,
      which mirrors site/drop-options/view.js.
  analysis/020-drop-options/results/tour_table.csv, tier_scale.csv, scale_by_handicap.csv, options.csv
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

import relief as R  # noqa: E402

REPO = os.path.normpath(os.path.join(HERE, "..", ".."))
SITE = os.path.join(REPO, "site", "drop-options")
FIXTURE_OUT = os.path.join(SITE, "tests", "parity_fixture.json")
RESULTS = os.path.join(HERE, "results")
CASES = os.path.join(REPO, "eval", "drop-options", "cases.json")
BASES = R.BASELINES

# ---------------------------------------------------------------- page texts, mirrors view.js

CHIPS = {"red": "Red penalty area", "yellow": "Yellow penalty area", "unplayable": "Unplayable",
         "bunker": "Unplayable in a bunker", "lost": "Lost or out of bounds"}
LIE_TEXT = {"tee": "Tee", "fairway": "Fairway", "rough": "Rough", "sand": "Sand", "recovery": "Recovery"}
REF_LABEL = {"red": "Where the ball last crossed the edge", "yellow": "Where the ball last crossed the edge",
             "unplayable": "Where the ball lies", "bunker": "Where the ball lies in the bunker",
             "lost": "Where the ball was lost or went out"}
REF_SHORT = {"red": "Ball crossed the edge", "yellow": "Ball crossed the edge", "unplayable": "Ball lies here",
             "bunker": "Ball lies here", "lost": "Lost or out here"}
SRC = {"red": {"sd": "S1", "line": "S2", "lateral": "S1"}, "yellow": {"sd": "S1", "line": "S2"},
       "unplayable": {"sd": "S3", "line": "S3", "lateral": "S3"},
       "bunker": {"sd": "S4", "line_in": "S4", "lateral_in": "S4", "line_out": "S4"}, "lost": {"sd": "S5", "e5": "S6"}}
RULE_TEXT = {
    "red": {
        "sd": "Play again from where you hit the last stroke.",
        "line": "Drop on the line from the hole back through where the ball last crossed the edge, with no limit back.",
        "lateral": ("Drop within 2 club-lengths of where the ball last crossed the edge, not nearer the hole and outside "
                    "the penalty area."),
    },
    "yellow": {
        "sd": "Play again from where you hit the last stroke.",
        "line": ("Drop on the line from the hole back through where the ball last crossed the edge, with no limit back. "
                 "Yellow stakes give no lateral drop."),
    },
    "unplayable": {
        "sd": "Play again from where you hit the last stroke.",
        "line": "Drop on the line from the hole back through the ball, with no limit back.",
        "lateral": "Drop within 2 club-lengths of the ball, not nearer the hole.",
    },
    "bunker": {
        "sd": "Play again from where you hit the last stroke.",
        "line_in": "Drop on the line from the hole back through the ball, inside the bunker.",
        "lateral_in": "Drop within 2 club-lengths of the ball, not nearer the hole, inside the bunker.",
        "line_out": "Drop on the line from the hole back through the ball, outside the bunker, for 2 penalty strokes in total.",
    },
    "lost": {
        "sd": "Play again from where you hit the last stroke. A ball is lost when you do not find it in 3 minutes.",
        "e5": ("Only where the Committee adopted Local Rule E-5: drop in the corridor from where the ball came to rest or "
               "went out across to the fairway, not nearer the hole."),
    },
}


def dist_text(yd, units):
    return f"{R.yd_to_m(yd)} m" if units == "m" else f"{yd} yd"


def penalty_text(p):
    return f"{p} {'stroke' if p == 1 else 'strokes'}"


def relief_size(oid, sd_lie):
    if oid == "sd":
        return "the teeing area" if sd_lie == "tee" else "1 club-length"
    if oid in ("lateral", "lateral_in", "e5"):
        return "2 club-lengths"
    return "1 club-length, no limit back"


def lies_for(o):
    if o["fixed_lie"] is not None:
        return [o["fixed_lie"]]
    return list(R.LIES) if o["id"] == "sd" else [x for x in R.LIES if x != "tee"]


def page_view(st):
    u = st["units"]
    sit = st["situation"]
    rows = R.rank(sit, st["e5"], st["baseline"], st["ref"], st["spots"])
    h = R.headline(rows)
    best = rows[0]
    label, src = ("Tour", "S11") if st["baseline"] == "tour" else (f"{st['baseline']} handicap", "MODELED")
    sd = st["spots"]["sd"]
    allo = R.options(sit, True)
    return {
        "situation": sit,
        "chips": [{"key": k, "label": v, "on": k == sit} for k, v in CHIPS.items()],
        "baseline_label": label,
        "baseline_src": src,
        "headline": h["headline"],
        "gap": h["gap"],
        "head_name": best["name"],
        "head_math": f"{best['penalty']} + {best['strokes_text']} = {best['total_text']}",
        "strokes_head": f"{label} strokes to hole out",
        "ref_label": REF_LABEL[sit],
        "ref_text": dist_text(st["ref"], u),
        "e5_shown": sit == "lost",
        "e5_on": sit == "lost" and st["e5"],
        "rows": [{
            "id": r["id"], "name": r["name"], "rule": r["rule"], "src": SRC[sit][r["id"]], "penalty": r["penalty"],
            "penalty_text": penalty_text(r["penalty"]), "dist_text": dist_text(r["yd"], u), "lie": r["lie"],
            "lie_text": LIE_TEXT[r["lie"]], "strokes_text": r["strokes_text"], "total_text": r["total_text"],
            "tied": r["tied"], "best": r["id"] == best["id"],
            "note": "Under 100 yd the tee reads the fairway column (S11)." if r["tee_fallback"] else "",
            "lies": lies_for(r),
        } for r in rows],
        "rules": [{"id": o["id"], "name": o["name"], "rule": o["rule"], "src": SRC[sit][o["id"]],
                   "penalty_text": penalty_text(o["penalty"]), "text": RULE_TEXT[sit][o["id"]]} for o in allo],
        "diagram": {
            "hole": f"Hole {dist_text(st['ref'], u)} this way, not to scale",
            "ref": REF_SHORT[sit],
            "sd": (["Stroke and distance: the teeing area,", f"{dist_text(sd[0], u)} from the hole"] if sd[1] == "tee"
                   else ["Stroke and distance: 1 club-length", f"around the last spot, {dist_text(sd[0], u)}"]),
            "best": best["id"],
            "sizes": {o["id"]: relief_size(o["id"], sd[1]) for o in allo},
        },
    }


# ---------------------------------------------------------------- parity fixture

def _lcg(seed):
    x = seed
    while True:
        x = (x * 1103515245 + 12345) % 2 ** 31
        yield x


def _rank_case(sit, e5, base, ref, spots):
    rows = R.rank(sit, e5, base, ref, spots)
    args = {"situation": sit, "e5": e5, "baseline": base, "ref_yd": ref, "spots": {k: list(v) for k, v in spots.items()}}
    res = [{"id": r["id"], "strokes_text": r["strokes_text"], "total_text": r["total_text"], "tied": r["tied"],
            "tee_fallback": r["tee_fallback"], "strokes": r["strokes"], "total": r["total"]} for r in rows]
    return {"args": args, "result": res}, {"args": args, "result": R.headline(rows)}


def fixture():
    fx = {"tour_strokes": [], "strokes": [], "rank": [], "headline": [], "metres": [], "url": [], "links": [],
          "errors": []}
    for lie in R.LIES:
        for yd in range(R.DIST_YD[0], R.DIST_YD[1] + 1):
            fx["tour_strokes"].append({"args": {"yd": yd, "lie": lie}, "result": R.tour_strokes(yd, lie),
                                       "tee_fallback": R.tee_fallback(yd, lie)})
    for lie in R.LIES:
        for base in BASES:
            for yd in (10, 55, 99, 100, 150, 175, 213, 333, 450, 600):
                fx["strokes"].append({"args": {"yd": yd, "lie": lie, "baseline": base},
                                      "result": R.strokes(yd, lie, base)})

    fx["strokes_by_handicap"] = [
        {"args": {"yd": yd, "lie": lie, "baseline": h}, "result": R.strokes(yd, lie, h)}
        for h in range(R.HCP_RANGE[0], R.HCP_RANGE[1] + 1) for lie in R.LIES for yd in (10, 99, 150, 213, 450, 600)]

    cases = []
    for sit in R.SITUATIONS:
        p = R.PRESETS[sit]
        for base in BASES:
            for e5 in ((False, True) if sit == "lost" else (False,)):
                cases.append((sit, e5, base, p["ref"], dict(p["spots"])))
    # the contract's worked cases: half up (M6), a tie (M7), a tee under 100 yd
    red = R.PRESETS["red"]
    cases.append(("red", False, "tour", 150, dict(red["spots"], lateral=(150, "recovery"))))
    cases.append(("red", False, "tour", 150, dict(red["spots"], line=(200, "fairway"))))
    for base in BASES:
        cases.append(("bunker", False, base, 30, dict(R.PRESETS["bunker"]["spots"], sd=(90, "tee"))))
        cases.append(("red", False, base, 150, dict(red["spots"], line=(200, "fairway"))))
    # pseudo-random spots inside the rules
    rnd = _lcg(20)
    while len(cases) < 260:
        sit = R.SITUATIONS[next(rnd) % 5]
        e5 = sit == "lost" and next(rnd) % 2 == 0
        base = BASES[next(rnd) % len(BASES)]
        ref = 10 + next(rnd) % 400
        spots = {}
        for o in R.options(sit, True):
            lies = lies_for(o)
            lie = lies[next(rnd) % len(lies)]
            if o["id"] in R.LATERAL:
                yd = ref
            elif o["id"] in R.ON_LINE:
                yd = min(600, ref + next(rnd) % 60)
            else:
                yd = 10 + next(rnd) % 591
            spots[o["id"]] = (yd, lie)
        cases.append((sit, e5, base, ref, spots))
    for c in cases:
        rk, hd = _rank_case(*c)
        fx["rank"].append(rk)
        fx["headline"].append(hd)

    for yd in list(range(10, 41)) + [100, 150, 175, 199, 230, 400, 420, 599, 600]:
        fx["metres"].append({"fn": "yd_to_m", "args": [yd], "result": R.yd_to_m(yd)})
    for m in list(range(9, 40)) + [100, 137, 160, 366, 500, 548, 549]:
        fx["metres"].append({"fn": "m_to_yd", "args": [m], "result": R.m_to_yd(m)})

    qs = ["", "?s=yellow", "s=red", "s=yellow", "s=unplayable", "s=bunker", "s=lost", "s=nope", "s=", "s=RED",
          "e=1", "e=0", "e=", "e=true", "s=lost&e=1", "s=lost&e=1&h=tour",
          "h=tour", "h=0", "h=5", "h=10", "h=20", "h=25", "h=7", "h=22", "h=28", "h=30", "h=31", "h=07", "h=-1", "h=7.5", "h=", "h=15.0", "h=Tour",
          "u=m", "u=yd", "u=ft", "u=",
          "r=160", "r=10", "r=600", "r=9", "r=601", "r=abc", "r=150.5", "r=-150", "r=", "r=0160", "r=1e3",
          "r=%31%36%30", "r=+160", "r=1%20", "r=160&r=200", "r=200&r=160", "r=\uff11\uff15\uff10",
          "sd=430-tee", "sd=430-sand", "sd=0400-tee", "sd=400", "sd=-tee", "sd=400-", "sd=9-tee", "sd=500-swamp",
          "sd=1.5e2-rough", "sd=200-rough&sd=300-sand", "sd=200%2Dfairway", "sd=200-fair%77ay", "sd=200+-rough",
          "line=200-fairway", "line=150-rough", "line=140-fairway", "line=200-tee", "line=abc-rough",
          "line=175-fairway-x", "line=-5-fairway", "line=600-recovery", "line=", "r=180&line=175-fairway",
          "lateral=recovery", "lateral=tee", "lateral=", "lateral=sand", "lateral=Rough",
          "s=yellow&lateral=rough", "s=unplayable&lateral=tee", "s=unplayable&line=140-recovery&r=150",
          "s=bunker&line_in=40-rough", "s=bunker&lateral_in=rough", "s=bunker&line_out=30-fairway",
          "s=bunker&line_out=60-tee", "s=bunker&r=50", "s=bunker&line_in=29-sand&line_out=200-recovery",
          "s=lost&e5=250-rough", "s=lost&e=1&e5=250-rough&sd=430-tee", "s=lost&e=1&e5=200-fairway",
          "s=lost&e5=230-tee", "s=lost&e=1&r=600&e5=10-sand", "s=red&e5=250-rough", "s=red&line_in=40-sand",
          "%zz", "&&&", "s=red&&h=tour&", "=red", "s", "s%3Dlost", "x=1&y=2",
          "s=red&r=160&line=150-fairway&lateral=recovery&h=tour&u=m", "h=tour&line=200-fairway", "s=yellow&u=m"]
    for q in qs:
        st = R.state_from_url(q)
        fx["url"].append({"args": {"qs": q}, "result": st})
        fx["links"].append({"args": {"qs": q}, "result": R.url_from_state(st)})

    fx["errors"] = [
        {"fn": "tour_strokes", "args": [9, "fairway"]}, {"fn": "tour_strokes", "args": [601, "fairway"]},
        {"fn": "tour_strokes", "args": [150.5, "fairway"]}, {"fn": "tour_strokes", "args": [150, "bush"]},
        {"fn": "tour_strokes", "args": [True, "fairway"]}, {"fn": "tour_strokes", "args": ["150", "fairway"]},
        {"fn": "tour_strokes", "args": [None, "fairway"]}, {"fn": "strokes", "args": [150, "fairway", 31]}, {"fn": "strokes", "args": [150, "fairway", 7.5]},
        {"fn": "strokes", "args": [150, "fairway", True]}, {"fn": "strokes", "args": [150, "fairway", "15"]},
        {"fn": "options", "args": ["blue", False]}, {"fn": "options", "args": ["lost", 1]},
        {"fn": "yd_to_m", "args": [5]}, {"fn": "m_to_yd", "args": [8]}, {"fn": "m_to_yd", "args": [550]},
        {"fn": "m_to_yd", "args": [100.5]},
        {"fn": "rank", "args": ["red", False, "tour", 150, {"sd": [400, "tee"], "line": [175, "fairway"], "lateral": [151, "rough"]}]},
        {"fn": "rank", "args": ["red", False, "tour", 150, {"sd": [400, "tee"], "line": [149, "fairway"], "lateral": [150, "rough"]}]},
        {"fn": "rank", "args": ["red", False, "tour", 150, {"sd": [400, "tee"], "line": [175, "tee"], "lateral": [150, "rough"]}]},
        {"fn": "rank", "args": ["red", False, "tour", 150, {"sd": [400, "tee"], "lateral": [150, "rough"]}]},
        {"fn": "rank", "args": ["bunker", False, "tour", 30, {"sd": [110, "fairway"], "line_in": [34, "rough"], "lateral_in": [30, "sand"], "line_out": [45, "rough"]}]},
        {"fn": "rank", "args": ["lost", True, "tour", 230, {"sd": [420, "tee"], "e5": [200, "fairway"]}]},
        {"fn": "rank", "args": ["red", "no", "tour", 150, {"sd": [400, "tee"], "line": [175, "fairway"], "lateral": [150, "rough"]}]},
        {"fn": "rank", "args": ["red", False, "tour", 9, {"sd": [400, "tee"], "line": [175, "fairway"], "lateral": [150, "rough"]}]},
        {"fn": "round_half_up", "args": [1.5, 10]},
    ]
    for e in fx["errors"]:
        args = [({k: tuple(v) for k, v in a.items()} if isinstance(a, dict) else a) for a in e["args"]]
        try:
            getattr(R, e["fn"])(*args)
        except ValueError:
            continue
        raise AssertionError(f"{e['fn']}{tuple(e['args'])} did not raise ValueError")
    return fx


# ---------------------------------------------------------------- published numbers

ANSWER_URLS = {"red": "s=red", "yellow": "s=yellow", "unplayable": "s=unplayable", "bunker": "s=bunker", "lost": "s=lost&e=1"}


def answers():
    """The prerendered answer table (scripts/seo/prerender.mjs): each situation's preset at Tour and at 15."""
    out = {}
    for sit, url in ANSWER_URLS.items():
        out[sit] = {}
        for h in ("tour", "15"):
            st = R.state_from_url(f"{url}&h={h}")
            rows = R.rank(st["situation"], st["e5"], st["baseline"], st["ref"], st["spots"])
            hd = R.headline(rows)
            out[sit][h] = {"url": f"{url}&h={h}", "best": rows[0]["id"], "rule": rows[0]["rule"],
                           "total_text": rows[0]["total_text"], "gap": hd["gap"], "headline": hd["headline"]}
    return out


def published():
    with open(CASES) as fh:
        cases = json.load(fh)
    view = lambda url: page_view(R.state_from_url(url))  # noqa: E731
    return {
        "about": ("Generated by analysis/020-drop-options/export.py: every text the drop options page prints from the "
                  "model, for its default screen and each browser scenario (keyed by case id), worked through "
                  "relief.py. Text fields are the exact strings the page prints. Static numbers in the page's HTML "
                  "come from SOURCES.md (S-numbers) or the other files in this folder."),
        "default": {"url": "", "view": view("")},
        "answers": answers(),
        "scenarios": {c["id"]: {"url": c.get("url", ""), "view": view(c.get("url", ""))} for c in cases},
    }


def tour_rows():
    rows = []
    for i, yd in enumerate(R._S11_YD):
        row = {"yd": yd}
        for lie in R.LIES:
            v = R._S11[lie][i]
            row[lie] = "" if v is None else repr(v)
        row["source"] = "S11"
        rows.append(row)
    return rows


def tier_rows():
    return [{"baseline": h, "scale": repr(R.TIER_SCALE[h]), "offset": repr(R.TOUR_TO_SCRATCH),
             "source": R.TIER_SCALE_SOURCE, "status": "MODELED"} for h in (0, 5, 10, 15, 20, 25)]


def scale_by_handicap_rows():
    return [{"handicap": h, "scale": repr(R.tier_scale(h)), "basis": R.baseline_basis(h)}
            for h in range(R.HCP_RANGE[0], R.HCP_RANGE[1] + 1)]


OPTION_SOURCE = {"sd": {"red": "S1; S9", "yellow": "S1; S9", "unplayable": "S3; S9", "bunker": "S4; S9", "lost": "S5; S9"},
                 "line": "S2; S3", "lateral": "S1; S3", "line_in": "S4", "lateral_in": "S4", "line_out": "S4", "e5": "S6"}
RELIEF_SIZE = {"sd": "1 club-length, or the teeing area from the tee", "line": "1 club-length, no limit back",
               "lateral": "2 club-lengths", "line_in": "1 club-length, no limit back, inside the bunker",
               "lateral_in": "2 club-lengths, inside the bunker", "line_out": "1 club-length, no limit back",
               "e5": "2 club-lengths beyond each line of the corridor"}


def option_rows():
    rows = []
    for sit in R.SITUATIONS:
        for o in R.options(sit, True):
            src = OPTION_SOURCE[o["id"]]
            rows.append({"situation": sit, "id": o["id"], "name": o["name"], "rule": o["rule"], "penalty": o["penalty"],
                         "relief_size": RELIEF_SIZE[o["id"]], "source": src[sit] if isinstance(src, dict) else src})
    return rows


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
    outs = {
        FIXTURE_OUT: lambda p: _write_json(p, fixture(), indent=None),
        os.path.join(RESULTS, "published.json"): lambda p: _write_json(p, published()),
        os.path.join(RESULTS, "tour_table.csv"): lambda p: _write_csv(p, tour_rows()),
        os.path.join(RESULTS, "tier_scale.csv"): lambda p: _write_csv(p, tier_rows()),
        os.path.join(RESULTS, "scale_by_handicap.csv"): lambda p: _write_csv(p, scale_by_handicap_rows()),
        os.path.join(RESULTS, "options.csv"): lambda p: _write_csv(p, option_rows()),
    }
    for p, write in outs.items():
        write(p)
        print(f"wrote {os.path.relpath(p, REPO)}")


if __name__ == "__main__":
    main()
