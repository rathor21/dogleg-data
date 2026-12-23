"""Contract tests for relief.py: reference values R1 to R8, model values M1 to M14, properties P1 to P6.
See CONTRACT.md. Written by the evaluator; the builder must not edit them.

The source figures restate SOURCES.md (S1 to S6, S11) and 002's tier scale. The model values come from the
evaluator's own implementation of the contract, so the tests check relief.py against the contract, not a copy of it."""

import copy
import itertools
import math
import os
import sys

import pytest

import relief as rf

ABS = 1e-9
LIES = ("tee", "fairway", "rough", "sand", "recovery")
HCPS = (0, 5, 10, 15, 20, 25)

S11 = {
    10: (None, 2.18, 2.34, 2.43, 3.45), 20: (None, 2.40, 2.59, 2.53, 3.51), 30: (None, 2.52, 2.70, 2.66, 3.57),
    40: (None, 2.60, 2.78, 2.82, 3.71), 60: (None, 2.70, 2.91, 3.15, 3.83), 80: (None, 2.75, 2.96, 3.24, 3.84),
    100: (2.92, 2.80, 3.02, 3.23, 3.80), 120: (2.99, 2.85, 3.08, 3.21, 3.78), 140: (2.97, 2.91, 3.15, 3.22, 3.80),
    160: (2.99, 2.98, 3.23, 3.28, 3.81), 180: (3.05, 3.08, 3.31, 3.40, 3.82), 200: (3.12, 3.19, 3.42, 3.55, 3.87),
    220: (3.17, 3.32, 3.53, 3.70, 3.92), 240: (3.25, 3.45, 3.64, 3.84, 3.97), 260: (3.45, 3.58, 3.74, 3.93, 4.03),
    300: (3.71, 3.78, 3.90, 4.04, 4.20), 400: (3.99, 4.11, 4.30, 4.69, 4.75), 500: (4.41, 4.50, 4.77, 5.40, 5.22),
    600: (4.82, 4.89, 5.25, 6.10, 5.70),
}


def close(x, tol=ABS):
    return pytest.approx(x, abs=tol, rel=0)


def preset(sit):
    p = rf.PRESETS[sit]
    return p["ref"], dict(p["spots"])


def ranked(sit, base, e5=False, **change):
    ref, spots = preset(sit)
    spots.update(change)
    return rf.rank(sit, e5, base, ref, spots)


def totals(rows):
    return [(r["id"], r["total_text"]) for r in rows]


# ---------------------------------------------------------------- constants

def test_constants():
    assert tuple(rf.SITUATIONS) == ("red", "yellow", "unplayable", "bunker", "lost") and rf.DEFAULT_SITUATION == "red"
    assert tuple(rf.LIES) == LIES
    assert tuple(rf.BASELINES) == ("tour",) + HCPS and rf.DEFAULT_BASELINE == 15
    assert tuple(rf.DIST_YD) == (10, 600)
    assert rf.TOUR_TO_SCRATCH == close(0.20)
    assert rf.NAMES == {
        "sd": "Stroke and distance", "line": "Back-on-the-line", "lateral": "Lateral drop",
        "line_in": "Back-on-the-line in the bunker", "lateral_in": "Lateral drop in the bunker",
        "line_out": "Back-on-the-line outside the bunker", "e5": "E-5 fairway drop",
    }


def test_presets():
    want = {
        "red": (150, {"sd": (400, "tee"), "line": (175, "fairway"), "lateral": (150, "rough")}),
        "yellow": (150, {"sd": (400, "tee"), "line": (175, "fairway")}),
        "unplayable": (140, {"sd": (390, "tee"), "line": (165, "rough"), "lateral": (140, "rough")}),
        "bunker": (30, {"sd": (110, "fairway"), "line_in": (34, "sand"), "lateral_in": (30, "sand"), "line_out": (45, "rough")}),
        "lost": (230, {"sd": (420, "tee"), "e5": (230, "fairway")}),
    }
    for sit, (ref, spots) in want.items():
        assert rf.PRESETS[sit]["ref"] == ref
        assert {k: tuple(v) for k, v in rf.PRESETS[sit]["spots"].items()} == spots


# ---------------------------------------------------------------- reference values

