# 016 spec: What are my odds of a hole in one? Hole-in-one odds

Issue #118. Source log: [SOURCES.md](SOURCES.md) (S1 to S13, read 2026-12-22). Model reuse: dispersion (the 003 and 008 pattern idea), fed by Shot Scope par-3 proximity by handicap (S10) and PGA Tour proximity by distance (S7), with the rolling-ball catch area built from 012's capture speed and green deceleration (S12). No source measures ace odds by yardage and handicap, so every odds number on the page is MODELED, and the registry and tour counts serve as checks.

## The question

"What are my odds of a hole in one?" Golfers type it as "odds of a hole in one on a par 3", "from 150 yards", "for a 10 handicap", "for a scratch golfer", "for a pro". The usual answer is one number, 12,000 to 1 (S1), with no method behind it. The tool gives the odds for one tee shot at a yardage the reader sets, for their handicap, and shows why: the width of the shot pattern sets the odds, and the pattern widens with distance and handicap.

The teaching point: a coach can show that a tighter pattern, not one great swing, moves the odds. Halving the average miss makes an ace about four times as likely, since the odds scale with the area of the pattern.

## Who uses it, on what device

- A golfer on a phone, often right after a friend's ace: types a yardage and a handicap and reads "1 in 22,600 from 175 yd".
- A coach on a tablet in a lesson: sets the student's handicap, then moves the yardage and shows how fast the odds fall past 150 yd, and why a wedge par 3 is the best chance.
- A golfer on a laptop: compares handicaps 0 to 25 across 100 to 220 yd on the chart.

## Inputs

| Input | Unit and range | Default | Notes |
|---|---|---|---|
| Hole length | 100 to 250 yd (90 to 230 m), step 5 yd | 150 | S10 bands start at 100 yd; below that no source |
| Handicap | 0 to 25, step 1 | 15 | S10 covers 0 to 25; above 25 the page says no source |
| Green speed | Stimp 8 to 13, step 1 | 10 | Sets the catch area (S12, 012 S4) |
| Par 3s a year | 0 to 500, optional | empty | Turns odds into "one ace every N years at this length", MODELED |
| Units | yd or m | yd | |

## Outputs

- **Headline (the focal number)**: "1 in 22,600" for one tee shot by the reader's handicap at this length, in large type, with "MODELED" before it and the handicap and length in the label. Nothing on the first phone screen is larger (playbook, c6).
- **Tour beside it, smaller**: the same model run on PGA Tour proximity (S7), "Tour 1 in 2,200".
- **The claims, as claims**: the registry's 12,000 to 1 for an average player, 5,000 for a low handicapper, 3,000 for a tour player (S1), and the insurer's 12,500 and 2,500 (S2), each named "claim, no method stated" beside the number.
- **Tour counts**: 44 PGA Tour aces in 1994, the most since 1983 (S4); 25 in 2025 (S6); LPGA 22 in 2025 (S5); DP World 31 in 2025 (S6). Context, with years.
- **The pattern picture**: a top-down view of the green with the reader's pattern (50 and 90 percent rings) around the pin, the cup and its catch zone drawn to scale. Text sits in its own clear space, never on a ring (playbook).
- **Odds by length**: chart of modeled odds (log scale) against length, 100 to 250 yd, for the reader's handicap and Tour, the chosen length marked; a ladder table at 100, 125, 150, 175, 200, 225 yd.
- **What a tighter pattern buys**: one line, "If your average miss from 150 yd shrank from 74 ft to 37 ft (a scratch golfer's), your odds would go from 1 in 14,800 to 1 in 3,660." MODELED.
- **Years to an ace** (only with par 3s a year typed): "At 150 yd and 60 par 3s a year, about one ace every 250 years." MODELED, with the assumption that every par 3 plays this length.
- Share URL with every input.

## The model (MODELED, label on the page)

1. **Rest-point pattern.** Where the tee shot would stop with no hole: a circular normal around the pin with SD `s`. Mean proximity `m` (ft) from the source gives `s = m / sqrt(pi / 2)` (Rayleigh mean). Open question 1 covers aim offset, anisotropy and a mishit tail.
2. **Proximity by length.** Amateurs: S10 par-3 proximity by handicap at the band midpoints 125, 175 and 225 yd (100-150, 150-200, 200+), linear in length between midpoints, linear in handicap between the S10 rows (0, 5, 10, 15, 20, 25). From 100 to 125 yd: linear back toward S9's 50-100 yd value at 75 yd (open question 3). Past 225 yd: hold the 200+ slope, flagged. Tour: S7 by band midpoint (112.5, 137.5, 162.5, 187.5, and 225 for "over 200").
3. **Catch area** (S12): a rolling ball drops if it reaches the cup slower than 1.63 m/s and close enough to the centre line. In rest-point space the area is `A = 2 RH * (8/15) * rmax`, `rmax = 1.63^2 / (2a)`, RH 5.40 cm, `a` from the stimp (012 S1, S4). Stimp 10: 0.139 m2, 1.50 ft2, about 15 times the cup.
4. **Ace probability per shot**: `p = A * f(0)`, `f(0) = 1 / (2 pi s^2)`, valid while `A` is tiny next to `s^2` (check in tests). Show as "1 in round(1/p)" with three significant figures.
5. **Years to an ace**: `1 / (p * n)` for n par 3s a year.
6. **Out of scope for v1**: fly-in aces (no source), flagstick in, slopes and backstops, aim away from the pin, per-hole par-3 mixes, handicaps above 25, lengths under 100 yd, any blend of S9 and S10.

