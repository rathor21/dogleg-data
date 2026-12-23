"""Contract tests for makeputt.py: reference values R1 to R8, model values M1 to M7, properties P1 to P8.
See CONTRACT.md. Written by the evaluator; the builder must not edit them.

The tables below restate SOURCES.md (S1, S2, S3, S6, S11), and the reference functions restate the model
from CONTRACT.md, so the tests check makeputt.py against the sources, not against a copy of makeputt.py."""

import copy
import math

import pytest

import makeputt as mp

TOL = 1e-6
S2 = (("341", 0, 3, 99.50, 125376), ("342", 3, 4, 92.46, 21619), ("343", 4, 5, 81.81, 14789),
      ("344", 5, 6, 70.41, 11480), ("345", 6, 7, 61.46, 9911), ("346", 7, 8, 53.91, 8741),
      ("347", 8, 9, 48.20, 7904), ("348", 9, 10, 43.76, 7517), ("405", 10, 15, 31.86, 30429),
      ("406", 15, 20, 20.17, 21995), ("407", 20, 25, 12.62, 16684), ("408", 25, None, 5.40, 51096))
S3 = (("068", 0, 5, 0.12, 58, 44050), ("069", 5, 10, 0.30, 119, 38759), ("070", 10, 15, 0.63, 183, 29679),
      ("145", 15, 20, 1.35, 285, 21884), ("146", 20, 25, 1.84, 281, 16647), ("147", 25, None, 8.71, 4323, 51031))
S6 = {0: (69, 39, 22), 5: (63, 34, 20), 10: (55, 32, 20), 15: (47, 28, 18), 20: (43, 26, 17)}
S11 = {"1-5": 9.44, "6-10": 11.71, "11-15": 14.51, "15+": 19.58}


def ref_p1(ft, sa, sd=0.057):
    phi = lambda x: 0.5 * math.erfc(-x / math.sqrt(2))
    d = ft / 3
    ac = math.degrees(math.atan((2.125 / 36) / d))
    s = sd * (d + 0.5)
    return (2 * phi(ac / sa) - 1) * (phi((2 / 3 - 0.5) / s) - phi(-0.5 / s))


def ref_band(lo, hi, sa):
    return sum(ref_p1(lo + (hi - lo) * i / 20, sa) for i in range(21)) / 21


def lengths(lo=2.0, hi=14.0, n=49):
    return [lo + (hi - lo) * i / (n - 1) for i in range(n)]


# ---------------------------------------------------------------- reference values

def test_r1_constants():
    assert (mp.R_IN, mp.T_YD, mp.SA_TOUR, mp.SD) == (2.125, 0.5, 1.46, 0.057)
    assert mp.H_YD == pytest.approx(2 / 3, abs=1e-15)
    assert mp.BAND_STEPS == 21
    assert mp.HCPS == (0, 5, 10, 15, 20)
    assert tuple(map(tuple, mp.S6_BANDS)) == ((3, 5), (6, 9), (10, 14))
    assert tuple(mp.LENGTH_FT) == (2.0, 40.0) and tuple(mp.HCP_INPUT) == (0.0, 36.0)
    # HCP_MODEL top was 20 until 2026-12-22; Shot Scope 3 to 6 ft makes at 25 (S15) and 30 (S16) extend it
    assert tuple(mp.HCP_MODEL) == (0.0, 30.0) and tuple(mp.AMATEUR_FT) == (2.0, 14.0)
    assert tuple(mp.SA_BOUNDS) == (1.0, 8.0)
    assert (mp.DEFAULT_FT, mp.DEFAULT_HCP) == (8, 15)


def test_r2_tour_half():
    assert mp.half_ft() == pytest.approx(8.0, abs=0.25)