def test_r1_r2_tour_160_and_400():
    assert rf.tour_strokes(160, "fairway") == close(2.98)
    assert rf.tour_strokes(160, "rough") == close(3.23)
    assert rf.tour_strokes(160, "sand") == close(3.28)
    assert rf.tour_strokes(160, "recovery") == close(3.81)
    assert rf.tour_strokes(160, "tee") == close(2.99)
    assert rf.tour_strokes(400, "tee") == close(3.99)


def test_r3_every_s11_row():
    for yd, vals in S11.items():
        for lie, v in zip(LIES, vals):
            if v is not None:
                assert rf.tour_strokes(yd, lie) == close(v, 1e-12), (yd, lie)
    for lie, v in zip(LIES, S11[10]):
        rows = [tuple(r) for r in rf.TOUR_TABLE[lie]]
        want = [(yd, vals[LIES.index(lie)]) for yd, vals in S11.items() if vals[LIES.index(lie)] is not None]
        assert [d for d, _ in rows] == [d for d, _ in want], lie
        assert all(abs(a[1] - b[1]) < 1e-12 for a, b in zip(rows, want)), lie


def test_r4_r5_options_and_penalties():
    def ids(sit, e5=False):
        return [(o["id"], o["rule"], o["penalty"]) for o in rf.options(sit, e5)]
    assert ids("red") == [("sd", "17.1d(1)", 1), ("line", "17.1d(2)", 1), ("lateral", "17.1d(3)", 1)]
    assert ids("yellow") == [("sd", "17.1d(1)", 1), ("line", "17.1d(2)", 1)]
    assert ids("unplayable") == [("sd", "19.2a", 1), ("line", "19.2b", 1), ("lateral", "19.2c", 1)]
    assert ids("bunker") == [("sd", "19.3a", 1), ("line_in", "19.3a", 1), ("lateral_in", "19.3a", 1), ("line_out", "19.3b", 2)]
    assert ids("lost") == [("sd", "18.2b", 1)]
    assert ids("lost", True) == [("sd", "18.2b", 1), ("e5", "E-5", 2)]
    assert ids("red", True) == ids("red")
    fixed = {o["id"]: o["fixed_lie"] for o in rf.options("bunker")}
    assert fixed == {"sd": None, "line_in": "sand", "lateral_in": "sand", "line_out": None}
    for sit in rf.SITUATIONS:
        for o in rf.options(sit, True):
            assert o["name"] == rf.NAMES[o["id"]]


def test_r7_tier_scale_matches_002():
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "..", "002-tee-shot-distance"))
    try:
        import data as d002
    finally:
        sys.path.pop(0)
    ref = d002._tier_scale()
    assert set(rf.TIER_SCALE) == set(HCPS)
    for h in HCPS:
        assert rf.TIER_SCALE[h] == close(ref[h], 1e-12)
    for h, s in zip(HCPS, (1.0, 1.054, 1.108, 1.150, 1.210, 1.228)):
        assert rf.TIER_SCALE[h] == close(s, 1e-3)


# ---------------------------------------------------------------- model values

def test_m1_interpolation():
    assert rf.tour_strokes(150, "fairway") == close(2.945)
    assert rf.tour_strokes(175, "fairway") == close(3.055)
    assert rf.tour_strokes(150, "recovery") == close(3.805)
    assert rf.tour_strokes(450, "tee") == close(4.20)
    assert rf.tour_strokes(90, "tee") == close(2.775)
    assert rf.tee_fallback(90, "tee") is True
    assert rf.tee_fallback(100, "tee") is False and rf.tee_fallback(90, "fairway") is False


def test_m2_handicap_strokes():
    assert rf.strokes(160, "fairway", "tour") == close(2.98)
    assert rf.strokes(160, "fairway", 0) == close(3.18)
    assert rf.strokes(160, "fairway", 15) == close(3.657477, 1e-6)
    assert rf.strokes(160, "fairway", 25) == close(3.905766, 1e-6)


def test_m3_red_tour():
    rows = ranked("red", "tour")
    assert [(r["id"], r["strokes_text"], r["total_text"]) for r in rows] == [
        ("line", "3.06", "4.06"), ("lateral", "3.19", "4.19"), ("sd", "3.99", "4.99")]
    assert rf.headline(rows) == {"headline": "Back-on-the-line: 1 + 3.06 = 4.06 strokes to hole out",
                                 "gap": "0.13 better than lateral drop"}
    assert not any(r["tied"] for r in rows)


