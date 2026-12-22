"""Contract tests for putt.py: reference values R1 to R9, model values M1 to M8, properties P1 to P8.
See CONTRACT.md. Written by the evaluator; the builder must not edit them.

The reference functions below restate the formulas from SOURCES.md (S1, S4, S6) so the tests check
putt.py against the sources, not against a copy of putt.py."""

import copy
import math

import pytest

import putt

TOL = 1e-9
VS, G, FT, IN, VC0, RH = 1.83, 9.81, 0.3048, 0.0254, 1.63, 0.054


def ref_a(stimp, p=0.0):
    rho = VS ** 2 / (2 * FT * stimp) / ((5 / 7) * G)
    phi = math.atan(p / 100)
    return (5 / 7) * G * (rho * math.cos(phi) + math.sin(phi))


def ref_width(v):
    return 0.0 if v >= VC0 else 2 * RH * math.sqrt(1 - v / VC0)


def box():
    for s in (6.0, 8.0, 10.0, 12.5, 14.0):
        for d in (0.3048, 1.5, 3.048, 9.0, 18.288):
            for p in (-4.0, -1.5, 0.0, 2.0, 10.0):
                for r in (0.0, 0.2, 0.4318, 1.0, 2.4384):
                    yield s, d, p, r


# ---------------------------------------------------------------- reference values

def test_r1_r5_r9_constants():
    assert (putt.VS, putt.G, putt.FT, putt.IN, putt.VC0, putt.RH) == (VS, G, FT, IN, VC0, RH)
    assert (putt.BALL_D_M, putt.HOLE_D_M) == (0.04267, 0.108)
    assert tuple(putt.STIMP) == (6.0, 14.0)
    assert tuple(putt.LENGTH_M) == (0.3048, 18.288)
    assert tuple(putt.SLOPE_PCT) == (-10.0, 10.0)
    assert tuple(putt.ROLL_M) == (0.0, 2.4384)
    assert dict(putt.DEFAULTS) == {"stimp": 10.0, "length_m": 3.048, "slope_pct": 0.0, "roll_m": 0.4318,
                                   "offset_m": 0.0}
    assert tuple(putt.LADDER_IN) == (0, 6, 17, 18, 36, 72)
    assert tuple(putt.STROKE_STIMPS) == (8.0, 10.0, 12.0)
    assert tuple(putt.SLOPE_PANEL_PCT) == (-4.0, -2.0, 0.0, 2.0, 4.0)
    assert putt.HOLE_GRADE_GUIDE_PCT == 3.0
    assert putt.MPS_TO_MPH == pytest.approx(1 / 0.44704, abs=1e-12)


def test_claims():
    got = [(c["key"], c["roll_m"]) for c in putt.CLAIMS]
    assert got == [("pelz", 0.4318), ("broadie", 0.4572), ("hyvarinen", 0.5)]
    for c, src in zip(putt.CLAIMS, ("S10", "S13", "S11")):
        assert src in c["source"] and c["who"] and c["kind"]


@pytest.mark.parametrize("stimp,a,rho,deg,maxr_ft", [
    (8, 0.687, 0.098, 5.6, 6.3), (10, 0.549, 0.078, 4.5, 7.9), (12, 0.458, 0.065, 3.7, 9.5)])
def test_r2_r3_r4_r7_s4_table(stimp, a, rho, deg, maxr_ft):
    assert putt.decel_level(stimp) == pytest.approx(a, abs=5e-4)
    assert putt.decel(stimp) == pytest.approx(putt.decel_level(stimp), abs=TOL)
    assert putt.rho_g(stimp) == pytest.approx(rho, abs=5e-4)
    assert putt.no_stop_slope_deg(stimp) == pytest.approx(deg, abs=0.05)
    assert putt.max_roll_past(stimp) / FT == pytest.approx(maxr_ft, abs=0.05)


