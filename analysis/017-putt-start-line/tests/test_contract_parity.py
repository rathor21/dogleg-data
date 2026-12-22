"""Runs the page's parity check (site/putt-start-line/tests/parity.mjs) under node and checks the
fixture's coverage and results/. See CONTRACT.md, "JS port and parity".
The gate runs with node installed, so a missing node or a missing script fails rather than skips."""

import csv
import json
import os
import shutil
import subprocess

import startline as sl

HERE = os.path.dirname(os.path.abspath(__file__))
PKG = os.path.dirname(HERE)
REPO = os.path.normpath(os.path.join(PKG, "..", ".."))
SCRIPT = os.path.join(REPO, "site", "putt-start-line", "tests", "parity.mjs")
FIXTURE = os.path.join(REPO, "site", "putt-start-line", "tests", "parity_fixture.json")
RESULTS = os.path.join(PKG, "results")
CASES = os.path.join(REPO, "eval", "putt-start-line", "cases.json")
CURVES_015 = os.path.join(REPO, "analysis", "015-make-putt", "results", "curves.csv")
KEYS = ("tour", "elite", "hcp10", "amateur")


def test_js_matches_python():
    node = shutil.which("node")
    assert node, "node is required for the parity check"
    assert os.path.exists(SCRIPT), SCRIPT
    r = subprocess.run([node, SCRIPT], cwd=REPO, capture_output=True, text=True, timeout=600)
    assert r.returncode == 0, r.stdout[-2000:] + r.stderr[-2000:]


def test_fixture_covers_the_box():
    with open(FIXTURE) as fh:
        fx = json.load(fh)
    mk = fx["make"]
    assert len(mk) >= 400
    args = [x["args"] for x in mk]
    ds = {a["d"] for a in args}
    assert {0.5, 0.6096, 1, 2, 3, 3.048, 4, 6, 6.096} <= ds
    listed = {0.5, 0.6096, 1, 2, 3, 3.048, 4, 6, 6.096}
    on_ft = lambda d: abs(d / 0.3048 - round(d / 0.3048)) < 1e-9
    on_m = lambda d: abs(d * 10 - round(d * 10)) < 1e-9
    assert any(on_ft(d) and not on_m(d) and d not in listed for d in ds)
    assert any(on_m(d) and not on_ft(d) and d not in listed for d in ds)
    assert {-3, -1, 0, 0.1, 1, 3} <= {a["face"] for a in args}
    assert {-5, -2, 0, 2, 5} <= {a["path"] for a in args}
    assert {0.2, 0.39, 0.59, 0.81, 0.87, 2.0} <= {a["sd"] for a in args}
    assert {a["speed"] for a in args} == {"dying", "firm"}
    assert {x["result"]["side"] for x in mk} == {"right", "left", "centre"}
    assert {x["result"]["drops"] for x in mk} == {True, False}
    tx = fx["text"]
    for fn in ("deg_text", "pct_text", "miss_text"):
        assert sum(1 for t in tx if t["fn"] == fn) >= 20, fn
    assert {t["args"][1] for t in tx if t["fn"] == "miss_text"} == {"m", "ft"}
    results = {t["result"] for t in tx}
    assert {"straight", "more than 99 in 100", "fewer than 1 in 100"} <= results


def test_published_covers_every_scenario():
    with open(os.path.join(RESULTS, "published.json")) as fh:
        pub = json.load(fh)
    with open(CASES) as fh:
        cases = json.load(fh)
    missing = [c["id"] for c in cases if c["id"] not in pub.get("scenarios", {})]
    assert not missing, missing
    assert "default" in pub


def test_results_grid():
    with open(os.path.join(RESULTS, "grid.csv")) as fh:
        rows = list(csv.DictReader(fh))
    assert [round(float(r["d_m"]), 6) for r in rows] == [round(0.5 + 0.1 * i, 6) for i in range(56)]
    for r in rows:
        d = float(r["d_m"])
        for key, sd, _ in sl.PRESETS:
            for speed in ("dying", "firm"):
                want = sl.p_make(d, 0, sd, speed)
                assert abs(float(r["%s_%s" % (key, speed)]) - want) <= 1e-9 * max(want, 1e-300), (d, key, speed)


def test_results_ladder():
    with open(os.path.join(RESULTS, "ladder.csv")) as fh:
        rows = list(csv.DictReader(fh))
    got = [(r["unit"], float(r["len"])) for r in rows]
    assert got == [("m", x) for x in sl.LADDER_M] + [("ft", x) for x in sl.LADDER_FT]
    for r in rows:
        d = float(r["len"]) * (0.3048 if r["unit"] == "ft" else 1)
        assert abs(float(r["tol_dying"]) / sl.tol_deg(d, "dying") - 1) < 1e-9
        assert abs(float(r["tol_firm"]) / sl.tol_deg(d, "firm") - 1) < 1e-9


def test_results_checks_copy_015():
    with open(CURVES_015) as fh:
        src = [r for r in csv.DictReader(fh) if float(r["ft"]) <= 20]
    with open(os.path.join(RESULTS, "checks.csv")) as fh:
        rows = list(csv.DictReader(fh))
    assert [float(r["ft"]) for r in rows] == [float(r["ft"]) for r in src]
    for a, b in zip(rows, src):
        assert abs(float(a["m"]) - float(a["ft"]) * 0.3048) < 1e-9
        assert float(a["tour_pct"]) == float(b["tour_pct"])
        assert (a["hcp_15"] == "") == (b["hcp_15"] == "")
        if b["hcp_15"]:
            assert float(a["hcp_15"]) == float(b["hcp_15"])
