"""Runs the page's parity check (site/putting-speed/tests/parity.mjs) under node and checks the
fixture's coverage and results/. See CONTRACT.md, "JS port and parity".
The gate runs with node installed, so a missing node or a missing script fails rather than skips."""

import csv
import json
import os
import shutil
import subprocess

import putt

HERE = os.path.dirname(os.path.abspath(__file__))
PKG = os.path.dirname(HERE)
REPO = os.path.normpath(os.path.join(PKG, "..", ".."))
SCRIPT = os.path.join(REPO, "site", "putting-speed", "tests", "parity.mjs")
FIXTURE = os.path.join(REPO, "site", "putting-speed", "tests", "parity_fixture.json")
PUBLISHED = os.path.join(PKG, "results", "published.json")
GRID = os.path.join(PKG, "results", "grid.csv")
CASES = os.path.join(REPO, "eval", "putting-speed", "cases.json")


def test_js_matches_python():
    node = shutil.which("node")
    assert node, "node is required for the parity check"
    assert os.path.exists(SCRIPT), SCRIPT
    r = subprocess.run([node, SCRIPT], cwd=REPO, capture_output=True, text=True, timeout=600)
    assert r.returncode == 0, r.stdout[-2000:] + r.stderr[-2000:]


def test_fixture_covers_the_box():
    with open(FIXTURE) as fh:
        fx = json.load(fh)
    pl = fx["plan"]
    assert len(pl) >= 200
    args = [x["args"] for x in pl]
    assert {6, 14} <= {a["stimp"] for a in args}
    assert {0.3048, 18.288} <= {a["length_m"] for a in args}
    assert {-10, 10} <= {a.get("slope_pct", 0) for a in args}
    assert {0, 2.4384} <= {a["roll_m"] for a in args}
    assert {0, putt.RH} <= {a.get("offset_m", 0) for a in args}
    assert sum(x["result"]["status"] == "no_stop" for x in pl) >= 10
    ew = fx["effective_width"]
    assert len(ew) >= 20 and any(x["args"]["v"] == 1.63 for x in ew)
    assert min(x["args"]["v"] for x in ew) == 0 and max(x["args"]["v"] for x in ew) >= 2
    rp = fx["roll_past"]
    assert len(rp) >= 50 and any(x["result"] is not None and x["result"] < 0 for x in rp)


def test_published_covers_every_scenario():
    with open(PUBLISHED) as fh:
        pub = json.load(fh)
    with open(CASES) as fh:
        cases = json.load(fh)
    missing = [c["id"] for c in cases if c["id"] not in pub.get("scenarios", {})]
    assert not missing, missing
    assert "default" in pub


def test_grid_table():
    with open(GRID) as fh:
        rows = list(csv.DictReader(fh))
    got = {(float(r["stimp"]), float(r["length_ft"]), float(r["slope_pct"]), int(float(r["roll_in"]))) for r in rows}
    want = {(6 + 0.5 * i, float(d), float(p), r) for i in range(17) for d in (3, 5, 10, 20, 30, 40, 60)
            for p in range(-10, 11, 2) for r in putt.LADDER_IN}
    assert want <= got
    for col in ("launch_speed", "hole_speed", "effective_width_m", "status"):
        assert col in rows[0], col
