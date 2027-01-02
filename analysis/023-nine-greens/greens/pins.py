"""The pool: a file for each green of the course nines and for each famous putt, with the putts a tournament deals from.

    python3 pins.py          writes site/nine-greens/pool/ and, beside the tests, its hashes and 200 strokes
    python3 pins.py breaks   prints the middle break of each length, in the pool and in today's nines

Reads site/nine-greens/data/, so it needs no survey. Each green gets six putts of each length: two uphill, two downhill and
two across, each the liveliest of a dozen that are fair by the rules of build.py. A green with no such putt of a kind takes
the liveliest of any kind. They are solved at the speed and the hole of today's regular nine, which tournaments play by.

A tournament stores a putt as its green and its place in `pins`, so a published file never changes. This script adds files,
and stops when one that is in the hashes would come out different. Every choice is seeded, so the same nines give the same files.
"""

import glob
import hashlib
import json
import math
import os
import random
import statistics
import sys
from concurrent.futures import ProcessPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))

import greens as g  # noqa: E402
from build import DATA, ENOUGH, RULES, fair_spots, line_in, liveliness, measure, millimeters, spots  # noqa: E402

SITE = os.path.normpath(os.path.join(DATA, ".."))
POOL = os.path.join(SITE, "pool")
HASHES = os.path.join(SITE, "tests", "pool-hashes.json")
STROKES = os.path.join(SITE, "tests", "pool-strokes.json")

# Two letters for each course. They are part of every putt's name, so they never change. fp is for the famous putts.
LETTERS = {"bb": "bethpage-black", "ch": "cog-hill-4", "hp": "harding-park", "mp": "memorial-park", "qu": "quarry", "sc": "tpc-scottsdale",
           "tn": "torrey-pines-north", "ts": "torrey-pines-south", "ws": "whistling-straits"}
LENGTHS = sorted(g.LENGTHS["regular"])
KINDS = ("up", "down", "side")
EACH = 2  # putts of each kind
SIX = EACH * len(KINDS)
APART = 1.5  # m between the balls or the holes of two putts of one length
GAME = g.game_rules(g.rules_for("", 3), "regular")  # tournaments play by row 3 of RULES
STROKE_COUNT = 200
FROZEN = "A published green never changes. Give the new one a new name."


def read(name):
    with open(os.path.join(DATA, name + ".json")) as fh:
        return json.load(fh)


def ground(hole):
    return dict(hole, z_mm=g.unpack_heights(hole["z"], hole["nx"]))


def six(h, name, ft):
    """Six putts of one length on one green as [ball, hole], from one run of spots."""
    near, line = RULES["regular"]
    found = {kind: [] for kind in (*KINDS, "any")}
    for ball, hole in spots(h, ft, random.Random(f"{name} {ft}")):
        ball, hole = millimeters(ball), millimeters(hole)
        if not fair_spots(h, ball, hole, near):
            continue
        m = measure(h, ball, hole)
        if m[3] > line:
            continue
        lives = {kind: life for kind in KINDS if (life := liveliness(m, kind)) is not None}
        for kind, life in lives.items():
            found[kind].append((life, ball, hole))
        if lives:
            found["any"].append((max(lives.values()), ball, hole))
        if all(len(found[kind]) >= EACH * ENOUGH for kind in KINDS):
            break
    taken = []

    def take(putts, n):
        """The liveliest of the n-th dozen that goes in and stands apart. Another dozen when that has none."""
        dozens = [sorted(putts[i:i + ENOUGH], reverse=True) for i in range(0, len(putts), ENOUGH)]
        for _, ball, hole in (p for dozen in dozens[n:] + dozens[:n] for p in dozen):
            if all(math.dist(ball, b) >= APART or math.dist(hole, c) >= APART for b, c in taken) and line_in(h, ball, hole, GAME["stimp"], GAME["cup"]):
                taken.append([ball, hole])
                return

    for kind in KINDS:
        for n in range(EACH):
            take(found[kind], n)
    for _ in range(SIX - len(taken)):
        take(found["any"], len(taken))
    if len(taken) < SIX:
        raise SystemExit(f"{name}: {len(taken)} putts of {ft} ft")
    return taken


