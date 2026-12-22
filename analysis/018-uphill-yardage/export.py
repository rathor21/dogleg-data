"""Site export for tool 018, uphill and downhill yardage.

    python export.py

Writes:
  site/uphill-yardage/data/launch.json
      Each club's preset launch for each player (004 presets.preset through launch.deliver, as 005's
      carry.preset_launch builds it), at full precision. elevation.js flies these: flight.js's presets.json rounds the
      preset deliveries to six figures.
  site/uphill-yardage/tests/parity_fixture.json
      carry, shot and text rows per CONTRACT.md "JS port and parity", plus peak rows, bad inputs and extra page
      states. tests/parity.mjs replays them against elevation.js and view.js.
  analysis/018-uphill-yardage/results/published.json
      Every number the page prints, for its default screen ("default") and for each browser scenario in
      eval/uphill-yardage/cases.json ("scenarios", keyed by case id), worked through elevation.py with page_view()
      below, which mirrors site/uphill-yardage/view.js. Text fields are the exact strings the page prints.
      "headline" holds the figures the meta description and the prerendered answer print.
  analysis/018-uphill-yardage/results/table.csv
      One row per player and club: flat carry, peak, and the carry change at TABLE_H_YD (blank where it does not reach).
  analysis/018-uphill-yardage/results/table_m.csv
      The same in metres at TABLE_H_M, for the page's metric table.
  analysis/018-uphill-yardage/results/thumbs.csv
      The rules of thumb, yd of plays-like per yd of rise.

Deterministic: sorted keys, floats as Python repr (full precision).
"""

import csv
import json
import math
import os
import sys
from urllib.parse import parse_qs

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import elevation as E  # noqa: E402

REPO = os.path.normpath(os.path.join(HERE, "..", ".."))
SITE = os.path.join(REPO, "site", "uphill-yardage")
LAUNCH_OUT = os.path.join(SITE, "data", "launch.json")
FIXTURE_OUT = os.path.join(SITE, "tests", "parity_fixture.json")
RESULTS = os.path.join(HERE, "results")
PUBLISHED_OUT = os.path.join(RESULTS, "published.json")
TABLE_OUT = os.path.join(RESULTS, "table.csv")
TABLE_M_OUT = os.path.join(RESULTS, "table_m.csv")
THUMBS_OUT = os.path.join(RESULTS, "thumbs.csv")
CASES = os.path.join(REPO, "eval", "uphill-yardage", "cases.json")

MINUS = E.MINUS
YD = E.YD
STRETCH = 2

PLAYER_INFO = {
    "pga": {"name": "Tour men", "src": "TrackMan 2023", "ref": "S1"},
    "lpga": {"name": "Tour women", "src": "TrackMan 2023", "ref": "S2"},
    "amateur": {"name": "Average amateur", "src": "004 preset, no handicap source", "ref": ""},
}

# S7 and S9 derived from the makers' worked examples (SOURCES.md); S8 adds the height; S15 forum rules, unverified.
THUMBS = [
    {"kind": "source", "source": "S7", "label": "Bushnell manual example", "per_yd": 8 / (160 * math.sin(math.atan(0.06)))},
    {"kind": "source", "source": "S9", "label": "Leupold manual example", "per_yd": 14 / (150 * math.sin(math.radians(6)))},
    {"kind": "source", "source": "S8", "label": "Nikon: horizontal plus height", "per_yd": 1.0},
    {"kind": "forum", "source": "S15", "label": "Forum: 1 yd per yd of rise, or 1 yd per 3 ft", "per_yd": 1.0},
    {"kind": "forum", "source": "S15", "label": "Forum: one club per 10 to 30 ft", "per_yd": None},
]


# ---------------------------------------------------------------- number formats, mirrored in view.js

def whole(x):
    return int(math.floor(abs(x) + 0.5))


def fmt(x, dp):
    p = 10 ** dp
    k = int(math.floor(abs(x) * p + 0.5))
    sign = MINUS if x < 0 and k != 0 else ""
    if dp == 0:
        return f"{sign}{k}"
    return f"{sign}{k // p}.{str(k % p).rjust(dp, '0')}"


