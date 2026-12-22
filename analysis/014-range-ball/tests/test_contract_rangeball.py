"""Contract tests for rangeball.py: reference values R1 to R7, model values M1 to M6, properties P1 to P7.
See CONTRACT.md. Written by the evaluator; the builder must not edit them.

The tables below restate SOURCES.md (S1 to S5), and the reference functions restate the model from
CONTRACT.md, so the tests check rangeball.py against the sources, not against a copy of rangeball.py."""

import copy
import math

import pytest

import flight
import rangeball as rb

TOL = 1e-6
FLY = 0.01  # yd, the lab's trajectory tolerance
S1 = (("S1", "driver", "premium", 163, 13.1, 2239, 284), ("S1", "driver", "range", 154, 14.5, 3364, 254),
      ("S1", "7i", "premium", 124, 18.9, 6430, 177), ("S1", "7i", "range", 121, 21.1, 7495, 165),
      ("S1", "pw", "premium", 102, 24.4, 9129, 132), ("S1", "pw", "range", 101, 25.7, 10569, 128))
S2 = (("S2", "driver", "premium", 168.7, 11.7, 2470, 298), ("S2", "driver", "range", 162.7, 10.23, 2628, 280),
      ("S2", "6i", "premium", 131.5, 15.83, 6347, 190.75), ("S2", "6i", "range", 126.5, 15.0, 6606, 181.5))
# (id, group, premium carry, range carry, shots)
RATIO_TESTS = (("S1-driver", "driver", 284, 254, None), ("S2-driver", "driver", 298, 280, None),
               ("S4-driver", "driver", 290.1, 284.2, 10), ("S1-7i", "mid", 177, 165, None),
               ("S2-6i", "mid", 190.75, 181.5, None), ("S1-pw", "wedge", 132, 128, None),
               ("S4-50", "wedge", 128.1, 124.8, 10))
S3 = {"driver": 12, "mid": 8, "wedge": -4}


def ref_band(group, c):
    pts = [c * p / r for _, g, p, r, _ in RATIO_TESTS if g == group]
    return min(pts), max(pts), pts


def carries():
    return [30, 54.5, 100, 128, 150.25, 165, 199, 254, 287.7, 320]


# ---------------------------------------------------------------- reference values

def test_r1_r2_launch_rows():
    assert tuple(tuple(r) for r in rb.LAUNCH) == S1 + S2


def test_r3_ratio_tests():
    got = tuple((t["id"], t["group"], t["premium_yd"], t["range_yd"], t["shots"]) for t in rb.TESTS)
    assert got == RATIO_TESTS
    assert {t["source"] for t in rb.TESTS} == {"S1", "S2", "S4"}
    assert all(t["method"] == "monitor" for t in rb.TESTS)
    assert all(t["id"].startswith(t["source"] + "-") for t in rb.TESTS)


def test_r4_s3_offsets():
    assert rb.OFFSETS == S3


def test_r5_driver_gap_pct():
    got = {r["id"]: r["gap_pct"] for r in rb.ratios("driver")}
    assert got["S1-driver"] == pytest.approx(10.56, abs=0.01)
    assert got["S2-driver"] == pytest.approx(6.04, abs=0.01)
    assert got["S4-driver"] == pytest.approx(2.03, abs=0.01)


def test_r6_r7_limited_flight():
    assert rb.SPEED_DROP == 0.98
    x = rb.convert("mid", 165, "limited", "no")
    assert x["state"] == "limited" and x["band"] is None and x["course_yd"] is None


def test_constants():
    assert tuple(rb.GROUPS) == ("driver", "mid", "wedge")
    assert tuple(rb.BALLS) == ("standard", "limited", "unsure")
    assert tuple(rb.CONVERTS) == ("yes", "no", "unsure")
    assert tuple(rb.CARRY_INPUT) == (30.0, 320.0)
    assert (rb.DEFAULT_CARRY_YD, rb.DEFAULT_GROUP) == (165, "mid")
    assert rb.FLAG_PCT == 5.0


# ---------------------------------------------------------------- model values

def pts(b):
    return {p["id"]: p["carry_yd"] for p in b["points"]}


