"""Contract tests for shuffler.py: reference values R1 to R9, session values M1 to M12, rules P1 to P8.
See CONTRACT.md. Written by the evaluator; the builder must not edit them.

The shuffle order is the builder's choice. These tests check the rules every order must keep, and pin
everything that has one right answer: the counts, the blocked order, the mixed start, the scorecard,
the headline text and the URL state."""

import copy
import itertools
from collections import Counter

import pytest

import shuffler as sh

ALL_CLUBS = ("driver", "3w", "5w", "hy", "3i", "4i", "5i", "6i", "7i", "8i", "9i", "pw", "gw", "sw", "lw",
             "chip", "pitch", "putt1", "putt2", "putt3")
DEFAULT = ("driver", "7i", "pw", "pitch")
TGT = {1: ("centre",), 2: ("left", "right"), 3: ("left", "centre", "right")}


def split(n, k):
    return [n // k + (1 if i < n % k else 0) for i in range(k)]


def canon(clubs):
    return [c for c in ALL_CLUBS if c in clubs]


def expected_counts(balls, clubs, targets):
    shots = [(c, t) for t in TGT[targets] for c in canon(clubs)]
    return list(zip(shots, split(balls, len(shots))))


def group_of(clubs):
    return (lambda s: s[0]) if len(clubs) >= 2 else (lambda s: tuple(s))


def group_keys(clubs, targets):
    cl = canon(clubs)
    return cl if len(cl) >= 2 else [(cl[0], t) for t in TGT[targets]]


def expected_blocked(balls, clubs, targets):
    n = dict(expected_counts(balls, clubs, targets))
    return [(c, t) for c in canon(clubs) for t in TGT[targets] for _ in range(n[(c, t)])]


def expected_start_runs(balls, clubs, targets, level):
    """The mixed start as (group, run length) pairs: round robin over the groups, runs of at most max_run."""
    m = {"high": 5, "mid": 3, "low": 3}[level]
    gk = group_keys(clubs, targets)
    q = dict(zip(gk, split(balls // 5, len(gk))))
    out = []
    while any(q.values()):
        for g in gk:
            if q[g]:
                n = min(m, q[g])
                q[g] -= n
                out.append((g, n))
    return out


def group_runs(seq, gof):
    out = []
    for s in seq:
        g = gof(s)
        if out and out[-1][0] == g:
            out[-1][1] += 1
        else:
            out.append([g, 1])
    return [tuple(x) for x in out]


def check_rules(balls, clubs, targets, level, order, seed):
    """Every rule in CONTRACT.md 'Session rules'. Returns the session as a list of tuples."""
    s = [tuple(x) for x in sh.session(balls, clubs, targets, level, order, seed)]
    assert len(s) == balls
    assert Counter(s) == Counter({k: v for k, v in expected_counts(balls, clubs, targets) if v})
    gk = group_keys(clubs, targets)
    gof = group_of(canon(clubs))
    order = order or {"high": "mixed", "mid": "mixed", "low": "shuffled"}[level]
    if order == "blocked" or len(gk) == 1:
        assert s == expected_blocked(balls, clubs, targets)
        return s
    if order == "shuffled":
        assert all(gof(a) != gof(b) for a, b in zip(s, s[1:])), "same group twice in a row"
        return s
    B = balls // 5
    start, tail = s[:B], s[B:]
    assert group_runs(start, gof) == expected_start_runs(balls, clubs, targets, level)
    assert gof(tail[0]) != gof(start[-1]), "repeat at the end of the start"
    assert all(gof(a) != gof(b) for a, b in zip(tail, tail[1:])), "same group twice in a row in the tail"
    m = {"high": 5, "mid": 3, "low": 3}[level]
    assert max(n for _, n in group_runs(s, gof)) <= m
    return s


# ---------------------------------------------------------------- constants (R1 to R4)

def test_constants():
    assert tuple(sh.BALLS) == (10, 200) and sh.BALL_STEP == 5
    assert tuple(sh.BALL_PRESETS) == (25, 50, 100)
    assert tuple(k for k, _ in sh.CLUBS) == ALL_CLUBS
    assert dict(sh.CLUBS)["7i"] == "7-iron" and dict(sh.CLUBS)["pitch"] == "50 yd pitch" and dict(sh.CLUBS)["pw"] == "PW"
    assert sh.MAX_CLUBS == 8
    assert {k: tuple(v) for k, v in sh.TARGETS.items()} == TGT
    assert sh.TARGET_LABEL == {"left": "left flag", "centre": "centre flag", "right": "right flag"}
    assert tuple(sh.LEVELS) == ("high", "mid", "low") and tuple(sh.ORDERS) == ("blocked", "mixed", "shuffled")
    assert (sh.DEFAULT_BALLS, tuple(sh.DEFAULT_CLUBS), sh.DEFAULT_TARGETS, sh.DEFAULT_LEVEL) == (50, DEFAULT, 2, "mid")
    assert tuple(sh.SEED_RANGE) == (1, 4294967295)


def test_r1_max_run_s18():
    assert [sh.max_run(lv) for lv in ("high", "mid", "low")] == [5, 3, 3]
    assert sh.GOOD_SHOT_PCT == 70


def test_r2_default_order():
    assert [sh.default_order(lv) for lv in ("high", "mid", "low")] == ["mixed", "mixed", "shuffled"]


def test_r3_research_values():
    r = sh.RESEARCH
    assert r["all"] == {"smd": 0.63, "low": 0.33, "high": 0.93, "studies": 54, "people": 2068, "source": "S1"}
    assert r["applied"] == {"smd": 0.23, "low": -0.16, "high": 0.62, "studies": 24, "people": 858, "source": "S2"}
    assert r["lab"] == {"smd": 0.92, "low": 0.48, "high": 1.36, "studies": 30, "people": 1210, "source": "S2"}
    assert r["transfer_applied"] == {"smd": 0.37, "low": -0.02, "high": 0.69, "source": "S5"}
    assert r["golf_trials"] == {"trials": 5, "task": "putting", "source": "S6"}
    assert r["putting_72h"] == {"random_cm": 34.72, "blocked_cm": 45.85, "d": 1.18, "source": "S11"}


def test_r4_default_seed():
    assert sh.default_seed(2026, 12, 22) == 20261222
    assert sh.default_seed(2027, 1, 5) == 20270105


# ---------------------------------------------------------------- session values (M1 to M12)

def test_m1_default_counts():
    assert [((c, t), n) for (c, t), n in sh.shot_counts(50, DEFAULT, 2)] == [
        (("driver", "left"), 7), (("7i", "left"), 7), (("pw", "left"), 6), (("pitch", "left"), 6),
        (("driver", "right"), 6), (("7i", "right"), 6), (("pw", "right"), 6), (("pitch", "right"), 6)]


def test_m2_counts_balance_clubs():
    c = Counter()
    for (club, _), n in sh.shot_counts(10, ("driver", "7i"), 3):
        c[club] += n
    assert c == {"driver": 5, "7i": 5}


def test_m3_club_order_is_canonical():
    assert sh.shot_counts(20, ("pitch", "driver"), 1) == sh.shot_counts(20, ("driver", "pitch"), 1)
    assert [tuple(x) for x in sh.session(20, ("pitch", "driver"), 1, "mid", "blocked")] == \
        [("driver", "centre")] * 10 + [("pitch", "centre")] * 10


def test_m4_blocked_default():
    s = [tuple(x) for x in sh.session(50, DEFAULT, 2, "mid", "blocked", 1)]
    assert s == [("driver", "left")] * 7 + [("driver", "right")] * 6 + [("7i", "left")] * 7 + [("7i", "right")] * 6 + \
        [("pw", "left")] * 6 + [("pw", "right")] * 6 + [("pitch", "left")] * 6 + [("pitch", "right")] * 6


def test_m5_blocked_ignores_seed():
    a = sh.session(50, DEFAULT, 2, "mid", "blocked", 1)
    assert all(sh.session(50, DEFAULT, 2, "mid", "blocked", k) == a for k in (2, 77, 4294967295))


def test_m6_mixed_default_start():
    s = check_rules(50, DEFAULT, 2, "mid", "mixed", 20261222)
    assert [c for c, _ in s[:10]] == ["driver"] * 3 + ["7i"] * 3 + ["pw"] * 2 + ["pitch"] * 2


def test_m7_mixed_high_start():
    s = check_rules(100, ("driver", "7i"), 1, "high", "mixed", 5)
    assert [c for c, _ in s[:20]] == ["driver"] * 5 + ["7i"] * 5 + ["driver"] * 5 + ["7i"] * 5


def test_m8_one_club_rotates_targets():
    s = check_rules(30, ("7i",), 3, "mid", "shuffled", 3)
    assert all(a != b for a, b in zip(s, s[1:]))
    assert Counter(t for _, t in s) == {"left": 10, "centre": 10, "right": 10}


def test_m9_one_shot_is_blocked():
    for o in ("blocked", "mixed", "shuffled"):
        assert [tuple(x) for x in sh.session(25, ("putt2",), 1, "low", o, 9)] == [("putt2", "centre")] * 25


def test_m10_scorecard():
    s = sh.session(50, DEFAULT, 2, "mid", "blocked", 1)
    card = sh.scorecard(s, "hhmhhmhhhm")
    assert card["hits"] == 7 and card["attempts"] == 10 and card["pct"] == 70
    assert card["rows"] == [{"club": "driver", "hits": 7, "attempts": 10, "pct": 70},
                            {"club": "7i", "hits": 0, "attempts": 0, "pct": None},
                            {"club": "pw", "hits": 0, "attempts": 0, "pct": None},
                            {"club": "pitch", "hits": 0, "attempts": 0, "pct": None}]
    assert sh.scorecard(s, "")["pct"] is None and sh.scorecard(s, "")["attempts"] == 0
    assert sh.scorecard(sh.session(10, ("driver", "7i"), 1, "mid", "blocked"), "hhhhhhmmmm")["rows"][0]["pct"] == 100
    assert sh.scorecard(sh.session(15, ("driver",), 1, "mid", "blocked"), "hhm")["pct"] == 67
    assert sh.scorecard(sh.session(200, ("driver",), 1, "mid", "blocked"), "h" + "m" * 7)["pct"] == 13


def test_m11_next_shot():
    s = sh.session(50, DEFAULT, 2, "mid", "blocked", 1)
    assert sh.next_shot(s, "") == "Ball 1 of 50: Driver, left flag"
    assert sh.next_shot(s, "h" * 6) == "Ball 7 of 50: Driver, left flag"
    assert sh.next_shot(s, "h" * 7) == "Ball 8 of 50: Driver, right flag"
    assert sh.next_shot(s, "h" * 13) == "Ball 14 of 50: 7-iron, left flag"
    assert sh.next_shot(s, "h" * 30 + "m" * 20) == "Done: 30 of 50 hits"
    one = sh.session(10, ("pitch",), 1, "mid", "blocked")
    assert sh.next_shot(one, "m") == "Ball 2 of 10: 50 yd pitch, centre flag"


def test_m12_runs():
    s = sh.session(20, ("driver", "pw"), 2, "mid", "blocked")
    assert sh.runs(s) == [{"club": "driver", "first": 1, "last": 10}, {"club": "pw", "first": 11, "last": 20}]
    s = [tuple(x) for x in sh.session(50, DEFAULT, 2, "mid", "mixed", 4)]
    r = sh.runs(s)
    assert r[:4] == [{"club": "driver", "first": 1, "last": 3}, {"club": "7i", "first": 4, "last": 6},
                     {"club": "pw", "first": 7, "last": 8}, {"club": "pitch", "first": 9, "last": 10}]
    assert sum(x["last"] - x["first"] + 1 for x in r) == 50
    assert all(x["club"] != y["club"] for x, y in zip(r, r[1:]))


# ---------------------------------------------------------------- rules (P1 to P8)

GRID_CLUBS = [("driver",), ("putt1",), ("driver", "7i"), ("7i", "pitch", "putt3"), DEFAULT,
              ("3w", "hy", "5i", "9i", "sw"), ALL_CLUBS[:8], ALL_CLUBS[12:]]


@pytest.mark.parametrize("clubs", GRID_CLUBS)
def test_p1_to_p4_rules_on_a_grid(clubs):
    for balls in (10, 15, 25, 45, 50, 55, 100, 195, 200):
        for targets in (1, 2, 3):
            for level in ("high", "mid", "low"):
                for order in ("blocked", "mixed", "shuffled", None):
                    for seed in (1, 20261222, 4294967295):
                        check_rules(balls, clubs, targets, level, order, seed)


def test_p5_same_inputs_same_list():
    for o in ("mixed", "shuffled"):
        assert sh.session(50, DEFAULT, 2, "mid", o, 42) == sh.session(50, DEFAULT, 2, "mid", o, 42)


def test_p6_seed_changes_the_list():
    for o in ("mixed", "shuffled"):
        lists = {tuple(map(tuple, sh.session(50, DEFAULT, 2, "mid", o, k))) for k in range(1, 21)}
        assert len(lists) >= 10, o


def test_p7_order_keeps_counts():
    for seed in (1, 8, 300):
        a = Counter(map(tuple, sh.session(50, DEFAULT, 2, "mid", "blocked", seed)))
        for o in ("mixed", "shuffled"):
            assert Counter(map(tuple, sh.session(50, DEFAULT, 2, "mid", o, seed))) == a


BAD_SESSION = [
    dict(balls=5), dict(balls=205), dict(balls=52), dict(balls=50.0), dict(balls=True), dict(balls="50"),
    dict(clubs=()), dict(clubs=ALL_CLUBS[:9]), dict(clubs=("driver", "driver")), dict(clubs=("putter",)),
    dict(clubs="driver"), dict(targets=0), dict(targets=4), dict(targets=2.0), dict(level="scratch"),
    dict(order="random"), dict(seed=0), dict(seed=4294967296), dict(seed=1.5), dict(seed=True), dict(seed="7"),
]


@pytest.mark.parametrize("bad", BAD_SESSION)
def test_p8_value_errors(bad):
    args = dict(balls=50, clubs=DEFAULT, targets=2, level="mid", order="mixed", seed=1)
    args.update(bad)
    with pytest.raises(ValueError):
        sh.session(**args)


def test_p8_bad_results_and_levels():
    s = sh.session(10, ("driver", "7i"), 1, "mid", "blocked")
    for bad in ("x", "H", "hm m", "h" * 11, None, 3):
        with pytest.raises(ValueError):
            sh.scorecard(s, bad)
        with pytest.raises(ValueError):
            sh.next_shot(s, bad)
    for fn in (sh.max_run, sh.default_order):
        with pytest.raises(ValueError):
            fn("pro")


def test_p8_no_mutation():
    before = copy.deepcopy((sh.CLUBS, sh.TARGETS, sh.DEFAULT_CLUBS, sh.RESEARCH, sh.BALL_PRESETS))
    clubs = list(DEFAULT)
    s = sh.session(50, clubs, 2, "mid", "mixed", 3)
    sh.scorecard(s, "hm")
    sh.next_shot(s, "hm")
    sh.runs(s)
    sh.state_from_url("c=pw,driver&r=hh")
    assert clubs == list(DEFAULT)
    assert copy.deepcopy((sh.CLUBS, sh.TARGETS, sh.DEFAULT_CLUBS, sh.RESEARCH, sh.BALL_PRESETS)) == before


# ---------------------------------------------------------------- URL state

D = {"balls": 50, "clubs": DEFAULT, "targets": 2, "level": "mid", "order": "mixed", "seed": None, "results": ""}


def st(qs):
    s = sh.state_from_url(qs)
    s["clubs"] = tuple(s["clubs"])
    return s


URLS = [
    ("", {}),
    ("b=100", {"balls": 100}),
    ("b=0100", {"balls": 100}),
    ("b=52", {}), ("b=5", {}), ("b=205", {}), ("b=50.0", {}), ("b=-50", {}), ("b=", {}), ("b=abc", {}),
    ("c=7i", {"clubs": ("7i",)}),
    ("c=pw,driver", {"clubs": ("driver", "pw")}),
    ("c=pw%2Cdriver", {"clubs": ("driver", "pw")}),
    ("c=driver,putter", {}), ("c=", {}), ("c=driver,driver", {}),
    ("c=" + ",".join(ALL_CLUBS[:9]), {}),
    ("c=" + ",".join(ALL_CLUBS[:8]), {"clubs": ALL_CLUBS[:8]}),
    ("t=3", {"targets": 3}), ("t=0", {}), ("t=4", {}), ("t=1.0", {}),
    ("l=high", {"level": "high", "order": "mixed"}),
    ("l=low", {"level": "low", "order": "shuffled"}),
    ("l=low&o=blocked", {"level": "low", "order": "blocked"}),
    ("l=pro", {}), ("o=random", {}), ("o=shuffled", {"order": "shuffled"}),
    ("s=42", {"seed": 42}), ("s=0042", {"seed": 42}), ("s=0", {}), ("s=4294967296", {}), ("s=4294967295", {"seed": 4294967295}),
    ("s=1e3", {}), ("s=+5", {}), ("s=%35", {"seed": 5}),
    ("r=hhm", {"results": "hhm"}), ("r=hhx", {}), ("r=HH", {}),
    ("b=10&r=" + "h" * 10, {"balls": 10, "results": "h" * 10}),
    ("b=10&r=" + "h" * 11, {"balls": 10}),
    ("r=" + "h" * 51, {}),
    ("b=25&b=100", {"balls": 25}),
    ("c=7i&c=pw", {"clubs": ("7i",)}),
    ("b=abc&c=pw&t=9&l=low&o=x&s=7", {"clubs": ("pw",), "level": "low", "order": "shuffled", "seed": 7}),
]


@pytest.mark.parametrize("qs,diff", URLS)
def test_state_from_url(qs, diff):
    exp = dict(D)
    exp.update(diff)
    assert st(qs) == exp


def test_state_feeds_session():
    for qs, _ in URLS:
        s = sh.state_from_url(qs)
        sess = sh.session(s["balls"], s["clubs"], s["targets"], s["level"], s["order"], s["seed"] or 20261222)
        sh.scorecard(sess, s["results"])
        sh.next_shot(sess, s["results"])


def test_state_never_raises():
    for qs in ("%", "%%", "&&&", "=", "b", "c=,,,", "r=%68%68", "s=" + "9" * 40, "\u00e9=1", "b=1" + "0" * 400):
        sh.state_from_url(qs)
