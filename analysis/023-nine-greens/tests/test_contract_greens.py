"""023 done contract, the model: rules, words and the roll. See ../CONTRACT.md. Written by the evaluator."""

import math
import random
import re
import time

import pytest

import greens as g

FT = 0.3048
A10 = 1.83 ** 2 / (2 * FT * 10)  # 012, level deceleration at Stimp 10, m/s^2
A12 = 1.83 ** 2 / (2 * FT * 12)


def plane(gx=0.0, gy=0.0, half=20, green=None):
    """Decoded ground (CONTRACT.md, "The ground"): height rises gx per metre in x and gy per metre in y."""
    n = half * 4 + 1
    z = [round(1000 * (gx * (-half + i * 0.5) + gy * (-half + j * 0.5))) for j in range(n) for i in range(n)]
    box = [[-half, -half], [half, -half], [half, half], [-half, half]]
    return {"x0": -half, "y0": -half, "step": 0.5, "nx": n, "ny": n, "z_mm": z, "green": green or box}


# ---------------------------------------------------------------- the card

def test_constants():
    assert {k: tuple(v) for k, v in g.LENGTHS.items()} == {
        "regular": (8, 14, 5, 25, 10, 4, 12, 35, 6), "major": (10, 20, 6, 30, 14, 8, 25, 12, 40)}
    assert g.STIMP == {"regular": 10, "major": 12}
    assert g.GIMME_FT == 2 and g.COUNT_IN == 1.5


@pytest.mark.parametrize("ft,who,pct", [
    (15, 0, 12), (20, 10, 12), (24, 5, 12), (25, 0, 6), (40, 30, 6),
    (20, 15, 10.762), (20, 30, 7.919)])  # never more than the same golfer from 14 ft
def test_one_putt_past_14(ft, who, pct):
    assert g.one_putt_pct(ft, who) == pytest.approx(pct, abs=0.001)


def test_one_putt_inside_14_is_015():
    assert g.one_putt_pct(8, 15) == pytest.approx(22.724, abs=0.01)  # what the shipped 015 page gives
    assert g.one_putt_pct(4, 0) > g.one_putt_pct(4, 15) > g.one_putt_pct(4, 30)


@pytest.mark.parametrize("ft,who,pct", [
    (4, 0, 2), (14, 30, 2),
    (20, 3, 9.43), (20, 8, 15.08), (20, 13, 16.20), (24, 0, 9.43),
    (25, 3, 19.61), (25, 8, 25.59), (25, 13, 26.90), (40, 0, 19.61), (40, 30, 26.90),
    (25, 5.5, 22.60), (20, 10.5, 15.64),
    (4, "tour", 0.12), (5, "tour", 0.30), (10, "tour", 0.63), (20, "tour", 1.84), (25, "tour", 8.71)])
def test_three_putt(ft, who, pct):
    assert g.three_putt_pct(ft, who) == pytest.approx(pct, abs=1e-6)


@pytest.mark.parametrize("mode,who,putts", [
    ("regular", 0, 15.673), ("regular", 5, 16.021), ("regular", 10, 16.374), ("regular", 15, 16.713),
    ("regular", 20, 16.871), ("regular", 25, 17.121), ("regular", 30, 17.177), ("regular", "tour", 14.290),
    ("major", 0, 17.014), ("major", 15, 17.821), ("major", 30, 18.099), ("major", "tour", 15.807)])
def test_expected_putts(mode, who, putts):
    assert g.expected_putts(mode, who) == pytest.approx(putts, abs=0.0015)


@pytest.mark.parametrize("mode", ["regular", "major"])
def test_expected_putts_never_falls_as_handicap_rises(mode):
    v = [g.expected_putts(mode, h) for h in range(31)]
    assert all(b >= a - 1e-9 for a, b in zip(v, v[1:])) and g.expected_putts(mode, "tour") < v[0]


def test_one_putt_never_rises_with_length():
    for who in (0, 15, 30, "tour"):
        v = [g.one_putt_pct(ft, who) for ft in range(4, 41)]
        assert all(b <= a + 1e-9 for a, b in zip(v, v[1:])), who


