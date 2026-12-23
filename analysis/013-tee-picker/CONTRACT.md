# 013 done contract: what tees should I play? Tee picker

Issue #115. Written by the evaluator on 2026-12-22 from [SPEC.md](SPEC.md) and [SOURCES.md](SOURCES.md). The gate checks the build against this file, the public tests in `tests/`, the browser scenarios in `eval/tee-picker/cases.json`, the rubric in `eval/tee-picker/rubric.md`, and a holdout set the builder does not see.

## Decisions on the spec's open questions

1. **One chart: S1.** The band comes from the Tee It Forward chart alone. Longleaf (S5) supplies the roll table, the club percentages and the par-4 scale (decision 3), never a second length band. The context panel may name Longleaf in one line as a longer, carry-based system.
2. **Linear interpolation between rows, labeled MODELED.** On a chart row the page prints the band as S1 prints it and cites S1. Off a row it prints the interpolated band and the word "modeled", and names the two rows it sits between. Above 275 yd the band stays at the 275 row and the page says the chart stops there; the S2 draft row is not used.
3. **Example par 4: scaled from the set, the user may type it.** The default par 4 for a set is its 18-hole length times 361 / 5,618, rounded to the yard and held inside 150 to 600 yd. 361 yd is Longleaf's driver-plus-6-iron par 4 on its 5,618-yard course at 200 yd carry (S5); the scale is MODELED and the page says so. A typed par 4 replaces the default for that set.
4. **Ties go to the shorter set.** The program's aim is "tee it forward".
5. **Total distance.** The input is total driver distance, carry plus roll, and the page says so beside the input. S7 measures total; S1 does not say. Carry for the approach comes from total through the S5 roll table (step 4 of the model).
6. **Parity: 1e-9 absolute on every output.**

Two findings from writing the contract:

- **The default 225 yd drive puts a 386 yd par 4 on the 6,000 set at a 4-iron.** The S5 scale puts a driver-plus-6-iron hole on a 5,618 course; the S1 band at 225 runs 5,800 to 6,000. The two systems disagree by a couple of clubs at the same golfer. Show it; do not tune it away.
- **At 212 yd no default set sits in the band** (5,488 to 5,688). The pick is Middle (5,200, 288 short), not Back (6,000, 312 long).

## Interface the tests import

The tests put this folder and `analysis/009-shots-received/` on `sys.path` and import `tees`. `tees` imports `shots` from 009 read only for the Course Handicap.

| Name | Signature | Returns |
|---|---|---|
| `CHART` | constant | tuple of `(drive_yd, lo_yd, hi_yd)`, the eight S1 rows, 100 to 275 ascending |
| `ROLL` | constant | tuple of `(carry_yd, roll_yd)`, the eight S5 columns |
| `CLUBS` | constant | tuple of `(key, pct)` in S5 order: `driver` 100, `3w` 90, `3h` 84, `4i` 79, `5i` 74, `6i` 69, `7i` 64, `8i` 59, `9i` 54, `pw` 50, `gw` 46, `sw` 42, `lw` 39 |
| `RA_DRIVE_YD` | constant | `{"men": {"u6": 239.2, "6-12": 219.8, "13-20": 200.0, "21+": 176.6}, "women": {"u6": 196.7, "6-12": 177.5, "13-20": 155.0, "21-28": 141.5, "29+": 119.8}}` (S7) |
| `DEFAULT_SETS` | constant | `(("Tips", 6800), ("Back", 6000), ("Middle", 5200), ("Forward", 4400), ("Family", 3600))` (S4 lengths; names are ours) |
| `DEFAULT_DRIVE_YD` | constant | 225 |
| `DRIVE_INPUT`, `SET_YARDS`, `PAR4_INPUT` | constants | `(100.0, 300.0)`, `(1500.0, 8000.0)`, `(150.0, 600.0)` |
| `MAX_SETS` | constant | 6 |
| `PAR4_SCALE` | constant | `361 / 5618` |
| `band` | `(drive)` | dict `drive_yd`, `lo_yd`, `hi_yd`, `mid_yd`, `exact`, `clamped` |
| `verdict` | `(yards, band)` | dict `status` (`"in"`, `"short"`, `"long"`), `gap_yd` |
| `roll_at` | `(carry)` | float |
| `carry_from_total` | `(total)` | float |
| `default_par4` | `(yards)` | float, whole yards |
| `approach` | `(total, par4)` | dict `carry_yd`, `left_yd`, `state` (`"reach"`, `"club"`, `"beyond"`), `club`, `club_carry_yd`, `partial` |
| `plan` | `(drive, sets)` | dict `band`, `sets`, `pick` |
| `drive_for_band` | `(group, key)` | float, from `RA_DRIVE_YD` |
| `compare_sets` | `(index, a, b)` | dict `ch_a`, `ch_b`, `ch_a_round`, `ch_b_round`, `change`, `par_diff` |

The model, step by step:

