# 007 done contract: where do I lose strokes, handicap benchmark

Issue #76. Written by the evaluator on 2026-12-21 from [SPEC.md](SPEC.md) and [SOURCES.md](SOURCES.md). The gate checks the build against this file, the public tests in `tests/`, the browser scenarios in `eval/strokes-benchmark/cases.json`, the rubric in `eval/strokes-benchmark/rubric.md`, and a holdout set the builder does not see.

## Decisions on the spec's open questions

1. **Primary ladder: Shot Scope.** S6 (scratch, 10, 20) and S7 (GIR at 5, 10, 15) score every category. They are one data set across bands, and S7's 10 handicap GIR (32%) matches S6. Arccos (S1, S2, S8) appears as a second reading of GIR per round on the "Two data sets" chart and is never scored. The page states the disagreement (conflicts 1 and 2 in SOURCES.md) in words.
2. **Shares: S1 and S2 only.** S11d (Broadie) stays a disclosure in the sources section. Its bands are 18-hole scores, not handicaps, and its long game merges driving and approach, so it cannot fill the four-category split. Test R11 pins that no third table enters the model.
3. **Above 20: extrapolate to 30, labeled modeled.** "Your handicap" runs 0 to 30 as #76 asks. Each ladder continues its last measured segment from 20 to 30; the share table holds S1 flat above 15. Every cell and bar above 20 says modeled. The GIR line reaches 0% at 30; that is the line, not a finding, and the sources section says so.
4. **One handicap stroke is one stroke per round: kept, stated as an approximation.** The page says it in the sources and assumptions section, in plain words: a handicap gap and a scoring-average gap are close but not equal. S1 frames its own 15 to 20 gap as "5 shots", which is the same approximation.
5. **S9 is not needed before the build.** No unverified source (S4, S9, S10, S14, S17 to S20) enters the model or appears as a number on the page. Putts above 20 come from the S6 line (34.5 at 25). The researcher may verify S9 later; a verified S9 changes nothing scored without a new contract.
6. **Parity: 1e-9 on every number.** The model is straight lines and their integrals, with no solver, so Python and JS must agree to 1e-9 on values, category handicaps, shares and strokes, and match on basis, source and order.

Two findings from writing the contract:

- SPEC.md's coach example says 18% GIR "plays like about an 18". On the S7 line (21% at 15, 14% at 20) it plays like 17.1. Test M5 pins 17.14; the page may round to 17.
- The default target is "yours minus 5", floored at 0. At handicap 0 there is no lower target: the page shows the benchmark line and a plain message instead of a strokes list, and raises nothing.

## Interface the tests import

The tests put this folder on `sys.path` and import `benchmark`.

| Name | Signature | Returns |
|---|---|---|
| `STATS` | constant | `("gir_pct", "putts", "up_down_pct", "driver_yd", "three_putt_pct", "fairway_pct", "doubles")` |
| `CATEGORIES` | constant | `("off_the_tee", "approach", "around_green", "putting")` |
| `CATEGORY_STAT` | constant | `{"off_the_tee": "driver_yd", "approach": "gir_pct", "around_green": "up_down_pct", "putting": "putts"}` |
| `ARCCOS_GIR_PER_ROUND` | constant | `{0: 10.08, 12: 5.58, 15: 4.9, 18: 4.0, 20: 3.6}` (S2, S2, S1, S8, S1) |
| `benchmark` | `(stat, handicap)` | dict `value`, `basis`, `source` |
| `category_handicap` | `(category, value)` | float, 0 to 30 |
| `share` | `(handicap)` | dict, one fraction per category, summing to 1 |
| `gap_split` | `(handicap, target)` | dict, strokes per category between the two handicaps |
| `strokes_to_target` | `(stats, handicap, target)` | list of four dicts, keys `category`, `stat`, `value`, `category_handicap`, `strokes`, biggest first |

