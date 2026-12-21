"""Runs the page's parity check (site/aim-sandbox/tests/parity.mjs) under node.
See CONTRACT.md, "JS port and parity". The gate runs with node installed, so a
missing node or a missing script fails rather than skips."""

import json
import os
import shutil
import subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.normpath(os.path.join(HERE, "..", "..", ".."))
SCRIPT = os.path.join(REPO, "site", "aim-sandbox", "tests", "parity.mjs")
FIXTURE = os.path.join(REPO, "site", "aim-sandbox", "tests", "parity_fixture.json")


def test_js_matches_python():
    node = shutil.which("node")
    assert node, "node is required for the parity check"
    assert os.path.exists(SCRIPT), SCRIPT
    r = subprocess.run([node, SCRIPT], cwd=REPO, capture_output=True, text=True, timeout=900)
    assert r.returncode == 0, r.stdout[-2000:] + r.stderr[-2000:]


def test_fixture_covers_the_grid():
    with open(FIXTURE) as fh:
        fx = json.load(fh)
    have = {(r["handicap"], r["distance_yd"], r["ratio"]) for r in fx["dispersion"]}
    assert have >= {(h, d, r) for h in range(31) for d in range(60, 221, 10) for r in (2.0, 2.5, 3.5)}
    assert {r["handicap"] for r in fx["up_and_down"]} >= {k / 2 for k in range(61)}
    assert len(fx["expected_putts"]) >= 300
    assert len(fx["region_at"]) >= 500
    assert {r["preset"] for r in fx["region_at"]} >= {"water-right-pin-right", "water-left-pin-left", "bunker-short-pin-front", "long-narrow-water-short", "open-green"}
    ev = fx["evaluate"]
    assert len(ev) >= 60
    assert {r["n_grid"] for r in ev} >= {41, 121}
    assert any(r.get("override") for r in ev) and any(r.get("water_extra") for r in ev)
    assert any(r.get("hole") for r in ev), "at least one custom hole with three hazards"
    best = fx["best_aim"]
    assert {(r["preset"], r["handicap"], r["distance_yd"]) for r in best} >= {
        (p, h, d) for p in ("water-right-pin-right", "water-left-pin-left", "bunker-short-pin-front", "long-narrow-water-short", "open-green")
        for h in (0, 10, 18, 28) for d in (90, 150)}
