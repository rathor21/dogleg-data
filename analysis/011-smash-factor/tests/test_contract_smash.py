"""Contract tests for smash.py: reference values R1 to R10, model values M1 to M6, properties P1 to P8.
See CONTRACT.md. Written by the evaluator; the builder must not edit them.

The reference shots below go straight through the 004 modules, so the tests check smash.py against
the lab, not against a copy of smash.py."""

import copy
import math

import pytest

import data
import flight
import launch
import presets
import smash

TOL = 1e-9
MEN = [("scratch", 1.49, 110, 161), ("5", 1.45, 101, 147), ("10", 1.45, 95, 138), ("14.5", 1.44, 94, 133),
       ("bogey", 1.43, 92, 131)]
WOMEN = [("scratch", 1.46, 90, 131), ("5", 1.45, 87, 125), ("10", 1.44, 83, 119), ("15", 1.41, 79, 111)]
TOUR = dict(zip(presets.CLUBS, (1.49, 1.47, 1.47, 1.47, 1.46, 1.44, 1.41, 1.39, 1.34, 1.33, 1.29, 1.24)))
LOST = [(("toe", 12.7), -0.7), (("toe", 25.4), 2.5), (("heel", 12.7), 3.4), (("heel", 25.4), 10.7),
        (("high", 12.7), 4.5), (("low", 12.7), 3.0)]


def lab_center(club, cs):
    p = presets.scale_speed(presets.preset(club, "amateur"), float(cs))
    ln = launch.deliver(float(cs), p["attack"], 0.0, 0.0, p["dyn_loft"], p["club"], spin_trim=p["spin_trim"])
    return p, ln


def ref_shot(club, cs, s):
    """Decision 2 through the lab's own params path: the smash law held at s."""
    p = presets.scale_speed(presets.preset(club, "amateur"), float(cs))
    m = dict(data.LAUNCH_MODEL, smash_a=s, smash_b=0.0, smash_c=0.0, smash_cap=s, smash_floor=s)
    ln = launch.deliver(float(cs), p["attack"], 0.0, 0.0, p["dyn_loft"], p["club"], params=m, spin_trim=p["spin_trim"])
    f = flight.simulate(ln.ball_speed_mph, ln.launch_deg, ln.launch_dir_deg, ln.spin_rpm, ln.spin_axis_deg)
    return {"carry_yd": f.carry_yd, "total_yd": flight.roll(f), "ball_speed_mph": ln.ball_speed_mph,
            "launch_deg": ln.launch_deg, "spin_rpm": ln.spin_rpm, "descent_deg": f.land_angle_deg}


# ---------------------------------------------------------------- reference values

def test_r1_r2_r3_rungs():
    assert tuple(smash.GROUPS) == ("men", "women")
    assert (smash.DEFAULT_CLUB, smash.DEFAULT_GROUP, smash.DEFAULT_RUNG) == ("driver", "men", "14.5")
    for g, want in (("men", MEN), ("women", WOMEN)):
        got = smash.RUNGS[g]
        assert [r["key"] for r in got] == [w[0] for w in want], g
        for r, (k, s, cs, bs) in zip(got, want):
            assert (r["smash"], r["club_speed_mph"], r["ball_speed_mph"]) == (s, cs, bs), (g, k)
            assert isinstance(r["label"], str) and r["label"], (g, k)
            assert "S1" in r["source"], (g, k)


def test_r4_tour():
    assert tuple(smash.CLUBS) == tuple(presets.CLUBS)
    assert dict(smash.TOUR_SMASH) == TOUR


def test_r5_ratio_of_averages():
    assert smash.smash_factor(94, 133) == pytest.approx(1.414894, abs=1e-6)
    assert smash.smash_factor(94, 133) != pytest.approx(1.44, abs=1e-3)


def test_r6_to_r10_constants():
    assert smash.ROBOT_CENTER_MPH == 158.4 and smash.ROBOT_CLUB_SPEED_MPH == 109.0
    assert dict(smash.ROBOT_LOST_MPH) == dict(LOST)
    assert (smash.CT_LIMIT_US, smash.CT_TOLERANCE_US) == (239, 18)
    assert (smash.COR_LIMIT, smash.COR_TOLERANCE) == (0.822, 0.008)
    assert tuple(smash.CLUB_SPEED_MPH) == (60.0, 130.0)
    assert tuple(smash.SMASH_INPUT) == (1.0, 1.6)
    assert smash.SMASH_WARN_ABOVE == 1.50
    assert smash.MPH_TO_MS == 0.44704


