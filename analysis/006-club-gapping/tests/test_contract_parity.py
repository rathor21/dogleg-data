"""Runs the page's parity check (site/club-gapping/tests/parity.mjs) under node.
See CONTRACT.md, "JS port and parity". The gate runs with node installed, so a
missing node or a missing script fails rather than skips."""

import json
import os
import shutil
import subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.normpath(os.path.join(HERE, "..", "..", ".."))
SCRIPT = os.path.join(REPO, "site", "club-gapping", "tests", "parity.mjs")
FIXTURE = os.path.join(REPO, "site", "club-gapping", "tests", "parity_fixture.json")

def test_js_matches_python():
    node = shutil.which("node")
    assert node, "node is required for the parity check"
    assert os.path.exists(SCRIPT), SCRIPT
    r = subprocess.run([node, SCRIPT], cwd=REPO, capture_output=True, text=True, timeout=600)
    assert r.returncode == 0, r.stdout[-2000:] + r.stderr[-2000:]

def test_fixture_covers_the_grid():
    with open(FIXTURE) as fh:
        fx = json.load(fh)
    speeds = fx["driver_speed"]
    assert {(s["golfer"], s["handicap"]) for s in speeds} >= {(g, h) for g in ("men", "women") for h in range(31)}
    tables = fx["bag_table"]
    assert {t["driver_mph"] for t in tables} >= {60, 70, 79, 88, 94, 101, 110, 125}
    assert sum(1 for t in tables if t.get("clubs")) >= 4
