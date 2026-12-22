"""Site export for tool 011, the smash factor check.

    python export.py

Writes:
  site/smash-factor/data/smash.json
      The 004 lab's amateur presets for all 12 clubs at full precision (the lab's presets.json rounds
      spin_trim, dyn_loft and one attack angle, which moves spin past the 1e-7 parity bar).
      site/smash-factor/smash.js reads it.
  site/smash-factor/tests/parity_fixture.json
      price, shot and strike_losses rows, shaped per CONTRACT.md "JS port and parity", plus constants
      and bad inputs. tests/parity.mjs replays them against smash.js.
  analysis/011-smash-factor/results/published.json
      Every number the page prints, for its default screen ("default") and for each browser scenario
      in eval/smash-factor/cases.json ("scenarios", keyed by case id), worked through smash.py with
      page_view() below, which mirrors site/smash-factor/view.js. Text fields are the exact strings
      the page prints. parity.mjs checks view.js against them.
  analysis/011-smash-factor/results/rungs.csv
      Modeled carry at each driver rung (both groups) and at each club's Tour rung, club speeds 60
      to 130 mph by 5.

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
LAB = os.path.normpath(os.path.join(HERE, "..", "004-ball-flight-laws"))
for _p in (LAB, HERE):
    if _p not in sys.path:
        sys.path.insert(0, _p)

import presets  # noqa: E402
import smash as S  # noqa: E402

REPO = os.path.normpath(os.path.join(HERE, "..", ".."))
SITE = os.path.join(REPO, "site", "smash-factor")
DATA_OUT = os.path.join(SITE, "data", "smash.json")
FIXTURE_OUT = os.path.join(SITE, "tests", "parity_fixture.json")
RESULTS = os.path.join(HERE, "results")
PUBLISHED_OUT = os.path.join(RESULTS, "published.json")
RUNGS_OUT = os.path.join(RESULTS, "rungs.csv")
CASES = os.path.join(REPO, "eval", "smash-factor", "cases.json")

MINUS = "\u2212"
YD_TO_M = 0.9144

# ---------------------------------------------------------------- page text, mirrored in view.js

CLUB_NAME = {
    "driver": "driver", "3w": "3 wood", "5w": "5 wood", "hybrid": "hybrid", "3i": "3 iron", "4i": "4 iron",
    "5i": "5 iron", "6i": "6 iron", "7i": "7 iron", "8i": "8 iron", "9i": "9 iron", "pw": "pitching wedge",
}
COLUMN_NAME = {
    "scratch": "scratch or better", "5": "5 handicap", "10": "10 handicap", "14.5": "average golfer (14.5)",
    "bogey": "bogey golfer", "15": "15 handicap",
}
DEFAULTS = {"c": S.DEFAULT_CLUB, "cs": 94.0, "bs": 133.0, "g": S.DEFAULT_GROUP, "mon": "radar"}
MONITORS = ("radar", "camera")
WARN_TEXT = "Above every published average. Check the reading."
NO_BENCHMARK_TEXT = "No published amateur benchmark exists for this club."
RATIO_NOTE = ("TrackMan's average golfer swings 94 mph and makes 133 mph of ball speed, a ratio of 1.415, yet "
              "TrackMan lists the group's smash as 1.44. An average of ratios need not equal a ratio of averages.")
MONITOR_NOTE = {
    "radar": ("TrackMan, a radar unit, measures club speed at the head's geometric center. Camera units almost "
              "always measure it at the face center, where their markers sit (S7). So the same strike can show a "
              "different smash on another device: two radar units read one golfer's 7 iron at 1.33 and 1.29 (S8)."),
    "camera": ("Camera units almost always measure club speed at the face center, where their markers sit. "
               "TrackMan's radar measures it at the head's geometric center (S7). So your camera's smash need not "
               "match a TrackMan column: even two radar units read one golfer's 7 iron at 1.33 and 1.29 (S8)."),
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


def signed(x, dp):
    if _units(x, dp) == 0:
        return fmt_abs(0, dp)
    return ("+" if x > 0 else MINUS) + fmt_abs(x, dp)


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


def _inside(x, r):
    return x is not None and r[0] <= x <= r[1]


def _rung_keys(g):
    return [r["key"] for r in S.RUNGS[g]]


def parse_query(q):
    p = {k: v[-1] for k, v in parse_qs(q or "", keep_blank_values=True).items()}
    st = {}
    st["c"] = p["c"] if p.get("c") in S.CLUBS else DEFAULTS["c"]
    cs = _num(p.get("cs"))
    st["cs"] = cs if _inside(cs, S.CLUB_SPEED_MPH) else DEFAULTS["cs"]
    bs, sf = _num(p.get("bs")), _num(p.get("sf"))
    st["sf_mode"] = False
    if bs is not None and bs > 0 and _inside(bs / st["cs"], S.SMASH_INPUT):
        st["bs"] = bs
    elif _inside(sf, S.SMASH_INPUT):
        st["bs"] = st["cs"] * sf
        st["sf_mode"] = True
        st["sf"] = sf
    else:
        s0 = min(max(DEFAULTS["bs"] / st["cs"], S.SMASH_INPUT[0]), S.SMASH_INPUT[1])
        st["bs"] = st["cs"] * s0
    st["g"] = p["g"] if p.get("g") in S.GROUPS else DEFAULTS["g"]
    st["h"] = p["h"] if p.get("h") in _rung_keys(st["g"]) else S.DEFAULT_RUNG_BY_GROUP[st["g"]]
    st["mon"] = p["mon"] if p.get("mon") in MONITORS else DEFAULTS["mon"]
    st["m"] = p.get("m") == "1"
    st["ms"] = p.get("ms") == "1"
    return st


def speed(mph, ms):
    return mph * S.MPH_TO_MS if ms else mph


def dist(yd, m):
    return yd * YD_TO_M if m else yd


def speed_text(mph, ms):
    """Input speeds: m/s to 1 decimal, mph to 1 decimal with a trailing .0 dropped."""
    return fmt(mph * S.MPH_TO_MS, 1) if ms else trim(mph, 1)


def page_view(st):
    """Everything the page prints for a state; mirrors pageView in site/smash-factor/view.js."""
    ms, m = st["ms"], st["m"]
    su = "m/s" if ms else "mph"
    du = "m" if m else "yd"
    club, g, cs, bs = st["c"], st["g"], st["cs"], st["bs"]
    r = S.price(club, cs, bs, g)
    sm = r["smash"]
    driver = club == "driver"
    chosen_key = st["h"] if driver else "tour"
    v = {
        "club": club,
        "club_name": CLUB_NAME[club],
        "group": g,
        "rung": st["h"],
        "mon": st["mon"],
        "speed_unit": su,
        "dist_unit": du,
        "cs_text": speed_text(cs, ms),
        "bs_text": speed_text(bs, ms),
        "smash": sm,
        "smash_text": fmt(sm, 3),
        "amateur_benchmark": r["amateur_benchmark"],
        "above_published": r["above_published"],
        "warn_text": WARN_TEXT if r["above_published"] else "",
        "benchmark_note": "" if driver else NO_BENCHMARK_TEXT,
        "user_ball_text": fmt(speed(bs, ms), 1),
        "user_carry": r["user"]["carry_yd"],
        "user_carry_text": fmt(dist(r["user"]["carry_yd"], m), 0),
        "user_total_text": fmt(dist(r["user"]["total_yd"], m), 0),
        "lab_smash_text": fmt(r["user"]["lab_smash"], 3),
        "monitor_note": MONITOR_NOTE[st["mon"]],
        "ratio_note": RATIO_NOTE,
    }
    rows = []
    for x in r["rungs"]:
        rows.append({
            "key": x["key"],
            "label": x["label"],
            "smash": x["smash"],
            "smash_text": fmt(x["smash"], 2),
            "ball_text": fmt(speed(x["ball_speed_mph"], ms), 1),
            "ball_gain_text": signed(speed(x["ball_gain_mph"], ms), 1),
            "carry_text": fmt(dist(x["carry_yd"], m), 0),
            "carry_gain_text": signed(dist(x["carry_gain_yd"], m), 1),
            "carry_yd": x["carry_yd"],
            "chosen": x["key"] == chosen_key,
        })
    v["rungs"] = rows
    ch = [x for x in rows if x["chosen"]][0]
    v["chosen_smash_text"] = ch["smash_text"]
    v["chosen_label"] = ch["label"]
    head = f"Your smash factor is {v['smash_text']}."
    at = f"At {v['cs_text']} {su}"
    if driver:
        who = "women's " if g == "women" else ""
        name = f"the {who}{COLUMN_NAME[ch['key']]} column"
        sc = rows[0]
        v["scratch_smash_text"] = sc["smash_text"]
        if ch["key"] == "scratch":
            v["headline"] = f"{head} The {who}{COLUMN_NAME['scratch']} column shows {sc['smash_text']}."
        else:
            v["headline"] = f"{head} The {who}{COLUMN_NAME[ch['key']]} column shows {ch['smash_text']}; scratch shows {sc['smash_text']}."
        if ch["ball_gain_text"] == signed(0, 1):
            gap = f"{at}, your {v['smash_text']} matches {name}'s {ch['smash_text']}: {ch['ball_text']} {su} of ball speed."
        else:
            gap = (f"{at}, {name}'s {ch['smash_text']} gives {ch['ball_text']} {su} of ball speed "
                   f"({ch['ball_gain_text']} {su}) and {ch['carry_gain_text']} {du} of modeled carry.")
        if ch["key"] != "scratch":
            gap += f" Scratch's {sc['smash_text']} gives {sc['carry_gain_text']} {du}."
        v["gap_text"] = gap
    else:
        v["scratch_smash_text"] = ""
        v["headline"] = f"{head} The PGA Tour average for the {CLUB_NAME[club]} is {ch['smash_text']}."
        if ch["ball_gain_text"] == signed(0, 1):
            v["gap_text"] = (f"{at}, your {v['smash_text']} matches the Tour {CLUB_NAME[club]}'s {ch['smash_text']}: "
                             f"{ch['ball_text']} {su} of ball speed.")
        else:
            v["gap_text"] = (f"{at}, the Tour {CLUB_NAME[club]}'s {ch['smash_text']} gives {ch['ball_text']} {su} of ball "
                             f"speed ({ch['ball_gain_text']} {su}) and {ch['carry_gain_text']} {du} of modeled carry.")
    v["tour"] = [{"club": c, "club_name": CLUB_NAME[c], "smash_text": fmt(S.TOUR_SMASH[c], 2), "chosen": c == club}
                 for c in S.CLUBS]
    strikes = []
    for x in S.strike_losses():
        strikes.append({
            "position": x["position"],
            "offset_mm": x["offset_mm"],
            "lost_mph": x["lost_mph"],
            "lost_text": fmt(abs(speed(x["lost_mph"], ms)), 2 if ms else 1),
            "gained": x["lost_mph"] < 0,
            "lost_pct_text": fmt(abs(x["lost_pct"]), 1),
            "lab_pct_text": fmt(x["lab_pct"], 1),
        })
    v["strikes"] = strikes
    lab12 = [x for x in strikes if x["offset_mm"] == 12.7][0]["lab_pct_text"]
    lab25 = [x for x in strikes if x["offset_mm"] == 25.4][0]["lab_pct_text"]
    v["lab_line"] = (f"The ball flight lab's off-center rule takes {lab12}% off at 12.7 mm and {lab25}% at 25.4 mm in "
                     "any direction. The robot lost less, and more on the heel than the toe.")
    v["robot_center_text"] = fmt(speed(S.ROBOT_CENTER_MPH, ms), 1)
    v["robot_cs_text"] = fmt(speed(S.ROBOT_CLUB_SPEED_MPH, ms), 0 if not ms else 1)
    return v


# ---------------------------------------------------------------- fixture

def fixture():
    price = []
    speeds = (60, 85, 110, 130)
    smashes = (1.005, 1.25, 1.415, 1.595)
    i = 0
    for club in S.CLUBS:
        for cs in speeds:
            for s in smashes:
                g = S.GROUPS[i % 2]
                i += 1
                a = {"club": club, "club_speed": cs, "ball_speed": cs * s, "group": g}
                price.append({"args": a, "result": S.price(club, cs, cs * s, g)})
    for g in S.GROUPS:
        for r in S.RUNGS[g]:
            for cs in (100, r["club_speed_mph"]):
                a = {"club": "driver", "club_speed": cs, "ball_speed": cs * r["smash"], "group": g}
                price.append({"args": a, "result": S.price("driver", cs, cs * r["smash"], g)})
    for cs, bs in ((94, 133), (110, 155), (100, 153), (100, 151), (100, 150), (79, 111), (80, 104), (72, 86)):
        for g in S.GROUPS:
            for club in ("driver", "7i", "pw"):
                if S.SMASH_INPUT[0] <= bs / cs <= S.SMASH_INPUT[1]:
                    a = {"club": club, "club_speed": cs, "ball_speed": bs, "group": g}
                    price.append({"args": a, "result": S.price(club, cs, bs, g)})
    shot = []
    for club in S.CLUBS:
        for cs in (60, 95, 130):
            for s in (1.0, 1.2, 1.45, 1.6):
                shot.append({"args": {"club": club, "club_speed": cs, "smash": s}, "result": S.shot(club, cs, s)})
    errors = [
        {"fn": "smash_factor", "args": [59.9, 90]}, {"fn": "smash_factor", "args": [130.1, 190]},
        {"fn": "smash_factor", "args": [94, 93]}, {"fn": "smash_factor", "args": [94, 151]},
        {"fn": "smash_factor", "args": [94, 0]}, {"fn": "smash_factor", "args": [94, -133]},
        {"fn": "ball_speed", "args": [94, 0.99]}, {"fn": "ball_speed", "args": [94, 1.61]},
        {"fn": "ladder", "args": ["putter"]}, {"fn": "ladder", "args": ["driver", "seniors"]},
        {"fn": "shot", "args": ["wedge", 94, 1.4]}, {"fn": "shot", "args": ["driver", 140, 1.4]},
        {"fn": "shot", "args": ["driver", 94, 1.7]}, {"fn": "price", "args": ["driver", 94, 133, "juniors"]},
        {"fn": "price", "args": ["7i", 80, 200]}, {"fn": "price", "args": ["driver", 50, 70]},
    ]
    ladders = {f"{c}|{g}": S.ladder(c, g) for c in S.CLUBS for g in S.GROUPS}
    return {"price": price, "shot": shot, "strike_losses": S.strike_losses(), "errors": errors,
            "ladders": ladders, "constants": constants()}


# ---------------------------------------------------------------- results

def constants():
    return {
        "clubs": list(S.CLUBS),
        "groups": list(S.GROUPS),
        "rungs": S.RUNGS,
        "tour_smash": S.TOUR_SMASH,
        "club_speed_mph": list(S.CLUB_SPEED_MPH),
        "smash_input": list(S.SMASH_INPUT),
        "smash_warn_above": S.SMASH_WARN_ABOVE,
        "robot_center_mph": S.ROBOT_CENTER_MPH,
        "robot_club_speed_mph": S.ROBOT_CLUB_SPEED_MPH,
        "robot_center_smash": S.ROBOT_CENTER_MPH / S.ROBOT_CLUB_SPEED_MPH,
        "ct_limit_us": S.CT_LIMIT_US,
        "ct_tolerance_us": S.CT_TOLERANCE_US,
        "cor_limit": S.COR_LIMIT,
        "cor_tolerance": S.COR_TOLERANCE,
        "mph_to_ms": S.MPH_TO_MS,
        "yd_to_m": YD_TO_M,
        "ratio_of_averages_14_5": 133 / 94,
    }


def published():
    with open(CASES) as fh:
        cases = json.load(fh)
    return {
        "about": ("Generated by analysis/011-smash-factor/export.py: every number the smash factor page prints, for "
                  "its default screen and each browser scenario (keyed by case id), worked through smash.py. Text "
                  "fields are the exact strings the page prints. Fixed panel numbers (Tour values, robot losses, "
                  "rules limits) sit in constants and trace to SOURCES.md."),
        "constants": constants(),
        "default": {"url": "", "view": page_view(parse_query(""))},
        "scenarios": {c["id"]: {"url": c.get("url", ""), "view": page_view(parse_query(c.get("url", "")))} for c in cases},
    }


def rung_rows():
    rows = []
    for cs in range(60, 131, 5):
        for g in S.GROUPS:
            for r in S.RUNGS[g]:
                sh = S.shot("driver", cs, r["smash"])
                rows.append({"club_speed_mph": cs, "group": g, "club": "driver", "key": r["key"], "smash": r["smash"],
                             "ball_speed_mph": repr(cs * r["smash"]), "carry_yd": repr(sh["carry_yd"]),
                             "total_yd": repr(sh["total_yd"]), "source": "S1"})
        for c in S.CLUBS:
            sh = S.shot(c, cs, S.TOUR_SMASH[c])
            rows.append({"club_speed_mph": cs, "group": "all", "club": c, "key": "tour", "smash": S.TOUR_SMASH[c],
                         "ball_speed_mph": repr(cs * S.TOUR_SMASH[c]), "carry_yd": repr(sh["carry_yd"]),
                         "total_yd": repr(sh["total_yd"]), "source": "S5"})
    return rows


def _write_json(path, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w") as fh:
        json.dump(obj, fh, indent=1, sort_keys=True, ensure_ascii=False)
        fh.write("\n")


def main():
    pre = {}
    for c in S.CLUBS:
        p = presets.preset(c, "amateur")
        pre[c] = {"club": p["club"], "attack": p["attack"], "dyn_loft": p["dyn_loft"], "spin_trim": p["spin_trim"]}
    _write_json(DATA_OUT, {
        "about": ("Generated by analysis/011-smash-factor/export.py. The 004 lab's amateur presets at full precision "
                  "(presets.json rounds them)."),
        "amateur_presets": pre,
    })
    _write_json(FIXTURE_OUT, fixture())
    _write_json(PUBLISHED_OUT, published())
    rows = rung_rows()
    os.makedirs(RESULTS, exist_ok=True)
    with open(RUNGS_OUT, "w", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)
    print(f"wrote {DATA_OUT}\nwrote {FIXTURE_OUT}\nwrote {PUBLISHED_OUT}\nwrote {RUNGS_OUT} ({len(rows)} rows)")


if __name__ == "__main__":
    main()
