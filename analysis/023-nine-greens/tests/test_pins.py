"""The pool of greens tournaments deal from, and the rule for a fair putt that it shares with the nines. See greens/pins.py.

site/nine-greens/tests/pool.test.mjs solves every putt in the browser's model. Here a sample of 200 is solved in Python.
"""

import functools
import json
import math
import os
import random
import sys

import pytest

import greens as g
from test_contract_courses import DATA, check_putt

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "greens"))
import build  # noqa: E402
import pins  # noqa: E402

GREENS = pins.course_greens()
GAME = g.game_rules(g.rules_for("", 3), "regular")


@functools.cache
def pool(name):
    """A file of the pool as it ships, read the way a nine is."""
    return g.load_nine(os.path.join(pins.POOL, name + ".json"))


@pytest.mark.parametrize("nine,number", [("bethpage-black-front", 7), ("memorial-park-front", 2), ("whistling-straits-back", 17)])
def test_place_returns_the_putts_that_ship(nine, number):
    h = next(h for h in g.load_nine(os.path.join(DATA, nine + ".json"))["holes"] if h["number"] == number)
    for mode, putt in h["putts"].items():
        k = (number - 1) % 9
        assert build.place(h, g.LENGTHS[mode][k], mode, build.KIND[mode][k], 0) == putt, mode


def test_200_putts_of_the_pool_are_fair_and_go_in():
    every = [(name, k) for name in GREENS for k in range(len(pool(name)["pins"]))]
    assert len(every) == 8748
    for name, k in random.Random("sample").sample(every, 200):
        *spots, ft = pool(name)["pins"][k]
        ball, hole = spots[:2], spots[2:]
        h = dict(pool(name)["holes"][0], ball=ball, hole=hole)
        check_putt(h, ft, 3.1, 6.0)
        v = g.solve(h, ball, hole, GAME["stimp"], GAME["cup"])
        dx, dy = hole[0] - ball[0], hole[1] - ball[1]
        assert abs(math.atan2(v[1] * dx - v[0] * dy, v[0] * dx + v[1] * dy)) < math.radians(18), (name, k)
        assert g.roll(h, ball, v, hole, GAME["stimp"], GAME["cup"])["holed"], (name, k)


def test_200_strokes_end_where_they_did():
    with open(pins.STROKES) as fh:
        strokes = json.load(fh)
    assert len(strokes) == 200
    for s in strokes:
        d = pool(s["green"])
        bx, by, hx, hy, _ = d["pins"][s["pin"]]
        r = g.roll(d["holes"][0], (bx, by), s["v"], (hx, hy), GAME["stimp"], GAME["cup"])
        assert r["holed"] == s["holed"] and math.dist(r["end"], s["end"]) <= 1e-9 and math.dist(r["lie"], s["lie"]) <= 1e-9, s


def test_the_same_nine_gives_the_same_green():
    nine, hole = GREENS["bb07"]
    made = pins.pool_file(nine, hole, [p for ft in (14, 25) for p in pins.pins_of(("bb07", hole, ft))])
    with open(os.path.join(pins.POOL, "bb07.json")) as fh:
        ships = json.load(fh)
    assert made == dict(ships, pins=[p for p in ships["pins"] if p[4] in (14, 25)])


def test_a_published_green_is_never_written_over(tmp_path):
    there = dict(pool=str(tmp_path / "pool"), hashes=str(tmp_path / "hashes.json"))
    look = lambda: {p.name: p.read_text() for p in tmp_path.rglob("*.json")}
    pins.publish({"bb01": {"pins": [1]}}, **there)
    pins.publish({"bb01": {"pins": [1]}, "bb02": {"pins": [2]}}, **there)
    before = look()
    with pytest.raises(SystemExit, match="bb01.json: A published green never changes"):
        pins.publish({"bb01": {"pins": [3]}, "bb03": {"pins": [4]}}, **there)
    assert look() == before and set(before) == {"bb01.json", "bb02.json", "hashes.json"}
