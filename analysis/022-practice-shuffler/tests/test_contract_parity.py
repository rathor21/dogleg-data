"""Runs the page's parity check (site/practice-shuffler/tests/parity.mjs) under node and checks the
fixture's coverage and results/. See CONTRACT.md, "JS port and parity".
The gate runs with node installed, so a missing node or a missing script fails rather than skips."""

import csv
import json
import os
import shutil
import subprocess

import shuffler as sh

HERE = os.path.dirname(os.path.abspath(__file__))
PKG = os.path.dirname(HERE)
REPO = os.path.normpath(os.path.join(PKG, "..", ".."))
SCRIPT = os.path.join(REPO, "site", "practice-shuffler", "tests", "parity.mjs")
FIXTURE = os.path.join(REPO, "site", "practice-shuffler", "tests", "parity_fixture.json")
RESULTS = os.path.join(PKG, "results")
CASES = os.path.join(REPO, "eval", "practice-shuffler", "cases.json")


def test_js_matches_python():
    node = shutil.which("node")
    assert node, "node is required for the parity check"
    assert os.path.exists(SCRIPT), SCRIPT
    r = subprocess.run([node, SCRIPT], cwd=REPO, capture_output=True, text=True, timeout=900)
    assert r.returncode == 0, r.stdout[-2000:] + r.stderr[-2000:]


def _fixture():
    with open(FIXTURE) as fh:
        return json.load(fh)


def _sess(a):
    return sh.session(a["balls"], tuple(a["clubs"]), a["targets"], a["level"], a["order"], a["seed"])


def _same(x, y):
    return [list(s) for s in x] == [list(s) for s in y]


def test_fixture_covers_session():
    fx = _fixture()["session"]
    seen = {(a["balls"], tuple(a["clubs"]), a["targets"], a["level"], a["order"], a["seed"]) for a in (x["args"] for x in fx)}
    d = tuple(sh.DEFAULT_CLUBS)
    for b in range(10, 201, 5):
        for o in ("mixed", "shuffled"):
            assert (b, d, 2, "mid", o, 1) in seen, (b, o)
    for t in (1, 2, 3):
        for lv in sh.LEVELS:
            for o in sh.ORDERS:
                for seed in range(1, 6):
                    assert (50, d, t, lv, o, seed) in seen, (t, lv, o, seed)
    other = [x for x in fx if tuple(x["args"]["clubs"]) != d]
    assert len(other) >= 100
    assert {len(x["args"]["clubs"]) for x in other} == set(range(1, 9))
    assert any(x["args"]["seed"] == 4294967295 for x in fx)
    for x in fx:
        assert _same(x["result"], _sess(x["args"])), x["args"]


def test_fixture_covers_scorecard_next_runs():
    fx = _fixture()
    for key in ("scorecard", "next_shot", "runs"):
        assert len(fx[key]) >= 50, key
    for x in fx["scorecard"]:
        assert x["result"] == sh.scorecard(_sess(x["args"]["session"]), x["args"]["results"])
    for x in fx["next_shot"]:
        assert x["result"] == sh.next_shot(_sess(x["args"]["session"]), x["args"]["results"])
    assert any(x["result"].startswith("Done:") for x in fx["next_shot"])
    for x in fx["runs"]:
        assert x["result"] == sh.runs(_sess(x["args"]["session"]))


def test_fixture_covers_url():
    fx = _fixture()["url"]
    assert len(fx) >= 60
    qs = [x["args"]["qs"] for x in fx]
    assert "" in qs
    for key in ("b=", "c=", "t=", "l=", "o=", "s=", "r="):
        assert any(key in q for q in qs), key
    assert any("%" in q for q in qs) and any("+" in q for q in qs)
    assert any(q.count("b=") >= 2 for q in qs), "a duplicate key"
    for x in fx:
        r = sh.state_from_url(x["args"]["qs"])
        assert x["result"] == dict(r, clubs=list(r["clubs"])), x["args"]["qs"]


def test_published_covers_every_scenario():
    with open(os.path.join(RESULTS, "published.json")) as fh:
        pub = json.load(fh)
    with open(CASES) as fh:
        cases = json.load(fh)
    missing = [c["id"] for c in cases if c["id"] not in pub.get("scenarios", {})]
    assert not missing, missing
    assert "default" in pub


def test_results_research():
    with open(os.path.join(RESULTS, "research.csv")) as fh:
        rows = {r["key"]: r for r in csv.DictReader(fh)}
    for k in ("all", "applied", "lab", "transfer_applied"):
        v = sh.RESEARCH[k]
        r = rows[k]
        assert (float(r["smd"]), float(r["low"]), float(r["high"]), r["source"]) == (v["smd"], v["low"], v["high"], v["source"])
    assert rows["all"]["studies"] == "54" and rows["applied"]["studies"] == "24"


def test_results_rules():
    with open(os.path.join(RESULTS, "rules.csv")) as fh:
        rows = list(csv.DictReader(fh))
    assert [(r["level"], int(r["max_run"]), r["default_order"], int(r["good_shot_pct"]), r["source"]) for r in rows] == [
        ("high", 5, "mixed", 70, "S18"), ("mid", 3, "mixed", 70, "S18"), ("low", 3, "shuffled", 70, "S18")]


def test_results_presets():
    with open(os.path.join(RESULTS, "presets.csv")) as fh:
        rows = list(csv.DictReader(fh))
    assert [int(r["balls"]) for r in rows] == [25, 50, 100] and all(r["source"] == "S21" for r in rows)
