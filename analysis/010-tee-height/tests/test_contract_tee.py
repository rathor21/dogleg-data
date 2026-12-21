"""Contract tests for tee.py: reference values R1 to R9, model values M1 to M7, properties P1 to P8.
See CONTRACT.md. Written by the evaluator; the builder must not edit them.

The reference shots below go straight through the 004 modules, so the tests check tee.py against
the lab, not against a copy of tee.py."""

import math

import pytest

import chart
import flight
import launch
import presets
import tee

TOL = 1e-9
SET_KEYS = ("men_p1_all", "men_p1_driver", "men_p2", "women_p2")
K = {  # strike mm, attack deg per inch (S6), the evaluator's own copy
    "men_p1_all": (4.2, (6 * 1.847 + 3 * 1.69) / 9),
    "men_p1_driver": (3.65, 1.69),
    "men_p2": (2.2, 1.78),
    "women_p2": (1.6, 1.8),
}
PRESET = presets.preset("driver", "amateur")
OFFSET = PRESET["dyn_loft"] - chart.optimal_loft(PRESET["club_speed"], PRESET["attack"]).dyn_loft_deg


def ref_shot(cs, attack, up):
    dl = launch.clamp_loft(chart.optimal_loft(cs, attack).dyn_loft_deg + OFFSET, attack)
    ln, f = presets.fly(PRESET, club_speed=float(cs), attack=attack, dyn_loft=dl, strike_up=up)
    return {"carry_yd": f.carry_yd, "total_yd": flight.roll(f), "ball_speed_mph": ln.ball_speed_mph,
            "launch_deg": ln.launch_deg, "spin_rpm": ln.spin_rpm, "descent_deg": f.land_angle_deg,
            "dyn_loft_deg": ln.dyn_loft_deg}


def ref_compare(cs, u, n, attack=None, up=0.0, s="men_p1_all"):
    a0 = PRESET["attack"] if attack is None else attack
    ks, ka = K[s]
    d = n - u
    return {"usual": ref_shot(cs, a0, up), "new": ref_shot(cs, a0 + ka * d, up + ks * d),
            "strike_only": ref_shot(cs, a0, up + ks * d), "attack_only": ref_shot(cs, a0 + ka * d, up)}


# ---------------------------------------------------------------- reference values

def test_r1_r2_r3_sets():
    assert tee.DEFAULT_SET == "men_p1_all"
    assert set(tee.SETS) == set(SET_KEYS)
    S = tee.SETS
    assert S["men_p1_all"]["strike_mm_per_in"] == 4.2
    for k in SET_KEYS:
        assert S[k]["strike_mm_per_in"] == pytest.approx(K[k][0], abs=TOL), k
        assert S[k]["attack_deg_per_in"] == pytest.approx(K[k][1], abs=TOL), k
        assert 1.69 - TOL <= S[k]["attack_deg_per_in"] <= 1.85 + TOL, k
        for f in ("label", "source"):
            assert isinstance(S[k][f], str) and S[k][f], (k, f)
    assert S["men_p1_all"]["club_speed_mph_per_in"] == pytest.approx((6 * 0.630 + 3 * -0.021) / 9, abs=TOL)
    assert S["men_p1_driver"]["club_speed_mph_per_in"] == pytest.approx(-0.021, abs=TOL)
    assert S["men_p2"]["club_speed_mph_per_in"] == pytest.approx(0.58, abs=TOL)
    assert S["women_p2"]["club_speed_mph_per_in"] == pytest.approx(1.3, abs=TOL)
    carry = {"men_p1_all": (6 * 15.4 + 3 * 5.94) / 9, "men_p1_driver": 5.94, "men_p2": 12.8, "women_p2": 27.2}
    total = {"men_p1_all": (6 * 6.57 + 3 * -1.39) / 9, "men_p1_driver": -1.39, "men_p2": 6.2, "women_p2": 13}
    for k in SET_KEYS:
        assert S[k]["carry_yd_per_in"] == pytest.approx(carry[k], abs=TOL), k
        assert S[k]["total_yd_per_in"] == pytest.approx(total[k], abs=TOL), k
    assert {k: S[k]["n"] for k in SET_KEYS} == {"men_p1_all": 9, "men_p1_driver": 3, "men_p2": 7, "women_p2": 7}
    assert {k: S[k]["driver_only"] for k in SET_KEYS} == {
        "men_p1_all": False, "men_p1_driver": True, "men_p2": False, "women_p2": False}


