"""Place the putts, pack the nines, and write the calendar.

    python3 survey.py && python3 build.py [first day, YYYYMMDD]
    python3 survey.py famous && python3 build.py famous
    python3 build.py calendar

Reads cache/<course>.json, writes site/nine-greens/data/. The rules for a putt are the spec's, measured the
way CONTRACT.md says. Every choice is seeded, so the same surveys give the same putts. The second line adds the famous putts and leaves the nines alone.
The third deals the famous putts to the days again and touches days.json only.
"""

import datetime as dt
import json
import math
import os
import random
import sys
from concurrent.futures import ProcessPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))

import numpy as np  # noqa: E402

import greens as g  # noqa: E402
from courses import COURSES, TURN  # noqa: E402
from famous import FAMOUS  # noqa: E402

DATA = os.path.join(HERE, "..", "..", "..", "site", "nine-greens", "data")
FT, IN = g.FT, g.IN
KIND = {"regular": "up side down side up down side up side".split(), "major": "side down up side down side up side down".split()}
RULES = {"regular": (3.099, 5.999), "major": (2.599, 4.499)}  # percent at the hole, on the line
EDGE = (3.505, 1.505)  # m from the hole and from the ball to the edge
TRIES, ENOUGH = 24000, 14
WEEKS = 9  # 54 single-course days, so nine courses take turns and the calendar can start again
MIXES = 5
RELEASE = "20261231"  # the first day with a famous 9th: the best-known putt


def edge(poly, x, y):
    best = math.inf
    for (x1, y1), (x2, y2) in zip(poly, poly[1:] + poly[:1]):
        dx, dy = x2 - x1, y2 - y1
        q = dx * dx + dy * dy
        t = min(max(((x - x1) * dx + (y - y1) * dy) / q, 0), 1) if q else 0
        best = min(best, math.hypot(x - x1 - t * dx, y - y1 - t * dy))
    return best


def steep(h, x, y):
    return 100 * math.hypot(*g.slope(h, x, y))


def measure(h, ball, hole):
    """Rise in inches, average side slope and average slope along the line in percent, steepest spot."""
    dx, dy = hole[0] - ball[0], hole[1] - ball[1]
    L = math.hypot(dx, dy)
    n = max(4, math.ceil(L / 0.25))
    side = top = 0
    for i in range(n + 1):
        gx, gy = g.slope(h, ball[0] + dx * i / n, ball[1] + dy * i / n)
        side += (gy * dx - gx * dy) / L
        top = max(top, 100 * math.hypot(gx, gy))
    rise = g.height(h, *hole) - g.height(h, *ball)
    return rise / IN, 100 * side / (n + 1), 100 * rise / L, top


def fair_spots(h, ball, hole, near):
    """Ball and hole on the green and far enough from its edge, and no more than `near` percent of slope around the hole."""
    if not g.on_green(h, *hole) or not g.on_green(h, *ball) or steep(h, *hole) > near:
        return False
    if edge(h["green"], *hole) < EDGE[0] or edge(h["green"], *ball) < EDGE[1]:
        return False
    x, y = hole
    return all(steep(h, x + r * math.cos(k * math.pi / 8), y + r * math.sin(k * math.pi / 8)) <= near for r in (0.3, 0.6, 0.9) for k in range(16))


def liveliness(m, kind):
    """Percent of slope along a putt that goes up or down, across any other. None if what measure() gave is not of this kind."""
    rise, side, along, _ = m
    if kind and not (rise >= 2.2 if kind == "up" else rise <= -2.2 if kind == "down" else abs(side) >= 1.1):
        return None
    return abs(along) if kind in ("up", "down") else abs(side)


def line_in(h, ball, hole, stimp, cup=1):
    """The start of a putt that goes in, turned less than 18 degrees from the hole. None if there is none."""
    try:
        v = g.solve(h, ball, hole, stimp, cup)
    except ValueError:
        return None
    turn = math.atan2(v[1], v[0]) - math.atan2(hole[1] - ball[1], hole[0] - ball[0])
    turn = abs((turn + math.pi) % (2 * math.pi) - math.pi)
    return v if turn < math.radians(18) and g.roll(h, ball, v, hole, stimp, cup)["holed"] else None


