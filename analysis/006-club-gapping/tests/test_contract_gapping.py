"""Contract tests for gapping.py: reference values R1 to R12, model values M1 to M9,
properties P1 to P8. See CONTRACT.md. Written by the evaluator; the builder must not edit them."""

import math

import pytest

import gapping
import presets

DRIVER_PRESET_MPH = 94.0


def _row(table, club):
    return next(r for r in table if r["club"] == club)


# ---------------------------------------------------------------- reference values

@pytest.mark.parametrize("rid, golfer, hcp, mph", [
    ("R1", "men", 0, 110), ("R2", "men", 5, 101), ("R3", "men", 10, 95), ("R4", "men", 14.5, 94),
    ("R5", "women", 0, 90), ("R6", "women", 5, 87), ("R7", "women", 10, 83), ("R8", "women", 15, 79),
])
def test_published_driver_speeds(rid, golfer, hcp, mph):
    d = gapping.driver_speed(hcp, golfer)
    assert d["mph"] == mph, rid
    assert d["basis"] == "measured", rid


def test_bogey_point():
    b = gapping.BOGEY_HANDICAP_MEN
    assert 14.5 < b <= 30
    d = gapping.driver_speed(b, "men")
    assert d["mph"] == pytest.approx(92.0, abs=1e-9)
    assert d["basis"] == "measured"


S4 = {0: 178, 5: 164, 10: 161, 15: 154, 20: 146, 25: 132}
S5 = {0: 149, 5: 138, 10: 126, 15: 119, 20: 107, 25: 103, 30: 98}
S6 = {0: 141, 5: 126, 10: 127, 15: 121, 20: 108, 25: 90}


@pytest.mark.parametrize("rid, club, golfer, table", [("R9", "7i", "men", S4), ("R10", "7i", "women", S5), ("R11", "pw", "men", S6)])
def test_measured_references(rid, club, golfer, table):
    for band, yd in table.items():
        r = gapping.reference_carry(club, band, golfer)
        assert r is not None, (rid, band)
        assert r["yd"] == yd, (rid, band)
        assert r["band"] == band, (rid, band)
        assert r["source"], (rid, band)


def test_reference_nearest_band():
    assert gapping.reference_carry("7i", 7, "men")["band"] == 5
    assert gapping.reference_carry("7i", 8, "men")["band"] == 10
    assert gapping.reference_carry("7i", 30, "men")["band"] == 25
    assert gapping.reference_carry("pw", 4, "women") is None
    assert gapping.reference_carry("5i", 10, "men") is None


# Added 2026-12-22. Men's 7-iron and wedge stop at 25 in S4 and S6; the 20 to 25 line runs on, modeled.
def test_carry_by_handicap_every_handicap_0_to_30():
    for club, golfer, table in (("7i", "men", S4), ("7i", "women", S5), ("pw", "men", S6)):
        rows = [gapping.carry_by_handicap(club, h, golfer) for h in range(31)]
        for h, r in enumerate(rows):
            assert math.isfinite(r["yd"]) and 60 < r["yd"] < 180, (club, golfer, h)
            want = "measured" if h in table else "interpolated" if h < max(table) else "modeled"
            assert r["basis"] == want, (club, golfer, h)
            if h in table:
                assert r["yd"] == table[h]
        for a, b in zip(rows, rows[1:]):
            # S6 prints 126 at 5 and 127 at 10, so the wedge rises 0.2 yd a stroke there and nowhere else
            assert b["yd"] <= a["yd"] + (0.2 + 1e-9 if club == "pw" else 0), (club, golfer)
    assert gapping.carry_by_handicap("7i", 30, "men")["yd"] == pytest.approx(118, abs=1e-9)
    assert gapping.carry_by_handicap("pw", 30, "men")["yd"] == pytest.approx(72, abs=1e-9)
    assert gapping.carry_by_handicap("7i", 30, "women") == {"yd": 98, "basis": "measured", "source_id": "S5"}
    assert gapping.carry_by_handicap("5i", 10, "men") is None
    with pytest.raises(ValueError):
        gapping.carry_by_handicap("7i", 30.5, "men")


def test_every_handicap_flies_a_full_bag():
    """All 31 handicaps, both golfers: a driver speed with a label and a finite carry for every club."""
    for golfer in gapping.GOLFERS:
        for h in range(31):
            d = gapping.driver_speed(h, golfer)
            assert all(math.isfinite(r["carry_yd"]) and r["carry_yd"] > 50 for r in gapping.bag_table(d["mph"])), (golfer, h)


def test_r12_women_extended_line():
    d = gapping.driver_speed(30, "women")
    assert d["mph"] == pytest.approx(67.0, abs=1e-9)
    assert d["basis"] == "modeled"


def test_interpolated_basis():
    d = gapping.driver_speed(7, "men")
    assert d["mph"] == pytest.approx(101 + (95 - 101) * 2 / 5, abs=1e-9)
    assert d["basis"] == "interpolated"


# ---------------------------------------------------------------- model values

ALL = list(presets.CLUBS)
NO_3_4 = [c for c in ALL if c not in ("3i", "4i")]

