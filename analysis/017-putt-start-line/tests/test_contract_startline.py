"""Contract tests for startline.py: reference values R1 to R8, model values M1 to M10, properties P1 to P7.
See CONTRACT.md. Written by the evaluator; the builder must not edit them.

The constants below restate SOURCES.md (S1 to S3, S5, S10, S16, S17) and 012's capture speed, and the reference
functions restate the model from CONTRACT.md, so the tests check startline.py against the sources, not a copy of it."""

import copy
import csv
import math
import os

import pytest

import startline as sl

REL = 1e-6
HERE = os.path.dirname(os.path.abspath(__file__))
CURVES_015 = os.path.normpath(os.path.join(HERE, "..", "..", "015-make-putt", "results", "curves.csv"))
S3 = ((3, 2.80, 2.60), (4, 2.20, 2.02), (5, 1.90, 1.75), (6, 1.60, 1.47), (7, 1.40, 1.29),
      (8, 1.20, 1.10), (9, 1.00, 0.92), (10, 0.90, 0.83), (12, 0.75, 0.69))
LENGTHS = [round(0.5 + 0.1 * i, 10) for i in range(57)]  # 0.5 to 6.1 m


def ref_w(speed):
    v = {"dying": 0.0, "firm": 0.69}[speed]
    return 0.054 * math.sqrt(1 - v / 1.63)


def ref_tol(d, speed):
    return math.degrees(math.atan(ref_w(speed) / d))


def phi(x):
    return 0.5 * (1 + math.erf(x / math.sqrt(2)))


def ref_p(d, mu, sd, speed):
    t = ref_tol(d, speed)
    return phi((t - mu) / sd) - phi((-t - mu) / sd)


# ---------------------------------------------------------------- reference values

def test_r1_r2_shares_and_impact():
    assert sl.WF == 0.83 and tuple(sl.WF_RANGE) == (0.80, 0.92)
    assert sl.IMPACT_DEG_PER_MM == 0.034
    assert 5 * sl.IMPACT_DEG_PER_MM == pytest.approx(0.17, abs=1e-12)


def test_r3_presets():
    assert tuple(tuple(p) for p in sl.PRESETS) == (
        ("tour", 0.39, "S1"), ("elite", 0.59, "S1"), ("hcp10", 0.81, "S1"), ("amateur", 0.87, "S10"))
    # S1's regression, y = 0.027 x + 0.54: about +5.5 gives 0.39, 10 gives 0.81
    assert 0.027 * -5.5 + 0.54 == pytest.approx(0.39, abs=0.005)
    assert 0.027 * 10 + 0.54 == pytest.approx(0.81, abs=1e-12)
    # S10 derived at 4 m
    assert math.sqrt((0.83 * 0.99) ** 2 + (0.17 * 1.35) ** 2 + (0.034 * 4.6) ** 2) == pytest.approx(0.87, abs=0.005)


def test_r4_constants():
    assert (sl.RH, sl.VC, sl.VS, sl.FT, sl.IN) == (0.054, 1.63, 1.83, 0.3048, 0.0254)
    assert dict(sl.SPEEDS) == {"dying": 0.0, "firm": 0.69}
    assert tuple(sl.LEN_M) == (0.5, 6.1) and tuple(sl.URL_M) == (0.5, 6.0) and tuple(sl.LEN_FT) == (2, 20)
    assert tuple(sl.FACE) == (-3.0, 3.0) and tuple(sl.PATH) == (-5.0, 5.0) and tuple(sl.SD) == (0.2, 2.0)
    assert (sl.DEFAULT_FT, sl.DEFAULT_M, sl.DEFAULT_PRESET, sl.DEFAULT_SPEED) == (10, 3.0, "amateur", "firm")
    assert tuple(sl.LADDER_M) == (1, 2, 3, 4, 6) and tuple(sl.LADDER_FT) == (3, 6, 10, 15, 20)
    # firm: 0.69 m/s at the hole rolls about 17 in past at stimp 10 (012 S1)
    a = 1.83 ** 2 / (2 * 0.3048 * 10)
    assert 0.69 ** 2 / (2 * a) / 0.0254 == pytest.approx(17, abs=0.5)


def test_r5_tolerance_4m():
    assert sl.tol_deg(4, "dying") == pytest.approx(0.77, abs=0.005)


def test_r6_s1_check():
    assert 0.945 <= sl.p_make(4, 0, 0.39, "dying") <= 0.96