def spots(h, ft, rnd):
    """TRIES random putts of this length, [ball, hole], anywhere around the green."""
    xs, ys = zip(*h["green"])
    for _ in range(TRIES):
        x, y = rnd.uniform(min(xs), max(xs)), rnd.uniform(min(ys), max(ys))
        a = rnd.uniform(0, 2 * math.pi)
        yield [x - ft * FT * math.cos(a), y - ft * FT * math.sin(a)], [x, y]


def millimeters(p):
    return [round(v, 3) for v in p]


def place(h, ft, mode, kind, seed):
    """The liveliest of a dozen fair putts of this length, uphill, downhill or across. None if the green has none."""
    near, line = RULES[mode]
    found = []
    for ball, hole in spots(h, ft, random.Random(f"{h['course']} {h['number']} {mode} {ft} {kind} {seed}")):
        if not fair_spots(h, ball, hole, near):
            continue
        ball, hole = millimeters(ball), millimeters(hole)
        m = measure(h, ball, hole)
        life = liveliness(m, kind)
        if m[3] > line or life is None:
            continue
        found.append((life, ball, hole))
        if len(found) >= ENOUGH:
            break
    for _, ball, hole in sorted(found, reverse=True):
        if line_in(h, ball, hole, g.STIMP[mode]):
            return {"ball": ball, "hole": hole}
    return None


def mixed(holes, mode):
    m = [measure(h, h["putts"][mode]["ball"], h["putts"][mode]["hole"]) for h in holes]
    return max(r[0] for r in m) >= 2 and min(r[0] for r in m) <= -2 and max(abs(r[1]) for r in m) >= 1.02


def mix(holes, mode):
    """Swap putts until the nine holds an uphill, a downhill and a sidehill one."""
    if mixed(holes, mode):
        return True
    for kind in ("up", "down", "side"):
        for i, h in enumerate(holes):
            old = h["putts"][mode]
            new = place(h, g.LENGTHS[mode][i], mode, kind, 1)
            if new:
                h["putts"][mode] = new
                if mixed(holes, mode):
                    return True
                h["putts"][mode] = old
    return False


def putts_for(slug):
    with open(os.path.join(HERE, "cache", slug + ".json")) as fh:
        c = json.load(fh)
    trouble = []
    for i, h in enumerate(c["holes"]):
        h["putts"] = {}
        for mode in g.LENGTHS:
            ft, kind = g.LENGTHS[mode][i % 9], KIND[mode][i % 9]
            for want, seed in [(kind, 0), ("side", 0), ("up", 0), ("down", 0)] + [("", n) for n in range(12)]:
                p = place(h, ft, mode, want, seed)
                if p:
                    break
            if p:
                h["putts"][mode] = p
            else:
                trouble.append(f"hole {h['number']} {mode} {ft} ft")
    if not trouble:
        for a in (0, 9):
            for mode in g.LENGTHS:
                if not mix(c["holes"][a:a + 9], mode):
                    trouble.append(f"holes {a + 1} to {a + 9} {mode}: not a mix of up, down and side")
    if not trouble:
        for h in c["holes"]:
            h["packed"] = packed(h)
    pars = [h["number"] for h in c["holes"] if h["par"] not in (3, 4, 5)]
    if pars:
        trouble.append(f"no par on holes {pars}")
    return slug, c, trouble


def size(p):
    return abs(sum(x1 * y2 - x2 * y1 for (x1, y1), (x2, y2) in zip(p, p[1:] + p[:1]))) / 2


def shapes(h):
    """The hole's shapes as steps in decimeters, [kind, x, y, dx, dy, ...]. Far from the green, small sand goes."""
    out = []
    for kind, p in h["feat"]:
        gap = min(math.hypot(*q) for q in p)
        if kind == "green" and gap < 1 or kind == "bunker" and gap > 60 and size(p) < 100 or gap > 60 and size(p) < 25 or kind == "tee" and size(p) < 60:
            continue
        unit = 1 if gap < 60 else 10  # whole meters are plenty on the hole map
        q = [[round(v * 10 / unit) * unit for v in xy] for xy in p]
        q = [a for a, b in zip(q, [None] + q) if a != b]
        if len(q) < 3:
            continue
        flat = [kind, *q[0]]
        for a, b in zip(q, q[1:]):
            flat += [b[0] - a[0], b[1] - a[1]]
        out.append(flat)
    return out


