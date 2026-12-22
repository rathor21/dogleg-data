"""Runs the page's parity check (site/tee-picker/tests/parity.mjs) under node and checks the
fixture's coverage and results/. See CONTRACT.md, "JS port and parity".
The gate runs with node installed, so a missing node or a missing script fails rather than skips."""

import csv
import json
import os
import shutil
import subprocess

import tees

HERE = os.path.dirname(os.path.abspath(__file__))
PKG = os.path.dirname(HERE)
REPO = os.path.normpath(os.path.join(PKG, "..", ".."))
SCRIPT = os.path.join(REPO, "site", "tee-picker", "tests", "parity.mjs")
FIXTURE = os.path.join(REPO, "site", "tee-picker", "tests", "parity_fixture.json")
PUBLISHED = os.path.join(PKG, "results", "published.json")
BANDS = os.path.join(PKG, "results", "bands.csv")
CASES = os.path.join(REPO, "eval", "tee-picker", "cases.json")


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
    assert len(pl) >= 150
    drives = {x["args"]["drive"] for x in pl}
    assert {r[0] for r in tees.CHART} | {300} <= drives
    assert any(d not in {r[0] for r in tees.CHART} and d < 275 for d in drives)
    sizes = {len(x["args"]["sets"]) for x in pl}
    assert {1, tees.MAX_SETS} <= sizes
    assert any(any("par4" in s for s in x["args"]["sets"]) for x in pl)
    states = {r["approach"]["state"] for x in pl for r in x["result"]["sets"]}
    assert states == {"reach", "club", "beyond"}
    assert any(r["approach"]["partial"] for x in pl for r in x["result"]["sets"])
    assert any(x["result"]["band"]["clamped"] == "high" for x in pl)
    edge = [x for x in pl for s in x["args"]["sets"]
            if s["yards"] in (x["result"]["band"]["lo_yd"], x["result"]["band"]["hi_yd"])]
    assert edge, "no set sits on a band edge"
    assert len(fx["carry"]) >= 50
    cp = fx["compare"]
    assert len(cp) >= 30
    assert any(x["result"]["par_diff"] != 0 for x in cp) and any(x["args"]["index"] < 0 for x in cp)


def test_published_covers_every_scenario():
    with open(PUBLISHED) as fh:
        pub = json.load(fh)
    with open(CASES) as fh:
        cases = json.load(fh)
    missing = [c["id"] for c in cases if c["id"] not in pub.get("scenarios", {})]
    assert not missing, missing
    assert "default" in pub


def test_bands_table():
    with open(BANDS) as fh:
        rows = list(csv.DictReader(fh))
    got = {float(r["drive_yd"]) for r in rows}
    assert {float(d) for d in range(100, 301, 5)} <= got
    for col in ("lo_yd", "hi_yd", "exact", "pick", "back_left_yd", "back_club"):
        assert col in rows[0], col
    for r in rows:
        b = tees.band(float(r["drive_yd"]))
        assert abs(float(r["lo_yd"]) - b["lo_yd"]) < 1e-6 and abs(float(r["hi_yd"]) - b["hi_yd"]) < 1e-6