def test_r7_s3_table():
    assert tuple(tuple(r) for r in sl.S3_TOL) == S3


def test_r8_015_rates_sit_below():
    with open(CURVES_015) as fh:
        rows = [r for r in csv.DictReader(fh) if float(r["ft"]) <= 20]
    assert len(rows) == 37
    for r in rows:
        d = float(r["ft"]) * 0.3048
        assert float(r["tour_pct"]) < 100 * sl.p_make(d, 0, 0.39, "firm"), r["ft"]
        if r["hcp_15"]:
            assert float(r["hcp_15"]) < 100 * sl.p_make(d, 0, 0.87, "firm"), r["ft"]


# ---------------------------------------------------------------- model values

def test_m1_width_and_tolerance():
    assert sl.half_width_m("dying") == pytest.approx(0.054, rel=1e-12)
    assert sl.half_width_m("firm") == pytest.approx(0.04100756, rel=REL)
    assert sl.tol_deg(4, "dying") == pytest.approx(0.7734460, rel=REL)
    assert sl.tol_deg(3.048, "firm") == pytest.approx(0.7708065, rel=REL)


def test_m2_default():
    r = sl.make(3.048, 0, 0, 0.87, "firm")
    assert r["start"] == 0 and r["side"] == "centre" and r["drops"] is True and r["miss_m"] == 0
    assert sl.deg_text(r["start"]) == "straight"
    assert r["p"] == pytest.approx(0.6243741, rel=REL)
    assert sl.pct_text(r["p"]) == "62 in 100"
    assert sl.make(3.048, 0, 0, 0.87) == r


def test_m3_open_face_misses_dying_4m():
    r = sl.make(4, 1, 0, 0.87, "dying")
    assert r["start"] == pytest.approx(0.83, abs=1e-12) and r["side"] == "right"
    assert r["from_face"] == pytest.approx(0.83, abs=1e-12) and r["from_path"] == 0
    assert r["offset_m"] == pytest.approx(0.05794898, rel=REL)
    assert r["miss_m"] == pytest.approx(0.003948985, rel=REL) and r["drops"] is False
    assert sl.miss_text(r["miss_m"], "m") == "0.4 cm" and sl.miss_text(r["miss_m"], "ft") == "0.2 in"
    assert r["p"] == pytest.approx(0.4414237, rel=REL)
    assert sl.deg_text(r["start"]) == "0.83 deg right"


def test_m4_path_alone_drops():
    r = sl.make(4, 0, -1, 0.87, "dying")
    assert r["start"] == pytest.approx(-0.17, abs=1e-12) and r["side"] == "left"
    assert sl.deg_text(r["start"]) == "0.17 deg left"
    assert r["offset_m"] == pytest.approx(-0.01186827, rel=REL)
    assert r["drops"] is True and r["miss_m"] == 0
    assert r["p"] == pytest.approx(0.6169494, rel=REL)


def test_m5_coach_readout():
    r = sl.make(3.048, 1, -2, 0.87, "firm")
    assert r["start"] == pytest.approx(0.49, abs=1e-12) and sl.deg_text(r["start"]) == "0.49 deg right"
    assert r["from_path"] == pytest.approx(-0.34, abs=1e-12)
    assert r["drops"] is True and r["p"] == pytest.approx(0.5529233, rel=REL)


def test_m6_spread_at_4m():
    a, t = sl.make(4, 0, 0, 0.87, "firm"), sl.make(4, 0, 0, 0.39, "firm")
    assert a["p"] == pytest.approx(0.5004114, rel=REL) and sl.pct_text(a["p"]) == "50 in 100"
    assert t["p"] == pytest.approx(0.8679522, rel=REL) and sl.pct_text(t["p"]) == "87 in 100"


def test_m7_path_three_left_drops_from_2m():
    r = sl.make(2, 0, -3, 0.87, "firm")
    assert r["start"] == pytest.approx(-0.51, abs=1e-12) and r["drops"] is True
    assert r["p"] == pytest.approx(0.7511312, rel=REL)


def test_m8_long_miss():
    r = sl.make(6, 1, 0, 0.87, "firm")
    assert r["miss_m"] == pytest.approx(0.04591592, rel=REL) and r["drops"] is False
    assert sl.miss_text(r["miss_m"], "m") == "4.6 cm" and sl.miss_text(r["miss_m"], "ft") == "1.8 in"
    assert r["p"] == pytest.approx(0.2270168, rel=REL)


