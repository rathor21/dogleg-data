# 021 done contract: how many yards is 1 mph of swing speed worth? Swing speed gain calculator

Issue #154. Written by the evaluator on 2026-12-22 from [SPEC.md](SPEC.md) and [SOURCES.md](SOURCES.md). The gate checks the build against this file, the public tests in `tests/`, the browser scenarios in `eval/swing-speed/cases.json`, the rubric in `eval/swing-speed/rubric.md`, and a holdout set the builder does not see.

## Decisions on the spec's open questions

1. **Yards per mph: the 004 model, one number, with the published range beside it.** The headline and the strip use the 004 model's amateur driver (S8), labeled MODELED. The rule of thumb card prints the yards per mph the page used beside S1 to S5, with the caution first. The page never prints the model's figure as settled fact, and never prints "3 yards per mph" as its own answer.
2. **Total in the headline.** S16 values a yard of driving distance, which is total. Carry shows in the strip and in the rule of thumb card, labeled carry.
3. **Strokes: one amateur figure for every reader.** 0.0070 per yard per hole times 14 drives (S16, Game Golf, handicap controlled). No scaling by handicap (G4, S18 UNVERIFIED). From 110 mph up (S9's men scratch or better row) a second line shows the Tour figure, 0.0050 per yard per hole (S16 PGA TOUR row), labeled Tour and never mixed into the amateur line.
4. **Default gain: 5 mph.** It is the gain golfers type. Gain presets 2 (S20 pooled, named beside it), 5 and 10.
5. **S6 stays off the page.** It is UNVERIFIED, and nothing on the page may rest on it.

Also fixed here:

6. **Speed range 75 to 125 mph now, gain 1 to 15 mph, table 75 to 140 mph.** Below 75 mph the 004 roll cap sets the total (SOURCES.md S8 note: 70 mph gives 5.2 yd per mph), so the page starts at 75. The sources and assumptions card says so. Above 120 mph the model runs past the 2010 chart's rows (S5); the strip's numbers stay MODELED like the rest.
7. **Whole mph throughout.** Club speed now and gain are whole mph. A ball speed input is a whole mph; it converts to club speed as `round_half_up(ball / smash)`, a whole mph, and that club speed drives the model. The page prints the converted club speed.
8. **Gain is club speed.** The gain is always mph of club speed, also when the reader types ball speed. The headline says "+5 mph"; the label beside the gain input says club speed.
9. **Smash.** 1.30 to 1.52, step 0.01, default 1.44 (S9 average man). Smash sets only the ball speed conversion and the ball speed column. Carry and total come from the 004 model's own center strike at every smash; the sources card says so.
10. **Ball speed column.** Club input: `round_half_up(club * smash)` for now and after. Ball input: the typed ball speed for now, `round_half_up(ball + gain * smash)` for after.
11. **Printed values come first.** Carry and total print as whole yards (`round_half_up(yd)`) or whole metres (`round_half_up(yd * 0.9144)`). Each gain is the after value minus the now value, as printed in the page's units, so the strip adds up on screen. Yards per mph is that printed gain over the gain in mph, one decimal, half up, in the page's units. Strokes use the printed total gain in yards whatever the units: `round_half_up(yd * 0.0070 * 14, 1)`, one decimal.
12. **No km/h in v1.** Speeds are mph only; distances toggle yd and m.

## Interface the tests import

The tests put this folder and `analysis/004-ball-flight-laws` on `sys.path` and import `speed`. Standard library plus the 004 modules, read only.

| Name | Signature | Returns |
|---|---|---|
| `SPEED_MPH`, `GAIN_MPH`, `TABLE_MPH` | constants | `(75, 125)`, `(1, 15)`, `(75, 140)` |
| `SMASH_RANGE` | constant | `(1.30, 1.52)` |
| `KINDS`, `UNITS` | constants | `("club", "ball")`, `("yd", "m")` |
| `DEFAULT_SPEED`, `DEFAULT_GAIN`, `DEFAULT_SMASH`, `DEFAULT_KIND`, `DEFAULT_UNITS` | constants | `94`, `5`, `1.44`, `"club"`, `"yd"` |
| `GAIN_PRESETS` | constant | `(2, 5, 10)` |
| `STROKES_PER_YD_HOLE` | constant | `{"amateur": 0.0070, "tour": 0.0050}` |
| `DRIVES_PER_ROUND`, `TOUR_FROM_MPH` | constants | `14`, `110` |
| `LADDER` | constant | tuple of `(key, label, club_mph, ball_mph, source)`: the nine S9 rows in SOURCES.md order, keys `men-scratch`, `men-5`, `men-10`, `men-avg`, `men-bogey`, `women-scratch`, `women-5`, `women-10`, `women-15`, then `pga` 115/171 and `lpga` 96/143 from S10 |
| `round_half_up` | `(x, dp=0)` | `x` rounded half up on its absolute value after rounding to 9 decimals, sign kept; an `int` when `dp` is 0 |
| `model` | `(club_mph)` | `{"carry_yd", "total_yd"}`: `presets.fly(presets.scale_speed(presets.preset("driver", "amateur"), club_mph))`, carry from the flight and total from `flight.roll`, unrounded. Whole mph in `TABLE_MPH` |
| `ball_from_club` | `(club_mph, smash)` | `round_half_up(club * smash)` |
| `club_from_ball` | `(ball_mph, smash)` | `round_half_up(ball / smash)`; `ValueError` when the result falls outside `SPEED_MPH` |
| `answer` | `(speed, gain, smash=1.44, kind="club", units="yd")` | dict below |
| `state_from_url` | `(qs)` | dict `kind`, `units`, `smash`, `speed` (as typed, in the kind's mph), `gain`, which `answer(**state)` accepts |

`answer` returns: `club_now`, `club_after`, `ball_now`, `ball_after` (whole mph, decisions 7 and 10); `carry_now`, `carry_after`, `carry_gain`, `total_now`, `total_after`, `total_gain` (whole, in `units`, decision 11); `total_gain_yd` (the printed total gain in yards, also in metres); `per_mph_carry`, `per_mph_total` (text, one decimal); `strokes_round` (text, one decimal); `strokes_round_tour` (text, one decimal, from `club_now` 110 up, else `None`); `headline`: `"+<gain> mph: about <total_gain> <units> longer, worth about <strokes_round> <stroke|strokes> a round"`, with "stroke" only when `strokes_round` is `"1.0"`.

`ValueError` for: a speed or gain outside its range or not a whole number; a club speed from ball speed outside `SPEED_MPH`; a smash outside `SMASH_RANGE`; a value that is not finite, a boolean, or a string where a number belongs; an unknown kind or unit; `model` outside `TABLE_MPH`. No function mutates a constant.

## Reference values

| Id | Quantity | Value | Tolerance | Source |
|---|---|---|---|---|
| R1 | Average man, driver | 94 mph club, 133 ball, smash 1.44 | exact | S9 |
| R2 | The S9 ladder | the nine rows as SOURCES.md prints them | exact | S9 |
| R3 | Tour | PGA 115 mph club, 171 ball; LPGA 96, 143 | exact | S10 |
| R4 | Strokes per yard of drive per hole | amateur 0.0070, Tour 0.0050; per round 0.098 and 0.070 with 14 drives | exact | S16 |
| R5 | Published yards per mph | TrackMan up to 3 (club), up to 2 (ball); FlightScope up to 2.5 carry; Foresight about 2 per mph ball; TrackMan 2010 chart 3.2 carry with launch re-optimised | stated | S1, S2, S3, S4, S5 |
| R6 | Training, pooled controlled | +2.3 mph club speed (0.9 to 3.8), low certainty | stated | S20 |
| R7 | Other training figures | strength plus golf-specific about 4.1% of club speed, general strength 1.6%; overspeed warm-up +2.6 mph with no ball speed gain; company figures +1.8 mph (Par4Success) and +4 to +8 mph (SuperSpeed, no control group shown) | stated | S21, S22, S23, S24 |
| R8 | Model check | 93 mph: carry 210 yd, +1 mph 3.1 carry and 2.1 total; 110 mph: carry 256 yd | 0.05 yd | S8 |

Model values (whole numbers exact, model distances 1e-9 against the 004 run):

| Id | Call | Result |
|---|---|---|
| M1 | `model(94)` | carry 212.67, total 238.29 (to 0.01) |
| M2 | `answer(94, 5)` | club 94 to 99, ball 135 to 143, carry 213 to 228 (+15), total 238 to 248 (+10), 2.0 total and 3.0 carry per mph, 1.0 stroke, no Tour line; "+5 mph: about 10 yd longer, worth about 1.0 stroke a round" |
| M3 | `answer(94, 2)` | total 238 to 242 (+4), carry +6, 0.4 strokes; "+2 mph: about 4 yd longer, worth about 0.4 strokes a round" |
| M4 | `answer(94, 10)` | total +20, carry +28, 2.8 carry per mph, 2.0 strokes |
| M5 | `answer(112, 5)` | total 273 to 281 (+8), 0.8 strokes, Tour 0.6 |
| M6 | `answer(133, 5, kind="ball")` | club 92 to 97, ball 133 to 140, total 234 to 244 (+10), 1.0 stroke |
| M7 | `answer(94, 5, units="m")` | carry 194 to 208 m (+14), total 218 to 227 m (+9), 1.8 m total per mph, `total_gain_yd` 10, 1.0 stroke; "+5 mph: about 9 m longer, worth about 1.0 stroke a round" |
| M8 | `answer(75, 15)` | total 196 to 230 (+34), carry 145 to 200 (+55), 3.3 strokes |
| M9 | `club_from_ball(133, 1.44)`, `ball_from_club(94, 1.44)` | 92, 135 |
| M10 | `state_from_url("")` | club, yd, 1.44, speed 94, gain 5 |
| M11 | `state_from_url("k=ball&v=133&g=10&u=m")` | ball, m, 1.44, speed 133, gain 10 |

## Model properties

- P1. `model` equals the 004 run at every whole mph in `TABLE_MPH`, and carry and total both rise with club speed.
- P2. For every speed and gain in range, `total_gain` and `carry_gain` are positive and `carry_gain` is at least `total_gain` less one printed unit (rounding: 121 mph +1 prints carry +1, total +2).
- P3. At a fixed gain, total yards per mph does not rise with speed by more than the printed rounding (0.1 at one decimal plus one printed yard over the gain).
- P4. `strokes_round` equals `round_half_up(total_gain_yd * 0.098, 1)` and the Tour line `round_half_up(total_gain_yd * 0.070, 1)`; the Tour line is `None` below 110 mph and present from 110 up.
- P5. Every printed gain equals its after value minus its now value in the same units.
- P6. `state_from_url` never raises on a string and always returns a state that `answer` accepts; `ValueError` on each bad input above; no function mutates a constant.

## URL rules

| Key | Meaning | Default |
|---|---|---|
| `v` | speed now, whole mph, in the kind's speed | 94 club (with `k=ball`: `round_half_up(94 * smash)`) |
| `k` | `club` or `ball` | `club` |
| `g` | gain, whole mph of club speed | `5` |
| `s` | smash, one digit, a point, one or two digits (`1.44`, `1.5`) | `1.44` |
| `u` | `yd` or `m` | `yd` |

The query string is decoded the way `URLSearchParams` and Python's `parse_qsl` decode it: percent escapes decode and `+` is a space; the first of duplicate keys wins. After decoding, a whole number is ASCII digits only (leading zeros allowed). Any key missing or invalid falls back to its default on its own. `k`, `s` and `u` read first; `v` is then checked against `k` and `s` (a ball speed whose club speed falls outside 75 to 125 falls back).

## JS port and parity

- `analysis/021-swing-speed/export.py` writes `site/swing-speed/tests/parity_fixture.json` with lists:
  - `model`: `{args: {club_mph}, result}` for every whole mph in `TABLE_MPH`;
  - `answer`: `{args: {speed, gain, smash, kind, units}, result}` for every speed and gain in range at smash 1.44, club and yd; every gain preset at every `LADDER` club speed in range in both units; at least 200 ball speed cases across smash 1.30 to 1.52; `result` holds every key `answer` returns;
  - `convert`: `{fn, args, result}` for at least 50 calls each of `ball_from_club` and `club_from_ball`, half-up cases included;
  - `url`: `{args: {qs}, result}` for at least 50 query strings: empty, each key alone, bad values (letters, decimals for whole numbers, negatives, out of range, empty), a ball speed out of range, duplicate keys, percent escapes, `+`.
- The page reads the model through a table (`results/speed_table.csv`, decision below), not a JS flight model.
- `site/swing-speed/tests/parity.mjs` replays the fixture against the page's JS (`site/swing-speed/speed.js`) and exits non-zero on any number off by more than 1e-9 or any text, flag or key that differs. `tests/test_contract_parity.py` runs it and checks coverage.
- `export.py` also writes:
  - `results/published.json` with a `default` entry and a `scenarios` object keyed by case id: every number the page prints on its default screen and on each public scenario's URL state;
  - `results/speed_table.csv`: `club_mph`, `carry_yd`, `total_yd` (unrounded), `source` (the 004 path), `status` (MODELED), one row per whole mph in `TABLE_MPH`;
  - `results/ladder.csv`: `key`, `label`, `club_mph`, `ball_mph`, `source`;
  - `results/strokes.csv`: `kind` (amateur, tour), `per_yd_hole`, `drives`, `per_yd_round`, `source` (S16).
- A number on the page with no row in `results/` or line in SOURCES.md fails the gate.

## The page

`site/swing-speed/index.html`, unlisted (no nav link, no sitemap entry, no tools hub card) until the soak check.

Element ids the scenarios use: `answer` (speed, gain and the headline), `strip` (before and after), `ladder`, `thumb` (the rule of thumb card), `training`, `coach`, `sources`.

What the page must show:

- The headline as the one focal element: "+5 mph: about 10 yd longer, worth about 1.0 stroke a round" at the default, with MODELED beside the yards and S16 beside the strokes. The speed input, the kind toggle and the gain presets sit above or beside it, quieter. Hero art smaller than the headline (playbook c6).
- From 110 mph: a second, quieter line with the Tour figure and S16 Tour beside it.
- The before and after strip: now and after rows with club speed, ball speed, carry and total, and a gain row. One precision per column (whole numbers), shared left edge, carry and total marked MODELED. Ball input: the converted club speed shows in the strip, with the smash beside the ball column.
- The ladder: the reader's now and after speeds placed among the S9 rows and the S10 Tour rows, each value with its source beside it (playbook c7). Men and women rows told apart.
- The rule of thumb card: the caution first, before any figure, at every width (playbook, tool 014): the vendor figures are ceilings and most do not say carry or total. Then the page's own yards per mph (total and carry, MODELED) beside S1 to S5, each named.
- The training card: S20 pooled +2.3 mph (0.9 to 3.8, low certainty) first; S21 and S22 after it; S23 and S24 last, each labeled company run with no control group shown (S24) or not peer reviewed (S23). No sentence says a plan or product will add speed.
- A coach card: measure three swings on the same monitor; compare club to club and ball to ball; check strike (link to 011) and dispersion before banking yards; the strokes figure assumes fairways hit stay the same (S16).
- Sources and assumptions: the 004 model and its preset, MODELED; the range starts at 75 mph (decision 6); smash changes only the ball speed column (decision 9); the strokes figure is an average association with low R^2 and fairway hit held (S16); S6 not read.
- A share link with every input.

## Hard checks at the gate

Every check in the evaluator charter, plus: every number on the page traces to SOURCES.md or `results/`; the judge bar of 0.70 on `eval/swing-speed/cases.json`; no claim that training or a product will add a given speed; no file of a shipped tool changes (004 and 011 read only).

## Holdout

A second set of reference values and browser scenarios lives in the evaluator's private repo. The builder does not see it. The gate reports it as pass or fail with a count.

## Notes for the conductor

- The focal element is the headline. Name it before building and keep the hero art and the ladder smaller (playbook, c6).
- Name the source beside each number: MODELED beside model yards, S16 beside strokes, S9 or S10 beside ladder rows (playbook, tool 011 c7).
- A caution that changes how to read a number sits before the number at every width (playbook, tool 014).
- "+5 mph", "10 yd", "1.0 stroke" and "± " forms stay on one line with their units (playbook, tools 013 and 019).
- A preset says what it is: "2 mph (trials, S20)" (playbook, tool 017).
- State the URL decoding rule in code the same way in Python and JS (lesson from 019).
