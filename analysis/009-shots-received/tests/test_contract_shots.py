"""Contract tests for shots.py: reference values R1 to R10, model values M1 to M10,
properties P1 to P9. See CONTRACT.md. Written by the evaluator; the builder must not edit them."""

import itertools
import math
import random

import pytest

import shots as s

TOL = 1e-9
SI18 = list(range(1, 19))
TEE = (73.1, 132, 72)


def ch(index, tee=TEE, holes=18):
    return s.course_handicap(index, *tee, holes=holes)


# ---------------------------------------------------------------- reference values

def test_r1_formula_18():
    for index, rating, slope, par in [(15.0, 73.1, 132, 72), (0.0, 70.0, 113, 72), (-3.0, 75.2, 141, 71), (54.0, 68.4, 55, 70)]:
        assert s.course_handicap(index, rating, slope, par) == pytest.approx(index * slope / 113 + (rating - par), abs=TOL)


def test_r2_formula_9():
    for index, rating, slope, par in [(15.0, 36.4, 130, 36), (8.6, 34.1, 118, 35), (-1.2, 37.0, 140, 36)]:
        got = s.course_handicap(index, rating, slope, par, holes=9)
        assert got == pytest.approx((index / 2) * slope / 113 + (rating - par), abs=TOL)


@pytest.mark.parametrize("index", [-10.0, -2.3, 0.0, 7.7, 15.0, 36.0, 54.0])
def test_r3_standard_slope(index):
    assert s.STANDARD_SLOPE == 113
    assert s.course_handicap(index, 72.0, 113, 72) == pytest.approx(index, abs=1e-12)


def test_r4_allowances():
    assert dict(s.FORMATS) == {
        "individual_stroke": 0.95, "individual_stableford": 0.95, "individual_par_bogey": 0.95,
        "individual_max_score": 0.95, "fourball_stroke": 0.85, "fourball_stableford": 0.85,
        "fourball_par_bogey": 0.90, "singles_match": 1.00, "fourball_match": 0.90,
    }


def test_r5_small_field():
    assert s.allowance("individual_stroke", small_field=True) == 1.0
    assert s.allowance("individual_stroke") == 0.95
    for f, a in s.FORMATS.items():
        if f != "individual_stroke":
            assert s.allowance(f, small_field=True) == a, f


def test_r6_fourball_match_example():
    assert [s.playing_handicap(c, 0.90) for c in (10, 18, 27, 39)] == [9, 16, 24, 35]


def test_r7_plus_reduced():
    assert s.playing_handicap(-4, 0.85) == -3


def test_r8_allocation_past_18():
    assert s.allocate(22, SI18) == [2] * 4 + [1] * 14


def test_r9_give_back_order():
    assert s.allocate(-3, SI18) == [0] * 15 + [-1] * 3


def test_r10_max_index():
    s.course_handicap(54.0, *TEE)
    with pytest.raises(ValueError):
        s.course_handicap(54.1, *TEE)


# ---------------------------------------------------------------- model values

def test_m1_sample_tee():
    c = ch(15.0)
    assert c == pytest.approx(18.622124, abs=1e-6)
    assert s.playing_handicap(c, 1.0) == 19
    assert s.playing_handicap(c, s.allowance("individual_stroke")) == 18


def test_m2_breakdown():
    b = s.breakdown(15.0, *TEE)
    assert b["base"] == pytest.approx(15.0, abs=1e-12)
    assert b["slope_part"] == pytest.approx(2.522124, abs=1e-6)
    assert b["rating_part"] == pytest.approx(1.1, abs=1e-9)
    assert b["course_handicap"] == pytest.approx(ch(15.0), abs=1e-12)


def test_m3_forward_tee():
    c = ch(15.0, (69.8, 121, 72))
    assert c == pytest.approx(13.861947, abs=1e-6)
    assert s.playing_handicap(c, 1.0) == 14
    assert s.playing_handicap(c, 0.95) == 13