def pins_of(job):
    name, hole, ft = job
    return [[*ball, *cup, ft] for ball, cup in six(ground(hole), name, ft)]


def pool_file(nine, hole, pins, **more):
    """One green in the form of a nine, with its putts as [ball x, ball y, hole x, hole y, feet]."""
    return dict(course=hole["course"], license=nine["license"], surveys=nine["surveys"], **more, pins=pins, holes=[{k: v for k, v in hole.items() if k != "putts"}])


def course_greens():
    """The greens of the course nines by their name in the pool, as (nine, hole)."""
    letters = {slug: two for two, slug in LETTERS.items()}
    nines = sorted(os.path.basename(p)[:-5] for p in glob.glob(os.path.join(DATA, "*-front.json")) + glob.glob(os.path.join(DATA, "*-back.json")))
    return dict(sorted((f"{letters[name.rsplit('-', 1)[0]]}{hole['number']:02d}", (nine, hole))
                       for name in nines if not name.startswith("mix-") for nine in [read(name)] for hole in nine["holes"]))


def famous(greens):
    """The famous putts as files of the pool. `on` is the pool's green a putt lies on."""
    on = {(hole["course"], hole["number"]): name for name, (_, hole) in greens.items()}
    files = {}
    for n, row in enumerate(read("famous")["putts"], 1):
        nine = read("famous-" + row["id"])
        hole = nine["holes"][0]
        putt = hole["putts"]["regular"]
        green = on.get((row["course"], row["hole"]))
        files[f"fp{n:02d}"] = pool_file(nine, hole, [[*putt["ball"], *putt["hole"], row["ft"]]], famous=row["id"], **({"on": green} if green else {}))
    return files


def index(files):
    """What a deal needs: the courses, how many pins of each length a green has, in the order of `lengths`, and the famous putts."""
    greens = {name: d for name, d in files.items() if "famous" not in d}
    return {"lengths": LENGTHS, "courses": {name[:2]: d["course"] for name, d in greens.items()},
            "greens": {name: [sum(p[4] == ft for p in d["pins"]) for ft in LENGTHS] for name, d in greens.items()},
            "famous": {name: {"id": d["famous"], **({"on": d["on"]} if "on" in d else {})} for name, d in files.items() if "famous" in d}}


def strokes(files):
    """Strokes from the pool's putts with where each ends: every fourth is the one that goes in, and the rest are off it in line and pace."""
    rnd = random.Random("strokes")
    out = []
    for k in range(STROKE_COUNT):
        name = rnd.choice(list(files))
        place = rnd.randrange(len(files[name]["pins"]))
        bx, by, hx, hy, _ = files[name]["pins"][place]
        h = ground(files[name]["holes"][0])
        vx, vy = g.solve(h, (bx, by), (hx, hy), GAME["stimp"], GAME["cup"])
        turn, pace = (0, 1) if k % 4 == 0 else (rnd.gauss(0, 0.06), rnd.uniform(0.6, 1.5))
        c, s = math.cos(turn) * pace, math.sin(turn) * pace
        v = [round(vx * c - vy * s, 4), round(vx * s + vy * c, 4)]  # a roll has no sines, so rounded strokes end alike on any machine
        r = g.roll(h, (bx, by), v, (hx, hy), GAME["stimp"], GAME["cup"])
        out.append({"green": name, "pin": place, "v": v, "holed": r["holed"], "end": r["end"], "lie": r["lie"]})
    return out


def text(d):
    return json.dumps(d, separators=(",", ":"))


def write(path, s):
    with open(path, "w") as fh:
        fh.write(s)