@pytest.mark.parametrize("bad", [-1, 31, float("nan"), None, "15", True])
def test_bad_handicap(bad):
    with pytest.raises(ValueError):
        g.expected_putts("regular", bad)


def test_bad_mode():
    with pytest.raises(ValueError):
        g.expected_putts("practice", 15)


NAMES = [  # worst number of the group, key, name, tagline
    (-8, "better", "The Cheat Code", "Check that putter for magnets."),
    (-4, "tour", "Tour Pro", "Quit your job. Tell your boss we said so."),
    (-1, "plus", "The Ringer", "Nobody believes you play twice a month."),
    (0, "scratch", "Scratch", "Your friends have stopped betting you."),
    (5, "1-5", "The Stick", "Nobody in your group offers you strokes."),
    (10, "6-10", "The Sandbagger", "And that's the handicap you're telling people?"),
    (15, "11-15", "The Weekend Warrior", "Dangerous on Saturday. Missing by Sunday."),
    (20, "16-20", "The Bogey Machine", "Reliable. In the worst way."),
    (25, "21-25", "The Hack", "The putter says it was you."),
    (30, "26-30", "The Certified Hack", "Somebody yelled fore. On a putt.")]
PAST = ("30+", "The Lawn Mower", "You covered more grass than the greens crew.")
MISSES = [None, *(i / 20 for i in range(0, 100))]  # feet
FAMOUS_FT = (3, 6, 12, 18, 25, 64)
order = lambda lv: 99 if lv["number"] is None else lv["number"]


@pytest.mark.parametrize("ft", FAMOUS_FT)
def test_the_number_alone_picks_the_name(ft):
    seen = set()
    for putts in range(9, 30):
        for miss_ft in MISSES:
            v = g.level("regular", putts, miss_ft, g.famous_shift(ft))
            n = v["number"]
            assert n is None or type(n) is int and -10 <= n <= 30, v
            assert (v["key"], v["name"], v["tagline"]) == (PAST if n is None else next(r[1:] for r in NAMES if n <= r[0]))
            seen.add(v["key"])
    assert seen >= {"better", "tour", "plus", "scratch", "30+"}, "a round can score better than a 0"


@pytest.mark.parametrize("who,number", [("tour", -5), (0, 0), (5, 5), (10, 10), (15, 15)])
def test_the_scale_follows_the_putts_real_golfers_take(who, number):
    """A golfer's average is no whole number, so the shift carries the fraction."""
    real = g.expected_putts("regular", who)
    putts = round(real)
    assert g.level("regular", putts, None, putts - real)["number"] == number
    assert g.level("major", putts + 2, None, putts - real)["number"] == number


@pytest.mark.parametrize("putts,close,middle,far", [
    (9, -10, -10, -10), (12, -8, -7, -7), (13, -7, -7, -6), (14, -6, -6, -5), (15, -4, -3, -1),
    (16, 0, 5, 11), (17, 13, 17, 19), (18, 20, 22, 24), (19, 25, 27, 30), (20, 30, None, None), (24, None, None, None)])
def test_level_by_putts_and_misses(putts, close, middle, far):
    for mode, n in (("regular", putts), ("major", putts + 2)):
        assert [g.level(mode, n, ft)["number"] for ft in (0.8, None, 2.2)] == [close, middle, far]
        assert g.level(mode, n, 1.5) == g.level(mode, n), "no misses to measure sits in the middle"


@pytest.mark.parametrize("mode", ["regular", "major"])
@pytest.mark.parametrize("ft", FAMOUS_FT)
def test_fewer_putts_never_read_worse(mode, ft):
    shift = g.famous_shift(ft)
    for putts in range(9, 30):
        worst = max(order(g.level(mode, putts, miss, shift)) for miss in MISSES)
        best = min(order(g.level(mode, putts + 1, miss, shift)) for miss in MISSES)
        assert worst <= best, (putts, worst, best)


def test_closer_misses_never_read_worse():
    for putts in range(9, 25):
        v = [order(g.level("regular", putts, ft)) for ft in MISSES[1:]]
        assert v == sorted(v), putts


