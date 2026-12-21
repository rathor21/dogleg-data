"""Search check for best_aim (build attempts 2 and 3; not a contract test).

    python check_search.py            # about 2 minutes on 4 cores

1. Box edge: for 120 cases (5 presets x handicap 0, 10, 18, 24, 28, 30 x 90, 150, 200, 220 yd),
   best_aim must equal or beat every 1 yd probe along the search-box edge, corners included.
2. Brute force: on six long-range cases, best_aim against a 0.5 yd lattice over the whole box.
All evaluations run at n_grid 121, the verdict grid. Exit code 1 on an edge miss or a
brute-force gap over 0.0011 strokes.
"""

import math
import sys
from multiprocessing import Pool

import aim

HANDICAPS = (0, 10, 18, 24, 28, 30)
DISTANCES = (90, 150, 200, 220)
BRUTE = [("long-narrow-water-short", h, d) for h, d in ((18, 220), (20, 200), (24, 220), (28, 200), (28, 220), (30, 220))]
BRUTE_TOL = 0.0011


def _line(lim, step):
    k = int(math.floor(lim / step + 1e-9))
    return sorted({*(i * step for i in range(-k, k + 1)), -lim, lim})


def _e(hole, h, d, x, y):
    return aim.evaluate(hole, h, d, (x, y))["expected"]


def edge_case(args):
    p, h, d = args
    hole = aim.PRESETS[p]
    b = aim.best_aim(hole, h, d)
    bx, by = aim.search_box(aim.make_hole(hole["width_yd"], hole["depth_yd"], hole["pin"], hole["hazards"]))
    probes = [(x, y) for x in _line(bx, 1.0) for y in (-by, by)] + [(x, y) for y in _line(by, 1.0) for x in (-bx, bx)]
    ev = min((_e(hole, h, d, x, y), x, y) for x, y in probes)
    return p, h, d, b["expected"], b["aim"], ev


def brute_case(args):
    p, h, d = args
    hole = aim.PRESETS[p]
    b = aim.best_aim(hole, h, d)
    bx, by = aim.search_box(aim.make_hole(hole["width_yd"], hole["depth_yd"], hole["pin"], hole["hazards"]))
    bf = min((_e(hole, h, d, x, y), x, y) for x in _line(bx, 0.5) for y in _line(by, 0.5))
    return p, h, d, b["expected"], b["aim"], bf


def main():
    cases = [(p, h, d) for p in aim.PRESETS for h in HANDICAPS for d in DISTANCES]
    bad = 0
    with Pool() as pool:
        edge = pool.map(edge_case, cases)
        worst = max(e - ev[0] for _, _, _, e, _, ev in edge)
        miss = [r for r in edge if r[3] - r[5][0] > 1e-9]
        print(f"edge: {len(edge)} cases, {len(miss)} misses, worst best_aim minus best edge probe {worst:+.2e}")
        for p, h, d, e, a, ev in miss:
            print(f"  MISS {p} {h}/{d}: best_aim {a} {e:.5f}, edge probe ({ev[1]}, {ev[2]}) {ev[0]:.5f}")
        bad += len(miss)
        for p, h, d, e, a, bf in pool.map(brute_case, BRUTE):
            gap = e - bf[0]
            flag = "" if gap <= BRUTE_TOL else "  OVER"
            bad += gap > BRUTE_TOL
            print(f"brute {p} {h}/{d}: best_aim ({a[0]:.3f}, {a[1]:.3f}) {e:.5f}, lattice ({bf[1]}, {bf[2]}) {bf[0]:.5f}, gap {gap:+.5f}{flag}")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