def signed(x):
    k = whole(x)
    if k == 0:
        return "0"
    return f"{'+' if x > 0 else MINUS}{k}"


def lower(club):
    return "PW" if club == "pw" else E.club_name(club).lower()


# ---------------------------------------------------------------- URL state, mirrors view.js

def _num(v):
    import re
    if v is None:
        return None
    s = v.strip()
    if not re.fullmatch(r"[+-]?(\d+(\.\d*)?|\.\d+)", s, re.ASCII):
        return None
    x = float(s)
    return x if math.isfinite(x) else None


def _step_in(x, box, fallback):
    if x is None or not box[0] <= x <= box[1]:
        return fallback
    return int(E.round_half_up(x, 0))


def parse_query(q):
    p = {k: v[-1] for k, v in parse_qs(q or "", keep_blank_values=True).items()}
    m = p.get("m") == "1"
    d = _step_in(_num(p.get("d")), E.D_M if m else E.D_YD, E.DEFAULT_D_M if m else E.DEFAULT_D_YD)
    h = _step_in(_num(p.get("h")), E.H_M if m else E.H_FT, E.DEFAULT_H_M if m else E.DEFAULT_H_FT)
    pl = p.get("p")
    return {"d": d, "h": h, "p": pl if pl in E.PLAYERS else E.DEFAULT_PLAYER, "m": m}


def to_yd(st):
    return (st["d"] / YD if st["m"] else st["d"]), (st["h"] / YD if st["m"] else st["h"] / E.FT_PER_YD)


# ---------------------------------------------------------------- the page, mirrors pageView in view.js