- **Ladders** (measured points, handicap to value): `gir_pct` 0 to 59 (S6), 5 to 41 (S7), 10 to 32 (S6), 15 to 21 (S7), 20 to 14 (S6). From S6 at 0, 10, 20: `putts` 29.9, 31.2, 33.4; `up_down_pct` 54, 39, 31; `driver_yd` 285, 259, 225; `three_putt_pct` 3, 7, 13; `fairway_pct` 50, 48, 45; `doubles` 0.27, 2.88, 6.66.
- **`benchmark`**: at a measured point, that value with basis `"measured"` and its S-number as `source`. Between two points, the straight line, basis `"interpolated"`, `source` the two points' S-numbers joined with a comma, or one S-number when both points share it (`"S6,S7"`, `"S7,S6"`, `"S6"`). Above 20, the 10 (or 15, for GIR) to 20 segment continued, basis `"modeled"`, `source` as for that segment.
- **`category_handicap`**: inverts the category's ladder (`CATEGORY_STAT`), including the modeled segment to 30. A value at or better than the scratch benchmark returns 0; at or worse than the line's value at 30 returns 30. Accepted input ranges: `gir_pct` 0 to 100, `putts` 24 to 42, `up_down_pct` 0 to 100, `driver_yd` 150 to 320.
- **`share`**: S2 (off the tee 0.28, approach 0.40, around the green 0.16, putting 0.16) at handicap 12 and below; S1 (0.26, 0.38, 0.16, 0.20) at 15 and above; between 12 and 15, the straight-line blend of the two.
- **`gap_split(h, t)`**: for each category, the integral of its share over handicaps t to h. The four values sum to h minus t.
- **`strokes_to_target(stats, h, t)`**: `stats` maps any of the four `CATEGORY_STAT` values to the golfer's number; a missing or `None` entry takes `benchmark(stat, h)`. For each category, `strokes` is the integral of its share from t up to its category handicap, and 0 when the category handicap is at or below t. Sort by `strokes` descending; values within 1e-9 count as equal and keep `CATEGORIES` order.
- `ValueError` for: a handicap or target outside 0 to 30 or not finite (booleans included), a target not below the handicap, an unknown stat or category, a `stats` key outside the four scored stats, and a stat value outside its accepted range or not finite.

## Reference values

| Id | Quantity | Value | Tolerance | Source |
|---|---|---|---|---|
| R1 | GIR % at 0, 5, 10, 15, 20 | 59, 41, 32, 21, 14, measured | exact | S6, S7 |
| R2 | Putts per round at 0, 10, 20 | 29.9, 31.2, 33.4, measured | exact | S6 |
| R3 | Up-and-down % at 0, 10, 20 | 54, 39, 31, measured | exact | S6 |
| R4 | Driver yd at 0, 10, 20 | 285, 259, 225, measured | exact | S6 |
| R5 | Three-putt % of holes at 0, 10, 20 | 3, 7, 13, measured | exact | S6 |
| R6 | Fairways % at 0, 10, 20 | 50, 48, 45, measured | exact | S6 |
| R7 | Doubles or worse per round at 0, 10, 20 | 0.27, 2.88, 6.66, measured | exact | S6 |
| R8 | Arccos GIR per round at 0, 12, 15, 18, 20 | 10.08, 5.58, 4.9, 4.0, 3.6 | exact | S2, S1, S8 |
| R9 | Shares, 15 and above | tee 0.26, approach 0.38, around 0.16, putting 0.20 | 1e-12 | S1 |
| R10 | Shares, 12 and below | tee 0.28, approach 0.40, around 0.16, putting 0.16 | 1e-12 | S2 |
| R11 | Share at 13.5 | the mean of R9 and R10 (no third table) | 1e-12 | S1, S2 |

Model values (tolerance 1e-9 unless stated):