def test_m4_m5_red_by_baseline():
    rows = ranked("red", 15)
    assert totals(rows) == [("line", "4.74"), ("lateral", "4.90"), ("sd", "5.82")]
    assert rf.headline(rows) == {"headline": "Back-on-the-line: 1 + 3.74 = 4.74 strokes to hole out",
                                 "gap": "0.16 better than lateral drop"}
    gaps = {"tour": "0.13", 0: "0.13", 5: "0.14", 10: "0.15", 15: "0.16", 20: "0.16", 25: "0.16"}
    for b, g in gaps.items():
        assert rf.headline(ranked("red", b))["gap"] == f"{g} better than lateral drop", b


def test_m6_half_up():
    rows = ranked("red", "tour", lateral=(150, "recovery"))
    lat = [r for r in rows if r["id"] == "lateral"][0]
    assert lat["strokes_text"] == "3.81" and lat["total_text"] == "4.81"
    assert rf.headline(rows)["gap"] == "0.75 better than lateral drop"


def test_m7_tie():
    rows = ranked("red", "tour", line=(200, "fairway"))
    assert totals(rows) == [("line", "4.19"), ("lateral", "4.19"), ("sd", "4.99")]
    assert [r["tied"] for r in rows] == [True, True, False]
    assert rf.headline(rows)["gap"] == "Tied with lateral drop"


def test_m8_to_m11_other_situations():
    rows = ranked("yellow", 15)
    assert totals(rows) == [("line", "4.74"), ("sd", "5.82")]
    assert rf.headline(rows)["gap"] == "1.08 better than stroke and distance"
    rows = ranked("unplayable", "tour")
    assert totals(rows) == [("lateral", "4.15"), ("line", "4.25"), ("sd", "4.96")]
    assert rf.headline(rows)["headline"] == "Lateral drop: 1 + 3.15 = 4.15 strokes to hole out"
    rows = ranked("bunker", 15)
    assert totals(rows) == [("lateral_in", "4.29"), ("line_in", "4.36"), ("sd", "4.48"), ("line_out", "5.46")]
    rows = ranked("lost", "tour")
    assert totals(rows) == [("sd", "5.07")] and rf.headline(rows)["gap"] == "The only option"
    rows = ranked("lost", "tour", e5=True)
    assert totals(rows) == [("sd", "5.07"), ("e5", "5.39")]
    assert rf.headline(rows)["gap"] == "0.32 better than E-5 fairway drop"
    assert totals(ranked("lost", 15, e5=True)) == [("sd", "5.92"), ("e5", "6.12")]


def test_m12_metres():
    assert rf.yd_to_m(150) == 137 and rf.yd_to_m(400) == 366 and rf.m_to_yd(137) == 150
    for yd in range(10, 601):
        assert abs(rf.m_to_yd(rf.yd_to_m(yd)) - yd) <= 1


def test_m13_m14_url():
    s = rf.state_from_url("")
    assert (s["situation"], s["e5"], s["baseline"], s["units"], s["ref"]) == ("red", False, 15, "yd", 150)
    assert {k: tuple(v) for k, v in s["spots"].items()} == {"sd": (400, "tee"), "line": (175, "fairway"), "lateral": (150, "rough")}
    s = rf.state_from_url("s=lost&e=1&e5=250-rough&sd=430-tee")
    assert (s["situation"], s["e5"], s["baseline"], s["ref"]) == ("lost", True, 15, 230)
    assert {k: tuple(v) for k, v in s["spots"].items()} == {"sd": (430, "tee"), "e5": (250, "rough")}


