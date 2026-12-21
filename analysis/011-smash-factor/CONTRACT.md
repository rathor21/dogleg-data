# 011 done contract: what is a good smash factor for my handicap, smash factor check

Issue #97. Written by the evaluator on 2026-12-21 from [SPEC.md](SPEC.md) and [SOURCES.md](SOURCES.md). The gate checks the build against this file, the public tests in `tests/`, the browser scenarios in `eval/smash-factor/cases.json`, the rubric in `eval/smash-factor/rubric.md`, and a holdout set the builder does not see.

## Decisions on the spec's open questions

1. **Strike loss: the robot data leads, the lab's figure is disclosed.** The "Where smash goes" panel prints the S19 modern 457 cc driver numbers as measured robot data (mph lost and the derived percent). One line beside it states the lab's own rule as modeled: "The ball flight lab's off-center rule takes 3.2% off at 12.7 mm and 12.9% at 25.4 mm in any direction. The robot lost less, and more on the heel than the toe." No fit, no carry from the lab for an off-center strike on this page, and the 25.4 mm rows carry the note that the distance is the researcher's reading of the 12.7 mm grid (S19).
2. **Smash override: scale the lab's center shot.** For a club and club speed the tool takes the lab's amateur preset for that club at that club speed, center strike, path 0, face 0, and calls `launch.deliver`. To force a smash `s` it keeps the launch angle, launch direction and spin axis, sets ball speed to `club_speed x s`, and scales spin by `s / lab_smash`. At a center strike this equals `launch.deliver` with the lab's smash law replaced by the constant `s` (spin is linear in ball speed and the gear effect is zero), which property P3 checks. No edit to the lab; the JS port uses the lab's exported `deliver` and `simulate`.
3. **Ratio mismatch: show S1 as published.** Rungs show S1 smash (1.44 for the average golfer). The S2 and S3 speeds and their ratio (94, 133, 1.415) appear in a note under the ladder: "TrackMan's average golfer swings 94 mph and makes 133 mph of ball speed, a ratio of 1.415, yet TrackMan lists the group's smash as 1.44. An average of ratios need not equal a ratio of averages." The default inputs use those speeds, so the first screen shows the gap.
4. **Ceiling: print no maximum smash.** S16 is UNVERIFIED as a governing body figure, and the 1.488 in 004's log rests on a paper this log did not re-read. The ceiling panel prints the CT limit (239 µs plus 18 µs, S11) and the COR limit (0.822 plus 0.008, S14), says no governing body publishes a maximum smash, and prints no number for one. A smash above 1.50 shows "Above every published average. Check the reading." and still computes.
5. **Handicap: published columns only.** The handicap control offers the S1 columns for the chosen group and nothing between. No interpolation anywhere.
6. **Parity: 1e-9 absolute on the arithmetic, relative 1e-7 on flight outputs.** Smash, ball speed, ball speed gain and strike percents agree to 1e-9. Carry, total, spin, launch and descent agree to relative 1e-7. As in 010, write a full-precision preset into the tool's own data file if the lab's `presets.json` rounding breaks the spin bar; never edit the lab's files.

Two findings from writing the contract:

- **The average golfer's gap to the 14.5 rung is worth 5.2 yd of modeled carry.** At 94 mph and 133 mph (smash 1.415) the model carries 204.57 yd. At 1.44 it carries 209.78 (+5.21); at scratch's 1.49, 219.73 (+15.16).
- **The lab already gives the amateur driver a 1.454 smash at center.** The forced-smash path matters: without it every rung but scratch would sit near the lab's own number.

## Interface the tests import

The tests put this folder and `analysis/004-ball-flight-laws/` on `sys.path` and import `smash`. `smash` imports the 004 modules (`presets`, `launch`, `flight`) read only.

