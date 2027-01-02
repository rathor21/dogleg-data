"""Game 023, Nine Greens: the card, the words, the roll and the read. Interface in CONTRACT.md.

- One-putt rates to 14 ft are 015's `make`; past that 015 S7, capped (contract, corrections 1 and 2).
- Three-putt rates: 015 S11 from 20 ft, 015 S3 for the Tour, 2 of 100 to 14 ft (an assumption, G12).
- Friction, the 5/7 rolling factor and the capture speed are 012's.
- The roll: friction against the motion, gravity down the local slope, fixed steps of DT.

The browser port is site/nine-greens/greens.js. Both take the same steps in the same order, so they agree to 1e-9.
"""

import base64
import datetime as dt
import json
import math
import numbers
import os
import re
import sys
import urllib.parse
import zlib
from functools import lru_cache

_HERE = os.path.dirname(os.path.abspath(__file__))
for _p in ("012-putting-speed", "015-make-putt"):
    _d = os.path.join(os.path.dirname(_HERE), _p)
    if _d not in sys.path:
        sys.path.append(_d)

import makeputt  # noqa: E402
import putt  # noqa: E402

EASIER_FROM = "20261231"  # the first day of the easier rules. greens.js has the same lines
SUM_FROM = "20270101"  # the first day a level is putts plus the average miss
LENGTHS = {"regular": (8, 14, 5, 25, 10, 4, 12, 35, 6), "major": (10, 20, 6, 30, 14, 8, 25, 12, 40)}
STIMP = {"regular": 10, "major": 12}  # of the first rules, as are GIMME_FT and COUNT_IN: RULES has today's
GIMME_FT = 2
MOST = 9  # putts on one hole
COUNT_IN = 1.5  # inches of aim for each sideways arrow, on a putt of 8 to 14 ft

FT, IN, RH = putt.FT, putt.IN, putt.RH
KG = 5 / 7 * putt.G
CUP_IN = 2.125  # hole radius, in (015 S1)
COUNT_TO = (7.95, 14.5)  # feet: an arrow is worth more on a longer putt, which breaks more
PAST_FT = 1  # the dot carries this far past
SQUARE = 3 * FT
WILD_DEG = 45  # past this, the advice gives no inches
SOLVE_PAST = 18 * IN  # the putt we call right would finish 18 in past an open hole
OFF_GREEN = 3  # times the friction, a design choice
SHORT = 8 * FT  # a cup that catches from farther out does it in full up to here, and less and less past it

DT = 1 / 200
MAX_STEPS = 12000  # 60 s

S7_LONG = ((25, 12.0), (math.inf, 6.0))  # percent holed: under 25 ft, from 25 ft (015 S7)
S11_HCP = (3, 8, 13)  # the middle of 1-5, 6-10, 11-15
S11_THREE = ((25, (9.43, 15.08, 16.20)), (math.inf, (19.61, 25.59, 26.90)))  # percent, 015 S11
SHORT_THREE = 2.0  # percent to 14 ft, assumed (G12)

# The names on the scale: best and worst number of the group, key, name, tagline. None is past 30. Below 0 is a plus handicap.
LEVELS = (
    (-10, -8, "better", "The Cheat Code", "Check that putter for magnets."),
    (-7, -4, "tour", "Tour Pro", "Quit your job. Tell your boss we said so."),
    (-3, -1, "plus", "The Ringer", "Nobody believes you play twice a month."),
    (0, 0, "scratch", "Scratch", "Your friends have stopped betting you."),
    (1, 5, "1-5", "The Stick", "Nobody in your group offers you strokes."),
    (6, 10, "6-10", "The Sandbagger", "And that's the handicap you're telling people?"),
    (11, 15, "11-15", "The Weekend Warrior", "Dangerous on Saturday. Missing by Sunday."),
    (16, 20, "16-20", "The Bogey Machine", "Reliable. In the worst way."),
    (21, 25, "21-25", "The Hack", "The putter says it was you."),
    (26, 30, "26-30", "The Certified Hack", "Somebody yelled fore. On a putt."),
    (None, None, "30+", "The Lawn Mower", "You covered more grass than the greens crew."),
)
BEST, WORST = -10, 30
TOUR_HCP = -5.4  # what the average Tour pro's rounds would make, an estimate (S43)
STRETCH = ((17.6, 20), (18.6, 25), (19.5, 30))  # past 15 real golfers sit too close to tell apart, so the scale is ours
MAJOR_EXTRA = 2  # putts: real golfers take about one more from The Major's distances, and it has no grid to count
MISS_BEST, MISS_SPAN, MISS_WORTH = 0.9, 1.2, 0.9  # feet, feet, putts. The middle, 1.5 ft, is a typical miss here (tune.mjs). Under one putt, so a miss never outweighs a putt
TOP_SHOWN = 25  # percent: a better rank than this is worth bragging about
NINTH_FT = 6  # what hole 9 of the regular nine is when no famous putt stands in for it

