"""Search check for best_aim (build attempts 2 to 4; not a contract test).

    python check_search.py            # about 8 minutes on 4 cores
    python check_search.py --quick    # edge check only, no brute force, about 1 minute

Cases (seeded, the same on every run):
  - presets: 5 presets x handicap 0, 10, 16, 18, 24, 26, 28, 30 x 90, 150, 200, 220 yd (160);
  - random: random greens, pins and 0 to 3 random hazards, handicap 0 to 30, 60 to 220 yd (200);
  - back pins: long narrow greens with the pin near the back, water or a bunker short,
    handicap 15 to 30, 150 to 220 yd (60);
  - options: narrow or long greens with water short, handicap 15 to 30, 150 to 220 yd, each with
    one of a random ratio, a random override, a random water_extra or n_grid 61 to 151 (60).
1. Box edge: on every case, best_aim must equal or beat every 0.5 yd probe along each of the
   four search-box edges (left, right, short, long), corners included.
2. Brute force: on a sample of cases (the closest edge calls, a stride of the rest and
   BRUTE_NAMED), best_aim against a 0.5 yd lattice over the whole box.
All evaluations run at the case's n_grid (121, the verdict grid, unless the case sets one).
Exit code 1 on an edge miss or a brute-force gap over 0.0011 strokes.
"""

import math
import random
import sys
from multiprocessing import Pool

import aim

HANDICAPS = (0, 10, 16, 18, 24, 26, 28, 30)
DISTANCES = (90, 150, 200, 220)
BRUTE_TOL = 0.0011
# Brute force always covers these: the holes where attempt 3 stopped inside the box short of an
# edge optimum (26/200 by 0.0054 strokes, the gate's holdout H2 shape).
BRUTE_NAMED = [("preset long-narrow-water-short", h, d) for h, d in ((16, 220), (26, 200), (26, 220), (28, 200))]
PROBE_STEP = 0.5
SEED = 8


def _line(lim, step):
    k = int(math.floor(lim / step + 1e-9))
    return sorted({*(i * step for i in range(-k, k + 1)), -lim, lim})


def _e(hole, h, d, x, y, opts):
    return aim.evaluate(hole, h, d, (x, y), **opts)["expected"]


def _rand_pin(rng, w, d, back=False):
    while True:
        if back:
            x = rng.uniform(-0.2, 0.2) * w
            y = rng.uniform(0.3, 0.46) * d
        else:
            x = rng.uniform(-0.48, 0.48) * w
            y = rng.uniform(-0.48, 0.48) * d
        x, y = round(x, 1), round(y, 1)
        if (x / (w / 2)) ** 2 + (y / (d / 2)) ** 2 <= 0.9:
            return (x, y)


def _rand_hazard(rng, side=None, kind=None):
    return {
        "kind": kind or rng.choice(aim.HAZARD_KINDS),
        "side": side or rng.choice(aim.HAZARD_SIDES),
        "gap_yd": float(rng.choice((0, 0, 1, 2, 3, 5, 8, 12))),
        "width_yd": float(rng.choice((3, 5, 8, 12, 20, 30, 40))),
        "length_yd": rng.choice((None, None, 10.0, 20.0, 30.0, 50.0)),
    }


def cases():
    out = [(f"preset {p}", aim.PRESETS[p], h, d, {}) for p in aim.PRESETS for h in HANDICAPS for d in DISTANCES]
    rng = random.Random(SEED)
    for k in range(200):
        w, d = float(rng.randint(15, 45)), float(rng.randint(15, 45))
        sides = rng.sample(aim.HAZARD_SIDES, rng.randint(0, 3))
        hole = {"width_yd": w, "depth_yd": d, "pin": _rand_pin(rng, w, d),
                "hazards": [_rand_hazard(rng, side=s) for s in sides]}
        out.append((f"random {k}", hole, rng.randint(0, 30), rng.choice((60, 90, 120, 150, 180, 200, 220)), {}))
    for k in range(60):
        w, d = float(rng.randint(15, 25)), float(rng.randint(34, 45))
        hz = [_rand_hazard(rng, side="short", kind=rng.choice(("water", "water", "bunker")))]
        if rng.random() < 0.5:
            hz.append(_rand_hazard(rng, side=rng.choice(("left", "right"))))
        hole = {"width_yd": w, "depth_yd": d, "pin": _rand_pin(rng, w, d, back=True), "hazards": hz}
        out.append((f"backpin {k}", hole, rng.randint(15, 30), rng.choice((150, 180, 200, 210, 220)), {}))
    for k in range(60):
        w, d = float(rng.randint(15, 30)), float(rng.randint(20, 45))
        hz = [_rand_hazard(rng, side="short", kind="water")]
        if rng.random() < 0.5:
            hz.append(_rand_hazard(rng, side=rng.choice(("left", "right", "long"))))
        hole = {"width_yd": w, "depth_yd": d, "pin": _rand_pin(rng, w, d, back=rng.random() < 0.5), "hazards": hz}
        opts = rng.choice((
            {"ratio": round(rng.uniform(*aim.RATIO_RANGE), 2)},
            {"override": (round(rng.uniform(3, 20), 1), round(rng.uniform(5, 35), 1))},
            {"water_extra": round(rng.uniform(0, 2), 2)},
            {"n_grid": rng.choice((61, 81, 101, 151))},
        ))
        out.append((f"options {k} {opts}", hole, rng.randint(15, 30), rng.choice((150, 180, 200, 220)), opts))
    return out


