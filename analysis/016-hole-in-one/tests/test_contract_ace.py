"""Contract tests for ace.py: reference values R1 to R7, model values M1 to M8, properties P1 to P8.
See CONTRACT.md. Written by the evaluator; the builder must not edit them.

The tables below restate SOURCES.md (S1, S2, S4 to S7, S10) and 012's constants, and the reference functions
restate the model from CONTRACT.md, so the tests check ace.py against the sources, not against a copy of ace.py."""

import copy
import math

import pytest

import ace

REL = 1e-6
S10 = {0: (31, 43, 56), 5: (39, 54, 81), 10: (48, 70, 92), 15: (57, 92, 130), 20: (64, 100, 175), 25: (70, 118, 190)}
S7 = (("074", 100, 125, 20 + 2 / 12, 17133), ("339", 125, 150, 23 + 7 / 12, 23886), ("338", 150, 175, 28.5, 30170),
      ("337", 175, 200, 34.0, 29523), ("336", 200, None, 50 + 5 / 12, 37322))
CLAIMS = (("S1", "tour", 3000), ("S1", "low", 5000), ("S1", "average", 12000), ("S2", "tour", 2500), ("S2", "average", 12500))
COUNTS = (("S4", "PGA Tour", 1994, 44), ("S6", "PGA Tour", 2025, 25), ("S5", "LPGA", 2025, 22), ("S6", "DP World Tour", 2025, 31))
HCPS = (0, 5, 10, 15, 20, 25)


def ref_area_ft2(stimp):
    a = 1.83 ** 2 / (2 * 0.3048 * stimp)
    return 2 * 0.054 * (8 / 15) * (1.63 ** 2 / (2 * a)) / 0.3048 ** 2


def ref_n(mean_ft, stimp=10):
    s = mean_ft / math.sqrt(math.pi / 2)
    return 2 * math.pi * s * s / ref_area_ft2(stimp)


def line(x, pts):
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    if x <= xs[0]:
        return ys[0]
    i = next((k for k in range(1, len(xs)) if x <= xs[k]), len(xs) - 1)
    return ys[i - 1] + (ys[i] - ys[i - 1]) * (x - xs[i - 1]) / (xs[i] - xs[i - 1])


def ref_prox(yd, hcp):
    per = [(h, line(yd, list(zip((125, 175, 225), S10[h])))) for h in HCPS]
    return line(hcp, per)


def ref_tour(yd):
    return line(yd, list(zip((112.5, 137.5, 162.5, 187.5, 225), [r[3] for r in S7])))


LENGTHS = [100 + 2.5 * i for i in range(61)]


# ---------------------------------------------------------------- reference values

def test_r1_constants():
    assert (ace.VS, ace.VC, ace.RH, ace.FT) == (1.83, 1.63, 0.054, 0.3048)
    assert tuple(ace.S10_HCPS) == HCPS
    assert tuple(map(tuple, ace.S10_BANDS)) == ((100, 150), (150, 200), (200, None))
    assert tuple(ace.S10_MID_YD) == (125, 175, 225) and tuple(ace.S7_MID_YD) == (112.5, 137.5, 162.5, 187.5, 225)
    assert tuple(ace.YD_INPUT) == (50.0, 300.0) and tuple(ace.YD_MODEL) == (100.0, 250.0)
    assert tuple(ace.HCP_INPUT) == (0.0, 36.0) and tuple(ace.HCP_MODEL) == (0.0, 30.0)  # top was 25 until 2026-12-22
    assert tuple(ace.STIMP) == (8.0, 13.0) and tuple(ace.PAR3S) == (1, 500)
    assert (ace.DEFAULT_YD, ace.DEFAULT_HCP, ace.DEFAULT_STIMP) == (150, 15, 10)
    assert tuple(ace.LADDER_YD) == (100, 125, 150, 175, 200, 225)


def test_r2_catch_area():
    a = ace.catch_area_m2(10)
    assert a == pytest.approx(0.139, abs=5e-4)
    assert 15 <= a / (math.pi * 0.054 ** 2) <= 15.5


def test_r3_s10():
    assert {k: tuple(v) for k, v in ace.S10.items()} == S10


