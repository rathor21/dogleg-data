# 017 spec: Why do I miss putts left or right? Putt start-line lab

Issue #137. Source log: [SOURCES.md](SOURCES.md) (S1 to S18, read 2026-12-22). Model reuse: dispersion (a normal spread of start angles, as 003 and 008) and 012's capture speed for the hole's effective width (012 S6, here S17). No source measures make odds from start line by handicap, so every make figure on the page is MODELED; S1's "95% from 4 m" and 015's make rates serve as checks.

## The question

"Why do I miss putts left (or right)?" Golfers type it as "why do I pull putts", "why do I push short putts", "putting start line drill". The usual answers mix stroke path, face, aim and read with no weights. The sources agree on one point: the face at impact sets about 83% of the start direction, the path about 17% (S1, S5; range 80 to 92% in S2 to S6). The tool shows that split with numbers and turns a face or path error into a miss at the hole for the reader's putt length.

The teaching point: a coach can show that a 1 degree open face starts the ball 0.83 degrees right and misses a dying 4 m putt, while a 1 degree outside-in path alone moves it 0.17 degrees and still drops. Fix the face first.

## Who uses it, on what device

- A golfer on a phone after a round of pulled putts: sets face and path from a lesson or a launch-monitor readout, or picks "I don't know", and reads where the ball starts and whether it would drop.
- A coach on a tablet in a putting lesson: types the student's face and path numbers from SAM PuttLab, Quintic or Trackman, then shows the spread of starts for the student's consistency next to a Tour player's.
- A golfer on a laptop: compares make chance from start line alone across 1 to 6 m for several spreads.

## Inputs

| Input | Unit and range | Default | Notes |
|---|---|---|---|
| Putt length | 0.5 to 6 m (2 to 20 ft), step 0.1 m / 1 ft | 3 m (10 ft) | S10 measured 1.22 and 4 m; S1 3 to 4 m |
| Face at impact, relative to aim | 3 deg left to 3 deg right, step 0.1 | 0 | Sign rule: right is open for a right-hander (S1 to S2 convention) |
| Path, relative to aim | 5 deg left to 5 deg right, step 0.1 | 0 | |
| Consistency (start-line spread) | Tour 0.39 / elite 0.59 / 10 hcp 0.81 / amateur average 0.87 deg, or a typed SD 0.2 to 2.0 | amateur average | S1 regression, S1 Table I, S10 derived; see open question 2 |
| Hole speed | dying (0 m/s) or firm, 0.69 m/s (17 in past at stimp 10) | firm | Effective width from 012 S6 |
| Units | m or ft | ft | |

## Outputs

- **Headline (the focal number)**: the start direction, "Starts 0.83 deg right", and beside it, at the same size or smaller, the result at the hole: "misses 4.3 cm right of the edge" or "drops". One focal element on the first phone screen (playbook c6).
- **The split**: face share 0.83 x face plus 0.17 x path, printed as a sum with the reader's numbers, with the source range (80 to 92%) named beside the 0.83 (playbook: name the source beside the number).
- **Top-down picture**: ball, aim line, start line, the hole drawn to scale with its effective width at the chosen speed, and the spread of starts (shaded fan, 1 and 2 SD) for the chosen consistency. Text in its own clear space; scale bar in its own strip (playbook).
- **Make chance from start line alone**: "About 63 in 100 from 3 m" (amateur average spread, firm speed) for a centred aim, MODELED, with the caution that read, speed and green add misses on top (before the number at every width, playbook).
- **Tolerance ladder**: largest start error that still drops at 1, 2, 3, 4, 6 m, dying and firm (S17 geometry), with S3's robot table as a check.
- **Make by length**: chart of make chance 1 to 6 m for Tour 0.39, elite 0.59 and the reader's spread; 015's real make rates (Tour, 15 hcp) as dotted check lines, which sit lower because they include read and speed.
- **Impact point**: one line: "A strike 5 mm toward the toe adds about 0.17 deg (S1, sign UNVERIFIED)". No input in v1 (open question 4).
- Share URL with every input.

## The model (MODELED, label on the page)

1. **Start direction** (deg, right positive): `start = wf * face + (1 - wf) * path`, `wf = 0.83` (S1, S5; S7 physics check 0.825).
2. **Start spread**: normal, SD `s` from the consistency input. Presets: Tour top 0.39 (S1 regression at about +5.5), elite 0.59 (S1 Table I mean, handicap 1.8), 10 hcp 0.81 (S1 regression at 10, the edge of its data), amateur average 0.87 (S10 derived at 4 m, handicap 18.7 +/- 10.4). S1 measures spread relative to the player's own aim; S10 relative to the target. Label both. No preset past 10 hcp other than S10's mixed group.
3. **Effective half width** at the hole: `w = RH * sqrt(1 - v / 1.63)`, RH 54 mm (S16 108 mm hole), v the hole speed (012 S6). Dying 54 mm, firm 0.69 m/s 41 mm.
4. **Start tolerance**: `t = atan(w / d)` deg at putt length d. A straight flat putt with the aim at the hole centre.
5. **Make chance from start line alone**: `P = Phi((t - mu) / s) - Phi((-t - mu) / s)`, mu = start from step 1.
6. **Miss at the hole** for one putt at the mean start: lateral offset `d * tan(mu)`, minus w, printed in cm or in.
7. **Out of scope for v1**: aim error at address (S2 gives Tour only), green read and break, speed error, impact point as an input, stroke SD that changes with length (S10 has two lengths only), handicaps past 10 as separate presets.