SITE = "https://doglegdata.com/nine-greens/"
BEAT = {"putts": ("", 9, 30), "famous": ("famous-", 1, 9)}  # name in the address, fewest, most


# ---------------------------------------------------------------- checks

def _mode(mode):
    if mode not in LENGTHS:
        raise ValueError(f"mode must be regular or major, got {mode!r}")
    return mode


def _who(who):
    if who == "tour":
        return who
    if isinstance(who, bool) or not isinstance(who, numbers.Real) or not 0 <= who <= 30:
        raise ValueError(f"handicap must be 0 to 30 or 'tour', got {who!r}")
    return who


def _half_up(x):
    return math.floor(x + 0.5)


# ---------------------------------------------------------------- expected putts and the level

def one_putt_pct(ft, who):
    _who(who)
    if who == "tour":
        return makeputt.make(ft, 15)["tour_pct"]
    if ft <= 14:
        return makeputt.make(ft, who)["hcp_pct"]
    return min(next(p for top, p in S7_LONG if ft < top), makeputt.make(14, who)["hcp_pct"])


def three_putt_pct(ft, who):
    _who(who)
    if who == "tour":
        return next(p for _, _, hi, p, _, _ in makeputt.S3 if hi is None or ft < hi)
    if ft <= 14:
        return SHORT_THREE
    v = next(r for top, r in S11_THREE if ft < top)
    if who <= S11_HCP[0]:
        return v[0]
    for a, b, x, y in zip(S11_HCP, S11_HCP[1:], v, v[1:]):
        if who <= b:
            return x + (y - x) * (who - a) / (b - a)
    return v[-1]


def expected_putts(mode, who):
    """2, less the one-putt rate, plus the three-putt rate, over the nine lengths."""
    _who(who)
    total = 0.0
    for ft in LENGTHS[_mode(mode)]:
        total += 2 - one_putt_pct(ft, who) / 100 + three_putt_pct(ft, who) / 100
    return total


def _curve():
    """Rows of putts and handicap. To 15 they are what real golfers take from the regular nine."""
    real = [(expected_putts("regular", who), TOUR_HCP if who == "tour" else who) for who in ("tour", 0, 5, 10, 15)]
    return ((9, BEST), *real, *STRETCH)


def _handicap(curve, x):
    """The curve at `x` putts, in straight lines. Outside the rows the end lines run on."""
    k = 1
    while k < len(curve) - 1 and x > curve[k][0]:
        k += 1
    (a, p), (b, q) = curve[k - 1], curve[k]
    return p + (q - p) * (x - a) / (b - a)


CURVE = _curve()

SUM = {"scratch": 15, "each": 3, "missMost": 6, "missUnknown": 1.5}  # row 3: putts plus feet of average miss. CONTRACT.md, "The level", has the reasons