| Id | Call | Result |
|---|---|---|
| M1 | `gap_split(20, 15)` | tee 1.3, approach 1.9, around 0.8, putting 1.0 (the spec's worked example) |
| M2 | `gap_split(12, 0)` | tee 3.36, approach 4.8, around 1.92, putting 1.92 |
| M3 | `gap_split(15, 12)` | tee 0.81, approach 1.17, around 0.48, putting 0.54 |
| M4 | `gap_split(18, 10)` | tee 2.15, approach 3.11, around 1.28, putting 1.46 |
| M5 | `strokes_to_target({"putts": 30, "gir_pct": 18}, 18, 13)` | approach 17.142857 hcp, 1.587619; tee 18, 1.313333; around 18, 0.8; putting 0.769231, 0 (in that order; 1e-6) |
| M6 | `benchmark(stat, 30)`, modeled | GIR 0, putts 35.6, up-and-down 23, driver 191, three-putt 19, fairways 42, doubles 10.44 |
| M7 | `category_handicap` | putting 30 putts to 0.769231; approach 32% to 10; approach 0% to 30; tee 320 yd to 0; tee 150 yd to 30 (1e-6) |
| M8 | `strokes_to_target({}, 20, 15)` | approach 1.9, tee 1.3, putting 1.0, around 0.8, each category handicap 20 |

## Model properties

- P1. `gap_split(h, t)` sums to h minus t for every integer pair.
- P2. Additivity: `gap_split(h, m)` plus `gap_split(m, t)` equals `gap_split(h, t)` per category.
- P3. Each ladder is monotonic in handicap from 0 to 30: GIR, up-and-down, driver and fairways fall; putts, three-putts and doubles rise.
- P4. Round trip: `category_handicap(c, benchmark(CATEGORY_STAT[c], h)["value"])` returns h for h in 0 to 30 in steps of 0.5.
- P5. A golfer whose four stats sit on the benchmark for h gets strokes equal to `gap_split(h, t)` per category, and their sum is h minus t.
- P6. A better stat never adds strokes: raising GIR or up-and-down or driver distance, or lowering putts, never raises that category's strokes.
- P7. Basis labels: measured at the ladder points, interpolated between, modeled above 20, for every stat.
- P8. `ValueError` on each bad input listed above.
- P9. `share` returns a new dict each call; changing it does not change the next call.

## JS port and parity

- `analysis/007-strokes-benchmark/export.py` writes `site/strokes-benchmark/tests/parity_fixture.json`, one object with four lists:
  - `benchmark`: `{stat, handicap, value, basis, source}` for every stat at handicaps 0 to 30 in steps of 0.5;
  - `category_handicap`: `{category, value, handicap}` for each category across its accepted range, at least 40 values per category, the range ends included;
  - `gap_split`: `{handicap, target, split}` for every integer pair with target below handicap;
  - `strokes_to_target`: `{stats, handicap, target, rows}` for at least 30 stat lines, some with blank stats and some with stats past both ends of the ladder.
- `site/strokes-benchmark/tests/parity.mjs` replays the fixture against the page's JS and exits non-zero on any miss: numbers within 1e-9, basis, source, category order equal. `tests/test_contract_parity.py` runs it.
- The page also reads the ladder and share tables from the same Python export (a JSON file under `site/strokes-benchmark/`), or the parity check proves the hand-copied tables equal.

## The page

`site/strokes-benchmark/index.html`, unlisted (no nav link, no sitemap entry) until the soak check.

URL state:

| Key | Meaning | Default |
|---|---|---|
| `h` | your handicap, 0 to 30 | 18 |
| `t` | target handicap, 0 to `h` minus 1 | `h` minus 5, floored at 0 |
| `gir` | GIR %, 0 to 100 | blank (benchmark) |
| `p` | putts per round | blank |
| `tp` | three-putts per round (shown, cross-check only) | blank |
| `ud` | up-and-down % | blank |
| `d` | driver distance, yd | blank |
| `fw` | fairways % (shown, not scored) | blank |
| `db` | doubles or worse per round (shown, not scored) | blank |
| `u` | units: `us` or `metric` (display only; keys stay in yd) | `us` |

Element ids the scenarios use: `strokes` (strokes to the target), `table` (benchmark table), `datasets` ("Two data sets, two answers"), `sources`.

What the page must show:

- The headline names the biggest category of `gap_split(h, t)` and its strokes out of the whole gap ("approach: about 1.9 of 5 strokes"), with the share source named (Arccos via Golf Monthly, S1 or S2) and blended pairs said to be blended.
- Category handicaps as bars on one 0 to 30 axis with the golfer's own handicap marked; a bar above 20 says modeled.
- Strokes to the target, sorted, labeled modeled, with "practice this first" on the top row. A category at or below the target shows 0 and says it is already at the target level.
- The benchmark table at 0, 5, 10, 15, 20, 25, 30 for every stat in `STATS`, each cell marked measured with its S-number, interpolated, or modeled. Three-putts shown per round (per cent of holes times 18) and labeled as converted.
- "Two data sets, two answers": the Shot Scope GIR ladder and the Arccos points on one chart, in per round, with the gap at 15 and 20 stated.
- Sources and assumptions: the one-stroke approximation, the GIR line reaching 0 at 30, Broadie's score bands (S11d) as a third reading not used, no penalty data, no women's data, fairways and doubles shown but not scored.

## Hard checks at the gate

Every check in the evaluator charter, plus: every number on the page traces to SOURCES.md or to `benchmark.py`; the judge bar of 0.70 on `eval/strokes-benchmark/cases.json`; shipped tools' tests and parity checks pass unchanged.

## Holdout

A second set of reference values and browser scenarios lives in the evaluator's private repo. The builder does not see it. The gate reports it as pass or fail with a count.

## Notes for the conductor

- Penalties are the obvious missing category. Doubles or worse stands in on the table only; do not score it.
- The page must not call a category handicap a "strokes gained" number. It is a benchmark match.

## Amendment, 2026-12-22: handicap 25 measured, 25 to 30 modeled

The 0 to 30 range is standard on every tool. This replaces the parts of decisions 3 and 5, M6, P3, P7 and the page notes that describe values above 20. Values at 0 to 20 do not change.

- Measured at 25: GIR 9 (S7), putts 34.3 (S21), up-and-down 25 (S22), driver 204 (S23), three-putt 13 (S24), doubles 9.18 (S25). 21 to 24 are interpolated for those six stats.
- `benchmark(stat, 30)`, modeled: GIR 5.785714, putts 35.2, up-and-down 19, driver 183, three-putt 13, fairways 45, doubles 11.7. From 25 to 30 each ladder is a straight line. GIR no longer reaches 0.
- Fairways stay modeled past 20 and hold at 45.
- P3: three-putts and fairways are level past 20; every other step stays strict.
- New constants: `END_RULE`, `LADDER_END`, `SHARE_TOP` (20, where the Arccos shares stop). `MEASURED_TOP` is 25.

## Amendment 2, 2026-12-22: 5 and 15 measured

This replaces the first amendment's line that values at 0 to 20 do not change. Handicaps 0, 10, 20 and 25 to 30 keep their values.

- Measured at 5 / 15: putts 30.3 / 32.1 (S21), up-and-down 47 / 34 (S22), driver 261 / 236 (S23), three-putt 6 / 11 (S24). Doubles at 15: 4.68 (S25). Doubles at 5 and all fairways between points stay interpolated.
- M5: putting at 30 putts reads 1.25 (was 0.769231) and the 18 handicap driver 229.4 yd (was 231.8). M7: putting 30 reads 1.25.
- Lookups: driver falls 2 yd from 5 to 10, so one yard there moves "plays like" by 2.5 handicaps. The lookup stays exact and ordered.

## Amendment, 2026-12-22: the page moved to the scoreboard design

The reference values and tests above still bind. These page notes replace the old ones. See ADR 0005.

- With no `h` in the address the page opens at the reader's remembered handicap, or 15. It was 18.
- The headline and the practice order use one ranking. Typed stats move both.
- The "plays like" bars and the chart of the two data sets are tables with the same numbers.
- S-numbers sit in the fold "Where the numbers come from". Table cells mark estimates in words or with an asterisk.
- The page has no poster art.
