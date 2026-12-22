"""Contract tests for elevation.py: reference values R1 to R6, model values M1 to M13, properties P1 to P6.
See CONTRACT.md. Written by the evaluator; the builder must not edit them.

The source figures below restate SOURCES.md (S1, S2, S5, S7 to S9, S16, S17). The model values come from the
evaluator's own run of 004's flight with the stop at target height, so the tests check elevation.py against
the contract, not a copy of it."""

import copy
import math
import os
import sys

import pytest

import elevation as el

HERE = os.path.dirname(os.path.abspath(__file__))
FLIGHT_004 = os.path.normpath(os.path.join(HERE, "..", "..", "004-ball-flight-laws"))
if FLIGHT_004 not in sys.path:
    sys.path.append(FLIGHT_004)

import flight  # noqa: E402
import launch  # noqa: E402
import presets  # noqa: E402

REL = 1e-6
MINUS = "\u2212"


def approx(x):
    return pytest.approx(x, rel=REL, abs=1e-9)


def flat_004(club, player):
    p = presets.preset(club, player)
    ln = launch.deliver(p["club_speed"], p["attack"], p["path"], p["face"], p["dyn_loft"], p["club"],
                        spin_trim=p["spin_trim"])
    return flight.simulate(ln.ball_speed_mph, ln.launch_deg, ln.launch_dir_deg, ln.spin_rpm, ln.spin_axis_deg)


# ---------------------------------------------------------------- constants and interface

def test_constants():
    assert tuple(el.PLAYERS) == ("pga", "lpga", "amateur")
    assert el.DEFAULT_PLAYER == "amateur"
    assert tuple(el.D_YD) == (50, 300) and tuple(el.H_FT) == (-100, 100)
    assert tuple(el.D_M) == (45, 275) and tuple(el.H_M) == (-30, 30)
    assert (el.DEFAULT_D_YD, el.DEFAULT_H_FT, el.DEFAULT_D_M, el.DEFAULT_H_M) == (150, 30, 137, 9)
    assert tuple(el.D_BOX_YD) == approx((45 / 0.9144, 275 / 0.9144))
    assert tuple(el.H_BOX_YD) == approx((-100 / 3, 100 / 3))
    assert tuple(el.TABLE_H_YD) == (-30, -20, -10, 10, 20, 30)
    assert tuple(el.TABLE_H_M) == (-30, -20, -10, 10, 20, 30)


def test_clubs_and_names():
    assert tuple(el.clubs("pga")) == tuple(presets.CLUBS)
    assert tuple(el.clubs("amateur")) == tuple(presets.CLUBS)
    assert tuple(el.clubs("lpga")) == tuple(c for c in presets.CLUBS if c != "3i")
    names = [el.club_name(c) for c in presets.CLUBS]
    assert names == ["Driver", "3 wood", "5 wood", "Hybrid", "3 iron", "4 iron", "5 iron", "6 iron", "7 iron",
                     "8 iron", "9 iron", "PW"]


# ---------------------------------------------------------------- reference values

def test_r1_trackman_7_iron():
    # S1 and S2: peak yd, land angle deg, carry yd. The 004 data rows carry them (S16).
    s1, s2 = (34, 51, 176), (26, 47, 143)
    assert s1 == (34, 51, 176) and s2 == (26, 47, 143)
    # The model's flat 7 iron sits within 5 yd of S1 and 3 yd of S2 on carry (S17), so the change, not the carry, is the output.
    assert abs(el.carry_to("7i", "pga", 0) - s1[2]) < 5
    assert abs(el.carry_to("7i", "lpga", 0) - s2[2]) < 3


@pytest.mark.parametrize("player", ["pga", "lpga", "amateur"])
def test_r2_flat_carry_matches_004(player):
    for club in el.clubs(player):
        assert el.carry_to(club, player, 0) == pytest.approx(flat_004(club, player).carry_yd, rel=1e-9)
        assert el.peak_yd(club, player) == pytest.approx(flat_004(club, player).max_height_yd, rel=1e-9)


def test_r3_r4_rules_of_thumb():
    bushnell = 8 / (160 * math.sin(math.atan(0.06)))
    leupold = 14 / (150 * math.sin(math.radians(6)))
    assert bushnell == pytest.approx(0.83, abs=0.005)
    assert leupold == pytest.approx(0.89, abs=0.005)
    assert el.shot(150, 10, "pga")["per_yd"] == pytest.approx(0.91, abs=0.005)
    assert -el.change_yd("7i", "amateur", 10) / 10 == pytest.approx(1.11, abs=0.005)
    for x in (el.shot(150, 10, "pga")["per_yd"], -el.change_yd("7i", "amateur", 10) / 10):
        assert 0.8 <= x <= 1.2


