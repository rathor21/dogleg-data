"""Contract tests for tees.py: reference values R1 to R8, model values M1 to M7, properties P1 to P8.
See CONTRACT.md. Written by the evaluator; the builder must not edit them.

The reference functions below restate the model from CONTRACT.md and the tables from SOURCES.md
(S1, S4, S5, S7), so the tests check tees.py against the sources, not against a copy of tees.py."""

import copy
import math

import pytest

import shots
import tees

TOL = 1e-6
S1 = ((100, 2100, 2300), (125, 2800, 3000), (150, 3500, 3700), (175, 4400, 4600),
      (200, 5200, 5400), (225, 5800, 6000), (250, 6200, 6400), (275, 6700, 6900))
S5_ROLL = ((100, 25), (125, 25), (150, 23), (175, 23), (200, 20), (225, 20), (250, 15), (275, 15))
S5_CLUBS = (("driver", 100), ("3w", 90), ("3h", 84), ("4i", 79), ("5i", 74), ("6i", 69), ("7i", 64),
            ("8i", 59), ("9i", 54), ("pw", 50), ("gw", 46), ("sw", 42), ("lw", 39))
DEFAULT = [{"name": n, "yards": y} for n, y in (("Tips", 6800), ("Back", 6000), ("Middle", 5200),
                                                 ("Forward", 4400), ("Family", 3600))]


def ref_lerp(tab, x):
    if x <= tab[0][0]:
        return tab[0][1:]
    if x >= tab[-1][0]:
        return tab[-1][1:]
    for (x0, *a), (x1, *b) in zip(tab, tab[1:]):
        if x0 <= x <= x1:
            f = (x - x0) / (x1 - x0)
            return tuple(p + f * (q - p) for p, q in zip(a, b))


def ref_carry(t):
    # bisection on c + roll(c) = t, independent of any closed form
    lo, hi = 0.0, 400.0
    for _ in range(200):
        mid = (lo + hi) / 2
        if mid + ref_lerp(S5_ROLL, mid)[0] < t:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


def drives():
    return [100, 105.5, 112.5, 125, 137, 150, 163.3, 175, 188, 200, 212, 225, 239.2, 250, 262.5, 275, 280, 300]


# ---------------------------------------------------------------- reference values

def test_r1_chart():
    assert tuple(tuple(r) for r in tees.CHART) == S1
    for d, lo, hi in S1:
        b = tees.band(d)
        assert (b["lo_yd"], b["hi_yd"]) == (lo, hi) and b["exact"] and b["clamped"] is None


def test_r2_r3_r8_longleaf():
    assert tuple(tuple(r) for r in tees.ROLL) == S5_ROLL
    assert tuple(tuple(c) for c in tees.CLUBS) == S5_CLUBS
    assert tees.PAR4_SCALE == pytest.approx(361 / 5618, abs=1e-15)
    for c, r in S5_ROLL:
        assert tees.roll_at(c) == r


def test_r4_r5_r6_constants():
    assert tees.RA_DRIVE_YD == {"men": {"u6": 239.2, "6-12": 219.8, "13-20": 200.0, "21+": 176.6},
                                "women": {"u6": 196.7, "6-12": 177.5, "13-20": 155.0, "21-28": 141.5, "29+": 119.8}}
    for g, t in tees.RA_DRIVE_YD.items():
        for k, v in t.items():
            assert tees.drive_for_band(g, k) == v
    assert tuple(tuple(s) for s in tees.DEFAULT_SETS) == (("Tips", 6800), ("Back", 6000), ("Middle", 5200),
                                                         ("Forward", 4400), ("Family", 3600))
    assert tees.DEFAULT_DRIVE_YD == 225
    assert tuple(tees.DRIVE_INPUT) == (100.0, 300.0)
    assert tuple(tees.SET_YARDS) == (1500.0, 8000.0)
    assert tuple(tees.PAR4_INPUT) == (150.0, 600.0)
    assert tees.MAX_SETS == 6


def test_r7_s6_check():
    a = tees.approach(220, 361)
    assert a["carry_yd"] == pytest.approx(200, abs=1e-9)
    assert a["left_yd"] == pytest.approx(141, abs=1e-9)
    assert (a["state"], a["club"]) == ("club", "6i")
    assert a["club_carry_yd"] == pytest.approx(138, abs=1e-9)
    assert a["partial"] is False