def coarse(h):
    """Heights to a centimeter more than 3 m off the green, where no putt is read. Exact on it and around it."""
    ring = [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n)
            for a, b in zip(h["green"], h["green"][1:] + h["green"][:1])
            for n in [max(1, math.ceil(math.dist(a, b)))] for i in range(n)]
    ring = np.array(ring)
    out = []
    for k, z in enumerate(h["z_mm"]):
        x, y = h["x0"] + k % h["nx"] * h["step"], h["y0"] + k // h["nx"] * h["step"]
        near = g.on_green(h, x, y) or np.min((ring[:, 0] - x) ** 2 + (ring[:, 1] - y) ** 2) < 9
        out.append(z if near else round(z / 10) * 10)
    return out


def packed(h):
    keep = {k: h[k] for k in ("number", "course", "par", "yards", "green", "line", "x0", "y0", "step", "nx", "ny", "putts")}
    keep["feat"] = shapes(h)
    keep["z"] = g.pack_heights(coarse(h), h["nx"])
    return keep


def write(name, course, holes, surveys, modes=("regular", "major")):
    d = dict(course=course, license="ODbL-1.0", modes=list(modes), surveys=surveys, holes=[h.get("packed") or packed(h) for h in holes])
    path = os.path.join(DATA, name + ".json")
    with open(path, "w") as fh:
        json.dump(d, fh, separators=(",", ":"))
    return os.path.getsize(path)


def survey_row(c):
    return dict(course=c["course"], dataset=c["dataset"], flown=c["flown"], read=c["read"])


def coached(h, ball, hole, side):
    """The practice putt, hit the way the page coaches it."""
    dx, dy = hole[0] - ball[0], hole[1] - ball[1]
    L = math.hypot(dx, dy)
    rise = (g.height(h, *hole) - g.height(h, *ball)) / IN
    plays = g.plays_like_ft(L / FT, rise, 10)
    r = g.count_read(h, ball, hole)
    aim = r["aim_in"] * IN if side else 0
    tx, ty = dx - dy / L * aim, dy + dx / L * aim
    s = g.dot_speed(math.floor(plays + 0.5), 10) / math.hypot(tx, ty)
    return plays, r, g.roll(h, ball, (tx * s, ty * s), hole, 10)["holed"]


def practice(c):
    """Three teaching putts that go in when the reader does what the page says."""
    rnd = random.Random("practice")
    out, used = [], set()
    for kind, ft in (("up", 8), ("down", 8), ("side", 12)):
        best = None
        for h in c["holes"]:
            if h["number"] in used:
                continue
            for seed in range(6):
                xs, ys = zip(*h["green"])
                for _ in range(700):
                    x, y, a = rnd.uniform(min(xs), max(xs)), rnd.uniform(min(ys), max(ys)), rnd.uniform(0, 2 * math.pi)
                    ball = [round(x - ft * FT * math.cos(a), 3), round(y - ft * FT * math.sin(a), 3)]
                    hole = [round(x, 3), round(y, 3)]
                    if not g.on_green(h, *hole) or not g.on_green(h, *ball) or steep(h, x, y) > 3:
                        continue
                    if edge(h["green"], *hole) < EDGE[0] or edge(h["green"], *ball) < EDGE[1]:
                        continue
                    rise, side, _, top = measure(h, ball, hole)
                    if top > 5 or max(steep(h, x + r * math.cos(k * math.pi / 8), y + r * math.sin(k * math.pi / 8))
                                      for r in (0.3, 0.6, 0.9) for k in range(16)) > 3.05:
                        continue
                    if kind == "up" and not 2.6 <= rise <= 4.4 or kind == "down" and not -3.2 <= rise <= -1.8 or kind == "side" and abs(rise) > 0.9:
                        continue
                    plays, r, goes = coached(h, ball, hole, kind == "side")
                    n = abs(r["count"])
                    if not goes or (n if kind != "side" else not 5 <= n <= 8 or any(s % 1 or s * r["count"] <= 0 for s in r["squares"])):
                        continue
                    v = g.solve(h, ball, hole, 10)
                    off = abs(math.atan2(v[1], v[0]) - math.atan2(hole[1] - ball[1] + (hole[0] - ball[0]) / (ft * FT) * r["aim_in"] * IN * (kind == "side"),
                                                                 hole[0] - ball[0] - (hole[1] - ball[1]) / (ft * FT) * r["aim_in"] * IN * (kind == "side")))
                    if best is None or off < best[0]:
                        best = (off, h, ball, hole)
        used.add(best[1]["number"])
        out.append(dict(best[1], packed=None, putts={"regular": {"ball": best[2], "hole": best[3]}}))
    return out


