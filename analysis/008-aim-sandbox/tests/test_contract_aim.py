"""Contract tests for aim.py: reference values R1 to R8, model values M1 to M9,
properties P1 to P14. See CONTRACT.md. Written by the evaluator; the builder must not edit them."""

import math
import os
import sys

import pytest

import aim

HERE = os.path.dirname(os.path.abspath(__file__))
D003 = os.path.normpath(os.path.join(HERE, "..", "..", "003-augusta-12"))
if D003 not in sys.path:
    sys.path.append(D003)
import data as d3  # noqa: E402  (003's data, the dispersion and putting source)
import model as m3  # noqa: E402

TIERS = (0, 5, 10, 15, 20)


def phi(z):
    return 0.5 * (1.0 + math.erf(z / math.sqrt(2.0)))


def preset(name):
    return aim.make_hole(**aim.PRESETS[name])


def hole(width=30, depth=28, pin=(0, 0), hazards=()):
    return aim.make_hole(width, depth, pin, list(hazards))


def water(side, gap, width, length=None):
    return {"kind": "water", "side": side, "gap_yd": gap, "width_yd": width, "length_yd": length}


def bunker(side, gap, width, length=None):
    return {"kind": "bunker", "side": side, "gap_yd": gap, "width_yd": width, "length_yd": length}


# ---------------------------------------------------------------- constants

def test_constants():
    assert tuple(aim.HANDICAP_RANGE) == (0, 30)
    assert tuple(aim.DISTANCE_RANGE_YD) == (60, 220)
    assert aim.RATIO_DEFAULT == 2.5
    assert tuple(aim.RATIO_RANGE) == (2.0, 3.5)
    assert aim.TOSSUP_STROKES == 0.05
    assert aim.FAILED_UP_AND_DOWN_STROKES == d3.MISSED_UP_AND_DOWN_STROKES == 3.3
    assert aim.VERDICT_N_GRID == 121
    assert tuple(aim.REGIONS) == ("green", "rough", "bunker", "water")


# ---------------------------------------------------------------- reference values

def test_r1_s6_proximity():
    assert dict(aim.S6_PROXIMITY_FT) == {
        "0-5": (41.38, 48.82), "6-10": (45.20, 54.56), "11-15": (50.49, 61.85),
        "16-20": (55.21, 70.76), "20+": (62.43, 83.46)}
    assert dict(aim.S6_MIDPOINT) == {"0-5": 2.5, "6-10": 8.0, "11-15": 13.0, "16-20": 18.0, "20+": 25.0}


def test_r2_s7_up_and_down():
    assert dict(aim.S7_UP_AND_DOWN) == {0: (0.59, 0.39), 5: (0.46, 0.28), 10: (0.37, 0.21), 15: (0.29, 0.17), 20: (0.23, 0.13)}
    for h, (r, b) in aim.S7_UP_AND_DOWN.items():
        u = aim.up_and_down(h)
        assert u["rough"] == pytest.approx(r, abs=1e-12)
        assert u["bunker"] == pytest.approx(b, abs=1e-12)
        assert u["basis"] == "measured"


def test_r3_s1_direction_sd():
    assert dict(aim.S1_DIRECTION_SD_DEG) == {"Am1": (5.4, "70-83"), "Am2": (6.4, "84-97"), "Am3": (8.1, "97-120")}


@pytest.mark.parametrize("h, band, yd150", [(0, "Am1", 14.18), (9.5, "Am1", 14.18), (10, "Am2", 16.82), (19, "Am2", 16.82), (20, "Am3", 21.35), (30, "Am3", 21.35)])
def test_r4_broadie_second_reading(h, band, yd150):
    b = aim.broadie_lateral(h, 150)
    assert b["band"] == band
    assert b["lateral_yd"] == pytest.approx(150 * math.tan(math.radians(aim.S1_DIRECTION_SD_DEG[band][0])), abs=1e-9)
    assert b["lateral_yd"] == pytest.approx(yd150, abs=0.01)