# ---------------------------------------------------------------- model values

def by_name(p):
    return {r["name"]: r for r in p["sets"]}


def test_m1_default():
    p = tees.plan(225, DEFAULT)
    b = p["band"]
    assert (b["lo_yd"], b["hi_yd"], b["exact"]) == (5800, 6000, True)
    assert p["sets"][p["pick"]]["name"] == "Back"
    s = by_name(p)
    assert [(s[n]["status"], s[n]["gap_yd"]) for n in ("Tips", "Back", "Middle", "Forward", "Family")] == [
        ("long", 800), ("in", 0), ("short", 600), ("short", 1400), ("short", 2200)]
    assert [r["par4_yd"] for r in p["sets"]] == [437, 386, 334, 283, 231]
    assert all(r["par4_default"] for r in p["sets"])
    a = s["Back"]["approach"]
    assert a["carry_yd"] == pytest.approx(205, abs=TOL) and a["left_yd"] == pytest.approx(161, abs=TOL)
    assert (a["state"], a["club"]) == ("club", "4i")
    assert s["Tips"]["approach"]["state"] == "beyond" and s["Tips"]["approach"]["club"] is None
    f = s["Forward"]["approach"]
    assert (f["club"], f["partial"]) == ("lw", True)


def test_m2_off_row():
    b = tees.band(212)
    assert (b["lo_yd"], b["hi_yd"]) == (pytest.approx(5488, abs=TOL), pytest.approx(5688, abs=TOL))
    assert b["exact"] is False and b["clamped"] is None
    p = tees.plan(212, DEFAULT)
    s = by_name(p)
    assert p["sets"][p["pick"]]["name"] == "Middle"
    assert s["Middle"]["gap_yd"] == pytest.approx(288, abs=TOL) and s["Back"]["gap_yd"] == pytest.approx(312, abs=TOL)
    assert s["Back"]["approach"]["state"] == "beyond" and s["Back"]["approach"]["left_yd"] == pytest.approx(174, abs=TOL)
    assert (s["Middle"]["approach"]["club"], s["Middle"]["approach"]["left_yd"]) == ("7i", pytest.approx(122, abs=TOL))


def test_m3_clamped():
    b = tees.band(300)
    assert (b["lo_yd"], b["hi_yd"], b["clamped"], b["exact"]) == (6700, 6900, "high", True)
    a = by_name(tees.plan(300, DEFAULT))["Family"]["approach"]
    assert a["state"] == "reach" and a["left_yd"] == pytest.approx(-69, abs=TOL) and a["club"] is None


def test_m4_carry():
    for t, c in ((100, 75), (175, 152), (200, 177.272727), (250, 231.25), (265, 250), (300, 285)):
        assert tees.carry_from_total(t) == pytest.approx(c, abs=TOL), t


def test_m5_handicap_fallback():
    p = tees.plan(tees.drive_for_band("men", "u6"), DEFAULT)
    assert p["band"]["lo_yd"] == pytest.approx(6027.2, abs=TOL) and p["band"]["hi_yd"] == pytest.approx(6227.2, abs=TOL)
    r = p["sets"][p["pick"]]
    assert r["name"] == "Back" and r["status"] == "short" and r["gap_yd"] == pytest.approx(27.2, abs=TOL)


def test_m6_partial_wedge():
    a = tees.approach(200, 230)
    assert a["carry_yd"] == pytest.approx(177.272727, abs=TOL) and a["left_yd"] == pytest.approx(30, abs=TOL)
    assert (a["club"], a["partial"]) == ("lw", True)


def test_m7_compare_sets():
    r = tees.compare_sets(14.2, {"cr": 71.8, "slope": 131, "par": 72}, {"cr": 69.4, "slope": 124, "par": 72})
    assert r["ch_a"] == pytest.approx(16.261947, abs=TOL) and r["ch_b"] == pytest.approx(12.982301, abs=TOL)
    assert (r["ch_a_round"], r["ch_b_round"], r["par_diff"]) == (16, 13, 0)
    assert r["change"] == pytest.approx(-3.279646, abs=TOL)
    r = tees.compare_sets(20.0, {"cr": 70.1, "slope": 128, "par": 72}, {"cr": 72.6, "slope": 127, "par": 74})
    assert r["par_diff"] == 2
    assert r["ch_b"] == pytest.approx(shots.course_handicap(20.0, 72.6, 127, 74), abs=1e-12)