# id, driver mph, clubs, target, club, carry, gap, flag
MODEL = [
    ("M1", 110, None, 10, "driver", 255.6, 15.6, "hole"),
    ("M2", 110, None, 10, "7i", 164.3, 11.4, None),
    ("M3", 110, None, 10, "pw", 126.1, None, None),
    ("M4", 94, None, 10, "driver", 212.7, 14.2, None),
    ("M5", 94, None, 10, "7i", 141.2, 10.5, None),
    ("M6", 79, None, 10, "7i", 112.5, 8.4, None),
    ("M7", 88, None, 10, "hybrid", 163.6, 4.2, "overlap"),
    ("M8", 88, None, 10, "7i", 130.6, 9.8, None),
    ("M9", 88, NO_3_4, 9, "hybrid", 163.6, 14.5, "hole"),
]


@pytest.mark.parametrize("mid, mph, clubs, target, club, carry, gap, flag", MODEL)
def test_model_values(mid, mph, clubs, target, club, carry, gap, flag):
    r = _row(gapping.bag_table(mph, clubs=clubs, target_gap_yd=target), club)
    assert r["carry_yd"] == pytest.approx(carry, abs=0.3), mid
    if gap is None:
        assert r["gap_yd"] is None, mid
    else:
        assert r["gap_yd"] == pytest.approx(gap, abs=0.3), mid
    assert r["flag"] == flag, mid


def test_table_shape():
    t = gapping.bag_table(94)
    assert [r["club"] for r in t] == ALL
    for r in t:
        assert set(r) >= {"club", "club_speed_mph", "carry_yd", "gap_yd", "flag"}
    t = gapping.bag_table(94, clubs=["pw", "driver", "7i"])
    assert [r["club"] for r in t] == ["driver", "7i", "pw"]


# ---------------------------------------------------------------- properties

@pytest.mark.parametrize("mph", [60, 79, 94, 110, 125])
def test_p1_ladder_identity(mph):
    for r in gapping.bag_table(mph):
        p = presets.preset(r["club"], "amateur")
        speed = p["club_speed"] * mph / DRIVER_PRESET_MPH
        assert r["club_speed_mph"] == pytest.approx(speed, abs=1e-9), r["club"]
        _, f = presets.fly(presets.scale_speed(p, speed))
        assert r["carry_yd"] == pytest.approx(f.carry_yd, abs=1e-9), r["club"]


def test_p2_carry_rises_with_speed():
    rows = [gapping.bag_table(m) for m in (60, 70, 80, 90, 100, 110, 125)]
    for i, club in enumerate(ALL):
        carries = [t[i]["carry_yd"] for t in rows]
        assert all(a < b for a, b in zip(carries, carries[1:])), club


@pytest.mark.parametrize("golfer", ["men", "women"])
def test_p3_speed_never_rises_with_handicap(golfer):
    v = [gapping.driver_speed(h, golfer)["mph"] for h in range(31)]
    assert all(b <= a for a, b in zip(v, v[1:]))
    for h in range(31):
        assert gapping.driver_speed(h, golfer)["basis"] in ("measured", "interpolated", "modeled")


def test_p4_removed_clubs_join_gaps():
    full = {r["club"]: r["carry_yd"] for r in gapping.bag_table(88)}
    t = gapping.bag_table(88, clubs=NO_3_4)
    for a, b in zip(t, t[1:]):
        assert a["gap_yd"] == pytest.approx(full[a["club"]] - full[b["club"]], abs=1e-9), a["club"]
    assert t[-1]["gap_yd"] is None and t[-1]["flag"] is None


def test_p5_slow_speed_negative_gap():
    t = gapping.bag_table(60)
    five, six = _row(t, "5i"), _row(t, "6i")
    assert five["carry_yd"] < six["carry_yd"]
    assert five["gap_yd"] < 0
    assert five["flag"] == "overlap"


def test_p6_flags_follow_target():
    # hybrid gap with 3i and 4i out at 88 mph is about 14.5 yd
    assert _row(gapping.bag_table(88, clubs=NO_3_4, target_gap_yd=8), "hybrid")["flag"] == "hole"
    assert _row(gapping.bag_table(88, clubs=NO_3_4, target_gap_yd=10), "hybrid")["flag"] is None
    for tg in (8, 10, 12, 15):
        for r in gapping.bag_table(101, target_gap_yd=tg)[:-1]:
            g = r["gap_yd"]
            want = "overlap" if g < 6 else ("hole" if g > 1.5 * tg else None)
            assert r["flag"] == want, (tg, r["club"])


@pytest.mark.parametrize("call", [
    lambda: gapping.driver_speed(-1, "men"),
    lambda: gapping.driver_speed(31, "men"),
    lambda: gapping.driver_speed(math.nan, "men"),
    lambda: gapping.driver_speed(10, "juniors"),
    lambda: gapping.bag_table(59.9),
    lambda: gapping.bag_table(125.1),
    lambda: gapping.bag_table(94, target_gap_yd=7.9),
    lambda: gapping.bag_table(94, target_gap_yd=15.1),
    lambda: gapping.bag_table(94, clubs=["7i", "gw"]),
    lambda: gapping.bag_table(94, clubs=["7i", "7i"]),
    lambda: gapping.bag_table(94, clubs=[]),
])
def test_p7_bad_inputs_raise(call):
    with pytest.raises(ValueError):
        call()


@pytest.mark.parametrize("band", [0, 5, 10, 15])
def test_p8_no_fit_model_under_shot_scope(band):
    mph = gapping.driver_speed(band, "men")["mph"]
    model = _row(gapping.bag_table(mph), "7i")["carry_yd"]
    assert 10.0 <= S4[band] - model <= 20.0
