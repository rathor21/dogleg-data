"""Site export for game 023, Nine Greens.

    python export.py

Run it again after any change to greens.py or to site/nine-greens/data/. It writes:
  results/expected.csv    expected putts by mode, for handicaps 0 to 30 and the Tour
  results/levels.csv      the level for each number of putts, by mode and by how far the first putts missed
  results/count.csv       random putts on the shipped greens at Stimp 10, holed by the count and holed aimed at the cup
  results/daily.csv       the same for the first putts of every regular nine, hole by hole, at the pace Practice teaches
  results/published.json  what the page prints for each browser scenario in eval/nine-greens/cases.json, on launch day
  site/nine-greens/tests/parity_fixture.json   rows that tests/parity.mjs replays against greens.js

Deterministic: fixed seeds, sorted keys, floats as Python repr. Under a minute on four cores.
"""

import csv
import glob
import json
import math
import os
import random
from concurrent.futures import ProcessPoolExecutor

import greens as g

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.normpath(os.path.join(HERE, "..", ".."))
SITE = os.path.join(REPO, "site", "nine-greens")
DATA = os.path.join(SITE, "data")
RESULTS = os.path.join(HERE, "results")
CASES = os.path.join(REPO, "eval", "nine-greens", "cases.json")

WHO = [*range(31), "tour"]
BANDS = ((4, 8), (8, 14), (14, 22), (22, 35))
PER_BAND = 600
HOLE_EDGE, BALL_EDGE = 3.5, 1.5  # meters from the edge, the rules in SPEC.md, "The putts"
HOLE_SLOPE, LINE_SLOPE = 3.1, 6.0  # percent


def path(name):
    return os.path.join(DATA, f"{name}.json")


def nine_names():
    return sorted(os.path.basename(p)[:-5] for p in glob.glob(path("*")) if os.path.basename(p) not in ("days.json", "practice.json"))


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
    return g.roll(h, ball, (tx * s, ty * s), cup, 10)["holed"]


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
            speed = math.hypot(*g.solve(h, ball, cup, 10))
        except ValueError:
            continue  # no putt from there goes in
        got += 1
        by_count += aimed(h, ball, cup, speed, g.count_read(h, ball, cup)["aim_in"])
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
    """The nine first putts of a regular nine, each at the pace Practice teaches: the dot reads the length plus the rise, in feet."""
    nine, out = g.load_nine(path(name)), []
    for k, ft in enumerate(g.LENGTHS["regular"]):
        p = putt(nine, k, "regular")
        ball, cup = p["ball"], p["hole"]
        real = math.hypot(cup[0] - ball[0], cup[1] - ball[1]) / g.FT
        speed = g.dot_speed(max(1, g.plays_like_ft(real, rise_in(p), 10)), 10)
        out.append((k + 1, ft, aimed(p, ball, cup, speed, g.count_read(p, ball, cup)["aim_in"]), aimed(p, ball, cup, speed, 0)))
    return out


def daily_rows(pool, days):
    names = sorted({d["regular"] for d in days})
    holes = zip(*pool.map(daily_part, names))
    return [(h[0][0], h[0][1], len(h), sum(x[2] for x in h), sum(x[3] for x in h)) for h in holes]


# ---------------------------------------------------------------- the parity fixture

MISSES = (None, 0, 1.4, 1.84, 2, 2.28, 2.5, 2.72, 3, 3.16, 3.6, 9)  # feet, on and around the steps


def level_rows():
    out = []
    for m in ("regular", "major"):
        for n in range(9, 26):
            for ft in MISSES:
                lv = g.level(m, n, ft)
                out.append((m, n, "" if ft is None else ft, lv["key"], "" if lv["number"] is None else lv["number"], lv["name"]))
    return out


def rows(fn, args):
    return [{"args": list(a), "result": getattr(g, fn)(*a)} for a in args]


def roll_rows(name):
    """Two putts on each hole and mode: near the one that goes in, and one hit well past or off line."""
    rnd = random.Random(f"roll {name}")
    nine, out = g.load_nine(path(name)), []
    for mode in nine["modes"]:
        for k in range(0, 9, 2):
            p = putt(nine, k, mode)
            v = g.solve(p, p["ball"], p["hole"], g.STIMP[mode])
            for f, turn in ((1, 0), (rnd.choice((0.8, 1.3, 2.6)), rnd.uniform(-0.6, 0.6))):
                w = [f * (v[0] * math.cos(turn) - v[1] * math.sin(turn)), f * (v[0] * math.sin(turn) + v[1] * math.cos(turn))]
                r = g.roll(p, p["ball"], w, p["hole"], g.STIMP[mode])
                out.append({"nine": name, "mode": mode, "hole": k, "v": w, "result": {x: r[x] for x in ("holed", "end", "off_green", "lie")}})
    return out