| Name | Signature | Returns |
|---|---|---|
| `CLUBS` | constant | `presets.CLUBS`, the 12 lab keys `driver` to `pw` |
| `GROUPS` | constant | `("men", "women")` |
| `DEFAULT_CLUB`, `DEFAULT_GROUP`, `DEFAULT_RUNG` | constants | `"driver"`, `"men"`, `"14.5"` |
| `RUNGS` | constant | dict group to a list, scratch first, of dicts `key`, `label`, `smash`, `club_speed_mph`, `ball_speed_mph`, `source` |
| `TOUR_SMASH` | constant | dict club key to the S5 smash |
| `CLUB_SPEED_MPH` | constant | `(60.0, 130.0)` |
| `SMASH_INPUT` | constant | `(1.0, 1.6)` |
| `SMASH_WARN_ABOVE` | constant | 1.50 |
| `ROBOT_CENTER_MPH`, `ROBOT_CLUB_SPEED_MPH` | constants | 158.4, 109.0 (S19) |
| `ROBOT_LOST_MPH` | constant | dict `(position, offset_mm)` to mph lost: `("toe", 12.7)` -0.7, `("toe", 25.4)` 2.5, `("heel", 12.7)` 3.4, `("heel", 25.4)` 10.7, `("high", 12.7)` 4.5, `("low", 12.7)` 3.0 |
| `CT_LIMIT_US`, `CT_TOLERANCE_US` | constants | 239, 18 (S11) |
| `COR_LIMIT`, `COR_TOLERANCE` | constants | 0.822, 0.008 (S14) |
| `MPH_TO_MS` | constant | 0.44704 |
| `smash_factor` | `(club_speed, ball_speed)` | float, ball speed over club speed |
| `ball_speed` | `(club_speed, smash)` | float, club speed times smash |
| `ladder` | `(club, group=DEFAULT_GROUP)` | list of dicts `key`, `label`, `smash`, `source` |
| `shot` | `(club, club_speed, smash)` | dict `carry_yd`, `total_yd`, `ball_speed_mph`, `launch_deg`, `spin_rpm`, `descent_deg`, `lab_smash` |
| `price` | `(club, club_speed, ball_speed, group=DEFAULT_GROUP)` | dict `smash`, `user` (a `shot` dict), `rungs`, `amateur_benchmark`, `above_published` |
| `strike_losses` | `()` | list of six dicts `position`, `offset_mm`, `lost_mph`, `lost_pct`, `lab_pct`, in the `ROBOT_LOST_MPH` order above |

- **`RUNGS`** (S1 smash, S2 club speed, S3 ball speed):

  | group | key | label | smash | club | ball |
  |---|---|---|---|---|---|
  | men | `scratch` | Scratch or better | 1.49 | 110 | 161 |
  | men | `5` | 5 handicap | 1.45 | 101 | 147 |
  | men | `10` | 10 handicap | 1.45 | 95 | 138 |
  | men | `14.5` | Average golfer (14.5) | 1.44 | 94 | 133 |
  | men | `bogey` | Bogey golfer | 1.43 | 92 | 131 |
  | women | `scratch` | Scratch or better | 1.46 | 90 | 131 |
  | women | `5` | 5 handicap | 1.45 | 87 | 125 |
  | women | `10` | 10 handicap | 1.44 | 83 | 119 |
  | women | `15` | 15 handicap | 1.41 | 79 | 111 |

  Labels may differ in wording; keys, order and numbers may not. Each `source` names S1.
- **`TOUR_SMASH`** (S5): driver 1.49, 3w 1.47, 5w 1.47, hybrid 1.47, 3i 1.46, 4i 1.44, 5i 1.41, 6i 1.39, 7i 1.34, 8i 1.33, 9i 1.29, pw 1.24.
- **`smash_factor(cs, bs)`**: `bs / cs`. `ball_speed(cs, s)`: `cs * s`.
- **`ladder(club, group)`**: the driver returns the group's `RUNGS` (key, label, smash, source). Every other club returns one rung, key `"tour"`, smash `TOUR_SMASH[club]`, source S5, whatever the group.
- **`shot(club, cs, s)`**: decision 2. `p = presets.scale_speed(presets.preset(club, "amateur"), cs)`; `ln = launch.deliver(cs, p["attack"], 0.0, 0.0, p["dyn_loft"], p["club"], spin_trim=p["spin_trim"])`; `k = s / ln.smash`; the flight is `flight.simulate(cs * s, ln.launch_deg, ln.launch_dir_deg, ln.spin_rpm * k, ln.spin_axis_deg)`. `total_yd` is `flight.roll(flight)`, `descent_deg` its `land_angle_deg`, `spin_rpm` is `ln.spin_rpm * k`, `lab_smash` is `ln.smash`.
- **`price(club, cs, bs, group)`**: `smash = smash_factor(cs, bs)`; `user = shot(club, cs, smash)`; for each rung of `ladder(club, group)`, a dict with the rung's `key`, `label`, `smash`, `source`, plus `ball_speed_mph = cs * rung`, `ball_gain_mph = cs * rung - bs`, `carry_yd`, `total_yd` from `shot(club, cs, rung)`, and `carry_gain_yd = carry_yd - user.carry_yd`. `amateur_benchmark` is True for the driver alone. `above_published` is `smash > SMASH_WARN_ABOVE`.
- **`strike_losses()`**: `lost_pct = 100 * lost_mph / 158.4`; `lab_pct = 100 * (1 - launch.smash_strike_factor(offset_mm, 0.0))`, the lab's rule at the same distance from center.
- `ValueError` for: a club speed outside 60 to 130 mph; a smash (given or computed) outside 1.0 to 1.6; a ball speed that is not positive; an unknown club or group; a value that is not finite. Booleans count as bad numbers. No function mutates a constant.