def test_m4_match_play():
    me, opp = ch(15.0), ch(24.0)
    assert opp == pytest.approx(29.135398, abs=1e-6)
    a, b = s.playing_handicap(me, 1.0), s.playing_handicap(opp, 1.0)
    assert (a, b) == (19, 29)
    assert s.match_strokes(a, b) == {"a": 0, "b": 10}
    assert s.allocate(10, SI18) == [1] * 10 + [0] * 8
    a, b = s.playing_handicap(me, 0.90), s.playing_handicap(opp, 0.90)
    assert (a, b) == (17, 26)
    assert s.match_strokes(a, b) == {"a": 0, "b": 9}


def test_m5_plus_index():
    c = ch(-2.3)
    assert c == pytest.approx(-1.586726, abs=1e-6)
    p = s.playing_handicap(c, 0.95)
    assert p == -2
    assert s.allocate(p, SI18) == [0] * 16 + [-1, -1]


def test_m6_allowance_on_unrounded():
    assert s.playing_handicap(12.4, 0.95) == 12


def test_m7_nine_holes():
    c = s.course_handicap(15.0, 36.4, 130, 36, holes=9)
    assert c == pytest.approx(9.028319, abs=1e-6)
    assert s.playing_handicap(c, 1.0) == 9
    assert s.playing_handicap(c, 0.95) == 9
    b = s.breakdown(15.0, 36.4, 130, 36, holes=9)
    assert b["base"] == pytest.approx(7.5, abs=1e-12)


def test_m8_sensitivity_strip():
    got = [s.playing_handicap(ch(i), 0.95) for i in (0, 5, 10, 15, 20, 25, 30, 36)]
    assert got == [1, 7, 12, 18, 23, 29, 34, 41]


@pytest.mark.parametrize("x, want", [(2.5, 3), (-2.5, -3), (18.5, 19), (-0.5, -1), (0.49, 0), (-3.4, -3), (0, 0), (0.0, 0)])
def test_m9_rounding(x, want):
    got = s.round_handicap(x)
    assert got == want and isinstance(got, int) and not isinstance(got, bool)


def test_m10_float_noise():
    c = s.course_handicap(4.2, 70.3, 113, 72)
    assert abs(c - 2.5) < 1e-9
    assert s.round_handicap(c) == 3
    assert s.playing_handicap(c, 1.0) == 3


# ---------------------------------------------------------------- properties

def _tees():
    rng = random.Random(9)
    for _ in range(200):
        holes = rng.choice((18, 9))
        if holes == 18:
            yield rng.uniform(-10, 54), rng.uniform(50, 85), rng.randint(55, 155), rng.randint(54, 80), 18
        else:
            yield rng.uniform(-10, 54), rng.uniform(25, 42.5), rng.randint(55, 155), rng.randint(27, 40), 9


def test_p1_breakdown_sums():
    for index, rating, slope, par, holes in _tees():
        b = s.breakdown(index, rating, slope, par, holes=holes)
        assert b["base"] + b["slope_part"] + b["rating_part"] == pytest.approx(b["course_handicap"], abs=1e-12)
        assert b["course_handicap"] == pytest.approx(s.course_handicap(index, rating, slope, par, holes=holes), abs=1e-12)


NINES = [[1, 3, 5, 7, 9, 11, 13, 15, 17], [2, 4, 6, 8, 10, 12, 14, 16, 18], [10, 2, 14, 6, 18, 4, 12, 8, 16]]
EIGHTEENS = [SI18, [7, 15, 1, 11, 3, 17, 9, 13, 5, 8, 16, 2, 12, 4, 18, 10, 14, 6]]


@pytest.mark.parametrize("si", EIGHTEENS + NINES)
def test_p2_p3_allocation(si):
    for ph in range(-10, 61):
        got = s.allocate(ph, si)
        assert len(got) == len(si)
        assert sum(got) == ph, ph
        assert max(got) - min(got) <= 1, ph
        for a, b in itertools.combinations(range(len(si)), 2):
            lo, hi = (a, b) if si[a] < si[b] else (b, a)
            assert got[lo] >= got[hi], (ph, si[lo], si[hi])


def test_p4_order_of_holes():
    shuffled = EIGHTEENS[1]
    for ph in (-4, 5, 22, 40):
        by_index = dict(zip(SI18, s.allocate(ph, SI18)))
        assert s.allocate(ph, shuffled) == [by_index[k] for k in shuffled]


