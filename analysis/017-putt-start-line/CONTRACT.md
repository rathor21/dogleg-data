# 017 done contract: why do I miss putts left or right? Putt start-line lab

Issue #137. Written by the evaluator on 2026-12-22 from [SPEC.md](SPEC.md) and [SOURCES.md](SOURCES.md). The gate checks the build against this file, the public tests in `tests/`, the browser scenarios in `eval/putt-start-line/cases.json`, the rubric in `eval/putt-start-line/rubric.md`, and a holdout set the builder does not see.

## Decisions on the spec's open questions

1. **Face share: 0.83, fixed.** S1 and S5 use it, S7's physics check gives 0.825, and it sits inside the 0.80 to 0.92 range of S2 to S6. No toggle: a reader who moves it learns nothing the range line does not say. The page prints "0.83 (sources give 0.80 to 0.92, S2 to S6)" beside the split.
2. **Spread presets: four, each labeled with what it measures.** Tour top 0.39 and 10 hcp 0.81 (S1 regression, derived, so the page says "from S1's fit"), elite 0.59 (S1 Table I), amateur average 0.87 (S10, derived). The three S1 values read "relative to your aim"; the S10 value reads "relative to the target, aim included". A typed spread from 0.2 to 2.0 deg reads "your number". No preset past 10 handicap other than S10's mixed group.
3. **Hole speed: two fixed choices.** Dying (0 m/s at the hole, half width 54 mm) and firm (0.69 m/s, 17 in past at stimp 10, half width 41.0 mm), both from 012 S6 (S17 here). No speed input in v1.
4. **Impact point: one line, no sign.** "A strike 5 mm off centre turns the start about 0.17 deg (S1). The sources do not say which way toe and heel turn it." No input, no direction. The page never says toe goes right.
5. **Spread fixed across lengths.** S10 gives two lengths from one group with 5 putts a cell; a line through two noisy points would print more than the data hold. The sources section says the spread is held fixed and that S10 measured it larger at 4 m than at 1.22 m.
6. **Parity tolerance.** 1e-9 relative on `start`, `tol`, `p`, `offset_m`, `w_m`; 1e-12 m absolute on `miss_m`; texts equal as strings.
7. **Length: feet by default.** Input 2 to 20 ft (whole) or 0.5 to 6.0 m (0.1 steps). The model takes metres; 20 ft is 6.096 m, so the model box runs 0.5 to 6.1 m.
8. **Display.** Angles print to 0.01 deg, rounded half up on the absolute value, with "right" or "left"; a start that rounds to 0.00 prints "straight". Make chance prints as "N in 100", N = `floor(100 p + 0.5)`; N of 100 prints "more than 99 in 100" and N of 0 prints "fewer than 1 in 100". A miss prints in cm or inches to one decimal, rounded half up.
9. **Sign rule.** Right is positive for face, path and start. For a right-handed player a face right of the aim is open and a path right of the aim is in-to-out. The page labels both words once beside the inputs.

## Interface the tests import

The tests put this folder on `sys.path` and import `startline`. No other tool's module.

| Name | Signature | Returns |
|---|---|---|
| `WF`, `WF_RANGE`, `IMPACT_DEG_PER_MM` | constants | 0.83; `(0.80, 0.92)`; 0.034 (S1, S2 to S6) |
| `RH`, `VC`, `VS`, `FT`, `IN` | constants | 0.054 m, 1.63 m/s, 1.83 m/s, 0.3048 m, 0.0254 m (012 S1, S6, S9; S16) |
| `SPEEDS` | constant | `{"dying": 0.0, "firm": 0.69}` m/s at the hole |
| `PRESETS` | constant | tuple of `(key, sd_deg, source)`: `("tour", 0.39, "S1")`, `("elite", 0.59, "S1")`, `("hcp10", 0.81, "S1")`, `("amateur", 0.87, "S10")` |
| `LEN_M`, `URL_M`, `LEN_FT`, `FACE`, `PATH`, `SD` | constants | `(0.5, 6.1)`, `(0.5, 6.0)`, `(2, 20)`, `(-3.0, 3.0)`, `(-5.0, 5.0)`, `(0.2, 2.0)` |
| `DEFAULT_FT`, `DEFAULT_M`, `DEFAULT_PRESET`, `DEFAULT_SPEED` | constants | 10, 3.0, `"amateur"`, `"firm"` |
| `LADDER_M`, `LADDER_FT` | constants | `(1, 2, 3, 4, 6)`, `(3, 6, 10, 15, 20)` |
| `S3_TOL` | constant | the nine rows of S3's robot table as `(ft, start_deg, face_deg)`, 3 to 12 ft |
| `start_deg` | `(face, path)` | start direction, deg, right positive |
| `half_width_m` | `(speed)` | effective half width of the hole at that speed, m |
| `tol_deg` | `(d, speed)` | largest start error that still drops, deg, `d` in m |
| `p_make` | `(d, mu, sd, speed)` | make chance from start line alone, a fraction |
| `make` | `(d, face, path, sd, speed="firm")` | dict, below |
| `round_half_up` | `(x, dp)` | `x` rounded half up on its absolute value to `dp` places, sign kept |
| `deg_text` | `(x)` | `"0.83 deg right"`, `"0.17 deg left"`, `"straight"` |
| `pct_text` | `(p)` | `"62 in 100"`, `"more than 99 in 100"`, `"fewer than 1 in 100"` |
| `miss_text` | `(m, unit)` | `"1.7 cm"` for unit `"m"`, `"0.7 in"` for unit `"ft"` |

