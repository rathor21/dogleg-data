"""023 done contract, the model: rules, words and the roll. See ../CONTRACT.md. Written by the evaluator."""

import math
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


LEVELS = [
    (12, "tour", None, "Tour Pro", "Quit your job. Tell your boss we said so."),
    (13, "scratch", 0, "Scratch", "Your friends have stopped betting you."),
    (14, "1-5", 3, "The Stick", "Nobody in your group offers you strokes."),
    (15, "6-10", 8, "The Sandbagger", "And that's the handicap you're telling people?"),
    (16, "11-15", 13, "The Weekend Warrior", "Dangerous on Saturday. Missing by Sunday."),
    (17, "16-20", 18, "The Bogey Machine", "Reliable. In the worst way."),
    (18, "21-25", 23, "The Hack", "The putter says it was you."),
    (19, "26-30", 28, "The Certified Hack", "Somebody yelled fore. On a putt."),
    (20, "30+", None, "The Lawn Mower", "You covered more grass than the greens crew.")]


@pytest.mark.parametrize("putts,key,number,name,tagline", LEVELS)
def test_level_and_its_middle_number(putts, key, number, name, tagline):
    want = {"key": key, "number": number, "name": name, "tagline": tagline}
    assert g.level("regular", putts) == want == g.level("major", putts + 2)


def test_level_ends():
    assert g.level("regular", 9)["key"] == g.level("major", 9)["key"] == g.level("major", 14)["key"] == "tour"
    assert g.level("regular", 81)["key"] == g.level("major", 22)["key"] == "30+"
    with pytest.raises(ValueError):
        g.level("practice", 16)


# Each value sits well inside its fifth of 1.4 to 3.6 ft, so rounding in the last digit cannot move it.
@pytest.mark.parametrize("miss_ft,step", [
    (0.1, 0), (1.3, 0), (1.6, 0), (1.8, 0), (1.9, 1), (2.2, 1), (2.35, 2), (2.65, 2), (2.8, 3), (3.1, 3), (3.2, 4), (3.5, 4), (3.7, 4), (30, 4)])
@pytest.mark.parametrize("putts,best", [(14, 1), (15, 6), (16, 11), (17, 16), (18, 21), (19, 26)])
def test_level_number_follows_the_misses(putts, best, miss_ft, step):
    assert g.level("regular", putts, miss_ft)["number"] == g.level("major", putts + 2, miss_ft)["number"] == best + step


@pytest.mark.parametrize("miss_ft", [None, 0.2, 9])
def test_misses_never_move_the_level(miss_ft):
    for putts, key, number, name, _ in LEVELS:
        v = g.level("regular", putts, miss_ft)
        assert (v["key"], v["name"]) == (key, name)
        if not number:  # Tour, scratch and 30+ hold no number to pick
            assert v["number"] == number


@pytest.mark.parametrize("mode,putts,miss_ft,course,want", [
    ("regular", 16, 2.0, "Bethpage Black", "You putted like a 12 handicap at Bethpage Black."),
    ("regular", 16, 1.0, "Bethpage Black", "You putted like an 11 handicap at Bethpage Black."),
    ("regular", 15, None, None, "You putted like an 8 handicap on today's mix."),
    ("major", 19, None, "Bethpage Black", "You putted like an 18 handicap at Bethpage Black."),
    ("regular", 14, 1.0, None, "You putted like a 1 handicap on today's mix."),
    ("regular", 12, None, None, "You putted like a Tour pro on today's mix."),
    ("regular", 13, 3.0, "Bethpage Black", "You putted like a scratch golfer at Bethpage Black."),
    ("major", 25, 2.0, "Bethpage Black", "You putted like a 30-plus handicap at Bethpage Black.")])
def test_result_line(mode, putts, miss_ft, course, want):
    assert g.result_line(mode, putts, miss_ft, course) == want


def test_share_text():
    s = [1, 2, 1, 2, 2, 1, 2, 4, 2]
    assert g.share_text("regular", s, "20261229", 2.0, "Bethpage Black") == (
        "Nine Greens at Bethpage Black: 17 putts\n🔴🟢🔴🟢🟢🔴🟢⚪🟢\n"
        "I putted like a 17 handicap: The Bogey Machine. Your turn.\ndoglegdata.com/nine-greens/?d=20261229")
    assert g.share_text("regular", s[:8] + [1], "20270102").split("\n")[::2] == [
        "Nine Greens, the Saturday mix: 16 putts", "I putted like a 13 handicap: The Weekend Warrior. Your turn."]
    assert g.share_text("major", [2] * 9, "20261229", None, "Bethpage Black").split("\n") == [
        "Nine Greens, The Major at Bethpage Black: 18 putts", "🟢" * 9,
        "I putted like a 13 handicap: The Weekend Warrior. Your turn.",
        "doglegdata.com/nine-greens/?d=20261229&m=major"]
    assert g.share_text("major", [2] * 9, "20270102").split("\n")[0] == "Nine Greens, The Major on the Saturday mix: 18 putts"


@pytest.mark.parametrize("scores,line", [
    ([1] * 9, "I putted like a Tour pro. Your turn."),
    ([1] * 5 + [2] * 4, "I putted like a scratch golfer. Your turn."),
    ([3] * 9, "I putted like a 30-plus handicap: The Lawn Mower. Your turn.")])
def test_share_text_at_the_ends(scores, line):
    assert g.share_text("regular", scores, "20261230", None, "Bethpage Black").split("\n")[2] == line


@pytest.mark.parametrize("putts,totals,want", [
    (16, {}, "You are one of the first 50 today."),
    (16, {"16": 49}, "You are one of the first 50 today."),
    (16, {"16": 50}, "Better than 50 of 100 players today"),
    (16, {"15": 30, "16": 16, "17": 54}, "Better than 62 of 100 players today"),
    (16, {"15": 87, "17": 113}, "Better than 57 of 100 players today"),  # 56.5, half up
    (9, {"20": 80}, "Better than 99 of 100 players today"),
    (30, {"20": 80}, "Better than 0 of 100 players today")])
def test_rank_line(putts, totals, want):
    assert g.rank_line(putts, totals) == want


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


def test_day_entry_before_launch():
    assert g.day_entry(cal(), "20261229") is None


@pytest.mark.parametrize("qs,want", [
    ("", {}), ("d=20270101", {"d": "20270101"}), ("d=20261230", {"d": "20261230"}),
    ("d=20261229", {}), ("d=20270111", {}), ("d=20270230", {}), ("d=2027011", {}), ("d=tomorrow", {}),
    ("m=major", {"m": "major"}), ("m=practice", {"m": "practice"}), ("m=MAJOR", {}),
    ("h=0", {}), ("h=30", {}), ("h=", {}),
    ("r=212", {"r": "212"}), ("r=121221141", {"r": "121221141"}), ("r=1212211412", {}), ("r=102", {}), ("r=1a", {}),
    ("m=practice&r=12", {"m": "practice"}), ("m=major&r=%31%32&h=8", {"m": "major", "r": "12"}),
    ("d=20270101&d=20270102", {"d": "20270101"}), ("r=+1", {}), ("x=1&h=12&r=2", {"r": "2"})])
def test_state_from_url(qs, want):
    base = {"d": "20270110", "m": "regular", "r": ""}
    assert g.state_from_url(qs, "20261230", "20270110") == dict(base, **want)