# What makes a putt easy or hard, by day: each row holds from its first day until the next row's. Only this game uses them. The keys are greens.js's.
# `cup` is how many times the real hole's radius takes a ball from inside 8 feet: see _catches. `gimmeFt` is how near the next putt is given.
# `countIn` is inches of aim for each arrow, by length. `plays` is the key of the first row whose putts are as hard, so rows that share it compare putt for putt.
# The level comes from `curve`, a scale of putts and handicap, or from `sum`, where putts plus feet of average miss over `scratch` cost `each` a point.
EASIER = {"plays": 2, "stimp": {"regular": 9, "major": 12}, "gimmeFt": {"regular": 3, "major": 0}, "cup": {"regular": 1.3, "major": 1}, "countIn": (1, 1.5, 2)}
RULES = (
    {"key": 1, "from": "20261230", "plays": 1, "stimp": STIMP, "gimmeFt": {"regular": GIMME_FT, "major": 0}, "cup": {"regular": 1, "major": 1},
     "countIn": (1, COUNT_IN, 2.5), "curve": CURVE},
    {"key": 2, "from": EASIER_FROM, **EASIER, "curve": ((9, BEST), (12, -5), (13, 0), (19, 30))},
    {"key": 3, "from": SUM_FROM, **EASIER, "sum": SUM},
)


def rules_for(day, key=None):
    """The row a day is played by, or the row named by `key`: a round keeps the rules it began with."""
    named = [r for r in RULES if r["key"] == key]
    return (named or [r for r in RULES if r["from"] <= day] or RULES[:1])[-1]


def game_rules(rules, mode):
    """The row's values for one game. Famous putts and Practice play by the regular nine's."""
    m = "major" if mode == "major" else "regular"
    return {"key": rules["key"], **{k: rules[k][m] for k in ("stimp", "gimmeFt", "cup")}}


def _on_curve(mode, putts, miss_ft, shift, curve):
    """Rows 1 and 2: the putts set the handicap, and the misses move it by less than one putt."""
    t = 0.5 if miss_ft is None else max(0, min(1, (miss_ft - MISS_BEST) / MISS_SPAN))
    return _handicap(curve, putts - (MAJOR_EXTRA if mode == "major" else 0) - shift + MISS_WORTH * (t - 0.5))


def average_miss(feet, rules=RULES[0]):
    """How far from the hole the first putts that missed stopped, on average, in feet, or None when none did. Row 3 counts no miss past `missMost`."""
    most = rules["sum"]["missMost"] if "sum" in rules else math.inf
    total = 0
    for ft in feet:
        total += min(most, ft)
    return total / len(feet) if feet else None


def _score_tenths(putts, miss_ft, rules):
    """Row 3's score in tenths: putts plus the average miss as the page prints it, so a player can add it up. The Major's two putts stay in."""
    return 10 * putts + _half_up(10 * (rules["sum"]["missUnknown"] if miss_ft is None else miss_ft))


def scratch_score(mode, rules):
    """The score of a scratch golfer under row 3."""
    return rules["sum"]["scratch"] + (MAJOR_EXTRA if _mode(mode) == "major" else 0)


def level(mode, putts, miss_ft=None, shift=0, rules=RULES[0]):
    """The putts and the average distance left by the first putts that missed make the number. The number picks the name.

    `miss_ft` is `average_miss`, None when unknown. `shift` is `famous_shift` of the putt on hole 9, and row 3 has no use for it: everyone putts the same nine.
    `rules` is the row the round was played by.
    """
    _mode(mode)
    if "sum" in rules:
        x = rules["sum"]["each"] * (_score_tenths(putts, miss_ft, rules) - 10 * scratch_score(mode, rules)) / 10
    else:
        x = _on_curve(mode, putts, miss_ft, shift, rules["curve"])
    number = max(BEST, _half_up(x))
    if number > WORST:
        number = None
    _, _, key, name, tagline = LEVELS[-1] if number is None else next(r for r in LEVELS if number <= r[1])
    return {"key": key, "number": number, "name": name, "tagline": tagline}


def famous_shift(ft):
    """Putts a famous putt of this length costs over the 6-footer it stands in for, for a 15 handicap."""
    def cost(d):
        return 2 - one_putt_pct(d, 15) / 100 + three_putt_pct(d, 15) / 100
    return cost(ft) - cost(NINTH_FT)


