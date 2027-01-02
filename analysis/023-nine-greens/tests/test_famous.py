"""The famous putts: the list, one file for each, the calendar's keys and the places. Rules in SPEC_2.md, section 7."""

import functools
import json
import math
import os
import re

import pytest

import greens as g

SITE = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", "site", "nine-greens"))
DATA = os.path.join(SITE, "data")


@functools.cache
def read(name):
    with open(os.path.join(DATA, name + ".json")) as fh:
        return json.load(fh)


PUTTS = read("famous")["putts"]
DAYS = read("days")["days"]
BY_ID = {p["id"]: p for p in PUTTS}
famous_putt = pytest.mark.parametrize("p", PUTTS, ids=lambda p: p["id"])


def hole_of(p):
    d = g.load_nine(os.path.join(DATA, f"famous-{p['id']}.json"))
    return d, d["holes"][0], d["holes"][0]["putts"]["regular"]


def test_enough_putts_each_with_one_file():
    assert len(PUTTS) == len(BY_ID) >= 8
    assert {f[7:-5] for f in os.listdir(DATA) if f.startswith("famous-")} == set(BY_ID)


@famous_putt
def test_list_entry(p):
    assert set(p) == {"id", "player", "event", "year", "course", "place", "hole", "ft", "for", "why", "story", "placed", "sources"}
    assert p["id"].endswith(f"-{p['year']}") and 1 <= p["hole"] <= 18 and p["for"] in ("birdie", "par", "eagle")
    assert p["sources"] and all(s["title"] and s["url"].startswith("https://") for s in p["sources"])
    assert "chose" in p["placed"], "the page must say the spots are ours"
    assert not re.search("[—–]", p["why"] + p["story"] + p["placed"])
    assert len(p["why"].split()) <= 12  # one line over the putt


@famous_putt
def test_file(p):
    d, h, putt = hole_of(p)
    assert os.path.getsize(os.path.join(DATA, f"famous-{p['id']}.json")) < 40 * 1024
    assert d["course"] == h["course"] == p["course"] and h["number"] == p["hole"] and d["license"] == "ODbL-1.0"
    assert d["modes"] == ["regular"] and len(d["holes"]) == 1 and len(h["z_mm"]) == h["nx"] * h["ny"]
    assert [s["course"] for s in d["surveys"]] == [p["course"]] and d["surveys"][0]["dataset"] and d["surveys"][0]["flown"]
    assert math.dist(putt["ball"], putt["hole"]) / g.FT == pytest.approx(p["ft"], abs=0.05)


@famous_putt
def test_a_line_goes_in(p):
    _, h, putt = hole_of(p)
    assert g.on_green(h, *putt["ball"]) and g.on_green(h, *putt["hole"])
    v = g.solve(h, putt["ball"], putt["hole"], 10)
    assert g.roll(h, putt["ball"], v, putt["hole"], 10)["holed"]


@famous_putt
def test_a_ball_can_lie_there(p):
    """At Stimp 10 a ball rolls off 7.8%, and faster greens hold less. A steeper spot than this is not where a ball stopped."""
    _, h, putt = hole_of(p)
    for spot, most in (("ball", 6.5), ("hole", 4)):
        assert 100 * math.hypot(*g.slope(h, *putt[spot])) <= most, spot


# How far left of the hole the line starts, in feet at the hole, against what reports say. FAMOUS.md has both numbers.
BREAKS = {"spaun-2025": (5, 12), "woods-2008": (-0.3, -0.05), "leonard-1999": (4, 5), "nicklaus-1986": (-0.7, -0.1), "mickelson-2004": (-2, -0.3),
          "scott-2013": (0.7, 1), "kaymer-2012": (-0.18, 0), "rahm-2021": (5.5, 6.5), "schauffele-2024": (-0.4, 0),
          "vu-2023": (-1.5, -0.3), "pak-1998": (-0.15, 0.15)}