def test_url_rules():
    s = rf.state_from_url("s=red&r=160&line=150-fairway&lateral=recovery&h=tour&u=m")
    assert s["ref"] == 160 and s["baseline"] == "tour" and s["units"] == "m"
    assert tuple(s["spots"]["line"]) == (160, "fairway")          # nearer than r moves to r
    assert tuple(s["spots"]["lateral"]) == (160, "recovery")      # lateral takes r
    s = rf.state_from_url("line=abc-rough&sd=500-swamp")
    assert tuple(s["spots"]["line"]) == (175, "rough") and tuple(s["spots"]["sd"]) == (500, "tee")
    s = rf.state_from_url("line=200-tee&h=7&s=nope&u=ft")
    assert tuple(s["spots"]["line"]) == (200, "fairway") and s["baseline"] == 7 and s["situation"] == "red" and s["units"] == "yd"
    # h=7 fell back to 15 until 2026-12-22; the URL now takes any whole handicap from 0 to 30
    for bad in ("31", "-1", "7.5", "07", "x"):
        assert rf.state_from_url(f"h={bad}")["baseline"] == 15
    s = rf.state_from_url("s=bunker&line_in=40-rough&lateral_in=rough")
    assert tuple(s["spots"]["line_in"]) == (40, "sand") and tuple(s["spots"]["lateral_in"]) == (30, "sand")
    s = rf.state_from_url("r=%31%36%30&r=200&h=0")
    assert s["ref"] == 160 and s["baseline"] == 0
    s = rf.state_from_url("r=+160&sd=0400-tee&line=9-fairway")
    assert s["ref"] == 150 and tuple(s["spots"]["sd"]) == (400, "tee") and tuple(s["spots"]["line"]) == (175, "fairway")
    assert rf.state_from_url("s=yellow&lateral=rough")["spots"].keys() == {"sd", "line"}
    assert rf.state_from_url("s=red&e=1")["e5"] is True


# ---------------------------------------------------------------- properties

def test_p1_between_rows():
    for lie in LIES:
        rows = [tuple(r) for r in rf.TOUR_TABLE[lie]]
        for (x0, y0), (x1, y1) in zip(rows, rows[1:]):
            for d in range(x0, x1 + 1):
                v = rf.tour_strokes(d, lie)
                assert min(y0, y1) - 1e-12 <= v <= max(y0, y1) + 1e-12, (lie, d)


def test_p2_handicap_order():
    for lie in LIES:
        for d in range(100, 601, 25):
            vals = [rf.strokes(d, lie, b) for b in ("tour",) + HCPS]
            assert all(a < b for a, b in zip(vals, vals[1:])), (lie, d)


def test_30_scale_from_the_gir_ratio():
    """No source prints 30: par-4 GIR repeats 0.15 to 0.09 (0.054), putts per GIR hold at 2.18."""
    assert rf.tier_scale(30) == close((1 + 2.18 + 1 - 0.054) / (1 + 1.85 + 1 - 0.52), 1e-12)
    assert rf.tier_scale(7) == close(rf.TIER_SCALE[5] + 0.4 * (rf.TIER_SCALE[10] - rf.TIER_SCALE[5]), 1e-12)
    assert rf.tier_scale(28) == close(rf.TIER_SCALE[25] + 0.6 * (rf.tier_scale(30) - rf.TIER_SCALE[25]), 1e-12)


def test_every_handicap_0_to_30():
    """All 31 handicaps: finite strokes that rise with handicap at every lie and distance, a label, a full ranking."""
    for lie in LIES:
        for d in range(10, 601, 10):
            vals = [rf.strokes(d, lie, "tour")] + [rf.strokes(d, lie, h) for h in range(31)]
            assert all(math.isfinite(v) and 2 < v < 9 for v in vals), (lie, d)
            assert all(a < b for a, b in zip(vals, vals[1:])), (lie, d)
    for h in range(31):
        assert rf.baseline_basis(h) == ("interpolated" if h <= 25 else "modeled")
        assert rf.state_from_url(f"h={h}")["baseline"] == h
        for sit in rf.SITUATIONS:
            assert len(ranked(sit, h, e5=True)) == len(rf.options(sit, True))
    assert rf.baseline_basis("tour") == "measured"


def _all_cases():
    for sit in rf.SITUATIONS:
        ref, spots = preset(sit)
        for base in ("tour",) + HCPS:
            for e5 in (False, True):
                for dy in (0, 7, 33, 120):
                    sp = {}
                    for k, (yd, lie) in spots.items():
                        if k in ("lateral", "lateral_in"):
                            sp[k] = (ref, lie)
                        else:
                            sp[k] = (min(600, yd + dy), lie)
                    yield sit, e5, base, ref, sp


