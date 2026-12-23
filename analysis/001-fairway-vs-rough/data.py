"""
Source data for the fairway-vs-rough handicap analysis.
All values transcribed directly from cited primary sources - see README/citations.
"""

# ---------------------------------------------------------------------------
# TOUR: Broadie (2011), "Assessing Golfer Performance on the PGA TOUR",
# Interfaces / Columbia GSB working paper, Table 9. N > 8,000,000 ShotLink shots,
# 2003-2010. Average strokes to complete the hole, PGA TOUR golfers.
# ---------------------------------------------------------------------------
TOUR_DIST = [10,20,30,40,50,60,70,80,90,100,120,140,160,180,200,220,240,260]
TOUR_FAIRWAY = [2.18,2.40,2.52,2.60,2.66,2.70,2.72,2.75,2.77,2.80,2.85,2.91,2.98,3.08,3.19,3.32,3.45,3.58]
TOUR_ROUGH   = [2.34,2.59,2.70,2.78,2.87,2.91,2.93,2.96,2.99,3.02,3.08,3.15,3.23,3.31,3.42,3.53,3.64,3.74]

# ---------------------------------------------------------------------------
# AMATEUR: Lou Stagner / Arccos Golf database (~600M-1B shots), published in
# Stagner's newsletter "Fairway vs Rough" (#58, and Newsletter #2). Table gives,
# for a given fairway distance, the ROUGH distance a golfer of a given handicap
# INDEX would need to be at to average the SAME number of strokes to hole out.
# i.e. "yards in fairway" ties with "table value" yards in rough.
# ---------------------------------------------------------------------------
AM_DIST = [20,30,40,50,60,70,80,90,100,110,120,130,140,150,160,170,180,190,200,210,220,230,240,250]
AM_TIE = {
    0:  [14,26,33,37,40,41,49,67,74,84,91,101,110,121,135,148,161,175,187,200,210,219,230,241],
    5:  [15,26,33,37,41,44,51,63,70,80,87,102,114,125,138,150,163,174,188,200,212,225,234,245],
    10: [14,24,33,37,42,45,52,58,68,79,91,103,116,127,140,153,164,177,189,200,213,225,238,249],
    15: [15,23,29,36,42,45,52,58,68,83,94,105,116,129,143,155,166,179,190,203,215,226,239,251],
    20: [16,23,29,35,43,47,53,60,73,86,96,104,118,133,145,156,169,181,194,205,216,229,241,253],
}

# ---------------------------------------------------------------------------
# Rough severity scaling. Anchored to USGA/R&A "Golfer Model" simulation
# (R22-13, Nov 2021): relative change in average PGA TOUR hole score vs.
# "Primary" (typical) rough baseline:
#   Intermediate rough:  -0.11 strokes/hole   (lighter than primary)
#   Primary rough:         0.00  (reference - this IS the Broadie/Stagner baseline)
#   +20% primary:         +0.08 strokes/hole
#   +40% primary:         +0.12 strokes/hole
# Cross-checked against Golf Digest MythBusters field test (June 2025): U.S.-Open
# style thick rough cost two test golfers 13-18 yds of carry with 9-iron (roughly
# 1-1.5 clubs), consistent with a "deep rough" multiplier well above 1.0x.
# We convert these into a multiplier on the *published baseline "worth"* number
# (moderate/primary rough = 1.0x), not a re-derivation of the underlying yardage
# curves -- flagged clearly in the write-up as a modeling layer, not raw data.
# ---------------------------------------------------------------------------
ROUGH_SEVERITY = {
    "light":    0.5,   # first cut / intermediate
    "moderate": 1.0,   # typical primary rough -- THE Stagner/Broadie baseline
    "deep":     1.7,   # US Open style / thick primary+
}