def test_default_par4():
    for y in (1500, 3600, 4400, 5200, 6000, 6800, 8000, 5618):
        want = min(max(math.floor(y * 361 / 5618 + 0.5), 150), 600)
        assert tees.default_par4(y) == want, y
    assert tees.default_par4(5618) == 361


# ---------------------------------------------------------------- properties

def test_p1_p2_band_shape():
    prev = None
    for d in [100 + 0.5 * i for i in range(401)]:
        b = tees.band(d)
        lo, hi = ref_lerp(S1, min(d, 275))
        assert b["lo_yd"] == pytest.approx(lo, abs=1e-9) and b["hi_yd"] == pytest.approx(hi, abs=1e-9)
        assert b["hi_yd"] - b["lo_yd"] == pytest.approx(200, abs=1e-9)
        assert b["mid_yd"] == pytest.approx((b["lo_yd"] + b["hi_yd"]) / 2, abs=1e-9)
        assert b["clamped"] == ("high" if d > 275 else None)
        if prev:
            assert b["lo_yd"] >= prev["lo_yd"] - 1e-9 and b["hi_yd"] >= prev["hi_yd"] - 1e-9
        prev = b


def test_p3_carry_inverts_roll():
    for i in range(201):
        t = 100 + i
        c = tees.carry_from_total(t)
        assert c + tees.roll_at(c) == pytest.approx(t, abs=1e-9)
        assert c == pytest.approx(ref_carry(t), abs=1e-6)
    for c in (50, 99, 100, 112.5, 150, 187.5, 237.5, 275, 290):
        assert tees.roll_at(c) == pytest.approx(ref_lerp(S5_ROLL, c)[0], abs=1e-12)


def ref_pick(d, sets):
    lo, hi = ref_lerp(S1, min(d, 275))
    mid = (lo + hi) / 2
    rows = [(s["yards"], max(lo - s["yards"], s["yards"] - hi, 0.0)) for s in sets]
    ins = [i for i, (y, g) in enumerate(rows) if g == 0]
    if ins:
        return min(ins, key=lambda i: (round(abs(rows[i][0] - mid), 6), rows[i][0]))
    return min(range(len(rows)), key=lambda i: (round(rows[i][1], 6), rows[i][0]))


CARDS = [
    DEFAULT,
    [{"name": "A", "yards": 5388}, {"name": "B", "yards": 5788}],             # tie off the band at 212
    [{"name": "A", "yards": 5900}, {"name": "B", "yards": 5700}, {"name": "C", "yards": 6100}],
    [{"name": "Blue", "yards": 6520}, {"name": "White", "yards": 6110}, {"name": "Red", "yards": 5240}],
    [{"name": "Only", "yards": 4000}],
    [{"name": n, "yards": y} for n, y in zip("ABCDEF", (7400, 6900, 6400, 5800, 5000, 4200))],
]


def test_p4_pick_rule():
    for d in drives():
        for card in CARDS:
            p = tees.plan(d, card)
            assert p["pick"] == ref_pick(d, card), (d, [s["yards"] for s in card])
            ins = [r for r in p["sets"] if r["status"] == "in"]
            if ins:
                assert p["sets"][p["pick"]]["status"] == "in"
            else:
                assert all(p["sets"][p["pick"]]["gap_yd"] <= r["gap_yd"] + 1e-9 for r in p["sets"])
    p = tees.plan(212, CARDS[1])
    assert p["pick"] == 0  # equal gaps of 100 yd: the shorter set


def test_edges_are_in_band():
    p = tees.plan(225, [{"name": "lo", "yards": 5800}, {"name": "hi", "yards": 6000}])
    assert [r["status"] for r in p["sets"]] == ["in", "in"]
    assert p["pick"] == 0  # both 100 yd from the middle: the shorter set


def test_p5_shift_with_band():
    card = [{"name": n, "yards": y} for n, y in (("A", 4300), ("B", 4700), ("C", 5100))]
    for d1, d2 in ((175, 200), (150, 212), (187.5, 262.5)):
        shift = tees.band(d2)["lo_yd"] - tees.band(d1)["lo_yd"]
        moved = [{"name": s["name"], "yards": s["yards"] + shift} for s in card]
        assert tees.plan(d1, card)["pick"] == tees.plan(d2, moved)["pick"]