def test_r4_s7():
    got = tuple(tuple(r) for r in ace.S7)
    assert [r[:3] + r[4:] for r in got] == [r[:3] + r[4:] for r in S7]
    for g, w in zip(got, S7):
        assert g[3] == pytest.approx(w[3], abs=1e-12)


def test_r5_r6_claims_and_counts():
    assert tuple(tuple(c) for c in ace.CLAIMS) == CLAIMS
    assert tuple(tuple(c) for c in ace.COUNTS) == COUNTS


def test_r7_inside_the_claims():
    amateur = [ace.make(y, h)["hcp_n"] for y in LENGTHS if y <= 200 for h in range(16)]
    assert 2500 <= min(amateur) and max(amateur) <= 35000
    tour = [ace.make(y, 0)["tour_n"] for y in LENGTHS if 150 <= y <= 200]
    assert 1500 <= min(tour) and max(tour) <= 4500


# ---------------------------------------------------------------- model values

def test_m1_area():
    assert ace.rmax_m(10) == pytest.approx(2.418176, rel=REL)
    assert ace.catch_area_m2(10) == pytest.approx(0.139287, rel=REL)
    for s in (8, 9.5, 10, 13):
        assert ace.catch_area_m2(s) / 0.3048 ** 2 == pytest.approx(ref_area_ft2(s), rel=1e-12)
        assert ace.make(150, 15, s)["area_ft2"] == pytest.approx(ref_area_ft2(s), rel=1e-12)


def test_m2_default():
    r = ace.make(150, 15)
    assert r["state"] == "model" and r["extrap"] is False
    assert r["hcp_ft"] == pytest.approx(74.5, abs=1e-9)
    assert r["hcp_n"] == pytest.approx(14807.849, rel=REL)
    assert r["hcp_p"] == pytest.approx(1 / r["hcp_n"], rel=1e-12)
    assert ace.odds_text(r["hcp_n"]) == "1 in 14,800"
    assert r["tour_ft"] == pytest.approx(26.041667, abs=1e-6)
    assert r["tour_n"] == pytest.approx(1809.3267, rel=REL)
    assert ace.odds_text(r["tour_n"]) == "1 in 1,810"
    assert [b["id"] for b in r["s7"]] == ["339", "338"]
    assert r["s7"][1] == {"id": "338", "lo_yd": 150, "hi_yd": 175, "ft": 28.5, "attempts": 30170}
    assert r["s10"] == [{"lo_yd": 100, "hi_yd": 150, "values": [[15, 57]]},
                        {"lo_yd": 150, "hi_yd": 200, "values": [[15, 92]]}]


def test_m3_m4_coach():
    assert ace.make(125, 0)["hcp_n"] == pytest.approx(2563.9103, rel=REL)
    assert ace.make(125, 0)["tour_n"] == pytest.approx(1276.6609, rel=REL)
    assert ace.make(200, 15)["hcp_n"] == pytest.approx(32871.945, rel=REL)
    assert ace.make(200, 15)["tour_n"] == pytest.approx(4156.8332, rel=REL)
    r = ace.make(150, 5, 12)
    assert r["hcp_n"] == pytest.approx(4807.3318, rel=REL) and r["tour_n"] == pytest.approx(1507.7723, rel=REL)


def test_m5_states():
    r = ace.make(150, 31)  # was 30 until 2026-12-22; 30 now runs S10's 20 to 25 line on
    assert r["state"] == "hcp_no_source"
    assert r["hcp_ft"] is None and r["hcp_p"] is None and r["hcp_n"] is None and r["s10"] == []
    assert r["tour_n"] == pytest.approx(1809.3267, rel=REL) and len(r["s7"]) == 2
    r = ace.make(80, 15)
    assert r["state"] == "length_no_source" and r["extrap"] is False
    assert all(r[k] is None for k in ("tour_ft", "tour_p", "tour_n", "hcp_ft", "hcp_p", "hcp_n"))
    assert r["s7"] == [] and r["s10"] == []
    assert ace.make(260, 31)["state"] == "length_no_source"