def test_r4_to_r9_constants():
    assert tee.BALL_RADIUS_IN == 0.84
    assert tee.MM_PER_IN == 25.4
    assert tuple(tee.TEE_INPUT_IN) == (0.25, 2.5)
    assert tuple(tee.TESTED_RANGE_IN) == (0.6, 1.669)
    assert tee.TEE_LENGTH_MAX_IN == 4.0


# ---------------------------------------------------------------- model values

def test_m1_lower_half_inch():
    c = tee.compare(95, 1.3, 0.8)
    assert c["usual"]["carry_yd"] == pytest.approx(215.85, abs=0.01)
    assert c["new"]["carry_yd"] == pytest.approx(213.59, abs=0.01)
    assert c["carry_change_yd"] == pytest.approx(-2.26, abs=0.01)
    assert c["strike_part_yd"] == pytest.approx(-0.45, abs=0.01)
    assert c["attack_part_yd"] == pytest.approx(-1.82, abs=0.01)
    assert c["usual"]["total_yd"] == pytest.approx(241.13, abs=0.01)
    assert c["new"]["total_yd"] == pytest.approx(237.58, abs=0.01)


def test_m2_raise_half_inch_strike_lever_still_loses():
    c = tee.compare(95, 1.3, 1.8)
    assert c["carry_change_yd"] == pytest.approx(1.65, abs=0.01)
    assert c["strike_part_yd"] == pytest.approx(-0.15, abs=0.01)
    assert c["attack_part_yd"] == pytest.approx(1.80, abs=0.01)


def test_m3_faster_swing():
    c = tee.compare(110, 1.5, 1.0)
    assert c["usual"]["carry_yd"] == pytest.approx(262.74, abs=0.01)
    assert c["carry_change_yd"] == pytest.approx(-3.09, abs=0.01)


def test_m4_shift():
    s = tee.shift(1.3, 0.8)
    assert s["delta_in"] == pytest.approx(-0.5, abs=TOL)
    assert s["strike_mm"] == pytest.approx(-2.1, abs=1e-6)
    assert s["attack_deg"] == pytest.approx(-0.897333, abs=1e-6)
    assert s["club_speed_mph"] == pytest.approx(-0.2065, abs=1e-6)


def test_m5_per_inch():
    assert tee.modeled_carry_per_inch(95, 1.3) == pytest.approx(3.91, abs=0.01)
    assert tee.modeled_carry_per_inch(95, 1.3, set="men_p1_driver") == pytest.approx(3.67, abs=0.01)


def test_m6_rule_of_thumb():
    assert tee.rule_of_thumb_in() == pytest.approx(1.246614, abs=1e-6)
    assert tee.rule_of_thumb_in(50.8) == pytest.approx(1.16, abs=TOL)
    assert tee.rule_of_thumb_in(71.12) == pytest.approx(71.12 / 25.4 - 0.84, abs=TOL)


def test_m7_no_change_is_the_lab_shot():
    s = tee.tee_shot(95, 1.3, 1.3)
    assert s["carry_yd"] == pytest.approx(215.85, abs=0.01)
    assert s["total_yd"] == pytest.approx(241.13, abs=0.01)
    assert s["ball_speed_mph"] == pytest.approx(138.28, abs=0.01)
    assert s["spin_rpm"] == pytest.approx(3280, abs=1)


# ---------------------------------------------------------------- properties