def test_p6_longer_drive_shorter_club():
    order = [k for k, _ in S5_CLUBS]
    for p4 in (250, 330, 361, 410, 480):
        prev = None
        for d in [100 + 2.5 * i for i in range(81)]:
            a = tees.approach(d, p4)
            assert a["left_yd"] == pytest.approx(p4 - d, abs=1e-9)
            rank = {"beyond": -1, "reach": 99}.get(a["state"], order.index(a["club"]) if a["club"] else None)
            if prev is not None:
                assert a["left_yd"] <= prev[0] + 1e-9 and rank >= prev[1]
            prev = (a["left_yd"], rank)


def test_approach_states():
    for d in drives():
        c = tees.carry_from_total(d)
        for p4 in (150, 200, 260, 320, 380, 440, 520, 600):
            a = tees.approach(d, p4)
            left = p4 - d
            if left <= 0:
                assert a["state"] == "reach" and a["club"] is None
            elif left > 0.9 * c + 1e-9:
                assert a["state"] == "beyond" and a["club"] is None
            else:
                errs = [(abs(pct / 100 * c - left), i) for i, (k, pct) in enumerate(S5_CLUBS) if k != "driver"]
                best = min(e for e, _ in errs)
                want = min(i for e, i in errs if e <= best + 1e-9)  # a tie goes to the longer club
                assert a["club"] == S5_CLUBS[want][0], (d, p4)
                assert a["club_carry_yd"] == pytest.approx(S5_CLUBS[want][1] / 100 * c, abs=1e-9)
                assert a["partial"] == (left < 0.39 * c - 1e-9)


def test_typed_par4_replaces_default():
    card = [{"name": "A", "yards": 6000, "par4": 420}, {"name": "B", "yards": 5200}]
    p = tees.plan(225, card)
    assert (p["sets"][0]["par4_yd"], p["sets"][0]["par4_default"]) == (420, False)
    assert (p["sets"][1]["par4_yd"], p["sets"][1]["par4_default"]) == (334, True)
    assert p["sets"][0]["approach"]["left_yd"] == pytest.approx(195, abs=1e-9)


BAD = [
    lambda: tees.band(99.9), lambda: tees.band(300.1), lambda: tees.band(float("nan")), lambda: tees.band(True),
    lambda: tees.band("225"), lambda: tees.carry_from_total(float("inf")),
    lambda: tees.approach(225, 149), lambda: tees.approach(225, 601), lambda: tees.approach(None, 300),
    lambda: tees.plan(225, []), lambda: tees.plan(225, DEFAULT + DEFAULT[:2]),
    lambda: tees.plan(225, [{"name": "x", "yards": 1499}]), lambda: tees.plan(225, [{"name": "x", "yards": 8001}]),
    lambda: tees.plan(225, [{"name": "x", "yards": 6000, "par4": 100}]),
    lambda: tees.plan(225, [{"name": "x", "yards": False}]),
    lambda: tees.drive_for_band("men", "29+"), lambda: tees.drive_for_band("juniors", "u6"),
    lambda: tees.compare_sets(14.2, {"cr": 71.8, "slope": 200, "par": 72}, {"cr": 69.4, "slope": 124, "par": 72}),
]


@pytest.mark.parametrize("i", range(len(BAD)))
def test_p7_bad_inputs(i):
    with pytest.raises(ValueError):
        BAD[i]()


def test_p8_same_set_no_change():
    a = {"cr": 70.3, "slope": 125, "par": 71}
    r = tees.compare_sets(-2.4, a, dict(a))
    assert r["change"] == 0 and r["par_diff"] == 0


def test_constants_not_mutated():
    snap = copy.deepcopy((tees.CHART, tees.ROLL, tees.CLUBS, tees.RA_DRIVE_YD, tees.DEFAULT_SETS))
    for d in drives():
        tees.plan(d, DEFAULT)
        tees.approach(d, 400)
    assert snap == (tees.CHART, tees.ROLL, tees.CLUBS, tees.RA_DRIVE_YD, tees.DEFAULT_SETS)
