"""Site export for tool 010, the tee height lab.

    python export.py

Writes:
  site/tee-height/data/tee.json
      The 004 lab's amateur driver preset at full precision (the lab's presets.json rounds
      spin_trim to 6 digits) and the sensitivity sets. site/tee-height/tee.js reads it.
  site/tee-height/tests/parity_fixture.json
      shift, tee_shot, compare, per_inch, rule_of_thumb and errors rows, shaped per CONTRACT.md
      "JS port and parity". tests/parity.mjs replays them against tee.js.
  analysis/010-tee-height/results/published.json
      Every number the page prints, for its default screen ("default") and for each browser
      scenario in eval/tee-height/cases.json ("scenarios", keyed by case id), worked through
      tee.py with page_view() below, which mirrors site/tee-height/view.js. Text fields are the
      exact strings the page prints. parity.mjs checks view.js against them.
  analysis/010-tee-height/results/per_inch.csv
      Modeled carry per inch at 1.3 in for club speeds 60 to 130 by 5, every set, beside the
      measured S6 slope.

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

import tee as T  # noqa: E402

REPO = os.path.normpath(os.path.join(HERE, "..", ".."))
SITE = os.path.join(REPO, "site", "tee-height")
DATA_OUT = os.path.join(SITE, "data", "tee.json")
FIXTURE_OUT = os.path.join(SITE, "tests", "parity_fixture.json")
RESULTS = os.path.join(HERE, "results")
PUBLISHED_OUT = os.path.join(RESULTS, "published.json")
PER_INCH_OUT = os.path.join(RESULTS, "per_inch.csv")
CASES = os.path.join(REPO, "eval", "tee-height", "cases.json")

MINUS = "\u2212"
YD_TO_M = 0.9144
SET_KEYS = tuple(T.SETS)

# ---------------------------------------------------------------- page text, mirrored in view.js

MEASURED_TEXT = {"men_p1_all": "12.2", "men_p1_driver": "5.94", "men_p2": "12.8", "women_p2": "27.2"}
CLUB_NOTE = {
    "men_p1_all": "The test saw club speed change by 0.4 mph per inch (sd larger than the mean). The model holds your club speed.",
    "men_p1_driver": "The test saw club speed change by 0.021 mph per inch (sd 0.339, larger than the mean). The model holds your club speed.",
    "men_p2": "The test saw club speed change by 0.58 mph per inch (sd 0.73, larger than the mean). The model holds your club speed.",
    "women_p2": "The test saw club speed change by 1.3 mph per inch (sd 0.8). The model holds your club speed.",
}
SET_NAME = {
    "men_p1_all": "Men Phase I, all 9",
    "men_p1_driver": "Men Phase I, driver only",
    "men_p2": "Men Phase II",
    "women_p2": "Women Phase II",
}
SET_SAMPLE = {
    "men_p1_all": "9 men, driver; 6 of the 9 slopes include shots off turf",
    "men_p1_driver": "n = 3 men, driver only, no turf shots",
    "men_p2": "7 men, driver and 3-wood mixed",
    "women_p2": "7 players, driver and 3-wood mixed",
}
DEFAULTS = {"cs": 95.0, "u": 1.3, "fh": T.DEFAULT_FACE_HEIGHT_MM, "set": T.DEFAULT_SET}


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


def parse_query(q):
    p = {k: v[-1] for k, v in parse_qs(q or "", keep_blank_values=True).items()}
    cs, u, t = _num(p.get("cs")), _num(p.get("u")), _num(p.get("t"))
    a, sh, fh = _num(p.get("a")), _num(p.get("sh")), _num(p.get("fh"))
    st = {}
    st["cs"] = cs if _inside(cs, T.CLUB_SPEED_MPH) else DEFAULTS["cs"]
    st["u"] = u if _inside(u, T.TEE_INPUT_IN) else DEFAULTS["u"]
    st["t"] = t if _inside(t, T.TEE_INPUT_IN) else st["u"]
    st["a"] = a if _inside(a, T.ATTACK_DEG) else None
    st["sh"] = sh if _inside(sh, T.STRIKE_UP_MM) else None
    st["set"] = p["set"] if p.get("set") in T.SETS else DEFAULTS["set"]
    st["fh"] = fh if _inside(fh, T.FACE_HEIGHT_MM) else DEFAULTS["fh"]
    st["mm"] = p.get("mm") == "1"
    st["m"] = p.get("m") == "1"
    return st


def tee_text(inches, mm):
    """Whole mm, or inches to 2 decimals with one trailing zero dropped (1.3, 1.0, 0.85)."""
    if mm:
        return fmt(inches * T.MM_PER_IN, 0)
    s = fmt(inches, 2)
    return s[:-1] if s.endswith("0") else s


def dist(yd, m):
    return yd * YD_TO_M if m else yd


def strike_pos_text(mm_up):
    if _units(mm_up, 1) == 0:
        return "at center"
    return f"{fmt_abs(mm_up, 1)} mm {'above' if mm_up > 0 else 'below'} center"


def page_view(st):
    """Everything the page prints for a state; mirrors pageView in site/tee-height/view.js."""
    tu = "mm" if st["mm"] else "in"
    du = "m" if st["m"] else "yd"
    S = T.SETS[st["set"]]
    up0 = 0.0 if st["sh"] is None else st["sh"]
    kw = {"attack": st["a"], "strike_up": up0, "set": st["set"]}
    b = T.base_delivery(st["cs"], st["a"])
    s = T.shift(st["u"], st["t"], st["set"])
    v = {
        "tee_unit": tu,
        "dist_unit": du,
        "cs_text": trim(st["cs"], 1),
        "u_text": tee_text(st["u"], st["mm"]),
        "t_text": tee_text(st["t"], st["mm"]),
        "a_text": "" if st["a"] is None else ("+" if st["a"] > 0 else "") + trim(st["a"], 1),
        "a_default_text": fmt(b["attack"], 1),
        "sh_text": "" if st["sh"] is None else ("+" if st["sh"] > 0 else "") + trim(st["sh"], 1),
        "fh_text": trim(st["fh"], 2),
        "set": st["set"],
        "set_name": SET_NAME[st["set"]],
        "set_sample": SET_SAMPLE[st["set"]],
        "set_n": S["n"],
        "set_mixed": st["set"] in ("men_p2", "women_p2"),
        "set_turf": st["set"] == "men_p1_all",
        "equal": _units(st["t"] - st["u"], 6) == 0,
        "lower": st["t"] < st["u"],
        "strike_change_text": fmt_abs(s["strike_mm"], 1),
        "attack_change_text": fmt_abs(s["attack_deg"], 1),
        "strike_usual_mm": up0,
        "strike_new_mm": up0 + s["strike_mm"],
        "strike_usual_text": strike_pos_text(up0),
        "strike_new_text": strike_pos_text(up0 + s["strike_mm"]),
        "attack_usual_text": fmt(b["attack"], 1),
        "attack_new_text": fmt(b["attack"] + s["attack_deg"], 1),
        "u_tested": T.in_tested_range(st["u"]),
        "t_tested": T.in_tested_range(st["t"]),
        "thumb_in": T.rule_of_thumb_in(st["fh"]),
    }
    v["thumb_text"] = tee_text(v["thumb_in"], st["mm"])
    usual = T.tee_shot(st["cs"], st["u"], st["u"], **kw)
    v["carry_usual"] = usual["carry_yd"]
    v["carry_usual_text"] = fmt(dist(usual["carry_yd"], st["m"]), 0)
    v["total_usual_text"] = fmt(dist(usual["total_yd"], st["m"]), 0)
    try:
        c = T.compare(st["cs"], st["u"], st["t"], **kw)
    except ValueError:
        c = None
    v["model_ok"] = c is not None
    if c is not None:
        m = st["m"]
        v.update({
            "carry_new_text": fmt(dist(c["new"]["carry_yd"], m), 0),
            "total_new_text": fmt(dist(c["new"]["total_yd"], m), 0),
            "change_text": signed(dist(c["carry_change_yd"], m), 1),
            "total_change_text": signed(dist(c["total_change_yd"], m), 1),
            "strike_part_text": signed(dist(c["strike_part_yd"], m), 1),
            "attack_part_text": signed(dist(c["attack_part_yd"], m), 1),
            "overlap_text": signed(dist(c["interaction_yd"], m), 1),
            "strike_part": c["strike_part_yd"],
            "attack_part": c["attack_part_yd"],
            "carry_change": c["carry_change_yd"],
        })
    frm = f"{v['u_text']} {tu}"
    to = f"{v['t_text']} {tu}"
    if v["equal"]:
        v["headline"] = (f"At {frm}, the model carries a {v['cs_text']} mph drive {v['carry_usual_text']} {du}. "
                         "Drag the new tee height to see what a change does.")
    else:
        d = "down" if v["lower"] else "up"
        lead = (f"{'Lowering' if v['lower'] else 'Raising'} your tee from {frm} to {to} moves your strike about "
                f"{v['strike_change_text']} mm {d} the face and your attack angle about {v['attack_change_text']} deg {d}.")
        v["headline"] = (f"{lead} Modeled carry: {v['carry_usual_text']} to {v['carry_new_text']} {du}." if v["model_ok"]
                         else f"{lead} The ball flight model has no result for this change.")
    try:
        per = T.modeled_carry_per_inch(st["cs"], st["u"], **kw)
    except ValueError:
        per = None
    v["per_inch_ok"] = per is not None
    v["per_inch_modeled"] = per
    v["per_inch_modeled_text"] = "" if per is None else fmt(dist(per, st["m"]), 1)
    v["per_inch_measured_text"] = fmt(S["carry_yd_per_in"] * YD_TO_M, 1) if st["m"] else MEASURED_TEXT[st["set"]]
    v["per_inch_larger"] = "" if per is None else ("measured" if S["carry_yd_per_in"] > per else "modeled")
    v["club_note"] = CLUB_NOTE[st["set"]]
    return v


# ---------------------------------------------------------------- fixture

def _shot_args(cs, u, n, attack, up, s, lev):
    a = {"club_speed": cs, "usual_in": u, "new_in": n}
    if attack is not None:
        a["attack"] = attack
    if up:
        a["strike_up"] = up
    if s != T.DEFAULT_SET:
        a["set"] = s
    if lev != "both":
        a["levers"] = lev
    return a


def _call_shot(a):
    return T.tee_shot(a["club_speed"], a["usual_in"], a["new_in"], attack=a.get("attack"),
                      strike_up=a.get("strike_up", 0.0), set=a.get("set", T.DEFAULT_SET), levers=a.get("levers", "both"))


def fixture():
    heights = [0.25 + 0.125 * i for i in range(19)]  # 0.25 to 2.5
    sh = [{"usual_in": u, "new_in": n, "set": s, "result": T.shift(u, n, s)}
          for s in SET_KEYS for u in heights for n in heights]
    deliveries = [
        (95, 1.3, 0.8, None, 0.0), (95, 1.3, 1.8, None, 0.0), (60, 1.0, 0.5, None, 0.0), (130, 1.5, 2.0, None, 0.0),
        (110, 1.5, 1.0, 3.0, -3.0), (80, 0.25, 2.5, -5.0, 0.0), (72, 2.2, 0.4, 6.0, 2.5), (100, 1.2, 0.9, None, 4.0),
        (85, 1.2, 0.7, -2.0, -6.0), (118, 0.6, 1.669, 1.0, 0.0),
    ]
    ts = []
    for s in SET_KEYS:
        for lev in T.LEVERS:
            for cs, u, n, attack, up in deliveries:
                a = _shot_args(cs, u, n, attack, up, s, lev)
                ts.append({"args": a, "result": _call_shot(a)})
    comp = []
    for s in SET_KEYS:
        for cs, u, n, attack, up in deliveries:
            comp.append({"args": {"club_speed": cs, "usual_in": u, "new_in": n, "attack": attack, "strike_up": up, "set": s},
                         "result": T.compare(cs, u, n, attack=attack, strike_up=up, set=s)})
    per = [{"club_speed": cs, "usual_in": 1.3, "set": s, "result": T.modeled_carry_per_inch(cs, 1.3, set=s)}
           for s in SET_KEYS for cs in range(60, 131, 10)]
    fhs = [40.0 + (71.12 - 40.0) * i / 11 for i in range(12)] + [50.8, 53.0, 71.12]
    rt = [{"face_height_mm": f, "result": T.rule_of_thumb_in(f)} for f in fhs]
    errors = [
        {"fn": "tee_shot", "args": {"club_speed": 59.9, "usual_in": 1.3, "new_in": 1.3}},
        {"fn": "tee_shot", "args": {"club_speed": 130.1, "usual_in": 1.3, "new_in": 1.3}},
        {"fn": "tee_shot", "args": {"club_speed": 95, "usual_in": 0.2, "new_in": 1.3}},
        {"fn": "tee_shot", "args": {"club_speed": 95, "usual_in": 1.3, "new_in": 2.6}},
        {"fn": "tee_shot", "args": {"club_speed": 95, "usual_in": 1.3, "new_in": 1.3, "attack": -5.1}},
        {"fn": "tee_shot", "args": {"club_speed": 95, "usual_in": 1.3, "new_in": 1.3, "attack": 6.1}},
        {"fn": "tee_shot", "args": {"club_speed": 95, "usual_in": 1.3, "new_in": 1.3, "strike_up": 10.1}},
        {"fn": "tee_shot", "args": {"club_speed": 95, "usual_in": 1.3, "new_in": 1.3, "set": "men"}},
        {"fn": "tee_shot", "args": {"club_speed": 95, "usual_in": 1.3, "new_in": 1.3, "levers": "spin"}},
        {"fn": "tee_shot", "args": {"club_speed": 95, "usual_in": 0.25, "new_in": 2.5, "strike_up": 10.0}},
        {"fn": "tee_shot", "args": {"club_speed": 95, "usual_in": 0.25, "new_in": 2.5, "attack": 6.0}},
        {"fn": "rule_of_thumb", "args": {"face_height_mm": 39.9}},
        {"fn": "rule_of_thumb", "args": {"face_height_mm": 71.2}},
        {"fn": "shift", "args": {"usual_in": 1.3, "new_in": 2.51}},
    ]
    for e in errors:  # every row must raise in Python too
        a = e["args"]
        try:
            if e["fn"] == "tee_shot":
                _call_shot(a)
            elif e["fn"] == "rule_of_thumb":
                T.rule_of_thumb_in(a["face_height_mm"])
            else:
                T.shift(a["usual_in"], a["new_in"])
        except ValueError:
            continue
        raise AssertionError(f"expected ValueError for {e}")
    return {"about": "Generated by analysis/010-tee-height/export.py; replayed by site/tee-height/tests/parity.mjs.",
            "sets": T.SETS, "shift": sh, "tee_shot": ts, "compare": comp, "per_inch": per, "rule_of_thumb": rt,
            "errors": errors}


# ---------------------------------------------------------------- results

def constants():
    p = T._PRESET
    return {
        "ball_radius_in": T.BALL_RADIUS_IN,
        "tee_input_in": list(T.TEE_INPUT_IN),
        "tested_range_in": list(T.TESTED_RANGE_IN),
        "tee_length_max_in": T.TEE_LENGTH_MAX_IN,
        "face_height_mm": list(T.FACE_HEIGHT_MM),
        "default_face_height_mm": T.DEFAULT_FACE_HEIGHT_MM,
        "club_speed_mph": list(T.CLUB_SPEED_MPH),
        "attack_deg": list(T.ATTACK_DEG),
        "strike_up_mm": list(T.STRIKE_UP_MM),
        "preset_attack_deg": p["attack"],
        "preset_attack_text": fmt(p["attack"], 1),
        "yd_to_m": YD_TO_M,
        "sets": T.SETS,
        "measured_text": MEASURED_TEXT,
        "club_note": CLUB_NOTE,
    }


def published():
    with open(CASES) as fh:
        cases = json.load(fh)
    return {
        "about": ("Generated by analysis/010-tee-height/export.py: every number the tee height page prints, for its "
                  "default screen and each browser scenario (keyed by case id), worked through tee.py. Text fields "
                  "are the exact strings the page prints."),
        "constants": constants(),
        "default": {"url": "", "view": page_view(parse_query(""))},
        "scenarios": {c["id"]: {"url": c.get("url", ""), "view": page_view(parse_query(c.get("url", "")))} for c in cases},
    }


def per_inch_rows():
    rows = []
    for s in SET_KEYS:
        for cs in range(60, 131, 5):
            mod = T.modeled_carry_per_inch(cs, 1.3, set=s)
            rows.append({"club_speed_mph": cs, "set": s, "usual_in": 1.3, "modeled_carry_yd_per_in": repr(mod),
                         "measured_carry_yd_per_in": repr(T.SETS[s]["carry_yd_per_in"]), "n": T.SETS[s]["n"],
                         "driver_only": T.SETS[s]["driver_only"]})
    return rows


def _write_json(path, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w") as fh:
        json.dump(obj, fh, indent=1, sort_keys=True, ensure_ascii=False)
        fh.write("\n")


def main():
    p = T._PRESET
    _write_json(DATA_OUT, {
        "about": "Generated by analysis/010-tee-height/export.py. The 004 lab's amateur driver preset at full precision.",
        "driver_preset": {"club": p["club"], "club_speed": p["club_speed"], "attack": p["attack"],
                          "dyn_loft": p["dyn_loft"], "spin_trim": p["spin_trim"]},
    })
    _write_json(FIXTURE_OUT, fixture())
    _write_json(PUBLISHED_OUT, published())
    rows = per_inch_rows()
    os.makedirs(RESULTS, exist_ok=True)
    with open(PER_INCH_OUT, "w", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)
    print(f"wrote {DATA_OUT}\nwrote {FIXTURE_OUT}\nwrote {PUBLISHED_OUT}\nwrote {PER_INCH_OUT} ({len(rows)} rows)")


if __name__ == "__main__":
    main()
