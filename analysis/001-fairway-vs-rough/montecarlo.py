"""Chance of hitting the green, by handicap, distance and lie.

How far a shot misses comes from published proximity: the Arccos median miss as a
percentage of distance for amateurs, the PGA Tour mean miss in feet for the tour. The
player aims at the pin, and the pin can sit anywhere on a round green. One number is
fitted: the green's radius.

The July 2026 version read far too low for higher handicaps and high for the tour. README.md says what changed and why.
"""
from functools import lru_cache

import numpy as np

from data import (GIR50_DISTANCE_YD, GIR_10_AT_137, GOLFTEC_DEPTH_YD, PROX_DIST_MID, PROX_PCT,
                  ROUGH_SEVERITY, TOUR_FAIRWAY_ROUGH_FT, TOUR_GIR, TOUR_PROX_FT)

N = 100_000
TIERS = ["tour", 0, 5, 10, 15, 20, 25, 30]

# Fitted by fit_green_radius(). It is larger than a typical green because it also absorbs
# what a round green and a normal miss pattern leave out. Do not read it as a measurement.
GREEN_RADIUS_YD = 18.0

# One set of draws for every tier, distance and lie, so two results differ because the
# inputs differ and never because the dice did.
_rng = np.random.default_rng(42)
_Z_WIDTH, _Z_DEPTH = _rng.normal(size=(2, N))
_PIN_ANGLE = _rng.uniform(0, 2 * np.pi, N)
_PIN_RADIUS = np.sqrt(_rng.uniform(0, 1, N))  # uniform over the green's area

# ---------------------------------------------------------------------------
# Shape: how much longer than wide the pattern is. GOLFTEC 7-iron fitting data at 0, 8 and
# 13 handicap, extrapolated past 13. Only this ratio is used. The July version also took
# the size of the miss from here, which put a 20-handicap's typical miss at 33 yards from
# 150 where Arccos measures 22.
# ---------------------------------------------------------------------------
_WIDTH_ANCHORS = {0: 8.0, 8: 16.0, 13: 17.0}  # the 8.0 scratch width is assumed; GOLFTEC published deltas


def _shape_curve(anchors, hcp, decay_span=10.0):
    xs = sorted(anchors)
    if hcp <= xs[-1]:
        return float(np.polyval(np.polyfit(xs, [anchors[x] for x in xs], 2), hcp))
    slope = (anchors[xs[-1]] - anchors[xs[-2]]) / (xs[-1] - xs[-2])
    return anchors[xs[-1]] + slope * decay_span / np.log(2) * (1 - 0.5 ** ((hcp - xs[-1]) / decay_span))


def depth_to_width(tier):
    hcp = 0 if tier == "tour" else tier
    return _shape_curve(GOLFTEC_DEPTH_YD, hcp) / _shape_curve(_WIDTH_ANCHORS, hcp)


# ---------------------------------------------------------------------------
# Size: the typical miss in yards.
# ---------------------------------------------------------------------------
def median_miss_yd(tier, distance_yd):
    """Amateur median distance from the pin, from the fairway. 0, 10 and 20 are the published
    columns. 5 and 15 are interpolated and land within 0.7 points of the published ones. 25 and 30 follow the straight line through the published
    three. Past 223 yards the last published percentage holds."""
    published = [float(np.interp(distance_yd, PROX_DIST_MID, PROX_PCT[h])) for h in (0, 10, 20)]
    if tier <= 20:
        pct = np.interp(tier, (0, 10, 20), published)
    else:
        pct = np.polyval(np.polyfit((0, 10, 20), published, 1), tier)
    return float(pct) / 100 * distance_yd  # the July version left out this multiplication


def tour_mean_miss_yd(distance_yd):
    """Tour mean distance from the pin, from the fairway. Published from 100 to 200 yards.
    Outside that it keeps the nearest band's ratio to a scratch amateur."""
    mids = sorted(TOUR_PROX_FT)
    ratios = [TOUR_PROX_FT[d] / 3 / median_miss_yd(0, d) for d in mids]
    return float(np.interp(distance_yd, mids, ratios)) * median_miss_yd(0, distance_yd)