@pytest.mark.parametrize("ft,want", [(3, 95.4), (5, 76.1), (8, 50.4), (10, 39.3), (20, 14.9)])
def test_r3_tour_model(ft, want):
    assert 100 * mp.p1(ft, mp.SA_TOUR) == pytest.approx(want, abs=0.05)
    assert mp.make(ft, 0)["tour_pct"] == pytest.approx(100 * ref_p1(ft, 1.46), abs=TOL)


def test_r4_s2_bands():
    assert tuple(tuple(b) for b in mp.S2) == S2


def test_r5_model_near_s2():
    for _, lo, hi, pct, _ in S2[1:8]:
        assert abs(100 * mp.p1((lo + hi) / 2, mp.SA_TOUR) - pct) < 2.1


def test_r6_s6():
    assert {k: tuple(v) for k, v in mp.S6.items()} == S6


def test_r7_r8_three_putts():
    assert tuple(tuple(b) for b in mp.S3) == S3
    assert dict(mp.S11) == S11


# ---------------------------------------------------------------- model values

def test_m1_m2_fit():
    f = mp.fit()
    assert [x["hcp"] for x in f] == [0, 5, 10, 15, 20]
    want_sa = [2.262841, 2.604156, 2.984174, 3.572641, 3.936817]
    want_rms = [0.964, 1.036, 3.054, 3.557, 3.735]
    for x, sa, rms in zip(f, want_sa, want_rms):
        assert x["sa_deg"] == pytest.approx(sa, abs=TOL)
        assert x["rms_pts"] == pytest.approx(rms, abs=1e-3)
        assert [(b["lo_ft"], b["hi_ft"], b["s6_pct"]) for b in x["bands"]] == [
            (3, 5, S6[x["hcp"]][0]), (6, 9, S6[x["hcp"]][1]), (10, 14, S6[x["hcp"]][2])]
        for b in x["bands"]:
            assert b["modeled_pct"] == pytest.approx(100 * ref_band(b["lo_ft"], b["hi_ft"], x["sa_deg"]), abs=TOL)


def test_fit_is_the_least_squares_minimum():
    for x in mp.fit():
        sse = lambda sa: sum((100 * ref_band(lo, hi, sa) - v) ** 2 for (lo, hi), v in zip(((3, 5), (6, 9), (10, 14)), S6[x["hcp"]]))
        best = sse(x["sa_deg"])
        assert best <= sse(x["sa_deg"] - 1e-4) and best <= sse(x["sa_deg"] + 1e-4)


def test_m3_default():
    r = mp.make(8, 15)
    assert r["tour_pct"] == pytest.approx(50.377848, abs=TOL)
    assert r["hcp_pct"] == pytest.approx(22.723986, abs=TOL)
    assert r["state"] == "model"
    assert r["sa_deg"] == pytest.approx(3.572641, abs=TOL)
    assert [b["id"] for b in r["s2"]] == ["346", "347"]
    assert r["s2"][0] == {"id": "346", "lo_ft": 7, "hi_ft": 8, "pct": 53.91, "attempts": 8741}
    assert r["s6"] == [{"lo_ft": 6, "hi_ft": 9, "values": [[15, 28]]}]


def test_m4_m5_coach():
    assert mp.make(8, 20)["hcp_pct"] == pytest.approx(20.697272, abs=TOL)
    r = mp.make(4, 0)
    assert r["tour_pct"] == pytest.approx(86.667527, abs=TOL)
    assert r["hcp_pct"] == pytest.approx(69.655173, abs=TOL)
    assert [b["id"] for b in r["s2"]] == ["342", "343"]


def test_m6_no_number_states():
    # was make(8, 25) until 2026-12-22; 25 now has an estimate (S15), 31 has none
    r = mp.make(8, 31)
    assert (r["state"], r["hcp_pct"], r["sa_deg"], r["s6"]) == ("hcp_no_source", None, None, [])
    assert r["tour_pct"] == pytest.approx(50.377848, abs=TOL)
    r = mp.make(20, 10)
    assert (r["state"], r["hcp_pct"]) == ("past_data", None)
    assert r["sa_deg"] == pytest.approx(2.984174, abs=TOL)
    assert r["tour_pct"] == pytest.approx(14.890, abs=1e-3)
    assert [b["id"] for b in r["s2"]] == ["406", "407"]