def test_level_ends():
    assert g.level("regular", 9)["number"] == g.level("major", 9)["number"] == -10
    assert g.level("regular", 81)["key"] == g.level("major", 81)["key"] == "30+"
    with pytest.raises(ValueError):
        g.level("practice", 16)


def test_famous_shift_is_what_the_longer_putt_costs():
    cost = lambda ft: 2 - g.one_putt_pct(ft, 15) / 100 + g.three_putt_pct(ft, 15) / 100
    assert g.famous_shift(6) == 0
    for ft in FAMOUS_FT:
        assert g.famous_shift(ft) == pytest.approx(cost(ft) - cost(6), abs=1e-9)
    assert -1 < g.famous_shift(3) < 0 < g.famous_shift(12) < g.famous_shift(64) < 1
    assert g.level("regular", 16, 2.5, g.famous_shift(64))["number"] < g.level("regular", 16, 2.5)["number"]


@pytest.mark.parametrize("mode", ["regular", "major"])
def test_band_putts_are_the_totals_that_reach_each_name(mode):
    reach = {}
    for putts in range(9, 82):
        for i in range(101):
            reach.setdefault(g.level(mode, putts, 3 * i / 100)["key"], []).append(putts)
    got = {b["key"]: (b["fewest"], b["most"]) for b in g.band_putts(mode)}
    assert list(got) == [*(r[1] for r in NAMES), "30+"]
    assert got == {k: (min(v), max(v)) for k, v in reach.items()}


@pytest.mark.parametrize("number,tile,words", [
    (-10, "+10", "a +10 handicap"), (-8, "+8", "a +8 handicap"), (-1, "+1", "a +1 handicap"), (0, "Scratch", "a scratch golfer"),
    (1, "1", "a 1 handicap"), (8, "8", "an 8 handicap"), (11, "11", "an 11 handicap"), (18, "18", "an 18 handicap"), (12, "12", "a 12 handicap"),
    (30, "30", "a 30 handicap"), (None, "30+", "a 30-plus handicap")])
def test_how_a_handicap_is_written(number, tile, words):
    assert g.tile(number) == tile and g.golfer({"number": number}) == words


@pytest.mark.parametrize("mode,putts,miss_ft,course,want", [
    ("regular", 16, 4.0, "Bethpage Black", "You putted like an 11 handicap at Bethpage Black."),
    ("regular", 17, 0.8, "Bethpage Black", "You putted like a 13 handicap at Bethpage Black."),
    ("regular", 16, 0.8, None, "You putted like a scratch golfer on today's mix."),
    ("regular", 15, None, None, "You putted like a +3 handicap on today's mix."),
    ("major", 20, 0.8, "Bethpage Black", "You putted like a 20 handicap at Bethpage Black."),
    ("major", 25, 2.0, "Bethpage Black", "You putted like a 30-plus handicap at Bethpage Black.")])
def test_result_line(mode, putts, miss_ft, course, want):
    assert g.result_line(mode, putts, miss_ft, course) == want


def test_result_line_counts_the_famous_putt():
    shift = g.famous_shift(64)
    assert g.result_line("regular", 16, None, None, shift) == f"You putted like {g.golfer(g.level('regular', 16, None, shift))} on today's mix."


@pytest.mark.parametrize("putts,took,want", [
    (1, 1, "You holed it in 1, same as J.J. Spaun."), (2, 1, "You took 2. J.J. Spaun took 1."),
    (1, 2, "You holed it in 1. J.J. Spaun took 2."), (2, 2, "You took 2, same as J.J. Spaun.")])
def test_famous_line(putts, took, want):
    assert g.famous_line(putts, "J.J. Spaun", took) == want


CARD = [1, 2, 1, 2, 2, 1, 2, 4, 2]
SPAUN = {"player": "J.J. Spaun", "event": "U.S. Open", "year": 2025, "ft": 64}


def test_share_text():
    assert g.share_text("regular", CARD, "20261230", 1.2, "Bethpage Black", 0, "Justin Rose", 20) == (
        "Nine Greens at Bethpage Black: 17 putts\nI putted like a 15 handicap. Like Justin Rose.\n⛳🟢⛳🟢🟢⛳🟢⚪🟢\n"
        "Top 20% today. Beat that:\nhttps://doglegdata.com/nine-greens/beat/17/?d=20261230&c=121221242")
    assert g.share_text("major", [2] * 9, "20261230", None, "Bethpage Black") == (
        "Nine Greens, The Major at Bethpage Black: 18 putts\nI putted like a 5 handicap. The Stick.\n" + "🟢" * 9 +
        "\nBeat that:\nhttps://doglegdata.com/nine-greens/beat/18/?d=20261230&m=major&c=222222222")