def test_r5_nikon_line_of_sight():
    assert el.los_yd(146.4, 33.4) == pytest.approx(150.2, abs=0.05)
    assert 146.4 + 33.4 == pytest.approx(179.8, abs=1e-9)
    assert el.shot(150, 10, "amateur")["los_yd"] == approx(math.hypot(150, 10))


# ---------------------------------------------------------------- model values

def test_m1_flat_carry():
    assert el.carry_to("driver", "pga", 0) == approx(282.125094)
    assert el.carry_to("7i", "pga", 0) == approx(171.680738)
    assert el.carry_to("7i", "amateur", 0) == approx(141.170658)
    assert el.carry_to("pw", "lpga", 0) == approx(109.164715)


def test_m2_change_at_plus_10():
    want = {("driver", "pga"): -13.33186, ("7i", "pga"): -9.098103, ("pw", "pga"): -8.944602,
            ("7i", "amateur"): -11.06338, ("pw", "amateur"): -10.43521, ("7i", "lpga"): -10.88727}
    for (club, player), v in want.items():
        assert el.change_yd(club, player, 10) == approx(v), (club, player)


def test_m3_tour_7_iron_across_heights():
    for h, v in ((-30, 24.14690), (-20, 16.35735), (-10, 8.371134), (20, -19.66099), (30, -34.01562)):
        assert el.change_yd("7i", "pga", h) == approx(v), h


def test_m4_peaks():
    assert el.peak_yd("7i", "pga") == approx(36.60447)
    assert el.peak_yd("7i", "amateur") == approx(26.12958)
    assert el.peak_yd("driver", "amateur") == approx(26.71120)


def test_m5_default():
    s = el.shot(150, 10, "amateur")
    assert s["club"] == "4i" and s["ref_club"] == "4i" and s["reach"] and not s["beyond"]
    assert s["carry_h"] == approx(155.6598)
    assert s["margin_yd"] == approx(5.659836)
    assert s["change_yd"] == approx(-14.96191)
    assert s["plays_like_yd"] == approx(164.9619)
    assert el.dist_text(s["plays_like_yd"], "yd") == "165 yd"
    assert el.change_text(s["change_yd"], "yd") == "+15 yd"
    assert el.height_text(10, "yd") == "30 ft up"


def test_m6_tour_men():
    s = el.shot(150, 10, "pga")
    assert s["club"] == "7i"
    assert s["plays_like_yd"] == approx(159.0981)
    assert s["per_yd"] == approx(0.9098103)


def test_m7_downhill():
    s = el.shot(150, -10, "amateur")
    assert s["club"] == "7i"
    assert s["margin_yd"] == approx(0.6142589)
    assert s["change_yd"] == approx(9.443601)
    assert s["plays_like_yd"] == approx(140.5564)
    assert el.change_text(s["change_yd"], "yd") == MINUS + "9 yd"


def test_m8_level():
    s = el.shot(150, 0, "amateur")
    assert s["club"] == "6i"
    assert s["change_yd"] == pytest.approx(0, abs=1e-12)
    assert s["plays_like_yd"] == pytest.approx(150, abs=1e-12)
    assert s["per_yd"] is None


def test_m9_out_of_reach():
    s = el.shot(150, 100 / 3, "amateur")
    assert s["reach"] is False and s["club"] is None and s["ref_club"] is None and s["beyond"] is False
    assert s["plays_like_yd"] is None and s["change_yd"] is None and s["carry_h"] is None and s["per_yd"] is None
    assert s["max_peak_yd"] == approx(26.71120)


def test_m10_beyond_the_longest_club():
    s = el.shot(300, 10, "amateur")
    assert s["club"] is None and s["beyond"] is True and s["reach"] is True and s["ref_club"] == "driver"
    assert s["margin_yd"] is None and s["carry_h"] is None
    assert s["plays_like_yd"] == approx(314.4822)


def test_m11_short_distance():
    s = el.shot(50, 10, "pga")
    assert s["club"] == "pw"
    assert s["margin_yd"] == approx(71.56830)


def test_m12_table():
    rows = el.table("lpga")
    assert [r["club"] for r in rows] == list(el.clubs("lpga")) and len(rows) == 11
    assert all(r["changes"][5] is None for r in rows)
    for r in el.table("pga"):
        assert all(c is not None for c in r["changes"]), r["club"]
        assert r["flat_yd"] == approx(el.carry_to(r["club"], "pga", 0))
        assert r["peak_yd"] == approx(el.peak_yd(r["club"], "pga"))
        assert r["changes"] == [approx(el.change_yd(r["club"], "pga", h)) for h in el.TABLE_H_YD]