def band_putts(mode, rules=RULES[0]):
    """The fewest and most putts that can land in each group, over any misses. For the table on the page."""
    out = []
    for lo, hi, key, _, _ in LEVELS:
        fits = []
        for n in range(9, 9 * MOST + 1):
            a, b = (level(mode, n, ft, 0, rules)["number"] for ft in ((0, rules["sum"]["missMost"]) if "sum" in rules else (MISS_BEST, MISS_BEST + MISS_SPAN)))
            if (b is None) if lo is None else a is not None and a <= hi and (b is None or b >= lo):
                fits.append(n)
        out.append({"key": key, "fewest": fits[0], "most": fits[-1]})
    return out


# ---------------------------------------------------------------- words

def tile(number):
    """The number as the page prints it. A handicap better than 0 takes a plus."""
    return "30+" if number is None else "Scratch" if number == 0 else f"+{-number}" if number < 0 else str(number)


def sum_line(mode, putts, miss_ft, rules):
    """How a round's number adds up, under row 3. "" under an older row."""
    if "sum" not in rules:
        return ""
    tenths, base, one = _score_tenths(putts, miss_ft, rules), scratch_score(mode, rules), lambda t: f"{t // 10}.{t % 10}"
    way, what = ("over", "more") if tenths >= 10 * base else ("under", "better")
    return f"{putts} putts + {one(tenths - 10 * putts)} ft = {one(tenths)}. Scratch is {base}, and each point {way} it is {rules['sum']['each']} {what}."


def golfer(lv):
    n = lv["number"]
    if n is None:
        return "a 30-plus handicap"
    return "a scratch golfer" if n == 0 else f"{'an' if n in (8, 11, 18) else 'a'} {tile(n)} handicap"


def result_line(mode, putts, miss_ft=None, course=None, shift=0, rules=RULES[0]):
    where = f"at {course}." if course else "on today's mix."
    return f"You putted like {golfer(level(mode, putts, miss_ft, shift, rules))} {where}"


def famous_line(putts, player, took=1):
    """One famous putt, beside the golfer who hit it."""
    you = "You holed it in 1" if putts == 1 else f"You took {putts}"
    return f"{you}, same as {player}." if putts == took else f"{you}. {player} took {took}."


def share_link(mode, day, scores):
    """The address a friend gets. `c` is the sender's card. A score in BEAT has a page of its own, which says it in the chat and goes on to the game."""
    name, fewest, most = BEAT["famous" if mode == "famous" else "putts"]
    made = sum(scores)
    page = f"beat/{name}{made}/" if fewest <= made <= most else ""
    return f"{SITE}{page}?d={day}{'' if mode == 'regular' else f'&m={mode}'}&c={''.join(str(s) for s in scores)}"


def share_text(mode, scores, day, miss_ft=None, course=None, shift=0, person=None, top=None, famous=None, rules=RULES[0]):
    """Five lines, words before the squares. `person` is the known golfer at this level, and past 30 the nickname stands instead. `top` is top_share.
    `famous` is the row of famous.json: the putt itself in Famous putts, the 9th in the regular nine. Holing that 9th adds a line."""
    squares = "".join("⛳" if s == 1 else "🟢" if s == 2 else "⚪" for s in scores)
    if mode == "famous":
        n, who = scores[0], famous["player"]
        what = f"{who}'s {famous['ft']}-footer, {famous['year']} {famous['event']}"
        said = "I holed it in 1." if n == 1 else f"I took {n}."
        dare = "Match that:" if n == 1 else "Beat that:"
    else:
        if course:
            where = f", The Major at {course}" if _mode(mode) == "major" else f" at {course}"
        else:
            where = ", The Major on the Saturday mix" if _mode(mode) == "major" else ", the Saturday mix"
        what = f"Nine Greens{where}: {sum(scores)} putts"
        lv = level(mode, sum(scores), miss_ft, shift, rules)
        also = f" Like {person}." if person and lv["number"] is not None else "" if lv["key"] == "scratch" else f" {lv['name']}."
        said = f"I putted like {golfer(lv)}.{also}"
        if mode == "regular" and famous and scores[8] == 1:
            said += f"\nI holed {famous['player']}'s {famous['ft']}-footer."
        dare = "Beat that:"
    rank = f"Top {top}% today. " if top is not None and top <= TOP_SHOWN else ""
    return "\n".join((what, said, squares, rank + dare, share_link(mode, day, scores)))


