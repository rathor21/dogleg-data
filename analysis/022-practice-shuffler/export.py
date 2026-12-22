"""Site export for tool 022, range session shuffler.

    python export.py

Writes:
  site/practice-shuffler/tests/parity_fixture.json
      session, scorecard, next_shot, runs and url rows per CONTRACT.md, plus share links, page views and bad inputs.
      tests/parity.mjs replays them against shuffler.js and view.js.
  analysis/022-practice-shuffler/results/published.json
      Every text the page prints from the model, the shot list included, for its default screen at seed 20261222
      ("default") and for each browser scenario in eval/practice-shuffler/cases.json ("scenarios", keyed by case id),
      worked through shuffler.py with page_view() below, which mirrors site/practice-shuffler/view.js.
  analysis/022-practice-shuffler/results/research.csv, golf.csv, rules.csv, presets.csv
      The research values, the golf putting figures, the level rules and the ball presets the page prints.

Deterministic: sorted keys, fixed row order.
"""

import csv
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import shuffler as S  # noqa: E402

REPO = os.path.normpath(os.path.join(HERE, "..", ".."))
FIXTURE_OUT = os.path.join(REPO, "site", "practice-shuffler", "tests", "parity_fixture.json")
RESULTS = os.path.join(HERE, "results")
CASES = os.path.join(REPO, "eval", "practice-shuffler", "cases.json")
DEFAULT_URL = f"s={S.default_seed(2026, 12, 22)}"

# ---------------------------------------------------------------- page texts, mirrors view.js


def _count(n, word):
    return f"{n} {word}{'' if n == 1 else 's'}"


def _cap1(s):
    return s[:1].upper() + s[1:]


def session_of(st):
    return S.session(st["balls"], st["clubs"], st["targets"], st["level"], st["order"], st["seed"])


def page_view(st):
    sess = session_of(st)
    n = st["balls"]
    one_club = len(st["clubs"]) == 1
    one_shot = one_club and st["targets"] == 1
    thing = "flag" if one_club else "club"
    lv = f"{st['level']} handicap"
    cap = S.max_run(st["level"])
    blocked = st["order"] == "blocked" or one_shot
    start = n // S.START_DIVISOR if not blocked and st["order"] == "mixed" else 0
    played = len(st["results"])
    done = played == n
    card = S.scorecard(sess, st["results"])
    clubs_text = ", ".join(S.CLUB_LABEL[c] for c in st["clubs"])

    longest = k = 0
    g = 1 if one_club else 0
    for i in range(n):
        k = k + 1 if i and sess[i][g] == sess[i - 1][g] else 1
        longest = max(longest, k)

    run_cap = f"the most in a row for a {lv} (S18)"
    s11 = "" if one_club else " (S11)"
    if one_shot:
        order_note = "One club at one flag gives the same list in every order. Add a club or a target to shuffle."
    elif st["order"] == "blocked":
        order_note = f"Each {thing} in turn, all its balls together: the order the studies compare against. " + (
            f"Runs of up to {longest} balls pass the S18 cap: {cap} is {run_cap}." if longest > cap
            else f"Here no run passes {cap} balls, {run_cap}.")
    elif st["order"] == "mixed":
        order_note = f"A blocked start of {start} balls, then no {thing} twice in a row{s11}. No run passes {cap} balls, {run_cap}."
    else:
        order_note = f"No {thing} twice in a row{s11}."
    if one_club and not one_shot and st["order"] != "blocked":
        order_note += " With one club, the flags rotate."

    def ball(i):
        state = ("hit" if st["results"][i] == "h" else "miss") if i < played else "next" if i == played else ""
        return {"n": i + 1, "flag": sess[i][1], "state": state}

    def part(title, note, a, b, is_start):
        out = []
        for r in S.runs(sess[a:b]):
            m = r["last"] - r["first"] + 1
            size = ""
            if blocked and not one_club:
                size = f"balls {r['first']} to {r['last']}" if m > 1 else f"ball {r['first']}"
            elif m > 1:
                size = f"{m} balls"
            out.append({"label": S.CLUB_LABEL[r["club"]], "size": size, "balls": [ball(a + r["first"] - 1 + j) for j in range(m)]})
        return {"title": title, "note": note, "start": is_start, "runs": out}

    if blocked:
        parts = [part(f"Blocked, {n} balls", "", 0, n, False)]
    elif start:
        parts = [part(f"Blocked start, {start} balls", "20% of the session: a design choice after S8", 0, start, True),
                 part(f"Shuffled, {n - start} balls", f"No {thing} twice in a row", start, n, False)]
    else:
        parts = [part(f"Shuffled, {n} balls", "", 0, n, False)]

    if not played:
        tally = "Play the shot, then tap Hit or Miss."
    elif done:
        tally = ", ".join(f"{S.CLUB_LABEL[r['club']]} {r['hits']} of {r['attempts']}" for r in card["rows"])
    else:
        tally = f"So far: {card['hits']} of {played} hits"

    def row(label, r):
        return {"label": label, "hits": str(r["hits"]), "balls": str(r["attempts"]),
                "pct": "" if r["pct"] is None else f"{r['pct']}%", "empty": "" if r["attempts"] else "no balls yet"}

    return {
        "headline": S.next_shot(sess, st["results"]),
        "head_top": "Done:" if done else f"Ball {played + 1} of {n}:",
        "head_club": f"{card['hits']} of {n}" if done else f"{S.CLUB_LABEL[sess[played][0]]},",
        "head_flag": "hits" if done else S.TARGET_LABEL[sess[played][1]],
        "done": done,
        "tally_note": "" if not played else "A range score is no proof of learning (S4)." if blocked
        else "Expect a lower range score in shuffled order (S4).",
        "tally": tally,
        "summary": f"{n} balls, {_count(len(st['clubs']), 'club')}, {_count(st['targets'], 'target')}, {lv}, {st['order']} order",
        "clubs_text": clubs_text,
        "clubs_count": f"{len(st['clubs'])} of 8",
        "strip_line": f"{n} balls, {lv}, {st['order']} order. {clubs_text}. {_cap1(_count(st['targets'], 'target'))} per club.",
        "order_note": order_note,
        "default_note": f"{_cap1(S.default_order(st['level']))} is the default for a {lv}, a design choice on weak evidence (S15, S16, S17).",
        "seed_text": f"Seed {st['seed']}",
        "parts": parts,
        "card": {"rows": [row(S.CLUB_LABEL[r["club"]], r) for r in card["rows"]], "total": row("Total", card)},
    }


