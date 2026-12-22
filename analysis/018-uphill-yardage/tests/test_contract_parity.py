"""Runs the page's parity check (site/uphill-yardage/tests/parity.mjs) under node and checks the fixture's
coverage and results/. See CONTRACT.md, "JS port and parity".
The gate runs with node installed, so a missing node or a missing script fails rather than skips."""

import csv
import json
import os
import shutil
import subprocess

import pytest

import elevation as el

HERE = os.path.dirname(os.path.abspath(__file__))
PKG = os.path.dirname(HERE)
REPO = os.path.normpath(os.path.join(PKG, "..", ".."))
SCRIPT = os.path.join(REPO, "site", "uphill-yardage", "tests", "parity.mjs")
FIXTURE = os.path.join(REPO, "site", "uphill-yardage", "tests", "parity_fixture.json")
RESULTS = os.path.join(PKG, "results")
CASES = os.path.join(REPO, "eval", "uphill-yardage", "cases.json")
LO, HI = 45 / 0.9144, 275 / 0.9144


def test_js_matches_python():
    node = shutil.which("node")
    assert node, "node is required for the parity check"
    assert os.path.exists(SCRIPT), SCRIPT
    r = subprocess.run([node, SCRIPT], cwd=REPO, capture_output=True, text=True, timeout=900)
    assert r.returncode == 0, r.stdout[-2000:] + r.stderr[-2000:]


def _fixture():
    with open(FIXTURE) as fh:
        return json.load(fh)


def test_fixture_covers_carry():
    fx = _fixture()["carry"]
    got = {(x["args"]["club"], x["args"]["player"]) for x in fx}
    want = {(c, p) for p in el.PLAYERS for c in el.clubs(p)}
    assert want <= got
    hs = {round(x["args"]["h_yd"], 9) for x in fx}
    for h in (-100 / 3, -30, -20, -10, -5, 0, 5, 10, 20, 30, 100 / 3):
        assert round(h, 9) in hs, h
    assert any(x["result"] is None for x in fx)
    for p in el.PLAYERS:
        for c in el.clubs(p):
            pk = el.peak_yd(c, p)
            mine = {round(x["args"]["h_yd"], 6) for x in fx if x["args"]["club"] == c and x["args"]["player"] == p}
            for h in (pk - 1, pk + 1):
                if -100 / 3 <= h <= 100 / 3:
                    assert round(h, 6) in mine, (c, p, h)


def test_fixture_covers_shot():
    fx = _fixture()["shot"]
    assert len(fx) >= 300
    args = [x["args"] for x in fx]
    ds = {round(a["d_yd"], 9) for a in args}
    for d in (LO, 50, 100, 150, 200, 250, 300, HI):
        assert round(d, 9) in ds, d
    assert {a["player"] for a in args} == set(el.PLAYERS)
    on_ft = lambda h: abs(h * 3 - round(h * 3)) < 1e-9
    on_m = lambda h: abs(h * 0.9144 - round(h * 0.9144)) < 1e-9
    assert any(on_ft(a["h_yd"]) and not on_m(a["h_yd"]) for a in args)
    assert any(on_m(a["h_yd"]) and not on_ft(a["h_yd"]) for a in args)
    assert any(a["h_yd"] == 0 for a in args)
    res = [x["result"] for x in fx]
    assert any(r["club"] is not None for r in res)
    assert any(r["beyond"] for r in res)
    assert any(not r["reach"] for r in res)


def test_fixture_covers_texts():
    tx = _fixture()["text"]
    for fn in ("dist_text", "change_text", "height_text"):
        mine = [t for t in tx if t["fn"] == fn]
        assert len(mine) >= 20, fn
        assert {t["args"][1] for t in mine} == {"yd", "m"}, fn
    results = {t["result"] for t in tx}
    assert "level" in results and "0 yd" in results
    assert any(r.startswith("+") for r in results) and any(r.startswith("\u2212") for r in results)


def test_published_covers_every_scenario():
    with open(os.path.join(RESULTS, "published.json")) as fh:
        pub = json.load(fh)
    with open(CASES) as fh:
        cases = json.load(fh)
    missing = [c["id"] for c in cases if c["id"] not in pub.get("scenarios", {})]
    assert not missing, missing
    assert "default" in pub


def test_results_table():
    with open(os.path.join(RESULTS, "table.csv")) as fh:
        rows = list(csv.DictReader(fh))
    assert [(r["player"], r["club"]) for r in rows] == [(p, c) for p in el.PLAYERS for c in el.clubs(p)]
    cols = ["h_m30", "h_m20", "h_m10", "h_p10", "h_p20", "h_p30"]
    for r in rows:
        assert float(r["flat_yd"]) == pytest.approx(el.carry_to(r["club"], r["player"], 0), rel=1e-9)
        assert float(r["peak_yd"]) == pytest.approx(el.peak_yd(r["club"], r["player"]), rel=1e-9)
        for col, h in zip(cols, el.TABLE_H_YD):
            want = el.change_yd(r["club"], r["player"], h)
            if want is None:
                assert r[col] == "", (r["player"], r["club"], col)
            else:
                assert float(r[col]) == pytest.approx(want, rel=1e-9), (r["player"], r["club"], col)


def test_results_thumbs():
    with open(os.path.join(RESULTS, "thumbs.csv")) as fh:
        rows = list(csv.DictReader(fh))
    src = {r["source"]: r for r in rows if r["kind"] == "source"}
    assert set(src) == {"S7", "S8", "S9"}
    assert float(src["S7"]["per_yd"]) == pytest.approx(0.83, abs=0.005)
    assert float(src["S9"]["per_yd"]) == pytest.approx(0.89, abs=0.005)
    assert float(src["S8"]["per_yd"]) == pytest.approx(1.0, abs=1e-9)
    assert any(r["kind"] == "forum" and r["source"] == "S15" for r in rows)
