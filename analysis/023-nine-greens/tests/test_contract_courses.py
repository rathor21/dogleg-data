"""023 done contract, the shipped ground: every nine, the practice putts and the calendar.

The tests read each file through greens.load_nine, so how the heights are packed is the builder's choice.
They measure slope on the decoded ground themselves. See ../CONTRACT.md, "The ground". Written by the evaluator.
"""

import datetime as dt
import glob
import json
import math
import os

import pytest

import greens as g

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
DATA = os.path.join(REPO, "site", "nine-greens", "data")
FT, IN = 0.3048, 0.0254
NINES = sorted(p for p in glob.glob(os.path.join(DATA, "*.json"))
               if os.path.basename(p) not in ("days.json", "practice.json") and not os.path.basename(p).startswith("famous"))
name = lambda p: os.path.basename(p)[:-5]


def height(h, x, y):
    u, v = (x - h["x0"]) / h["step"], (y - h["y0"]) / h["step"]
    u, v = min(max(u, 0), h["nx"] - 1), min(max(v, 0), h["ny"] - 1)
    i, j = min(int(u), h["nx"] - 2), min(int(v), h["ny"] - 2)
    a, b, k, n, z = u - i, v - j, j * h["nx"] + i, h["nx"], h["z_mm"]
    return ((z[k] * (1 - a) + z[k + 1] * a) * (1 - b) + (z[k + n] * (1 - a) + z[k + n + 1] * a) * b) / 1000


def grade(h, x, y):
    return (height(h, x + 0.5, y) - height(h, x - 0.5, y), height(h, x, y + 0.5) - height(h, x, y - 0.5))


def slope_pct(h, x, y):
    return 100 * math.hypot(*grade(h, x, y))


def inside(poly, x, y):
    c = False
    for (x1, y1), (x2, y2) in zip(poly, poly[1:] + poly[:1]):
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            c = not c
    return c


def edge(poly, x, y):
    best = 1e9
    for (x1, y1), (x2, y2) in zip(poly, poly[1:] + poly[:1]):
        dx, dy = x2 - x1, y2 - y1
        L = dx * dx + dy * dy
        t = min(max(((x - x1) * dx + (y - y1) * dy) / L, 0), 1) if L else 0
        best = min(best, math.hypot(x - x1 - t * dx, y - y1 - t * dy))
    return best


def on_line(h, n=None):
    (bx, by), (hx, hy) = h["ball"], h["hole"]
    n = max(4, math.ceil(math.hypot(hx - bx, hy - by) / 0.25))
    return [(bx + (hx - bx) * i / n, by + (hy - by) * i / n) for i in range(n + 1)]


def check_putt(h, ft, near_hole, line):
    who = (h["course"], h["number"])
    green = [list(p) for p in h["green"]]
    assert len(h["z_mm"]) == h["nx"] * h["ny"] and all(isinstance(z, int) for z in h["z_mm"]), who
    assert h["step"] == 0.5, who
    (bx, by), (hx, hy) = h["ball"], h["hole"]
    assert math.hypot(hx - bx, hy - by) / FT == pytest.approx(ft, abs=0.05), who
    assert inside(green, hx, hy) and edge(green, hx, hy) >= 3.5, (who, "hole too near the edge")
    assert inside(green, bx, by) and edge(green, bx, by) >= 1.5, (who, "ball too near the edge")
    around = [(hx, hy)] + [(hx + r * math.cos(a * math.pi / 8), hy + r * math.sin(a * math.pi / 8))
                           for r in (0.3, 0.6, 0.9) for a in range(16)]
    assert max(slope_pct(h, *p) for p in around) <= near_hole, (who, "slope at the hole")
    assert max(slope_pct(h, *p) for p in on_line(h)) <= line, (who, "slope on the line")


@pytest.fixture(scope="module")
def nines():
    assert NINES, "no course files in site/nine-greens/data"
    return {name(p): g.load_nine(p) for p in NINES}


def calendar():
    with open(os.path.join(DATA, "days.json")) as fh:
        return json.load(fh)["days"]


def test_enough_courses_and_both_nines(nines):
    courses = {}
    for n, d in nines.items():
        if n.startswith("mix-"):
            continue
        assert n.endswith(("-front", "-back")), n
        courses.setdefault(d["course"], set()).add(n.rsplit("-", 1)[1])
    assert len(courses) >= 9 and all(v == {"front", "back"} for v in courses.values()), courses