# ---------------------------------------------------------------- parity fixture

def _lcg(seed):
    x = seed
    while True:
        x = (x * 1103515245 + 12345) % 2 ** 31
        yield x >> 8


def _args(balls, clubs, targets, level, order, seed):
    return {"balls": balls, "clubs": list(clubs), "targets": targets, "level": level, "order": order, "seed": seed}


_ALL = ",".join(S.CLUB_KEYS)
URL_CASES = [
    "", "?", "b=100", "b=0100", "b=10", "b=200", "b=52", "b=5", "b=205", "b=50.0", "b=-50", "b=", "b=abc", "b=1e2", "b=+50",
    "b=50+", "b=%31%30%30", "b=25&b=100", "b=x&b=100", "b=" + "9" * 40, "b=" + "0" * 30 + "75", "b=\uff15\uff10",
    "c=7i", "c=pw,driver", "c=pw%2Cdriver", "c=pw%2cdriver", "c=driver,putter", "c=", "c=driver,driver", "c=driver,", "c=,,,",
    "c=driver,+pw", "c=Driver", "c=" + ",".join(S.CLUB_KEYS[:8]), "c=" + ",".join(S.CLUB_KEYS[:9]), "c=" + _ALL,
    "c=putt3,putt1,chip", "c=7i&c=pw", "c=%37i",
    "t=1", "t=3", "t=0", "t=4", "t=1.0", "t=03", "t=", "t=%33",
    "l=high", "l=low", "l=pro", "l=LOW", "l=", "l=low&o=blocked", "l=%6Cow", "l=low&l=high",
    "o=shuffled", "o=blocked", "o=random", "o=", "o=mixed&l=low", "o=blocked+",
    "s=42", "s=0042", "s=0", "s=4294967295", "s=4294967296", "s=1e3", "s=+5", "s=%35", "s=-1", "s=", "s=" + "9" * 5000,
    "r=hhm", "r=hhx", "r=HH", "r=", "r=h+m", "r=%68%6d", "r=" + "h" * 50, "r=" + "h" * 51, "b=10&r=" + "h" * 10,
    "b=10&r=" + "h" * 11, "b=52&r=" + "m" * 50, "r=hh&b=100", "r=h&r=mm",
    "b=abc&c=pw&t=9&l=low&o=x&s=7", "%", "%%", "&&&", "=", "b", "c", "%zz=1", "r=%ff", "\u00e9=1", "x=1&y=2", "%62=100", "b=100;t=3",
]


