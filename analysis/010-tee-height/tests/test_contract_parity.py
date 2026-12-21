"""Runs the page's parity check (site/tee-height/tests/parity.mjs) under node and checks the
fixture's coverage and results/. See CONTRACT.md, "JS port and parity".
The gate runs with node installed, so a missing node or a missing script fails rather than skips."""

import csv
import json
import os
import shutil
import subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
PKG = os.path.dirname(HERE)
REPO = os.path.normpath(os.path.join(PKG, "..", ".."))
SCRIPT = os.path.join(REPO, "site", "tee-height", "tests", "parity.mjs")
FIXTURE = os.path.join(REPO, "site", "tee-height", "tests", "parity_fixture.json")
PUBLISHED = os.path.join(PKG, "results", "published.json")
PER_INCH = os.path.join(PKG, "results", "per_inch.csv")
CASES = os.path.join(REPO, "eval", "tee-height", "cases.json")
SETS = {"men_p1_all", "men_p1_driver", "men_p2", "women_p2"}


def test_js_matches_python():
    node = shutil.which("node")
    assert node, "node is required for the parity check"
    assert os.path.exists(SCRIPT), SCRIPT
    r = subprocess.run([node, SCRIPT], cwd=REPO, capture_output=True, text=True, timeout=600)
    assert r.returncode == 0, r.stdout[-2000:] + r.stderr[-2000:]


def test_fixture_covers_the_grid():
    with open(FIXTURE) as fh:
        fx = json.load(fh)
    sh = fx["shift"]
    assert {x["set"] for x in sh} == SETS
    for s in SETS:
        pairs = {(x["usual_in"], x["new_in"]) for x in sh if x["set"] == s}
        assert len(pairs) >= 200, s
    hs = {x["usual_in"] for x in sh} | {x["new_in"] for x in sh}
    assert min(hs) <= 0.25 and max(hs) >= 2.5
    ts = fx["tee_shot"]
    assert len(ts) >= 150
    kw = [x["args"] for x in ts]
    assert {a.get("set", "men_p1_all") for a in kw} == SETS
    assert {a.get("levers", "both") for a in kw} == {"both", "strike", "attack", "none"}
    assert {60, 130} <= {a["club_speed"] for a in kw}
    assert {-5, 6} <= {a.get("attack") for a in kw}
    assert any(a.get("strike_up", 0) != 0 for a in kw)
    assert any(a["new_in"] < a["usual_in"] for a in kw) and any(a["new_in"] > a["usual_in"] for a in kw)
    rt = fx["rule_of_thumb"]
    fh_ = {x["face_height_mm"] for x in rt}
    assert len(fh_) >= 10 and min(fh_) <= 40 and max(fh_) >= 71.12


def test_published_covers_every_scenario():
    with open(PUBLISHED) as fh:
        pub = json.load(fh)
    with open(CASES) as fh:
        cases = json.load(fh)
    missing = [c["id"] for c in cases if c["id"] not in pub.get("scenarios", {})]
    assert not missing, missing
    assert "default" in pub


def test_per_inch_table():
    with open(PER_INCH) as fh:
        rows = list(csv.DictReader(fh))
    got = {(int(float(r["club_speed_mph"])), r["set"]) for r in rows}
    want = {(cs, s) for cs in range(60, 131, 5) for s in SETS}
    assert want <= got
