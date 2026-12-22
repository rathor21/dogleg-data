"""Runs the page's parity check (site/swing-speed/tests/parity.mjs) under node and checks the fixture's
coverage and results/. See CONTRACT.md, "JS port and parity".
The gate runs with node installed, so a missing node or a missing script fails rather than skips."""

import csv
import json
import os
import shutil
import subprocess

import speed as sp

HERE = os.path.dirname(os.path.abspath(__file__))
PKG = os.path.dirname(HERE)
REPO = os.path.normpath(os.path.join(PKG, "..", ".."))
SCRIPT = os.path.join(REPO, "site", "swing-speed", "tests", "parity.mjs")
FIXTURE = os.path.join(REPO, "site", "swing-speed", "tests", "parity_fixture.json")
RESULTS = os.path.join(PKG, "results")
CASES = os.path.join(REPO, "eval", "swing-speed", "cases.json")


def test_js_matches_python():
    node = shutil.which("node")
    assert node, "node is required for the parity check"
    assert os.path.exists(SCRIPT), SCRIPT
    r = subprocess.run([node, SCRIPT], cwd=REPO, capture_output=True, text=True, timeout=900)
    assert r.returncode == 0, r.stdout[-2000:] + r.stderr[-2000:]


def _fixture():
    with open(FIXTURE) as fh:
        return json.load(fh)


def test_fixture_covers_model():
    fx = _fixture()["model"]
    assert sorted(x["args"]["club_mph"] for x in fx) == list(range(75, 141))
    for x in fx:
        m = sp.model(x["args"]["club_mph"])
        assert abs(x["result"]["carry_yd"] - m["carry_yd"]) < 1e-9 and abs(x["result"]["total_yd"] - m["total_yd"]) < 1e-9


def test_fixture_covers_answer():
    fx = _fixture()["answer"]
    seen = {(a["speed"], a["gain"], round(a["smash"], 2), a["kind"], a["units"]) for a in (x["args"] for x in fx)}
    for v in range(75, 126):
        for g in range(1, 16):
            assert (v, g, 1.44, "club", "yd") in seen, (v, g)
    for _, _, cs, _, _ in sp.LADDER:
        if 75 <= cs <= 125:
            for g in sp.GAIN_PRESETS:
                for u in sp.UNITS:
                    assert (cs, g, 1.44, "club", u) in seen, (cs, g, u)
    balls = [x for x in fx if x["args"]["kind"] == "ball"]
    assert len(balls) >= 200
    sm = {round(x["args"]["smash"], 2) for x in balls}
    assert min(sm) <= 1.30 and max(sm) >= 1.52
    keys = set(sp.answer(94, 5))
    assert all(set(x["result"]) == keys for x in fx)
    assert any(x["result"]["strokes_round_tour"] is not None for x in fx)


def test_fixture_covers_convert():
    fx = _fixture()["convert"]
    for fn in ("ball_from_club", "club_from_ball"):
        assert len([x for x in fx if x["fn"] == fn]) >= 50, fn


def test_fixture_covers_url():
    fx = _fixture()["url"]
    assert len(fx) >= 50
    qs = [x["args"]["qs"] for x in fx]
    assert "" in qs
    for key in ("v=", "k=", "g=", "s=", "u="):
        assert any(key in q for q in qs), key
    assert any("%" in q for q in qs) and any("+" in q for q in qs)
    assert any(q.count("v=") >= 2 for q in qs), "a duplicate key"
    for x in fx:
        assert x["result"] == sp.state_from_url(x["args"]["qs"]), x["args"]["qs"]


def test_published_covers_every_scenario():
    with open(os.path.join(RESULTS, "published.json")) as fh:
        pub = json.load(fh)
    with open(CASES) as fh:
        cases = json.load(fh)
    missing = [c["id"] for c in cases if c["id"] not in pub.get("scenarios", {})]
    assert not missing, missing
    assert "default" in pub


def test_results_speed_table():
    with open(os.path.join(RESULTS, "speed_table.csv")) as fh:
        rows = list(csv.DictReader(fh))
    assert [int(r["club_mph"]) for r in rows] == list(range(75, 141))
    for r in rows:
        m = sp.model(int(r["club_mph"]))
        assert abs(float(r["carry_yd"]) - m["carry_yd"]) < 1e-9 and abs(float(r["total_yd"]) - m["total_yd"]) < 1e-9
        assert "004-ball-flight-laws" in r["source"] and r["status"] == "MODELED"


def test_results_ladder():
    with open(os.path.join(RESULTS, "ladder.csv")) as fh:
        rows = list(csv.DictReader(fh))
    assert [(r["key"], r["label"], int(r["club_mph"]), int(r["ball_mph"]), r["source"]) for r in rows] == [tuple(x) for x in sp.LADDER]


def test_results_strokes():
    with open(os.path.join(RESULTS, "strokes.csv")) as fh:
        rows = {r["kind"]: r for r in csv.DictReader(fh)}
    assert set(rows) == {"amateur", "tour"}
    for k, per in (("amateur", 0.0070), ("tour", 0.0050)):
        r = rows[k]
        assert abs(float(r["per_yd_hole"]) - per) < 1e-12 and int(r["drives"]) == 14
        assert abs(float(r["per_yd_round"]) - per * 14) < 1e-9 and r["source"] == "S16"