@pytest.mark.parametrize("mode,first", [
    ("regular", "Nine Greens, the Saturday mix: 17 putts"), ("major", "Nine Greens, The Major on the Saturday mix: 17 putts")])
def test_share_text_on_a_mix(mode, first):
    assert g.share_text(mode, CARD, "20270102").split("\n")[0] == first


@pytest.mark.parametrize("n,said,square,dare", [(1, "I holed it in 1.", "⛳", "Match that:"), (3, "I took 3.", "⚪", "Beat that:")])
def test_share_text_in_famous_putts(n, said, square, dare):
    assert g.share_text("famous", [n], "20261230", famous=SPAUN).split("\n") == [
        "J.J. Spaun's 64-footer, 2025 U.S. Open", said, square, dare, f"https://doglegdata.com/nine-greens/beat/famous-{n}/?d=20261230&m=famous&c={n}"]


@pytest.mark.parametrize("scores,miss_ft,line", [
    ([1] * 9, None, "I putted like a +10 handicap. The Cheat Code."),
    ([2] * 7 + [1] * 2, 0.8, "I putted like a scratch golfer."),  # its nickname would repeat the level
    ([3] * 9, None, "I putted like a 30-plus handicap. The Lawn Mower.")])
def test_share_text_without_a_golfer(scores, miss_ft, line):
    assert g.share_text("regular", scores, "20261230", miss_ft, "Bethpage Black").split("\n")[1] == line


def test_share_text_counts_the_famous_putt_on_hole_9():
    shift = g.famous_shift(64)
    said = g.share_text("regular", CARD, "20261230", 2.0, "Bethpage Black", shift).split("\n")[1]
    assert said.startswith(f"I putted like {g.golfer(g.level('regular', 17, 2.0, shift))}.")


def test_share_text_says_a_holed_famous_9th():
    lines = lambda last, mode="regular": g.share_text(mode, [2] * 8 + [last], "20261230", None, "Bethpage Black", famous=SPAUN).split("\n")
    assert lines(1)[2:4] == ["I holed J.J. Spaun's 64-footer.", "🟢" * 8 + "⛳"]
    assert len(lines(2)) == len(lines(1, "major")) == 5, "only the regular nine ends on the famous putt"


def test_share_text_past_30_names_no_golfer():
    assert g.share_text("regular", [3] * 9, "20261230", person="Miniminter").split("\n")[1] == "I putted like a 30-plus handicap. The Lawn Mower."


@pytest.mark.parametrize("top,line", [
    (1, "Top 1% today. Beat that:"), (25, "Top 25% today. Beat that:"), (26, "Beat that:"), (100, "Beat that:"), (None, "Beat that:")])
def test_share_text_brags_only_from_the_top_quarter(top, line):
    assert g.share_text("regular", CARD, "20261230", top=top).split("\n")[3] == line


@pytest.mark.parametrize("scores,page", [([1] * 9, "beat/9/"), ([4] * 3 + [3] * 6, "beat/30/"), ([4] * 4 + [3] * 5, ""), ([9] * 9, "")])
def test_a_score_past_30_putts_links_to_the_game_itself(scores, page):
    assert g.share_link("regular", "20270101", scores).split("?")[0] == f"https://doglegdata.com/nine-greens/{page}"


@pytest.mark.parametrize("mode,scores", [("regular", CARD), ("major", [2] * 9), ("famous", [1])])
def test_a_shared_link_opens_the_same_day_mode_and_card(mode, scores):
    s = g.state_from_url(g.share_link(mode, "20270101", scores).split("?")[1], "20261230", "20270110")
    assert s == {"d": "20270101", "m": mode, "r": "", "c": "".join(map(str, scores))}