def test_m1_default():
    x = rb.convert("mid", 165)
    b = x["band"]
    assert x["state"] == "band" and x["course_yd"] is None and x["disagree"] is False
    assert b["lo_yd"] == pytest.approx(173.409091, abs=TOL) and b["hi_yd"] == pytest.approx(177.0, abs=TOL)
    assert b["n_tests"] == 2
    assert pts(b) == {"S1-7i": pytest.approx(177.0, abs=TOL), "S2-6i": pytest.approx(173.409091, abs=TOL)}
    assert b["s3_yd"] == pytest.approx(173, abs=TOL)


def test_m2_driver():
    b = rb.convert("driver", 254)["band"]
    assert (b["lo_yd"], b["hi_yd"]) == (pytest.approx(259.273047, abs=TOL), pytest.approx(284.0, abs=TOL))
    assert [p["id"] for p in b["points"]] == ["S1-driver", "S2-driver", "S4-driver"]
    assert pts(b)["S2-driver"] == pytest.approx(270.328571, abs=TOL)
    assert b["s3_yd"] == pytest.approx(266, abs=TOL) and b["n_tests"] == 3


def test_m3_wedge_disagrees():
    x = rb.convert("wedge", 128)
    b = x["band"]
    assert (b["lo_yd"], b["hi_yd"]) == (pytest.approx(131.384615, abs=TOL), pytest.approx(132.0, abs=TOL))
    assert b["s3_yd"] == pytest.approx(124, abs=TOL)
    assert x["disagree"] is True
    assert rb.convert("driver", 254)["disagree"] is False


def test_m4_ball_and_screen():
    x = rb.convert("driver", 254, "limited", "no")
    assert (x["state"], x["band"], x["course_yd"]) == ("limited", None, None)
    y = rb.convert("driver", 254, "limited", "yes")
    assert y["state"] == "no_correction" and y["course_yd"] == pytest.approx(254, abs=TOL)
    assert y["band"]["hi_yd"] == pytest.approx(284.0, abs=TOL)
    for ball in ("standard", "unsure"):
        for conv in ("no", "unsure"):
            assert rb.convert("driver", 254, ball, conv)["state"] == "band"


def test_m5_flight_check():
    want = {("S1", "driver"): (272.66, 249.66), ("S1", "7i"): (172.07, 160.67), ("S1", "pw"): (127.57, 123.27),
            ("S2", "driver"): (281.79, 265.25), ("S2", "6i"): (185.66, 176.84)}
    rows = rb.flight_check()
    assert [(r["source"], r["club"], r["ball"], r["printed_yd"]) for r in rows] == [(s, c, b, y) for s, c, b, *_, y in S1 + S2]
    for r in rows:
        exp = want[(r["source"], r["club"])][0 if r["ball"] == "premium" else 1]
        assert r["modeled_yd"] == pytest.approx(exp, abs=0.006), r
        assert r["diff_yd"] == pytest.approx(r["modeled_yd"] - r["printed_yd"], abs=1e-9)
        assert r["diff_pct"] == pytest.approx(r["diff_yd"] / r["printed_yd"] * 100, abs=1e-9)
    assert [(r["source"], r["club"]) for r in rows if r["flagged"]] == [("S2", "driver"), ("S2", "driver")]


def test_m5_flight_check_uses_the_lab_model():
    for r, (s, c, b, v, la, sp, y) in zip(rb.flight_check(), S1 + S2):
        assert r["modeled_yd"] == pytest.approx(flight.simulate(v, la, 0.0, sp, 0.0).carry_yd, abs=FLY)


def test_m6_speed_alone():
    for g, club, base, slow in (("driver", "driver", 272.66, 265.46), ("mid", "7i", 172.07, 168.38),
                                ("wedge", "pw", 127.57, 124.61)):
        s = rb.speed_alone(g)
        assert s["club"] == club
        assert s["base_yd"] == pytest.approx(base, abs=0.006) and s["slow_yd"] == pytest.approx(slow, abs=0.006)
        assert s["loss_yd"] == pytest.approx(s["base_yd"] - s["slow_yd"], abs=1e-9)
        assert s["ratio"] == pytest.approx(s["slow_yd"] / s["base_yd"], abs=1e-12)