def test_m7_half():
    assert mp.half_ft() == pytest.approx(8.057753, abs=TOL)
    assert mp.half_ft(0) == pytest.approx(5.754537, abs=TOL)
    assert mp.half_ft(20) == pytest.approx(3.623636, abs=TOL)
    for h in (0, 7.5, 20):
        x = mp.half_ft(h)
        assert ref_p1(x, mp.sa_for(h)) == pytest.approx(0.5, abs=1e-9)


def test_past_20_from_shot_scope():
    """25 and 30: sa(20) times the ratio of the sa that hits Shot Scope's 3 to 6 ft percents (S15, S16)."""
    def ref_sa(pct):
        lo, hi = 1.0, 8.0
        for _ in range(60):
            mid = (lo + hi) / 2
            lo, hi = (mid, hi) if 100 * ref_band(3, 6, mid) > pct else (lo, mid)
        return (lo + hi) / 2
    assert mp.sa_for(25) == pytest.approx(3.936817 * ref_sa(48) / ref_sa(55), abs=TOL)
    assert mp.sa_for(30) == pytest.approx(3.936817 * ref_sa(40) / ref_sa(48), abs=TOL)
    assert mp.sa_for(27) == pytest.approx(mp.sa_for(25) + 0.4 * (mp.sa_for(30) - mp.sa_for(25)), abs=1e-12)
    assert mp.make(8, 25)["s6"] == []


def test_every_handicap_0_to_30():
    """All 31 handicaps, 2 to 14 ft: a finite percent between 0 and Tour, with a label. Past 14 ft: no number."""
    for h in range(31):
        for x in lengths():
            r = mp.make(x, h)
            assert r["state"] == "model" and math.isfinite(r["hcp_pct"])
            assert 0 < r["hcp_pct"] < r["tour_pct"]
            assert r["basis"] == ("interpolated" if h <= 20 else "modeled")
        r = mp.make(20, h)
        assert (r["state"], r["hcp_pct"], r["basis"]) == ("past_data", None, None)
        assert 2 < mp.half_ft(h) < 6
    assert mp.make(8, 31)["basis"] is None


# ---------------------------------------------------------------- properties

def test_p1_monotone():
    for sa in (1.46, 2.5, 3.9):
        ps = [mp.p1(x, sa) for x in lengths(2, 40, 77)]
        assert all(a > b for a, b in zip(ps, ps[1:]))
    for x in (2, 8, 30):
        ps = [mp.p1(x, sa) for sa in (1.0, 1.46, 2.0, 3.0, 4.0, 6.0)]
        assert all(a > b for a, b in zip(ps, ps[1:]))
    for x in lengths(2, 40, 20):
        assert mp.p1(x, 2.2) == pytest.approx(ref_p1(x, 2.2), abs=1e-12)
        assert mp.p1(x, 2.2, 0.08) == pytest.approx(ref_p1(x, 2.2, 0.08), abs=1e-12)


def test_p2_handicap_order():
    for x in lengths():
        vals = [mp.make(x, h)["hcp_pct"] for h in range(0, 31)]
        assert all(a > b for a, b in zip(vals, vals[1:]))
        assert mp.make(x, 0)["tour_pct"] > vals[0]


def test_p3_sa_for():
    f = {x["hcp"]: x["sa_deg"] for x in mp.fit()}
    for h, sa in f.items():
        assert mp.sa_for(h) == pytest.approx(sa, abs=1e-12)
    assert mp.sa_for(12) == pytest.approx(f[10] + 0.4 * (f[15] - f[10]), abs=1e-12)
    s = [mp.sa_for(h / 2) for h in range(0, 61)]
    assert all(a < b for a, b in zip(s, s[1:]))