@pytest.mark.parametrize("path", NINES, ids=name)
def test_nine(path):
    """The first putts play as regular on some days and as The Major on others, so a nine holds both sets."""
    assert os.path.getsize(path) <= 150 * 1024
    d, n = g.load_nine(path), name(path)
    assert d["license"] == "ODbL-1.0"
    holes = d["holes"]
    first = 10 if n.endswith("-back") else 1
    assert [h["number"] for h in holes] == list(range(first, first + 9))
    names = {h["course"] for h in holes}
    assert len(names) == 9 if n.startswith("mix-") else names == {d["course"]}
    assert {s["course"] for s in d["surveys"]} == names
    for s in d["surveys"]:
        assert s["dataset"] and dt.date.fromisoformat(s["read"])
    for h in holes:
        assert h["par"] in (3, 4, 5) and 80 <= h["yards"] <= 700, (h["course"], h["number"])
    assert d["modes"] and set(d["modes"]) <= {"regular", "major"}
    for mode in d["modes"]:
        near, line = (3.1, 6.0) if mode == "regular" else (2.6, 4.5)
        rises, across = [], []
        for h, ft in zip(holes, g.LENGTHS[mode]):
            p = dict(h, **h["putts"][mode])
            check_putt(p, ft, near, line)
            v = g.solve(p, p["ball"], p["hole"], g.STIMP[mode])
            assert g.roll(p, p["ball"], v, p["hole"], g.STIMP[mode])["holed"], (h["course"], h["number"], mode)
            (bx, by), (hx, hy) = p["ball"], p["hole"]
            L = math.hypot(hx - bx, hy - by)
            rises.append((height(p, hx, hy) - height(p, bx, by)) / IN)
            pts = [grade(p, *q) for q in on_line(p)]
            across.append(100 * abs(sum(-gx * (hy - by) + gy * (hx - bx) for gx, gy in pts)) / L / len(pts))
        assert max(rises) >= 2 and min(rises) <= -2, (n, mode, "needs an uphill and a downhill putt")
        assert max(across) >= 1, (n, mode, "needs a sidehill putt")


def test_practice_goes_in_when_the_player_follows_the_coaching():
    d = g.load_nine(os.path.join(DATA, "practice.json"))
    assert len(d["holes"]) == 3
    for k, (h, ft) in enumerate(zip(d["holes"], (8, 8, 12))):
        p = dict(h, **h["putts"]["regular"])
        check_putt(p, ft, 3.1, 6.0)
        (bx, by), (hx, hy) = p["ball"], p["hole"]
        plays = g.plays_like_ft(ft, (height(p, hx, hy) - height(p, bx, by)) / IN, 10)
        assert (plays >= ft + 1, plays <= ft - 1, True)[k], "putt 1 is uphill, putt 2 downhill"
        aim = 0
        if k == 2:
            read = g.count_read(p, p["ball"], p["hole"])
            assert abs(read["count"]) >= 3, "the counting lesson needs something to count"
            aim = read["aim_in"] * IN
        L = math.hypot(hx - bx, hy - by)
        ux, uy = (hx - bx) / L, (hy - by) / L
        tx, ty = hx - uy * aim - bx, hy + ux * aim - by  # the ring, `aim` left of the hole
        s = g.dot_speed(math.floor(plays + 0.5), 10) / math.hypot(tx, ty)
        assert g.roll(p, p["ball"], (tx * s, ty * s), p["hole"], 10)["holed"], f"practice putt {k + 1}"


# ---------------------------------------------------------------- the calendar

def day(e):
    return dt.datetime.strptime(e["date"], "%Y%m%d").date()


def test_calendar_has_whole_weeks_and_no_gap():
    """It repeats from the start when it runs out, so only whole weeks keep the mix on Saturday."""
    c = calendar()
    assert len(c) >= 63 and len(c) % 7 == 0
    assert all((day(b) - day(a)).days == 1 for a, b in zip(c, c[1:]))


def test_every_day_has_both_files(nines):
    for e in calendar():
        r, m = nines[e["regular"]], nines[e["major"]]
        assert "regular" in r["modes"] and "major" in m["modes"], e
        ends = {e["regular"].rsplit("-", 1)[1], e["major"].rsplit("-", 1)[1]}
        assert ends == {"front", "back"}, e
        if day(e).weekday() == 5:
            assert e["regular"].startswith("mix-") and e["major"].startswith("mix-") and e["course"] is None, e
            assert e["regular"].endswith("-front"), "holes 1 to 9 on the regular card"
        else:
            assert not e["regular"].startswith("mix-") and e["course"] == r["course"] == m["course"], e


def test_no_course_returns_within_ten_days():
    """Counted across the repeat too. The Major uses the course's other nine, so the course is what repeats."""
    c = calendar()
    last = {}
    for i in range(2 * len(c)):
        course = c[i % len(c)]["course"]
        if course is not None:
            assert i - last.get(course, -99) >= 10, (course, c[i % len(c)]["date"])
            last[course] = i


def test_saturdays_differ():
    mixes = [e["regular"] for e in calendar() if day(e).weekday() == 5]
    assert all(a != b for a, b in zip(mixes, mixes[1:] + mixes[:1]))