# ---------------------------------------------------------------- properties

@pytest.mark.parametrize("group", ["driver", "mid", "wedge"])
def test_p1_p2_band_scales_and_holds_points(group):
    for c in carries():
        b = rb.band(group, c)
        lo, hi, ref = ref_band(group, c)
        assert b["lo_yd"] == pytest.approx(lo, abs=1e-9) and b["hi_yd"] == pytest.approx(hi, abs=1e-9)
        assert [p["carry_yd"] for p in b["points"]] == pytest.approx(ref, abs=1e-9)
        assert b["s3_yd"] - c == pytest.approx(S3[group], abs=1e-9)
        ys = [p["carry_yd"] for p in b["points"]]
        assert b["lo_yd"] in ys and b["hi_yd"] in ys
        assert all(b["lo_yd"] <= y <= b["hi_yd"] for y in ys)
        if 2 * c <= 320:
            d = rb.band(group, 2 * c)
            assert d["lo_yd"] == pytest.approx(2 * b["lo_yd"], abs=1e-9) and d["hi_yd"] == pytest.approx(2 * b["hi_yd"], abs=1e-9)


def test_p3_premium_longer_in_every_ratio_test():
    for g in rb.GROUPS:
        assert all(r["ratio"] > 1 for r in rb.ratios(g))
        for r in rb.ratios(g):
            t = next(t for t in rb.TESTS if t["id"] == r["id"])
            assert r["ratio"] == pytest.approx(t["premium_yd"] / t["range_yd"], abs=1e-12)


def test_p4_screen_converts_wins():
    for g in rb.GROUPS:
        for c in carries():
            for ball in rb.BALLS:
                x = rb.convert(g, c, ball, "yes")
                assert x["state"] == "no_correction" and x["course_yd"] == pytest.approx(c, abs=1e-12)
            for conv in ("no", "unsure"):
                x = rb.convert(g, c, "limited", conv)
                assert x["band"] is None and x["course_yd"] is None


def test_p5_model_direction():
    rows = rb.flight_check()
    for prem, rng in zip(rows[0::2], rows[1::2]):
        assert (prem["ball"], rng["ball"]) == ("premium", "range") and prem["club"] == rng["club"]
        assert rng["modeled_yd"] < prem["modeled_yd"]
    for g in rb.GROUPS:
        s = rb.speed_alone(g)
        assert s["loss_yd"] > 0 and 0.9 < s["ratio"] < 1


@pytest.mark.parametrize("call", [
    lambda: rb.band("wood", 165), lambda: rb.band("mid", 29.9), lambda: rb.band("mid", 320.5),
    lambda: rb.band("mid", float("nan")), lambda: rb.band("mid", float("inf")), lambda: rb.band("mid", True),
    lambda: rb.band("mid", "165"), lambda: rb.convert("mid", 165, "floater"), lambda: rb.convert("mid", 165, "unsure", "maybe"),
    lambda: rb.convert("hybrid", 165), lambda: rb.ratios("putter"), lambda: rb.speed_alone("3w"),
])
def test_p6_bad_inputs(call):
    with pytest.raises(ValueError):
        call()


def test_p6_edges_accepted():
    assert rb.band("mid", 30)["n_tests"] == 2 and rb.band("mid", 320)["n_tests"] == 2


def test_p7_no_mutation():
    before = copy.deepcopy((rb.TESTS, rb.OFFSETS, rb.LAUNCH))
    for g in rb.GROUPS:
        x = rb.convert(g, 150, "standard", "yes")
        for p in x["band"]["points"]:
            p["carry_yd"] = math.nan
        rb.ratios(g)[0]["ratio"] = 0
        rb.speed_alone(g)
    rows = rb.flight_check()
    rows[0]["printed_yd"] = 0
    assert copy.deepcopy((rb.TESTS, rb.OFFSETS, rb.LAUNCH)) == before
    assert rb.flight_check()[0]["printed_yd"] == 284