### Code changes this implies

- Python: `analysis/017-putt-start-line/startline.py` (steps 1 to 6), tests, `export.py` writing `results/` (make grid by length and spread, both speeds; tolerance ladder; published texts) and a parity fixture.
- JS: a new page at `site/putt-start-line/` with its own model, view, app and CSS; parity check against Python; prerender entry.
- No edit to any shipped tool. Links from 012 and 015 wait for promotion.

## Reference values

Conductor's check, centred aim (mu 0), MODELED, not a contract:

| Spread SD | Speed | 1 m | 2 m | 3 m | 4 m | 6 m |
|---|---|---|---|---|---|---|
| 0.39 (Tour top) | dying | 100% | 100 | 99.2 | 95.3 | 81.4 |
| 0.59 (elite) | dying | 100 | 99.1 | 92.0 | 81.0 | 61.8 |
| 0.87 (amateur average) | dying | 100 | 92.5 | 76.4 | 62.6 | 44.7 |
| 0.39 | firm 0.69 m/s | 100 | 99.7 | 95.5 | 86.8 | 68.5 |
| 0.87 | firm 0.69 m/s | 99.3 | 82.3 | 63.2 | 50.0 | 34.7 |

Checks:

| Figure | Value | Source |
|---|---|---|
| 0.39 deg holes about 95% from 4 m, start line alone | 95% | S1 claim; model 95.3% dying |
| Start tolerance, dying, 4 m | 0.77 deg | S17 derived |
| Robot table, largest start angle that holes, 10 ft | 0.90 deg | S3, no speed stated; model 1.01 dying at 3.05 m |
| Face share | 0.80 to 0.92 | S2 to S6 |
| Real make rates, all causes | below the model at every length | 015 S1, S2, S6 |

A face 1 deg open with a square path starts 0.83 deg right; from 4 m that is 5.8 cm right of centre, past the 5.4 cm dying edge. A 1 deg outside-in path with a square face starts 0.17 deg left, 1.2 cm from centre at 4 m: it drops.

## Page outline

URL `site/putt-start-line/` (unlisted until promotion: no nav link, no sitemap entry).

1. Title and one-line answer: "The face sets about 83% of where a putt starts. A 1 degree open face misses a 4 m putt; a 1 degree path error alone does not."
2. Length, face, path: first screen on a phone. The start direction and the result at the hole are the focal element; hero art smaller than it.
3. The split as a sum with the reader's numbers and the source range.
4. "Where it starts": the top-down picture with the spread fan.
5. "How often it drops": make chance from start line alone, the caution before it, the chart with 015's real rates as checks.
6. Tolerance ladder.
7. With a student: a card for the coach (face first, measure the face, the spread presets).
8. Sources and assumptions: 83/17 and its range, spread relative to aim vs target, effective width from capture speed, impact point sign unverified, no read or speed error.

## Done, as a coach sees it

- On a tablet I type face 1.0 right, path 2.0 left from a PuttLab readout and read "Starts 0.49 deg right" with the 0.83 x 1.0 + 0.17 x (-2.0) sum beside it, on the first screen.
- I set 4 m and the amateur spread and read about 1 in 2 from start line alone at firm speed, MODELED, with the caution first; Tour spread reads about 87 in 100.
- I set face 0 and path 3 left and the picture shows the ball still dropping from 2 m.
- Every number cites a source entry or says MODELED. The share URL reproduces the screen. No shipped tool changes.

## Open questions for the evaluator's contract

1. **Face share.** 0.83 fixed (S1, S5), or a reader toggle across 0.80 to 0.92 (S3's robot at 2 deg loft).
2. **Spread presets.** S1 (relative to aim, handicap +6 to 10) and S10 (relative to target, mixed amateurs) measure different things. Keep both with labels, or keep S10 alone for amateurs. No source past 10 hcp by band.
3. **Hole speed.** Two fixed choices (dying, 0.69 m/s), or 012's speed model as an input.
4. **Impact point.** One line only in v1, since the sign is UNVERIFIED and the coefficient rests on unpublished data.
5. **Spread by length.** S10 shows face SD rising from 0.75 (1.22 m) to 0.99 deg (4 m). Hold the spread fixed across lengths (this spec) or interpolate on S10's two points.
6. **Parity tolerance.** 1e-9 relative on P and on start; printed values round to 0.01 deg and whole percent.
