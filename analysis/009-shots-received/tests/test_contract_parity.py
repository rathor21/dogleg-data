"""Runs the page's parity check (site/shots-received/tests/parity.mjs) under node and checks
the fixture's coverage and results/published.json. See CONTRACT.md, "JS port and parity".
The gate runs with node installed, so a missing node or a missing script fails rather than skips."""

import json
import os
import shutil
import subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
PKG = os.path.dirname(HERE)
REPO = os.path.normpath(os.path.join(PKG, "..", ".."))
SCRIPT = os.path.join(REPO, "site", "shots-received", "tests", "parity.mjs")
FIXTURE = os.path.join(REPO, "site", "shots-received", "tests", "parity_fixture.json")
PUBLISHED = os.path.join(PKG, "results", "published.json")
CASES = os.path.join(REPO, "eval", "shots-received", "cases.json")


def test_js_matches_python():
    node = shutil.which("node")
    assert node, "node is required for the parity check"
    assert os.path.exists(SCRIPT), SCRIPT
    r = subprocess.run([node, SCRIPT], cwd=REPO, capture_output=True, text=True, timeout=600)
    assert r.returncode == 0, r.stdout[-2000:] + r.stderr[-2000:]


def test_fixture_covers_the_grid():
    with open(FIXTURE) as fh:
        fx = json.load(fh)
    chs = fx["course_handicap"]
    assert len(chs) >= 400
    assert {c["holes"] for c in chs} == {9, 18}
    assert any(c["index"] < 0 for c in chs) and any(c["index"] > 30 for c in chs)
    assert {55, 155} <= {c["slope"] for c in chs}
    assert any(c["rating"] > c["par"] for c in chs) and any(c["rating"] < c["par"] for c in chs)
    phs = fx["playing_handicap"]
    allowances = {round(p["allowance"], 6) for p in phs}
    assert {0.95, 0.85, 0.9, 1.0} <= allowances and len(allowances) >= 9
    assert len({p["course_handicap"] for p in phs}) >= 60
    al = fx["allocate"]
    lists = {tuple(a["stroke_indexes"]) for a in al}
    assert sum(len(t) == 18 for t in lists) >= 3 and sum(len(t) == 9 for t in lists) >= 2
    assert any(list(t) != sorted(t) for t in lists)
    for t in lists:
        assert {a["playing_handicap"] for a in al if tuple(a["stroke_indexes"]) == t} >= set(range(-10, 61))
    ms = fx["match_strokes"]
    assert len(ms) >= 30
    assert any(min(m["ph_a"], m["ph_b"]) < 0 for m in ms)
    assert len(fx["net_scores"]) >= 10


def test_published_covers_every_scenario():
    with open(PUBLISHED) as fh:
        pub = json.load(fh)
    with open(CASES) as fh:
        cases = json.load(fh)
    missing = [c["id"] for c in cases if c["id"] not in pub.get("scenarios", {})]
    assert not missing, missing
    assert "default" in pub