@pytest.mark.parametrize("s", SET_KEYS)
def test_p1_shift_linear_and_antisymmetric(s):
    z = tee.shift(1.1, 1.1, set=s)
    assert all(abs(z[k]) <= TOL for k in ("delta_in", "strike_mm", "attack_deg", "club_speed_mph"))
    a, b = tee.shift(1.3, 0.55, set=s), tee.shift(0.55, 1.3, set=s)
    for k in ("delta_in", "strike_mm", "attack_deg", "club_speed_mph"):
        assert a[k] == pytest.approx(-b[k], abs=TOL)
    one = tee.shift(1.0, 2.0, set=s)
    half = tee.shift(1.0, 1.5, set=s)
    for k in ("strike_mm", "attack_deg", "club_speed_mph"):
        assert one[k] == pytest.approx(2 * half[k], abs=TOL)
    assert one["strike_mm"] == pytest.approx(K[s][0], abs=TOL)
    assert one["attack_deg"] == pytest.approx(K[s][1], abs=TOL)


@pytest.mark.parametrize("cs,attack,up", [(60, None, 0.0), (95, None, 0.0), (130, None, 0.0), (95, 3.0, -4.0), (80, -5.0, 6.0)])
def test_p2_zero_change_is_lab(cs, attack, up):
    a = PRESET["attack"] if attack is None else attack
    b = tee.base_delivery(cs, attack)
    assert b["attack"] == pytest.approx(a, abs=TOL)
    assert b["club_speed"] == pytest.approx(cs, abs=TOL)
    assert b["spin_trim"] == pytest.approx(PRESET["spin_trim"], abs=TOL)
    assert b["dyn_loft"] == pytest.approx(launch.clamp_loft(chart.optimal_loft(cs, a).dyn_loft_deg + OFFSET, a), abs=TOL)
    got = tee.tee_shot(cs, 1.2, 1.2, attack=attack, strike_up=up)
    want = ref_shot(cs, a, up)
    for k, v in want.items():
        assert got[k] == pytest.approx(v, abs=TOL), k


CASES = [(95, 1.3, 0.8, None, 0.0, "men_p1_all"), (95, 1.3, 1.8, None, 0.0, "men_p1_all"),
         (72, 0.5, 2.2, 2.0, 3.0, "men_p2"), (118, 1.6, 0.7, -3.0, -2.0, "women_p2"),
         (60, 0.25, 1.0, 6.0, 0.0, "men_p1_driver"), (130, 2.5, 1.2, -5.0, 5.0, "men_p1_all")]


@pytest.mark.parametrize("cs,u,n,attack,up,s", CASES)
def test_p3_p4_compare_matches_lab(cs, u, n, attack, up, s):
    got = tee.compare(cs, u, n, attack=attack, strike_up=up, set=s)
    want = ref_compare(cs, u, n, attack=attack, up=up, s=s)
    for part in ("usual", "new", "strike_only", "attack_only"):
        for k, v in want[part].items():
            assert got[part][k] == pytest.approx(v, abs=TOL), (part, k)
    assert got["carry_change_yd"] == pytest.approx(want["new"]["carry_yd"] - want["usual"]["carry_yd"], abs=TOL)
    assert got["strike_part_yd"] == pytest.approx(want["strike_only"]["carry_yd"] - want["usual"]["carry_yd"], abs=TOL)
    assert got["attack_part_yd"] == pytest.approx(want["attack_only"]["carry_yd"] - want["usual"]["carry_yd"], abs=TOL)
    assert got["total_change_yd"] == pytest.approx(want["new"]["total_yd"] - want["usual"]["total_yd"], abs=TOL)
    assert got["carry_change_yd"] == pytest.approx(
        got["strike_part_yd"] + got["attack_part_yd"] + got["interaction_yd"], abs=1e-12)
    for lev, part in (("both", "new"), ("strike", "strike_only"), ("attack", "attack_only"), ("none", "usual")):
        sh = tee.tee_shot(cs, u, n, attack=attack, strike_up=up, set=s, levers=lev)
        assert sh["carry_yd"] == pytest.approx(want[part]["carry_yd"], abs=TOL), lev


def test_p3_per_inch_matches_lab():
    for s in SET_KEYS:
        ks, ka = K[s]
        a0 = PRESET["attack"]
        want = ref_shot(95, a0 + ka / 2, ks / 2)["carry_yd"] - ref_shot(95, a0 - ka / 2, -ks / 2)["carry_yd"]
        assert tee.modeled_carry_per_inch(95, 1.3, set=s) == pytest.approx(want, abs=TOL), s


