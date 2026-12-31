"""023 done contract: the browser port agrees with Python, and results/ backs the page. Written by the evaluator."""

import csv
import json
import os
import shutil
import subprocess

import pytest

import greens as g

PKG = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
REPO = os.path.abspath(os.path.join(PKG, "..", ".."))
SCRIPT = os.path.join(REPO, "site", "nine-greens", "tests", "parity.mjs")
FIXTURE = os.path.join(REPO, "site", "nine-greens", "tests", "parity_fixture.json")
RESULTS = os.path.join(PKG, "results")
CASES = os.path.join(REPO, "eval", "nine-greens", "cases.json")
SCORES = os.path.join(REPO, "workers", "scores", "test", "contract.test.mjs")


def run(*args):
    node = shutil.which("node")
    assert node, "node is required"
    r = subprocess.run([node, *args], cwd=REPO, capture_output=True, text=True, timeout=900)
    assert r.returncode == 0, r.stdout[-3000:] + r.stderr[-2000:]


def test_js_matches_python():
    assert os.path.exists(SCRIPT), SCRIPT
    run(SCRIPT)


def test_score_service():
    run("--test", SCORES)


def fixture():
    with open(FIXTURE) as fh:
        return json.load(fh)


def same(a, b):
    if isinstance(a, dict):
        return set(a) == set(b) and all(same(a[k], b[k]) for k in a)
    if isinstance(a, (list, tuple)):
        return len(a) == len(b) and all(same(x, y) for x, y in zip(a, b))
    if isinstance(a, float) or isinstance(b, float):
        return a == pytest.approx(b, abs=1e-9)
    return a == b


@pytest.mark.parametrize("fn,least", [
    ("expected_putts", 64), ("level", 400), ("famous_shift", 10), ("band_putts", 2), ("tile", 42), ("golfer", 42),
    ("result_line", 60), ("share_text", 40), ("famous_line", 4), ("share_link", 8), ("top_share", 20), ("rank_line", 20), ("arrows", 10),
    ("side_value", 10), ("plays_like_ft", 20), ("dot_speed", 20), ("grade", 60), ("count_in", 40), ("break_in", 20), ("side_word", 20), ("state_from_url", 60), ("rules_for", 10)])
def test_fixture_is_fresh_and_wide(fn, least):
    """Each row is {"args": [...], "result": ...}, the arguments in the Python order."""
    rows = fixture()[fn]
    assert len(rows) >= least
    for x in rows:
        args = x["args"]
        if fn == "level" and len(args) > 4 and isinstance(args[4], int):
            args = [*args[:4], g.rules_for("20991231", args[4])]
        assert same(x["result"], g.__dict__[fn](*args)), x


def test_fixture_rolls_on_shipped_ground():
    """Each row is {"nine", "mode", "hole", "v", "result": {"holed", "end", "off_green", "lie"}}; hole counts 0 to 8. "rules" is the key of a row, 1 when absent."""
    rows = fixture()["roll"]
    assert len(rows) >= 100
    assert {x["result"]["holed"] for x in rows} == {True, False}
    assert any(x["result"]["off_green"] for x in rows) and {x["mode"] for x in rows} == {"regular", "major"}
    assert {x.get("rules", 1) for x in rows} == {row["key"] for row in g.RULES}, "each row of rules has rolls to compare"
    nines = {}
    for x in rows:
        rule = g.rules_for("20991231", x.get("rules", 1))
        n = nines.setdefault(x["nine"], g.load_nine(os.path.join(REPO, "site", "nine-greens", "data", x["nine"] + ".json")))
        p = dict(n["holes"][x["hole"]], **n["holes"][x["hole"]]["putts"][x["mode"]])
        r = g.roll(p, p["ball"], x["v"], p["hole"], rule["stimp"][x["mode"]], rule["cup"][x["mode"]])
        assert same(x["result"], {k: r[k] for k in ("holed", "end", "off_green", "lie")}), x
    assert len(nines) >= 5


def test_fixture_reaches_every_row_of_rules():
    """The level under each row of rules is compared too: the fifth argument is the row itself or its key."""
    seen = {(x["args"][4] if isinstance(x["args"][4], int) else x["args"][4]["key"]) for x in fixture()["level"] if len(x["args"]) > 4}
    assert seen >= {row["key"] for row in g.RULES[1:]}


def rows(name):
    with open(os.path.join(RESULTS, name)) as fh:
        return list(csv.DictReader(fh))


def test_results_expected():
    r = {(x["mode"], x["who"]): float(x["putts"]) for x in rows("expected.csv")}
    assert len(r) == 64
    for (mode, who), v in r.items():
        assert v == pytest.approx(g.expected_putts(mode, who if who == "tour" else int(who)), abs=5e-4)


def test_results_levels():
    num = lambda s, to: to(s) if s else None
    r = rows("levels.csv")
    assert {(x["mode"], x["key"]) for x in r} == {(m, k) for m in g.LENGTHS for k in (
        "better", "tour", "plus", "scratch", "1-5", "6-10", "11-15", "16-20", "21-25", "26-30", "30+")}
    for x in r:
        v = g.level(x["mode"], int(x["putts"]), num(x["miss_ft"], float))
        assert (v["key"], v["number"], v["name"]) == (x["key"], num(x["number"], int), x["name"]), x


def test_results_count_beats_no_read():
    """Random putts on the shipped greens at Stimp 10. Every number the page prints on the count comes from here."""
    r = {(int(x["lo_ft"]), int(x["hi_ft"])): x for x in rows("count.csv")}
    assert set(r) == {(4, 8), (8, 14), (14, 22), (22, 35)}
    assert sum(int(x["putts"]) for x in r.values()) >= 500
    for x in r.values():
        assert int(x["putts"]) >= 80 and float(x["count_holed_pct"]) > float(x["straight_holed_pct"]), x


def test_results_daily():
    """The first putts on holes 1 to 8 of the regular nines: the 9th is a famous putt. A player who follows the count beats one who aims at the cup on each hole that breaks."""
    r = rows("daily.csv")
    assert [(int(x["hole"]), int(x["ft"])) for x in r] == list(enumerate(g.LENGTHS["regular"][:8], 1))
    assert all(int(x["count_holed"]) >= int(x["straight_holed"]) for x in r)
    assert sum(int(x["count_holed"]) for x in r) >= 0.45 * sum(int(x["putts"]) for x in r)


def test_results_nines():
    files = {f[:-5] for f in os.listdir(os.path.join(REPO, "site", "nine-greens", "data")) if not f.startswith("famous")} - {"days", "practice"}
    r = rows("nines.csv")
    assert {x["nine"] for x in r} == files and all(x["looked_at_by"] and x["date"] and x["note"] for x in r)


def test_published_covers_every_scenario():
    with open(os.path.join(RESULTS, "published.json")) as fh:
        pub = json.load(fh)
    with open(CASES) as fh:
        ids = [c["id"] for c in json.load(fh)]
    assert not [i for i in ids if i not in pub.get("scenarios", {})]