def _field(putts, totals):
    """Today's rounds: how many there are, how many took this many putts or fewer, and how many took this many or more."""
    rows = [(int(t), c) for t, c in totals.items()]
    return sum(c for _, c in rows), sum(c for t, c in rows if t <= putts), sum(c for t, c in rows if t >= putts)


def top_share(putts, totals):
    """The N of "top N%", ties counted in full and rounded up, so the claim holds in a crowd of ties. None until 50 have played."""
    n, fewer, _ = _field(putts, totals)
    return None if n < 50 else max(1, (100 * fewer + n - 1) // n)


def rank_line(putts, totals):
    """None below the middle: a low rank makes people try less."""
    top = top_share(putts, totals)
    if top is None:
        return "You are one of the first 50 today."
    if top <= TOP_SHOWN:
        return f"Top {top}% of players today"
    n, _, more = _field(putts, totals)
    level_pct = 100 * more // n
    return f"Level with or better than {level_pct}% of players today" if level_pct >= 50 else None


# ---------------------------------------------------------------- help and coaching

def arrows(slope_pct):
    return 0 if slope_pct < 0.5 else min(4, _half_up(slope_pct))


def side_value(angle_deg):
    return 0 if angle_deg < 22.5 else 0.5 if angle_deg < 67.5 else 1


def plays_like_ft(ft, rise_in, stimp):
    """The length plus the level roll that costs the same energy as the rise."""
    return ft + rise_in * KG * IN / putt.decel_level(stimp) / FT


def dot_speed(dot_ft, stimp):
    return math.sqrt(2 * putt.decel_level(stimp) * (dot_ft + PAST_FT) * FT)


def grade(hole_ft, pull_ft, pull_deg, right_ft, right_deg, reached):
    """Pace and aim apart, each against the putt that goes in. Degrees count up to the left. The words give inches at the hole.

    `off_in` is how far the aim has to move there, plus is left, 0 when it was good and None when it was far off.
    """
    pull = f"pull to {_half_up(right_ft)} ft"
    if not reached and pull_ft < right_ft:
        pace = "short"
        said = "short, " + ("a touch firmer" if _half_up(pull_ft) == _half_up(right_ft) else pull)
    elif pull_ft - right_ft > max(1.5, right_ft / 10):
        pace, said = "long", f"long, {pull}"
    else:
        pace = said = "good"
    d = right_deg - pull_deg
    off = math.tan(math.radians(abs(d))) * hole_ft * 12 if abs(d) < WILD_DEG else math.inf  # inches, at the hole
    if off < CUP_IN:
        aim = turn = "good"
    else:
        aim = "left" if d > 0 else "right"
        turn = f"{'far' if off == math.inf else f'{_half_up(off)} in'} more {aim}"
    pace_text = f"Pace: {said}."
    off_in = 0 if aim == "good" else None if off == math.inf else off if aim == "left" else -off
    return {"pace": pace, "aim": aim, "text": f"{pace_text} Aim: {turn}.", "pace_text": pace_text, "off_in": off_in}


# ---------------------------------------------------------------- the ground

def height(g, x, y):
    """Meters, in straight lines between grid points, held at the edge of the grid."""
    u = (x - g["x0"]) / g["step"]
    v = (y - g["y0"]) / g["step"]
    nx, ny, z = g["nx"], g["ny"], g["z_mm"]
    u = 0 if u < 0 else nx - 1 if u > nx - 1 else u
    v = 0 if v < 0 else ny - 1 if v > ny - 1 else v
    i = min(int(u), nx - 2)
    j = min(int(v), ny - 2)
    a = u - i
    b = v - j
    k = j * nx + i
    return ((z[k] * (1 - a) + z[k + 1] * a) * (1 - b) + (z[k + nx] * (1 - a) + z[k + nx + 1] * a) * b) / 1000


def slope(g, x, y):
    """Rise per meter in x and y, across one meter."""
    return height(g, x + 0.5, y) - height(g, x - 0.5, y), height(g, x, y + 0.5) - height(g, x, y - 0.5)


def on_green(g, x, y):
    c = False
    p = g["green"]
    x1, y1 = p[-1]
    for x2, y2 in p:
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            c = not c
        x1, y1 = x2, y2
    return c


def _hyp(x, y):
    return math.sqrt(x * x + y * y)


def _catches(d, cup):
    """How far from the middle of the hole a ball from `d` meters away can still drop. `cup` holds in full to 8 feet and fades with the
    square of the distance: a short putt is easier than a real one, and a bomb stays a bomb."""
    return RH * (1 + (cup - 1) * (1 if d <= SHORT else (SHORT / d) * (SHORT / d)))


def roll(ground, ball, v, hole=None, stimp=10, cup=1):
    """The ball from `ball` at velocity `v`, m/s, to a stop or the cup. Path rows are t, x, y, speed."""
    dec = putt.decel_level(stimp)
    catch = 0 if hole is None else _catches(_hyp(hole[0] - ball[0], hole[1] - ball[1]), cup)
    x, y = float(ball[0]), float(ball[1])
    vx, vy = float(v[0]), float(v[1])
    t = 0.0
    on = True
    lie = None
    path = [(t, x, y, _hyp(vx, vy))]
    holed = False
    for _ in range(MAX_STEPS):
        sp = _hyp(vx, vy)
        mx, my = x + vx * DT / 2, y + vy * DT / 2  # forces at the middle of the step
        gx, gy = slope(ground, mx, my)
        now = on_green(ground, mx, my)
        if on and not now:
            lie = (x, y)
        on = now
        f = dec if on else dec * OFF_GREEN
        ax, ay = -KG * gx, -KG * gy
        if sp <= (f + _hyp(ax, ay)) * DT and _hyp(ax, ay) <= f:
            path.append((t + DT, x, y, 0.0))
            break
        if sp > 0:
            ax -= f * vx / sp
            ay -= f * vy / sp
        nx, ny = x + vx * DT + ax * DT * DT / 2, y + vy * DT + ay * DT * DT / 2
        if hole is not None:
            dx, dy = nx - x, ny - y
            q = dx * dx + dy * dy
            q = 0 if q == 0 else ((hole[0] - x) * dx + (hole[1] - y) * dy) / q
            q = 0 if q < 0 else 1 if q > 1 else q
            off = _hyp(x + q * dx - hole[0], y + q * dy - hole[1])
            if off < catch and sp <= putt.VC0 * (1 - (off / catch) * (off / catch)):
                holed = True
                x, y = float(hole[0]), float(hole[1])
                path.append((t + DT, x, y, 0.0))
                break
        x, y = nx, ny
        vx += ax * DT
        vy += ay * DT
        t += DT
        path.append((t, x, y, _hyp(vx, vy)))
    off_green = not holed and not on_green(ground, x, y)
    if not off_green or lie is None:
        lie = (x, y)
    return {"holed": holed, "end": (x, y), "path": path, "off_green": off_green, "lie": lie}


def _miss(path, hole):
    """How far the path passes from the hole, in meters. Plus is left of it, seen along the ball's way."""
    best = math.inf
    side = 0.0
    for a, b in zip(path, path[1:]):
        dx, dy = b[1] - a[1], b[2] - a[2]
        q = dx * dx + dy * dy
        if q == 0:
            continue
        w = ((hole[0] - a[1]) * dx + (hole[1] - a[2]) * dy) / q
        w = 0 if w < 0 else 1 if w > 1 else w
        d = _hyp(a[1] + w * dx - hole[0], a[2] + w * dy - hole[1])
        if d < best:
            best = d
            side = dy * (hole[0] - a[1]) - dx * (hole[1] - a[2])
    return best if side > 0 else -best


def _line_up(ground, ball, hole, stimp, v, start):
    """The launch angle that sends a ball at speed v over the middle of the hole, or None."""
    def at(a):
        r = roll(ground, ball, (v * math.cos(a), v * math.sin(a)), None, stimp)
        return _miss(r["path"], hole), r

    d = _hyp(hole[0] - ball[0], hole[1] - ball[1])
    a0 = start
    m0, r0 = at(a0)
    a1 = a0 - m0 / d
    for _ in range(12):
        if abs(m0) < 0.003:
            return a0, r0
        m1, r1 = at(a1)
        if m1 == m0:
            return None
        step = -m1 * (a1 - a0) / (m1 - m0)
        step = max(-0.15, min(0.15, step))
        a0, m0, r0 = a1, m1, r1
        a1 = a1 + step
    return (a0, r0) if abs(m0) < 0.01 else None


def solve(ground, ball, hole, stimp, cup=1):
    """The launch velocity that goes in near the middle and would finish 18 in past an open hole."""
    dx, dy = hole[0] - ball[0], hole[1] - ball[1]
    d = _hyp(dx, dy)
    rise = (height(ground, hole[0], hole[1]) - height(ground, ball[0], ball[1])) / IN
    level = (plays_like_ft(d / FT, rise, stimp) + SOLVE_PAST / FT) * FT
    dec = putt.decel_level(stimp)
    line = math.atan2(dy, dx)
    best = None
    lo, hi = 0.0, math.inf
    level = max(level, d / 4)
    for _ in range(14):
        v = math.sqrt(2 * dec * level)
        got = _line_up(ground, ball, hole, stimp, v, best[1] if best else line)
        if got is None:  # too soft to get there
            lo = level
            level = level * 1.15 if hi == math.inf else (lo + hi) / 2
            continue
        a, r = got
        past = _hyp(r["end"][0] - hole[0], r["end"][1] - hole[1])
        if roll(ground, ball, (v * math.cos(a), v * math.sin(a)), hole, stimp, cup)["holed"]:
            if best is None or abs(past - SOLVE_PAST) < best[0]:
                best = (abs(past - SOLVE_PAST), a, v)
            if best[0] < 0.05:
                break
        if past > SOLVE_PAST:
            hi = level
        else:
            lo = level
        guess = level - (past - SOLVE_PAST) * 0.8
        level = guess if lo < guess < hi else (lo + hi) / 2 if hi < math.inf else level * 1.15
    if best is None:
        raise ValueError("no putt from here goes in")
    return best[2] * math.cos(best[1]), best[2] * math.sin(best[1])


def count_in(ft, rules=RULES[0]):
    """Inches of aim for each sideways arrow, on a putt this long."""
    return rules["countIn"][sum(ft >= to for to in COUNT_TO)]


def break_in(ball, hole, v):
    """Inches left of the hole that the start line `v` points at. Minus is right of it."""
    dx, dy = hole[0] - ball[0], hole[1] - ball[1]
    d = _hyp(dx, dy)
    turn = math.atan2(dx * v[1] - dy * v[0], dx * v[0] + dy * v[1])
    return d * math.tan(turn) / IN


def side_word(aim_in):
    """Which way a putt breaks when it has to start `aim_in` inches left of the hole. None when the line stays inside the hole."""
    return None if abs(aim_in) < CUP_IN else "right" if aim_in > 0 else "left"


def count_read(ground, ball, hole, rules=RULES[0]):
    """The lesson: arrows in the 3-foot squares from the cup's back to the ball's. Plus means aim left."""
    dx, dy = hole[0] - ball[0], hole[1] - ball[1]
    d = _hyp(dx, dy)
    ux, uy = dx / d, dy / d
    squares = []
    c = d
    while c + SQUARE / 2 > 0:
        gx, gy = square_slope(ground, ball, ux, uy, c, 0)
        across = gy * ux - gx * uy  # rises to the left
        along = gx * ux + gy * uy
        n = arrows(100 * _hyp(gx, gy))
        s = n * side_value(math.degrees(math.atan2(abs(across), abs(along))))
        squares.append(s if across > 0 or s == 0 else -s)
        c -= SQUARE
    count = sum(squares)
    return {"squares": squares, "count": count, "aim_in": count * count_in(d / FT, rules)}


def square_slope(ground, ball, ux, uy, along, right):
    """The average slope of one square of the grid, from five spots."""
    gx = gy = 0.0
    for i, j in ((0, 0), (-0.35, -0.35), (0.35, -0.35), (-0.35, 0.35), (0.35, 0.35)):
        a, b = along + i * SQUARE, right + j * SQUARE
        sx, sy = slope(ground, ball[0] + ux * a + uy * b, ball[1] + uy * a - ux * b)
        gx += sx / 5
        gy += sy / 5
    return gx, gy


# ---------------------------------------------------------------- the day and the address

def _date(s):
    if not re.fullmatch(r"[0-9]{8}", s):
        return None
    try:
        return dt.date(int(s[:4]), int(s[4:6]), int(s[6:]))
    except ValueError:
        return None


def day_entry(calendar, day):
    days = calendar["days"]
    n = (_date(day) - _date(days[0]["date"])).days
    return days[n % len(days)] if n >= 0 else None


def state_from_url(qs, launch, today):
    """`r` is an example round, one digit a hole. `c` is a friend's card, every hole."""
    got = {}
    for k, v in urllib.parse.parse_qsl(qs[1:] if qs[:1] == "?" else qs, keep_blank_values=True):
        got.setdefault(k, v)
    s = {"d": today, "m": "regular", "r": "", "c": ""}
    d = got.get("d", "")
    if _date(d) and launch <= d <= today:
        s["d"] = d
    if got.get("m") in ("major", "practice", "famous"):
        s["m"] = got["m"]
    most = {"practice": 0, "famous": 1}.get(s["m"], 9)
    played = lambda k: re.fullmatch(r"[1-9]+", got.get(k, "")) and len(got[k])
    if played("r") and played("r") <= most:
        s["r"] = got["r"]
    if most and played("c") == most:
        s["c"] = got["c"]
    return s


# ---------------------------------------------------------------- the course files

def pack_heights(z, nx):
    """Whole millimeters as the change from a flat guess (left + below - below left), zigzag bytes, deflated."""
    out = bytearray()
    for k, v in enumerate(z):
        left = z[k - 1] if k % nx else (z[k - nx] if k >= nx else 0)
        guess = left if k < nx or k % nx == 0 else left + z[k - nx] - z[k - nx - 1]
        e = v - guess
        e = e * 2 if e >= 0 else -e * 2 - 1
        while e > 127:
            out.append(e & 127 | 128)
            e >>= 7
        out.append(e)
    return base64.b64encode(zlib.compress(bytes(out), 9)).decode()


def unpack_heights(s, nx):
    raw = zlib.decompress(base64.b64decode(s))
    z = []
    e = shift = 0
    for b in raw:
        e |= (b & 127) << shift
        if b > 127:
            shift += 7
            continue
        k = len(z)
        left = z[k - 1] if k % nx else (z[k - nx] if k >= nx else 0)
        guess = left if k < nx or k % nx == 0 else left + z[k - nx] - z[k - nx - 1]
        z.append(guess + (-(e + 1) // 2 if e & 1 else e // 2))
        e = shift = 0
    return z


@lru_cache(maxsize=512)  # every green of every file, once; a tuple, since the callers share it
def _heights(s, nx):
    return tuple(unpack_heights(s, nx))


def load_nine(path):
    with open(path) as fh:
        d = json.load(fh)
    for h in d["holes"]:
        h["z_mm"] = _heights(h.pop("z"), h["nx"])
    return d