def test_r7_r8_strike_losses():
    rows = smash.strike_losses()
    assert [(r["position"], r["offset_mm"]) for r in rows] == [k for k, _ in LOST]
    want_pct = [-0.442, 2.5 / 1.584, 2.146, 6.755, 2.841, 1.894]
    for r, (k, lost), w in zip(rows, LOST, want_pct):
        assert r["lost_mph"] == lost, k
        assert r["lost_pct"] == pytest.approx(100 * lost / 158.4, abs=TOL), k
        assert r["lost_pct"] == pytest.approx(w, abs=1e-3), k
        assert r["lab_pct"] == pytest.approx(100 * (1 - launch.smash_strike_factor(k[1], 0.0)), abs=TOL), k


# ---------------------------------------------------------------- model values

def test_m1_default():
    r = smash.price("driver", 94, 133)
    assert r["smash"] == pytest.approx(133 / 94, abs=TOL)
    assert r["user"]["carry_yd"] == pytest.approx(204.57, abs=0.01)
    assert r["user"]["total_yd"] == pytest.approx(232.99, abs=0.01)
    assert r["amateur_benchmark"] is True and r["above_published"] is False
    carry = {x["key"]: (x["carry_yd"], x["carry_gain_yd"]) for x in r["rungs"]}
    want = {"scratch": (219.73, 15.16), "5": (211.81, 7.24), "10": (211.81, 7.24), "14.5": (209.78, 5.21),
            "bogey": (207.72, 3.15)}
    assert list(carry) == list(want)
    for k, (c, g) in want.items():
        assert carry[k][0] == pytest.approx(c, abs=0.01), k
        assert carry[k][1] == pytest.approx(g, abs=0.01), k
    r145 = [x for x in r["rungs"] if x["key"] == "14.5"][0]
    assert r145["ball_speed_mph"] == pytest.approx(94 * 1.44, abs=TOL)
    assert r145["ball_gain_mph"] == pytest.approx(2.36, abs=1e-6)


def test_m2_fast_men():
    r = smash.price("driver", 110, 155)
    assert r["smash"] == pytest.approx(1.409091, abs=1e-6)
    assert r["user"]["carry_yd"] == pytest.approx(247.61, abs=0.01)
    s = r["rungs"][0]
    assert s["key"] == "scratch" and s["carry_yd"] == pytest.approx(261.57, abs=0.01)
    assert s["carry_gain_yd"] == pytest.approx(13.96, abs=0.01)


def test_m3_women():
    r = smash.price("driver", 79, 111, "women")
    assert r["smash"] == pytest.approx(1.405063, abs=1e-6)
    assert r["user"]["carry_yd"] == pytest.approx(150.54, abs=0.01)
    g = {x["key"]: x for x in r["rungs"]}
    assert list(g) == ["scratch", "5", "10", "15"]
    assert g["15"]["carry_yd"] == pytest.approx(151.56, abs=0.01)
    assert g["15"]["carry_gain_yd"] == pytest.approx(1.02, abs=0.01)
    assert g["scratch"]["carry_gain_yd"] == pytest.approx(11.25, abs=0.01)


def test_m4_seven_iron():
    r = smash.price("7i", 80, 104)
    assert r["smash"] == pytest.approx(1.30, abs=TOL)
    assert r["amateur_benchmark"] is False
    assert r["user"]["carry_yd"] == pytest.approx(139.33, abs=0.01)
    assert [x["key"] for x in r["rungs"]] == ["tour"]
    t = r["rungs"][0]
    assert t["smash"] == 1.34 and "S5" in t["source"]
    assert t["carry_yd"] == pytest.approx(144.09, abs=0.01)
    assert t["carry_gain_yd"] == pytest.approx(4.75, abs=0.01)


def test_m5_shot_fields():
    s = smash.shot("driver", 94, 133 / 94)
    assert s["launch_deg"] == pytest.approx(12.2898, abs=1e-4)
    assert s["spin_rpm"] == pytest.approx(3186.34, abs=0.01)
    assert s["descent_deg"] == pytest.approx(36.13, abs=0.01)
    assert s["lab_smash"] == pytest.approx(1.454264, abs=1e-6)
    assert s["ball_speed_mph"] == pytest.approx(133.0, abs=TOL)


def test_m6_lab_column():
    rows = smash.strike_losses()
    assert {round(r["lab_pct"], 4) for r in rows if r["offset_mm"] == 12.7} == {3.2258}
    assert {round(r["lab_pct"], 4) for r in rows if r["offset_mm"] == 25.4} == {12.9032}


# ---------------------------------------------------------------- properties