def fixture():
    fx = {k: [] for k in ("session", "scorecard", "next_shot", "runs", "url", "links", "views", "errors")}
    todo = [_args(b, S.DEFAULT_CLUBS, 2, "mid", o, 1) for b in range(10, 201, 5) for o in ("mixed", "shuffled")]
    todo += [_args(50, S.DEFAULT_CLUBS, t, lv, o, s) for t in (1, 2, 3) for lv in S.LEVELS for o in S.ORDERS for s in range(1, 6)]
    todo += [_args(200, S.DEFAULT_CLUBS, 3, "high", "mixed", 4294967295), _args(50, S.DEFAULT_CLUBS, 2, "mid", None, 7)]
    rnd = _lcg(22)
    for i in range(144):  # other club sets, 1 to 8 clubs, every order in turn
        pool = list(S.CLUB_KEYS)
        clubs = [pool.pop(next(rnd) % len(pool)) for _ in range(i % 8 + 1)]
        todo.append(_args(10 + 5 * (next(rnd) % 39), clubs, 1 + next(rnd) % 3, S.LEVELS[next(rnd) % 3], S.ORDERS[(i // 8) % 3],
                          1 + next(rnd) * next(rnd) % 4294967295))
    for a in todo:
        fx["session"].append({"args": a, "result": S.session(**a)})

    for i in range(60):
        a = todo[(i * 7) % len(todo)]
        sess = S.session(**a)
        # none, one, some, all but one, all
        k = (0, 1, next(rnd) % a["balls"], a["balls"] - 1, a["balls"])[i % 5]
        r = "".join("hhm"[next(rnd) % 3] for _ in range(k))
        for key, fn in (("scorecard", S.scorecard), ("next_shot", S.next_shot)):
            fx[key].append({"args": {"session": a, "results": r}, "result": fn(sess, r)})
        fx["runs"].append({"args": {"session": a, "results": ""}, "result": S.runs(sess)})
        st = dict(a, clubs=[c for c in S.CLUB_KEYS if c in a["clubs"]], order=a["order"] or S.default_order(a["level"]), results=r)
        if i % 2 == 0 or k == a["balls"]:
            fx["views"].append({"args": {"qs": S.url_from_state(st)}, "result": page_view(st)})
    for q in URL_CASES:
        st = S.state_from_url(q)
        fx["url"].append({"args": {"qs": q}, "result": st})
        fx["links"].append({"args": {"qs": q}, "result": S.url_from_state(st)})

    ok = _args(50, S.DEFAULT_CLUBS, 2, "mid", "mixed", 1)
    bad = [{"balls": 5}, {"balls": 205}, {"balls": 52}, {"balls": 50.5}, {"balls": True}, {"balls": "50"}, {"clubs": []},
           {"clubs": list(S.CLUB_KEYS[:9])}, {"clubs": ["driver", "driver"]}, {"clubs": ["putter"]}, {"clubs": "driver"},
           {"targets": 0}, {"targets": 4}, {"targets": 1.5}, {"level": "scratch"}, {"order": "random"}, {"seed": 0},
           {"seed": 4294967296}, {"seed": 1.5}, {"seed": True}, {"seed": "7"}]
    for b in bad:
        a = {**ok, **b}
        try:
            S.session(**a)
        except ValueError:
            fx["errors"].append(a)
        else:
            raise AssertionError(f"{b} did not raise ValueError")
    return fx


# ---------------------------------------------------------------- published numbers

def published():
    with open(CASES) as fh:
        cases = json.load(fh)

    def entry(url):
        return {"url": url, "view": page_view(S.state_from_url(url))}

    return {
        "about": ("Generated by analysis/022-practice-shuffler/export.py: every text the range session shuffler prints "
                  "from the model, shot list included, for its default screen (seed 20261222) and each browser scenario "
                  "(keyed by case id), worked through shuffler.py. Text fields are the exact strings the page prints. "
                  "Static numbers in the page's HTML come from SOURCES.md (S-numbers) or the CSV files in this folder."),
        "default": entry(DEFAULT_URL),
        "scenarios": {c["id"]: entry(c.get("url", "")) for c in cases},
    }


def research_rows():
    return [{"key": k, "smd": f"{v['smd']:.2f}", "low": f"{v['low']:.2f}", "high": f"{v['high']:.2f}",
             "studies": v.get("studies", ""), "people": v.get("people", ""), "source": v["source"]}
            for k, v in S.RESEARCH.items() if "smd" in v]


def golf_rows():
    g, p = S.RESEARCH["golf_trials"], S.RESEARCH["putting_72h"]
    return [{"key": "golf_trials", "value": g["trials"], "unit": f"trials, {g['task']}", "source": g["source"]},
            {"key": "putting_72h_random", "value": p["random_cm"], "unit": "cm", "source": p["source"]},
            {"key": "putting_72h_blocked", "value": p["blocked_cm"], "unit": "cm", "source": p["source"]},
            {"key": "putting_72h_d", "value": p["d"], "unit": "d", "source": p["source"]}]


def rules_rows():
    return [{"level": lv, "max_run": S.max_run(lv), "default_order": S.default_order(lv), "good_shot_pct": S.GOOD_SHOT_PCT,
             "source": "S18"} for lv in S.LEVELS]


def presets_rows():
    return [{"balls": b, "label": lbl, "source": "S21"} for b, lbl in zip(S.BALL_PRESETS, ("small", "medium", "large"))]


def _write_json(path, obj, **kw):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w") as fh:
        json.dump(obj, fh, sort_keys=True, ensure_ascii=False, **kw)
        fh.write("\n")


def _write_csv(path, rows):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=list(rows[0]), lineterminator="\n")
        w.writeheader()
        w.writerows(rows)


def main():
    _write_json(FIXTURE_OUT, fixture(), separators=(",", ":"))
    # one line per ball would run to thousands of lines: published.json stays compact inside each view
    _write_json(os.path.join(RESULTS, "published.json"), published(), separators=(",", ":"))
    for name, rows in (("research", research_rows()), ("golf", golf_rows()), ("rules", rules_rows()), ("presets", presets_rows())):
        _write_csv(os.path.join(RESULTS, f"{name}.csv"), rows)
    print("wrote the parity fixture and results/")


if __name__ == "__main__":
    main()
