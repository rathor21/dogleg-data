"""Runs the page's parity check (site/drop-options/tests/parity.mjs) under node and checks the fixture's
coverage and results/. See CONTRACT.md, "JS port and parity".
The gate runs with node installed, so a missing node or a missing script fails rather than skips."""

import csv
import json
import os
import shutil
import subprocess

import relief as rf

HERE = os.path.dirname(os.path.abspath(__file__))
PKG = os.path.dirname(HERE)
REPO = os.path.normpath(os.path.join(PKG, "..", ".."))
SCRIPT = os.path.join(REPO, "site", "drop-options", "tests", "parity.mjs")
FIXTURE = os.path.join(REPO, "site", "drop-options", "tests", "parity_fixture.json")
RESULTS = os.path.join(PKG, "results")
CASES = os.path.join(REPO, "eval", "drop-options", "cases.json")
BASES = ("tour", 0, 5, 10, 15, 20, 25)


def test_js_matches_python():
    node = shutil.which("node")
    assert node, "node is required for the parity check"
    assert os.path.exists(SCRIPT), SCRIPT
    r = subprocess.run([node, SCRIPT], cwd=REPO, capture_output=True, text=True, timeout=900)
    assert r.returncode == 0, r.stdout[-2000:] + r.stderr[-2000:]


def _fixture():
    with open(FIXTURE) as fh:
        return json.load(fh)


def test_fixture_covers_tour_strokes():
    fx = _fixture()["tour_strokes"]
    seen = {(x["args"]["lie"], x["args"]["yd"]) for x in fx}
    for lie in rf.LIES:
        for yd in range(10, 601):
            assert (lie, yd) in seen, (lie, yd)


def test_fixture_covers_strokes():
    fx = _fixture()["strokes"]
    assert len(fx) >= 300
    assert {x["args"]["baseline"] for x in fx} == set(BASES)
    assert {x["args"]["lie"] for x in fx} == set(rf.LIES)


def test_fixture_covers_rank_and_headline():
    fx = _fixture()
    rk, hd = fx["rank"], fx["headline"]
    assert len(rk) >= len(rf.SITUATIONS) * len(BASES) + len(BASES) + 100
    for sit in rf.SITUATIONS:
        p = rf.PRESETS[sit]
        for b in BASES:
            for e5 in ((False, True) if sit == "lost" else (False,)):
                assert any(x["args"]["situation"] == sit and x["args"]["baseline"] == b and x["args"]["e5"] == e5
                           and x["args"]["ref_yd"] == p["ref"]
                           and {k: tuple(v) for k, v in x["args"]["spots"].items()} == {k: tuple(v) for k, v in p["spots"].items()}
                           for x in rk), (sit, b, e5)
    assert any(any(r["tied"] for r in x["result"]) for x in rk), "a tie"
    assert any(any(r["tee_fallback"] for r in x["result"]) for x in rk), "a tee under 100 yd"
    assert len(hd) == len(rk)
    assert any(x["result"]["gap"].startswith("Tied with") for x in hd)


def test_fixture_covers_metres():
    fx = _fixture()["metres"]
    for fn in ("yd_to_m", "m_to_yd"):
        assert len([x for x in fx if x["fn"] == fn]) >= 30, fn


def test_fixture_covers_url():
    fx = _fixture()["url"]
    assert len(fx) >= 50
    qs = [x["args"]["qs"] for x in fx]
    assert "" in qs
    for key in ("s=", "e=", "h=", "u=", "r=", "sd=", "line=", "lateral=", "line_in=", "lateral_in=", "line_out=", "e5="):
        assert any(key in q for q in qs), key
    assert any("%" in q for q in qs) and any("+" in q for q in qs)
    assert any(q.count("r=") >= 2 for q in qs), "a duplicate key"


def test_published_covers_every_scenario():
    with open(os.path.join(RESULTS, "published.json")) as fh:
        pub = json.load(fh)
    with open(CASES) as fh:
        cases = json.load(fh)
    missing = [c["id"] for c in cases if c["id"] not in pub.get("scenarios", {})]
    assert not missing, missing
    assert "default" in pub


def test_results_tour_table():
    with open(os.path.join(RESULTS, "tour_table.csv")) as fh:
        rows = list(csv.DictReader(fh))
    assert [int(r["yd"]) for r in rows] == [d for d, _ in rf.TOUR_TABLE["fairway"]]
    for r in rows:
        assert r["source"] == "S11"
        for lie in rf.LIES:
            if r[lie] == "":
                assert lie == "tee" and int(r["yd"]) < 100
            else:
                assert abs(float(r[lie]) - rf.tour_strokes(int(r["yd"]), lie)) < 1e-12


def test_results_tier_scale():
    with open(os.path.join(RESULTS, "tier_scale.csv")) as fh:
        rows = list(csv.DictReader(fh))
    assert [int(r["baseline"]) for r in rows] == [0, 5, 10, 15, 20, 25]
    for r in rows:
        assert abs(float(r["scale"]) - rf.TIER_SCALE[int(r["baseline"])]) < 1e-12
        assert abs(float(r["offset"]) - 0.20) < 1e-12
        assert "002-tee-shot-distance" in r["source"] and r["status"] == "MODELED"


def test_results_options():
    with open(os.path.join(RESULTS, "options.csv")) as fh:
        rows = list(csv.DictReader(fh))
    want = [(s, o["id"], o["rule"], o["penalty"]) for s in rf.SITUATIONS for o in rf.options(s, True)]
    assert [(r["situation"], r["id"], r["rule"], int(r["penalty"])) for r in rows] == want
    assert all(r["source"] and r["relief_size"] for r in rows)