@pytest.mark.parametrize("cs", [60, 77.5, 94, 112, 130])
@pytest.mark.parametrize("s", [1.0, 1.2345, 1.415, 1.49, 1.6])
def test_p1_round_trip(cs, s):
    assert smash.smash_factor(cs, smash.ball_speed(cs, s)) == pytest.approx(s, abs=1e-12)


@pytest.mark.parametrize("club", presets.CLUBS)
def test_p2_lab_smash_is_the_lab_shot(club):
    for cs in (60, 95, 130):
        p, ln = lab_center(club, cs)
        ln2, f = presets.fly(p)
        got = smash.shot(club, cs, ln.smash)
        assert got["lab_smash"] == pytest.approx(ln.smash, abs=TOL)
        assert got["carry_yd"] == pytest.approx(f.carry_yd, abs=TOL), (club, cs)
        assert got["spin_rpm"] == pytest.approx(ln2.spin_rpm, abs=1e-6), (club, cs)


@pytest.mark.parametrize("club", presets.CLUBS)
def test_p3_forced_smash_equals_lab_params(club):
    for cs, s in ((60, 1.05), (88, 1.3), (101, 1.45), (130, 1.58)):
        got, want = smash.shot(club, cs, s), ref_shot(club, cs, s)
        for k in want:
            assert got[k] == pytest.approx(want[k], abs=TOL), (club, cs, s, k)


@pytest.mark.parametrize("club", ["driver", "3w", "hybrid", "7i", "pw"])
def test_p4_p5_carry_rises_launch_held(club):
    carries, launches = [], []
    for i in range(13):
        s = 1.0 + 0.05 * i
        r = smash.shot(club, 90, s)
        carries.append(r["carry_yd"])
        launches.append(r["launch_deg"])
    assert all(b > a for a, b in zip(carries, carries[1:])), club
    assert max(launches) - min(launches) <= TOL, club
    for g in smash.GROUPS:
        rungs = smash.price("driver", 90, 130, g)["rungs"]
        for a, b in zip(rungs, rungs[1:]):
            assert a["smash"] >= b["smash"] and a["carry_yd"] >= b["carry_yd"] - TOL, g


def test_p6_ladders():
    s1 = {s for _, s, _, _ in MEN + WOMEN}
    for g in smash.GROUPS:
        d = smash.ladder("driver", g)
        assert [r["key"] for r in d] == [r["key"] for r in smash.RUNGS[g]]
        assert {r["smash"] for r in d} <= s1
        for club in presets.CLUBS[1:]:
            lad = smash.ladder(club, g)
            assert [(r["key"], r["smash"]) for r in lad] == [("tour", TOUR[club])], (club, g)


BAD = [
    ("smash_factor", (59.9, 90)), ("smash_factor", (130.1, 190)), ("smash_factor", (94, 93)),
    ("smash_factor", (94, 151)), ("smash_factor", (94, 0)), ("smash_factor", (94, -133)),
    ("smash_factor", (float("nan"), 133)), ("smash_factor", (94, float("inf"))), ("smash_factor", (True, 1.4)),
    ("ball_speed", (94, 0.99)), ("ball_speed", (94, 1.61)), ("ball_speed", (94, float("nan"))), ("ball_speed", (94, True)),
    ("ladder", ("putter",)), ("ladder", ("driver", "seniors")),
    ("shot", ("wedge", 94, 1.4)), ("shot", ("driver", 140, 1.4)), ("shot", ("driver", 94, 1.7)),
    ("price", ("driver", 94, 133, "juniors")), ("price", ("7i", 80, 200)), ("price", ("driver", 50, 70)),
]


@pytest.mark.parametrize("fn,args", BAD)
def test_p7_bad_inputs(fn, args):
    with pytest.raises(ValueError):
        getattr(smash, fn)(*args)


def test_p7_constants_untouched():
    before = copy.deepcopy((smash.RUNGS, dict(smash.TOUR_SMASH), dict(smash.ROBOT_LOST_MPH)))
    smash.price("driver", 94, 133, "women")
    for r in smash.ladder("driver"):
        r["smash"] = 9
    smash.strike_losses()[0]["lost_mph"] = 9
    assert (smash.RUNGS, dict(smash.TOUR_SMASH), dict(smash.ROBOT_LOST_MPH)) == before


def test_p8_on_the_rung():
    r = smash.price("driver", 100, 144, "men")
    g = {x["key"]: x for x in r["rungs"]}["14.5"]
    assert g["carry_gain_yd"] == pytest.approx(0.0, abs=TOL)
    assert g["ball_gain_mph"] == pytest.approx(0.0, abs=TOL)
    assert smash.price("driver", 100, 151)["above_published"] is True
    assert smash.price("driver", 100, 150)["above_published"] is False
