"""Contract tests for speed.py: reference values R1 to R8, model values M1 to M11, properties P1 to P6.
See CONTRACT.md. Written by the evaluator; the builder must not edit them.

The model distances below go straight through the 004 modules, so the tests check speed.py against
the lab, not against a copy of speed.py."""

import copy
import math

import pytest

import flight
import presets
import speed as sp

ABS = 1e-9
S9 = [("men-scratch", 110, 161), ("men-5", 101, 147), ("men-10", 95, 138), ("men-avg", 94, 133),
      ("men-bogey", 92, 131), ("women-scratch", 90, 131), ("women-5", 87, 125), ("women-10", 83, 119),
      ("women-15", 79, 111)]
S10 = [("pga", 115, 171), ("lpga", 96, 143)]
KEYS = {"club_now", "club_after", "ball_now", "ball_after", "carry_now", "carry_after", "carry_gain",
        "total_now", "total_after", "total_gain", "total_gain_yd", "per_mph_carry", "per_mph_total",
        "strokes_round", "strokes_round_tour", "headline"}


def lab(cs):
    _, f = presets.fly(presets.scale_speed(presets.preset("driver", "amateur"), float(cs)))
    return f.carry_yd, flight.roll(f)


def rhu(x, dp=0):
    x = round(x, 9)
    v = math.floor(abs(x) * 10 ** dp + 0.5) / 10 ** dp
    return math.copysign(v, x)


# ---------------------------------------------------------------- constants

def test_constants():
    assert tuple(sp.SPEED_MPH) == (75, 125)
    assert tuple(sp.GAIN_MPH) == (1, 15)
    assert tuple(sp.TABLE_MPH) == (75, 140)
    assert tuple(sp.SMASH_RANGE) == pytest.approx((1.30, 1.52), abs=ABS)
    assert tuple(sp.KINDS) == ("club", "ball") and tuple(sp.UNITS) == ("yd", "m")
    assert (sp.DEFAULT_SPEED, sp.DEFAULT_GAIN, sp.DEFAULT_KIND, sp.DEFAULT_UNITS) == (94, 5, "club", "yd")
    assert sp.DEFAULT_SMASH == pytest.approx(1.44, abs=ABS)
    assert tuple(sp.GAIN_PRESETS) == (2, 5, 10)
    assert sp.DRIVES_PER_ROUND == 14 and sp.TOUR_FROM_MPH == 110


def test_r1_r2_r3_ladder():
    rows = [tuple(r) for r in sp.LADDER]
    assert [(k, c, b) for k, _, c, b, _ in rows] == S9 + S10
    assert all(src == "S9" for _, _, _, _, src in rows[:9]) and all(src == "S10" for _, _, _, _, src in rows[9:])
    assert all(isinstance(lbl, str) and lbl for _, lbl, _, _, _ in rows)


def test_r4_strokes_per_yard():
    assert sp.STROKES_PER_YD_HOLE == {"amateur": pytest.approx(0.0070, abs=ABS), "tour": pytest.approx(0.0050, abs=ABS)}
    assert sp.STROKES_PER_YD_HOLE["amateur"] * sp.DRIVES_PER_ROUND == pytest.approx(0.098, abs=ABS)
    assert sp.STROKES_PER_YD_HOLE["tour"] * sp.DRIVES_PER_ROUND == pytest.approx(0.070, abs=ABS)


def test_r8_model_check_against_s8():
    c93, t93 = sp.model(93)["carry_yd"], sp.model(93)["total_yd"]
    c94, t94 = sp.model(94)["carry_yd"], sp.model(94)["total_yd"]
    assert round(c93) == 210 and round(sp.model(110)["carry_yd"]) == 256
    assert c94 - c93 == pytest.approx(3.1, abs=0.05) and t94 - t93 == pytest.approx(2.1, abs=0.05)


# ---------------------------------------------------------------- model values

def test_m1_model_matches_004_everywhere():
    for cs in range(75, 141):
        c, t = lab(cs)
        m = sp.model(cs)
        assert set(m) >= {"carry_yd", "total_yd"}
        assert m["carry_yd"] == pytest.approx(c, abs=ABS) and m["total_yd"] == pytest.approx(t, abs=ABS), cs
    m = sp.model(94)
    assert m["carry_yd"] == pytest.approx(212.67, abs=0.01) and m["total_yd"] == pytest.approx(238.29, abs=0.01)


def test_m2_default():
    r = sp.answer(94, 5)
    assert set(r) == KEYS
    assert (r["club_now"], r["club_after"], r["ball_now"], r["ball_after"]) == (94, 99, 135, 143)
    assert (r["carry_now"], r["carry_after"], r["carry_gain"]) == (213, 228, 15)
    assert (r["total_now"], r["total_after"], r["total_gain"], r["total_gain_yd"]) == (238, 248, 10, 10)
    assert (r["per_mph_total"], r["per_mph_carry"]) == ("2.0", "3.0")
    assert r["strokes_round"] == "1.0" and r["strokes_round_tour"] is None
    assert r["headline"] == "+5 mph: about 10 yd longer, worth about 1.0 stroke a round"
    assert sp.answer(94, 5, 1.44, "club", "yd") == r


