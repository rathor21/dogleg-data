# 009 done contract: how many shots do I get, shots-received converter

Issue #99. Written by the evaluator on 2026-12-21 from [SPEC.md](SPEC.md) and [SOURCES.md](SOURCES.md). The gate checks the build against this file, the public tests in `tests/`, the browser scenarios in `eval/shots-received/cases.json`, the rubric in `eval/shots-received/rubric.md`, and a holdout set the builder does not see.

## Decisions on the spec's open questions

1. **Edition: build now, name what was read.** The Course Handicap formula, the allowance-on-unrounded rule (S1b, S2) and the Appendix C allowances are the parts the model uses, and both sources agree on them. The page names the document it read ("USGA and R&A Rules of Handicapping, the edition hosted by SCGA, read December 2026") and says the allowances are recommendations. It never says "2024 edition" unless the researcher confirms that edition from a primary page. The edition check is not a build blocker.
2. **Rounding: half away from zero.** `round_handicap(x)` rounds the size of `x` to the nearest whole number with .5 going up, then puts the sign back: 2.5 gives 3, -2.5 (a +2.5) gives -3 (+3), -3.4 gives -3. A plus value and a regular value of the same size round the same way. The source does not settle the plus half (SPEC open question 2), so the page states this rule as an assumption in its sources section. A value within 1e-9 of a half counts as the half, so float noise never flips a result (test R9).
3. **Slope: inputs 55 to 155, never stated as a fact.** The model accepts an integer Slope Rating from 55 to 155 and raises `ValueError` outside it. The page uses those bounds for the input and its error message, and does not print "Slope Ratings run from 55 to 155" or any other claim about the scale beyond 113 as standard (S5), while S5b stays UNVERIFIED.
4. **9-hole allocation: ascending 18-hole stroke indexes only** (S6b). No committee re-rank in v1. The page says so in one line.
5. **Average Index line: dropped.** S8 was never read. No average Index appears anywhere on the page in v1.
6. **Parity: exact on integers and labels, 1e-9 on floats.** Playing Handicaps, allocations, match strokes and net scores match as equal integers; Course Handicaps and breakdown parts agree to 1e-9.

Two findings from writing the contract:

- The allowance goes on the unrounded Course Handicap, and the difference shows. A 12.4 Course Handicap at 95% plays off 12 (12.4 x 0.95 = 11.78); rounding first would give 11 (test M6).
- A 4.2 Index on a 113 slope with a 70.3 rating at par 72 gives 2.5 on paper and 2.4999999999999973 in floating point. The answer is 3 shots (test R9). Build the rounding so it says 3.

## Interface the tests import

The tests put this folder on `sys.path` and import `shots`.

| Name | Signature | Returns |
|---|---|---|
| `FORMATS` | constant | dict, format key to allowance: `individual_stroke` 0.95, `individual_stableford` 0.95, `individual_par_bogey` 0.95, `individual_max_score` 0.95, `fourball_stroke` 0.85, `fourball_stableford` 0.85, `fourball_par_bogey` 0.90, `singles_match` 1.00, `fourball_match` 0.90 (S3) |
| `STANDARD_SLOPE` | constant | 113 (S5) |
| `course_handicap` | `(index, rating, slope, par, holes=18)` | float, unrounded (S1, S1d) |
| `breakdown` | `(index, rating, slope, par, holes=18)` | dict `base`, `slope_part`, `rating_part`, `course_handicap` |
| `round_handicap` | `(x)` | int, half away from zero (decision 2) |
| `allowance` | `(format, small_field=False)` | float |
| `playing_handicap` | `(course_handicap, allowance)` | int |
| `allocate` | `(playing_handicap, stroke_indexes)` | list of ints, strokes per hole in the order given |
| `match_strokes` | `(ph_a, ph_b)` | dict `a`, `b`: strokes each player receives |
| `net_scores` | `(course_handicap, pars, stroke_indexes)` | list of dicts `par`, `strokes`, `net_par`, `net_double_bogey`, one per hole |

