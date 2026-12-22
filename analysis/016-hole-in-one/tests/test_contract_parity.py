"""Runs the page's parity check (site/hole-in-one/tests/parity.mjs) under node and checks the
fixture's coverage and results/. See CONTRACT.md, "JS port and parity".
The gate runs with node installed, so a missing node or a missing script fails rather than skips."""

import csv
import json
import math
import os
import shutil
import subprocess

import ace

HERE = os.path.dirname(os.path.abspath(__file__))
PKG = os.path.dirname(HERE)
REPO = os.path.normpath(os.path.join(PKG, "..", ".."))
SCRIPT = os.path.join(REPO, "site", "hole-in-one", "tests", "parity.mjs")
FIXTURE = os.path.join(REPO, "site", "hole-in-one", "tests", "parity_fixture.json")
PUBLISHED = os.path.join(PKG, "results", "published.json")
GRID_CSV = os.path.join(PKG, "results", "grid.csv")
CASES = os.path.join(REPO, "eval", "hole-in-one", "cases.json")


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
    assert len(mk) >= 300
    args = [x["args"] for x in mk]
    yds = {a["yd"] for a in args}
    hcps = {a["hcp"] for a in args}
    assert {50, 80, 100, 112.5, 125, 150, 175, 200, 225, 240, 250, 300} <= yds
    assert any(y != int(y) and y != 112.5 for y in yds)
    assert {0, 25, 26, 36} <= hcps and any(h != int(h) for h in hcps)
    assert {8, 10, 13} <= {a["stimp"] for a in args}
    assert {x["result"]["state"] for x in mk} == {"model", "hcp_no_source", "length_no_source"}
    assert [x["args"]["stimp"] for x in fx["area"]] == [8 + i / 2 for i in range(11)]
    assert len(fx["ring"]) >= 10
    r3 = [x["args"]["n"] for x in fx["round3"]]
    assert len(r3) >= 20 and min(r3) <= 800 and max(r3) >= 100000
    assert any(ace.round3(n) >= 10 ** math.ceil(math.log10(n)) for n in r3)


def test_published_covers_every_scenario():
    with open(PUBLISHED) as fh:
        pub = json.load(fh)
    with open(CASES) as fh:
        cases = json.load(fh)
    missing = [c["id"] for c in cases if c["id"] not in pub.get("scenarios", {})]
    assert not missing, missing
    assert "default" in pub


def test_results_grid():
    with open(GRID_CSV) as fh:
        rows = list(csv.DictReader(fh))
    assert [float(r["yd"]) for r in rows] == [100 + 5 * i for i in range(31)]
    for r in rows:
        y = float(r["yd"])
        m = ace.make(y, 0)
        assert abs(float(r["tour_ft"]) - m["tour_ft"]) < 1e-6
        assert abs(float(r["tour_n"]) / m["tour_n"] - 1) < 1e-9
        for h in range(26):
            assert abs(float(r["hcp_%d_n" % h]) / ace.make(y, h)["hcp_n"] - 1) < 1e-9
