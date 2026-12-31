"""023 done contract, PR 1: two rows of rules, and the row a round is played by. Written by the evaluator."""

import datetime as dt
import json
import os

import pytest

import greens as g

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.join(HERE, "..", "..", "..", "site", "nine-greens")
with open(os.path.join(SITE, "tests", "row1.json")) as fh:
    OLD = json.load(fh)
order = lambda lv: 99 if lv["number"] is None else lv["number"]


def newest():
    return g.RULES[-1]


def shift_day(day, n):
    return (dt.datetime.strptime(day, "%Y%m%d") + dt.timedelta(n)).strftime("%Y%m%d")


def holes(name):
    return g.load_nine(os.path.join(SITE, "data", name + ".json"))["holes"]


def test_a_day_picks_the_last_row_that_has_started():
    assert len(g.RULES) >= 2 and g.RULES[1]["from"] >= "20261231"
    assert g.rules_for("20200101")["key"] == g.rules_for("20261230")["key"] == 1
    for before, row in zip(g.RULES, g.RULES[1:]):
        assert before["from"] < row["from"] and before["key"] < row["key"]
        assert g.rules_for(shift_day(row["from"], -1))["key"] == before["key"]
        assert g.rules_for(row["from"])["key"] == g.rules_for(shift_day(row["from"], 1))["key"] == row["key"]
    assert g.rules_for("20991231")["key"] == newest()["key"]


def test_a_key_picks_its_row_on_any_day():
    for row in g.RULES:
        assert g.rules_for("20261230", row["key"])["key"] == g.rules_for("20991231", row["key"])["key"] == row["key"]


def test_the_major_stays_hard():
    for row in g.RULES:
        assert row["cup"]["major"] == 1 and not row["gimmeFt"]["major"]
        assert row["cup"]["regular"] >= 1 and row["gimmeFt"]["regular"] >= 2 and row["stimp"]["regular"] <= row["stimp"]["major"]


def test_a_gimme_is_3_feet_from_the_second_row_on():
    assert [g.rules_for("20991231", key)["gimmeFt"]["regular"] for key in (1, 2)] == [2, 3]


def first(mode):
    row = g.rules_for("20991231", 1)
    return row["stimp"][mode], row["cup"][mode]


@pytest.mark.parametrize("named", [False, True])
def test_every_old_level_stands(named):
    more = {"rules": g.rules_for("20991231", 1)} if named else {}
    for mode, putts, miss_ft, shift, number in OLD["level"]:
        assert g.level(mode, putts, miss_ft, shift, **more)["number"] == number, (mode, putts, miss_ft)


@pytest.mark.parametrize("named", [False, True])
def test_every_old_roll_stands(named):
    ground = {}
    for name, mode, k, v, holed, end in OLD["roll"]:
        h = ground.setdefault(name, holes(name))[k]
        p = h["putts"][mode]
        r = g.roll(h, p["ball"], v, p["hole"], *(first(mode) if named else (g.STIMP[mode],)))
        assert r["holed"] == holed and r["end"] == pytest.approx(end, abs=1e-9), (name, k)


@pytest.mark.parametrize("mode", ["regular", "major"])
def test_the_new_scale_keeps_its_order(mode):
    rules, misses = newest(), (0, 0.9, 1.5, 2.1, 3)
    for putts in range(9, 30):
        here = [order(g.level(mode, putts, ft, 0, rules)) for ft in misses]
        assert here == sorted(here), "a closer miss reads worse"
        assert here[-1] <= order(g.level(mode, putts + 1, 0, 0, rules)), "fewer putts read worse"
    assert g.level(mode, 81, None, 0, rules)["number"] is None


def test_the_names_all_have_a_place_on_the_new_scale():
    rules = newest()
    names = {g.level("regular", putts, ft, 0, rules)["key"] for putts in range(9, 40) for ft in (0.5, 0.9, 1.2, 1.5, 1.8, 2.1)}
    assert names >= {"tour", "1-5", "6-10", "11-15", "16-20", "21-25", "26-30", "30+"}


@pytest.mark.parametrize("args,pace_text,off_in", [
    ((8, 9, 1, 9, 1, True), "Pace: good.", 0),
    ((8, 9, 0, 9, 1.2, True), "Pace: good.", 0),  # 2 inches: the line is inside the hole
    ((12, 9, 1, 12.2, 1, False), "Pace: short, pull to 12 ft.", 0),
    ((8, 11, 0, 9, 0, True), "Pace: long, pull to 9 ft.", 0),
    ((8, 9, 0, 9, 2, True), "Pace: good.", 3.3524),  # plus is left
    ((8, 9, 3, 9, 1, True), "Pace: good.", -3.3524),
    ((8, 9, 120, 9, 0, True), "Pace: good.", None)])
def test_the_advice_splits_into_pace_and_aim(args, pace_text, off_in):
    r = g.grade(*args)
    assert r["pace_text"] == pace_text and r["text"].startswith(pace_text + " Aim: ")
    assert r["off_in"] is None if off_in is None else r["off_in"] == pytest.approx(off_in, abs=1e-3)