@pytest.mark.parametrize("putts,totals,want", [
    (16, {}, "You are one of the first 50 today."),
    (16, {"16": 49}, "You are one of the first 50 today."),
    (16, {"16": 50}, "Level with or better than 100% of players today"),
    (16, {"15": 30, "16": 16, "17": 54}, "Level with or better than 70% of players today"),
    (16, {"15": 87, "17": 113}, "Level with or better than 56% of players today"),  # 56.5, rounded down
    (16, {"15": 101, "17": 99}, None),  # 49.5
    (16, {"15": 100, "17": 100}, "Level with or better than 50% of players today"),
    (16, {"15": 25, "17": 75}, "Top 25% of players today"),
    (16, {"15": 51, "17": 149}, "Level with or better than 74% of players today"),  # 25.5 rounds up, past the top quarter
    (12, {"12": 10, "16": 90}, "Top 10% of players today"),
    (12, {"12": 40, "16": 60}, "Level with or better than 100% of players today"),  # 40 share the best round
    (9, {"20": 80}, "Top 1% of players today"),
    (16, {"15": 51, "17": 49}, None),
    (30, {"20": 80}, None)])
def test_rank_line(putts, totals, want):
    """Nobody is shown a rank below the middle."""
    assert g.rank_line(putts, totals) == want


@pytest.mark.parametrize("putts,totals,want", [
    (16, {"16": 49}, None), (16, {"15": 25, "17": 75}, 25), (16, {"15": 51, "17": 149}, 26), (9, {"20": 80}, 1), (30, {"20": 80}, 100), (16, {"16": 50}, 100)])
def test_top_share(putts, totals, want):
    assert g.top_share(putts, totals) == want


def test_every_rank_is_true_with_ties():
    """Count the rounds behind each claim, on fields where half the players share two totals."""
    rnd = random.Random("ranks")
    for _ in range(400):
        field = [rnd.choice((15, 16, 17, 17, 18, 18, 19, 21)) for _ in range(rnd.randint(50, 300))]
        totals = {str(t): field.count(t) for t in set(field)}
        for putts in range(14, 23):
            line, top = g.rank_line(putts, totals), g.top_share(putts, totals)
            assert 100 * sum(t <= putts for t in field) <= top * len(field)
            if line and line.startswith("Top"):
                assert line == f"Top {top}% of players today" and top <= 25
            elif line:
                n = int(re.search(r"(\d+)%", line)[1])
                assert n >= 50 and 100 * sum(t >= putts for t in field) >= n * len(field)
            else:
                assert top > 25 and 2 * sum(t >= putts for t in field) < len(field)


# ---------------------------------------------------------------- help and coaching

@pytest.mark.parametrize("pct,n", [(0, 0), (0.49, 0), (0.5, 1), (1.49, 1), (1.5, 2), (3.5, 4), (4, 4), (9, 4)])
def test_arrows(pct, n):
    assert g.arrows(pct) == n


@pytest.mark.parametrize("deg,v", [(0, 0), (22, 0), (22.5, 0.5), (45, 0.5), (67, 0.5), (67.5, 1), (90, 1)])
def test_side_value(deg, v):
    assert g.side_value(deg) == v


def test_plays_like():
    assert g.plays_like_ft(8, 0, 10) == 8
    assert g.plays_like_ft(8, 1, 10) == pytest.approx(9.063, abs=0.002)  # about a foot for each inch
    assert g.plays_like_ft(8, -3, 10) == pytest.approx(4.812, abs=0.004)
    assert g.plays_like_ft(8, 1, 12) == pytest.approx(9.275, abs=0.002)


def test_count_read():
    """Squares are 3 ft with the cup in the middle of one, and both end squares count. Plus means aim left."""
    left = g.count_read(plane(0, 0.01), (0, 0), (12 * FT, 0))  # ground rises to the left
    assert (left["squares"], left["count"], left["aim_in"]) == ([1] * 5, 5, 7.5)
    right = g.count_read(plane(0, -0.02), (0, 0), (8 * FT, 0))
    assert (right["squares"], right["count"], right["aim_in"]) == ([-2] * 4, -8, -12)
    assert g.count_read(plane(0.02, 0), (0, 0), (8 * FT, 0))["count"] == 0  # straight uphill
    assert g.count_read(plane(0.02, 0.02), (0, 0), (8 * FT, 0))["count"] == 6  # 2.8% diagonal: 3 arrows, half each
    assert g.count_read(plane(0.02, 0), (0, 0), (0, 12 * FT))["count"] == -10  # the line turned a quarter