def test_r5_dispersion_at_tiers_is_003():
    """At the 003 tiers and 110 yd or more, the solid core, the mishit share and the
    mishit shift are 003's mishit_mixture_params scaled to the shot distance."""
    for t in TIERS:
        for d in (110, 150, 155, 220):
            sd3, sl3, p3, k3 = m3.mishit_mixture_params(t, None, d)
            got = aim.dispersion(t, d)
            assert got["sigma_depth_yd"] == pytest.approx(sd3, abs=1e-9)
            assert got["sigma_lateral_yd"] == pytest.approx(sl3, abs=1e-9)
            assert got["p_mishit"] == pytest.approx(p3, abs=1e-12)
            assert got["mishit_short_yd"] == pytest.approx(k3, abs=1e-9)


def test_r6_putting_at_tiers_is_003():
    for t in TIERS:
        for ft in (0, 2, 3, 5, 6, 9, 14, 21, 33, 40, 60, 90):
            assert aim.expected_putts(t, ft) == pytest.approx(m3._green_strokes(t, ft), abs=1e-9)


def test_r7_ratio_and_failed_up_and_down():
    assert d3.ANISOTROPY["ratio"] == aim.RATIO_DEFAULT
    assert tuple(d3.ANISOTROPY["range"]) == tuple(aim.RATIO_RANGE)


def test_r8_presets():
    names = set(aim.PRESETS)
    assert {"water-right-pin-right", "water-left-pin-left", "bunker-short-pin-front", "long-narrow-water-short", "open-green"} <= names
    p = preset("water-right-pin-right")
    assert (p["width_yd"], p["depth_yd"], tuple(p["pin"])) == (30, 28, (9, 0))
    assert [(z["kind"], z["side"], z["gap_yd"], z["width_yd"], z["length_yd"]) for z in p["hazards"]] == [("water", "right", 3, 40, None)]
    p = preset("bunker-short-pin-front")
    assert tuple(p["pin"]) == pytest.approx((0, -8.4))
    assert [(z["kind"], z["side"], z["gap_yd"], z["width_yd"], z["length_yd"]) for z in p["hazards"]] == [("bunker", "short", 0, 6, 20)]
    p = preset("long-narrow-water-short")
    assert (p["width_yd"], p["depth_yd"], tuple(p["pin"])) == (18, 40, (0, -12))
    assert [(z["kind"], z["side"], z["gap_yd"], z["width_yd"], z["length_yd"]) for z in p["hazards"]] == [("water", "short", 5, 30, None)]
    assert preset("open-green")["hazards"] in ((), [])


# ---------------------------------------------------------------- model values

def test_m1_interpolated_handicap():
    """Between tiers the solid core's yards-per-yard scale is the straight line in handicap."""
    for h, (a, b) in ((7.5, (5, 10)), (12, (10, 15)), (18, (15, 20))):
        t = (h - a) / (b - a)
        want = (1 - t) * aim.dispersion(a, 150)["sigma_iso_yd"] + t * aim.dispersion(b, 150)["sigma_iso_yd"]
        assert aim.dispersion(h, 150)["sigma_iso_yd"] == pytest.approx(want, abs=1e-9)


def test_m2_above_20_continues_15_to_20():
    s15, s20 = aim.dispersion(15, 150)["sigma_iso_yd"], aim.dispersion(20, 150)["sigma_iso_yd"]
    for h in (22, 25, 30):
        got = aim.dispersion(h, 150)
        assert got["sigma_iso_yd"] == pytest.approx(s20 + (s20 - s15) * (h - 20) / 5, abs=1e-9)
        assert got["p_mishit"] == pytest.approx(d3.MISHIT_PCT[20], abs=1e-12)
        assert got["radial_basis"] == "modeled"


def test_m3_short_shots_follow_s6():
    """Below 110 yd the radial scale bends to S6's 60-80 over 100-120 yd proximity ratio,
    reached at 70 yd, straight line in distance from 110 yd."""
    for band, (p70, p110) in aim.S6_PROXIMITY_FT.items():
        h = aim.S6_MIDPOINT[band]
        if h > 30:
            continue
        ratio = aim.dispersion(h, 70)["sigma_iso_yd"] / aim.dispersion(h, 110)["sigma_iso_yd"]
        assert ratio == pytest.approx(p70 / p110, abs=1e-9)
        mid = aim.dispersion(h, 90)["sigma_iso_yd"] / aim.dispersion(h, 110)["sigma_iso_yd"]
        assert mid == pytest.approx(1 - (1 - p70 / p110) * 0.5, abs=1e-9)