def page_view(st):
    unit = "m" if st["m"] else "yd"
    hunit = "m" if st["m"] else "ft"
    d_yd, h_yd = to_yd(st)
    p = st["p"]
    s = E.shot(d_yd, h_yd, p)
    info = PLAYER_INFO[p]

    def D(yd):
        return E.dist_text(yd, unit)

    def Hh(yd):
        return E.height_text(yd, unit)

    def n(yd):
        return str(whole(yd if unit == "yd" else yd * YD))

    d_text, h_text = D(d_yd), Hh(h_yd)
    level = h_text == "level"
    kind = "plays" if s["club"] is not None else "beyond" if s["beyond"] else "none"
    cs = E.clubs(p)
    peak_club = None
    for c in cs:
        if peak_club is None or E.peak_yd(c, p) > E.peak_yd(peak_club, p):
            peak_club = c
    pic = s["ref_club"] if s["ref_club"] is not None else peak_club
    flat = E.carry_to(pic, p, 0)
    v = {
        "unit": unit, "hunit": hunit, "metric": st["m"], "d": st["d"], "h": st["h"], "player": p, "kind": kind,
        "d_field": str(st["d"]), "h_field": str(abs(st["h"])),
        "h_dir": "up" if st["h"] > 0 else "down" if st["h"] < 0 else "level",
        "d_text": d_text, "h_text": h_text,
        "player_name": info["name"], "player_src": f"{info['src']} ({info['ref']})" if info["ref"] else info["src"],
        "ans_label": f"{info['name']}, {d_text}, {h_text}",
        "club": s["club"], "ref_club": s["ref_club"], "pic_club": pic,
    }

    if kind == "none":
        v["big"] = "No preset club reaches"
        v["change_line"] = f"Highest peak {D(s['max_peak_yd'])}"
        v["club_line"] = f"A target {h_text} sits above every {info['name'].lower()} flight."
        v["ans_sub"] = ("Each club's flight peaks below the green, so it never comes down onto it. "
                        "The table gives each club's peak.")
    else:
        ch = E.change_text(s["change_yd"], unit)
        v["big"] = f"Plays like {D(s['plays_like_yd'])}"
        v["change_line"] = f"{ch} on level ground" if level else f"{ch} for {h_text}"
        if kind == "plays":
            margin = whole(s["margin_yd"] if unit == "yd" else s["margin_yd"] * YD)
            v["club_line"] = f"{E.club_name(s['club'])}, {f'under 1 {unit}' if margin == 0 else f'{margin} {unit}'} to spare"
        else:
            v["club_line"] = (f"Past the longest club: the {lower(s['ref_club'])} carries "
                              f"{D(E.carry_to(s['ref_club'], p, h_yd))} to that height")
        if level:
            v["ans_sub"] = f"On level ground the {lower(s['ref_club'])} carries {D(flat)}."
        elif kind == "beyond":
            v["ans_sub"] = f"The change is the {lower(s['ref_club'])}'s, against {D(flat)} on level ground."
        else:
            v["ans_sub"] = (f"The change is the {lower(s['ref_club'])}'s: it carries "
                            f"{D(E.carry_to(s['ref_club'], p, h_yd))} to that height and {D(flat)} on level ground.")
    v["los_line"] = f"Line of sight: {D(s['los_yd'])}. A rangefinder shows that; type the horizontal distance (S8)."
    c7 = [-E.change_yd("7i", q, 10) for q in E.PLAYERS]
    v["lead"] = (f"A green {Hh(10)} plays {n(min(c7))} to {D(max(c7))} longer with a 7 iron. "
                 f"A lower, flatter flight loses more.")

    pic_h = E.carry_to(pic, p, h_yd) if s["reach"] else None
    v["picture_readout"] = f"{d_text}, {h_text}, {info['name']}, {E.club_name(pic)}."
    v["legend_flat"] = f"{E.club_name(pic)} on level ground: carries {D(flat)}"
    if kind == "none":
        v["legend_h"] = f"{E.club_name(pic)}: peaks at {D(E.peak_yd(pic, p))}, under the green"
    else:
        v["legend_h"] = "" if level else f"{E.club_name(pic)} to the green {h_text}: carries {D(pic_h)}"
    gap = 0 if kind == "none" or level else whole(pic_h - flat if unit == "yd" else (pic_h - flat) * YD)
    v["gap_text"] = "" if gap == 0 else f"{gap} {unit} {'shorter' if pic_h < flat else 'longer'}"
    v["stretch_note"] = f"Heights drawn at {STRETCH} times the distance scale."

    rise = whole(abs(h_yd) if unit == "yd" else abs(h_yd) * YD)
    v["thumbs_ctx"] = (f"For {d_text} on level ground, {info['name']}: every rule gives {d_text}." if level else
                       f"For {d_text} and {h_text} ({rise} {unit} of {'rise' if h_yd > 0 else 'drop'}), {info['name']}.")
    v["thumbs_head"] = [f"{unit} per {unit} of height", "Plays like"]
    rows = []
    if kind == "none":
        rows.append({"who": "This model", "src": "MODELED", "per": "no club reaches", "plays": ""})
    else:
        rows.append({"who": f"This model, {lower(s['ref_club'])}", "src": "MODELED",
                     "per": "level" if s["per_yd"] is None else fmt(s["per_yd"], 2), "plays": D(s["plays_like_yd"])})
    for t in THUMBS:
        if t["per_yd"] is not None:
            rows.append({"who": t["label"], "src": f"{t['source']}, unverified" if t["kind"] == "forum" else t["source"],
                         "per": fmt(t["per_yd"], 2), "plays": D(d_yd + t["per_yd"] * h_yd)})
        else:
            ft = abs(h_yd) * E.FT_PER_YD
            a, b = whole(ft / 30), whole(ft / 10)

            def cl(k):
                return "1 club" if k == 1 else f"{k} clubs"
            word = "more" if h_yd > 0 else "less"
            plays = "no change" if b == 0 else f"{cl(b)} {word}" if a == b else f"{a} to {cl(b)} {word}"
            rows.append({"who": t["label"], "src": f"{t['source']}, unverified", "per": "", "plays": plays})
    v["thumbs"] = rows

    hs = E.TABLE_H_M if st["m"] else E.TABLE_H_YD
    v["table_title"] = f"Carry change by club, {info['name']}"
    v["table_heads"] = [{"top": f"{abs(h)} {unit} {'up' if h > 0 else 'down'}",
                         "sub": "" if st["m"] else f"{abs(h) * E.FT_PER_YD} ft"} for h in hs]
    trows = []
    for c in cs:
        cells = []
        for h in hs:
            x = E.change_yd(c, p, h / YD if st["m"] else h)
            cells.append("does not reach" if x is None else signed(x if unit == "yd" else x * YD))
        trows.append({"club": c, "name": E.club_name(c), "flat": n(E.carry_to(c, p, 0)), "peak": n(E.peak_yd(c, p)),
                      "mine": c == s["ref_club"], "cells": cells})
    v["table"] = trows
    v["table_note"] = (f"No club reaches {h_text}. A club reaches a green only below its peak."
                       if s["ref_club"] is None else
                       f"Marked: the {lower(s['ref_club'])}, your club for this shot. A club reaches a green only below its peak.")

    def pk(q):
        return D(E.peak_yd("7i", q))

    def chg(q, h):
        return E.change_yd("7i", q, h)
    v["coach"] = [
        ["Higher flights lose less",
         f"At {Hh(10)}, the Tour men's 7 iron loses {D(-chg('pga', 10))} and the average amateur's 7 iron "
         f"{D(-chg('amateur', 10))}. The Tour 7 iron peaks at {pk('pga')} against {pk('amateur')}, so it comes down steeper."],
        ["Ask for peak height",
         f"Read the student's peak height on the launch monitor. A green above the peak cannot be reached on the way "
         f"down: the {info['name'].lower()} {lower(pic)} peaks at {D(E.peak_yd(pic, p))}."],
        ["Downhill gains less",
         f"The {info['name'].lower()} 7 iron loses {D(-chg(p, 10))} to a green {Hh(10)} and gains {D(chg(p, -10))} "
         f"to one {Hh(-10)}."],
        ["Try", "Switch the player between Tour men and Average amateur and see how the flight's height changes "
                "the yardage."],
    ]
    return v