@pytest.mark.parametrize("i", BREAKS)
def test_break_agrees_with_the_reports(i):
    _, h, putt = hole_of(BY_ID[i])
    (bx, by), (hx, hy) = putt["ball"], putt["hole"]
    v = g.solve(h, putt["ball"], putt["hole"], 10)
    turn = math.remainder(math.atan2(v[1], v[0]) - math.atan2(hy - by, hx - bx), 2 * math.pi)
    lo, hi = BREAKS[i]
    assert lo <= math.tan(turn) * BY_ID[i]["ft"] <= hi


# Our own numbers in `placed`, and the feet of aim that make each one true. The spots were picked at Stimp 10, so a new green speed moves these.
PRINTED = {"spaun-2025": ("Stimp 9, the putt has to start about 10 feet to the left", 9.5, 10.5),
           "scott-2013": ("Stimp 9, so ours breaks less than two cups", 0.18, 8.5 / 12),
           "rahm-2021": ("Stimp 9, so ours breaks about 5 feet", 4.5, 5.5)}


def aim_ft(i, rules):
    """Feet left of the hole that the line in starts, by the day's rules. It must go in."""
    _, h, putt = hole_of(BY_ID[i])
    ball, hole, stimp, cup = putt["ball"], putt["hole"], rules["stimp"]["regular"], rules["cup"]["regular"]
    v = g.solve(h, ball, hole, stimp, cup)
    assert g.roll(h, ball, v, hole, stimp, cup)["holed"]
    return g.break_in(ball, hole, v) / 12


@pytest.mark.parametrize("i", PRINTED)
def test_the_page_prints_the_break_of_the_green_as_played(i):
    said, lo, hi = PRINTED[i]
    assert said in BY_ID[i]["placed"]
    assert g.RULES[-1]["stimp"]["regular"] == 9
    assert lo <= aim_ft(i, g.RULES[-1]) <= hi


@famous_putt
def test_a_line_goes_in_by_todays_rules(p):
    aim_ft(p["id"], g.RULES[-1])


def test_calendar():
    n = len(DAYS)
    assert next(d for d in DAYS if d["date"] == "20261231")["ninth"] == "spaun-2025"
    for i, d in enumerate(DAYS):
        assert d["ninth"] in BY_ID and d["famous"] in BY_ID, d["date"]
        ahead = [DAYS[(i + k) % n]["ninth"] for k in range(8)]  # today and the next seven days, across the repeat
        assert d["famous"] not in ahead, d["date"]
    for key in ("ninth", "famous"):
        row = [d[key] for d in DAYS]
        assert set(row) == set(BY_ID)
        assert all(row[i] != row[(i + k) % n] for i in range(n) for k in range(1, 7)), f"{key} comes back within a week"


def test_mix_days_name_their_courses():
    for d in DAYS:
        if d["course"]:
            assert "courses" not in d
            continue
        names = {m: [h["course"] for h in read(d[m])["holes"]] for m in ("regular", "major")}
        assert d["courses"] == {"regular": names["regular"][:8], "major": names["major"]}, d["date"]


def test_a_mix_never_names_a_course_twice():
    """Eight greens from eight courses, then the famous putt on a ninth."""
    for d in DAYS:
        if d["course"] is None:
            seen = [*d["courses"]["regular"], BY_ID[d["ninth"]]["course"]]
            assert len(set(seen)) == 9, d["date"]


def test_every_course_has_a_place():
    with open(os.path.join(SITE, "places.js")) as fh:
        rows = re.findall(r'^  "([^"]+)": \{ city: "([^"]+)", fact: "([^"]+)", source: "(https://[^"]+)" \},$', fh.read(), re.M)
    need = {p["course"] for p in PUTTS} | {h["course"] for d in DAYS for m in ("regular", "major") for h in read(d[m])["holes"]}
    assert {r[0] for r in rows} == need
    assert all(fact.endswith(".") for _, _, fact, _ in rows)
    assert all(p["place"] == city for p in PUTTS for name, city, _, _ in rows if name == p["course"])