# From the rough a tour pro finishes 1.51 times as far from the pin (published, both bands agree).
TOUR_ROUGH_FACTOR = float(np.mean([rough / fairway for fairway, rough in TOUR_FAIRWAY_ROUGH_FT.values()]))


@lru_cache(maxsize=None)
def _unscaled_misses(tier):
    """(depth, typical miss) of the draws before they are sized in yards: the mean for the tour, the median for amateurs."""
    depth = _Z_DEPTH * depth_to_width(tier)
    radial = np.hypot(_Z_WIDTH, depth)
    depth.flags.writeable = False  # every distance and lie shares it
    return depth, radial.mean() if tier == "tour" else np.median(radial)


@lru_cache(maxsize=4)
def _pin_offsets(radius_yd):
    pin = _PIN_RADIUS * radius_yd
    x, y = pin * np.cos(_PIN_ANGLE), pin * np.sin(_PIN_ANGLE)
    x.flags.writeable = y.flags.writeable = False
    return x, y


def miss_pattern(distance_yd, tier, lie="fairway", severity="moderate"):
    """(width, depth) of every simulated miss from the pin, in yards."""
    depth, typical = _unscaled_misses(tier)
    scale = (tour_mean_miss_yd(distance_yd) if tier == "tour" else median_miss_yd(tier, distance_yd)) / typical
    width, depth = _Z_WIDTH * scale, depth * scale
    if lie == "rough":
        sev = ROUGH_SEVERITY[severity]
        if tier == "tour":
            grow = 1 + (TOUR_ROUGH_FACTOR - 1) * sev
            width, depth = width * grow, depth * grow
        else:
            # An assumption carried over from July: rough widens the pattern and leaves the
            # ball short. Broadie (2008) has amateur figures by score band, and they grow
            # less than this does. README.md, Limits, compares the two.
            width, depth = width * (1 + 0.15 * sev), depth * (1 + 0.35 * sev) - 2.0 * sev
    return width, depth


def landing_spots(distance_yd, tier, lie="fairway", severity="moderate", radius_yd=GREEN_RADIUS_YD):
    """(x, y) of every shot from the center of the green, with the pin anywhere on it."""
    width, depth = miss_pattern(distance_yd, tier, lie, severity)
    pin_x, pin_y = _pin_offsets(radius_yd)
    return width + pin_x, depth + pin_y


@lru_cache(maxsize=None)  # the draws are fixed, so the same shot always gives the same answer
def gir_pct(distance_yd, tier, lie="fairway", severity="moderate", radius_yd=GREEN_RADIUS_YD):
    x, y = landing_spots(distance_yd, tier, lie, severity, radius_yd)
    return float(np.mean(np.hypot(x, y) <= radius_yd) * 100)


# ---------------------------------------------------------------------------
# Fit and check
# ---------------------------------------------------------------------------
FIT_TARGETS = ([(d, tier, 50.0) for tier, d in GIR50_DISTANCE_YD.items()]
               + [(137, 10, GIR_10_AT_137)]
               + [(d, "tour", TOUR_GIR[d]) for d in (137.5, 162.5)])
HELD_OUT = (112.5, "tour", TOUR_GIR[112.5])  # never used in the fit


def fit_green_radius():
    def error(radius):
        return sum((gir_pct(d, t, radius_yd=radius) - want) ** 2 for d, t, want in FIT_TARGETS)
    return float(min(np.arange(12.0, 24.01, 0.5), key=error))


if __name__ == "__main__":
    print("fitted green radius:", fit_green_radius())
    for d, t, want in FIT_TARGETS + [HELD_OUT]:
        print(f"{t!s:>5} @ {d:>5} yd  model {gir_pct(d, t):5.1f}  published {want}", "" if (d, t, want) in FIT_TARGETS else "(held out)")
    for t in TIERS:
        print(t, [round(gir_pct(d, t)) for d in (60, 100, 125, 150, 175, 200, 250)],
              "rough 150:", [round(gir_pct(150, t, "rough", s)) for s in ROUGH_SEVERITY])