def test_m9_ladder():
    def row(lens, speed, k=1.0):
        return [sl.round_half_up(sl.tol_deg(x * k, speed), 2) for x in lens]
    assert row(sl.LADDER_FT, "dying", 0.3048) == [3.38, 1.69, 1.01, 0.68, 0.51]
    assert row(sl.LADDER_FT, "firm", 0.3048) == [2.57, 1.28, 0.77, 0.51, 0.39]
    assert row(sl.LADDER_M, "dying") == [3.09, 1.55, 1.03, 0.77, 0.52]
    assert row(sl.LADDER_M, "firm") == [2.35, 1.17, 0.78, 0.59, 0.39]


SPEC_TABLE = {
    (0.39, "dying"): (100, 100, 99.2, 95.3, 81.4),
    (0.59, "dying"): (100, 99.1, 92.0, 81.0, 61.8),
    (0.87, "dying"): (100, 92.5, 76.4, 62.6, 44.7),
    (0.39, "firm"): (100, 99.7, 95.5, 86.8, 68.5),
    (0.87, "firm"): (99.3, 82.3, 63.2, 50.0, 34.7),
}


def test_m10_spec_table():
    for (sd, speed), row in SPEC_TABLE.items():
        for d, want in zip((1, 2, 3, 4, 6), row):
            assert 100 * sl.p_make(d, 0, sd, speed) == pytest.approx(want, abs=0.06), (sd, speed, d)


@pytest.mark.parametrize("x,want", [(0.125, "0.13 deg right"), (-0.125, "0.13 deg left"), (0.004, "straight"),
                                    (-0.0049, "straight"), (0.005, "0.01 deg right"), (2.49, "2.49 deg right"),
                                    (0.83, "0.83 deg right"), (-0.51, "0.51 deg left"), (3.0, "3.00 deg right")])
def test_deg_text(x, want):
    assert sl.deg_text(x) == want


@pytest.mark.parametrize("p,want", [(0.6243741, "62 in 100"), (0.625, "63 in 100"), (0.9949, "99 in 100"),
                                    (0.9951, "more than 99 in 100"), (1.0, "more than 99 in 100"),
                                    (0.0051, "1 in 100"), (0.0049, "fewer than 1 in 100"), (0.0, "fewer than 1 in 100"),
                                    (0.5004114, "50 in 100"), (0.035, "4 in 100")])
def test_pct_text(p, want):
    assert sl.pct_text(p) == want


@pytest.mark.parametrize("m,unit,want", [(0.016941429, "m", "1.7 cm"), (0.016941429, "ft", "0.7 in"),
                                         (0, "m", "0.0 cm"), (0.00125, "m", "0.1 cm"), (0.015875, "ft", "0.6 in"),
                                         (0.2240836, "ft", "8.8 in"), (0.2240836, "m", "22.4 cm")])
def test_miss_text(m, unit, want):
    assert sl.miss_text(m, unit) == want


def test_round_half_up():
    assert sl.round_half_up(0.125, 2) == 0.13 and sl.round_half_up(-0.125, 2) == -0.13
    assert sl.round_half_up(2.5, 0) == 3 and sl.round_half_up(-2.5, 0) == -3
    assert sl.round_half_up(0.145, 2) == 0.14  # 0.145 is stored below the tie


# ---------------------------------------------------------------- properties

def test_p1_linear_start():
    for f in (-3, -1.5, 0, 0.7, 3):
        for p in (-5, -2, 0, 1.3, 5):
            assert sl.start_deg(f, p) == pytest.approx(0.83 * f + 0.17 * p, abs=1e-12)
            assert sl.make(3, f, p, 0.87)["start"] == pytest.approx(sl.start_deg(f, p), abs=1e-12)


def test_p2_make_chance_shape():
    for d in (0.5, 1, 2, 3.048, 4, 6.096):
        for speed in ("dying", "firm"):
            for sd in (0.2, 0.39, 0.87, 2.0):
                for mu in (0, 0.3, 1.1):
                    assert sl.p_make(d, mu, sd, speed) == pytest.approx(sl.p_make(d, -mu, sd, speed), abs=1e-12)
                    assert sl.p_make(d, mu, sd, speed) == pytest.approx(ref_p(d, mu, sd, speed), abs=1e-12)
                assert sl.p_make(d, 0, sd, speed) >= sl.p_make(d, 0.3, sd, speed) >= sl.p_make(d, 1.1, sd, speed)
            assert sl.p_make(d, 0, 0.39, speed) >= sl.p_make(d, 0, 0.87, speed) >= sl.p_make(d, 0, 2.0, speed)
            assert sl.p_make(d, 0, 0.87, "firm") <= sl.p_make(d, 0, 0.87, "dying")
    ps = [sl.p_make(d, 0, 0.87, "firm") for d in LENGTHS]
    assert all(a > b for a, b in zip(ps, ps[1:]))