def test_p4_no_number_outside_the_data():
    # was (20.5, 21, 30, 36) until 2026-12-22: S15 and S16 carry the estimate to 30
    for h in (30.5, 31, 33, 36):
        for x in (2, 8, 14, 30):
            r = mp.make(x, h)
            assert r["hcp_pct"] is None and r["state"] == "hcp_no_source" and r["tour_pct"] > 0
            assert mp.guess_gap(50, x, h) is None
    for x in (14.01, 15, 25, 40):
        r = mp.make(x, 10)
        assert r["hcp_pct"] is None and r["state"] == "past_data" and r["tour_pct"] > 0
    assert mp.make(14, 10)["state"] == "model"
    assert mp.guess_gap(60, 8, 20) == pytest.approx(60 - 20.697272, abs=TOL)


def test_p5_fit_quality():
    for x in mp.fit():
        assert mp.SA_BOUNDS[0] + 0.1 < x["sa_deg"] < mp.SA_BOUNDS[1] - 0.1
        for b in x["bands"]:
            assert abs(b["modeled_pct"] - b["s6_pct"]) < 7


def test_p6_band_lookup():
    assert [b["id"] for b in mp.make(3.5, 15)["s2"]] == ["342"]
    assert [b["id"] for b in mp.make(3, 15)["s2"]] == ["341", "342"]
    assert [b["id"] for b in mp.make(40, 15)["s2"]] == ["408"]
    assert mp.make(40, 15)["s2"][0]["hi_ft"] is None
    assert mp.make(5.5, 15)["s6"] == []
    assert mp.make(12, 12)["s6"] == [{"lo_ft": 10, "hi_ft": 14, "values": [[10, 20], [15, 18]]}]
    assert mp.make(3, 0)["s6"] == [{"lo_ft": 3, "hi_ft": 5, "values": [[0, 69]]}]
    assert mp.make(14.5, 0)["s6"] == []


@pytest.mark.parametrize("call", [
    lambda: mp.make(1.99, 15), lambda: mp.make(40.01, 15), lambda: mp.make(8, -1), lambda: mp.make(8, 36.5),
    lambda: mp.make(float("nan"), 15), lambda: mp.make(8, float("inf")), lambda: mp.make(True, 15),
    lambda: mp.make("8", 15), lambda: mp.make(8, None), lambda: mp.sa_for(30.5), lambda: mp.sa_for(-0.1),
    lambda: mp.half_ft(31), lambda: mp.guess_gap(101, 8, 15), lambda: mp.guess_gap(-1, 8, 15),
    lambda: mp.guess_gap(50, 1, 15), lambda: mp.p1(0, 1.46), lambda: mp.p1(8, 0), lambda: mp.p1(8, -1),
    lambda: mp.band_mean(5, 3, 2.0), lambda: mp.band_mean(3, 3, 2.0), lambda: mp.guess_gap(False, 8, 15),
])
def test_p7_bad_inputs(call):
    with pytest.raises(ValueError):
        call()


def test_p8_no_mutation():
    names = ("S2", "S3", "S6", "S11", "S6_BANDS", "HCPS")
    before = {n: copy.deepcopy(getattr(mp, n)) for n in names}
    f = mp.fit()
    f[0]["sa_deg"] = 99
    f[0]["bands"][0]["s6_pct"] = 0
    r = mp.make(8, 12)
    r["s6"][0]["values"][0][1] = 0
    r["s2"][0]["pct"] = 0
    mp.make(4, 0)
    assert mp.fit()[0]["sa_deg"] == pytest.approx(2.262841, abs=TOL)
    assert mp.fit()[0]["bands"][0]["s6_pct"] == 69
    assert mp.make(8, 12)["s6"][0]["values"][0][1] == 32
    assert mp.make(8, 12)["s2"][0]["pct"] == 53.91
    for n in names:
        assert getattr(mp, n) == before[n]
