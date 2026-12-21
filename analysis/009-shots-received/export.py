"""Site export for tool 009: the parity fixture, the published results, and the allowances
table prerendered into the page.

    python export.py

Writes:
  site/shots-received/tests/parity_fixture.json
      course_handicap, playing_handicap, allocate, match_strokes and net_scores rows, shaped per
      CONTRACT.md "JS port and parity". tests/parity.mjs replays them against shots.js.
  analysis/009-shots-received/results/published.json
      Every number the page prints, for its default screen ("default") and for each browser
      scenario in eval/shots-received/cases.json ("scenarios", keyed by case id), worked through
      shots.py with page_view() below, which mirrors site/shots-received/app.js. The text fields
      (headline, match line) are the exact strings the page prints.
  site/shots-received/index.html (the block between the allowances markers)
      The recommended allowances table, read from published.json "constants". parity.mjs checks
      the printed cells against published.json.

Deterministic: sorted keys, floats as Python repr (full precision).
"""

import json
import math
import os
import random
import re
from urllib.parse import parse_qs

import shots as s

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.normpath(os.path.join(HERE, "..", ".."))
SITE = os.path.join(REPO, "site", "shots-received")
FIXTURE_OUT = os.path.join(SITE, "tests", "parity_fixture.json")
PAGE = os.path.join(SITE, "index.html")
RESULTS_OUT = os.path.join(HERE, "results", "published.json")
CASES = os.path.join(REPO, "eval", "shots-received", "cases.json")

SAMPLE_TEE = {"cr": 73.1, "sr": 132, "par": 72}  # S9 sample ratings, par 72 assumed
STRIP_INDEXES = list(range(0, 37))
MINUS = "\u2212"

FORMAT_LABELS = {
    "individual_stroke": "individual stroke play",
    "individual_stableford": "individual Stableford",
    "individual_par_bogey": "individual par or bogey",
    "individual_max_score": "individual maximum score",
    "fourball_stroke": "four-ball stroke play",
    "fourball_stableford": "four-ball Stableford",
    "fourball_par_bogey": "four-ball par or bogey",
    "singles_match": "singles match play",
    "fourball_match": "four-ball match play",
}
FORMAT_GROUPS = [
    ("Stroke play", ["individual_stroke", "individual_stableford", "individual_par_bogey", "individual_max_score",
                     "fourball_stroke", "fourball_stableford", "fourball_par_bogey"]),
    ("Match play", ["singles_match", "fourball_match"]),
]


# ---------------------------------------------------------------- formatting, mirrored in app.js

def tenths(x):
    """abs(x) in tenths, half away from zero, float noise within 1e-9 counted as the half."""
    return int(math.floor(abs(x) * 10 + 0.5 + 1e-9))


def fmt1(x):
    k = tenths(x)
    return f"{k // 10}.{k % 10}"


def fmt_index(i):
    return ("+" if i < 0 and tenths(i) else "") + fmt1(i)


def fmt_ch(ch):
    return ("+" if ch < 0 and tenths(ch) else "") + fmt1(ch)


def fmt_part(x):
    k = tenths(x)
    if k == 0:
        return "0.0"
    return ("+" if x > 0 else MINUS) + fmt1(x)


