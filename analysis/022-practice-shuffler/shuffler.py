"""Tool 022, range session shuffler: a numbered shot list in blocked, mixed or shuffled order, the scorecard, the
next-shot headline and the URL state. See CONTRACT.md. Standard library only.

The shuffle is seeded: mulberry32, read as whole numbers from 0 to 2^32 - 1, and a draw below k is u * k // 2^32. JS
does the same with exact whole numbers, so site/practice-shuffler/shuffler.js gives the same list. Change one, change
both; tests/parity.mjs replays the fixture.
"""

import re
from urllib.parse import unquote

BALLS = (10, 200)
BALL_STEP = 5
BALL_PRESETS = (25, 50, 100)  # S21, City of Calgary bucket sizes
CLUBS = (
    ("driver", "Driver"), ("3w", "3-wood"), ("5w", "5-wood"), ("hy", "Hybrid"),
    ("3i", "3-iron"), ("4i", "4-iron"), ("5i", "5-iron"), ("6i", "6-iron"), ("7i", "7-iron"), ("8i", "8-iron"),
    ("9i", "9-iron"), ("pw", "PW"), ("gw", "Gap wedge"), ("sw", "Sand wedge"), ("lw", "Lob wedge"),
    ("chip", "Chip"), ("pitch", "50 yd pitch"), ("putt1", "Putt 1 m"), ("putt2", "Putt 2 m"), ("putt3", "Putt 3 m"),
)
CLUB_KEYS = tuple(k for k, _ in CLUBS)
CLUB_LABEL = dict(CLUBS)
MAX_CLUBS = 8
TARGETS = {1: ("centre",), 2: ("left", "right"), 3: ("left", "centre", "right")}
TARGET_LABEL = {"left": "left flag", "centre": "centre flag", "right": "right flag"}
LEVELS = ("high", "mid", "low")
ORDERS = ("blocked", "mixed", "shuffled")
DEFAULT_BALLS = 50
DEFAULT_CLUBS = ("driver", "7i", "pw", "pitch")
DEFAULT_TARGETS = 2
DEFAULT_LEVEL = "mid"
SEED_RANGE = (1, 4294967295)
GOOD_SHOT_PCT = 70  # S18
START_DIVISOR = 5  # the mixed order's blocked start is a fifth of the balls: a design choice after S8
MAX_RUN = {"high": 5, "mid": 3, "low": 3}  # S18
DEFAULT_ORDER = {"high": "mixed", "mid": "mixed", "low": "shuffled"}  # design choice; S15 not read, S16, S17

RESEARCH = {
    "all": {"smd": 0.63, "low": 0.33, "high": 0.93, "studies": 54, "people": 2068, "source": "S1"},
    "applied": {"smd": 0.23, "low": -0.16, "high": 0.62, "studies": 24, "people": 858, "source": "S2"},
    "lab": {"smd": 0.92, "low": 0.48, "high": 1.36, "studies": 30, "people": 1210, "source": "S2"},
    "transfer_applied": {"smd": 0.37, "low": -0.02, "high": 0.69, "source": "S5"},
    "golf_trials": {"trials": 5, "task": "putting", "source": "S6"},
    "putting_72h": {"random_cm": 34.72, "blocked_cm": 45.85, "d": 1.18, "source": "S11"},
}


# ---------------------------------------------------------------- checks

def _whole(x, name, lo, hi):
    if isinstance(x, bool) or not isinstance(x, int):
        raise ValueError(f"{name} must be a whole number, got {x!r}")
    if not lo <= x <= hi:
        raise ValueError(f"{name} {x} is outside {lo} to {hi}")
    return x


def _choice(v, allowed, name):
    if not isinstance(v, str) or v not in allowed:
        raise ValueError(f"unknown {name} {v!r}")
    return v


def _balls(n):
    _whole(n, "balls", *BALLS)
    if n % BALL_STEP:
        raise ValueError(f"balls must be a multiple of {BALL_STEP}, got {n}")
    return n