def test_m4_split_preserves_variance():
    for h in (0, 7, 15, 26):
        for d in (60, 100, 150, 220):
            for r in (2.0, 2.5, 3.5):
                g = aim.dispersion(h, d, r)
                assert g["sigma_depth_yd"] == pytest.approx(r * g["sigma_lateral_yd"], abs=1e-9)
                assert g["sigma_depth_yd"] ** 2 + g["sigma_lateral_yd"] ** 2 == pytest.approx(2 * g["sigma_iso_yd"] ** 2, abs=1e-9)
                assert g["mishit_short_yd"] == pytest.approx(0.25 * d, abs=1e-12)


def test_m5_up_and_down_ladder():
    assert aim.up_and_down(12.5)["rough"] == pytest.approx(0.33, abs=1e-12)
    assert aim.up_and_down(12.5)["basis"] == "interpolated"
    assert aim.up_and_down(30)["rough"] == pytest.approx(0.11, abs=1e-12)
    assert aim.up_and_down(30)["bunker"] == pytest.approx(0.05, abs=1e-12)
    assert aim.up_and_down(25)["basis"] == "modeled"


def test_m6_putting_between_tiers_and_above_20():
    for ft in (4, 12, 30):
        assert aim.expected_putts(12.5, ft) == pytest.approx(0.5 * (m3._green_strokes(10, ft) + m3._green_strokes(15, ft)), abs=1e-9)
        assert aim.expected_putts(27, ft) == pytest.approx(m3._green_strokes(20, ft), abs=1e-9)


EVAL_PINS = [
    # (handicap, distance, aim) on water-right-pin-right at the verdict grid
    ("M7a", 15, 150, (9, 0), 3.887788, 0.234050, 0.599158, 0.0, 0.166792),
    ("M7b", 0, 100, (9, 0), 3.175609, 0.531386, 0.439947, 0.0, 0.028668),
    ("M7c", 15, 150, (0, 0), 3.741741, 0.301038, 0.674398, 0.0, 0.024564),
    ("M7d", 30, 220, (0, 0), 4.266795, 0.084509, 0.733328, 0.0, 0.182163),
    ("M7e", 20, 70, (-3, 5), 3.688701, 0.517388, 0.482407, 0.0, 0.000205),
]


@pytest.mark.parametrize("mid, h, d, a, e, pg, pr, pb, pw", EVAL_PINS)
def test_m7_pinned_evaluations(mid, h, d, a, e, pg, pr, pb, pw):
    got = aim.evaluate(preset("water-right-pin-right"), h, d, a)
    assert got["expected"] == pytest.approx(e, abs=1e-5)
    assert got["p_green"] == pytest.approx(pg, abs=1e-5)
    assert got["p_rough"] == pytest.approx(pr, abs=1e-5)
    assert got["p_bunker"] == pytest.approx(pb, abs=1e-5)
    assert got["p_water"] == pytest.approx(pw, abs=1e-5)


def test_m8_worked_expectations():
    """SPEC.md: a 15 at 150 yd aims left of a pin 6 yd off right water; a scratch at 100 yd aims closer to it."""
    p = preset("water-right-pin-right")
    b15 = aim.best_aim(p, 15, 150)
    b0 = aim.best_aim(p, 0, 100)
    assert b15["aim"][0] < 9 - 3
    assert abs(b0["aim"][0] - 9) < abs(b15["aim"][0] - 9)
    assert b15["verdict"] == "aim_off"
    assert b15["expected"] == pytest.approx(3.7417, abs=0.01)
    assert b15["gain"] == pytest.approx(0.146, abs=0.01)
    assert b0["expected"] == pytest.approx(3.1210, abs=0.01)