def test_r5_r6_r8_capture():
    assert putt.capture_speed() == VC0
    assert putt.hole_speed(10, 17 * IN) == pytest.approx(0.69, abs=5e-3)
    for v, cm in ((0, 10.8), (0.5, 9.0), (1.0, 6.7), (1.5, 3.1)):
        assert 100 * putt.effective_width(v) == pytest.approx(cm, abs=0.06), v
    assert putt.effective_width(1.63) == 0.0 and putt.effective_width(2.0) == 0.0


# ---------------------------------------------------------------- model values

def test_m1_default():
    r = putt.plan(10, 3.048, 0.4318)
    assert r["status"] == "ok" and r["captured"] is True and r["steep_hole"] is False
    assert r["decel"] == pytest.approx(0.549360, abs=1e-6)
    assert r["launch_speed"] == pytest.approx(1.9553, abs=1e-4)
    assert r["hole_speed"] == pytest.approx(0.6888, abs=1e-4)
    assert r["effective_width_m"] == pytest.approx(0.08207, abs=1e-5)
    assert r["max_roll_past_m"] == pytest.approx(2.4182, abs=1e-4)
    assert r["capture_speed"] == VC0


def test_m2_ladder():
    lad = putt.plan(10, 3.048, 0.4318)["ladder"]
    assert [x["roll_in"] for x in lad] == [0, 6, 17, 18, 36, 72]
    want = [(1.8300, 0.0, 0.10800), (1.8752, 0.4092, 0.09347), (1.9553, 0.6888, 0.08207),
            (1.9625, 0.7088, 0.08119), (2.0865, 1.0023, 0.06702), (2.3148, 1.4175, 0.03899)]
    for x, (v0, vh, w) in zip(lad, want):
        assert x["roll_m"] == pytest.approx(x["roll_in"] * IN, abs=TOL)
        assert x["launch_speed"] == pytest.approx(v0, abs=1e-4)
        assert x["hole_speed"] == pytest.approx(vh, abs=1e-4)
        assert x["effective_width_m"] == pytest.approx(w, abs=1e-5)
        assert x["captured"] is True


def test_m3_m4_same_stroke_and_slope_panel():
    r = putt.plan(10, 3.048, 0.4318)
    ss = {x["stimp"]: x for x in r["same_stroke"]}
    assert list(ss) == [8.0, 10.0, 12.0]
    assert ss[8.0]["roll_past_m"] == pytest.approx(-0.2641, abs=1e-4)
    assert ss[10.0]["roll_past_m"] == pytest.approx(0.4318, abs=1e-9)
    assert ss[12.0]["roll_past_m"] == pytest.approx(1.1278, abs=1e-4)
    assert all(x["stops"] for x in ss.values())
    sp = {x["slope_pct"]: x["same_stroke_roll_past_m"] for x in r["slope_panel"]}
    for p, want in ((-4.0, 4.0623), (-2.0, 1.6244), (0.0, 0.4318), (2.0, -0.2749), (4.0, -0.7420)):
        assert sp[p] == pytest.approx(want, abs=1e-4), p


def test_m5_m6_downhill_fast_green():
    r = putt.plan(12, 3.048, 0.4318, -4)
    assert r["status"] == "ok" and r["steep_hole"] is True
    assert r["decel"] == pytest.approx(0.177373, abs=1e-6)
    assert r["launch_speed"] == pytest.approx(1.1111, abs=1e-4)
    assert r["hole_speed"] == pytest.approx(0.3914, abs=1e-4)
    assert r["effective_width_m"] == pytest.approx(0.09415, abs=1e-5)
    n = putt.plan(12, 3.048, 0.4318, -7)
    assert n["status"] == "no_stop"
    for k in ("launch_speed", "hole_speed", "max_roll_past_m", "captured", "effective_width_m"):
        assert n[k] is None, k
    assert n["same_stroke"] == []
    assert all(x["launch_speed"] is None and x["captured"] is None for x in n["ladder"])
    assert all(x["same_stroke_roll_past_m"] is None for x in n["slope_panel"])
    assert [x["stops"] for x in n["slope_panel"]] == [True] * 5
    assert n["no_stop_grade_pct"] == pytest.approx(6.5333, abs=1e-4)
    assert putt.no_stop_grade_pct(12) == pytest.approx(6.5333, abs=1e-4)