def test_m6_ladder():
    assert [ace.odds_text(ace.make(y, 15)["hcp_n"]) for y in ace.LADDER_YD] == [
        "1 in 8,670", "1 in 8,670", "1 in 14,800", "1 in 22,600", "1 in 32,900", "1 in 45,100"]
    assert [ace.odds_text(ace.make(y, 15)["tour_n"]) for y in ace.LADDER_YD] == [
        "1 in 1,090", "1 in 1,280", "1 in 1,810", "1 in 2,610", "1 in 4,160", "1 in 6,780"]


def test_m7_rings():
    assert ace.ring_ft(74.5, 0.5) == pytest.approx(69.988077, rel=REL)
    assert ace.ring_ft(74.5, 0.9) == pytest.approx(127.561370, rel=REL)
    assert ace.sigma_ft(74.5) == pytest.approx(74.5 / math.sqrt(math.pi / 2), rel=1e-12)


def test_m8_years():
    assert ace.years(ace.make(150, 15)["hcp_n"], 60) == pytest.approx(246.797489, rel=REL)
    assert ace.years(3000, 1) == 3000 and ace.years(3000, 500) == 6


@pytest.mark.parametrize("n,want", [(14807.8, 14800), (1809.3, 1810), (8668.2, 8670), (99960, 100000),
                                    (999.6, 1000), (835.04, 835), (45088.5, 45100), (1234.5, 1230), (1235.0, 1240)])
def test_round3(n, want):
    assert ace.round3(n) == pytest.approx(want, abs=1e-9)


def test_odds_text_format():
    assert ace.odds_text(99960) == "1 in 100,000"
    assert ace.odds_text(835.04) == "1 in 835"
    assert ace.odds_text(251234.5) == "1 in 251,000"


# ---------------------------------------------------------------- properties

def test_p1_density():
    assert ace.p_ace(30, 10) > ace.p_ace(31, 10) > ace.p_ace(60, 10)
    assert ace.p_ace(60, 8) < ace.p_ace(60, 10) < ace.p_ace(60, 13)
    assert ace.p_ace(37, 10) == pytest.approx(4 * ace.p_ace(74, 10), rel=1e-12)
    assert 1 / ace.p_ace(57, 10) == pytest.approx(ref_n(57), rel=1e-12)


def test_p2_handicap_order_and_tour_on_top():
    for y in LENGTHS:
        ns = [ace.make(y, h)["hcp_n"] for h in range(31)]
        assert all(a < b for a, b in zip(ns, ns[1:])), y
        assert ace.make(y, 0)["tour_n"] < ns[0], y


def test_p3_length_order():
    for h in (0, 7.5, 15, 25, 30):
        ns = [ace.make(y, h)["hcp_n"] for y in LENGTHS]
        assert ns[0] == pytest.approx(ace.make(125, h)["hcp_n"], rel=1e-12)
        after = [n for y, n in zip(LENGTHS, ns) if y >= 125]
        assert all(a < b for a, b in zip(after, after[1:]))
    t = [ace.make(y, 0)["tour_n"] for y in LENGTHS]
    assert t[0] == pytest.approx(ace.make(112.5, 0)["tour_n"], rel=1e-12)
    after = [n for y, n in zip(LENGTHS, t) if y >= 112.5]
    assert all(a < b for a, b in zip(after, after[1:]))


def test_p4_interpolation_matches_sources():
    for h in HCPS:
        for i, y in enumerate((125, 175, 225)):
            assert ace.prox_hcp(y, h) == pytest.approx(S10[h][i], abs=1e-9)
    for y, r in zip((112.5, 137.5, 162.5, 187.5, 225), S7):
        assert ace.prox_tour(y) == pytest.approx(r[3], abs=1e-9)
    for y in LENGTHS:
        for h in (0, 2.5, 12, 15, 23, 25):
            assert ace.prox_hcp(y, h) == pytest.approx(ref_prox(y, h), abs=1e-9)
            assert ace.make(y, h)["hcp_n"] == pytest.approx(ref_n(ref_prox(y, h)), rel=1e-9)
        assert ace.prox_tour(y) == pytest.approx(ref_tour(y), abs=1e-9)
        assert ace.make(y, 0, 12)["tour_n"] == pytest.approx(ref_n(ref_tour(y), 12), rel=1e-9)