def publish(files, pool=POOL, hashes=HASHES):
    """Writes the files and adds the new ones to the hashes. Writes nothing when a published one would change."""
    texts = {f"{name}.json": text(d) for name, d in files.items()}
    shas = {name: hashlib.sha256(s.encode()).hexdigest() for name, s in texts.items()}
    known = {}
    if os.path.exists(hashes):
        with open(hashes) as fh:
            known = json.load(fh)
    changed = [name for name in shas if known.get(name, shas[name]) != shas[name]]
    if changed:
        raise SystemExit(f"{', '.join(changed)}: {FROZEN}")
    os.makedirs(pool, exist_ok=True)
    for name, s in texts.items():
        write(os.path.join(pool, name), s)
    write(hashes, json.dumps(dict(sorted({**known, **shas}.items())), indent=0) + "\n")


def main():
    greens = course_greens()
    jobs = [(name, hole, ft) for name, (_, hole) in greens.items() for ft in LENGTHS]
    pins = {name: [] for name in greens}
    with ProcessPoolExecutor() as ex:
        for (name, _, _), got in zip(jobs, ex.map(pins_of, jobs, chunksize=3)):
            pins[name] += got
    files = {**{name: pool_file(nine, hole, pins[name]) for name, (nine, hole) in greens.items()}, **famous(greens)}
    publish(files)
    write(os.path.join(POOL, "index.json"), text(index(files)))
    if not os.path.exists(STROKES):  # they are a record of how the roll was on the day they were written
        write(STROKES, "[\n" + ",\n".join(text(s) for s in strokes(files)) + "\n]\n")
    print(len(greens), "greens,", sum(map(len, pins.values())), "putts,", len(files) - len(greens), "famous putts")


def broke(job):
    """The length of each putt, its kind by the steeper of its two slopes, and how many inches from the hole it starts."""
    hole, pins = job
    h = ground(hole)
    out = []
    for bx, by, hx, hy, ft in pins:
        ball, cup = (bx, by), (hx, hy)
        rise, side, along, _ = measure(h, ball, cup)
        kind = "across" if abs(side) >= abs(along) else "up" if rise > 0 else "down"
        out.append((ft, kind, abs(g.break_in(ball, cup, g.solve(h, ball, cup, GAME["stimp"], GAME["cup"])))))
    return out


def breaks():
    """Today's nines have one kind of putt at most lengths and the pool has three, so the table compares kind with kind as well."""
    greens = course_greens()
    today, pool = [], []
    for name, (_, hole) in greens.items():
        putt = hole["putts"]["regular"]
        with open(os.path.join(POOL, name + ".json")) as fh:
            d = json.load(fh)
        today.append((hole, [[*putt["ball"], *putt["hole"], g.LENGTHS["regular"][(hole["number"] - 1) % 9]]]))
        pool.append((d["holes"][0], d["pins"]))
    with ProcessPoolExecutor() as ex:
        old, new = ([r for rows in ex.map(broke, jobs) for r in rows] for jobs in (today, pool))
    middle = statistics.median
    print("| Feet | Today, all | Pool, all | | Kind | Today | Pool | |\n|---|---|---|---|---|---|---|---|")
    for ft in LENGTHS:
        was, now = [r for r in old if r[0] == ft], [r for r in new if r[0] == ft]
        a, b = middle(r[2] for r in was), middle(r[2] for r in now)
        row = [ft, f"{a:.1f} in", f"{b:.1f} in", f"{round(100 * (b / a - 1)):+d}%"]
        kind = statistics.mode(r[1] for r in was)
        was, now = [r[2] for r in was if r[1] == kind], [r[2] for r in now if r[1] == kind]
        a, b = middle(was), middle(now)
        print("|", " | ".join(map(str, [*row, kind, f"{a:.1f} in ({len(was)})", f"{b:.1f} in ({len(now)})", f"{round(100 * (b / a - 1)):+d}%"])), "|")


if __name__ == "__main__":
    sys.exit(breaks() if sys.argv[1:] == ["breaks"] else main())