## Reference values

| Id | Quantity | Value | Tolerance | Source |
|---|---|---|---|---|
| R1 | Men driver smash, scratch / 5 / 10 / 14.5 / bogey | 1.49 / 1.45 / 1.45 / 1.44 / 1.43 | exact | S1 |
| R2 | Women driver smash, scratch / 5 / 10 / 15 | 1.46 / 1.45 / 1.44 / 1.41 | exact | S1 |
| R3 | Men and women driver club and ball speeds | the `RUNGS` table | exact | S2, S3 |
| R4 | Tour smash by club | the `TOUR_SMASH` list | exact | S5 |
| R5 | Average golfer ratio of averages | 133 / 94 = 1.414894 | 1e-6 | S2, S3 (derived) |
| R6 | Modern driver, center ball speed and robot speed | 158.4 mph at 109 mph (1.453) | exact | S19 |
| R7 | Modern driver lost, 12.7 mm toe / heel / high / low | -0.442 / 2.146 / 2.841 / 1.894 % | 1e-3 | S19 (derived) |
| R8 | Modern driver lost, 25.4 mm toe / heel | 1.578 / 6.755 % | 1e-3 | S19 (derived, 25.4 mm read from the grid) |
| R9 | CT limit | 239 µs plus 18 µs | exact | S11 |
| R10 | COR limit | 0.822 plus 0.008 | exact | S14 |

Model values (carry and total to 0.01 yd, the rest to 1e-6):

| Id | Call | Result |
|---|---|---|
| M1 | `price("driver", 94, 133)` | smash 1.414894; user carry 204.57, total 232.99; rungs scratch 219.73 (+15.16), 5 and 10 211.81 (+7.24), 14.5 209.78 (+5.21), bogey 207.72 (+3.15); ball gain at 14.5 2.36 mph |
| M2 | `price("driver", 110, 155)` | smash 1.409091; user carry 247.61; scratch 261.57 (+13.96) |
| M3 | `price("driver", 79, 111, "women")` | smash 1.405063; user carry 150.54; 15 rung 151.56 (+1.02); scratch 161.79 (+11.25) |
| M4 | `price("7i", 80, 104)` | smash 1.30; user carry 139.33; one rung, tour 1.34, 144.09 (+4.75); `amateur_benchmark` False |
| M5 | `shot("driver", 94, 133 / 94)` | launch 12.2898 deg, spin 3186.34 rpm, descent 36.13 deg, lab smash 1.454264 |
| M6 | `strike_losses()` lab column | 3.2258 % at 12.7 mm, 12.9032 % at 25.4 mm |

## Model properties

- P1. `smash_factor(cs, ball_speed(cs, s)) == s` within 1e-12 across the input box.
- P2. `shot` at `s = lab_smash` equals `presets.fly` on the scaled preset: the tool adds nothing at the lab's own smash.
- P3. `shot(club, cs, s)` equals `launch.deliver` with `params` set to `data.LAUNCH_MODEL` with the smash law held at `s` (`smash_a = s`, `smash_b = smash_c = 0`, cap and floor `s`), then `flight.simulate`, within 1e-9 yd, for every club.
- P4. Carry rises with smash at a fixed club speed and club; a higher rung never shows a smaller `carry_yd`.
- P5. Launch angle does not depend on the forced smash.
- P6. `ladder` returns one `"tour"` rung for every club but the driver, whatever the group; the driver ladder never holds a value that is not in S1.
- P7. `ValueError` on each bad input above.
- P8. `price` with equal smash and rung gives `carry_gain_yd == 0` and `ball_gain_mph == 0` within 1e-9.