def test_m9_open_green_is_a_tossup():
    b = aim.best_aim(preset("open-green"), 15, 150)
    assert b["verdict"] == "tossup"
    assert b["gain"] < aim.TOSSUP_STROKES


# ---------------------------------------------------------------- properties

def test_p1_probabilities_sum_to_one():
    for name in aim.PRESETS:
        p = preset(name)
        for h, d, a in ((0, 60, (0, 0)), (15, 150, p["pin"]), (30, 220, (-20, 25))):
            g = aim.evaluate(p, h, d, a, n_grid=41)
            assert g["p_green"] + g["p_rough"] + g["p_bunker"] + g["p_water"] == pytest.approx(1.0, abs=1e-9)
            assert min(g["p_green"], g["p_rough"], g["p_bunker"], g["p_water"]) >= 0


def test_p2_lateral_water_matches_closed_form():
    """A full-length water band beside the green: the water share is a normal-CDF difference
    on the lateral axis alone (the mishit tail shifts only the depth axis)."""
    p = hole(30, 28, (9, 0), [water("right", 3, 40)])
    for h, d, ax in ((15, 150, 9), (0, 100, 9), (25, 200, 2)):
        sl = aim.dispersion(h, d)["sigma_lateral_yd"]
        want = phi((58 - ax) / sl) - phi((18 - ax) / sl)
        assert aim.evaluate(p, h, d, (ax, 0), n_grid=401)["p_water"] == pytest.approx(want, abs=0.004)


def test_p3_short_water_matches_closed_form_with_mishit_tail():
    p = hole(30, 28, (0, 0), [water("short", 4, 30)])
    for h, d, ay in ((5, 150, 0), (20, 120, 6)):
        g = aim.dispersion(h, d)
        sd, pm, k = g["sigma_depth_yd"], g["p_mishit"], g["mishit_short_yd"]
        lo, hi = -14 - 4 - 30, -14 - 4

        def band(mu):
            return phi((hi - mu) / sd) - phi((lo - mu) / sd)

        want = (1 - pm) * band(ay) + pm * band(ay - k)
        assert aim.evaluate(p, h, d, (0, ay), n_grid=401)["p_water"] == pytest.approx(want, abs=0.004)


def test_p4_override_is_one_normal():
    p = hole(30, 28, (9, 0), [water("right", 3, 40)])
    g = aim.evaluate(p, 15, 150, (9, 0), override=(6.0, 12.0), n_grid=401)
    assert g["p_water"] == pytest.approx(phi((58 - 9) / 6.0) - phi((18 - 9) / 6.0), abs=0.004)
    q = hole(30, 28, (0, 0), [water("short", 4, 30)])
    g = aim.evaluate(q, 15, 150, (0, 0), override=(6.0, 12.0), n_grid=401)
    assert g["p_water"] == pytest.approx(phi(-18 / 12.0) - phi(-48 / 12.0), abs=0.004)


def test_p5_prices():
    """Expected strokes = 1 + putts on the green + the region prices off it; water costs
    one stroke plus water_extra more than rough, at any aim."""
    p = preset("water-right-pin-right")
    a = aim.evaluate(p, 15, 150, (12, 0), n_grid=61)
    b = aim.evaluate(p, 15, 150, (12, 0), n_grid=61, water_extra=0.5)
    assert b["expected"] - a["expected"] == pytest.approx(0.5 * a["p_water"], abs=1e-9)
    far = aim.evaluate(p, 15, 150, (38, 0), override=(1, 1), n_grid=41)
    u = aim.up_and_down(15)["rough"]
    rough = 2 * u + (1 - u) * 3.3
    assert far["p_water"] == pytest.approx(1.0, abs=1e-12)
    assert far["expected"] == pytest.approx(1 + 1 + rough, abs=1e-9)
    deep = aim.evaluate(hole(30, 28, (0, 0), [bunker("long", 0, 40, 100)]), 10, 150, (0, 40), override=(1, 1), n_grid=41)
    ub = aim.up_and_down(10)["bunker"]
    assert deep["p_bunker"] == pytest.approx(1.0, abs=1e-12)
    assert deep["expected"] == pytest.approx(1 + 2 * ub + (1 - ub) * 3.3, abs=1e-9)