1. **`band(d)`**: on `[100, 275]`, `lo` and `hi` interpolate on a straight line in `d` between the two S1 rows around it (a row returns its own band). Above 275, the 275 row, `clamped = "high"`. `exact` is True on a row (within 1e-9) or when clamped. `mid_yd = (lo + hi) / 2`.
2. **`verdict(y, b)`**: `"short"` with `gap = lo - y` when `y < lo`; `"long"` with `gap = y - hi` when `y > hi`; else `"in"`, gap 0. A length on an edge is in.
3. **`roll_at(c)`**: S5 roll, linear in carry between columns, 25 below 100 yd carry and 15 above 275.
4. **`carry_from_total(t)`**: the carry `c` with `c + roll_at(c) == t`. `c + roll_at(c)` rises with `c`, so the answer is unique. 225 total gives 205 carry.
5. **`default_par4(y)`**: `floor(y x PAR4_SCALE + 0.5)` held inside `PAR4_INPUT`.
6. **`approach(t, p)`**: `carry = carry_from_total(t)`, `left = p - t`. `left <= 0`: state `"reach"`, `club` None. `left > 0.90 x carry` (beyond the 3-metal): state `"beyond"`, `club` None. Otherwise state `"club"`: the club from `3w` to `lw` whose carry `pct / 100 x carry` is nearest to `left`; a tie goes to the longer club. `partial` is True when `left` is under the `lw` carry. Approach clubs are chosen by carry alone (the ball must fly to the green); the S5 club roll is not used.
7. **`plan(d, sets)`**: `sets` is a list of 1 to `MAX_SETS` dicts with `name`, `yards` and an optional `par4`. Each output row keeps `name` and `yards` and adds the verdict, `par4_yd` (typed or default), `par4_default`, and `approach(d, par4_yd)`. `pick` is an index into `sets`: among sets in the band, the one nearest `mid_yd`; with none in the band, the smallest gap. Ties within 1e-6 yd go to the shorter set.
8. **`compare_sets(i, a, b)`**: `a` and `b` are dicts `cr`, `slope`, `par`. `ch_a = shots.course_handicap(i, a["cr"], a["slope"], a["par"])`, the same for `b`; `*_round` through `shots.round_handicap`; `change = ch_b - ch_a` unrounded; `par_diff = b["par"] - a["par"]`. The input checks are 009's.

`ValueError` for: a drive outside `DRIVE_INPUT`; a set length outside `SET_YARDS`; a typed par 4 outside `PAR4_INPUT`; no sets or more than `MAX_SETS`; an unknown group or band key; a value that is not finite; a boolean where a number belongs. No function mutates a constant.

## Reference values

| Id | Quantity | Value | Tolerance | Source |
|---|---|---|---|---|
| R1 | S1 bands at 100 / 125 / 150 / 175 / 200 / 225 / 250 / 275 yd | 2,100-2,300 / 2,800-3,000 / 3,500-3,700 / 4,400-4,600 / 5,200-5,400 / 5,800-6,000 / 6,200-6,400 / 6,700-6,900 | exact | S1 |
| R2 | S5 roll at carry 100 to 275 | 25, 25, 23, 23, 20, 20, 15, 15 | exact | S5 |
| R3 | S5 club carry, % of driver | the `CLUBS` list | exact | S5 |
| R4 | R&A men total drive, u6 / 6-12 / 13-20 / 21+ | 239.2 / 219.8 / 200.0 / 176.6 yd | exact | S7 |
| R5 | R&A women total drive, u6 / 6-12 / 13-20 / 21-28 / 29+ | 196.7 / 177.5 / 155.0 / 141.5 / 119.8 yd | exact | S7 |
| R6 | Best Tees default lengths | 3,600 / 4,400 / 5,200 / 6,000 / 6,800 yd | exact | S4 |
| R7 | S6 check: 200 carry, 6-iron into a 361 yd par 4 | `approach(220, 361)`: 141 left, `6i`, 138 carry | 1e-9 | S5, S6 |
| R8 | Par-4 scale | 361 / 5,618 | exact | S5 |

Model values (1e-6):

| Id | Call | Result |
|---|---|---|
| M1 | `plan(225, DEFAULT_SETS)` | band 5,800 to 6,000, exact; pick Back; Tips long 800, Middle short 600, Forward short 1,400, Family short 2,200; default par 4s 437 / 386 / 334 / 283 / 231; Back: carry 205, 161 left, `4i`; Tips `beyond`; Forward `lw` partial |
| M2 | `band(212)` | 5,488 to 5,688, not exact; `plan(212, DEFAULT_SETS)` picks Middle (short 288; Back long 312); Back 174 left `beyond`; Middle 122 left `7i` |
| M3 | `band(300)` | 6,700 to 6,900, `clamped "high"`; Family's 231 yd par 4 `reach` (left -69) |
| M4 | `carry_from_total` at 100 / 175 / 200 / 250 / 265 / 300 | 75 / 152 / 177.272727 / 231.25 / 250 / 285 |
| M5 | `plan(239.2, DEFAULT_SETS)` (men u6) | band 6,027.2 to 6,227.2; pick Back, short 27.2 |
| M6 | `approach(200, 230)` | carry 177.272727, 30 left, `lw`, partial |
| M7 | `compare_sets(14.2, {cr 71.8, slope 131, par 72}, {cr 69.4, slope 124, par 72})` | 16.261947 to 12.982301 (16 to 13), change -3.279646, par diff 0 |