def test_m3_two_mph():
    r = sp.answer(94, 2)
    assert (r["total_now"], r["total_after"], r["total_gain"], r["carry_gain"]) == (238, 242, 4, 6)
    assert r["strokes_round"] == "0.4"
    assert r["headline"] == "+2 mph: about 4 yd longer, worth about 0.4 strokes a round"


def test_m4_ten_mph():
    r = sp.answer(94, 10)
    assert (r["total_gain"], r["carry_gain"], r["per_mph_carry"], r["strokes_round"]) == (20, 28, "2.8", "2.0")


def test_m5_tour_line():
    r = sp.answer(112, 5)
    assert (r["total_now"], r["total_after"], r["total_gain"]) == (273, 281, 8)
    assert (r["strokes_round"], r["strokes_round_tour"]) == ("0.8", "0.6")


def test_m6_ball_speed_input():
    r = sp.answer(133, 5, kind="ball")
    assert (r["club_now"], r["club_after"], r["ball_now"], r["ball_after"]) == (92, 97, 133, 140)
    assert (r["total_now"], r["total_after"], r["total_gain"], r["strokes_round"]) == (234, 244, 10, "1.0")


def test_m7_metres():
    r = sp.answer(94, 5, units="m")
    assert (r["carry_now"], r["carry_after"], r["carry_gain"]) == (194, 208, 14)
    assert (r["total_now"], r["total_after"], r["total_gain"]) == (218, 227, 9)
    assert (r["per_mph_total"], r["total_gain_yd"], r["strokes_round"]) == ("1.8", 10, "1.0")
    assert r["headline"] == "+5 mph: about 9 m longer, worth about 1.0 stroke a round"


def test_m8_range_corner():
    r = sp.answer(75, 15)
    assert (r["total_now"], r["total_after"], r["total_gain"]) == (196, 230, 34)
    assert (r["carry_now"], r["carry_after"], r["carry_gain"], r["strokes_round"]) == (145, 200, 55, "3.3")


def test_m9_conversions():
    assert sp.club_from_ball(133, 1.44) == 92 and sp.ball_from_club(94, 1.44) == 135
    assert sp.ball_from_club(110, 1.49) == 164 and sp.club_from_ball(161, 1.49) == 108


def test_m10_m11_url():
    assert sp.state_from_url("") == {"kind": "club", "units": "yd", "smash": pytest.approx(1.44), "speed": 94, "gain": 5}
    st = sp.state_from_url("k=ball&v=133&g=10&u=m")
    assert st == {"kind": "ball", "units": "m", "smash": pytest.approx(1.44), "speed": 133, "gain": 10}


# ---------------------------------------------------------------- properties

def test_p1_model_rises():
    prev = None
    for cs in range(75, 141):
        m = sp.model(cs)
        if prev:
            assert m["carry_yd"] > prev["carry_yd"] and m["total_yd"] > prev["total_yd"], cs
        prev = m


@pytest.mark.parametrize("units", ["yd", "m"])
def test_p2_p3_p5_gains(units):
    for g in range(1, 16):
        prev = None
        for v in range(75, 126):
            r = sp.answer(v, g, units=units)
            assert r["total_gain"] > 0 and r["carry_gain"] > 0 and r["carry_gain"] >= r["total_gain"] - 1, (v, g)
            assert r["total_gain"] == r["total_after"] - r["total_now"]
            assert r["carry_gain"] == r["carry_after"] - r["carry_now"]
            assert r["club_after"] == v + g
            assert r["per_mph_total"] == f"{rhu(r['total_gain'] / g, 1):.1f}"
            assert r["per_mph_carry"] == f"{rhu(r['carry_gain'] / g, 1):.1f}"
            pm = float(r["per_mph_total"])
            if prev is not None:
                assert pm <= prev + 0.1 + 1.0 / g + 1e-9, (v, g)
            prev = pm


def test_p4_strokes_and_tour_line():
    for v in range(75, 126):
        for g in (1, 5, 15):
            r = sp.answer(v, g)
            yd = r["total_gain_yd"]
            assert yd == int(rhu(lab(v + g)[1])) - int(rhu(lab(v)[1]))
            assert r["strokes_round"] == f"{rhu(yd * 0.098, 1):.1f}"
            if v >= 110:
                assert r["strokes_round_tour"] == f"{rhu(yd * 0.070, 1):.1f}"
            else:
                assert r["strokes_round_tour"] is None
            word = "stroke" if r["strokes_round"] == "1.0" else "strokes"
            assert r["headline"] == f"+{g} mph: about {r['total_gain']} yd longer, worth about {r['strokes_round']} {word} a round"