# ---------------------------------------------------------------- launch data and fixture

def launch_data():
    out = {}
    for p in E.PLAYERS:
        out[p] = {}
        for c in E.clubs(p):
            ln = E._launch(c, p)
            out[p][c] = {"ball_speed_mph": ln.ball_speed_mph, "launch_deg": ln.launch_deg,
                         "launch_dir_deg": ln.launch_dir_deg, "spin_rpm": ln.spin_rpm, "spin_axis_deg": ln.spin_axis_deg}
    return {"about": "Generated by analysis/018-uphill-yardage/export.py: each club's preset launch (004 presets.preset "
                     "through launch.deliver, 005's carry.preset_launch), full precision. MODELED.",
            "launch": out}


CARRY_H = [-100 / 3, -30, -20, -10, -5, 0, 5, 10, 20, 30, 100 / 3]
SHOT_D = [45 / YD, 50, 100, 150, 200, 250, 300, 275 / YD]
SHOT_H_FT = [-100, -60, -30, -1, 0, 15, 30, 45, 75, 100]
SHOT_H_M = [-30, -10, -3, 9, 20, 30]
EXTRA_VIEWS = ["", "m=1", "d=abc&h=x&p=senior&m=2", "d=50&h=-100&p=lpga", "d=300&h=100&p=pga", "m=1&d=45&h=-30",
               "m=1&d=275&h=30&p=pga", "d=150.5&h=-0.5", "d=49.6&h=100.4", "h=0", "m=1&h=0&p=lpga", "d=200&h=60&p=lpga",
               "d=120&h=-45&p=pga", "d=50&h=1", "m=1&d=100&h=-9", "d=180&h=-60&p=amateur", "d=301&h=-101"]