@pytest.mark.parametrize("ft,inches", [(3, 1), (6, 1), (7.9, 1), (8, 1.5), (12, 1.5), (14, 1.5), (15, 2.5), (25, 2.5), (35, 2.5)])
def test_an_arrow_is_worth_more_on_a_longer_putt(ft, inches):
    r = g.count_read(plane(0, 0.01), (0, 0), (ft * FT, 0))
    assert r["count"] > 0 and r["aim_in"] == pytest.approx(r["count"] * inches)


@pytest.mark.parametrize("v,inches,side", [
    ((1, 0), 0, None), ((96, 2), 2, None), ((96, 9), 9, "right"), ((96, -9), -9, "left"), ((192, 18), 9, "right")])
def test_break_in_and_the_side_it_breaks_to(v, inches, side):
    """8 ft along x is 96 in, so a start line through (96, y) points y inches left of the hole. A putt aimed left breaks right."""
    got = g.break_in((0, 0), (8 * FT, 0), v)
    assert got == pytest.approx(inches, abs=1e-9) and g.side_word(got) == side
    turned = g.break_in((1, 2), (1, 2 + 8 * FT), (-v[1], v[0]))  # the same putt, turned a quarter
    assert turned == pytest.approx(inches, abs=1e-9)


@pytest.mark.parametrize("args,pace,aim,text", [
    # hole_ft, pull_ft, pull_deg, right_ft, right_deg, reached; degrees count up to the left, and the words give inches at the hole
    ((8, 9, 0, 9, 2, True), "good", "left", "Pace: good. Aim: 3 in more left."),
    ((8, 9, 3, 9, 1, True), "good", "right", "Pace: good. Aim: 3 in more right."),
    ((12, 9, 1, 12.2, 1, False), "short", "good", "Pace: short, pull to 12 ft. Aim: good."),
    ((8, 11.8, 1, 12.2, 1, False), "short", "good", "Pace: short, a touch firmer. Aim: good."),
    ((8, 11, 0, 9, 0, True), "long", "good", "Pace: long, pull to 9 ft. Aim: good."),
    ((8, 10.4, 0, 9, 0, True), "good", "good", "Pace: good. Aim: good."),
    ((30, 32.9, 0, 30, 0, True), "good", "good", "Pace: good. Aim: good."),  # 10% is the wider allowance here
    ((30, 33.1, 0, 30, 0, True), "long", "good", "Pace: long, pull to 30 ft. Aim: good."),
    ((8, 9, 0, 9, 1.2, True), "good", "good", "Pace: good. Aim: good."),  # 2.0 in at the hole
    ((8, 9, 0, 9, 1.35, True), "good", "left", "Pace: good. Aim: 2 in more left."),
    ((35, 36, 0, 36, 0.4, True), "good", "left", "Pace: good. Aim: 3 in more left."),
    ((8, 13, 6, 12, 1, False), "good", "right", "Pace: good. Aim: 8 in more right."),
    ((25, 27, 0, 27, 9.7, True), "good", "left", "Pace: good. Aim: 51 in more left."),
    ((8, 9, 120, 9, 0, True), "good", "right", "Pace: good. Aim: far more right.")])  # pulled the wrong way
def test_grade(args, pace, aim, text):
    r = g.grade(*args)
    assert (r["pace"], r["aim"], r["text"]) == (pace, aim, text)


# ---------------------------------------------------------------- the roll

def dist(p, q=(0, 0)):
    return math.hypot(p[0] - q[0], p[1] - q[1])


@pytest.mark.parametrize("stimp,a", [(10, A10), (12, A12)])
def test_level_putt_stops_at_v2_over_2a(stimp, a):
    for v in (0.8, 1.6, 2.6):
        r = g.roll(plane(), (0, 0), (v, 0), None, stimp)
        assert not r["holed"] and dist(r["end"]) == pytest.approx(v * v / (2 * a), rel=0.005)