The model, step by step:

1. **`start_deg(face, path)`**: `WF face + (1 - WF) path`.
2. **`half_width_m(speed)`**: `RH sqrt(1 - v / VC)`, `v = SPEEDS[speed]`.
3. **`tol_deg(d, speed)`**: `atan(half_width_m(speed) / d)` in degrees.
4. **`p_make(d, mu, sd, speed)`**: `Phi((t - mu) / sd) - Phi((-t - mu) / sd)`, `t = tol_deg(d, speed)`, `Phi` the standard normal CDF.
5. **`make(d, face, path, sd, speed)`** returns `start`, `from_face` (`WF face`), `from_path` (`(1 - WF) path`), `w_m`, `tol`, `offset_m` (`d tan(start)`, signed), `miss_m` (`max(0, |offset_m| - w_m)`), `drops` (`|offset_m| <= w_m`), `side` (`"right"`, `"left"`, or `"centre"` when `start` is 0), `p` (`p_make(d, start, sd, speed)`).
6. **`round_half_up(x, dp)`**: `sign(x) floor(|x| 10^dp + 0.5) / 10^dp`.

`ValueError` for: `d` outside `LEN_M`, `face` outside `FACE`, `path` outside `PATH`, `sd` outside `SD`, a `speed` not in `SPEEDS`, `p` outside 0 to 1 in `pct_text`, a negative `m` or a unit other than `"m"` or `"ft"` in `miss_text`; a value that is not finite, a boolean or a string where a number belongs. No function mutates a constant.

## Reference values

| Id | Quantity | Value | Tolerance | Source |
|---|---|---|---|---|
| R1 | Face and path share of start direction | 0.83 and 0.17; sources range 0.80 to 0.92 | exact | S1, S5; S2 to S6 |
| R2 | Impact point coefficient | 0.034 deg per mm (5 mm gives 0.17 deg) | exact | S1 |
| R3 | Start-direction spread | Tour top 0.39, elite 0.59, 10 hcp 0.81, amateur average 0.87 deg | exact | S1 (regression `0.027 x + 0.54`, Table I), S10 derived |
| R4 | Hole, capture speed | 108 mm (radius 0.054 m); 1.63 m/s | exact | S16; 012 S6 |
| R5 | Start tolerance, dying, 4 m | 0.77 deg | 0.005 | S17 derived |
| R6 | S1's check | 0.39 deg holes about 95 in 100 from 4 m, start line alone | 94.5 to 96 percent, dying | S1 |
| R7 | S3's robot table | 3 ft 2.80 to 12 ft 0.75 deg, nine rows | exact | S3 |
| R8 | 015's real make rates sit below this model | Tour 2 to 20 ft, 15 hcp 2 to 14 ft, below the centred firm Tour and amateur lines | every row | 015 `results/curves.csv` (015 S1, S2, S6) |

Model values (1e-6 relative unless marked):