- **`course_handicap`**: 18 holes, `index * slope / 113 + (rating - par)`. 9 holes, `(index / 2) * slope / 113 + (rating - par)` with the 9-hole rating, slope and par. A plus Index is a negative `index`.
- **`breakdown`**: `base` is the Index (18 holes) or half of it (9 holes); `slope_part = base * (slope / 113 - 1)`; `rating_part = rating - par`; the three sum to `course_handicap` within 1e-12.
- **`round_handicap(x)`**: `sign(x) * floor(abs(x) + 0.5)`, where an `abs(x)` within 1e-9 below a half rounds as the half.
- **`allowance(format, small_field)`**: `FORMATS[format]`, except `individual_stroke` with `small_field=True` gives 1.0 (Interpretation C/1, S3 note). `small_field` changes no other format.
- **`playing_handicap(ch, a)`**: `round_handicap(ch * a)`, on the unrounded `ch` (S1c, S2). `a` is any allowance in (0, 1], so a custom percentage works.
- **`allocate(ph, si)`**: `si` is the stroke index of each hole played: 18 distinct integers 1 to 18, or 9 distinct integers from 1 to 18. Rank the holes by stroke index, lowest first. For `ph` above 0, stroke k (k = 1, 2, ...) goes to the hole of rank `(k - 1) mod n`; past n strokes the order repeats (S6). For `ph` below 0, each of the `abs(ph)` give-backs goes to the hole of rank `n - 1 - ((k - 1) mod n)`, so the highest index gives back first (S4); those holes get -1, -2 and so on. Strokes sum to `ph`.
- **`match_strokes(a, b)`**: the lower Playing Handicap plays off zero, the other receives the difference (S3b). Equal handicaps give 0 and 0.
- **`net_scores(ch, pars, si)`**: strokes from `allocate(round_handicap(ch), si)` (S7 uses the Course Handicap at 100%), `net_par = par + strokes`, `net_double_bogey = par + 2 + strokes`. The par 54+ cap in Rule 3.1 is out of scope.
- `ValueError` for: an Index outside -10.0 to 54.0 or not finite; `holes` other than 18 or 9; a Slope Rating not a whole number from 55 to 155; a Course Rating outside 50.0 to 85.0 (18 holes) or 25.0 to 42.5 (9 holes); a par outside 54 to 80 (18 holes) or 27 to 40 (9 holes); an unknown format; an allowance outside (0, 1] or not finite; a stroke index list of the wrong length, with repeats, or with a value outside 1 to 18; a hole par outside 3 to 6; `pars` and `si` of different lengths. Booleans count as bad numbers everywhere. No function changes a list passed to it.

## Reference values

| Id | Quantity | Value | Tolerance | Source |
|---|---|---|---|---|
| R1 | Course Handicap formula, 18 holes | `index * slope / 113 + (rating - par)` | formula | S1 |
| R2 | Course Handicap formula, 9 holes | `(index / 2) * slope9 / 113 + (rating9 - par9)` | formula | S1d |
| R3 | Standard Slope | 113; at Slope 113 and rating equal to par, CH equals the Index | 1e-12 | S1, S5 |
| R4 | Allowances | the nine values in `FORMATS` | exact | S3 |
| R5 | Small field, individual stroke play | 100% | exact | S3 note |
| R6 | Four-ball match play example | CH 10, 18, 27, 39 at 90% give 9, 16, 24, 35 | exact | S3c |
| R7 | Plus reduced by allowance | +4 at 85% gives +3 (`playing_handicap(-4, 0.85) == -3`) | exact | S4 |
| R8 | Allocation past 18 | PH 22 gives 2 strokes on SI 1 to 4, 1 on SI 5 to 18 | exact | S6 |
| R9 | Give-back order | PH +3 gives back on SI 18, 17, 16 | exact | S4 |
| R10 | Maximum Index | 54.0 accepted, 54.1 raises | exact | S5c |

Model values (Course Handicaps to 1e-9; the rest exact):

| Id | Call | Result |
|---|---|---|
| M1 | Index 15.0, CR 73.1, Slope 132, par 72 (S9 sample tee, par assumed) | CH 18.622124, PH 19 at 100%, 18 at 95% |
| M2 | `breakdown` of M1 | base 15.0, slope part 2.522124, rating part 1.1 |
| M3 | Forward tee, Index 15.0, CR 69.8, Slope 121, par 72 | CH 13.861947, PH 14 at 100%, 13 at 95% |
| M4 | Opponent Index 24.0 on the M1 tee | CH 29.135398; singles match play 19 v 29, the 24.0 receives 10 on SI 1 to 10; four-ball match play 17 v 26, receives 9 |
| M5 | Plus 2.3 (index -2.3) on the M1 tee | CH -1.586726; PH -2 (+2) at 95%; gives back on SI 18 and 17 |
| M6 | `playing_handicap(12.4, 0.95)` | 12 (allowance on the unrounded value; rounding first gives 11) |
| M7 | 9 holes, Index 15.0, CR9 36.4, Slope9 130, par9 36 | CH 9.028319, PH 9 at 100% and at 95% |
| M8 | Sensitivity strip on the M1 tee at 95%, Index 0, 5, 10, 15, 20, 25, 30, 36 | 1, 7, 12, 18, 23, 29, 34, 41 |
| M9 | `round_handicap` | 2.5 to 3, -2.5 to -3, 18.5 to 19, -0.5 to -1, 0.49 to 0, -3.4 to -3, 0 to 0 |
| M10 | `course_handicap(4.2, 70.3, 113, 72)` then `round_handicap` | 3 (the float result sits just under 2.5) |

## Model properties

- P1. `breakdown` parts sum to `course_handicap` within 1e-12 for 18 and 9 holes.
- P2. `sum(allocate(ph, si)) == ph` for every `ph` from -10 to 60, on 18-hole and 9-hole index lists.
- P3. Strokes on any two holes differ by at most 1, and a hole with a lower stroke index never receives fewer strokes than a hole with a higher one.
- P4. `allocate` returns strokes in the order of `si`, not sorted: a shuffled `si` gives the same strokes per index.
- P5. Playing Handicap never falls as the Index, the Slope (for an Index of 0 or more) or the Course Rating rises, and never rises as par rises.
- P6. `match_strokes` gives one side 0 and the other the difference, for plus handicaps too.
- P7. `net_double_bogey - net_par == 2` on every hole, and `net_par - par` equals that hole's strokes.
- P8. `ValueError` on each bad input listed above.
- P9. No function changes the lists passed to it.