def famous_hole(p):
    """The hole a famous putt was made on, with our ball and hole on it, and the survey it came from."""
    if "nine" in p:
        with open(os.path.join(DATA, p["nine"] + ".json")) as fh:
            d = json.load(fh)
        h = next(h for h in d["holes"] if h["number"] == p["hole_number"])
        ground, survey = dict(h, z_mm=g.unpack_heights(h["z"], h["nx"])), d["surveys"]
    else:
        with open(os.path.join(HERE, "cache", p["id"] + ".json")) as fh:
            c = json.load(fh)
        ground, survey = c["holes"][0], [survey_row(c)]
        h = packed(dict(ground, putts={}))
    a, L = math.radians(p["at"]), p["ft"] * FT
    hole = list(p["hole"])
    ball = [round(hole[0] + L * math.cos(a), 3), round(hole[1] + L * math.sin(a), 3)]
    if not g.on_green(ground, *ball) or edge(ground["green"], *hole) < 2.4:
        raise SystemExit(f"{p['id']}: the ball is off the green, or the hole is too near its edge")
    v = g.solve(ground, ball, hole, 10)
    if not g.roll(ground, ball, v, hole, 10)["holed"]:
        raise SystemExit(f"{p['id']}: no line goes in")
    return dict(h, packed=dict(h, putts={"regular": {"ball": ball, "hole": hole}})), survey


def repeats(day, famous_course):
    """A mix that already has the famous putt's course among its first eight holes. The 9th would name it twice."""
    return day["course"] is None and famous_course in day["courses"]["regular"]


def spaced(row):
    """A week apart at least, across the repeat."""
    return all(row[i] != row[(i + k) % len(row)] for i in range(len(row)) for k in range(1, 7))


def cast(days):
    """`ninth` and `famous` for each day. Counted across the repeat, as the calendar starts again when it runs out."""
    n, ids, course = len(days), [p["id"] for p in FAMOUS], {p["id"]: p["course"] for p in FAMOUS}
    first = next(i for i, d in enumerate(days) if d["date"] == RELEASE)
    ninth = [ids[(i - first) % len(ids)] for i in range(n)]
    ninth[-6:] = ids[6:12]  # the calendar ends in mid-turn, and the best known would be back within days
    for i in range(first, n):
        if not repeats(days[i], course[ninth[i]]):
            continue
        for j in sorted(range(first, n), key=lambda j: (abs(j - i), -j)):  # trade with the nearest day that breaks no rule
            other = list(ninth)
            other[i], other[j] = ninth[j], ninth[i]
            if spaced(other) and not any(repeats(days[k], course[other[k]]) for k in (i, j)):
                ninth = other
                break
        else:
            raise SystemExit(f"{days[i]['date']}: no famous 9th fits this mix")
    famous = []
    for i in range(n):
        ahead = {ninth[(i + k) % n] for k in range(8)}
        start = (i - first + 10) % len(ids)  # half a turn from the 9th hole, so the best known come early in both
        last = {q: k for k, q in enumerate(famous)}
        fair = [q for q in ids[start:] + ids[:start] if q not in ahead and course[q] != course[ninth[i]]
                and q not in famous[max(0, i - 6):] and q not in famous[:max(0, 7 - (n - i))]]  # a week apart at least
        famous.append(min(fair, key=lambda q: last.get(q, -1)))
    return ninth, famous