def test_p6_region_rules():
    p = hole(30, 28, (0, 0), [water("right", 3, 10), bunker("long", 0, 6, 20), bunker("right", 0, 30, 10)])
    assert aim.region_at(p, 0, 0) == "green"
    assert aim.region_at(p, 14.99, 0) == "green"
    assert aim.region_at(p, 15, 0) == "bunker"  # a hazard wins on its own edge
    assert aim.region_at(p, 15.01, 0) == "bunker"
    assert aim.region_at(p, 15.01, 5.5) == "rough"
    assert aim.region_at(p, 10.4, 10.0) == "green"
    assert aim.region_at(p, 10.7, 10.7) == "rough"
    assert aim.region_at(p, 18, 0) == "water"
    assert aim.region_at(p, 28, 0) == "water"
    assert aim.region_at(p, 28.01, 0) == "bunker"
    assert aim.region_at(p, 28.01, 6) == "rough"
    assert aim.region_at(p, 0, 14) == "bunker"
    assert aim.region_at(p, 10, 17) == "bunker"
    assert aim.region_at(p, 10.01, 17) == "rough"
    assert aim.region_at(p, 0, 20.01) == "rough"
    assert aim.region_at(p, 16, 0) == "bunker"
    assert aim.region_at(p, 16, 5.01) == "rough"
    assert aim.region_at(p, 400, -300) == "rough"
    assert aim.region_at(hole(30, 28, (0, 0), [water("left", 0, 60)]), -75, -300) == "water"


def test_p7_mirror_symmetry():
    r = preset("water-right-pin-right")
    l_ = preset("water-left-pin-left")
    for h, d, (x, y) in ((10, 140, (4, 3)), (25, 90, (11, -2))):
        a = aim.evaluate(r, h, d, (x, y), n_grid=61)
        b = aim.evaluate(l_, h, d, (-x, y), n_grid=61)
        for k in ("expected", "p_green", "p_water"):
            assert a[k] == pytest.approx(b[k], abs=1e-9)
    br, bl = aim.best_aim(r, 10, 140), aim.best_aim(l_, 10, 140)
    assert br["expected"] == pytest.approx(bl["expected"], abs=0.005)
    assert br["aim"][0] == pytest.approx(-bl["aim"][0], abs=0.5)
    assert br["aim"][1] == pytest.approx(bl["aim"][1], abs=0.5)


def test_p8_dispersion_grows_with_handicap_and_distance():
    for d in (60, 90, 110, 150, 220):
        s = [aim.dispersion(h, d)["sigma_iso_yd"] for h in range(31)]
        assert all(b > a for a, b in zip(s, s[1:]))
    for h in (0, 13, 30):
        s = [aim.dispersion(h, d)["sigma_iso_yd"] for d in range(60, 221, 5)]
        assert all(b > a for a, b in zip(s, s[1:]))


def test_p9_green_rate_falls_with_handicap_and_distance():
    p = preset("open-green")
    g = [aim.evaluate(p, h, 150, (0, 0), n_grid=61)["p_green"] for h in range(0, 31, 5)]
    assert all(b < a for a, b in zip(g, g[1:]))
    g = [aim.evaluate(p, 15, d, (0, 0), n_grid=61)["p_green"] for d in (60, 90, 120, 150, 180, 220)]
    assert all(b < a for a, b in zip(g, g[1:]))


def test_p10_water_rate_rises_toward_the_water():
    p = preset("water-right-pin-right")
    w = [aim.evaluate(p, 15, 150, (x, 0), n_grid=61)["p_water"] for x in range(-6, 19, 3)]
    assert all(b > a for a, b in zip(w, w[1:]))