## JS port and parity

- `analysis/009-shots-received/export.py` writes `site/shots-received/tests/parity_fixture.json`, one object with five lists:
  - `course_handicap`: `{index, rating, slope, par, holes, course_handicap, breakdown}` for at least 400 input sets, covering plus and regular Indexes, Slopes 55 and 155, ratings above and below par, and both hole counts;
  - `playing_handicap`: `{course_handicap, allowance, playing_handicap}` for every format plus at least five custom allowances, on at least 60 Course Handicaps including values that land on a half;
  - `allocate`: `{playing_handicap, stroke_indexes, strokes}` for every Playing Handicap from -10 to 60 on at least three 18-hole and two 9-hole index lists, at least one of them not in hole order;
  - `match_strokes`: `{ph_a, ph_b, a, b}` for at least 30 pairs, plus handicaps among them;
  - `net_scores`: `{course_handicap, pars, stroke_indexes, rows}` for at least 10 cards, plus handicaps among them.
- `site/shots-received/tests/parity.mjs` replays the fixture against the page's JS and exits non-zero on any miss. `tests/test_contract_parity.py` runs it and checks the coverage.
- `export.py` also writes `results/published.json`, with a `default` entry and a `scenarios` object keyed by case id: every number the page prints on its default screen and on each public scenario's URL state (Course Handicap, Playing Handicap, breakdown parts, allocation, tee table, match line, sensitivity strip), keyed by scenario id. Any table rendered into the HTML ahead of time reads its rows from that file, and a test proves the printed cells equal it. A number on the page with no row in `results/` fails the gate.

## The page

`site/shots-received/index.html`, unlisted (no nav link, no sitemap entry, no tools hub card) until the soak check.

URL state:

| Key | Meaning | Default |
|---|---|---|
| `i` | Handicap Index; a plus Index is written negative (`i=-2.3`) and shown as +2.3 | 15.0 |
| `n` | holes, 18 or 9 | 18 |
| `cr` | Course Rating of the tee (9-hole rating when `n=9`) | 73.1 (18), none for 9 |
| `sr` | Slope Rating | 132 |
| `par` | par of the tee | 72 |
| `f` | format key from `FORMATS`, or `custom` | `individual_stroke` |
| `pct` | custom allowance in per cent, 1 to 100, with `f=custom` | 100 |
| `sf` | `1` for a field under 30 players | off |
| `si` | stroke index per hole, comma list in hole order | none: the card lists stroke indexes 1 to 18 |
| `hp` | par per hole, comma list in hole order | none: net par and net double bogey hidden |
| `t2`, `t3`, `t4` | extra tees, each `rating,slope,par` | none |
| `o` | match play opponent's Index | none |

When `n=9` and no `cr`, `sr` or `par` is given, the page asks for the 9-hole numbers instead of carrying the 18-hole defaults over.

Element ids the scenarios use: `answer` (headline and inputs), `card` (stroke card), `breakdown`, `tees` (tee comparison), `match`, `strip` (sensitivity strip), `allowances`, `sources`.

What the page must show:

- The headline names the shots received for the chosen format and the 100% figure beside it, with the Course Handicap to one decimal and the allowance in per cent ("18 shots in individual stroke play (95%). Course Handicap 18.6; 19 at 100%.").
- A plus Playing Handicap reads as shots given back ("You give 2 shots back to the course"), never as "-2 shots".
- The breakdown: Index, slope part and rating part as three named segments that add to the Course Handicap, each with its value and a one-line cite (S1).
- The stroke card: each hole (or stroke index) marked 0, 1, 2 or a give-back, with net par and net double bogey when `hp` is set.
- The tee comparison: Course Handicap and Playing Handicap for each tee, live as inputs change.
- The match line: who receives how many and on which stroke indexes, with the lower handicap at zero.
- The sensitivity strip: shots received for Index 0 to 36 on this tee at the chosen allowance.
- The allowances table (S3), headed as recommended, with the small-field note.
- Sources and assumptions: the Rules of Handicapping document as read, allowances recommended, the rounding rule for plus halves (decision 2), par 72 assumed on the default tee, 9-hole allocation by 18-hole indexes, no course database: the user types the scorecard.

## Hard checks at the gate

Every check in the evaluator charter, plus: every number on the page traces to SOURCES.md or to `results/published.json`; the judge bar of 0.70 on `eval/shots-received/cases.json`; shipped tools' tests and parity checks pass unchanged.

## Holdout

A second set of reference values and browser scenarios lives in the evaluator's private repo. The builder does not see it. The gate reports it as pass or fail with a count.

## Notes for the conductor

- The tool teaches as well as converts. A page that shows only the number, without the slope part and rating part, misses the spec.
- Do not call the Playing Handicap a Course Handicap or the other way round. The headline names both.
- Do not invent a named course's ratings. The default tee is the PDF's sample, labeled as a sample.