def edge_case(c):
    name, hole, h, d, opts = c
    b = aim.best_aim(hole, h, d, **opts)
    bx, by = aim.search_box(aim.make_hole(hole["width_yd"], hole["depth_yd"], hole["pin"], hole["hazards"]))
    edges = {
        "left": [(-bx, y) for y in _line(by, PROBE_STEP)],
        "right": [(bx, y) for y in _line(by, PROBE_STEP)],
        "short": [(x, -by) for x in _line(bx, PROBE_STEP)],
        "long": [(x, by) for x in _line(bx, PROBE_STEP)],
    }
    best_edges = {k: min((_e(hole, h, d, x, y, opts), x, y) for x, y in pts) for k, pts in edges.items()}
    return name, h, d, b, best_edges


def brute_case(c):
    name, hole, h, d, opts = c
    b = aim.best_aim(hole, h, d, **opts)
    bx, by = aim.search_box(aim.make_hole(hole["width_yd"], hole["depth_yd"], hole["pin"], hole["hazards"]))
    bf = min((_e(hole, h, d, x, y, opts), x, y) for x in _line(bx, PROBE_STEP) for y in _line(by, PROBE_STEP))
    return name, h, d, b, bf


def main():
    quick = "--quick" in sys.argv
    cs = cases()
    bad = 0
    with Pool() as pool:
        edge = pool.map(edge_case, cs, chunksize=4)
        gaps = sorted(((b["expected"] - min(v[0] for v in be.values()), name, h, d, b, be) for name, h, d, b, be in edge), key=lambda r: -r[0])
        miss = [r for r in gaps if r[0] > 1e-9]
        n_edge = sum(r[4]["at_edge"] for r in gaps)
        print(f"edge: {len(edge)} cases ({n_edge} with an edge best aim), {len(miss)} misses")
        print("  closest: best_aim minus the best 0.5 yd edge probe (negative: best_aim wins)")
        for g, name, h, d, b, be in gaps[:8]:
            k = min(be, key=lambda s: be[s][0])
            print(f"  {g:+.5f} {name} {h}/{d}: best_aim ({b['aim'][0]:.3f}, {b['aim'][1]:.3f}) at_edge {b['at_edge']}, {k} probe ({be[k][1]}, {be[k][2]})")
        for g, name, h, d, b, be in miss:
            print(f"  MISS {name} {h}/{d}: {g:+.5f}")
        bad += len(miss)
        if not quick:
            # Brute force on a spread sample: the closest edge calls plus a fixed stride of the rest.
            order = [(r[1], r[2], r[3]) for r in gaps]
            pick = set(order[:6]) | set(order[6::40]) | set(BRUTE_NAMED)
            sample = [c for c in cs if (c[0], c[2], c[3]) in pick]
            worst = None
            for name, h, d, b, bf in pool.map(brute_case, sample):
                gap = b["expected"] - bf[0]
                worst = gap if worst is None else max(worst, gap)
                flag = "" if gap <= BRUTE_TOL else "  OVER"
                bad += gap > BRUTE_TOL
                print(f"brute {name} {h}/{d}: best_aim ({b['aim'][0]:.3f}, {b['aim'][1]:.3f}) {b['expected']:.5f}, lattice ({bf[1]}, {bf[2]}) {bf[0]:.5f}, gap {gap:+.5f}{flag}")
            print(f"brute: {len(sample)} cases, worst gap {worst:+.5f}")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