def read_rows(name):
    """The putt that goes in and the count, on one nine."""
    nine, out = g.load_nine(path(name)), []
    for k in range(len(nine["holes"])):
        p = putt(nine, k, "regular")
        out.append({"nine": name, "mode": "regular", "hole": k, "solve": g.solve(p, p["ball"], p["hole"], 10), "count_read": g.count_read(p, p["ball"], p["hole"])})
    return out


def fixture(pool, days):
    rnd = random.Random("parity")
    modes, courses = ("regular", "major"), ("Bethpage Black", None)
    launch = days[0]["date"]
    keys = {"d": ["20270115", launch, "20260101", "20270230", "2027011", "abc", ""], "m": ["major", "practice", "regular", "MAJOR", ""],
            "h": ["15", ""], "r": ["2", "212", "121221141", "1212211411", "10", "0", "a", ""]}
    states = [("", launch, "20270120"), ("?r=212", launch, "20270120"), ("r=%31%32&m=m%61jor", launch, "20270120"), ("r=4&r=9&d=20270101&d=20270102", launch, "20270120"), ("m=practice&r=212", launch, launch)]
    states += [(f"{k}={v}", launch, "20270120") for k, vs in keys.items() for v in vs]
    states += [("&".join(f"{k}={rnd.choice(vs)}" for k, vs in keys.items()), launch, rnd.choice(("20270120", launch))) for _ in range(60)]
    totals = lambda n: {str(rnd.randint(11, 24)): rnd.randint(1, 60) for _ in range(n)}
    card = lambda: [rnd.choice((1, 1, 2, 2, 2, 3, 4)) for _ in range(9)]
    turn = lambda: rnd.uniform(-12, 12)
    out = {
        "expected_putts": rows("expected_putts", [(m, w) for m in modes for w in WHO]),
        "result_line": rows("result_line", [(m, n, ft, c) for m in modes for n in range(12, 24) for ft in (None, 1, 2.3, 4) for c in courses]),
        "share_text": rows("share_text", [(m, card(), "20270115", ft, c) for m in modes for ft in (None, 0.8, 1.9, 2.4, 3.1, 5) for c in courses for _ in range(3)]),
        "level": rows("level", [(m, n, ft) for m in modes for n in range(9, 26) for ft in (*MISSES, *(rnd.uniform(0, 5) for _ in range(4)))]),
        "rank_line": rows("rank_line", [(rnd.randint(12, 23), totals(n)) for n in range(0, 12) for _ in range(3)] + [(9, {"20": 500}), (30, {"20": 500}), (16, {"16": 50})]),
        "count_in": rows("count_in", [(x / 4,) for x in range(4, 180)]),
        "break_in": rows("break_in", [((turn(), turn()), (turn(), turn()), (turn(), turn())) for _ in range(40)]),
        "side_word": rows("side_word", [(x / 4,) for x in range(-20, 21)]),
        "arrows": rows("arrows", [(x / 20,) for x in range(0, 120)]),
        "side_value": rows("side_value", [(x / 2,) for x in range(0, 181)]),
        "plays_like_ft": rows("plays_like_ft", [(rnd.uniform(2, 40), rnd.uniform(-20, 20), s) for s in (10, 12) for _ in range(20)]),
        "dot_speed": rows("dot_speed", [(rnd.uniform(0.5, 90), s) for s in (10, 12) for _ in range(20)]),
        "grade": rows("grade", [(rnd.uniform(3, 40), rnd.uniform(2, 45), turn() / rnd.choice((1, 10)), rnd.uniform(2, 45), turn() / rnd.choice((1, 10)), rnd.random() < 0.5) for _ in range(120)]),
        "state_from_url": rows("state_from_url", states),
        "day_entry": rows("day_entry", [({"days": days}, d) for d in ("20261229", launch, days[-1]["date"], "20270401", "20280229")]),
    }
    names = nine_names()
    out["roll"] = [r for part in pool.map(roll_rows, names[:: max(1, len(names) // 9)]) for r in part]
    out["read"] = [r for part in pool.map(read_rows, ["practice", *names[::4]]) for r in part]
    return out


# ---------------------------------------------------------------- the words on the page, mirrored from view.js screen()

MONTHS = "January February March April May June July August September October November December".split()


def half_up(x):
    return math.floor(x + 0.5)


def one(x):
    return f"{half_up(x * 10) / 10:.1f}"


def where(mode, file, course, day, today):
    if mode == "practice":
        return "Practice: three putts that teach the read. Nothing counts."
    nine, now, date = "back nine" if file.endswith("-back") else "front nine", day == today, f"{MONTHS[int(day[4:6]) - 1]} {int(day[6:])}"
    if mode == "major":
        when = "The Major" if now else f"The Major, {date}"
        return f"{when}: the {nine} at {course}. Fast greens, no gimmes." if course else f"{when}: nine more greens from nine courses. Fast, no gimmes."
    if not course:
        return f"{'Today, the Saturday mix' if now else f'{date}, a Saturday mix'}: nine greens from nine courses."
    return f"{'Today' if now else date}: the {nine} at {course}."


def rise_in(p):
    return (g.height(p, *p["hole"]) - g.height(p, *p["ball"])) / g.IN


def level_words(mode, p, stimp):
    way = g.side_word(g.break_in(p["ball"], p["hole"], g.solve(p, p["ball"], p["hole"], stimp)))
    return "Level" if way is None else "Level, with break" if mode == "major" else f"Level, breaks {way}"


def putt_words(mode, p, ft, label, number):
    stimp = g.STIMP.get(mode, 10)
    rise = rise_in(p)
    inches = half_up(abs(rise))
    return {
        "hole": f"{'Putt' if mode == 'practice' else 'Hole'} {number}" + (f", {label}" if label else ""),
        "length": f"{ft} ft",
        "rise": f"{'Uphill' if rise > 0 else 'Downhill'} {inches} in" if inches else level_words(mode, p, stimp),
        "speed": f"Green speed: Stimp {stimp}",
    }


def coach(k, p):
    """The first two practice putts. The words for the third come from count_read, which the fixture checks."""
    like = max(1, half_up(g.plays_like_ft(math.hypot(p["hole"][0] - p["ball"][0], p["hole"][1] - p["ball"][1]) / g.FT, rise_in(p), 10)))
    way = "Uphill. Each inch up costs" if k == 0 else "Downhill. Each inch down adds"
    return f"{way} about a foot of roll. Pull until the dot reads {like} ft."


def result(mode, scores, course):
    lv = g.level(mode, sum(scores))
    tile = str(lv["number"]) if lv["number"] else {"tour": "Tour pro", "scratch": "Scratch", "30+": "30+"}[lv["key"]]
    return {"tile": tile, "line": g.result_line(mode, sum(scores), None, course), "name": lv["name"], "tagline": lv["tagline"],
            "putts": str(sum(scores)), "ones": f"{scores.count(1)} of 9"}


def screen(query, launch, today, calendar, nines):
    s = g.state_from_url(query, launch, today)
    entry = g.day_entry(calendar, s["d"])
    mode, scores = s["m"], [int(c) for c in s["r"]]
    practice = mode == "practice"
    file = "practice" if practice else entry[mode]
    out = {"file": file, "where": where(mode, file, entry["course"], s["d"], today),
           "example": "Example round. It does not count." if scores else "", "card": scores}
    if len(scores) == 9:
        return dict(out, result=result(mode, scores, entry["course"]))
    k = len(scores)
    p = putt(nines[file], k, "regular" if practice else mode)
    ft = (8, 8, 12)[k] if practice else g.LENGTHS[mode][k]
    label = "" if entry["course"] or practice else p["course"]
    return dict(out, putt=putt_words(mode, p, ft, label, k + 1 if practice else p["number"]), coach=coach(k, p) if practice else "")


def published(calendar):
    """Launch day for every scenario, then a Saturday, another day and a few addresses the scenarios leave out."""
    days = calendar["days"]
    launch, saturday = days[0]["date"], next(d["date"] for d in days if d["course"] is None)
    entry = {d["date"]: d for d in days}
    nines = {n: g.load_nine(path(n)) for n in {"practice", *(entry[d][m] for d in (launch, saturday) for m in ("regular", "major"))}}
    with open(CASES) as fh:
        cases = json.load(fh)
    show = lambda query, today: {"query": query, "today": today, "screen": screen(query, launch, today, calendar, nines)}
    extra = [(q, saturday) for q in ("", "r=21222", "m=major&r=2", "r=121222232", f"d={launch}", f"d={launch}&m=major&r=222222222", "m=practice&h=40",
                                       "r=111111111", "r=222211111", "r=322222222", "r=332222222")]
    return {"launch": launch, "scenarios": {c["id"]: show(c["url"], launch) for c in cases}, "extra": [show(*x) for x in extra]}


def main():
    with open(path("days")) as fh:
        calendar = json.load(fh)
    os.makedirs(RESULTS, exist_ok=True)
    os.makedirs(os.path.join(SITE, "tests"), exist_ok=True)
    write_csv("expected.csv", ("mode", "who", "putts"), [(m, w, f"{g.expected_putts(m, w):.4f}") for m in ("regular", "major") for w in WHO])
    write_csv("levels.csv", ("mode", "putts", "miss_ft", "key", "number", "name"), level_rows())
    write_json(os.path.join(RESULTS, "published.json"), published(calendar))
    with ProcessPoolExecutor() as pool:
        write_json(os.path.join(SITE, "tests", "parity_fixture.json"), fixture(pool, calendar["days"]))
        write_csv("count.csv", ("lo_ft", "hi_ft", "putts", "count_holed_pct", "straight_holed_pct"), count_rows(pool))
        write_csv("daily.csv", ("hole", "ft", "putts", "count_holed", "straight_holed"), daily_rows(pool, calendar["days"]))


if __name__ == "__main__":
    main()