def fixture():
    carry = []
    for p in E.PLAYERS:
        for c in E.clubs(p):
            pk = E.peak_yd(c, p)
            hs = list(CARRY_H) + [h for h in (pk - 1, pk + 1) if E.H_BOX_YD[0] <= h <= E.H_BOX_YD[1]]
            for h in hs:
                carry.append({"args": {"club": c, "player": p, "h_yd": h}, "result": E.carry_to(c, p, h)})
    peaks = [{"args": {"club": c, "player": p}, "result": E.peak_yd(c, p)} for p in E.PLAYERS for c in E.clubs(p)]
    shots = []
    hs = [h / 3 for h in SHOT_H_FT] + [h / YD for h in SHOT_H_M]
    for p in E.PLAYERS:
        for d in SHOT_D:
            for h in hs:
                shots.append({"args": {"d_yd": d, "h_yd": h, "player": p}, "result": E.shot(d, h, p)})
    tables = [{"args": {"player": p}, "result": E.table(p)} for p in E.PLAYERS]
    text = []
    yds = [0, 0.4, 0.5, 1.5, 2.5, 49.5, 150.5, 164.9619, 163.2170, 300.4]
    ms = [0.5 / YD, 1.5 / YD, 2.5 / YD, 9.5 / YD, 137 / YD, 149.5 / YD, 0.4 / YD]
    for x in yds + ms:
        for u in ("yd", "m"):
            text.append({"fn": "dist_text", "args": [x, u], "result": E.dist_text(x, u)})
    for x in [0, 0.4, -0.4, 0.5, -0.5, -2.5, 2.5, -14.96, 9.44, -14.96191313755898, 30.1, 1.5 / YD, -1.5 / YD, 0.5 / YD]:
        for u in ("yd", "m"):
            text.append({"fn": "change_text", "args": [x, u], "result": E.change_text(x, u)})
    for x in [0, 0.1, -0.1, 1 / 6, -1 / 6, 0.5, 10, -10, 100 / 3, -100 / 3, 15, 0.5 / YD, -0.5 / YD, 1.5 / YD]:
        for u in ("yd", "m"):
            text.append({"fn": "height_text", "args": [x, u], "result": E.height_text(x, u)})
    rounds = [{"fn": "round_half_up", "args": [x, dp], "result": E.round_half_up(x, dp)}
              for x in (0.125, -0.125, 2.5, -2.5, 0.5, -0.5, 1.005, 164.9619) for dp in (0, 1, 2)]
    lo = E.D_BOX_YD[0]
    errors = [
        {"fn": "shot", "args": [lo - 0.01, 0, "pga"]}, {"fn": "shot", "args": [E.D_BOX_YD[1] + 0.01, 0, "pga"]},
        {"fn": "shot", "args": [150, 100 / 3 + 0.01, "pga"]}, {"fn": "shot", "args": [150, -100 / 3 - 0.01, "pga"]},
        {"fn": "shot", "args": ["150", 0, "pga"]}, {"fn": "shot", "args": [True, 0, "pga"]},
        {"fn": "shot", "args": [None, 0, "pga"]}, {"fn": "shot", "args": [150, 0, "PGA"]},
        {"fn": "shot", "args": [150, 0, "senior"]}, {"fn": "shot", "args": [150, 0, None]},
        {"fn": "carry_to", "args": ["3i", "lpga", 0]}, {"fn": "carry_to", "args": ["7I", "pga", 0]},
        {"fn": "carry_to", "args": [None, "pga", 0]}, {"fn": "carry_to", "args": ["7i", "pga", "10"]},
        {"fn": "change_yd", "args": ["7i", "pga", 40]}, {"fn": "peak_yd", "args": ["2i", "pga"]},
        {"fn": "table", "args": ["Tour"]}, {"fn": "clubs", "args": ["men"]},
        {"fn": "dist_text", "args": [10, "ft"]}, {"fn": "change_text", "args": [10, "ft"]},
        {"fn": "height_text", "args": [10, "ft"]}, {"fn": "height_text", "args": [None, "yd"]},
    ]
    for e in errors:
        try:
            getattr(E, e["fn"])(*e["args"])
        except ValueError:
            continue
        raise AssertionError(f"{e['fn']}{e['args']} did not raise")
    views = [{"url": q, "view": page_view(parse_query(q))} for q in EXTRA_VIEWS]
    return {"carry": carry, "peak": peaks, "shot": shots, "table": tables, "text": text, "round": rounds, "errors": errors,
            "views": views}


