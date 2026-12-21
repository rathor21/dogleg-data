# 007 spec: Where do I lose strokes? handicap benchmark

Issue #76. Source log: [SOURCES.md](SOURCES.md) (S1 to S20, read 2026-12-21). Model reuse: the strokes gained framing of 002 (`analysis/002-tee-shot-distance/`), Broadie 2008 and 2011 tables already sourced there.

## The question

"Where do 15 and 20 handicappers lose strokes to the next level?" A golfer enters a handicap and a few round stats and sees which part of the game holds them back: off the tee, approach, around the green, or putting. A coach enters a student's stat line and sees each category played "like a handicap of N", plus how many strokes per round each category would return if it reached the target level. Practice time follows the biggest number.

Search and coach phrasings it answers (from #76 and S1, S2): "what stats separate a 15 and a 20 handicap", "12 handicap vs scratch stats", "how many greens should a 10 handicap hit", "where do I lose strokes".

## Who uses it, on what device

- A golfer from search on a phone, once: picks a handicap and a target, reads the benchmark stat line for each level and the "approach is 38% of the gap" answer.
- A coach on a phone after a playing lesson: types the student's GIR, putts, up-and-down and driver distance from a round or an app, and reads the category handicaps.
- A coach on a laptop planning a winter block: compares the student's line to two target levels and prints the result.

## Inputs

| Input | Unit and range | Default | Notes |
|---|---|---|---|
| Your handicap | 0 to 30, steps of 1 | 18 | Sets the benchmark line shown beside the inputs |
| Target handicap | 0 to 29, below yours | yours minus 5 | Sets the strokes gap and the per-category targets |
| Greens in regulation | per round (0 to 18) or % | benchmark for your handicap | Approach |
| Putts per round | 24 to 42 | benchmark | Putting |
| Three-putts per round | 0 to 8 | benchmark | Putting, optional |
| Up-and-down % | 0 to 100 | benchmark | Around the green |
| Driver distance | yd (m toggle), 150 to 320 | benchmark | Off the tee |
| Fairways hit % | 0 to 100 | benchmark | Shown, not scored (S6, conflict 3: flat across handicap) |
| Doubles or worse per round | 0 to 12 | benchmark | Shown as the penalty and blow-up proxy (no penalty source) |

Every stat input is optional. A blank stat sits at the benchmark for "your handicap", so a golfer who knows only GIR and putts still gets an answer.

## Outputs

- **Headline**: "From 20 to 15, approach is the biggest gap: about 1.9 of 5 strokes" (S1 shares times the gap), with the source pair named.
- **Category handicaps**: for each of the four categories, the handicap whose benchmark matches the golfer's stat ("your putting plays like a 9, your approach like a 21"). Bars on one handicap axis, the golfer's overall handicap marked.
- **Strokes to the target, by category**: modeled strokes per round each category returns if it reached the target handicap's benchmark. Sorted, biggest first. Labeled MODELED.
- **Benchmark table**: the stat line at 0, 5, 10, 15, 20, 25, 30 with each cell labeled measured (S-number) or modeled (interpolated or extrapolated).
- A share URL carrying every input. A print view.

## The model

1. **Benchmark ladder.** Per stat, measured points by handicap: S6 (scratch, 10, 20 for GIR %, up-and-down %, putts, three-putt %, driver distance, fairways, doubles), S7 (GIR at 5, 10, 15), S2 (scratch vs 12), S8 (scratch vs 18), S1 (15 vs 20), S9 (putts, unverified, disclosure only until confirmed). The contract picks which series anchors each stat; the conductor's lean is Shot Scope (S6, S7) as the primary ladder, since it is the only source with three bands of one data set, and Arccos (S1, S2, S8) shown beside it as a second reading. Between points: straight line. Above 20 (no line beyond S6's 20 except putts): extend the last segment and mark MODELED.
2. **Category handicap.** Invert the ladder: the golfer's stat maps to the handicap whose benchmark equals it, clamped to 0 to 30. Off the tee uses driver distance (monotonic in S6: 285, 259, 225). Approach uses GIR. Around the green uses up-and-down %. Putting uses putts per round, with three-putts as a cross-check shown beside it.
3. **Gap shares.** The strokes between two handicaps split by category with a share table: S2 (40/28/16/16) for gaps that sit at or below 12, S1 (38/26/16/20) for 15 to 20, S11d (Broadie, long game 62%, short 23%, putting 13%) as a third reading that the page shows but does not mix in (its "long game" merges tee and approach, and its bands are scores, not handicaps). Between 12 and 15, straight-line blend of S2 and S1. Above 20, S1 held flat and marked MODELED.
4. **Strokes to the target, by category.** For each category, strokes = (category handicap minus target handicap) times the category's share, summed band by band over the shares in step 3, floored at 0. Assumption: one handicap stroke is one stroke per round across the ladder. Labeled MODELED; every input to it is sourced.
5. **Out of scope for v1**: a full shot-by-shot strokes gained calculation (no amateur expected-strokes table exists, S16), penalties (unsourced), proximity inputs (shown in the table from S5 and S6, not scored), women (no women's stat line found).

### Code changes this implies

- Python: `analysis/007-strokes-benchmark/benchmark.py` (ladders, inversion, shares, strokes to target) with tests, and an export of the ladder and share tables to JSON for the page.
- JS: a new page at `site/strokes-benchmark/` with a port of the model and a parity check against the Python. No edit to shipped tools.

## Reference values

From the source log, before any modeling. Not a contract.

| Stat | Scratch | 5 | 10 | 12 | 15 | 18 | 20 |
|---|---|---|---|---|---|---|---|
| GIR % (Shot Scope) | 59 (S6) | 41 (S7) | 32 (S6, S7) | | 21 (S7) | | 14 (S6) |
| GIR per round (Arccos) | 10.08 (S2) | | | 5.58 (S2) | 4.9 (S1) | 4 (S8) | 3.6 (S1) |
| Putts per round | 29.9 (S6) | | 31.2 (S6) | 34 (S2, Arccos) | | | 33.4 (S6) |
| Up-and-down % | 54 (S6) | | 39 (S6) | | | 26 (S8, 0-25 yd) | 31 (S6) |
| Three-putt % of holes | 3 (S6) | | 7 (S6) | | | | 13 (S6) |
| Driver distance, yd | 285 (S6) | | 259 (S6) | | | | 225 (S6) |
| Doubles or worse | 0.27 (S6) | | 2.88 (S6) | 3.5 (S2) | 4.5 (S1) | 5.7 (S8) | 6.66 (S6) |

Worked example, by hand: a 20 handicap aiming at 15 (S1 shares) has a 5-stroke gap: approach 1.9, off the tee 1.3, putting 1.0, around the green 0.8. A 20 handicap who hits 32% GIR (approach plays like a 10, S6) keeps none of the approach share, and the page moves them to the next category.

## Page outline

URL `site/strokes-benchmark/` (unlisted until promotion: no nav link, no sitemap entry).

1. Title and one-line answer: "Where you lose strokes to the next handicap level".
2. Handicap and target pickers, first screen on a phone.
3. Headline: the biggest category gap for that pair, from the share table.
4. "Your numbers": four to seven optional inputs, prefilled with the benchmark, then the category handicap bars.
5. Strokes to the target, sorted, with "practice this first".
6. Benchmark table, measured vs modeled per cell.
7. "Two data sets, two answers": Shot Scope and Arccos disagree on GIR at 15 and 20 (conflicts 1 and 2). One paragraph and the two ladders on one chart.
8. Sources and assumptions: the handicap-stroke assumption, Broadie's score bands, no penalty data, no women's data, links to S-numbers.

## Done, as a coach sees it

- On a phone I pick 20 and 15 and see "approach" and its stroke share without typing anything.
- I enter a student's 30 putts and 18% GIR at an 18 handicap and see putting plays like about a 1 and approach like about an 18 (S6 ladder), and approach tops the strokes list.
- Each number says measured (with its source) or modeled.
- The share URL reproduces the student's screen on my laptop.
- Shipped tools work and score as before.

## Open questions for the evaluator's contract

1. **Primary ladder.** Shot Scope (S6, S7) alone, Arccos alone, or both shown with one scored. They disagree by about 1 GIR per round at 15 and 20.
2. **Share table.** Whether S11d (Broadie) enters the scored model or stays a disclosure, given its score bands and merged long game.
3. **Above 20.** No stat line exists beyond 20 except putts (S9, unverified). Whether the tool caps "your handicap" at 20 for scored output, or extrapolates with MODELED labels to 30 as the issue asks.
4. **The one-stroke-per-handicap assumption** in step 4. A Course Handicap and a score gap differ; the contract may want it stated as an approximation or replaced.
5. **S9 putts** and the 5 handicap conflict (30.3 vs 32.1): whether the researcher must confirm them before the build.
6. **Parity tolerance**: 1e-9 on shares and handicaps, 0.01 on strokes, as a starting point.