def test_p5_monotonic():
    for a in (0.85, 0.95, 1.0):
        prev = None
        for k in range(-100, 541):
            p = s.playing_handicap(ch(k / 10), a)
            assert prev is None or p >= prev
            prev = p
        prev = None
        for slope in range(55, 156):
            p = s.playing_handicap(s.course_handicap(12.0, 72.0, slope, 72), a)
            assert prev is None or p >= prev
            prev = p
        prev = None
        for r in range(500, 851):
            p = s.playing_handicap(s.course_handicap(12.0, r / 10, 125, 72), a)
            assert prev is None or p >= prev
            prev = p
        prev = None
        for par in range(54, 81):
            p = s.playing_handicap(s.course_handicap(12.0, 72.0, 125, par), a)
            assert prev is None or p <= prev
            prev = p


@pytest.mark.parametrize("a, b", [(19, 29), (29, 19), (-2, 10), (10, -2), (-4, -1), (7, 7), (0, 0)])
def test_p6_match(a, b):
    m = s.match_strokes(a, b)
    assert min(m["a"], m["b"]) == 0
    assert m["a"] - m["b"] == a - b


def test_p7_net_scores():
    pars = [4, 4, 3, 5, 4, 4, 3, 4, 5, 4, 3, 4, 5, 4, 4, 3, 4, 5]
    si = EIGHTEENS[1]
    for c in (-3.6, -0.2, 0.0, 9.4, 18.62, 27.5, 40.1):
        rows = s.net_scores(c, pars, si)
        strokes = s.allocate(s.round_handicap(c), si)
        assert [r["strokes"] for r in rows] == strokes
        for r, p, k in zip(rows, pars, strokes):
            assert r["par"] == p
            assert r["net_par"] - p == k
            assert r["net_double_bogey"] - r["net_par"] == 2


BAD = [
    lambda: s.course_handicap(54.1, *TEE),
    lambda: s.course_handicap(-10.1, *TEE),
    lambda: s.course_handicap(float("nan"), *TEE),
    lambda: s.course_handicap(True, *TEE),
    lambda: s.course_handicap(15.0, 73.1, 132, 72, holes=12),
    lambda: s.course_handicap(15.0, 73.1, 54, 72),
    lambda: s.course_handicap(15.0, 73.1, 156, 72),
    lambda: s.course_handicap(15.0, 73.1, 132.5, 72),
    lambda: s.course_handicap(15.0, 85.1, 132, 72),
    lambda: s.course_handicap(15.0, 49.9, 132, 72),
    lambda: s.course_handicap(15.0, 36.0, 132, 72, holes=9),
    lambda: s.course_handicap(15.0, 73.1, 132, 53),
    lambda: s.course_handicap(15.0, 73.1, 132, 81),
    lambda: s.course_handicap(15.0, 36.0, 132, 41, holes=9),
    lambda: s.breakdown(15.0, 73.1, 200, 72),
    lambda: s.allowance("foursomes"),
    lambda: s.playing_handicap(18.6, 0.0),
    lambda: s.playing_handicap(18.6, 1.01),
    lambda: s.playing_handicap(18.6, float("inf")),
    lambda: s.playing_handicap(18.6, True),
    lambda: s.allocate(5, list(range(1, 18))),
    lambda: s.allocate(5, [1] * 18),
    lambda: s.allocate(5, list(range(0, 18))),
    lambda: s.allocate(5, list(range(2, 20))),
    lambda: s.allocate(5, [1, 2, 3, 4, 5, 6, 7, 8, 19]),
    lambda: s.net_scores(10.0, [4] * 17, SI18),
    lambda: s.net_scores(10.0, [7] + [4] * 17, SI18),
    lambda: s.net_scores(10.0, [2] + [4] * 17, SI18),
]


@pytest.mark.parametrize("k", range(len(BAD)))
def test_p8_bad_inputs(k):
    with pytest.raises(ValueError):
        BAD[k]()


def test_p9_inputs_unchanged():
    si = list(EIGHTEENS[1])
    pars = [4] * 18
    s.allocate(12, si)
    s.net_scores(12.3, pars, si)
    assert si == EIGHTEENS[1] and pars == [4] * 18
    f = s.FORMATS
    s.allowance("individual_stroke", small_field=True)
    assert f["individual_stroke"] == 0.95
