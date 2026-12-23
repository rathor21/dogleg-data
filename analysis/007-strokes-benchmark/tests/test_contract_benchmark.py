"""Contract tests for benchmark.py: reference values R1 to R11, model values M1 to M8,
properties P1 to P9. See CONTRACT.md. Written by the evaluator; the builder must not edit them."""

import math

import pytest

import benchmark as bm

CATS = ("off_the_tee", "approach", "around_green", "putting")
TOL = 1e-9


def _split(d):
    return [d[c] for c in CATS]


# ---------------------------------------------------------------- constants

def test_constants():
    assert tuple(bm.STATS) == ("gir_pct", "putts", "up_down_pct", "driver_yd", "three_putt_pct", "fairway_pct", "doubles")
    assert tuple(bm.CATEGORIES) == CATS
    assert dict(bm.CATEGORY_STAT) == {"off_the_tee": "driver_yd", "approach": "gir_pct", "around_green": "up_down_pct", "putting": "putts"}


# ---------------------------------------------------------------- reference values

# Changed 2026-12-22: 5 and 15 are measured for putts (S21), up-and-down (S22), driver (S23) and
# three-putts (S24), and 15 for doubles (S25). They were straight-line values: putts 30.55 and 32.3,
# up-and-down 46.5 and 35, driver 272 and 242, three-putts 5 and 10, doubles 4.77.
LADDERS = [
    ("R1", "gir_pct", {0: (59, "S6"), 5: (41, "S7"), 10: (32, "S6"), 15: (21, "S7"), 20: (14, "S6")}),
    ("R2", "putts", {0: (29.9, "S6"), 5: (30.3, "S21"), 10: (31.2, "S6"), 15: (32.1, "S21"), 20: (33.4, "S6")}),
    ("R3", "up_down_pct", {0: (54, "S6"), 5: (47, "S22"), 10: (39, "S6"), 15: (34, "S22"), 20: (31, "S6")}),
    ("R4", "driver_yd", {0: (285, "S6"), 5: (261, "S23"), 10: (259, "S6"), 15: (236, "S23"), 20: (225, "S6")}),
    ("R5", "three_putt_pct", {0: (3, "S6"), 5: (6, "S24"), 10: (7, "S6"), 15: (11, "S24"), 20: (13, "S6")}),
    ("R6", "fairway_pct", {0: (50, "S6"), 10: (48, "S6"), 20: (45, "S6")}),
    ("R7", "doubles", {0: (0.27, "S6"), 10: (2.88, "S6"), 15: (4.68, "S25"), 20: (6.66, "S6")}),
]


@pytest.mark.parametrize("rid, stat, points", LADDERS)
def test_measured_ladders(rid, stat, points):
    for h, (v, src) in points.items():
        b = bm.benchmark(stat, h)
        assert b["value"] == v, (rid, h)
        assert b["basis"] == "measured", (rid, h)
        assert b["source"] == src, (rid, h)


def test_r8_arccos_gir():
    assert dict(bm.ARCCOS_GIR_PER_ROUND) == {0: 10.08, 12: 5.58, 15: 4.9, 18: 4.0, 20: 3.6}


S1 = {"off_the_tee": 0.26, "approach": 0.38, "around_green": 0.16, "putting": 0.20}
S2 = {"off_the_tee": 0.28, "approach": 0.40, "around_green": 0.16, "putting": 0.16}


@pytest.mark.parametrize("h", [15, 16, 20, 20.5, 25, 30])
def test_r9_s1_shares(h):
    assert _split(bm.share(h)) == pytest.approx(_split(S1), abs=1e-12)


@pytest.mark.parametrize("h", [0, 3, 10, 12])
def test_r10_s2_shares(h):
    assert _split(bm.share(h)) == pytest.approx(_split(S2), abs=1e-12)


def test_r11_blend_no_third_table():
    mid = {c: (S1[c] + S2[c]) / 2 for c in CATS}
    assert _split(bm.share(13.5)) == pytest.approx(_split(mid), abs=1e-12)
    for h in (12.5, 13, 14, 14.9):
        s = bm.share(h)
        assert sum(s.values()) == pytest.approx(1.0, abs=1e-12)
        for c in CATS:
            assert min(S1[c], S2[c]) - 1e-12 <= s[c] <= max(S1[c], S2[c]) + 1e-12