def test_roll_plays_in_real_time_and_slows_to_a_stop():
    p = g.roll(plane(), (0, 0), (1.6, 0), None, 10)["path"]  # rows of t, x, y, speed
    assert p[-1][0] == pytest.approx(1.6 / A10, rel=0.01) and p[-1][3] < 0.02
    half = min(p, key=lambda q: abs(q[0] - 0.8 / A10))
    assert half[3] == pytest.approx(0.8, abs=0.02)


def test_dot_carries_a_foot_past():
    assert dist(g.roll(plane(), (0, 0), (g.dot_speed(10, 10), 0), None, 10)["end"]) == pytest.approx(11 * FT, rel=0.005)
    assert dist(g.roll(plane(), (0, 0), (g.dot_speed(10, 12), 0), None, 12)["end"]) == pytest.approx(11 * FT, rel=0.005)


@pytest.mark.parametrize("pct,want", [(2, 1.632), (-2, 2.750), (4, 1.357), (-4, 4.184)])
def test_up_and_down_match_012(pct, want):
    assert dist(g.roll(plane(pct / 100, 0), (0, 0), (1.5, 0), None, 10)["end"]) == pytest.approx(want, rel=0.01)


@pytest.mark.parametrize("pct,inches", [(1, 4.0), (2, 8.0), (3, 12.0)])
def test_break_across_a_side_slope(pct, inches):
    """8 ft, Stimp 10, pace for 18 in past. By hand: (k/a^2) (s0^2/4 - s1^2/4 - s1^2/2 ln(s0/s1)) = 8.0 in at 2%."""
    v = math.sqrt(2 * A10 * (8 * FT + 18 * 0.0254))
    p = g.roll(plane(0, -pct / 100), (0, 0), (v, 0), None, 10)["path"]
    a, b = next((a, b) for a, b in zip(p, p[1:]) if b[1] >= 8 * FT)
    y = a[2] + (8 * FT - a[1]) / (b[1] - a[1]) * (b[2] - a[2])
    assert y / 0.0254 == pytest.approx(inches, abs=0.15)


def test_direction_does_not_matter():
    s = math.sqrt(0.5) * 1.8
    e = g.roll(plane(), (1, 2), (-s, s), None, 10)["end"]
    assert dist(e, (1, 2)) == pytest.approx(1.8 ** 2 / (2 * A10), rel=0.005)
    assert e[0] - 1 == pytest.approx(-(e[1] - 2), abs=1e-3)


@pytest.mark.parametrize("offset,speed,holed", [
    (0, 1.55, True), (0, 1.70, False), (0.03, 1.05, True), (0.03, 1.20, False), (-0.03, 1.05, True), (0.058, 0.3, False)])
def test_capture(offset, speed, holed):
    """The ball crosses 1.5 m out, `offset` metres off center, at `speed` (012: 1.63 (1 - (o/0.054)^2))."""
    v = math.sqrt(speed ** 2 + 2 * A10 * 1.5)
    r = g.roll(plane(), (0, 0), (v, 0), (1.5, offset), 10)
    assert r["holed"] is holed
    if holed:
        assert dist(r["end"], (1.5, offset)) < 0.06


def test_a_short_putt_is_not_holed():
    r = g.roll(plane(), (0, 0), (math.sqrt(2 * A10 * 1.4), 0), (1.5, 0), 10)
    assert not r["holed"] and dist(r["end"]) == pytest.approx(1.4, abs=0.01)


def test_off_the_green():
    """Three times the friction past the edge, and the next putt comes from where the ball left."""
    green = [[-3, -3], [2, -3], [2, 3], [-3, 3]]
    v = 2.0
    r = g.roll(plane(green=green), (0, 0), (v, 0), None, 10)
    assert r["off_green"] and r["end"][0] == pytest.approx(2 + (v * v / (2 * A10) - 2) / 3, abs=0.02)
    assert dist(r["lie"], (2, 0)) < 0.03
    r = g.roll(plane(green=green), (0, 0), (1.0, 0), None, 10)
    assert not r["off_green"] and dist(r["lie"], r["end"]) < 1e-9


