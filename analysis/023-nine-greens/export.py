"""Site export for game 023, Nine Greens.

    python export.py

Run it again after any change to greens.py or to site/nine-greens/data/. It writes:
  results/expected.csv    expected putts by mode, for handicaps 0 to 30 and the Tour
  results/levels.csv      the level for each number of putts, by mode and by how far the first putts missed, on the first rules
  results/levels_2.csv    the same on row 2 of RULES, and levels_3.csv on row 3
  results/sudden.csv      putts in a row a real golfer holes from 3 feet on, a foot longer each time, for the Tour and handicaps 0 to 30
  results/count.csv       random putts on the shipped greens by the newest rules, holed by the count and holed aimed at the cup
  results/daily.csv       the same for the first putts on holes 1 to 8 of every regular nine, at the pace Practice teaches
  results/real_greens.csv the green with the most rise on each course's front nine, for site/real-greens/: its survey heights, its rise and its survey
  results/published.json  what the page prints for each browser scenario in eval/nine-greens/cases.json, on launch day
  site/nine-greens/tests/parity_fixture.json   rows that tests/parity.mjs replays against greens.js

The simulated players are in tune.mjs and thumb.mjs, which write to tuning/.

Deterministic: fixed seeds, sorted keys, floats as Python repr. Under a minute on two processes.
"""

import csv
import glob
import json
import math
import os
import random
from concurrent.futures import ProcessPoolExecutor
from datetime import datetime

import greens as g

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.normpath(os.path.join(HERE, "..", ".."))
SITE = os.path.join(REPO, "site", "nine-greens")
DATA = os.path.join(SITE, "data")
RESULTS = os.path.join(HERE, "results")
CASES = os.path.join(REPO, "eval", "nine-greens", "cases.json")

WHO = [*range(31), "tour"]
NEW = g.RULES[-1]
STIMP, CUP = NEW["stimp"]["regular"], NEW["cup"]["regular"]  # the count is for the regular nine
BANDS = ((4, 8), (8, 14), (14, 22), (22, 35))
PER_BAND = 600
HOLE_EDGE, BALL_EDGE = 3.5, 1.5  # meters from the edge, the rules in SPEC.md, "The putts"
HOLE_SLOPE, LINE_SLOPE = 3.1, 6.0  # percent


def path(name):
    return os.path.join(DATA, f"{name}.json")


def nine_names():
    """The nines with nine holes: not the practice file, the calendar or a famous putt."""
    names = (os.path.basename(p)[:-5] for p in glob.glob(path("*")))
    return sorted(n for n in names if n not in ("days", "practice") and not n.startswith("famous"))


def famous_putts():
    """The rows of famous.json by id. Empty until the file is there."""
    if not os.path.exists(path("famous")):
        return {}
    with open(path("famous")) as fh:
        return {p["id"]: p for p in json.load(fh)["putts"]}


def putt(nine, k, mode):
    h = nine["holes"][k]
    return dict(h, **h["putts"][mode])


def write_csv(name, head, rows):
    with open(os.path.join(RESULTS, name), "w", newline="") as fh:
        w = csv.writer(fh, lineterminator="\n")
        w.writerow(head)
        w.writerows(rows)