def test_m7_off_center():
    r = putt.plan(10, 3.048, 1.2192, 0, 0.030)
    assert r["capture_speed"] == pytest.approx(1.12691, abs=1e-5)
    assert r["hole_speed"] == pytest.approx(1.1574, abs=1e-4)
    assert r["captured"] is False
    assert r["max_roll_past_m"] == pytest.approx(1.1558, abs=1e-4)
    assert r["effective_width_m"] == pytest.approx(ref_width(r["hole_speed"]), abs=TOL)


def test_m8_uphill_slow_green():
    r = putt.plan(8, 6.096, 0.4318, 3)
    assert r["decel"] == pytest.approx(0.896511, abs=1e-6)
    assert r["launch_speed"] == pytest.approx(3.4212, abs=1e-4)
    assert r["hole_speed"] == pytest.approx(0.8799, abs=1e-4)
    assert r["steep_hole"] is False
    assert putt.plan(8, 6.096, 0.4318, 3.01)["steep_hole"] is True


# ---------------------------------------------------------------- properties

def test_p1_p2_kinematics_and_inverse():
    for s, d, p, r in box():
        a = ref_a(s, p)
        if a <= 0:
            assert putt.launch_speed(s, d, r, p) is None and putt.roll_past(s, d, 2.0, p) is None
            continue
        assert putt.decel(s, p) == pytest.approx(a, abs=TOL)
        v0 = putt.launch_speed(s, d, r, p)
        vh = putt.hole_speed(s, r, p)
        assert v0 == pytest.approx(math.sqrt(2 * a * (d + r)), abs=TOL)
        assert vh ** 2 == pytest.approx(v0 ** 2 - 2 * a * d, abs=TOL)
        assert putt.roll_past(s, d, v0, p) == pytest.approx(r, abs=TOL)


@pytest.mark.parametrize("stimp", [6.0, 8.5, 10.0, 12.0, 14.0])
def test_p3_reproduces_the_stimpmeter(stimp):
    assert putt.launch_speed(stimp, stimp * FT, 0.0) == pytest.approx(VS, abs=1e-12)


def test_p4_ladder_monotone():
    for s, p in ((8.0, 0.0), (10.0, -2.0), (12.0, 3.0)):
        rs = [i * 0.05 for i in range(49)]
        v0 = [putt.launch_speed(s, 3.048, r, p) for r in rs]
        vh = [putt.hole_speed(s, r, p) for r in rs]
        w = [putt.effective_width(v) for v in vh]
        assert all(b > a for a, b in zip(v0, v0[1:])) and all(b > a for a, b in zip(vh, vh[1:]))
        assert all(b <= a for a, b in zip(w, w[1:]))
        lim = putt.max_roll_past(s, p)
        for r, x in zip(rs, w):
            if r >= lim:
                assert x == 0.0, (s, p, r)
            else:
                assert x > 0.0, (s, p, r)


def test_p5_faster_greens():
    for p in (-2.0, 0.0, 3.0):
        v = [putt.launch_speed(s, 4.0, 0.4318, p) for s in (6.0, 8.0, 10.0, 12.0, 14.0)]
        assert all(b < a for a, b in zip(v, v[1:])), p
        rp = [putt.roll_past(s, 4.0, 2.2, p) for s in (6.0, 8.0, 10.0, 12.0, 14.0)]
        assert all(b > a for a, b in zip(rp, rp[1:])), p