def test_a_ball_too_steep_to_stop_still_ends():
    t = time.time()
    r = g.roll(plane(0.09, 0), (0, 0), (0.1, 0), None, 12)
    assert all(math.isfinite(c) for c in r["end"]) and time.time() - t < 5
    r = g.roll(plane(0.05, 0), (0, 0), (0.2, 0), None, 12)  # 5% holds at Stimp 12
    assert dist(r["end"]) < 0.2


@pytest.mark.parametrize("gx,gy,ft,stimp", [
    (0, 0, 8, 10), (0, 0.02, 8, 10), (0.03, 0, 14, 10), (-0.03, 0.01, 10, 10), (0.01, -0.03, 25, 10),
    (0, 0.02, 35, 10), (-0.02, 0.02, 20, 12), (0.02, 0.02, 40, 12)])
def test_solve_finds_a_putt_that_goes_in(gx, gy, ft, stimp):
    ground, hole = plane(gx, gy), (ft * FT, 0)
    v = g.solve(ground, (0, 0), hole, stimp)
    assert g.roll(ground, (0, 0), v, hole, stimp)["holed"]
    if gy:
        assert (v[1] > 0) is (gy > 0), "aim to the high side"
    p = g.roll(ground, (0, 0), v, None, stimp)["path"]  # with the cup covered it still crosses near the middle
    assert min(dist(q[1:3], hole) for q in p) < 0.03


# ---------------------------------------------------------------- the day and the address

def cal():
    import datetime as dt
    first = dt.date(2026, 12, 30)
    return {"days": [{"date": (first + dt.timedelta(i)).strftime("%Y%m%d"), "n": i} for i in range(63)]}


@pytest.mark.parametrize("day,n", [
    ("20261230", 0), ("20270102", 3), ("20270302", 62), ("20270303", 0), ("20270306", 3), ("20291230", 1096 % 63)])
def test_day_entry_repeats(day, n):
    assert g.day_entry(cal(), day)["n"] == n


def test_day_entry_keeps_every_key():
    c = cal()
    c["days"][3].update(ninth="spaun-2025", famous="watson-1982")
    assert g.day_entry(c, "20270102") == c["days"][3]


def test_day_entry_before_launch():
    assert g.day_entry(cal(), "20261229") is None


@pytest.mark.parametrize("qs,want", [
    ("", {}), ("d=20270101", {"d": "20270101"}), ("d=20261230", {"d": "20261230"}),
    ("d=20261229", {}), ("d=20270111", {}), ("d=20270230", {}), ("d=2027011", {}), ("d=tomorrow", {}),
    ("m=major", {"m": "major"}), ("m=practice", {"m": "practice"}), ("m=MAJOR", {}),
    ("h=0", {}), ("h=30", {}), ("h=", {}),
    ("r=212", {"r": "212"}), ("r=121221141", {"r": "121221141"}), ("r=1212211412", {}), ("r=102", {}), ("r=1a", {}),
    ("m=practice&r=12", {"m": "practice"}), ("m=major&r=%31%32&h=8", {"m": "major", "r": "12"}),
    ("d=20270101&d=20270102", {"d": "20270101"}), ("r=+1", {}), ("x=1&h=12&r=2", {"r": "2"}),
    ("m=famous", {"m": "famous"}), ("m=famous&r=2", {"m": "famous", "r": "2"}), ("m=famous&r=21", {"m": "famous"}), ("m=famous&r=0", {"m": "famous"}),
    ("c=121221141", {"c": "121221141"}), ("m=major&d=20270101&c=222222222", {"m": "major", "d": "20270101", "c": "222222222"}),
    ("c=12122114", {}), ("c=1212211411", {}), ("c=120221141", {}), ("c=12122114a", {}), ("c=", {}), ("c=2", {}),
    ("m=famous&c=2", {"m": "famous", "c": "2"}), ("m=famous&c=121221141", {"m": "famous"}), ("m=practice&c=121221141", {"m": "practice"})])
def test_state_from_url(qs, want):
    base = {"d": "20270110", "m": "regular", "r": "", "c": ""}
    assert g.state_from_url(qs, "20261230", "20270110") == dict(base, **want)