# ---------------------------------------------------------------- model values

@pytest.mark.parametrize("mid, h, t, want", [
    ("M1", 20, 15, (1.3, 1.9, 0.8, 1.0)),
    ("M2", 12, 0, (3.36, 4.8, 1.92, 1.92)),
    ("M3", 15, 12, (0.81, 1.17, 0.48, 0.54)),
    ("M4", 18, 10, (2.15, 3.11, 1.28, 1.46)),
])
def test_gap_split_values(mid, h, t, want):
    assert _split(bm.gap_split(h, t)) == pytest.approx(list(want), abs=TOL), mid


# Changed 2026-12-22: 30 putts read 0.769231 on the 0 to 10 line and 1.25 with S21's 30.3 at 5;
# the 18 handicap driver read 231.8 and reads 229.4 with S23's 236 at 15.
def test_m5_coach_example():
    rows = bm.strokes_to_target({"putts": 30, "gir_pct": 18}, 18, 13)
    assert [r["category"] for r in rows] == ["approach", "off_the_tee", "around_green", "putting"]
    got = {r["category"]: r for r in rows}
    assert got["approach"]["category_handicap"] == pytest.approx(17.142857, abs=1e-6)
    assert got["approach"]["strokes"] == pytest.approx(1.587619, abs=1e-6)
    assert got["off_the_tee"]["category_handicap"] == pytest.approx(18, abs=1e-6)
    assert got["off_the_tee"]["strokes"] == pytest.approx(1.313333, abs=1e-6)
    assert got["around_green"]["strokes"] == pytest.approx(0.8, abs=1e-6)
    assert got["putting"]["category_handicap"] == pytest.approx(1.25, abs=1e-6)
    assert got["putting"]["strokes"] == 0
    assert got["putting"]["stat"] == "putts" and got["putting"]["value"] == 30
    assert got["off_the_tee"]["value"] == pytest.approx(229.4, abs=TOL)


# Changed 2026-12-22. The old M6 ran the 10 to 20 line to 30: GIR 0, putts 35.6, up-and-down 23,
# driver 191, three-putt 19, fairways 42, doubles 10.44. Shot Scope 25 handicap points (S7, S21 to
# S25) now set the slope; fairways hold because Shot Scope prints 50 (S26) and 46 (S27) at 25.
def test_m6_modeled_at_30():
    want = {"gir_pct": 9 * 9 / 14, "putts": 35.2, "up_down_pct": 19, "driver_yd": 183, "three_putt_pct": 13, "fairway_pct": 45, "doubles": 11.7}
    for stat, v in want.items():
        b = bm.benchmark(stat, 30)
        assert b["value"] == pytest.approx(v, abs=TOL), stat
        assert b["basis"] == "modeled", stat


@pytest.mark.parametrize("cat, value, want", [
    ("putting", 30, 1.25),  # was 0.769231 before S21's 5 handicap point
    ("approach", 32, 10), ("approach", 0, 30),
    ("off_the_tee", 320, 0), ("off_the_tee", 150, 30),
])
def test_m7_category_handicap(cat, value, want):
    assert bm.category_handicap(cat, value) == pytest.approx(want, abs=1e-6)


def test_m8_benchmark_line():
    rows = bm.strokes_to_target({}, 20, 15)
    assert [r["category"] for r in rows] == ["approach", "off_the_tee", "putting", "around_green"]
    assert [r["strokes"] for r in rows] == pytest.approx([1.9, 1.3, 1.0, 0.8], abs=TOL)
    assert all(r["category_handicap"] == pytest.approx(20, abs=TOL) for r in rows)


# ---------------------------------------------------------------- properties

def test_p1_split_sums_to_gap():
    for h in range(1, 31):
        for t in range(h):
            assert sum(bm.gap_split(h, t).values()) == pytest.approx(h - t, abs=TOL), (h, t)


@pytest.mark.parametrize("h, m, t", [(30, 14, 0), (20, 13.5, 11), (16, 15, 12), (12.5, 12.2, 3), (29, 21, 18)])
def test_p2_additive(h, m, t):
    a, b, whole = bm.gap_split(h, m), bm.gap_split(m, t), bm.gap_split(h, t)
    for c in CATS:
        assert a[c] + b[c] == pytest.approx(whole[c], abs=TOL), c