| Id | Call | Result |
|---|---|---|
| M1 | `half_width_m("firm")`, `tol_deg(4, "dying")`, `tol_deg(3.048, "firm")` | 0.04100756 m, 0.7734460 deg, 0.7708065 deg |
| M2 | Default: `make(3.048, 0, 0, 0.87, "firm")` | start 0, "straight", drops, `p` 0.6243741, "62 in 100" |
| M3 | `make(4, 1, 0, 0.87, "dying")` | start 0.83, offset 0.05794898 m, miss 0.003948985 m ("0.4 cm", "0.2 in"), does not drop, `p` 0.4414237 |
| M4 | `make(4, 0, -1, 0.87, "dying")` | start -0.17, "0.17 deg left", offset -0.01186827 m, drops, `p` 0.6169494 |
| M5 | Coach: `make(3.048, 1, -2, 0.87, "firm")` | start 0.49, "0.49 deg right", drops, `p` 0.5529233 |
| M6 | `make(4, 0, 0, sd, "firm")` for 0.87 and 0.39 | `p` 0.5004114 ("50 in 100") and 0.8679522 ("87 in 100") |
| M7 | `make(2, 0, -3, 0.87, "firm")` | start -0.51, drops, `p` 0.7511312 |
| M8 | `make(6, 1, 0, 0.87, "firm")` | miss 0.04591592 m ("4.6 cm", "1.8 in"), `p` 0.2270168 |
| M9 | Ladder, `tol_deg` rounded to 0.01 | ft dying 3.38 / 1.69 / 1.01 / 0.68 / 0.51; ft firm 2.57 / 1.28 / 0.77 / 0.51 / 0.39; m dying 3.09 / 1.55 / 1.03 / 0.77 / 0.52; m firm 2.35 / 1.17 / 0.78 / 0.59 / 0.39 |
| M10 | Centred make chance table (SPEC.md) | the conductor's 25 cells, each within 0.06 percentage points |

## Model properties

- P1. `start_deg` is linear: a 1 deg face change moves the start 0.83 deg, a 1 deg path change 0.17 deg.
- P2. `p_make` is symmetric in `mu`, falls as `|mu|` grows, falls as `sd` grows (for `mu` 0), falls as `d` grows, and is lower firm than dying.
- P3. `tol_deg` falls with length and is lower firm than dying.
- P4. `drops` is true when `|start| <= tol` and false otherwise; `miss_m` is 0 when it drops.
- P5. `side` follows the sign of `start`.
- P6. Every centred make chance at 0.39 deg from 0.5 to 6.1 m is higher than at 0.87 deg.
- P7. `ValueError` on each bad input above; no function mutates a constant.

## JS port and parity

- `analysis/017-putt-start-line/export.py` writes `site/putt-start-line/tests/parity_fixture.json` with lists:
  - `make`: `{args: {d, face, path, sd, speed}, result}` for at least 400 calls covering lengths 0.5, 0.6096, 1, 2, 3, 3.048, 4, 6, 6.096 m and one more length from each unit off that list (for example 13 ft and 1.7 m); faces -3, -1, 0, 0.1, 1, 3; paths -5, -2, 0, 2, 5; every preset spread plus 0.2 and 2.0; both speeds; starts of both signs and of 0;
  - `text`: `{fn, args, result}` for at least 20 calls each of `deg_text`, `pct_text` and `miss_text` (both units), including values on a rounding tie (0.125 deg, 0.625, 0.625 in) and next to the 0.995 and 0.005 edges and the "straight" and "more than 99" cases.
- `site/putt-start-line/tests/parity.mjs` replays the fixture against the page's JS and exits non-zero on any miss beyond decision 6. `tests/test_contract_parity.py` runs it and checks coverage.
- `export.py` also writes:
  - `results/published.json` with a `default` entry and a `scenarios` object keyed by case id: every number the page prints on its default screen and on each public scenario's URL state;
  - `results/grid.csv`, one row per length `d_m` from 0.5 to 6.0 m by 0.1 m with centred `p` for each preset at each speed (columns `tour_dying`, `tour_firm` to `amateur_firm`);
  - `results/ladder.csv`, one row per `LADDER_M` entry then per `LADDER_FT` entry, with `unit` (`m` or `ft`), `len`, `tol_dying`, `tol_firm`;
  - `results/checks.csv`, 015's `tour_pct` (2 to 20 ft) and `hcp_15` (2 to 14 ft) copied from `analysis/015-make-putt/results/curves.csv` with `ft` and `m`. 017 reads that file; it imports no 015 module and changes no 015 file.
