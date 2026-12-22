# 012 done contract: how hard should I hit a putt, putting speed lab

Issue #98. Written by the evaluator on 2026-12-22 from [SPEC.md](SPEC.md) and [SOURCES.md](SOURCES.md). The gate checks the build against this file, the public tests in `tests/`, the browser scenarios in `eval/putting-speed/cases.json`, the rubric in `eval/putting-speed/rubric.md`, and a holdout set the builder does not see.

## Decisions on the spec's open questions

1. **Exit speed: 1.83 m/s alone, no band.** The measured values in the log (1.88 to 1.95 m/s) are UNVERIFIED, so the page prints none of them. The sources section says the exit speed is calculated, not measured (S1, S2), and that an error in it gets squared: 6.4 ft/s in place of 6.0 ft/s raises the deceleration by 14% (SOURCES.md, "Read this before modeling", derived). The S3 figure of 95.5 in/s appears nowhere on the page.
2. **Default roll-past: 17 in, labeled a vendor claim.** It is the figure golfers search for (S10). The headline calls it "the 17 in Pelz names" or similar, never "the optimum". The ladder carries 18 in as Grober's calculation convention (S2). The claims panel states that no source in the log measured an optimum.
3. **Capture speed on slopes: hold 1.63 m/s and say so.** Penner's slope correction (S6, eq. 30) is a small-slope approximation, and his worked values sit at 5 deg, outside this tool's usual range. The sources section says: "On a slope the hole's capture limit shifts a little; this page holds 1.63 m/s. Penner's approximation gives 1.71 m/s uphill and 1.56 m/s downhill at 5 deg (S6)."
4. **Slope range: -10 to +10 percent grade, on every stimp.** A 4 percent cap hides the no-stop state on every green from stimp 6 to 14: the no-stop grade is 100 x rho_g, which runs from 13.07% at stimp 6 to 5.60% at stimp 14 (6.53% at stimp 12). At -10% the state shows from stimp 8 up. Beyond 3% either way, the page adds one line: the USGA Green Section guidance cited in S16 calls a 3% slope at stimp 10 too steep for a hole location. The slope panel's fixed rows stay within -4 to +4.
5. **Units: m/s by default, mph on a toggle.** Speeds print in m/s (the sources' unit) to two decimals; `mph=1` switches every speed to mph. Distances print in feet and inches by default; `m=1` switches to metres and centimetres. Hole widths print in cm in both modes, with inches in brackets when `m` is off.
6. **Parity: 1e-9 absolute on every numeric output.** Closed form, no integration. Booleans and status strings must match with no tolerance; `None` in Python is `null` in the fixture and in JS.

Two findings from writing the contract:

- **The spec's third coach check is wrong.** A 4% downhill on a stimp 12 green still stops: the deceleration is 0.1774 m/s², the ball reaches the hole at 0.39 m/s for a 17 in roll-past, and the hole stays 9.4 cm wide. The ball does not stop from 6.53% down at stimp 12. The done list below uses 7%.
- **A 10 ft putt on a stimp 10 green that dies at the hole leaves the putter at 1.83 m/s, the same number,** the Stimpmeter's own exit speed: the length equals the stimp. A useful sanity line for the builder's tests, and a fair line for the drill card.

## Interface the tests import

The tests put this folder on `sys.path` and import `putt`. SI units inside: metres, m/s, m/s². Stimp in feet. Slope in percent grade, uphill positive.

| Name | Signature | Returns |
|---|---|---|
| `VS` | constant | 1.83, Stimpmeter exit speed, m/s (S1, S2) |
| `G` | constant | 9.81 |
| `FT`, `IN` | constants | 0.3048, 0.0254 |
| `VC0` | constant | 1.63, capture speed at center, m/s (S6) |
| `RH` | constant | 0.054, hole radius, m (S6, S7, S9) |
| `BALL_D_M`, `HOLE_D_M` | constants | 0.04267 (S8), 0.108 (S9) |
| `STIMP` | constant | `(6.0, 14.0)` |
| `LENGTH_M` | constant | `(0.3048, 18.288)` (1 to 60 ft) |
| `SLOPE_PCT` | constant | `(-10.0, 10.0)` |
| `ROLL_M` | constant | `(0.0, 2.4384)` (0 to 8 ft) |
| `DEFAULTS` | constant | dict `stimp` 10.0, `length_m` 3.048, `slope_pct` 0.0, `roll_m` 0.4318, `offset_m` 0.0 |
| `LADDER_IN` | constant | `(0, 6, 17, 18, 36, 72)` |
| `STROKE_STIMPS` | constant | `(8.0, 10.0, 12.0)` |
| `SLOPE_PANEL_PCT` | constant | `(-4.0, -2.0, 0.0, 2.0, 4.0)` |
| `HOLE_GRADE_GUIDE_PCT` | constant | 3.0 (S16) |
| `CLAIMS` | constant | list, in this order, of dicts `key`, `roll_m`, `who`, `kind`, `source`: `pelz` 0.4318 vendor claim S10; `broadie` 0.4572 model assumption S13; `hyvarinen` 0.5 model output S11 |
| `MPS_TO_MPH` | constant | `1 / 0.44704` |
| `decel_level` | `(stimp)` | `VS**2 / (2 * FT * stimp)` |
| `rho_g` | `(stimp)` | `decel_level(stimp) / ((5/7) * G)` |
| `decel` | `(stimp, slope_pct=0)` | `(5/7) * G * (rho_g cos(phi) + sin(phi))`, `phi = atan(slope_pct / 100)`; may be zero or negative |
| `stops` | `(stimp, slope_pct=0)` | `decel(...) > 0` |
| `no_stop_grade_pct` | `(stimp)` | `100 * rho_g(stimp)`: the downhill grade at and beyond which the ball does not stop |
| `no_stop_slope_deg` | `(stimp)` | `degrees(atan(rho_g(stimp)))` |
| `launch_speed` | `(stimp, length_m, roll_m, slope_pct=0)` | `sqrt(2 a (length_m + roll_m))`, or `None` when the ball does not stop |
| `hole_speed` | `(stimp, roll_m, slope_pct=0)` | `sqrt(2 a roll_m)`, or `None` when the ball does not stop |
| `capture_speed` | `(offset_m=0)` | `VC0 * (1 - (offset_m / RH)**2)` |
| `effective_width` | `(v)` | `2 * RH * sqrt(1 - v / VC0)` for `v < VC0`, else 0.0; metres |
| `max_roll_past` | `(stimp, slope_pct=0, offset_m=0)` | `capture_speed(offset_m)**2 / (2 a)`, or `None` when the ball does not stop |
| `roll_past` | `(stimp, length_m, v0, slope_pct=0)` | `v0**2 / (2 a) - length_m`; negative means the ball stops short; `None` when the ball does not stop |
| `plan` | `(stimp, length_m, roll_m, slope_pct=0, offset_m=0)` | dict, below |

**`plan`** returns:

- `status`: `"ok"` or `"no_stop"`.
- `decel`, `rho_g`, `no_stop_grade_pct`: as the functions above.
- `launch_speed`, `hole_speed`, `max_roll_past_m`: as above; `None` on `no_stop`.
- `capture_speed`: `capture_speed(offset_m)`, on both statuses.
- `captured`: `hole_speed <= capture_speed`; `None` on `no_stop`.
- `effective_width_m`: `effective_width(hole_speed)`; `None` on `no_stop`.
- `steep_hole`: `abs(slope_pct) > HOLE_GRADE_GUIDE_PCT`.
- `ladder`: one dict per `LADDER_IN` value: `roll_in`, `roll_m` (`roll_in * IN`), `launch_speed`, `hole_speed`, `effective_width_m`, `captured` (against the user's offset). On `no_stop` every number is `None` and `captured` is `None`.
- `same_stroke`: one dict per `STROKE_STIMPS` value: `stimp`, `stops`, `roll_past_m` (`roll_past(stimp, length_m, launch_speed, slope_pct)`, the user's launch speed held). An empty list on `no_stop`.
- `slope_panel`: one dict per `SLOPE_PANEL_PCT` value: `slope_pct`, `stops`, `launch_speed` and `hole_speed` for the user's target roll-past on that grade, and `same_stroke_roll_past_m`, the user's own launch speed on that grade. Numbers are `None` where the ball does not stop on that grade or, for the last field, when the user's own putt does not stop.

`ValueError` for: stimp, length, slope, roll-past or offset outside its range (ends included in the range); a `v0` or `v` that is negative or above 10 m/s; a value that is not finite; a value that is a bool or not a number. No function mutates a constant.

## Reference values

| Id | Quantity | Value | Tolerance | Source |
|---|---|---|---|---|
| R1 | Exit speed | 1.83 m/s | exact | S1, S2 |
| R2 | Level deceleration, stimp 8 / 10 / 12 | 0.687 / 0.549 / 0.458 m/s² | 5e-4 | S4 |
| R3 | rho_g, stimp 8 / 10 / 12 | 0.098 / 0.078 / 0.065 | 5e-4 | S4 |
| R4 | No-stop slope, stimp 8 / 10 / 12 | 5.6 / 4.5 / 3.7 deg | 0.05 deg | S4, S1 eq. 18 |
| R5 | Capture speed at center | 1.63 m/s | exact | S6, S7 |
| R6 | Hole speed, stimp 10, 17 in past | 0.69 m/s | 5e-3 | S4 |
| R7 | Roll-past at 1.63 m/s, stimp 8 / 10 / 12 | 6.3 / 7.9 / 9.5 ft | 0.05 ft | S4 |
| R8 | Effective width at 0 / 0.5 / 1.0 / 1.5 m/s | 10.8 / 9.0 / 6.7 / 3.1 cm | 0.06 cm (3.05 rounds either way) | S6 |
| R9 | Hole and ball diameter | 108 mm, 42.67 mm | exact | S9, S8 |

Model values (speeds to 1e-4 m/s, distances to 1e-4 m, widths to 1e-5 m):

| Id | Call | Result |
|---|---|---|
| M1 | `plan(10, 3.048, 0.4318)` | decel 0.549360; launch 1.9553; hole 0.6888; width 0.08207; captured; max roll-past 2.4182 m |
| M2 | the M1 ladder | launch 1.8300 / 1.8752 / 1.9553 / 1.9625 / 2.0865 / 2.3148; hole 0 / 0.4092 / 0.6888 / 0.7088 / 1.0023 / 1.4175; width 0.10800 / 0.09347 / 0.08207 / 0.08119 / 0.06702 / 0.03899 |
| M3 | the M1 same stroke | stimp 8, -0.2641 m (stops 10.4 in short); stimp 10, 0.4318; stimp 12, 1.1278 m (44.4 in) |
| M4 | the M1 slope panel, `same_stroke_roll_past_m` | -4%, 4.0623; -2%, 1.6244; 0, 0.4318; +2%, -0.2749; +4%, -0.7420 |
| M5 | `plan(12, 3.048, 0.4318, -4)` | ok; decel 0.177373; launch 1.1111; hole 0.3914; width 0.09415 |
| M6 | `plan(12, 3.048, 0.4318, -7)` | no_stop; `no_stop_grade_pct(12)` 6.5333 |
| M7 | `plan(10, 3.048, 1.2192, 0, 0.030)` | capture 1.12691; hole 1.1574; not captured; max roll-past 1.1558 m |
| M8 | `plan(8, 6.096, 0.4318, 3)` | decel 0.896511; launch 3.4212; hole 0.8799; steep_hole True |

## Model properties

- P1. `hole_speed(s, r, p)**2 == launch_speed(s, d, r, p)**2 - 2 * decel(s, p) * d` within 1e-9, across the input box.
- P2. `roll_past(s, d, launch_speed(s, d, r, p), p) == r` within 1e-9: the inverse holds.
- P3. A length equal to the stimp in feet, level, zero roll-past, gives a launch speed of `VS` to 1e-12: the tool reproduces the Stimpmeter.
- P4. At a fixed stimp, length and slope, launch speed and hole speed rise with roll-past and effective width falls; width is 0 from the roll-past where hole speed reaches the capture speed.
- P5. Faster greens need less launch speed for the same putt; the same stroke rolls farther on a faster green.
- P6. Uphill needs more launch speed than level, downhill less; `stops` is False when and only when `slope_pct <= -no_stop_grade_pct(stimp)`.
- P7. `capture_speed` is 1.63 at the center, 0 at `RH`, and falls with offset.
- P8. `ValueError` on each bad input above; constants unchanged after calls and after a caller edits a returned list.

## JS port and parity

- `analysis/012-putting-speed/export.py` writes `site/putting-speed/tests/parity_fixture.json` with:
  - `plan`: `{args, result}` for at least 200 calls covering stimp 6 and 14, length 1 and 60 ft, slope -10 and +10, roll-past 0 and 8 ft, offset 0 and `RH`, and at least 10 `no_stop` cases;
  - `effective_width`: at least 20 speeds from 0 to 2 m/s, 1.63 among them;
  - `roll_past`: at least 50 calls, negative results among them.
- `site/putting-speed/tests/parity.mjs` replays the fixture against the page's `putt.js` and exits non-zero on any miss. `tests/test_contract_parity.py` runs it and checks coverage.
- `export.py` also writes `results/published.json` with a `default` entry and a `scenarios` object keyed by case id: every number the page prints on its default screen and on each public scenario's URL state; and `results/grid.csv`: launch speed, hole speed, effective width and status for stimp 6 to 14 by 0.5, lengths 3, 5, 10, 20, 30, 40 and 60 ft, grades -10 to 10 by 2, and each `LADDER_IN` roll-past. A number on the page with no row in `results/` or line in SOURCES.md fails the gate.

## The page

`site/putting-speed/index.html`, unlisted (no nav link, no sitemap entry, no tools hub card, no `llms.txt` line) until the soak check.

URL state:

| Key | Meaning | Default |
|---|---|---|
| `s` | stimp, ft | 10 |
| `d` | putt length, ft | 10 |
| `p` | slope, percent grade, uphill positive | 0 |
| `r` | target roll-past, inches | 17 |
| `o` | entry offset from center, mm | 0 |
| `m` | `1` shows distances in metres | off |
| `mph` | `1` shows speeds in mph | off |

Out-of-range or malformed values clamp to the range or fall back to the default; the page never shows NaN or a blank. Element ids the scenarios use: `answer` (headline and inputs), `hole`, `ladder`, `greens`, `slope`, `claims`, `drill`, `sources`.

What the page must show:

- The headline: hole speed, the capture limit and the catchable width for the user's putt, with the launch speed beside it. On `no_stop`: the ball does not stop on this slope at this stimp, the grade where that starts, and why (the slope's pull beats the green's drag).
- The hole drawn to scale (108 mm hole, 42.67 mm ball) with the catchable width shaded, and a speed gauge against the capture speed at the user's offset.
- The ladder (`LADDER_IN`), each row with launch speed, hole speed and width, the 18 in row marked as Grober's convention, and the roll-past where a center hit reaches 1.63 m/s for this stimp and slope. A row past that limit says the ball lips out at that speed.
- Same stroke, other greens: stimp 8, 10 and 12, with "stops N short" for a negative roll-past.
- The slope panel: the five grades, the no-stop grade for this stimp, and the S16 line beyond 3%.
- The claims panel (decision 2): Pelz 17 in (vendor claim, no data shown), Broadie 1.5 ft (a model assumption), Hyvärinen 0.5 m (a model output); none is a measured optimum.
- The context strip, labeled context the model does not use: Arccos three-putts per round 1.6 (1-5 HCP) and 3.2 (15+) (S14); Tour and 90-golfer 50% one-putt distances, 8 ft and 5 ft (S13).
- A drill card built from the user's numbers.
- Sources and assumptions: MODELED; exit speed calculated (decision 1); constant deceleration (Penner cites a 10% variation over a 14 ft putt); straight putts only; no grain, skid or hop; capture held at 1.63 on slopes (decision 3); flagstick out; historic stimp tables (S15, S16).
- The page never names a best roll-past and never prints a make probability.

## Hard checks at the gate

Every check in the evaluator charter, plus: every number on the page traces to SOURCES.md or `results/`; the judge bar of 0.70 on `eval/putting-speed/cases.json`; no file under any other tool's folder in `site/` or `analysis/` changes.

## Done, as a coach sees it (corrected from SPEC.md)

- On a tablet I set stimp 10, 10 ft, level, 17 in past, and read 0.69 m/s at the hole and a catchable width near 8.2 cm on the first screen.
- I set roll-past to 6 ft and the student sees the catchable width at 3.9 cm, and the ladder shows the limit at 7.9 ft.
- I set a 7 percent downhill on a stimp 12 green and the page says the ball does not stop, and that it starts at 6.5 percent. At 4 percent down the ball still stops.
- Every number cites a source entry or says MODELED. The share URL reproduces the screen. No shipped tool changes.

## Holdout

A second set of reference values and browser scenarios lives in the evaluator's private repo. The builder does not see it. The gate reports it as pass or fail with a count.

## Notes for the conductor

- The first-screen number is the hole speed beside 1.63 m/s, with the catchable width. Make the hole picture smaller than that number on a phone (playbook, c6).
- The no-stop state is a full headline, not an error message.
- Keep the claims panel neutral: three sources, three kinds of evidence, no winner.