FALLING = ("gir_pct", "up_down_pct", "driver_yd", "fairway_pct")
RISING = ("putts", "three_putt_pct", "doubles")


# Changed 2026-12-22: three-putts read 13% at 20 (S6) and at 25 (S24), and fairways hold past 20
# (S26, S27), so those two may stay level above 20. Every other step stays strict.
LEVEL_PAST_20 = ("three_putt_pct", "fairway_pct")


def test_p3_monotonic():
    hs = [x / 2 for x in range(61)]
    for stat in FALLING + RISING:
        if stat in LEVEL_PAST_20:
            past = [bm.benchmark(stat, h)["value"] for h in hs if h >= 20]
            assert past == pytest.approx([past[0]] * len(past), abs=TOL), stat
            hs_strict = [h for h in hs if h <= 20]
        else:
            hs_strict = hs
        vals = [bm.benchmark(stat, h)["value"] for h in hs_strict]
        pairs = list(zip(vals, vals[1:]))
        if stat in FALLING:
            assert all(b < a for a, b in pairs), stat
        else:
            assert all(b > a for a, b in pairs), stat


def test_p4_round_trip():
    for c in CATS:
        for k in range(61):
            h = k / 2
            v = bm.benchmark(bm.CATEGORY_STAT[c], h)["value"]
            assert bm.category_handicap(c, v) == pytest.approx(h, abs=1e-9), (c, h)


@pytest.mark.parametrize("h, t", [(18, 13), (30, 0), (14, 12), (5, 4), (25, 20)])
def test_p5_benchmark_golfer(h, t):
    line = {bm.CATEGORY_STAT[c]: bm.benchmark(bm.CATEGORY_STAT[c], h)["value"] for c in CATS}
    rows = bm.strokes_to_target(line, h, t)
    split = bm.gap_split(h, t)
    for r in rows:
        assert r["strokes"] == pytest.approx(split[r["category"]], abs=TOL)
    assert sum(r["strokes"] for r in rows) == pytest.approx(h - t, abs=TOL)


def test_p6_better_never_costs():
    steps = {"gir_pct": [0, 5, 14, 21, 32, 41, 59, 80, 100], "up_down_pct": [0, 23, 31, 39, 54, 100],
             "driver_yd": [150, 191, 225, 259, 285, 320], "putts": [42, 35.6, 33.4, 31.2, 29.9, 24]}
    cat_of = {v: k for k, v in bm.CATEGORY_STAT.items()}
    for stat, seq in steps.items():
        prev = None
        for v in seq:
            s = {r["category"]: r["strokes"] for r in bm.strokes_to_target({stat: v}, 22, 7)}[cat_of[stat]]
            if prev is not None:
                assert s <= prev + TOL, (stat, v)
            prev = s


# Shot Scope at 25 handicap, added 2026-12-22 (SOURCES.md section F).
AT_25 = {"gir_pct": (9, "S7"), "putts": (34.3, "S21"), "up_down_pct": (25, "S22"), "driver_yd": (204, "S23"),
         "three_putt_pct": (13, "S24"), "doubles": (9.18, "S25")}


def test_measured_at_25():
    for stat, (v, src) in AT_25.items():
        assert bm.benchmark(stat, 25) == {"value": pytest.approx(v, abs=TOL), "basis": "measured", "source": src}
    assert bm.benchmark("fairway_pct", 25)["basis"] == "modeled"


def test_plays_like_on_uneven_steps():
    """Driver drops 24 yd from 0 to 5 and 2 yd from 5 to 10 (S6, S23): lookups stay ordered and exact."""
    for yd, want in ((285, 0), (273, 2.5), (261, 5), (260, 7.5), (259, 10), (247.5, 12.5), (236, 15), (225, 20), (204, 25), (183, 30)):
        assert bm.category_handicap("off_the_tee", yd) == pytest.approx(want, abs=1e-9), yd
    for cat, stat in bm.CATEGORY_STAT.items():
        lo, hi = bm.STAT_RANGE[stat]
        vals = [lo + (hi - lo) * i / 400 for i in range(401)]
        hs = [bm.category_handicap(cat, v) for v in vals]
        assert all(0 <= h <= 30 for h in hs)
        up = stat == "putts"
        assert all((a <= b) if up else (a >= b) for a, b in zip(hs, hs[1:])), cat