def test_round_half_up():
    assert sp.round_half_up(2.5) == 3 and isinstance(sp.round_half_up(2.5), int)
    assert sp.round_half_up(-2.5) == -3
    assert sp.round_half_up(0.05, 1) == pytest.approx(0.1)
    assert sp.round_half_up(1.25, 1) == pytest.approx(1.3)
    assert sp.round_half_up(94 * 1.44) == 135


def test_ball_mode_after_column():
    for smash in (1.30, 1.37, 1.44, 1.52):
        for ball in range(110, 175, 7):
            try:
                club = sp.club_from_ball(ball, smash)
            except ValueError:
                continue
            r = sp.answer(ball, 5, smash, "ball")
            assert r["club_now"] == club == int(rhu(ball / smash))
            assert r["ball_now"] == ball and r["ball_after"] == int(rhu(ball + 5 * smash))
    r = sp.answer(94, 5, 1.30)
    assert (r["ball_now"], r["ball_after"]) == (int(rhu(94 * 1.30)), int(rhu(99 * 1.30)))


# ---------------------------------------------------------------- P6: bad input, URL, no mutation

@pytest.mark.parametrize("args", [
    (74, 5), (126, 5), (94, 0), (94, 16), (94.5, 5), (94, 2.5), (True, 5), (94, True), ("94", 5), (94, "5"),
    (float("nan"), 5), (float("inf"), 5), (94, 5, 1.29), (94, 5, 1.53), (94, 5, float("nan")), (94, 5, "1.44"),
    (94, 5, 1.44, "launch"), (94, 5, 1.44, "club", "ft"), (300, 5, 1.44, "ball"), (90, 5, 1.44, "ball"),
])
def test_p6_bad_answer(args):
    with pytest.raises(ValueError):
        sp.answer(*args)


@pytest.mark.parametrize("cs", [74, 141, 94.5, True, "94", float("nan")])
def test_p6_bad_model(cs):
    with pytest.raises(ValueError):
        sp.model(cs)


def test_p6_bad_conversions():
    with pytest.raises(ValueError):
        sp.club_from_ball(100, 1.44)  # 69 mph
    with pytest.raises(ValueError):
        sp.club_from_ball(185, 1.44)  # 128 mph
    with pytest.raises(ValueError):
        sp.ball_from_club(94, 1.6)


@pytest.mark.parametrize("qs,want", [
    ("v=110", {"speed": 110}),
    ("v=74", {"speed": 94}),
    ("v=126", {"speed": 94}),
    ("v=0110", {"speed": 110}),
    ("v=94.5", {"speed": 94}),
    ("v=-100", {"speed": 94}),
    ("v=", {"speed": 94}),
    ("v=abc", {"speed": 94}),
    ("v=%31%30%35", {"speed": 105}),
    ("v=+105", {"speed": 94}),
    ("v=100&v=120", {"speed": 100}),
    ("g=10", {"gain": 10}),
    ("g=0", {"gain": 5}),
    ("g=16", {"gain": 5}),
    ("u=m", {"units": "m"}),
    ("u=ft", {"units": "yd"}),
    ("k=ball", {"kind": "ball", "speed": 135}),
    ("k=ball&s=1.30", {"kind": "ball", "speed": 122, "smash": 1.30}),
    ("k=ball&v=300", {"kind": "ball", "speed": 135}),
    ("k=ball&v=161&s=1.49", {"kind": "ball", "speed": 161, "smash": 1.49}),
    ("k=launch&v=133", {"kind": "club", "speed": 94}),
    ("s=1.5", {"smash": 1.5}),
    ("s=1.29", {"smash": 1.44}),
    ("s=1.53", {"smash": 1.44}),
    ("s=1.444", {"smash": 1.44}),
    ("s=abc", {"smash": 1.44}),
])
def test_url_rules(qs, want):
    st = sp.state_from_url(qs)
    base = {"kind": "club", "units": "yd", "smash": 1.44, "speed": 94, "gain": 5}
    base.update(want)
    assert set(st) == set(base)
    for k, v in base.items():
        assert st[k] == pytest.approx(v, abs=ABS) if k == "smash" else st[k] == v, (qs, k, st[k])
    sp.answer(**st)


def test_url_never_raises():
    for qs in ["", "&&&", "=", "v", "%", "%zz", "v=%", "k=ball&v=%31%33%33", "s=%2E", "v=1e2", "g=+5", "\x00",
               "v=９４", "u=M", "k=BALL", "v=94;g=5", "#v=110"]:
        st = sp.state_from_url(qs)
        sp.answer(**st)


def test_no_mutation():
    snap = copy.deepcopy((sp.LADDER, sp.STROKES_PER_YD_HOLE, sp.GAIN_PRESETS))
    sp.answer(94, 5)
    sp.answer(133, 10, 1.44, "ball", "m")
    sp.state_from_url("k=ball&v=133")
    sp.model(100)["carry_yd"] = 0
    assert sp.model(100)["carry_yd"] > 200
    assert copy.deepcopy((sp.LADDER, sp.STROKES_PER_YD_HOLE, sp.GAIN_PRESETS)) == snap