def test_p11_best_aim_beats_flag_center_and_probes():
    for name in aim.PRESETS:
        p = preset(name)
        for h, d in ((3, 120), (18, 170)):
            b = aim.best_aim(p, h, d)
            assert b["expected"] <= b["flag_expected"] + 1e-9
            assert b["expected"] <= b["center_expected"] + 1e-9
            assert b["gain"] == pytest.approx(b["flag_expected"] - b["expected"], abs=1e-12)
            assert b["verdict"] == ("tossup" if b["gain"] < aim.TOSSUP_STROKES else "aim_off")
            w, dp = p["width_yd"], p["depth_yd"]
            assert -w / 2 - 10 <= b["aim"][0] <= w / 2 + 10
            assert -dp / 2 - 10 <= b["aim"][1] <= dp / 2 + 10
            on_edge = abs(abs(b["aim"][0]) - (w / 2 + 10)) < 1e-9 or abs(abs(b["aim"][1]) - (dp / 2 + 10)) < 1e-9
            assert b["at_edge"] == on_edge
            for probe in ((0, 0), tuple(p["pin"]), (-w / 4, dp / 4), (w / 4, -dp / 4)):
                assert b["expected"] <= aim.evaluate(p, h, d, probe)["expected"] + 0.005
            assert aim.evaluate(p, h, d, b["aim"])["expected"] == pytest.approx(b["expected"], abs=1e-9)


def test_p12_dearer_water_never_moves_aim_toward_it():
    p = preset("water-right-pin-right")
    a = aim.best_aim(p, 15, 150)
    b = aim.best_aim(p, 15, 150, water_extra=1.0)
    assert b["aim"][0] <= a["aim"][0] + 0.5
    assert aim.evaluate(p, 15, 150, b["aim"], water_extra=1.0)["p_water"] <= aim.evaluate(p, 15, 150, a["aim"])["p_water"] + 0.005


def test_p13_basis_labels():
    assert aim.dispersion(0, 150)["radial_basis"] == "derived"
    assert aim.dispersion(10, 110)["radial_basis"] == "derived"
    assert aim.dispersion(10, 100)["radial_basis"] == "modeled"
    assert aim.dispersion(15, 150)["radial_basis"] == "modeled"
    assert aim.up_and_down(21)["basis"] == "modeled"


BAD = [
    lambda: aim.dispersion(-1, 150),
    lambda: aim.dispersion(31, 150),
    lambda: aim.dispersion(True, 150),
    lambda: aim.dispersion(float("nan"), 150),
    lambda: aim.dispersion(10, 59),
    lambda: aim.dispersion(10, 221),
    lambda: aim.dispersion(10, 150, 1.9),
    lambda: aim.dispersion(10, 150, 3.6),
    lambda: aim.up_and_down(30.5),
    lambda: aim.broadie_lateral(10, 230),
    lambda: aim.make_hole(14, 28, (0, 0)),
    lambda: aim.make_hole(30, 46, (0, 0)),
    lambda: aim.make_hole(30, 28, (15, 14)),
    lambda: aim.make_hole(30, 28, (0, 0), [water("right", 3, 40)] * 4),
    lambda: aim.make_hole(30, 28, (0, 0), [water("north", 3, 40)]),
    lambda: aim.make_hole(30, 28, (0, 0), [{"kind": "lava", "side": "left", "gap_yd": 3, "width_yd": 4, "length_yd": None}]),
    lambda: aim.make_hole(30, 28, (0, 0), [water("left", 16, 40)]),
    lambda: aim.make_hole(30, 28, (0, 0), [water("left", 3, 1)]),
    lambda: aim.make_hole(30, 28, (0, 0), [bunker("left", 3, 4, 4)]),
    lambda: aim.evaluate(preset("open-green"), 10, 150, (0, 0), override=(0.5, 10)),
    lambda: aim.evaluate(preset("open-green"), 10, 150, (0, 0), override=(10, 41)),
    lambda: aim.evaluate(preset("open-green"), 10, 150, (0, 0), water_extra=-0.1),
    lambda: aim.evaluate(preset("open-green"), 10, 150, (0, 0), water_extra=2.1),
    lambda: aim.evaluate(preset("open-green"), 10, 150, (0, 0), n_grid=5),
    lambda: aim.evaluate(preset("open-green"), 10, 150, (float("inf"), 0)),
]


@pytest.mark.parametrize("i", range(len(BAD)))
def test_p14_value_errors(i):
    with pytest.raises(ValueError):
        BAD[i]()