def test_m13_texts():
    assert el.dist_text(164.9619, "yd") == "165 yd"
    assert el.dist_text(163.2170, "m") == "149 m"
    assert el.dist_text(150.5, "yd") == "151 yd"
    assert el.dist_text(149.5, "yd") == "150 yd"
    assert el.change_text(-14.96, "yd") == "+15 yd"
    assert el.change_text(9.44, "yd") == MINUS + "9 yd"
    assert el.change_text(0.4, "yd") == "0 yd"
    assert el.change_text(-0.4, "m") == "0 m"
    assert el.change_text(-2.5, "yd") == "+3 yd"
    assert el.height_text(10, "yd") == "30 ft up"
    assert el.height_text(-10, "m") == "9 m down"
    assert el.height_text(0.1, "yd") == "level"
    assert el.height_text(0, "m") == "level"
    assert el.round_half_up(2.5) == 3 and el.round_half_up(-2.5) == -3 and el.round_half_up(0.125, 2) == 0.13


# ---------------------------------------------------------------- properties

HS = [x * 0.5 for x in range(-66, 67)]


@pytest.mark.parametrize("player", ["pga", "lpga", "amateur"])
def test_p1_carry_falls_with_height(player):
    for club in el.clubs(player):
        xs = [el.carry_to(club, player, h) for h in HS]
        xs = [x for x in xs if x is not None]
        assert all(b < a for a, b in zip(xs, xs[1:])), club


@pytest.mark.parametrize("player", ["pga", "lpga", "amateur"])
def test_p2_uphill_costs_more_than_downhill_gains(player):
    for club in el.clubs(player):
        for h in (5, 10, 20):
            up, down = el.change_yd(club, player, h), el.change_yd(club, player, -h)
            if up is not None and down is not None:
                assert -up > down, (club, h)


@pytest.mark.parametrize("player", ["pga", "lpga", "amateur"])
def test_p3_above_the_peak(player):
    for club in el.clubs(player):
        pk = el.peak_yd(club, player)
        if pk + 1 <= 100 / 3:
            assert el.carry_to(club, player, pk + 1) is None, club
            assert el.carry_to(club, player, pk - 1) is not None, club


@pytest.mark.parametrize("player", ["pga", "lpga", "amateur"])
def test_p4_pick_rule(player):
    for d in (60, 100, 140, 180, 220, 260):
        for h in (-20, -5, 0, 5, 15):
            s = el.shot(d, h, player)
            if s["club"] is None:
                continue
            assert s["carry_h"] >= d
            others = [el.carry_to(c, player, h) for c in el.clubs(player) if c != s["club"]]
            assert not any(x is not None and d <= x < s["carry_h"] for x in others), (d, h)
        assert el.shot(d, 0, player)["plays_like_yd"] == pytest.approx(d, abs=1e-12)


def test_p5_higher_flight_loses_less():
    tour = el.change_yd("7i", "pga", 10)
    assert tour > el.change_yd("7i", "amateur", 10)
    assert tour > el.change_yd("7i", "lpga", 10)


BAD = [float("nan"), float("inf"), True, "150", None]


def test_p6_bad_inputs():
    lo, hi = 45 / 0.9144, 275 / 0.9144
    for d in (lo - 0.01, hi + 0.01, *BAD):
        with pytest.raises(ValueError):
            el.shot(d, 0, "pga")
    for h in (-100 / 3 - 0.01, 100 / 3 + 0.01, *BAD):
        with pytest.raises(ValueError):
            el.shot(150, h, "pga")
        with pytest.raises(ValueError):
            el.carry_to("7i", "pga", h)
    for p in ("PGA", "senior", "", None, 1):
        with pytest.raises(ValueError):
            el.shot(150, 0, p)
    for c in ("7I", "2i", "", None):
        with pytest.raises(ValueError):
            el.carry_to(c, "pga", 0)
    with pytest.raises(ValueError):
        el.carry_to("3i", "lpga", 0)
    for fn in (el.dist_text, el.change_text, el.height_text):
        with pytest.raises(ValueError):
            fn(10, "ft")
    el.shot(lo, 0, "pga")
    el.shot(hi, 0, "pga")
    el.shot(150, 100 / 3, "pga")
    el.shot(150, -100 / 3, "pga")


def test_p6_nothing_mutates():
    before = (copy.deepcopy(el.PLAYERS), copy.deepcopy(el.TABLE_H_YD), tuple(presets.CLUBS),
              flight.STANDARD.density, flight.STANDARD.viscosity)
    el.shot(150, 10, "amateur")
    el.table("lpga")
    el.carry_to("driver", "pga", -20)
    after = (el.PLAYERS, el.TABLE_H_YD, tuple(presets.CLUBS), flight.STANDARD.density, flight.STANDARD.viscosity)
    assert before == after
