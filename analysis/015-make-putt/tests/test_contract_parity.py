"""Runs the page's parity check (site/make-putt/tests/parity.mjs) under node and checks the
fixture's coverage and results/. See CONTRACT.md, "JS port and parity".
The gate runs with node installed, so a missing node or a missing script fails rather than skips."""

import csv
import json
import os
import shutil
import subprocess

import makeputt as mp

HERE = os.path.dirname(os.path.abspath(__file__))
PKG = os.path.dirname(HERE)
REPO = os.path.normpath(os.path.join(PKG, "..", ".."))
SCRIPT = os.path.join(REPO, "site", "make-putt", "tests", "parity.mjs")
FIXTURE = os.path.join(REPO, "site", "make-putt", "tests", "parity_fixture.json")
PUBLISHED = os.path.join(PKG, "results", "published.json")
FIT_CSV = os.path.join(PKG, "results", "fit.csv")
CURVES_CSV = os.path.join(PKG, "results", "curves.csv")
CASES = os.path.join(REPO, "eval", "make-putt", "cases.json")


def test_js_matches_python():
    node = shutil.which("node")
    assert node, "node is required for the parity check"
    assert os.path.exists(SCRIPT), SCRIPT
    r = subprocess.run([node, SCRIPT], cwd=REPO, capture_output=True, text=True, timeout=600)
    assert r.returncode == 0, r.stdout[-2000:] + r.stderr[-2000:]


def test_fixture_covers_the_box():
    with open(FIXTURE) as fh:
        fx = json.load(fh)
    mk = fx["make"]
    assert len(mk) >= 200
    args = [x["args"] for x in mk]
    fts = {a["ft"] for a in args}
    hcps = {a["hcp"] for a in args}
    assert {2, 14, 40, 3, 4, 5, 6, 9, 10, 15, 25} <= fts
    assert any(5 < f < 6 for f in fts) and any(f != int(f) for f in fts)
    assert {0, 20, 21, 36} <= hcps and any(h != int(h) for h in hcps)
    assert {x["result"]["state"] for x in mk} == {"model", "past_data", "hcp_no_source"}
    assert len(fx["p1"]) >= 50
    assert [x["hcp"] for x in fx["fit"]] == list(mp.HCPS)
    assert {x["args"]["hcp"] for x in fx["half"]} == {None, *mp.HCPS}


def test_published_covers_every_scenario():
    with open(PUBLISHED) as fh:
        pub = json.load(fh)
    with open(CASES) as fh:
        cases = json.load(fh)
    missing = [c["id"] for c in cases if c["id"] not in pub.get("scenarios", {})]
    assert not missing, missing
    assert "default" in pub


def test_results_tables():
    with open(FIT_CSV) as fh:
        rows = list(csv.DictReader(fh))
    f = mp.fit()
    assert [int(r["hcp"]) for r in rows] == list(mp.HCPS)
    for r, x in zip(rows, f):
        assert abs(float(r["sa_deg"]) - x["sa_deg"]) < 1e-9
        assert abs(float(r["rms_pts"]) - x["rms_pts"]) < 1e-6
    with open(CURVES_CSV) as fh:
        cv = list(csv.DictReader(fh))
    assert [float(r["ft"]) for r in cv] == [2 + i / 2 for i in range(77)]
    for r in cv:
        ft = float(r["ft"])
        assert abs(float(r["tour_pct"]) - mp.make(ft, 0)["tour_pct"]) < 1e-6
        for h in range(21):
            cell = r["hcp_%d" % h]
            if ft > 14:
                assert cell == ""
            else:
                assert abs(float(cell) - mp.make(ft, h)["hcp_pct"]) < 1e-6