## JS port and parity

- `analysis/011-smash-factor/export.py` writes `site/smash-factor/tests/parity_fixture.json` with three lists:
  - `price`: `{args, result}` for at least 150 calls covering every club, both groups, club speeds 60 and 130, smash near 1.0 and near 1.6, and ball speeds that land on a rung;
  - `shot`: `{args, result}` for at least 100 calls across every club and the smash input range;
  - `strike_losses`: the full list.
- `site/smash-factor/tests/parity.mjs` replays the fixture against the page's JS and exits non-zero on any miss. `tests/test_contract_parity.py` runs it and checks coverage.
- `export.py` also writes `results/published.json` with a `default` entry and a `scenarios` object keyed by case id: every number the page prints on its default screen and on each public scenario's URL state (smash, rungs, ball speed and carry per rung, gains, strike panel, limits), and `results/rungs.csv`: carry at each driver rung for club speeds 60 to 130 by 5, both groups, plus each club's Tour rung at the same speeds. A number on the page with no row in `results/` or line in SOURCES.md fails the gate.

## The page

`site/smash-factor/index.html`, unlisted (no nav link, no sitemap entry, no tools hub card) until the soak check. It loads `site/ball-flight/flight.js` and its model data read only.

URL state:

| Key | Meaning | Default |
|---|---|---|
| `c` | club key | `driver` |
| `cs` | club speed, mph | 94 |
| `bs` | ball speed, mph | 133 |
| `sf` | smash; when present without `bs`, ball speed is `cs x sf` | none |
| `g` | `men` or `women` | `men` |
| `h` | handicap rung key | `14.5` for men, `15` for women |
| `mon` | `radar` or `camera` | `radar` |
| `m` | `1` shows distances in metres | off |
| `ms` | `1` shows speeds in m/s | off |

A rung key not in the group falls back to the group's default rung. Element ids the scenarios use: `answer` (headline and inputs), `ladder`, `cost`, `face`, `irons`, `ceiling`, `sources`.

What the page must show:

- The headline: the user's smash to three decimals, the chosen rung's value and label, and scratch ("Your smash factor is 1.415. The average golfer (14.5) column shows 1.44; scratch shows 1.49."). For a club other than the driver: the Tour value for that club and "No published amateur benchmark exists for this club" (S6).
- The ladder for the chosen group with the user's marker, each rung citing S1 with "TrackMan Combine averages; sample size not published", and the ratio note (decision 3).
- The cost panel: ball speed and modeled carry at each rung for the user's club speed, as gains over the user's own modeled carry, labeled modeled.
- The face panel (decision 1): the S19 robot losses on a driver face drawn to 53 mm (S18), labeled measured on one robot and one modern driver, the lab's figure in one line.
- The irons panel: S5 Tour values by club and why no amateur number exists (S6).
- The ceiling panel (decision 4): the two limits, no maximum smash number.
- The monitor note: radar and camera measure club speed at different points (S7), so smash can differ by device (S8). The `mon` choice changes the note, never a number.
- Sources and assumptions: unpublished samples, the ratio mismatch, the lab's amateur preset for the delivery, a forced smash moves ball speed and spin and holds launch, women's rungs run on the same preset, robot data on one driver, the 25.4 mm reading.
- The page never ranks a golfer's handicap from smash and never calls any smash "the max".

## Hard checks at the gate

Every check in the evaluator charter, plus: every number on the page traces to SOURCES.md or `results/`; the judge bar of 0.70 on `eval/smash-factor/cases.json`; the ball flight lab's tests, parity check and article numbers pass unchanged; no file under `site/ball-flight/` or `analysis/004-ball-flight-laws/` changes.

## Holdout

A second set of reference values and browser scenarios lives in the evaluator's private repo. The builder does not see it. The gate reports it as pass or fail with a count.

## Notes for the conductor

- The honest headline for most golfers is a gap of a few yards, not a fix-all. Lead with the number and its price.
- The 5 and 10 rungs share 1.45 for men. Show both; do not merge them.
- Irons and wedges get Tour values alone. Do not borrow S9's ratios: they sit above the Tour 7 iron.