def test_p3_p4_rank():
    for sit, e5, base, ref, sp in _all_cases():
        rows = rf.rank(sit, e5, base, ref, sp)
        order = [o["id"] for o in rf.options(sit, e5)]
        assert sorted(r["id"] for r in rows) == sorted(order)
        keys = [(float(r["total_text"]), order.index(r["id"])) for r in rows]
        assert keys == sorted(keys)
        for r in rows:
            assert r["tied"] == (sum(1 for q in rows if q["total_text"] == r["total_text"]) > 1)
            assert abs(float(r["total_text"]) - (r["penalty"] + float(r["strokes_text"]))) < 1e-9
            assert r["total"] == close(r["penalty"] + r["strokes"])
            assert r["strokes_text"] == f"{rf.round_half_up(r['strokes'], 2):.2f}"


@pytest.mark.parametrize("qs", [
    "", "s=", "s=bunker&r=10", "s=lost&e=1&r=600&e5=10-sand", "r=-5", "r=1e3", "r=150.0", "h=tour&h=5",
    "sd=-tee", "sd=400-", "sd=400", "line=175-fairway-x", "lateral=", "%zz", "&&&", "s=unplayable&lateral=tee",
    "r=\uff11\uff15\uff10", "u=m&s=yellow&line=600-recovery",
])
def test_p5_url_never_raises(qs):
    s = rf.state_from_url(qs)
    assert rf.DIST_YD[0] <= s["ref"] <= rf.DIST_YD[1]
    rf.rank(s["situation"], s["e5"], s["baseline"], s["ref"], s["spots"])


def test_p6_value_errors():
    bad = [
        lambda: rf.tour_strokes(9, "fairway"), lambda: rf.tour_strokes(601, "fairway"),
        lambda: rf.tour_strokes(150.5, "fairway"), lambda: rf.tour_strokes(150, "bush"),
        lambda: rf.tour_strokes(True, "fairway"), lambda: rf.tour_strokes("150", "fairway"),
        lambda: rf.tour_strokes(float("nan"), "fairway"), lambda: rf.strokes(150, "fairway", 31),  # was 7 until 2026-12-22
        lambda: rf.strokes(150, "fairway", 7.5), lambda: rf.tier_scale(-1), lambda: rf.tier_scale("tour"),
        lambda: rf.strokes(150, "fairway", True), lambda: rf.options("blue"), lambda: rf.options("lost", 1),
        lambda: rf.yd_to_m(5), lambda: rf.m_to_yd(float("inf")),
    ]
    ref, spots = preset("red")
    for change in ({"lateral": (151, "rough")}, {"line": (149, "fairway")}, {"line": (175, "tee")}):
        sp = dict(spots); sp.update(change)
        bad.append(lambda sp=sp: rf.rank("red", False, "tour", ref, sp))
    sp = dict(spots); del sp["line"]
    bad.append(lambda sp=sp: rf.rank("red", False, "tour", ref, sp))
    bref, bsp = preset("bunker")
    bsp["line_in"] = (34, "rough")
    bad.append(lambda: rf.rank("bunker", False, "tour", bref, bsp))
    lref, lsp = preset("lost")
    lsp["e5"] = (200, "fairway")
    bad.append(lambda: rf.rank("lost", True, "tour", lref, lsp))
    for i, f in enumerate(bad):
        with pytest.raises(ValueError):
            f()
        assert i >= 0


def test_p6_no_mutation():
    snap = copy.deepcopy((rf.PRESETS, rf.TOUR_TABLE, rf.TIER_SCALE, rf.NAMES))
    for sit, e5, base, ref, sp in itertools.islice(_all_cases(), 200):
        rows = rf.rank(sit, e5, base, ref, sp)
        rf.headline(rows)
        for r in rows:
            r["id"] = "x"
    for sit in rf.SITUATIONS:
        rf.state_from_url(f"s={sit}")
        rf.options(sit, True)[0]["penalty"] = 99
    assert copy.deepcopy((rf.PRESETS, rf.TOUR_TABLE, rf.TIER_SCALE, rf.NAMES)) == snap
    assert rf.options("red")[0]["penalty"] == 1