def write_json(file, data):
    with open(file, "w") as fh:
        json.dump(data, fh, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
        fh.write("\n")


# ---------------------------------------------------------------- the count

def edge(poly, x, y):
    """Distance to the outline of the green."""
    best = math.inf
    for (x1, y1), (x2, y2) in zip(poly, poly[1:] + poly[:1]):
        dx, dy = x2 - x1, y2 - y1
        q = dx * dx + dy * dy
        t = min(max(((x - x1) * dx + (y - y1) * dy) / q, 0), 1) if q else 0
        best = min(best, math.hypot(x - x1 - t * dx, y - y1 - t * dy))
    return best


def steep(h, points):
    return max(100 * math.hypot(*g.slope(h, *p)) for p in points)


def random_putt(rnd, h, lo, hi):
    """A ball and a cup that follow the rules for a first putt, or None."""
    xs, ys = zip(*h["green"])
    spot = lambda: (rnd.uniform(min(xs), max(xs)), rnd.uniform(min(ys), max(ys)))
    cup = spot()
    if not g.on_green(h, *cup) or edge(h["green"], *cup) < HOLE_EDGE:
        return None
    ring = [(cup[0] + r * math.cos(a * math.pi / 8), cup[1] + r * math.sin(a * math.pi / 8)) for r in (0.3, 0.6, 0.9) for a in range(16)]
    if steep(h, [cup, *ring]) > HOLE_SLOPE:
        return None
    d, a = rnd.uniform(lo, hi) * g.FT, rnd.uniform(0, 2 * math.pi)
    ball = (cup[0] + d * math.cos(a), cup[1] + d * math.sin(a))
    if not g.on_green(h, *ball) or edge(h["green"], *ball) < BALL_EDGE:
        return None
    n = math.ceil(d / 0.25)
    line = [(ball[0] + (cup[0] - ball[0]) * i / n, ball[1] + (cup[1] - ball[1]) * i / n) for i in range(n + 1)]
    return (ball, cup) if steep(h, line) <= LINE_SLOPE else None


def aimed(h, ball, cup, speed, left_in):
    """Does it drop at this speed, aimed `left_in` inches left of the cup?"""
    dx, dy = cup[0] - ball[0], cup[1] - ball[1]
    d = math.hypot(dx, dy)
    tx, ty = dx - dy / d * left_in * g.IN, dy + dx / d * left_in * g.IN
    s = speed / math.hypot(tx, ty)
    return g.roll(h, ball, (tx * s, ty * s), cup, STIMP, CUP)["holed"]


def count_part(job):
    """One share of one band. The greens are drawn at random from the single-course files, so none counts twice."""
    lo, hi, part, want = job
    rnd = random.Random(f"count {lo} {part}")
    nines = [n for n in nine_names() if not n.startswith("mix-")]
    loaded = {}
    got = by_count = straight = 0
    while got < want:
        name = rnd.choice(nines)
        nine = loaded.get(name) or loaded.setdefault(name, g.load_nine(path(name)))
        h = nine["holes"][rnd.randrange(9)]
        spot = random_putt(rnd, h, lo, hi)
        if not spot:
            continue
        ball, cup = spot
        try:
            speed = math.hypot(*g.solve(h, ball, cup, STIMP, CUP))
        except ValueError:
            continue  # no putt from there goes in
        got += 1
        by_count += aimed(h, ball, cup, speed, g.count_read(h, ball, cup, NEW)["aim_in"])
        straight += aimed(h, ball, cup, speed, 0)
    return lo, hi, got, by_count, straight


def count_rows(pool):
    parts = 4
    jobs = [(lo, hi, p, PER_BAND // parts) for lo, hi in BANDS for p in range(parts)]
    total = {b: [0, 0, 0] for b in BANDS}
    for lo, hi, *n in pool.map(count_part, jobs):
        total[lo, hi] = [a + b for a, b in zip(total[lo, hi], n)]
    return [(lo, hi, n, f"{100 * c / n:.2f}", f"{100 * s / n:.2f}") for (lo, hi), (n, c, s) in total.items()]


def daily_part(name):
    """The first putts on holes 1 to 8 of a regular nine, whose 9th is a famous putt. Each at the pace Practice teaches: the dot reads the length plus the rise, in feet."""
    nine, out = g.load_nine(path(name)), []
    for k, ft in enumerate(g.LENGTHS["regular"][:8]):
        p = putt(nine, k, "regular")
        ball, cup = p["ball"], p["hole"]
        real = math.hypot(cup[0] - ball[0], cup[1] - ball[1]) / g.FT
        speed = g.dot_speed(max(1, g.plays_like_ft(real, rise_in(p), STIMP)), STIMP)
        out.append((k + 1, ft, aimed(p, ball, cup, speed, g.count_read(p, ball, cup, NEW)["aim_in"]), aimed(p, ball, cup, speed, 0)))
    return out


def daily_rows(pool, days):
    names = sorted({d["regular"] for d in days})
    holes = zip(*pool.map(daily_part, names))
    return [(h[0][0], h[0][1], len(h), sum(x[2] for x in h), sum(x[3] for x in h)) for h in holes]


# ---------------------------------------------------------------- the parity fixture

MISSES = (None, 0, 0.9, 1, 1.14, 1.32, 1.5, 1.68, 1.86, 2.1, 2.5, 9)  # feet, over the stretch that moves the number and past it


TENTHS = (0.05, 1.25, 1.95, 2, 2.349, 2.35, 3.5, 6)  # feet, where one decimal turns over


def level_rows(rules):
    """Without a famous putt on hole 9."""
    out = []
    for m in ("regular", "major"):
        for n in range(9, 26):
            for ft in MISSES:
                lv = g.level(m, n, ft, 0, rules)
                out.append((m, n, "" if ft is None else ft, lv["key"], "" if lv["number"] is None else lv["number"], lv["name"]))
    return out


def rows(fn, args):
    return [{"args": list(a), "result": getattr(g, fn)(*a)} for a in args]


def named(rules):
    """The key of the row in a fixture row. Row 1 goes without."""
    return {} if rules["key"] == 1 else {"rules": rules["key"]}


def roll_rows(name):
    """Under each row of rules, two putts on each hole and mode: near the one that goes in, and one hit well past or off line."""
    nine, out = g.load_nine(path(name)), []
    for rules in g.RULES:
        rnd = random.Random(f"roll {name}")
        for mode in nine["modes"]:
            under = rules["stimp"][mode], rules["cup"][mode]
            for k in range(0, 9, 2):
                p = putt(nine, k, mode)
                v = g.solve(p, p["ball"], p["hole"], *under)
                for f, turn in ((1, 0), (rnd.choice((0.8, 1.3, 2.6)), rnd.uniform(-0.6, 0.6))):
                    w = turned(v, f, turn)
                    out.append({"nine": name, "mode": mode, "hole": k, "v": w, "result": stopped(g.roll(p, p["ball"], w, p["hole"], *under)), **named(rules)})
    return out


def turned(v, f, turn):
    return [f * (v[0] * math.cos(turn) - v[1] * math.sin(turn)), f * (v[0] * math.sin(turn) + v[1] * math.cos(turn))]


def stopped(r):
    return {x: r[x] for x in ("holed", "end", "off_green", "lie")}


def wide_rows(name):
    """Putts a little off line, of every length, at cups that catch from farther out."""
    nine, out = g.load_nine(path(name)), []
    for k in range(9):
        p, cup = putt(nine, k, "regular"), (1.3, 1.6, 2)[k % 3]
        v = g.solve(p, p["ball"], p["hole"], 10, cup)
        for turn in (0, 0.01, -0.02):
            out.append({"nine": name, "mode": "regular", "hole": k, "cup": cup, "v": turned(v, 1, turn), "result": stopped(g.roll(p, p["ball"], turned(v, 1, turn), p["hole"], 10, cup))})
    return out


def read_rows(name):
    """The putt that goes in and the count, on one nine, under each row of rules."""
    nine, out = g.load_nine(path(name)), []
    for rules in g.RULES:
        for k in range(len(nine["holes"])):
            p = putt(nine, k, "regular")
            v = g.solve(p, p["ball"], p["hole"], rules["stimp"]["regular"], rules["cup"]["regular"])
            out.append({"nine": name, "mode": "regular", "hole": k, "solve": v, "count_read": g.count_read(p, p["ball"], p["hole"], rules), **named(rules)})
    return out


def fixture(pool, days):
    rnd = random.Random("parity")
    modes, courses = ("regular", "major"), ("Bethpage Black", None)
    launch = days[0]["date"]
    keys = {"d": ["20270115", launch, "20260101", "20270230", "2027011", "abc", ""], "m": ["major", "practice", "famous", "regular", "MAJOR", ""],
            "h": ["15", ""], "r": ["2", "212", "121221141", "1212211411", "10", "0", "a", ""],
            "c": ["121221141", "111111111", "12122114", "1212211411", "120221141", "12122114a", ""]}
    states = [("", launch, "20270120"), ("?r=212", launch, "20270120"), ("r=%31%32&m=m%61jor", launch, "20270120"), ("r=4&r=9&d=20270101&d=20270102", launch, "20270120"), ("m=practice&r=212", launch, launch),
              ("m=famous&r=2", launch, launch), ("m=famous&c=121221141", launch, launch), ("m=famous&c=2", launch, launch), ("c=2", launch, launch), ("m=practice&c=121221141", launch, launch), ("c=%31%3221221141&c=111111111&m=major", launch, launch)]
    states += [(f"{k}={v}", launch, "20270120") for k, vs in keys.items() for v in vs]
    states += [("&".join(f"{k}={rnd.choice(vs)}" for k, vs in keys.items()), launch, rnd.choice(("20270120", launch))) for _ in range(60)]
    totals = lambda n: {str(rnd.randint(11, 24)): rnd.randint(1, 60) for _ in range(n)}
    card = lambda: [rnd.choice((1, 1, 2, 2, 2, 3, 4)) for _ in range(9)]
    turn = lambda: rnd.uniform(-12, 12)
    spaun = {"player": "J.J. Spaun", "event": "U.S. Open", "year": 2025, "ft": 64}
    shifts = (0, g.famous_shift(64), g.famous_shift(3), g.famous_shift(18))
    shared = [(m, card(), "20270115", ft, c, sh, who, top, None) for m in modes for ft in (None, 0.8, 1.2, 1.6, 2, 5) for c in courses
              for sh, who, top in ((0, None, None), (0, "Justin Rose", 1), (shifts[1], None, 25), (shifts[2], "Justin Rose", 26))]
    shared += [("regular", [2] * 8 + [last], "20270115", None, c, shifts[1], who, top, spaun) for last in (1, 2) for c in courses for who, top in ((None, None), ("Justin Rose", 12))]
    shared += [(m, [3] * 8 + [last], "20270115", None, "Bethpage Black", 0, "Miniminter", None, spaun) for m in modes for last in (1, 3)]  # past 30 the golfer stays out
    shared += [("famous", [n], "20270115", None, None, 0, None, top, spaun) for n in (1, 2, 5) for top in (None, 12)]
    shared += [(m, card(), "20270115", 1.6, "Bethpage Black", shifts[1], None, 12, None, NEW) for m in modes for _ in range(3)] + [("regular", [2] * 8 + [1], "20270115", None, None, shifts[1], None, None, spaun, NEW)]
    ranked = [(rnd.randint(12, 23), totals(n)) for n in range(0, 12) for _ in range(6)] + [(9, {"20": 500}), (30, {"20": 500}), (16, {"16": 50}), (16, {"15": 25, "17": 75}), (16, {"15": 13, "17": 37})]
    starts = []  # start lines within 60 degrees of the hole: past that the inches run off to infinity
    for _ in range(40):
        ball, hole, a = (turn(), turn()), (turn(), turn()), rnd.uniform(-math.pi / 3, math.pi / 3)
        dx, dy = hole[0] - ball[0], hole[1] - ball[1]
        starts.append((ball, hole, (dx * math.cos(a) - dy * math.sin(a), dx * math.sin(a) + dy * math.cos(a))))
    out = {
        "expected_putts": rows("expected_putts", [(m, w) for m in modes for w in WHO]),
        "result_line": rows("result_line", [(m, n, ft, c, sh) for m in modes for n in range(9, 24) for ft in (None, 1, 1.7, 4) for c in courses for sh in shifts[:2]]
                            + [(m, n, ft, "Bethpage Black", 0, NEW) for m in modes for n in range(9, 24) for ft in (None, 1.7)]),
        "share_text": rows("share_text", shared),
        "level": rows("level", [(m, n, ft, sh) for m in modes for n in range(9, 26) for sh in shifts for ft in (*MISSES, *(rnd.uniform(0, 5) for _ in range(4)))])
        + [dict(r, args=[*r["args"][:4], row["key"]]) for row in g.RULES[1:] for r in rows("level", [(m, n, ft, sh, row) for m in modes for n in range(9, 26) for sh in shifts[:2] for ft in (*MISSES, *TENTHS)])],
        "average_miss": rows("average_miss", [([rnd.uniform(0, 12) for _ in range(n)], row) for n in range(10) for row in g.RULES]),
        "sum_line": rows("sum_line", [(m, n, ft, row) for row in g.RULES for m in modes for n in (9, 13, 15, 17, 21) for ft in (None, *TENTHS)]),
        "rules_for": rows("rules_for", [(d, k) for d in ("20200101", "20261230", g.EASIER_FROM, g.SUM_FROM, "20270115", "20991231") for k in (None, 1, 2, 3, 9)]),
        "game_rules": rows("game_rules", [(r, m) for r in g.RULES for m in (*modes, "famous", "practice")]),
        "famous_shift": rows("famous_shift", [(ft,) for ft in (2, 3, 4.5, 6, 8, 12, 14, 14.5, 18, 24, 25, 45, 64, 100)]),
        "band_putts": rows("band_putts", [(m, *r) for r in ((), *((row,) for row in g.RULES[1:])) for m in modes]),
        "tile": rows("tile", [(n,) for n in (None, *range(-10, 31))]),
        "golfer": rows("golfer", [({"number": n},) for n in (None, *range(-10, 31))]),
        "famous_line": rows("famous_line", [(n, "J.J. Spaun", took) for n in (1, 2, 3, 9) for took in (1, 2)]),
        "share_link": rows("share_link", [(m, "20270115", card()) for m in modes for _ in range(3)] + [("famous", "20270115", [n]) for n in (1, 4)]),
        "rank_line": rows("rank_line", ranked),
        "top_share": rows("top_share", ranked),
        "count_in": rows("count_in", [(x / 4,) for x in range(4, 180)] + [(x, NEW) for x in (4, 7.9, 8, 14, 15, 40)]),
        "break_in": rows("break_in", starts),
        "side_word": rows("side_word", [(x / 4,) for x in range(-20, 21)]),
        "arrows": rows("arrows", [(x / 20,) for x in range(0, 120)]),
        "side_value": rows("side_value", [(x / 2,) for x in range(0, 181)]),
        "plays_like_ft": rows("plays_like_ft", [(rnd.uniform(2, 40), rnd.uniform(-20, 20), s) for s in (8, 10, 12) for _ in range(20)]),
        "dot_speed": rows("dot_speed", [(rnd.uniform(0.5, 90), s) for s in (10, 12) for _ in range(20)]),
        "grade": rows("grade", [(rnd.uniform(3, 40), rnd.uniform(2, 45), turn() / rnd.choice((1, 10)), rnd.uniform(2, 45), turn() / rnd.choice((1, 10)), rnd.random() < 0.5) for _ in range(120)]),
        "state_from_url": rows("state_from_url", states),
        "day_entry": rows("day_entry", [({"days": days}, d) for d in ("20261229", launch, days[-1]["date"], "20270401", "20280229")]),
    }
    names = nine_names()
    out["roll"] = [r for part in pool.map(roll_rows, names[:: max(1, len(names) // 9)]) for r in part]
    out["wide"] = [r for part in pool.map(wide_rows, names[::9]) for r in part]
    out["read"] = [r for part in pool.map(read_rows, ["practice", *names[::4]]) for r in part]
    return out


# ---------------------------------------------------------------- the words on the page, mirrored from view.js screen()

MONTHS = "January February March April May June July August September October November December".split()
WEEKDAYS = "Monday Tuesday Wednesday Thursday Friday Saturday Sunday".split()


def half_up(x):
    return math.floor(x + 0.5)


def status(mode, day, today, friend, example):
    """News about the round on screen, or nothing. The checks open the page as a new player, so no round of today stands."""
    if example:
        return "Example round. It does not count."
    if mode == "practice":
        return ""
    dare = f"<b>{friend}</b>" if friend else ""
    date = datetime.strptime(day, "%Y%m%d")
    ago = (datetime.strptime(today, "%Y%m%d") - date).days
    if ago <= 0:
        return dare
    when = "yesterday" if ago == 1 else WEEKDAYS[date.weekday()] if ago < 7 else f"{MONTHS[date.month - 1]} {date.day}"
    link = "./" if mode == "regular" else f"./?m={mode}"
    return f"{dare}{' ' if dare else ''}From {when}, just for fun. <a href=\"{link}\">Play today's</a>"


def rise_in(p):
    return (g.height(p, *p["hole"]) - g.height(p, *p["ball"])) / g.IN


def across(p):
    """The slope across the line of a putt, rise per meter, as the mean of five spots on the way."""
    (x, y), dx, dy = p["ball"], p["hole"][0] - p["ball"][0], p["hole"][1] - p["ball"][1]
    spots = [g.slope(p, x + t * dx, y + t * dy) for t in (0.1, 0.3, 0.5, 0.7, 0.9)]
    return sum((gx * dy - gy * dx) / math.hypot(dx, dy) for gx, gy in spots) / 5


def putt_words(p, ft):
    rise = rise_in(p)
    inches = half_up(abs(rise))
    level = "Sidehill" if abs(across(p)) >= 0.01 else "Flat"
    return {
        "length": f"{ft} ft",
        "rise": f"{'▲' if rise > 0 else '▼'} {inches} in" if inches else level,
        "said": f"{'Uphill' if rise > 0 else 'Downhill'} {inches} {'inch' if inches == 1 else 'inches'}" if inches else level,
    }


def coach(k, p, rules):
    """The first two putts of the tutorial. The aim of the third comes from count_read, which the fixture checks."""
    like = max(1, half_up(g.plays_like_ft(math.hypot(p["hole"][0] - p["ball"][0], p["hole"][1] - p["ball"][1]) / g.FT, rise_in(p), rules["stimp"]["regular"])))
    pull = f"Pull until the red dot reads {like} ft."
    return f"<b>Uphill takes more.</b> {pull} Let go." if k == 0 else f"<b>Downhill takes less.</b> {pull}"


def result(mode, scores, course, last, famous, rules):
    putts = sum(scores)
    if famous:
        return {"tile": str(putts), "line": g.famous_line(putts, famous["player"]), "name": "", "tagline": "", "number": None, "putts": str(putts), "ones": ""}
    shift = g.famous_shift(last["ft"]) if last else 0
    lv = g.level(mode, putts, None, shift, rules)
    return {"tile": g.tile(lv["number"]), "line": g.result_line(mode, putts, None, course, shift, rules), "name": lv["name"], "tagline": lv["tagline"],
            "number": lv["number"], "putts": str(putts), "ones": f"{scores.count(1)} of 9"}


def screen(query, launch, today, calendar, nines, rows):
    s = g.state_from_url(query, launch, today)
    entry, rules = g.day_entry(calendar, s["d"]), g.rules_for(s["d"])
    mode, scores = s["m"], [int(c) for c in s["r"]]
    famous = rows[entry["famous"]] if mode == "famous" else None  # Famous putts: the one putt
    last = rows[entry["ninth"]] if mode == "regular" else None  # the regular nine: the putt on its last hole
    file = "practice" if mode == "practice" else f"famous-{famous['id']}" if famous else entry[mode]
    out = {"file": file, "card": scores, "status": status(mode, s["d"], today, "friend" if s["c"] else "", bool(scores))}
    k = len(scores)
    if k == (1 if famous else 9):
        return dict(out, result=result(mode, scores, entry["course"], last, famous, rules))
    here = famous or (last if k == 8 else None)
    nine = nines(f"famous-{here['id']}" if here else file)
    p = putt(nine, 0 if here else k, "major" if mode == "major" else "regular")
    ft = here["ft"] if here else (8, 8, 12)[k] if mode == "practice" else g.LENGTHS[mode][k]
    number = k + 1 if mode == "practice" else nines(file)["holes"][8]["number"] if last and here else p["number"]
    sign = {"word": "Putt" if mode == "practice" else "Hole", "number": str(number), "course": "Tutorial" if mode == "practice" else here["course"] if here else p["course"]}
    return dict(out, sign=sign, putt=putt_words(p, ft), coach=coach(k, p, rules) if mode == "practice" else "")


def published(calendar):
    """Launch day for every scenario, then a Saturday, other days and a few addresses the scenarios leave out."""
    days = calendar["days"]
    launch, saturday = days[0]["date"], next(d["date"] for d in days if d["course"] is None)
    back = next(d["date"] for d in days if d["regular"].endswith("-back") and d["ninth"] == "spaun-2025")  # the famous putt stands in for an 18th hole
    loaded, rows = {}, famous_putts()
    nines = lambda name: loaded.get(name) or loaded.setdefault(name, g.load_nine(path(name)))
    with open(CASES) as fh:
        cases = json.load(fh)
    show = lambda query, today: {"query": query, "today": today, "screen": screen(query, launch, today, calendar, nines, rows)}
    extra = [(q, saturday) for q in ("", "r=21222", "r=21222212", "m=major&r=2", "r=121222232", f"d={launch}", f"d={launch}&c=121221241", "c=121221241", f"d={launch}&m=major&r=222222222",
                                       "m=practice&h=40", "m=famous", "m=famous&r=1", "m=famous&r=3", f"d={launch}&m=famous", "r=111111111", "r=222211111", "r=322222222", "r=332222222")]
    extra += [("r=21222222", back), ("r=222222222", back), (f"d={launch}", back)]
    return {"launch": launch, "scenarios": {c["id"]: show(c["url"], launch) for c in cases}, "extra": [show(*x) for x in extra]}


def in_a_row(who):
    """Sudden Death on real greens: the chance to reach each putt from 3 to 30 feet, added up. site/nine-greens/sudden.js has the same sum."""
    reach, total = 1.0, 0.0
    for ft in range(3, 31):
        reach *= g.one_putt_pct(ft, who) / 100
        total += reach
    return total


def real_green_rows():
    """One row a course: the green of its front nine with the most rise. The survey has a height for each meter, so the heights are the
    points of a 1 m lattice on the green. The rise is over our own 0.5 m points, after smoothing."""
    out = []
    for name in (n for n in nine_names() if n.endswith("-front") and not n.startswith("mix-")):
        nine, best = g.load_nine(path(name)), None
        for k, h in enumerate(nine["holes"]):
            spots = [(i, j) for j in range(h["ny"]) for i in range(h["nx"]) if g.on_green(h, h["x0"] + i * h["step"], h["y0"] + j * h["step"])]
            z = [h["z_mm"][j * h["nx"] + i] for i, j in spots]
            row = (max(z) - min(z), k, sum(i % 2 == 0 and j % 2 == 0 for i, j in spots))
            best = row if best is None or row[0] > best[0] else best
        rise, k, count = best
        s = nine["surveys"][0]
        out.append((name.removesuffix("-front"), nine["course"], k, nine["holes"][k]["number"], count, half_up(rise / 25.4), s["dataset"], s["flown"]))
    return out


def main():
    with open(path("days")) as fh:
        calendar = json.load(fh)
    os.makedirs(RESULTS, exist_ok=True)
    os.makedirs(os.path.join(SITE, "tests"), exist_ok=True)
    write_csv("expected.csv", ("mode", "who", "putts"), [(m, w, f"{g.expected_putts(m, w):.4f}") for m in ("regular", "major") for w in WHO])
    write_csv("sudden.csv", ("who", "in_a_row"), [(w, f"{in_a_row(w):.4f}") for w in WHO])
    write_csv("real_greens.csv", ("slug", "course", "index", "hole", "heights", "rise_in", "survey", "flown"), real_green_rows())
    for name, rules in (("levels.csv", g.RULES[0]), ("levels_2.csv", g.RULES[1]), ("levels_3.csv", g.RULES[2])):
        write_csv(name, ("mode", "putts", "miss_ft", "key", "number", "name"), level_rows(rules))
    write_json(os.path.join(RESULTS, "published.json"), published(calendar))
    with ProcessPoolExecutor(2) as pool:
        write_json(os.path.join(SITE, "tests", "parity_fixture.json"), fixture(pool, calendar["days"]))
        write_csv("count.csv", ("lo_ft", "hi_ft", "putts", "count_holed_pct", "straight_holed_pct"), count_rows(pool))
        write_csv("daily.csv", ("hole", "ft", "putts", "count_holed", "straight_holed"), daily_rows(pool, calendar["days"]))


if __name__ == "__main__":
    main()