def test_p5_no_source_states():
    for y in (50, 95, 99.9, 250.1, 300):
        assert ace.make(y, 10)["state"] == "length_no_source"
    for h in (30.5, 31, 36):  # was (25.5, 26, 36) until 2026-12-22
        r = ace.make(150, h)
        assert r["state"] == "hcp_no_source" and r["hcp_n"] is None and r["tour_n"] is not None
    assert ace.make(100, 25)["state"] == "model" and ace.make(250, 0)["state"] == "model"


def test_past_25_runs_the_s10_line_on():
    """S10 stops at 25 (70 / 118 / 190 ft). 30 sits on the 20 to 25 line: 76 / 136 / 205 ft, modeled."""
    assert [ace.prox_hcp(y, 30) for y in (125, 175, 225)] == pytest.approx([76, 136, 205], abs=1e-9)
    assert ace.prox_hcp(175, 28) == pytest.approx(128.8, abs=1e-9)
    assert ace.make(175, 28)["s10"][0]["values"] == [[20, 100], [25, 118]]


def test_every_handicap_0_to_30():
    """All 31 handicaps at every length the data cover: finite odds worse than Tour's, with a label."""
    for h in range(31):
        for y in LENGTHS:
            r = ace.make(y, h)
            assert r["state"] == "model" and math.isfinite(r["hcp_n"]) and r["tour_n"] < r["hcp_n"] < 200000
            assert r["basis"] == ("interpolated" if h <= 25 and y <= 225 else "modeled")
    assert ace.make(150, 31)["basis"] is None and ace.make(80, 10)["basis"] is None


def test_p6_bands():
    assert [b["id"] for b in ace.make(160, 10)["s7"]] == ["338"]
    assert [b["id"] for b in ace.make(200, 10)["s7"]] == ["337", "336"]
    assert [b["id"] for b in ace.make(250, 10)["s7"]] == ["336"]
    assert [b["id"] for b in ace.make(100, 10)["s7"]] == ["074"]
    assert ace.make(165, 11)["s10"] == [{"lo_yd": 150, "hi_yd": 200, "values": [[10, 70], [15, 92]]}]
    assert ace.make(210, 25)["s10"] == [{"lo_yd": 200, "hi_yd": None, "values": [[25, 190]]}]
    assert len(ace.make(200, 3)["s10"]) == 2


def test_p7_extrap():
    assert [ace.make(y, 10)["extrap"] for y in (100, 200, 225, 225.5, 250)] == [False, False, False, True, True]
    assert ace.make(250, 15)["hcp_ft"] == pytest.approx(149.0, abs=1e-9)
    assert ace.prox_tour(250) == pytest.approx(ref_tour(250), abs=1e-9)


@pytest.mark.parametrize("call", [
    lambda: ace.make(49, 10), lambda: ace.make(301, 10), lambda: ace.make(150, -1), lambda: ace.make(150, 37),
    lambda: ace.make(150, 10, 7), lambda: ace.make(150, 10, 14), lambda: ace.make(float("nan"), 10),
    lambda: ace.make(150, float("inf")), lambda: ace.make(True, 10), lambda: ace.make("150", 10),
    lambda: ace.make(150, None), lambda: ace.prox_hcp(80, 10), lambda: ace.prox_hcp(150, 31),
    lambda: ace.prox_tour(251), lambda: ace.p_ace(0), lambda: ace.p_ace(-5), lambda: ace.sigma_ft(0),
    lambda: ace.ring_ft(50, 0), lambda: ace.ring_ft(50, 1), lambda: ace.years(1000, 0), lambda: ace.years(1000, 501),
    lambda: ace.years(0.5, 10), lambda: ace.round3(0), lambda: ace.round3(-3), lambda: ace.rmax_m(7.9),
])
def test_p8_bad_inputs(call):
    with pytest.raises(ValueError):
        call()


def test_p8_constants_untouched():
    names = ("S10", "S7", "S10_HCPS", "S10_BANDS", "S10_MID_YD", "S7_MID_YD", "CLAIMS", "COUNTS", "LADDER_YD")
    before = {n: copy.deepcopy(getattr(ace, n)) for n in names}
    for y in (100, 150, 200, 240):
        for h in (0, 12, 30):
            r = ace.make(y, h)
            for b in r["s7"] + r["s10"]:
                b.clear()
    assert {n: getattr(ace, n) for n in names} == before