- A number on the page with no row in `results/` or line in SOURCES.md fails the gate.

## The page

`site/putt-start-line/index.html`, unlisted (no nav link, no sitemap entry, no tools hub card) until the soak check.

URL state:

| Key | Meaning | Default |
|---|---|---|
| `d` | putt length: whole feet 2 to 20; with `m=1`, metres 0.5 to 6.0 in 0.1 steps | 10 ft; 3.0 m |
| `f` | face at impact relative to aim, deg, right positive, -3 to 3 in 0.1 steps | 0 |
| `p` | path relative to aim, deg, right positive, -5 to 5 in 0.1 steps | 0 |
| `c` | spread preset: `tour`, `elite`, `hcp10`, `amateur` | `amateur` |
| `sd` | typed spread, deg, 0.2 to 2.0 in 0.01 steps; overrides `c` | none |
| `v` | hole speed: `dying` or `firm` | `firm` |
| `m` | `1` shows metres and cm | off (feet and inches) |

A missing value, a value that is not a number, or one outside its range falls back to its default. A value inside its range rounds half up to its step. Element ids the scenarios use: `answer` (headline and inputs), `split`, `picture`, `chance`, `chart`, `ladder`, `coach`, `sources`.

What the page must show:

- The answer: the start direction ("Starts 0.83 deg right") as the one focal element, MODELED, and beside it, no larger, the result at the hole for one putt on that start line: "drops" or "misses 1.7 cm right of the edge" (unit by `m`). Length, speed and spread named in its label.
- The inputs: length, face, path (each with its sign words), spread (four labeled presets and a typed field), hole speed, units. Thumb-sized steppers on a phone. Length, face and path on the first phone screen with the answer.
- The split: `0.83 x face + 0.17 x path = start` with the reader's numbers, and "sources give 0.80 to 0.92 (S2 to S6)" beside the 0.83.
- The picture: top-down, ball, aim line, start line, the hole to scale with its effective width at the chosen speed, and the spread of starts as a shaded fan (1 and 2 SD). Text in its own clear space; the scale bar in its own strip below the drawing (playbook).
- The make chance: "About 62 in 100 from 10 ft", MODELED, for the reader's start and spread, with the caution before it at every width: start line alone; read, speed and the green add misses on top.
- The chart: make chance from start line alone against length, 3 to 20 ft (1 to 6 m), for Tour top 0.39 and elite 0.59 centred and the reader's spread at the reader's start, at the chosen speed; the chosen length marked; 015's Tour (2 to 20 ft) and 15 hcp (2 to 14 ft) real make rates as dotted check lines labeled "all causes, 015".
- The ladder: `LADDER_FT` or `LADDER_M` rows with the start tolerance dying and firm to 0.01 deg, and S3's robot values beside the 3, 6 and 10 ft rows as a check ("S3 robot, no speed stated"). In metres, one line gives S3's 0.90 deg at 10 ft (3.05 m).
- The impact line of decision 4.
- A coach card: fix the face first (1 deg of face moves the start 0.83 deg, 1 deg of path 0.17 deg); measure the face; what each spread preset means; S2's Tour individual SDs (face 0.70, path 0.83 deg) as the reason face consistency matters more.
- Sources and assumptions: 0.83 and its range; spread relative to aim (S1) against relative to the target (S10); spread held fixed across lengths; effective width from capture speed; straight flat putt, aim at the hole centre; no read, speed error or aim error; impact direction not in the sources.

## Hard checks at the gate

Every check in the evaluator charter, plus: every number on the page traces to SOURCES.md or `results/`; the judge bar of 0.70 on `eval/putt-start-line/cases.json`; no file of a shipped tool changes.

## Holdout

A second set of reference values and browser scenarios lives in the evaluator's private repo. The builder does not see it. The gate reports it as pass or fail with a count.

## Notes for the conductor

- The focal element is the start direction with its result at the hole. Name it before the page is built and keep the hero art smaller (playbook, c6).
- Name the source beside each spread preset and beside the 0.83, not in a caption (playbook, tool 011 c7).
- "0.83 deg right" and "62 in 100" stay on one line (`white-space: nowrap`) (playbook, tool 013 c8).
- The start-line-alone caution sits before the make chance at every width (playbook, tool 014 c7).
- The scale bar goes in its own strip under the picture (playbook, tool 016 c5).