## Model properties

- P1. `band` returns S1's printed band on each row and lies between its neighbors' bands off a row; `lo` and `hi` never fall as the drive rises.
- P2. `hi_yd - lo_yd == 200` everywhere (every S1 band is 200 yd wide).
- P3. `carry_from_total(t) + roll_at(carry_from_total(t)) == t` within 1e-9 across the drive input.
- P4. `pick` always names a set in the band when one exists; with none in the band, no set has a smaller gap.
- P5. Moving every set's length by the same amount the band moves keeps the same pick.
- P6. At a fixed par 4, a longer drive never leaves more yards and never picks a longer club.
- P7. `ValueError` on each bad input above.
- P8. `compare_sets(i, a, a)` gives `change == 0`.

## JS port and parity

- `analysis/013-tee-picker/export.py` writes `site/tee-picker/tests/parity_fixture.json` with three lists:
  - `plan`: `{args, result}` for at least 150 calls covering drives 100, 275 and 300, every chart row, off-row drives, one to six sets, sets on a band edge, ties, typed and default par 4s, and every approach state;
  - `carry`: `{args, result}` for at least 50 totals across the input;
  - `compare`: `{args, result}` for at least 30 pairs, including different pars and plus indexes.
  - The args are `{drive, sets}` for `plan`, `{total}` for `carry`, and `{index, a, b}` for `compare`; each result is the Python return value.
- `site/tee-picker/tests/parity.mjs` replays the fixture against the page's JS and exits non-zero on any miss. `tests/test_contract_parity.py` runs it and checks coverage.
- `export.py` also writes `results/published.json` with a `default` entry and a `scenarios` object keyed by case id: every number the page prints on its default screen and on each public scenario's URL state; and `results/bands.csv`, the band, pick under the default sets and Back's approach for drives 100 to 300 by 5 yd. A number on the page with no row in `results/` or line in SOURCES.md fails the gate.

## The page

`site/tee-picker/index.html`, unlisted (no nav link, no sitemap entry, no tools hub card) until the soak check.

URL state:

| Key | Meaning | Default |
|---|---|---|
| `d` | total driver distance, yd | 225 |
| `g` | `men` or `women`, for the handicap fallback | `men` |
| `hb` | an `RA_DRIVE_YD` band key; with no `d`, fills the drive | none |
| `y` | set lengths, yd, comma separated | `6800,6000,5200,4400,3600` |
| `n` | set names, comma separated | the default names |
| `p4` | par 4 per set, comma separated, empty for the default | none |
| `hi` | Handicap Index | none |
| `cr`, `sl`, `par` | Course Rating, Slope, par per set, comma separated | none |
| `m` | `1` shows yards as metres; URL values stay yards | off |

A bad or missing value falls back to its default; a band key not in the group falls back to no band. Element ids the scenarios use: `answer` (headline and inputs), `ladder` (band strip), `sets` (verdicts), `approach`, `handicap`, `context`, `coach`, `sources`.

What the page must show:

- The headline: the drive, the band, and the picked set by name and length ("With a 225-yard drive, play 5,800 to 6,000 yards. On this card that is Back (6,000)."). Off a row the band carries "modeled". With no set in the band, the headline says the nearest set and how far short or long it sits.
- The band strip: the S1 rows as a ladder, the golfer's drive marked, each set placed by its length.
- The verdict per set: in band, short or long, with the gap.
- The approach table: per set, the par 4 (marked default and modeled, or typed), yards left, and the club; the `reach`, `beyond` and partial-wedge states in words.
- The handicap panel, when `hi` and a set's CR, Slope and par are typed: Course Handicap per set, the change between the picked set and each other set, and Rule 6.2b (S10b) when pars differ. With nothing typed, one line says what to type.
- The context panel: S3's 6,700 vs 8,100 yd line; the R&A averages (S7) with "handicap explains about 15 percent of the spread in driving distance between golfers" (S7c); the Best Tees anchors (S4) named as a 7-iron method the page does not model.
- A coach card: the drive, the band, the pick and the approach club on one card a coach can show on the first tee.
- Sources and assumptions: total distance; chart rows step 25 yd; interpolation and the par-4 scale MODELED; Longleaf's club percentages credited to TrackMan with data not shown; handicap is a weak guide to distance.
- The page never calls a set "correct" or "required". The chart is a guideline (S1).

## Hard checks at the gate

Every check in the evaluator charter, plus: every number on the page traces to SOURCES.md or `results/`; the judge bar of 0.70 on `eval/tee-picker/cases.json`; tool 009's tests and parity pass unchanged; no file under `analysis/009-shots-received/` or `site/shots-received/` changes.

## Holdout

A second set of reference values and browser scenarios lives in the evaluator's private repo. The builder does not see it. The gate reports it as pass or fail with a count.

## Notes for the conductor

- Lead with the length band and the set name. The approach club is the proof, not the headline.
- The default sets come from S4's suggested setup. The names are ours; say so in the sources.
- Read the playbook's c6 lesson before the page: the first phone screen shows the headline above any art.
