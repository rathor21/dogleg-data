"""Runs the page's parity check (site/swing-tempo/tests/parity.mjs) under node and checks the fixture's
coverage and results/. See CONTRACT.md, "JS port and parity".
The gate runs with node installed, so a missing node or a missing script fails rather than skips."""

import csv
import json
import os
import shutil
import subprocess

import pytest

import tempo as tp

HERE = os.path.dirname(os.path.abspath(__file__))
PKG = os.path.dirname(HERE)
REPO = os.path.normpath(os.path.join(PKG, "..", ".."))
SCRIPT = os.path.join(REPO, "site", "swing-tempo", "tests", "parity.mjs")
FIXTURE = os.path.join(REPO, "site", "swing-tempo", "tests", "parity_fixture.json")
RESULTS = os.path.join(PKG, "results")
CASES = os.path.join(REPO, "eval", "swing-tempo", "cases.json")
KEYS = ("18-6", "21-7", "24-8", "27-9", "30-10", "sam")


def test_js_matches_python():
    node = shutil.which("node")
    assert node, "node is required for the parity check"
    assert os.path.exists(SCRIPT), SCRIPT
    r = subprocess.run([node, SCRIPT], cwd=REPO, capture_output=True, text=True, timeout=900)
    assert r.returncode == 0, r.stdout[-2000:] + r.stderr[-2000:]


def _fixture():
    with open(FIXTURE) as fh:
        return json.load(fh)


def _ms(x):
    return round(x * 1000)


def test_fixture_covers_schedule():
    fx = _fixture()["schedule"]
    pairs = {(_ms(x["args"]["back_s"]), _ms(x["args"]["down_s"])) for x in fx}
    for key in KEYS:
        b, d = tp.preset_times(key)
        for p in (2, 4, 10):
            assert any(abs(x["args"]["back_s"] - b) < 1e-12 and abs(x["args"]["down_s"] - d) < 1e-12
                       and x["args"]["pause_s"] == p and x["args"]["reps"] >= 3 for x in fx), (key, p)
    assert len(pairs) >= 56
    bs = {b for b, _ in pairs}
    ds = {d for _, d in pairs}
    assert {400, 2000} <= bs and {150, 800} <= ds


def test_fixture_covers_beat():
    fx = _fixture()["beat"]
    assert len(fx) >= 36
    for key in KEYS:
        d = tp.preset_times(key)[1]
        assert any(abs(x["args"]["down_s"] - d) < 1e-12 for x in fx), key
    assert any(abs(60 / x["args"]["down_s"] % 1 - 0.5) < 1e-9 for x in fx), "a half-bpm tie"


def test_fixture_covers_locked_edit():
    fx = _fixture()["locked_edit"]
    assert len(fx) >= 200
    assert {x["args"]["which"] for x in fx} == {"back", "down"}
    res = [tuple(_ms(v) for v in x["result"]) for x in fx]
    assert any(b == 400 for b, _ in res) and any(b == 2000 for b, _ in res)
    assert any(d == 150 for _, d in res) and any(d == 800 for _, d in res)
    clamped = [x for x, (b, d) in zip(fx, res)
               if (x["args"]["which"] == "back" and _ms(x["args"]["value_s"]) != b)
               or (x["args"]["which"] == "down" and _ms(x["args"]["value_s"]) != d)]
    assert len(clamped) >= 4


def test_fixture_covers_texts():
    tx = _fixture()["text"]
    for fn in ("time_text", "ratio_text", "count_text"):
        assert len([t for t in tx if t["fn"] == fn]) >= 20, fn
    times = [t for t in tx if t["fn"] == "time_text"]
    assert any(abs(t["args"][0] * 100 % 1 - 0.5) < 1e-6 for t in times), "a half-hundredth tie"


def test_fixture_covers_url():
    fx = _fixture()["url"]
    assert len(fx) >= 40
    qs = [x["args"]["qs"] for x in fx]
    assert "" in qs
    for key in ("m=", "t=", "b=", "d=", "l=", "p=", "s="):
        assert any(key in q for q in qs), key
    assert any("m=putt" in q and "t=24-8" in q for q in qs)
    assert any("b=" in q and "d=" not in q for q in qs)


def test_published_covers_every_scenario():
    with open(os.path.join(RESULTS, "published.json")) as fh:
        pub = json.load(fh)
    with open(CASES) as fh:
        cases = json.load(fh)
    missing = [c["id"] for c in cases if c["id"] not in pub.get("scenarios", {})]
    assert not missing, missing
    assert "default" in pub


def test_results_presets():
    with open(os.path.join(RESULTS, "presets.csv")) as fh:
        rows = list(csv.DictReader(fh))
    assert [r["key"] for r in rows] == list(KEYS)
    for r in rows:
        b, d = tp.preset_times(r["key"])
        assert float(r["back_s"]) == pytest.approx(b, abs=1e-9) and float(r["down_s"]) == pytest.approx(d, abs=1e-9)
        assert float(r["ratio"]) == pytest.approx(b / d, abs=1e-9)
        assert float(r["bpm"]) == pytest.approx(60 / d, abs=1e-6)
    assert rows[-1]["mode"] == "putt" and rows[-1]["source"] == "S15" and rows[-1]["back_frames"] == ""


def test_results_points():
    with open(os.path.join(RESULTS, "points.csv")) as fh:
        rows = list(csv.DictReader(fh))
    by_src = {}
    for r in rows:
        by_src.setdefault(r["source"], []).append(r)
    assert len(by_src.get("S4", [])) == 6 and all(r["kind"] == "one_golfer" for r in by_src["S4"])
    assert len(by_src.get("S10", [])) == 2 and all(r["kind"] == "group_mean" for r in by_src["S10"])
    assert {"S7", "S11", "S15"} <= set(by_src)
    s10 = sorted((float(r["back_s"]), float(r["down_s"])) for r in by_src["S10"])
    assert s10 == [(0.80, 0.29), (1.04, 0.34)]
    s7 = by_src["S7"][0]
    assert float(s7["back_s"]) == pytest.approx(0.847) and s7["down_s"] == ""
    assert (float(s7["down_lo_s"]), float(s7["down_hi_s"])) == (pytest.approx(0.233), pytest.approx(0.296))
    assert float(s7["ratio"]) == pytest.approx(3.2) and s7["ratio_basis"] == "stated"
    s15 = by_src["S15"][0]
    assert (float(s15["back_s"]), float(s15["down_s"]), float(s15["ratio"])) == (
        pytest.approx(0.670), pytest.approx(0.317), pytest.approx(2.1))
    assert "S9" not in by_src


def test_results_ratios():
    with open(os.path.join(RESULTS, "ratios.csv")) as fh:
        rows = list(csv.DictReader(fh))
    srcs = [r["source"] for r in rows]
    for s in ("S1", "S7", "S8", "S9", "S11", "S15"):
        assert s in srcs, s
    s9 = [r for r in rows if r["source"] == "S9"][0]
    assert s9["verified"] == "no" and (float(s9["lo"]), float(s9["hi"])) == (3.7, 3.9)
    assert all(r["verified"] == "yes" for r in rows if r["source"] != "S9")
    assert len([r for r in rows if r["source"] == "S11"]) == 2
