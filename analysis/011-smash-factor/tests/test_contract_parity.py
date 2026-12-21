"""Runs the page's parity check (site/smash-factor/tests/parity.mjs) under node and checks the
fixture's coverage and results/. See CONTRACT.md, "JS port and parity".
The gate runs with node installed, so a missing node or a missing script fails rather than skips."""

import csv
import json
import os
import shutil
import subprocess

import presets

HERE = os.path.dirname(os.path.abspath(__file__))
PKG = os.path.dirname(HERE)
REPO = os.path.normpath(os.path.join(PKG, "..", ".."))
SCRIPT = os.path.join(REPO, "site", "smash-factor", "tests", "parity.mjs")
FIXTURE = os.path.join(REPO, "site", "smash-factor", "tests", "parity_fixture.json")
PUBLISHED = os.path.join(PKG, "results", "published.json")
RUNGS = os.path.join(PKG, "results", "rungs.csv")
CASES = os.path.join(REPO, "eval", "smash-factor", "cases.json")


def test_js_matches_python():
    node = shutil.which("node")
    assert node, "node is required for the parity check"
    assert os.path.exists(SCRIPT), SCRIPT
    r = subprocess.run([node, SCRIPT], cwd=REPO, capture_output=True, text=True, timeout=600)
    assert r.returncode == 0, r.stdout[-2000:] + r.stderr[-2000:]


def test_fixture_covers_the_grid():
    with open(FIXTURE) as fh:
        fx = json.load(fh)
    pr = fx["price"]
    assert len(pr) >= 150
    args = [x["args"] for x in pr]
    assert {a["club"] for a in args} == set(presets.CLUBS)
    assert {a.get("group", "men") for a in args} == {"men", "women"}
    assert {60, 130} <= {a["club_speed"] for a in args}
    sm = [a["ball_speed"] / a["club_speed"] for a in args]
    assert min(sm) <= 1.02 and max(sm) >= 1.58
    on_rung = {1.49, 1.45, 1.44, 1.43, 1.46, 1.41}
    assert any(round(a["ball_speed"] / a["club_speed"], 9) in on_rung for a in args)
    sh = fx["shot"]
    assert len(sh) >= 100
    assert {x["args"]["club"] for x in sh} == set(presets.CLUBS)
    assert len(fx["strike_losses"]) == 6


def test_published_covers_every_scenario():
    with open(PUBLISHED) as fh:
        pub = json.load(fh)
    with open(CASES) as fh:
        cases = json.load(fh)
    missing = [c["id"] for c in cases if c["id"] not in pub.get("scenarios", {})]
    assert not missing, missing
    assert "default" in pub


def test_rungs_table():
    with open(RUNGS) as fh:
        rows = list(csv.DictReader(fh))
    got = {(int(float(r["club_speed_mph"])), r["group"], r["club"], r["key"]) for r in rows}
    want = {(cs, g, "driver", k) for cs in range(60, 131, 5) for g, ks in
            (("men", ("scratch", "5", "10", "14.5", "bogey")), ("women", ("scratch", "5", "10", "15"))) for k in ks}
    assert want <= got
    tour = {(cs, c, k) for cs, _, c, k in got if k == "tour"}
    assert {(cs, c, "tour") for cs in range(60, 131, 5) for c in presets.CLUBS[1:]} <= tour
