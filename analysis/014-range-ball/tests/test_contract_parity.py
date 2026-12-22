"""Runs the page's parity check (site/range-ball/tests/parity.mjs) under node and checks the
fixture's coverage and results/. See CONTRACT.md, "JS port and parity".
The gate runs with node installed, so a missing node or a missing script fails rather than skips."""

import csv
import json
import os
import shutil
import subprocess

import rangeball as rb

HERE = os.path.dirname(os.path.abspath(__file__))
PKG = os.path.dirname(HERE)
REPO = os.path.normpath(os.path.join(PKG, "..", ".."))
SCRIPT = os.path.join(REPO, "site", "range-ball", "tests", "parity.mjs")
FIXTURE = os.path.join(REPO, "site", "range-ball", "tests", "parity_fixture.json")
PUBLISHED = os.path.join(PKG, "results", "published.json")
TESTS_CSV = os.path.join(PKG, "results", "tests.csv")
FLIGHT_CSV = os.path.join(PKG, "results", "flight_check.csv")
CASES = os.path.join(REPO, "eval", "range-ball", "cases.json")


def test_js_matches_python():
    node = shutil.which("node")
    assert node, "node is required for the parity check"
    assert os.path.exists(SCRIPT), SCRIPT
    r = subprocess.run([node, SCRIPT], cwd=REPO, capture_output=True, text=True, timeout=600)
    assert r.returncode == 0, r.stdout[-2000:] + r.stderr[-2000:]


def test_fixture_covers_the_box():
    with open(FIXTURE) as fh:
        fx = json.load(fh)
    cv = fx["convert"]
    assert len(cv) >= 120
    args = [x["args"] for x in cv]
    assert {a["group"] for a in args} == set(rb.GROUPS)
    assert {a["ball"] for a in args} == set(rb.BALLS)
    assert {a["converts"] for a in args} == set(rb.CONVERTS)
    carries = {a["carry"] for a in args}
    assert {30, 320} <= carries and any(c != int(c) for c in carries)
    assert {x["result"]["state"] for x in cv} == {"band", "no_correction", "limited"}
    assert len(fx["flight"]) == len(rb.LAUNCH)
    assert {x["args"]["group"] for x in fx["speed"]} == set(rb.GROUPS)


def test_published_covers_every_scenario():
    with open(PUBLISHED) as fh:
        pub = json.load(fh)
    with open(CASES) as fh:
        cases = json.load(fh)
    missing = [c["id"] for c in cases if c["id"] not in pub.get("scenarios", {})]
    assert not missing, missing
    assert "default" in pub


def test_results_tables():
    with open(TESTS_CSV) as fh:
        rows = list(csv.DictReader(fh))
    assert [r["id"] for r in rows] == [t["id"] for t in rb.TESTS]
    for r in rows:
        t = next(t for t in rb.TESTS if t["id"] == r["id"])
        assert abs(float(r["ratio"]) - t["premium_yd"] / t["range_yd"]) < 1e-9
    with open(FLIGHT_CSV) as fh:
        fl = list(csv.DictReader(fh))
    assert len(fl) == len(rb.LAUNCH)
    for r, want in zip(fl, rb.flight_check()):
        assert abs(float(r["modeled_yd"]) - want["modeled_yd"]) < 0.01
        assert r["flagged"].lower() in ("true", "1") if want["flagged"] else r["flagged"].lower() in ("false", "0")