def fmt_pct(a):
    k = tenths(a * 100)
    return str(k // 10) if k % 10 == 0 else f"{k // 10}.{k % 10}"


def shots_word(n):
    return f"{n} shot" if n == 1 else f"{n} shots"


def compress(nums, desc=False):
    """Ints to '1 to 9', '1, 3 and 5', '1 to 4 and 7' (or '18 and 17', '18 to 16' with desc)."""
    nums = sorted(nums, reverse=desc)
    step = -1 if desc else 1
    runs = []
    for v in nums:
        if runs and v == runs[-1][1] + step:
            runs[-1][1] = v
        else:
            runs.append([v, v])
    parts = []
    for a, b in runs:
        if a == b:
            parts.append(str(a))
        elif abs(b - a) == 1:
            parts.extend([str(a), str(b)])
        else:
            parts.append(f"{a} to {b}")
    if len(parts) == 1:
        return parts[0]
    return ", ".join(parts[:-1]) + " and " + parts[-1]


def where_text(strokes, si, unit_plural, unit_single):
    """'on stroke indexes 1 to 9' or '2 on stroke indexes 1 to 4 and 1 on 5 to 18'."""
    groups = {}
    for k, idx in zip(strokes, si):
        if k:
            groups.setdefault(abs(k), []).append(idx)
    if not groups:
        return ""
    keys = sorted(groups, reverse=True)

    def unit(lst):
        return unit_single if len(lst) == 1 else unit_plural

    if len(keys) == 1:
        lst = groups[keys[0]]
        if keys[0] == 1:
            return f"on {unit(lst)} {compress(lst)}"
        return f"{keys[0]} on {unit(lst)} {compress(lst)}"
    hi, lo = keys[0], keys[1]
    return f"{hi} on {unit(groups[hi])} {compress(groups[hi])} and {lo} on {compress(groups[lo])}"


WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven"]
ORDINALS = ["", "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth"]


def card_text(strokes, si, unit_plural, unit_single):
    """One sentence on where the strokes fall, mirrored in app.js."""
    total = sum(strokes)
    if total == 0:
        return "No shots on any hole."
    give = total < 0
    mags = [abs(k) for k in strokes]
    q = min(mags)
    top = [idx for k, idx in zip(mags, si) if k == q + 1]
    unit = unit_single if len(top) == 1 else unit_plural
    verb = "given back" if give else ""
    noun = "shot" if q == 1 else "shots"
    if q == 0:
        lead = "One shot given back" if give else "One shot"
        return f"{lead} on {unit} {compress(top, desc=give)}."
    if not top:
        return f"{WORDS[q]} {noun}{' ' + verb if give else ''} on every hole."
    return f"{WORDS[q]} {noun}{' ' + verb if give else ''} on every hole and a {ORDINALS[q + 1]} on {unit} {compress(top, desc=give)}."


def join_where(w):
    return " " + w if w.startswith("on ") else ": " + w


# ---------------------------------------------------------------- page state, mirrored in app.js

def parse_query(q):
    """URL keys from CONTRACT.md "The page". Bad values fall back to the defaults, as on the page."""
    p = {k: v[-1] for k, v in parse_qs(q, keep_blank_values=True).items()}

    def num(k):
        v = p.get(k, "")
        if v == "":
            return None
        try:
            x = float(v)
        except ValueError:
            return None
        return x if math.isfinite(x) else None

    st = {}
    i = num("i")
    st["i"] = i if i is not None and s.INDEX_RANGE[0] <= i <= s.INDEX_RANGE[1] else 15.0
    st["n"] = 9 if p.get("n") == "9" else 18
    n = st["n"]
    cr, sr, par = num("cr"), num("sr"), num("par")
    st["cr"] = cr if cr is not None and s.RATING_RANGE[n][0] <= cr <= s.RATING_RANGE[n][1] else (SAMPLE_TEE["cr"] if n == 18 else None)
    st["sr"] = int(sr) if sr is not None and sr == int(sr) and s.SLOPE_RANGE[0] <= sr <= s.SLOPE_RANGE[1] else (SAMPLE_TEE["sr"] if n == 18 else None)
    st["par"] = int(par) if par is not None and par == int(par) and s.PAR_RANGE[n][0] <= par <= s.PAR_RANGE[n][1] else (SAMPLE_TEE["par"] if n == 18 else None)
    f = p.get("f", "individual_stroke")
    st["f"] = f if f in s.FORMATS or f == "custom" else "individual_stroke"
    pct = num("pct")
    st["pct"] = pct if pct is not None and 1 <= pct <= 100 else 100.0
    st["sf"] = p.get("sf") == "1"
    st["si"] = None
    if p.get("si"):
        try:
            si = [int(x) for x in p["si"].split(",")]
            if len(si) == n:
                s.allocate(0, si)
                st["si"] = si
        except ValueError:
            pass
    st["hp"] = None
    if p.get("hp") and st["si"] is not None:
        try:
            hp = [int(x) for x in p["hp"].split(",")]
            s.net_scores(0, hp, st["si"])
            st["hp"] = hp
        except ValueError:
            pass
    st["tees"] = []
    for k in ("t2", "t3", "t4"):
        if p.get(k):
            try:
                r, sl, pa = p[k].split(",")
                r, sl, pa = float(r), float(sl), float(pa)
                s.course_handicap(0.0, r, sl, pa, holes=n)
                st["tees"].append({"cr": r, "sr": int(sl), "par": int(pa)})
            except ValueError:
                pass
    o = num("o")
    st["o"] = o if o is not None and s.INDEX_RANGE[0] <= o <= s.INDEX_RANGE[1] else None
    return st


def current_allowance(st):
    if st["f"] == "custom":
        return st["pct"] / 100
    return s.allowance(st["f"], small_field=st["sf"])


def format_phrase(st):
    """Words after the shot count, with the allowance in brackets."""
    a = current_allowance(st)
    if st["f"] == "custom":
        return f"at a custom allowance ({fmt_pct(a)}%)"
    extra = ", field under 30 players" if st["f"] == "individual_stroke" and st["sf"] else ""
    return f"in {FORMAT_LABELS[st['f']]} ({fmt_pct(a)}%{extra})"


def headline(ph, ph100, ch, st):
    phrase = format_phrase(st)
    if ph > 0:
        first = f"{shots_word(ph)} {phrase}."
    elif ph == 0:
        first = f"No shots {phrase}."
    else:
        first = f"You give {shots_word(-ph)} back to the course {phrase}."
    if ph100 > 0:
        second = f"Course Handicap {fmt_ch(ch)}; {ph100} at 100%."
    elif ph100 == 0:
        second = f"Course Handicap {fmt_ch(ch)}; 0 at 100%."
    else:
        second = f"Course Handicap {fmt_ch(ch)}; you give back {-ph100} at 100%."
    return first, second


def page_view(st):
    n = st["n"]
    a = current_allowance(st)
    tee = (st["cr"], st["sr"], st["par"])
    if None in tee:
        return {"complete": False, "prompt": "Type the 9-hole Course Rating, Slope Rating and par from your scorecard."}
    b = s.breakdown(st["i"], *tee, holes=n)
    ch = b["course_handicap"]
    ph = s.playing_handicap(ch, a)
    ph100 = s.playing_handicap(ch, 1.0)
    first, second = headline(ph, ph100, ch, st)
    default_si = st["si"] is None
    si = st["si"] if not default_si else list(range(1, n + 1))
    strokes = s.allocate(ph, si)
    unit_pl, unit_si = ("ranks", "rank") if (default_si and n == 9) else ("stroke indexes", "stroke index")
    card = {
        "by": "stroke_index" if default_si else "hole",
        "stroke_indexes": si,
        "strokes": strokes,
        "total": ph,
        "summary": card_text(strokes, si, unit_pl, unit_si),
    }
    if st["hp"] is not None:
        rows = s.net_scores(ch, st["hp"], si)
        card["net"] = {"course_handicap_100": ph100, "rows": rows,
                       "par_total": sum(r["par"] for r in rows),
                       "net_par_total": sum(r["net_par"] for r in rows),
                       "net_double_bogey_total": sum(r["net_double_bogey"] for r in rows)}
    sample = n == 18 and tee == (SAMPLE_TEE["cr"], SAMPLE_TEE["sr"], SAMPLE_TEE["par"])
    tees = [{"name": "Sample tee" if sample else "Your tee", "cr": tee[0], "sr": tee[1], "par": tee[2],
             "course_handicap": ch, "course_handicap_text": fmt_ch(ch), "playing_handicap": ph, "vs_first": 0}]
    for k, t in enumerate(st["tees"]):
        c = s.course_handicap(st["i"], t["cr"], t["sr"], t["par"], holes=n)
        p = s.playing_handicap(c, a)
        tees.append({"name": f"Tee {k + 2}", "cr": t["cr"], "sr": t["sr"], "par": t["par"],
                     "course_handicap": c, "course_handicap_text": fmt_ch(c), "playing_handicap": p, "vs_first": p - ph})
    view = {
        "complete": True,
        "inputs": {"index_text": fmt_index(st["i"]), "holes": n, "cr": tee[0], "sr": tee[1], "par": tee[2],
                   "format": st["f"], "allowance_pct": fmt_pct(a), "small_field": st["sf"], "sample_tee": sample},
        "course_handicap": ch,
        "course_handicap_text": fmt_ch(ch),
        "playing_handicap": ph,
        "playing_handicap_100": ph100,
        "headline": [first, second],
        "breakdown": {**b, "base_text": fmt_index(b["base"]), "slope_part_text": fmt_part(b["slope_part"]),
                      "rating_part_text": fmt_part(b["rating_part"]), "course_handicap_text": fmt_ch(ch)},
        "card": card,
        "tees": tees,
        "strip": [{"index": k, "playing_handicap": s.playing_handicap(s.course_handicap(float(k), *tee, holes=n), a)}
                  for k in STRIP_INDEXES],
        "match": None,
    }
    if st["o"] is not None:
        och = s.course_handicap(st["o"], *tee, holes=n)
        oph = s.playing_handicap(och, a)
        m = s.match_strokes(ph, oph)
        recv = s.allocate(max(m["a"], m["b"]), si)
        me, opp = fmt_index(st["i"]), fmt_index(st["o"])
        if m["a"] == m["b"] == 0:
            line = f"Level match: you ({me}) and the {opp} both play off zero."
            receiver = None
        elif m["b"] > 0:
            receiver = "opponent"
            line = f"The {opp} receives {shots_word(m['b'])}{join_where(where_text(recv, si, unit_pl, unit_si))}. You ({me}) play off zero."
        else:
            receiver = "you"
            line = f"You ({me}) receive {shots_word(m['a'])}{join_where(where_text(recv, si, unit_pl, unit_si))}. The {opp} plays off zero."
        view["match"] = {"opponent_index_text": opp, "opponent_course_handicap": och, "opponent_course_handicap_text": fmt_ch(och),
                         "you_playing_handicap": ph, "opponent_playing_handicap": oph, "strokes": m,
                         "receiver": receiver, "receive_by_hole": recv, "line": line}
    return view


# ---------------------------------------------------------------- allowances table

def allowance_rows():
    rows = []
    for group, keys in FORMAT_GROUPS:
        for k in keys:
            rows.append({"group": group, "format": k, "label": FORMAT_LABELS[k], "pct": fmt_pct(s.FORMATS[k])})
    return rows


def allowances_html(rows):
    out = ['<!-- allowances:start (written by analysis/009-shots-received/export.py from results/published.json) -->',
           '<table class="allow-table" id="allow-table">',
           '<caption class="sr-only">Recommended handicap allowances, Appendix C</caption>',
           '<thead><tr><th scope="col">Format</th><th scope="col" class="num">Recommended</th></tr></thead>']
    group = None
    for r in rows:
        if r["group"] != group:
            if group is not None:
                out.append("</tbody>")
            out.append(f'<tbody><tr class="grp"><th scope="rowgroup" colspan="2">{r["group"]}</th></tr>')
            group = r["group"]
        label = r["label"][0].upper() + r["label"][1:]
        out.append(f'<tr data-f="{r["format"]}"><th scope="row">{label}</th><td class="num">{r["pct"]}%</td></tr>')
    out.append("</tbody></table>")
    out.append("<!-- allowances:end -->")
    return "\n".join(out)


def write_allowances(rows):
    if not os.path.exists(PAGE):
        return
    with open(PAGE) as fh:
        html = fh.read()
    new = re.sub(r"<!-- allowances:start.*?<!-- allowances:end -->", lambda _: allowances_html(rows), html, flags=re.S)
    if new != html:
        with open(PAGE, "w") as fh:
            fh.write(new)


# ---------------------------------------------------------------- parity fixture

SI18 = list(range(1, 19))
SI18_B = [7, 15, 1, 11, 3, 17, 9, 13, 5, 8, 16, 2, 12, 4, 18, 10, 14, 6]
SI18_C = [10, 2, 18, 6, 14, 4, 16, 8, 12, 1, 9, 17, 5, 13, 3, 15, 7, 11]
NINES = [[1, 3, 5, 7, 9, 11, 13, 15, 17], [2, 4, 6, 8, 10, 12, 14, 16, 18], [10, 2, 14, 6, 18, 4, 12, 8, 16], list(range(1, 10))]
PARS18 = [4, 4, 3, 5, 4, 4, 3, 4, 5, 4, 3, 4, 5, 4, 4, 3, 4, 5]


def fixture():
    rng = random.Random(20261221)
    chs = []
    idx = [-10.0, -5.5, -2.3, -0.4, 0.0, 0.1, 4.2, 7.7, 12.4, 15.0, 18.9, 24.0, 30.5, 36.0, 45.1, 54.0]
    tees18 = [(73.1, 132, 72), (69.8, 121, 72), (68.4, 55, 70), (75.2, 155, 71), (70.3, 113, 72), (62.0, 98, 64),
              (85.0, 140, 80), (50.0, 60, 54), (71.8, 128, 72)]
    tees9 = [(36.4, 130, 36), (34.1, 118, 35), (37.0, 140, 36), (25.0, 55, 27), (42.5, 155, 40), (33.8, 113, 34), (36.0, 113, 36)]

    def add(i, r, sl, pa, h):
        b = s.breakdown(i, r, sl, pa, holes=h)
        chs.append({"index": i, "rating": r, "slope": sl, "par": pa, "holes": h, "course_handicap": b["course_handicap"], "breakdown": b})

    for i in idx:
        for t in tees18:
            add(i, *t, 18)
        for t in tees9:
            add(i, *t, 9)
    for _ in range(240):
        h = rng.choice((18, 9))
        i = round(rng.uniform(-10, 54), 1)
        sl = rng.randint(55, 155)
        if h == 18:
            add(i, round(rng.uniform(50, 85), 1), sl, rng.randint(54, 80), 18)
        else:
            add(i, round(rng.uniform(25, 42.5), 1), sl, rng.randint(27, 40), 9)

    allowances = sorted(set(s.FORMATS.values()) | {1.0, 0.01, 0.5, 0.8, 0.875, 0.333, 0.99})
    ch_vals = [x / 2 for x in range(-20, 101, 1)] + [12.4, 18.622124, -1.586726, 2.4999999999999973, -2.4999999999999973]
    ch_vals += [c["course_handicap"] for c in chs[:60]]
    phs = [{"course_handicap": c, "allowance": a, "playing_handicap": s.playing_handicap(c, a)} for c in ch_vals for a in allowances]

    lists = [SI18, SI18_B, SI18_C] + NINES
    al = [{"playing_handicap": ph, "stroke_indexes": l, "strokes": s.allocate(ph, l)} for l in lists for ph in range(-10, 61)]

    pairs = [(19, 29), (29, 19), (-2, 10), (10, -2), (-4, -1), (7, 7), (0, 0), (17, 26), (-10, 54), (54, -10)]
    for _ in range(30):
        pairs.append((rng.randint(-10, 60), rng.randint(-10, 60)))
    ms = [{"ph_a": a, "ph_b": b, **{k: v for k, v in s.match_strokes(a, b).items()}} for a, b in pairs]

    cards = []
    for c, pars, si in [(-3.6, PARS18, SI18_B), (-0.2, PARS18, SI18), (0.0, PARS18, SI18), (9.4, PARS18, SI18_B),
                        (18.622124, PARS18, SI18_B), (27.5, PARS18, SI18_C), (40.1, PARS18, SI18), (2.4999999999999973, PARS18, SI18),
                        (9.028319, PARS18[:9], NINES[0]), (-1.5, PARS18[9:], NINES[1]), (12.0, [3, 4, 5, 6, 3, 4, 5, 6, 4], NINES[2]),
                        (54.0, PARS18, SI18_C)]:
        cards.append({"course_handicap": c, "pars": pars, "stroke_indexes": si, "rows": s.net_scores(c, pars, si)})

    return {"course_handicap": chs, "playing_handicap": phs, "allocate": al, "match_strokes": ms, "net_scores": cards}


# ---------------------------------------------------------------- results

def results():
    with open(CASES) as fh:
        cases = json.load(fh)
    rows = allowance_rows()
    return {
        "about": "Generated by analysis/009-shots-received/export.py: every number the shots-received page prints, "
                 "for its default screen and each browser scenario (keyed by case id), worked through shots.py.",
        "constants": {
            "formats": dict(s.FORMATS),
            "allowance_rows": rows,
            "small_field_allowance": s.SMALL_FIELD_ALLOWANCE,
            "standard_slope": s.STANDARD_SLOPE,
            "sample_tee": SAMPLE_TEE,
            "index_range": list(s.INDEX_RANGE),
            "slope_input_range": list(s.SLOPE_RANGE),
            "rating_range": {str(k): list(v) for k, v in s.RATING_RANGE.items()},
            "par_range": {str(k): list(v) for k, v in s.PAR_RANGE.items()},
            "hole_par_range": list(s.HOLE_PAR_RANGE),
            "strip_indexes": [STRIP_INDEXES[0], STRIP_INDEXES[-1]],
            "max_extra_tees": 3,
            "small_field_players": 30,
        },
        "default": {"url": "", **page_view(parse_query(""))},
        "scenarios": {c["id"]: {"url": c["url"], **page_view(parse_query(c["url"]))} for c in cases},
    }


def _write(path, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w") as fh:
        json.dump(obj, fh, sort_keys=True, separators=(",", ":") if path.endswith("fixture.json") else (",", ": "),
                  indent=None if path.endswith("fixture.json") else 1)
        fh.write("\n")


def main():
    _write(FIXTURE_OUT, fixture())
    res = results()
    _write(RESULTS_OUT, res)
    write_allowances(res["constants"]["allowance_rows"])
    print("wrote", os.path.relpath(FIXTURE_OUT, REPO), os.path.relpath(RESULTS_OUT, REPO))


if __name__ == "__main__":
    main()