def famous():
    """The famous putts, their list and the calendar."""
    for p in FAMOUS:
        h, survey = famous_hole(p)
        write("famous-" + p["id"], p["course"], [h], survey, ["regular"])
    rows = [dict({k: p[k] for k in ("id", "player", "event", "year", "course", "place")}, hole=p["hole_number"], ft=p["ft"], **{"for": p["stroke"]},
                 why=p["why"], story=p["story"], placed=p["placed"], sources=[dict(title=t, url=u) for t, u in p["sources"]]) for p in FAMOUS]
    with open(os.path.join(DATA, "famous.json"), "w") as fh:
        json.dump({"putts": rows}, fh, separators=(",", ":"), ensure_ascii=False)
    calendar()
    print(len(rows), "famous putts on", len({p["course"] for p in FAMOUS}), "courses")


def calendar():
    """The calendar's `ninth`, `famous` and, on a mix, `courses`."""
    path = os.path.join(DATA, "days.json")
    with open(path) as fh:
        days = json.load(fh)["days"]
    for d in days:
        if d["course"] is None:
            names = {}
            for mode in g.LENGTHS:
                with open(os.path.join(DATA, d[mode] + ".json")) as fh:
                    names[mode] = [h["course"] for h in json.load(fh)["holes"]]
            d["courses"] = dict(names, regular=names["regular"][:8])  # the famous putt takes the 9th
    for d, ninth, one in zip(days, *cast(days)):
        d.update(ninth=ninth, famous=one)
    with open(path, "w") as fh:
        json.dump({"days": days}, fh, separators=(",", ":"))


def main(first):
    slugs = [s for s in TURN if os.path.exists(os.path.join(HERE, "cache", s + ".json"))]
    good = {}
    with ProcessPoolExecutor() as ex:
        for slug, c, trouble in ex.map(putts_for, slugs):
            print(slug, "OK" if not trouble else trouble, flush=True)
            if not trouble:
                good[slug] = c
    if len(good) < 9:
        raise SystemExit(f"only {len(good)} courses qualify; the contract needs nine")
    os.makedirs(DATA, exist_ok=True)
    for f in os.listdir(DATA):
        if f.endswith(".json"):
            os.remove(os.path.join(DATA, f))
    big = 0
    for slug, c in good.items():
        for end, a in (("front", 0), ("back", 9)):
            big = max(big, write(f"{slug}-{end}", c["course"], c["holes"][a:a + 9], [survey_row(c)]))
    names = list(good)
    rnd, seen = random.Random("mix"), []
    while len(seen) < MIXES:
        order = rnd.sample(names, 9)
        ends = [[good[s]["holes"][a + k] for k, s in enumerate(order)] for a in (0, 9)]
        fresh = all(sum(x == y for x, y in zip(order, o)) <= 1 for o in seen)
        if not fresh or not all(mixed(holes, mode) for holes in ends for mode in g.LENGTHS):
            continue
        seen.append(order)
        for end, holes in zip(("front", "back"), ends):
            big = max(big, write(f"mix-{len(seen)}-{end}", None, holes, [survey_row(good[s]) for s in order]))
    teach = good[names[-1]]
    write("practice", None, practice(teach), [survey_row(teach)], ["regular"])
    days, k, m = [], 0, 0
    for i in range(WEEKS * 7):
        d = first + dt.timedelta(i)
        row = {"date": d.strftime("%Y%m%d")}
        if d.weekday() == 5:
            row.update(course=None, regular=f"mix-{m % MIXES + 1}-front", major=f"mix-{m % MIXES + 1}-back")
            m += 1
        else:
            s = names[k % len(names)]
            ends = ("front", "back") if (k // len(names)) % 2 == 0 else ("back", "front")
            row.update(course=good[s]["course"], regular=f"{s}-{ends[0]}", major=f"{s}-{ends[1]}")
            k += 1
        days.append(row)
    with open(os.path.join(DATA, "days.json"), "w") as fh:
        json.dump({"days": days}, fh, separators=(",", ":"))
    print(len(good), "courses,", MIXES, "mixes, largest file", round(big / 1024), "KB")
    famous()


if __name__ == "__main__":
    if sys.argv[1:] == ["calendar"]:
        sys.exit(calendar())
    if sys.argv[1:] == ["famous"]:
        sys.exit(famous())
    main(dt.datetime.strptime(sys.argv[1] if len(sys.argv) > 1 else "20261230", "%Y%m%d").date())