def test_every_handicap_0_to_30():
    """All 31 handicaps: a finite value in range with a label, GIR above zero, categories in 0 to 30."""
    top = {"gir_pct": 100, "up_down_pct": 100, "fairway_pct": 100, "three_putt_pct": 100, "putts": 42, "driver_yd": 320, "doubles": 18}
    for h in range(31):
        for stat in bm.STATS:
            b = bm.benchmark(stat, h)
            assert math.isfinite(b["value"]) and 0 < b["value"] <= top[stat], (stat, h)
            assert b["basis"] in ("measured", "interpolated", "modeled"), (stat, h)
        assert 5 < bm.benchmark("gir_pct", h)["value"]
        if h:
            assert sum(bm.gap_split(h, h - 1).values()) == pytest.approx(1, abs=TOL)


# Changed 2026-12-22: 25 is measured and 21 to 24 interpolated for six stats (both were "modeled").
def test_p7_basis():
    for stat, points in [(s, p) for _, s, p in LADDERS]:
        for h in range(31):
            b = bm.benchmark(stat, h)
            if h in points or (h == 25 and stat in AT_25):
                assert b["basis"] == "measured", (stat, h)
            elif h > (25 if stat in AT_25 else 20):
                assert b["basis"] == "modeled", (stat, h)
            else:
                assert b["basis"] == "interpolated", (stat, h)
    assert bm.benchmark("gir_pct", 2)["source"] == "S6,S7"
    assert bm.benchmark("gir_pct", 17)["source"] == "S7,S6"
    assert bm.benchmark("putts", 4)["source"] == "S6,S21"  # was "S6"
    assert bm.benchmark("fairway_pct", 4)["source"] == "S6"
    assert bm.benchmark("gir_pct", 7)["value"] == pytest.approx(41 + (32 - 41) * 2 / 5, abs=TOL)


@pytest.mark.parametrize("call", [
    lambda: bm.benchmark("gir_pct", -1), lambda: bm.benchmark("gir_pct", 30.5),
    lambda: bm.benchmark("gir_pct", float("nan")), lambda: bm.benchmark("gir_pct", float("inf")),
    lambda: bm.benchmark("gir_pct", True), lambda: bm.benchmark("penalties", 10),
    lambda: bm.category_handicap("sand", 30), lambda: bm.category_handicap("putting", 23.9),
    lambda: bm.category_handicap("putting", 42.1), lambda: bm.category_handicap("approach", -1),
    lambda: bm.category_handicap("approach", 100.5), lambda: bm.category_handicap("off_the_tee", 149),
    lambda: bm.category_handicap("off_the_tee", 321), lambda: bm.category_handicap("approach", float("nan")),
    lambda: bm.share(31), lambda: bm.share(-0.1),
    lambda: bm.gap_split(15, 15), lambda: bm.gap_split(10, 12), lambda: bm.gap_split(31, 5), lambda: bm.gap_split(10, -1),
    lambda: bm.strokes_to_target({}, 0, 0), lambda: bm.strokes_to_target({}, 18, 20),
    lambda: bm.strokes_to_target({"fairway_pct": 50}, 18, 13), lambda: bm.strokes_to_target({"gir": 30}, 18, 13),
    lambda: bm.strokes_to_target({"putts": 50}, 18, 13), lambda: bm.strokes_to_target({"gir_pct": float("nan")}, 18, 13),
])
def test_p8_value_errors(call):
    with pytest.raises(ValueError):
        call()


def test_p9_share_is_a_copy():
    s = bm.share(10)
    s["approach"] = 99
    assert bm.share(10)["approach"] == pytest.approx(0.40, abs=1e-12)


def test_blank_stats_take_benchmark():
    a = bm.strokes_to_target({"gir_pct": None, "putts": 30}, 18, 13)
    b = bm.strokes_to_target({"putts": 30}, 18, 13)
    assert [(r["category"], r["strokes"]) for r in a] == [(r["category"], r["strokes"]) for r in b]
    assert all(math.isfinite(r["strokes"]) and r["strokes"] >= 0 for r in a)