# ---------------------------------------------------------------------------
# Dispersion anchors for Monte Carlo: GOLFTEC 7-iron fitting data (n>10,000
# swings), published in GOLF.com "This is the key to lowering your handicap..."
# (Keith Clearwater, GOLFTEC, 2022). "Width" and "depth" = avg distance from
# target center, worst 30% of mishits removed.
# ---------------------------------------------------------------------------
# yards
GOLFTEC_WIDTH_YD  = {0: 12.0, 8: 20.0, 13: 21.0}   # scratch inferred baseline=12yd (approx radius); 8-hcp = scratch+8; 13-hcp = 8-hcp+1
GOLFTEC_DEPTH_YD  = {0: 12.0, 8: 18.7, 13: 30.0}   # 36ft, 56ft, 90ft -> yards

# ---------------------------------------------------------------------------
# AMATEUR PROXIMITY MECHANISM: Lou Stagner / Arccos Golf newsletter #71
# ("Approach Shot Proximity", Sept 2024), ~1B+ shots. Median proximity to hole
# expressed as % of starting distance, FAIRWAY SHOTS ONLY, by 5-yard distance
# bin and handicap index. This is the amateur analog of the tour "cost per
# extra yard" mechanism in the bottom panel: it shows amateurs have their own
# distance-control sweet spot (roughly 115-135 yards, consistent across
# handicaps), and that proximity-as-%-of-distance gets rapidly worse beyond
# it, much faster for higher handicaps than for low ones.
# ---------------------------------------------------------------------------
PROX_DIST_MID = [52.5,58,63,68,73,78,83,88,93,98,103,108,113,118,123,128,133,138,143,148,
                  153,158,163,168,173,178,183,188,193,198,203,208,213,218,223]
PROX_PCT = {
    0:  [12.3,11.5,10.8,10.3,9.8,9.2,9.0,8.7,8.5,8.1,8.1,8.0,8.2,7.9,7.9,8.0,8.1,8.1,8.0,8.2,
         8.3,9.0,8.8,9.0,9.2,9.0,9.2,10.2,10.3,10.6,11.1,11.1,11.3,11.6,13.5],
    10: [16.2,15.6,14.9,14.1,13.4,12.7,12.5,12.1,12.0,11.8,11.6,11.4,11.6,11.3,11.1,11.2,11.1,11.2,11.3,11.3,
         11.4,11.9,12.0,12.3,12.5,12.5,13.0,13.9,14.8,14.9,15.8,16.7,18.4,19.9,21.6],
    20: [19.8,18.9,17.8,17.5,17.0,16.1,16.1,15.2,14.8,14.5,14.2,14.6,14.5,13.9,13.7,14.0,13.8,14.8,14.8,15.1,
         14.6,15.5,15.7,16.9,16.6,17.1,18.7,19.6,21.3,22.6,24.2,25.9,28.5,30.1,30.5],
}

# ---------------------------------------------------------------------------
# GIR anchors (Dec 2026 correction). Every value here and in PROX_PCT is logged in SOURCES.md.
# ---------------------------------------------------------------------------
# Arccos: the distance at which each handicap hits 50% of greens.
GIR50_DISTANCE_YD = {0: 165, 5: 147, 10: 129, 15: 110, 20: 92}
# Arccos and Shot Scope: a 10-handicap from 125-149 yards.
GIR_10_AT_137 = 43.0
# PGA Tour by 25-yard band, keyed by band midpoint: mean proximity in feet from the
# fairway, and GIR %. 112.5 is the 2016 season. The other three proximities are one table,
# 23'8", 28'9" and 35'9" (SOURCES.md, S2). No GIR figure is logged for 187.5.
TOUR_PROX_FT = {112.5: 20.0, 137.5: 23 + 8 / 12, 162.5: 28.75, 187.5: 35.75}
# GOLFTEC's 2016 season figures: fairway and rough proximity in feet for the same two bands.
TOUR_FAIRWAY_ROUGH_FT = {112.5: (20.0, 30.25), 162.5: (27.5, 41.42)}
TOUR_GIR = {112.5: 74.6, 137.5: 69.2, 162.5: 63.5}