### Code changes this implies

- Python: `analysis/016-hole-in-one/ace.py` (steps 1 to 5), tests, `export.py` writing `results/` (odds grid by handicap 0 to 25 and Tour, 100 to 250 yd, stimp 8 to 13; the published values) and a parity fixture.
- JS: a new page at `site/hole-in-one/` with its own model file, view, app and CSS; parity check against Python; prerender entry.
- No edit to any shipped tool. Links from 008, 015 and the tools hub wait for promotion.

## Reference values

Conductor's check of steps 1 to 4 at stimp 10, centred, isotropic, at S10 band proximity (MODELED, not a contract):

| Case | Proximity | Odds per shot |
|---|---|---|
| 0 hcp, 100-150 / 150-200 / 200+ | 31 / 43 / 56 ft (S10) | 1 in 2,570 / 4,940 / 8,380 |
| 10 hcp, same | 48 / 70 / 92 ft | 1 in 6,160 / 13,100 / 22,600 |
| 15 hcp, same | 57 / 92 / 130 ft | 1 in 8,690 / 22,600 / 45,200 |
| 25 hcp, same | 70 / 118 / 190 ft | 1 in 13,100 / 37,200 / 96,500 |
| Tour 125-150 / 150-175 / 175-200 / over 200 yd | 23.6 / 28.5 / 34.0 / 50.4 ft (S7) | 1 in 1,490 / 2,170 / 3,090 / 6,800 |

Checks, not fits:

| Figure | Value | Source |
|---|---|---|
| Registry, tour / low hcp / average player | 3,000 / 5,000 / 12,000 to 1 | S1, claim |
| Insurer, tour / average | 2,500 / 12,500 to 1 | S2, claim |
| Tour par-3 attempts and aces, 2014+15 | 59 of 146,656, 1 in 2,486 | S8, weak |
| Tour aces in a season, most since 1983 | 44 (1994) | S4 |
| Catch area at stimp 10 | 0.139 m2, about 15 times the cup | S12, derived |

The model lands inside the claimed ranges: scratch to 15 handicap from 100 to 200 yd spans 1 in 2,600 to 1 in 22,600 against the registry's 5,000 and 12,000; Tour at 150 to 200 yd spans 2,200 to 3,100 against S8's 2,486. S7 leaves out shots that miss the green surrounds, so the Tour odds read high (optimistic); say so on the page.

## Page outline

URL `site/hole-in-one/` (unlisted until promotion: no nav link, no sitemap entry).

1. Title and one-line answer: "From 150 yd a 15 handicap makes about 1 ace in 14,800 tee shots. The famous 12,000 to 1 has no method behind it."
2. Length, handicap and stimp: first screen on a phone. The "1 in N" is the one focal number; hero art smaller than it.
3. Tour beside it, the claims and counts beside the number with their sources.
4. "Your pattern": the green picture.
5. "From every length": chart and ladder.
6. "What a tighter pattern buys" and years to an ace.
7. With a student: a card for the coach (pattern width, why wedge par 3s are the best chance).
8. Sources and assumptions: rest-point model, the catch area as an upper bound with no bounce or spin, proximity as a mean miss, S7's missing shots, claims with no method.

## Done, as a coach sees it

- On a tablet I set 15 handicap and 150 yd and read "1 in 14,800" (or the contract's value; 150 yd sits between the S10 band midpoints, 74 ft) with MODELED before it and Tour beside it, on the first screen.
- I move to 200 yd and watch the odds fall more than twofold, to about 1 in 33,000, and the pattern rings widen on the green picture.
- I type 30 handicap or 80 yd and the page says no source covers it instead of a number.
- Every number cites a source entry or says MODELED. The share URL reproduces the screen. No shipped tool changes.

## Open questions for the evaluator's contract

1. **Pattern shape.** Centred isotropic normal from the Rayleigh mean (this spec), or 008's depth-to-lateral split (ratio 2.5) and mishit tail. Anisotropy at equal mean proximity changes `f(0)`; the mishit tail raises the core density.
2. **Catch area.** S12 is an upper-bound style figure (pure roll, flagstick out). Use it as is, or apply a factor for bounce and spin, which no source measures.
3. **100 to 125 yd.** Interpolate toward S9's 50-100 yd value, or hold the 125 yd value flat.
4. **Tour line.** S7 proximity reads tight. Show the Tour odds as is with the caveat, or scale to S8's 1 in 2,486 overall.
5. **Handicap range.** Stop at 25 (S10's last row) with a no-source state above it.
6. **Parity tolerance.** 1e-9 relative on `p`; the printed "1 in N" rounds to three significant figures.
