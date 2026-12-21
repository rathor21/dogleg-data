# 010 done contract: how high should I tee my driver, tee height lab

Issue #96. Written by the evaluator on 2026-12-21 from [SPEC.md](SPEC.md) and [SOURCES.md](SOURCES.md). The gate checks the build against this file, the public tests in `tests/`, the browser scenarios in `eval/tee-height/cases.json`, the rubric in `eval/tee-height/rubric.md`, and a holdout set the builder does not see.

## Decisions on the spec's open questions

1. **Smash loss: keep the lab model as it is, and disclose.** The lab's `smash_strike_factor` is symmetric about face center (MODELED). R07 puts the driver's ball speed peak about 2 mm above center (S12) and the R08 robot gained ball speed as impact dropped (S9). This tool imports the lab read only and never edits it. The page states, in the two-lever panel and in sources: "The ball flight model takes the same ball speed off a strike above center as below it. The R&A test found ball speed peaked about 2 mm above center (S12), and the tee height robot gained ball speed lower on the face (S9)." Measuring the gap against S14 is not a build blocker: S14 is the researcher's eye read, UNVERIFIED.
2. **Default sensitivity set: men Phase I, all nine** (`men_p1_all`). It has the largest driver sample and the only strike number the source states (4.2 mm per inch, R08 p.13). The page labels it "9 men, driver; 6 of the 9 slopes include shots off turf". The other three sets stay selectable, each labeled with its n and, for Phase II, "driver and 3-wood mixed".
3. **Club speed: held fixed.** The per-inch club speed change is smaller than its own standard deviation in every set and changes sign between the two Phase I groups (S6). The model does not apply it. `shift` reports it, and the page shows it as a note: "The test saw club speed change by 0.4 mph per inch (sd larger than the mean). The model holds your club speed."
4. **Measured against modeled carry: no bar, full disclosure.** The page shows, for the chosen set, the modeled carry change per inch next to the measured S6 slope, both in yards per inch, and says which is larger. It never tunes the lab to close the gap. At 95 mph and 1.3 in the model gives 3.9 yd per inch against 12.2 measured (men Phase I all, which includes turf shots) and 3.7 against 5.9 (driver only, no turf). The page says the model's number is smaller and that measured slopes vary a lot from player to player (Table 6 runs 6.2 to 71.1 yd per inch).
5. **Tee range: accept 0.25 to 2.5 in, warn outside 0.6 to 1.669 in.** 0.6 in is the lowest tested height (robot, S8) and 1.669 in the highest observed (S4). Outside that band the page shows "Outside the heights the sources cover" beside the result. A tee change that pushes the strike past the lab's 15 mm or the attack past 10 deg has no modeled result: the model raises `ValueError` and the page says "Outside the model's range" instead of a number.
6. **Parity: 1e-9 on the tee arithmetic, rel 1e-7 on flight outputs.** `shift` and `rule_of_thumb_in` agree to 1e-9 absolute. Carry, total, ball speed, launch, spin, descent and dynamic loft agree to a relative 1e-7 (the lab's flight model runs the same integrator in both languages).

Two findings from writing the contract:

- **The model moves carry less than the test did.** At 95 mph, 1.3 in down to 0.8 in, the model loses 2.26 yd of carry (M1). The measured men Phase I slope says about 6. Most of the modeled loss is the attack-angle lever (1.82 yd); the strike lever gives 0.45 yd.
- **The strike lever loses carry both ways.** Raising the tee 0.5 in moves the strike 2.1 mm up and still costs 0.15 yd (M2), because the lab's smash loss is symmetric. That is decision 1 showing on screen, so the page must say it.

## Interface the tests import

The tests put this folder and `analysis/004-ball-flight-laws/` on `sys.path` and import `tee`. `tee` imports the 004 modules (`presets`, `chart`, `launch`, `flight`) read only.

| Name | Signature | Returns |
|---|---|---|
| `SETS` | constant | dict, set key to dict `strike_mm_per_in`, `attack_deg_per_in`, `club_speed_mph_per_in`, `carry_yd_per_in`, `total_yd_per_in`, `n`, `driver_only`, `label`, `source` |
| `DEFAULT_SET` | constant | `"men_p1_all"` |
| `BALL_RADIUS_IN` | constant | 0.84 (S2) |
| `MM_PER_IN` | constant | 25.4 |
| `TEE_INPUT_IN` | constant | (0.25, 2.5) |
| `TESTED_RANGE_IN` | constant | (0.6, 1.669) |
| `TEE_LENGTH_MAX_IN` | constant | 4.0 (S15) |
| `shift` | `(usual_in, new_in, set=DEFAULT_SET)` | dict `delta_in`, `strike_mm`, `attack_deg`, `club_speed_mph` |
| `base_delivery` | `(club_speed, attack=None)` | dict `club_speed`, `attack`, `dyn_loft`, `spin_trim` |
| `tee_shot` | `(club_speed, usual_in, new_in, attack=None, strike_up=0.0, set=DEFAULT_SET, levers="both")` | dict `carry_yd`, `total_yd`, `ball_speed_mph`, `launch_deg`, `spin_rpm`, `descent_deg`, `dyn_loft_deg`, `attack_deg`, `strike_mm` |
| `compare` | `(club_speed, usual_in, new_in, attack=None, strike_up=0.0, set=DEFAULT_SET)` | dict `usual`, `new`, `strike_only`, `attack_only` (each a `tee_shot` dict), `carry_change_yd`, `strike_part_yd`, `attack_part_yd`, `interaction_yd`, `total_change_yd` |
| `modeled_carry_per_inch` | `(club_speed, usual_in, attack=None, strike_up=0.0, set=DEFAULT_SET)` | float, yards of carry lost per inch lowered |
| `in_tested_range` | `(tee_in)` | bool |
| `rule_of_thumb_in` | `(face_height_mm=53.0)` | float, tee height in inches to the bottom of the ball |

- **`SETS`** (S6, per inch lowered, positive means the value falls):

  | Key | strike | attack | club speed | carry | total | n | driver_only |
  |---|---|---|---|---|---|---|---|
  | `men_p1_all` | 4.2 (stated, p.13) | (6 x 1.847 + 3 x 1.69) / 9 | (6 x 0.630 + 3 x -0.021) / 9 | (6 x 15.4 + 3 x 5.94) / 9 | (6 x 6.57 + 3 x -1.39) / 9 | 9 | False |
  | `men_p1_driver` | 3.65 | 1.69 | -0.021 | 5.94 | -1.39 | 3 | True |
  | `men_p2` | 2.2 | 1.78 | 0.58 | 12.8 | 6.2 | 7 | False |
  | `women_p2` | 1.6 | 1.8 | 1.3 | 27.2 | 13 | 7 | False |

  `men_p1_all` is `driver_only=False` because six of its nine slopes include turf shots. Derived values are the weighted means written above, not rounded.
- **`shift(u, n, set)`**: `delta_in = n - u`; `strike_mm = strike_mm_per_in * delta_in`; `attack_deg = attack_deg_per_in * delta_in`; `club_speed_mph = club_speed_mph_per_in * delta_in` (reported, never applied, decision 3). Lowering the tee gives negative values.
- **`base_delivery(cs, attack)`**: the lab's amateur driver preset (`presets.preset("driver", "amateur")`) at club speed `cs`. `attack` defaults to the preset's (-1.8). Dynamic loft follows the attack angle the way the lab's driver does with "loft follows" on and the preset loaded: `launch.clamp_loft(chart.optimal_loft(cs, attack).dyn_loft_deg + offset, attack)`, where `offset` is the preset's dynamic loft minus `chart.optimal_loft(preset club speed, preset attack).dyn_loft_deg`. `spin_trim` is the preset's.
- **`tee_shot`**: with `s = shift(u, n, set)`, attack = base attack + `s.attack_deg` when `levers` is `"both"` or `"attack"`; strike = `strike_up + s.strike_mm` when `levers` is `"both"` or `"strike"`; `levers="none"` gives the usual shot. Dynamic loft is `base_delivery(cs, attack).dyn_loft` at the attack used. The shot is `presets.fly(preset, club_speed=cs, attack=..., dyn_loft=..., strike_up=...)`; `carry_yd` is the flight's carry, `total_yd` is `flight.roll(flight)`, `descent_deg` its landing angle, `dyn_loft_deg` the Launch's. Club speed never moves.
- **`compare`**: `carry_change_yd = new - usual` carry; `strike_part_yd = strike_only - usual`; `attack_part_yd = attack_only - usual`; `interaction_yd = carry_change - strike_part - attack_part`; `total_change_yd` on total.
- **`modeled_carry_per_inch`**: carry at `u + 0.5` minus carry at `u - 0.5`, both levers on, from the usual delivery. The half-inch steps may leave the 0.25 to 2.5 in input band; the input bounds keep both shots inside the lab domain.
- **`in_tested_range(h)`**: `0.6 <= h <= 1.669`.
- **`rule_of_thumb_in(f)`**: `(f / 25.4) - 0.84`. ASSUMED: with the club soled, the top of the crown sits at the face height, so half the ball above the crown puts the ball's center at `f`. The page labels this an assumption and the rule itself a rule of thumb (S18). `f` runs 40 to 71.12 mm (S16 caps sole to crown at 71.12 mm).
- `ValueError` for: a club speed outside 60 to 130 mph; a tee height outside 0.25 to 2.5 in; an attack outside -5 to 6 deg; a `strike_up` outside -10 to 10 mm; a face height outside 40 to 71.12 mm; an unknown set or `levers`; a value that is not finite; a shifted strike outside -15 to 15 mm or a shifted attack outside -10 to 10 deg (decision 5). Booleans count as bad numbers. No function mutates `SETS`.

## Reference values

| Id | Quantity | Value | Tolerance | Source |
|---|---|---|---|---|
| R1 | Strike change per inch, men Phase I all | 4.2 mm | exact | S6 (p.13) |
| R2 | Attack change per inch, the four sets | 1.69 to 1.85 deg | each set inside | S6 |
| R3 | Measured carry per inch | 5.94, 12.8, 27.2 yd; derived 12.2467 | 1e-9 | S6 |
| R4 | Tee height datum | bottom of the ball; ball radius 0.84 in | exact | S2 |
| R5 | US Open tee heights | 0.881 to 1.669 in, mean 1.30 | the band ends exact | S4 |
| R6 | Lowest tested height | 0.6 in (robot, setup 1.2 in assumed) | exact | S8 |
| R7 | Tee length limit | 4 in (101.6 mm) | exact | S15 |
| R8 | Sole to crown limit | 71.12 mm | exact | S16 |
| R9 | Default face height | 53 mm | exact | S17 (R07 test driver) |
| R10 | Robot total loss, impact 15 mm low | 2 to about 14 yd (shown, not modeled) | text | S8, S10 |

Model values (carry and total to 0.01 yd, the rest to 1e-6):

| Id | Call | Result |
|---|---|---|
| M1 | `compare(95, 1.3, 0.8)` | usual carry 215.85, new 213.59; change -2.26, strike part -0.45, attack part -1.82; total 241.13 to 237.58 |
| M2 | `compare(95, 1.3, 1.8)` | change +1.65, strike part -0.15, attack part +1.80 |
| M3 | `compare(110, 1.5, 1.0)` | usual carry 262.74, change -3.09 |
| M4 | `shift(1.3, 0.8)` | delta -0.5, strike -2.1 mm, attack -0.897333 deg, club speed -0.2065 mph |
| M5 | `modeled_carry_per_inch(95, 1.3)` | 3.91 yd; `men_p1_driver` 3.67 |
| M6 | `rule_of_thumb_in()` | 1.246614 in; at 50.8 mm, 1.16 in |
| M7 | `tee_shot(95, 1.3, 1.3)` | carry 215.85, total 241.13, ball speed 138.28 mph, spin 3280 rpm (to 1 rpm), the lab's own shot for this delivery |

## Model properties

- P1. `shift(u, u)` is all zeros; `shift(u, n)` is linear in `n - u` and is the negative of `shift(n, u)`.
- P2. `tee_shot(cs, u, u)` equals the lab's `presets.fly` result for `base_delivery(cs)`: the tool adds nothing at zero change.
- P3. Every `compare` field equals the same quantity computed straight through the 004 modules, within 1e-9.
- P4. `carry_change_yd == strike_part_yd + attack_part_yd + interaction_yd` within 1e-12.
- P5. Lowering the tee lowers the strike and the attack in every set; the attack lever alone loses carry when the tee drops, for club speeds 60 to 130 at the default attack.
- P6. The model never applies the club speed slope: `tee_shot` with any set gives a ball speed that does not depend on `club_speed_mph_per_in`.
- P7. `ValueError` on each bad input above, including a shifted strike or attack past the lab's domain.
- P8. `in_tested_range` is True at 0.6 and 1.669 and False just outside.

## JS port and parity

- `analysis/010-tee-height/export.py` writes `site/tee-height/tests/parity_fixture.json` with three lists:
  - `shift`: `{usual_in, new_in, set, result}` for every set on at least 200 height pairs across 0.25 to 2.5 in;
  - `tee_shot`: `{args, result}` for at least 150 calls covering every set, every `levers` value, club speeds 60 and 130, attacks -5 and 6, nonzero `strike_up`, raised and lowered tees;
  - `rule_of_thumb`: `{face_height_mm, result}` for at least 10 face heights from 40 to 71.12.
- `site/tee-height/tests/parity.mjs` replays the fixture against the page's JS and exits non-zero on any miss. `tests/test_contract_parity.py` runs it and checks coverage.
- `export.py` also writes `results/published.json` with a `default` entry and a `scenarios` object keyed by case id: every number the page prints on its default screen and on each public scenario's URL state (headline carries and change, both levers, strike and attack change, modeled and measured per-inch, rule of thumb height), and `results/per_inch.csv`: modeled carry per inch for club speeds 60 to 130 by 5 at 1.3 in, every set, beside the measured slope. A number on the page with no row in `results/` or line in SOURCES.md fails the gate.

## The page

`site/tee-height/index.html`, unlisted (no nav link, no sitemap entry, no tools hub card) until the soak check. It loads `site/ball-flight/flight.js` and its model data read only.

URL state:

| Key | Meaning | Default |
|---|---|---|
| `cs` | club speed, mph | 95 |
| `u` | usual tee height, inches to the bottom of the ball | 1.3 |
| `t` | new tee height, inches | equal to `u` |
| `a` | usual attack angle, deg; absent means "I don't know" (preset -1.8) | none |
| `sh` | usual strike height, mm from face center; absent means center | none |
| `set` | sensitivity set key | `men_p1_all` |
| `fh` | face height for the rule of thumb, mm | 53 |
| `mm` | `1` shows tee heights in mm | off |
| `m` | `1` shows distances in metres | off |

Element ids the scenarios use: `answer` (headline and the three main inputs), `side` (side view of ball, tee and ground), `levers` (two-lever breakdown), `check` (modeled against measured per inch), `finding` (the 20-player result, US Open range, robot panel), `thumb` (rule of thumb), `sources`.

What the page must show:

- The headline names both tee heights, the strike change in mm, the attack change in degrees and the modeled carry for each height ("Lowering your tee from 1.3 in to 0.8 in moves your strike about 2 mm down the face and your attack angle about 0.9 deg down. Modeled carry: 216 to 214 yd."). At equal heights it shows the usual carry and invites a drag.
- The side view: ground, tee, ball, with the tee height dimension drawn to the bottom of the ball, and the strike point on the face moving with the slider.
- Two levers: the strike part and the attack part as signed yards, plus the combined change; the smash loss note (decision 1).
- The check panel: modeled and measured carry per inch for the chosen set, the set's n and whether clubs were mixed, the club speed note (decision 3).
- The finding panel: "Across 20 tested players, normal tee height did not predict distance" (S1, S5), the US Open range 0.881 to 1.669 in, and the robot's 2 to about 14 yd, marked as measured, not modeled.
- The rule of thumb on the side view, labeled as a rule of thumb, with the face height input and the crown assumption.
- The 4 in tee length note (S15), and the out-of-range warnings (decision 5).
- Sources and assumptions: R22-08 sample sizes and elite players, distances simulated from launch data (S1), Phase II mixing driver and 3-wood, turf shots in the default set, the lab's symmetric smash loss, club speed held, the crown assumption, no best height per player (Gaps).
- The page never names a single best tee height for a player.

## Hard checks at the gate

Every check in the evaluator charter, plus: every number on the page traces to SOURCES.md or `results/`; the judge bar of 0.70 on `eval/tee-height/cases.json`; the ball flight lab's tests, parity check and article numbers pass unchanged; no file under `site/ball-flight/` or `analysis/004-ball-flight-laws/` changes.

## Holdout

A second set of reference values and browser scenarios lives in the evaluator's private repo. The builder does not see it. The gate reports it as pass or fail with a count.

## Notes for the conductor

- The honest answer is "no single height wins". A page that leads with a recommended height misses the spec.
- The model's per-inch carry is smaller than the measured one. Show both; do not explain the gap away.
- Do not call the default set "driver only".