@pytest.mark.parametrize("s", SET_KEYS)
def test_p5_lower_tee_lowers_strike_and_attack(s):
    d = tee.shift(1.3, 0.9, set=s)
    assert d["strike_mm"] < 0 and d["attack_deg"] < 0
    for cs in range(60, 131, 10):
        c = tee.compare(cs, 1.3, 0.9, set=s)
        assert c["new"]["attack_deg"] < c["usual"]["attack_deg"]
        assert c["new"]["strike_mm"] < c["usual"]["strike_mm"]
        assert c["attack_part_yd"] < 0, cs


def test_p6_club_speed_held(monkeypatch):
    base = tee.tee_shot(95, 1.3, 0.8)
    for k in SET_KEYS:
        monkeypatch.setitem(tee.SETS[k], "club_speed_mph_per_in", 50.0)
    assert tee.tee_shot(95, 1.3, 0.8)["ball_speed_mph"] == pytest.approx(base["ball_speed_mph"], abs=TOL)


BAD = [
    lambda: tee.tee_shot(59.9, 1.3, 1.3), lambda: tee.tee_shot(130.1, 1.3, 1.3),
    lambda: tee.tee_shot(95, 0.2, 1.3), lambda: tee.tee_shot(95, 1.3, 2.6),
    lambda: tee.tee_shot(95, 1.3, 1.3, attack=-5.1), lambda: tee.tee_shot(95, 1.3, 1.3, attack=6.1),
    lambda: tee.tee_shot(95, 1.3, 1.3, strike_up=10.1), lambda: tee.tee_shot(95, 1.3, 1.3, strike_up=-10.1),
    lambda: tee.tee_shot(95, 1.3, 1.3, set="men"), lambda: tee.tee_shot(95, 1.3, 1.3, levers="spin"),
    lambda: tee.tee_shot(float("nan"), 1.3, 1.3), lambda: tee.tee_shot(95, float("inf"), 1.3),
    lambda: tee.tee_shot(True, 1.3, 1.3), lambda: tee.tee_shot(95, 1.3, 1.3, attack=True),
    lambda: tee.shift(1.3, 2.51), lambda: tee.shift(1.3, 1.0, set="x"),
    lambda: tee.rule_of_thumb_in(39.9), lambda: tee.rule_of_thumb_in(71.2), lambda: tee.rule_of_thumb_in(float("nan")),
    # shifted strike past 15 mm: 0.25 to 2.5 in moves +9.45 mm on top of +10
    lambda: tee.tee_shot(95, 0.25, 2.5, strike_up=10.0),
    # shifted attack past 10 deg: +6 plus 2.25 x 1.7947 = 10.04
    lambda: tee.tee_shot(95, 0.25, 2.5, attack=6.0),
    lambda: tee.compare(95, 0.25, 2.5, strike_up=10.0),
]


@pytest.mark.parametrize("i", range(len(BAD)))
def test_p7_value_errors(i):
    with pytest.raises(ValueError):
        BAD[i]()


def test_p7_bounds_accepted():
    tee.tee_shot(60, 0.25, 0.25, attack=-5.0, strike_up=-10.0)
    tee.tee_shot(130, 2.5, 2.5, attack=6.0, strike_up=10.0)
    tee.tee_shot(95, 0.25, 2.5)
    tee.rule_of_thumb_in(40.0)
    tee.rule_of_thumb_in(71.12)


def test_p8_tested_range():
    assert tee.in_tested_range(0.6) and tee.in_tested_range(1.669) and tee.in_tested_range(1.3)
    assert not tee.in_tested_range(0.59) and not tee.in_tested_range(1.67)


def test_sets_not_mutated():
    before = {k: dict(v) for k, v in tee.SETS.items()}
    tee.compare(95, 1.3, 0.8)
    tee.shift(1.3, 0.8)
    tee.modeled_carry_per_inch(95, 1.3)
    assert {k: dict(v) for k, v in tee.SETS.items()} == before