def test_p6_slopes_and_no_stop():
    for s in (6.0, 8.0, 10.0, 12.0, 14.0):
        lv = putt.launch_speed(s, 3.048, 0.4318, 0)
        assert putt.launch_speed(s, 3.048, 0.4318, 2) > lv > putt.launch_speed(s, 3.048, 0.4318, -2)
        g = putt.no_stop_grade_pct(s)
        assert g == pytest.approx(100 * ref_a(s) / ((5 / 7) * G), abs=TOL)
        assert putt.no_stop_slope_deg(s) == pytest.approx(math.degrees(math.atan(g / 100)), abs=TOL)
        if g <= 10:
            assert putt.stops(s, -g + 1e-6) is True
            assert putt.stops(s, -g - 1e-6) is False
            assert putt.plan(s, 3.048, 0.4318, -g - 1e-6)["status"] == "no_stop"
        else:
            assert putt.stops(s, -10.0) is True
    assert putt.no_stop_grade_pct(6) == pytest.approx(13.067, abs=1e-3)
    assert putt.no_stop_grade_pct(14) == pytest.approx(5.600, abs=1e-3)


def test_p7_capture_offset():
    assert putt.capture_speed(0.0) == VC0
    assert putt.capture_speed(RH) == pytest.approx(0.0, abs=TOL)
    c = [putt.capture_speed(min(RH * i / 20, RH)) for i in range(21)]
    assert all(b < a for a, b in zip(c, c[1:]))
    for o in (0.0, 0.01, 0.03, 0.05):
        assert putt.capture_speed(o) == pytest.approx(VC0 * (1 - (o / RH) ** 2), abs=TOL)
        assert putt.max_roll_past(10, 0, o) == pytest.approx(putt.capture_speed(o) ** 2 / (2 * ref_a(10)), abs=TOL)


BAD = [
    ("decel_level", (5.9,)), ("decel_level", (14.1,)), ("decel_level", (float("nan"),)), ("decel_level", (True,)),
    ("decel", (10, 10.5)), ("decel", (10, -10.5)), ("decel", (10, float("inf"))),
    ("launch_speed", (10, 0.3, 0.4318)), ("launch_speed", (10, 18.3, 0.4318)), ("launch_speed", (10, 3.048, -0.01)),
    ("launch_speed", (10, 3.048, 2.45)), ("launch_speed", (10, "3", 0.4318)),
    ("hole_speed", (10, 2.5)), ("hole_speed", (10, 0.4318, 11)),
    ("capture_speed", (-0.001,)), ("capture_speed", (0.0541,)),
    ("effective_width", (-0.1,)), ("effective_width", (10.1,)), ("effective_width", (float("nan"),)),
    ("roll_past", (10, 3.048, -1.0)), ("roll_past", (10, 3.048, 10.5)), ("roll_past", (10, 3.048, False)),
    ("max_roll_past", (10, 0, 0.06)),
    ("plan", (10, 3.048, 0.4318, 0, 0.055)), ("plan", (15, 3.048, 0.4318)), ("plan", (10, 3.048, None)),
]


@pytest.mark.parametrize("fn,args", BAD)
def test_p8_bad_inputs(fn, args):
    with pytest.raises(ValueError):
        getattr(putt, fn)(*args)


def test_p8_range_ends_accepted():
    putt.plan(6.0, 0.3048, 0.0, -10.0, 0.0)
    putt.plan(14.0, 18.288, 2.4384, 10.0, RH)


def test_p8_constants_untouched():
    names = ("DEFAULTS", "LADDER_IN", "STROKE_STIMPS", "SLOPE_PANEL_PCT", "CLAIMS")
    before = copy.deepcopy([getattr(putt, n) for n in names])
    r = putt.plan(10, 3.048, 0.4318)
    r["ladder"][0]["roll_in"] = 99
    r["same_stroke"].clear()
    putt.plan(12, 3.048, 0.4318, -7)
    assert [getattr(putt, n) for n in names] == before