# ---------------------------------------------------------------- results

def headline():
    c7 = {p: E.change_yd("7i", p, 10) for p in E.PLAYERS}
    dflt = E.shot(E.DEFAULT_D_YD, E.DEFAULT_H_FT / 3, E.DEFAULT_PLAYER)
    return {
        "about": "The meta description and the prerendered answer: each player's 7 iron at 10 yd (30 ft) up, and the "
                 "default shot.",
        "change_7i_plus10": c7,
        "change_7i_plus10_texts": {p: E.dist_text(-c, "yd") for p, c in c7.items()},
        "default_shot": dflt,
        "default_texts": [E.dist_text(dflt["plays_like_yd"], "yd"), E.change_text(dflt["change_yd"], "yd"),
                          E.club_name(dflt["club"])],
    }


def published():
    with open(CASES) as fh:
        cases = json.load(fh)
    return {
        "about": ("Generated by analysis/018-uphill-yardage/export.py: every number the uphill yardage page prints, "
                  "for its default screen and each browser scenario (keyed by case id), worked through elevation.py. "
                  "Text fields are the exact strings the page prints."),
        "constants": {"STRETCH": STRETCH, "TABLE_H_YD": list(E.TABLE_H_YD), "TABLE_H_M": list(E.TABLE_H_M),
                      "D_YD": list(E.D_YD), "H_FT": list(E.H_FT), "D_M": list(E.D_M), "H_M": list(E.H_M)},
        "headline": headline(),
        "default": {"url": "", "view": page_view(parse_query(""))},
        "scenarios": {c["id"]: {"url": c.get("url", ""), "view": page_view(parse_query(c.get("url", "")))}
                      for c in cases},
    }


def _cell(x):
    return "" if x is None else repr(x)


def table_rows():
    cols = ["h_m30", "h_m20", "h_m10", "h_p10", "h_p20", "h_p30"]
    rows = []
    for p in E.PLAYERS:
        for r in E.table(p):
            row = {"player": p, "club": r["club"], "flat_yd": repr(r["flat_yd"]), "peak_yd": repr(r["peak_yd"])}
            row.update({k: _cell(x) for k, x in zip(cols, r["changes"])})
            rows.append(row)
    return rows


def table_m_rows():
    cols = ["h_m30m", "h_m20m", "h_m10m", "h_p10m", "h_p20m", "h_p30m"]
    rows = []
    for p in E.PLAYERS:
        for c in E.clubs(p):
            row = {"player": p, "club": c, "flat_m": repr(E.carry_to(c, p, 0) * YD), "peak_m": repr(E.peak_yd(c, p) * YD)}
            for k, h in zip(cols, E.TABLE_H_M):
                x = E.change_yd(c, p, h / YD)
                row[k] = "" if x is None else repr(x * YD)
            rows.append(row)
    return rows


def thumb_rows():
    return [{"kind": t["kind"], "source": t["source"], "label": t["label"],
             "per_yd": "" if t["per_yd"] is None else repr(t["per_yd"])} for t in THUMBS]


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
    _write_json(LAUNCH_OUT, launch_data())
    _write_json(FIXTURE_OUT, fixture())
    _write_json(PUBLISHED_OUT, published())
    _write_csv(TABLE_OUT, table_rows())
    _write_csv(TABLE_M_OUT, table_m_rows())
    _write_csv(THUMBS_OUT, thumb_rows())
    for p in (LAUNCH_OUT, FIXTURE_OUT, PUBLISHED_OUT, TABLE_OUT, TABLE_M_OUT, THUMBS_OUT):
        print(f"wrote {os.path.relpath(p, REPO)}")


if __name__ == "__main__":
    main()