def _clubs(clubs):
    """The chosen clubs in CLUBS order."""
    if not isinstance(clubs, (list, tuple)):
        raise ValueError(f"clubs must be a list of club keys, got {clubs!r}")
    for c in clubs:
        _choice(c, CLUB_KEYS, "club")
    if not 1 <= len(clubs) <= MAX_CLUBS:
        raise ValueError(f"choose 1 to {MAX_CLUBS} clubs, got {len(clubs)}")
    if len(set(clubs)) != len(clubs):
        raise ValueError("a club is listed twice")
    return tuple(k for k in CLUB_KEYS if k in clubs)


def _results(results, n):
    if not isinstance(results, str) or results.strip("hm"):
        raise ValueError("results must be a string of h and m")
    if len(results) > n:
        raise ValueError(f"{len(results)} results for {n} balls")
    return results


# ---------------------------------------------------------------- settings

def max_run(level):
    """Most balls in a row by handicap level (S18)."""
    return MAX_RUN[_choice(level, LEVELS, "level")]


def default_order(level):
    return DEFAULT_ORDER[_choice(level, LEVELS, "level")]


def default_seed(year, month, day):
    return year * 10000 + month * 100 + day


def _split(n, k):
    return [n // k + (1 if i < n % k else 0) for i in range(k)]


def shot_counts(balls, clubs, targets):
    """[((club, target), count)]: for each target, each club; an equal split, the remainder to the first shots."""
    n = _balls(balls)
    cl = _clubs(clubs)
    shots = [(c, t) for t in TARGETS[_whole(targets, "targets", 1, 3)] for c in cl]
    return list(zip(shots, _split(n, len(shots))))


# ---------------------------------------------------------------- the generator

_M32 = 0xFFFFFFFF


def _mulberry32(seed):
    """mulberry32's 32-bit outputs as whole numbers."""
    a = seed & _M32
    while True:
        a = (a + 0x6D2B79F5) & _M32
        t = ((a ^ (a >> 15)) * (a | 1)) & _M32
        t ^= (t + (((t ^ (t >> 7)) * (t | 61)) & _M32)) & _M32
        yield t ^ (t >> 14)


def _pick(rng, weights):
    """An index drawn in proportion to whole-number weights (their sum is above 0)."""
    d = next(rng) * sum(weights) >> 32
    for i, w in enumerate(weights):
        if d < w:
            return i
        d -= w
    raise AssertionError("a draw passed its weights")


def _can_finish(left, last):
    """Can the groups' balls left be ordered with no group twice in a row, when `last` was the group just played?"""
    n = sum(left)
    return all(2 * c <= (n if g == last else n + 1) for g, c in enumerate(left))


def session(balls, clubs, targets, level, order=None, seed=1):
    """The numbered shot list as (club, target) pairs. CONTRACT.md, "Session rules"."""
    counts = shot_counts(balls, clubs, targets)
    cap = max_run(level)
    order = default_order(level) if order is None else _choice(order, ORDERS, "order")
    _whole(seed, "seed", *SEED_RANGE)
    cl = _clubs(clubs)
    tg = TARGETS[targets]
    n_of = dict(counts)
    # a group is a club, or with one club a target; each group holds its shots and the balls left for each
    groups = [[(c, t) for t in tg] for c in cl] if len(cl) > 1 else [[(cl[0], t)] for t in tg]
    left = [[n_of[s] for s in g] for g in groups]
    if order == "blocked" or len(groups) == 1:
        return [s for g, ns in zip(groups, left) for s, n in zip(g, ns) for _ in range(n)]

    out = []
    last = -1
    if order == "mixed":
        share = _split(balls // START_DIVISOR, len(groups))
        aim = 0  # each round of runs moves on to the next flag; a run stays at one flag while it has balls left
        while any(share):
            for g in range(len(groups)):
                if not share[g]:
                    continue
                run = min(cap, share[g])
                share[g] -= run
                t = aim % len(groups[g])
                for _ in range(run):
                    while not left[g][t]:
                        t = (t + 1) % len(groups[g])
                    left[g][t] -= 1
                    out.append(groups[g][t])
                last = g
            aim += 1

    rng = _mulberry32(seed)
    totals = [sum(ns) for ns in left]
    while len(out) < balls:
        weights = []
        for g, c in enumerate(totals):
            ok = False
            if c and g != last:
                totals[g] -= 1
                ok = _can_finish(totals, g)
                totals[g] += 1
            weights.append(c if ok else 0)
        g = _pick(rng, weights)
        t = _pick(rng, left[g])
        totals[g] -= 1
        left[g][t] -= 1
        out.append(groups[g][t])
        last = g
    return out


# ---------------------------------------------------------------- reading a session

def runs(session):
    """Each run of consecutive balls with one club: {"club", "first", "last"}, balls from 1."""
    out = []
    for i, (club, _) in enumerate(session, 1):
        if out and out[-1]["club"] == club:
            out[-1]["last"] = i
        else:
            out.append({"club": club, "first": i, "last": i})
    return out


def _tally(hits, attempts):
    # whole percent, half up, in whole numbers
    return {"hits": hits, "attempts": attempts, "pct": (200 * hits + attempts) // (2 * attempts) if attempts else None}


def scorecard(session, results=""):
    _results(results, len(session))
    played = [(s[0], r) for s, r in zip(session, results)]
    chosen = {s[0] for s in session}
    rows = [{"club": k, **_tally(sum(1 for c, r in played if c == k and r == "h"), sum(1 for c, _ in played if c == k))}
            for k in CLUB_KEYS if k in chosen]
    return {"rows": rows, **_tally(results.count("h"), len(results))}


def next_shot(session, results=""):
    n = len(session)
    k = len(_results(results, n))
    if k == n:
        return f"Done: {results.count('h')} of {n} hits"
    club, target = session[k]
    return f"Ball {k + 1} of {n}: {CLUB_LABEL[club]}, {TARGET_LABEL[target]}"


# ---------------------------------------------------------------- URL state

_DIGITS = re.compile(r"[0-9]+", re.ASCII)


def _decode(s):
    """One key or value as URLSearchParams decodes it: '+' is a space, then percent escapes as UTF-8."""
    return unquote(s.replace("+", " "), encoding="utf-8", errors="replace")


def _query(qs):
    """First value of each key, decoded the way URLSearchParams and parse_qsl decode it."""
    s = qs if isinstance(qs, str) else ""
    if s.startswith("?"):
        s = s[1:]
    out = {}
    for part in s.split("&"):
        if not part:
            continue
        k, _, v = part.partition("=")
        k = _decode(k)
        if k not in out:
            out[k] = _decode(v)
    return out


def _int(v, lo, hi):
    """A whole number lo to hi from ASCII digits (leading zeros allowed), else None. Digit strings past 10 places,
    zeros aside, are out of every range here, and int() refuses very long ones."""
    if v is None or not _DIGITS.fullmatch(v):
        return None
    d = v.lstrip("0") or "0"
    return int(d) if len(d) <= 10 and lo <= int(d) <= hi else None


def state_from_url(qs):
    """The page state from a query string. Never raises: each key missing or not valid falls back on its own; b and l
    read first, then o against the level and r against b (CONTRACT.md, "URL rules")."""
    q = _query(qs)
    b = _int(q.get("b"), *BALLS)
    balls = b if b is not None and b % BALL_STEP == 0 else DEFAULT_BALLS
    level = q.get("l") if q.get("l") in LEVELS else DEFAULT_LEVEL
    order = q.get("o") if q.get("o") in ORDERS else default_order(level)
    try:
        clubs = _clubs(q.get("c", "").split(","))
    except ValueError:
        clubs = DEFAULT_CLUBS
    try:
        results = _results(q.get("r", ""), balls)
    except ValueError:
        results = ""
    return {"balls": balls, "clubs": clubs, "targets": _int(q.get("t"), 1, 3) or DEFAULT_TARGETS, "level": level,
            "order": order, "seed": _int(q.get("s"), *SEED_RANGE), "results": results}


def url_from_state(st):
    """The share link's query string: every input, the seed and the results, in a fixed key order."""
    q = (f"b={st['balls']}&c={','.join(st['clubs'])}&t={st['targets']}&l={st['level']}&o={st['order']}")
    if st["seed"] is not None:
        q += f"&s={st['seed']}"
    return q + (f"&r={st['results']}" if st["results"] else "")
