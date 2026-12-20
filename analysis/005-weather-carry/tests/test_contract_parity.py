"""Runs the page's parity check (site/weather-carry/tests/parity.mjs) under node.
See CONTRACT.md, "JS port and parity". The gate runs with node installed, so a
missing node or a missing script fails rather than skips."""

import json
import os
import shutil
import subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.normpath(os.path.join(HERE, "..", "..", ".."))
SCRIPT = os.path.join(REPO, "site", "weather-carry", "tests", "parity.mjs")
FIXTURE = os.path.join(REPO, "site", "weather-carry", "tests", "parity_fixture.json")


def test_fixture_covers_the_grid():
    with open(FIXTURE) as fh:
        fx = json.load(fh)
    cases = fx["cases"] if isinstance(fx, dict) else fx
    players = {c["player"] for c in cases}
    clubs = {c["club"] for c in cases}
    conds = {json.dumps(c.get("conditions"), sort_keys=True) for c in cases}
    assert players >= {"pga", "lpga", "amateur"}
    assert len(clubs) >= 12
    assert len(conds) >= 6
    assert any("altimeter_inhg" in (c.get("conditions") or {}) and c["conditions"]["altimeter_inhg"] for c in cases)
    assert any("station_pa" in (c.get("conditions") or {}) and c["conditions"]["station_pa"] for c in cases)


def test_js_matches_python():
    node = shutil.which("node")
    assert node, "node is required for the parity check"
    assert os.path.exists(SCRIPT), SCRIPT
    r = subprocess.run([node, SCRIPT], cwd=REPO, capture_output=True, text=True, timeout=600)
    assert r.returncode == 0, r.stdout[-2000:] + r.stderr[-2000:]