def test_p3_tolerance_shape():
    for speed in ("dying", "firm"):
        ts = [sl.tol_deg(d, speed) for d in LENGTHS]
        assert all(a > b for a, b in zip(ts, ts[1:]))
        for d in LENGTHS:
            assert sl.tol_deg(d, speed) == pytest.approx(ref_tol(d, speed), rel=1e-12)
    assert all(sl.tol_deg(d, "firm") < sl.tol_deg(d, "dying") for d in LENGTHS)


def test_p4_drops_matches_tolerance():
    for d in (0.5, 1, 3.048, 4, 6.096):
        for f in (-3, -1, -0.5, 0, 0.5, 0.9, 1, 3):
            for p in (-5, 0, 5):
                for speed in ("dying", "firm"):
                    r = sl.make(d, f, p, 0.87, speed)
                    if abs(abs(r["start"]) - r["tol"]) > 1e-9:
                        assert r["drops"] == (abs(r["start"]) < r["tol"]), (d, f, p, speed)
                    if r["drops"]:
                        assert r["miss_m"] == 0
                    else:
                        assert r["miss_m"] == pytest.approx(abs(r["offset_m"]) - r["w_m"], abs=1e-15)
                    assert r["offset_m"] == pytest.approx(d * math.tan(math.radians(r["start"])), rel=1e-12)


def test_p5_side():
    assert sl.make(3, 1, 0, 0.87)["side"] == "right"
    assert sl.make(3, -1, 0, 0.87)["side"] == "left"
    assert sl.make(3, 0, 2, 0.87)["side"] == "right"
    assert sl.make(3, 0, 0, 0.87)["side"] == "centre"


def test_p6_tour_beats_amateur():
    for d in LENGTHS:
        for speed in ("dying", "firm"):
            assert sl.p_make(d, 0, 0.39, speed) > sl.p_make(d, 0, 0.87, speed) or \
                sl.p_make(d, 0, 0.87, speed) > 1 - 1e-12


@pytest.mark.parametrize("call", [
    lambda: sl.make(0.49, 0, 0, 0.87), lambda: sl.make(6.11, 0, 0, 0.87), lambda: sl.make(3, 3.1, 0, 0.87),
    lambda: sl.make(3, -3.1, 0, 0.87), lambda: sl.make(3, 0, 5.1, 0.87), lambda: sl.make(3, 0, -5.1, 0.87),
    lambda: sl.make(3, 0, 0, 0.19), lambda: sl.make(3, 0, 0, 2.01), lambda: sl.make(3, 0, 0, 0.87, "fast"),
    lambda: sl.make(3, 0, 0, 0.87, None), lambda: sl.make(float("nan"), 0, 0, 0.87),
    lambda: sl.make(3, float("inf"), 0, 0.87), lambda: sl.make(True, 0, 0, 0.87), lambda: sl.make("3", 0, 0, 0.87),
    lambda: sl.make(3, 0, None, 0.87), lambda: sl.tol_deg(0, "dying"), lambda: sl.half_width_m("Firm"),
    lambda: sl.p_make(3, 0, 0, "firm"), lambda: sl.pct_text(1.01), lambda: sl.pct_text(-0.01),
    lambda: sl.miss_text(-0.001, "m"), lambda: sl.miss_text(0.01, "cm"), lambda: sl.deg_text(float("nan")),
])
def test_p7_bad_inputs(call):
    with pytest.raises(ValueError):
        call()


def test_p7_constants_untouched():
    names = ("WF_RANGE", "SPEEDS", "PRESETS", "LEN_M", "URL_M", "LEN_FT", "FACE", "PATH", "SD",
             "LADDER_M", "LADDER_FT", "S3_TOL")
    before = {n: copy.deepcopy(getattr(sl, n)) for n in names}
    for d in (0.5, 3, 6.1):
        for speed in ("dying", "firm"):
            r = sl.make(d, 1, -2, 0.87, speed)
            r.clear()
    assert {n: getattr(sl, n) for n in names} == before
