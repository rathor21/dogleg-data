"""Runs the page's parity check (site/strokes-benchmark/tests/parity.mjs) under node.
See CONTRACT.md, "JS port and parity". The gate runs with node installed, so a
missing node or a missing script fails rather than skips."""

import json
import os
import shutil
import subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.normpath(os.path.join(HERE, "..", "..", ".."))
SCRIPT = os.path.join(REPO, "site", "strokes-benchmark", "tests", "parity.mjs")
FIXTURE = os.path.join(REPO, "site", "strokes-benchmark", "tests", "parity_fixture.json")


def test_js_matches_python():
    node = shutil.which("node")
    assert node, "node is required for the parity check"
    assert os.path.exists(SCRIPT), SCRIPT
    r = subprocess.run([node, SCRIPT], cwd=REPO, capture_output=True, text=True, timeout=600)
    assert r.returncode == 0, r.stdout[-2000:] + r.stderr[-2000:]


def test_fixture_covers_the_grid():
    with open(FIXTURE) as fh:
        fx = json.load(fh)
    stats = ("gir_pct", "putts", "up_down_pct", "driver_yd", "three_putt_pct", "fairway_pct", "doubles")
    have = {(b["stat"], b["handicap"]) for b in fx["benchmark"]}
    assert have >= {(s, k / 2) for s in stats for k in range(61)}
    per_cat = {}
    for row in fx["category_handicap"]:
        per_cat[row["category"]] = per_cat.get(row["category"], 0) + 1
    assert set(per_cat) == {"off_the_tee", "approach", "around_green", "putting"}
    assert min(per_cat.values()) >= 40
    pairs = {(g["handicap"], g["target"]) for g in fx["gap_split"]}
    assert pairs >= {(h, t) for h in range(31) for t in range(h)}
    assert len(fx["strokes_to_target"]) >= 30
