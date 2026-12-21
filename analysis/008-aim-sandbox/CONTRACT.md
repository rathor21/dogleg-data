# 008 done contract: where should I aim, approach shot aim sandbox

Issue #14. Written by the evaluator on 2026-12-21 from [SPEC.md](SPEC.md) and [SOURCES.md](SOURCES.md). The gate checks the build against this file, the public tests in `tests/`, the browser scenarios in `eval/aim-sandbox/cases.json`, the rubric in `eval/aim-sandbox/rubric.md`, and a holdout set the builder does not see.

## Decisions on the spec's open questions

1. **Lateral SD: the 003 method scores.** The radial scale comes from 003's GIR-anchored solid-strike core and splits into depth and lateral axes by the modeled ratio (default 2.5, range 2.0 to 3.5). S1 Broadie is a second reading on the "Your dispersion" panel and never enters the score. S1 is driver data in score bands; at 150 yd it reads about twice the modeled lateral SD (14.2 yd vs 6.8 yd at scratch). The page states that gap in words and says which number it scores.
2. **Above 20: extrapolate to 30, labeled modeled.** The solid core's yards-per-yard scale continues the 15 to 20 segment. The mishit share holds at the 20 value (0.3125), since continuing it would put half of all shots in the short tail. S7 up-and-down continues its 15 to 20 segment (rough 11%, bunker 5% at 30). Putting holds at the 20 tier. Every number above 20 says modeled.
3. **Water pricing: one stroke plus a rough recovery, with one sensitivity line.** Water costs 1 penalty stroke plus the rough price (MODELED, no amateur source, S9). The page shows one line: the best aim and its gain if water cost half a stroke more (`water_extra=0.5`). Test P12 pins that dearer water never moves the aim toward it.
4. **Below 110 yd: tested.** 003 scales linearly with distance; S6 says short shots shrink less than that (60-80 yd proximity is 75% to 85% of 100-120 yd, not 64%). Below 110 yd the radial scale bends to S6: at 70 yd it equals the 110 yd scale times S6's ratio for that handicap, a straight line in distance from 110, continued to 60. Tests M3 and P8 pin it.
5. **Broadie and Ko 2009 is not needed before the build.** Nothing scored depends on it. A later read changes nothing scored without a new contract.
6. **Parity: 1e-9 on tables and dispersion, 1e-6 on evaluations at the same grid, 0.5 yd and 0.005 strokes on best aim.** Python and JS run the same grid integration, so they must agree to 1e-6 at any `n_grid`. Best aim comes from a search with ties, so its tolerance is looser.

Findings from writing the contract:

- The spec's headline example ("9 yd left, 0.18 better") is not what the model says. On the default preset a 15 at 150 yd does best near the green's center, about 7 to 9 yd left of the flag, 0.15 strokes better (M8). The page prints the model's number, not the spec's.
- The expected-score surface is shallow and the 121 grid leaves small ripples, so a local search can stop short of the center. `best_aim` must also score the flag and the green's center and return the best of the three (P11).
- With water short and a narrow green, a high handicap's best aim runs to the back of the search box: the mishit tail (25% of the distance, short) dominates. `best_aim` reports `at_edge` and the page says so.
- Hazards beat the green on a shared edge: a bunker with gap 0 claims its boundary line (P6).

## Interface the tests import

The tests put this folder on `sys.path` and import `aim`. They also import 003's `data` and `model` to check reuse; `aim.py` imports them too and copies no constant that 003 already holds.

| Name | Signature | Returns |
|---|---|---|
| `HANDICAP_RANGE`, `DISTANCE_RANGE_YD` | constants | `(0, 30)`, `(60, 220)` |
| `RATIO_DEFAULT`, `RATIO_RANGE` | constants | 2.5, `(2.0, 3.5)` (003 `data.ANISOTROPY`) |
| `TOSSUP_STROKES`, `FAILED_UP_AND_DOWN_STROKES`, `VERDICT_N_GRID` | constants | 0.05, 3.3 (003 `data.MISSED_UP_AND_DOWN_STROKES`), 121 |
| `REGIONS` | constant | `("green", "rough", "bunker", "water")` |
| `S6_PROXIMITY_FT`, `S6_MIDPOINT` | constants | bracket to (60-80 yd ft, 100-120 yd ft); bracket to handicap midpoint 2.5, 8, 13, 18, 25 |
| `S7_UP_AND_DOWN` | constant | handicap to (rough, bunker) fraction |
| `S1_DIRECTION_SD_DEG` | constant | `{"Am1": (5.4, "70-83"), "Am2": (6.4, "84-97"), "Am3": (8.1, "97-120")}` |
| `dispersion` | `(handicap, distance_yd, ratio=2.5)` | dict `sigma_iso_yd`, `sigma_depth_yd`, `sigma_lateral_yd`, `p_mishit`, `mishit_short_yd`, `radial_basis` |
| `broadie_lateral` | `(handicap, distance_yd)` | dict `band`, `score_range`, `sigma_deg`, `lateral_yd` |
| `up_and_down` | `(handicap)` | dict `rough`, `bunker`, `basis` |
| `expected_putts` | `(handicap, distance_ft)` | float |
| `make_hole` | `(width_yd, depth_yd, pin, hazards=())` | hole dict: `width_yd`, `depth_yd`, `pin`, `hazards` (each `kind`, `side`, `gap_yd`, `width_yd`, `length_yd`) |
| `PRESETS` | constant | name to `make_hole` keyword arguments |
| `region_at` | `(hole, x, y)` | one of `REGIONS` |
| `evaluate` | `(hole, handicap, distance_yd, aim, *, ratio=2.5, override=None, water_extra=0.0, n_grid=121)` | dict `expected`, `p_green`, `p_rough`, `p_bunker`, `p_water` |
| `best_aim` | `(hole, handicap, distance_yd, *, ratio, override, water_extra, n_grid=121)` | dict `aim` (x, y), `expected`, `flag_expected`, `center_expected`, `gain`, `verdict`, `at_edge` |

### Frame and geometry

- Yards. Origin at the green's center; `x` positive to the golfer's right, `y` positive long (away from the golfer).
- The green is an ellipse: width `W` on x, depth `D` on y, each 15 to 45. A point is on the green when `(x/(W/2))^2 + (y/(D/2))^2 <= 1`. The pin must sit on the green. v1 draws ellipses only; a kidney shape is out of scope because no definition the tests can pin exists yet.
- Named pins (page only): x at `-0.3W`, `0`, `0.3W` for left, center, right; y at `-0.3D`, `0`, `0.3D` for front, middle, back.
- A hazard is a band beside one side. For `right`: `W/2 + gap <= x <= W/2 + gap + width`, and `|y| <= length/2` when `length_yd` is set (no limit when `None`). `left` mirrors x; `long` and `short` use y against `D/2` and limit `|x|`. Ranges: gap 0 to 15, width 2 to 60, length 5 to 100 or `None`; at most 3 hazards; kind `water` or `bunker`.
- Order: water, then bunker, then green, then rough. A hazard claims its own edge.
- Presets (exact): `water-right-pin-right` 30 x 28, pin (9, 0), water right gap 3 width 40 full length; `water-left-pin-left` its mirror; `bunker-short-pin-front` 30 x 28, pin (0, -8.4), bunker short gap 0 width 6 length 20; `long-narrow-water-short` 18 x 40, pin (0, -12), water short gap 5 width 30 full length; `open-green` 30 x 28, pin (0, 0), no hazards. The default page is `water-right-pin-right`.

### Dispersion

- `kappa(t) = data.solid_strike_sigma_iso_ft(t, 1.0) / 3` yd per yd at the 003 tiers 0, 5, 10, 15, 20; straight line in handicap between tiers; above 20 the 15 to 20 segment continued.
- `sigma_iso = kappa(h) * d` for `d >= 110`. Below 110: `kappa(h) * 110 * (1 - (1 - r(h)) * (110 - d) / 40)`, where `r(h)` is S6's 60-80 over 100-120 yd proximity ratio, straight line between the bracket midpoints and flat outside them.
- Split: `sigma_lateral = sigma_iso * sqrt(2 / (ratio^2 + 1))`, `sigma_depth = ratio * sigma_lateral` (003 `_anisotropy_split`).
- Mishit tail: `p_mishit` from 003 `data.MISHIT_PCT`, straight line between tiers, held at the 20 value above 20; `mishit_short_yd = data.MISHIT_SHORT_FRAC * d` (0.25 d). The tail has the same SDs, its mean shifted short.
- `radial_basis`: `"derived"` for handicap 10 or below at 110 yd or more, else `"modeled"`. The axes are always modeled (the ratio).
- `override=(lateral_sd, depth_sd)`, each 1 to 40 yd: one bivariate normal with no mishit tail, labeled USER INPUT.
- `broadie_lateral`: band Am1 below 10, Am2 from 10 to below 20, Am3 from 20; `lateral_yd = d * tan(sigma_deg)`. Display only.

### Pricing and integration

- Up-and-down: S7 rough and bunker at 0, 5, 10, 15, 20 (basis `"measured"`), straight line between (`"interpolated"`), the 15 to 20 segment continued above 20 (`"modeled"`), floored at 0.
- Prices off the green: rough `2u + (1 - u) * 3.3` with S7 rough `u`; bunker the same with S7 bunker `u`; water `1 + water_extra + rough`. No short-side penalty and no distance-from-green term in v1; the sources section says so.
- On the green: `expected_putts(h, 3 * distance to pin in yd)`, 003's `_green_strokes` at the tiers 0 to 20, straight line between tiers, the 20 tier above 20.
- `evaluate`: 003's `score_for_oval` method. For each mixture component, an `n_grid` by `n_grid` product grid over plus and minus 4 SDs of each axis around that component's mean (`linspace`), normal weights per axis normalized to sum to 1; expected = 1 + the weighted price sum; component weights `1 - p_mishit` and `p_mishit`. `n_grid` is an integer, 11 or more.
- `best_aim`: search the box `|x| <= W/2 + 10`, `|y| <= D/2 + 10`, any method, at `n_grid` for the returned numbers. Also score the flag and the center (0, 0); return the best of all three. `gain = flag_expected - expected`; `verdict` is `"tossup"` when `gain < 0.05`, else `"aim_off"`; `at_edge` is true when the returned aim lies on the box edge.
- `ValueError` for: handicap outside 0 to 30, distance outside 60 to 220, ratio outside 2.0 to 3.5, any of these not finite or a boolean; green size outside 15 to 45; a pin off the green; more than 3 hazards; an unknown kind or side; gap, width or length out of range; override SDs outside 1 to 40; `water_extra` outside 0 to 2; `n_grid` below 11 or not an integer; a non-finite aim.

## Reference values

| Id | Quantity | Value | Tolerance | Source |
|---|---|---|---|---|
| R1 | Proximity ft, 60-80 / 100-120 yd, brackets 0-5, 6-10, 11-15, 16-20, 20+ | 41.38/48.82, 45.20/54.56, 50.49/61.85, 55.21/70.76, 62.43/83.46 | exact | S6 |
| R2 | Up-and-down rough / bunker at 0, 5, 10, 15, 20 | 59/39, 46/28, 37/21, 29/17, 23/13 % | exact | S7 |
| R3 | Direction SD, deg, Am1 / Am2 / Am3 | 5.4 / 6.4 / 8.1 | exact | S1 Table 1 |
| R4 | Broadie lateral at 150 yd | 14.18 / 16.82 / 21.35 yd | 0.01 | S1, derived |
| R5 | Dispersion at the tiers, 110 to 220 yd | 003 `mishit_mixture_params` at that distance | 1e-9 | 003 Anchor 1, 2 |
| R6 | Putts at the tiers | 003 `_green_strokes` | 1e-9 | 003 Anchor 8 |
| R7 | Ratio default and range, failed up-and-down | 2.5, 2.0 to 3.5, 3.3 | exact | 003 Anchor 2, 5 |
| R8 | Presets | as listed above | exact | this contract |

Model values (tests M1 to M9):

| Id | Check | Result |
|---|---|---|
| M1 | handicap 7.5, 12, 18 at 150 yd | `sigma_iso` on the straight line between tiers (1e-9) |
| M2 | handicap 22, 25, 30 | the 15 to 20 segment continued; `p_mishit` 0.3125; modeled |
| M3 | 70 yd vs 110 yd at each S6 midpoint | S6 ratio (1e-9); 90 yd halfway |
| M4 | the split | `sigma_depth = ratio * sigma_lateral`; variance kept |
| M5 | up-and-down 12.5 and 30 | rough 0.33 interpolated; rough 0.11, bunker 0.05 at 30 |
| M6 | putts 12.5 and 27 | mean of tiers 10 and 15; tier 20 |
| M7 | five evaluations on `water-right-pin-right` at 121 | 15 at 150 yd at the flag: 3.887788 strokes, green 23.4%, water 16.7%; four more in the test (1e-5) |
| M8 | worked expectations | 15 at 150 yd aims at least 3 yd left of the flag, 3.742 (0.01), 0.146 better; scratch at 100 yd aims closer to the flag, 3.121 |
| M9 | `open-green`, 15 at 150 yd | tossup |

## Model properties

- P1. Region probabilities sum to 1 and none is negative.
- P2. A full-length side water band matches the normal-CDF difference on the lateral axis (0.004 at `n_grid=401`).
- P3. A full-length short water band matches the two-component normal-CDF mixture on the depth axis (0.004 at 401).
- P4. An override is one normal with no tail.
- P5. Prices: `water_extra` adds `water_extra * p_water`; all-water and all-bunker aims cost the stated prices.
- P6. Region rules at named points, edges included.
- P7. Mirror symmetry: the left preset at `-x` equals the right preset at `x` (1e-9); best aims mirror (0.5 yd).
- P8. `sigma_iso` rises with handicap (0 to 30) and with distance (60 to 220).
- P9. Green rate at the center falls with handicap and with distance.
- P10. Water rate rises as the aim moves toward the water.
- P11. `best_aim` beats the flag, the center and four probes (0.005), stays in the box, reports `gain`, `verdict` and `at_edge` consistently, and its `expected` equals `evaluate` at its aim.
- P12. `water_extra=1` never moves the aim toward the water and never raises the water rate.
- P13. Basis labels.
- P14. `ValueError` on each bad input listed above.

## JS port and parity

- `analysis/008-aim-sandbox/export.py` writes `site/aim-sandbox/tests/parity_fixture.json`, one object with lists:
  - `dispersion`: `{handicap, distance_yd, ratio, ...dispersion()}` for handicap 0 to 30, distance 60 to 220 in steps of 10, ratio 2.0, 2.5, 3.5;
  - `up_and_down`: handicap 0 to 30 in steps of 0.5;
  - `expected_putts`: at least 300 `{handicap, distance_ft, putts}` rows, 0 to 120 ft;
  - `region_at`: at least 500 `{preset or hole, x, y, region}` rows across all five presets, edges included;
  - `evaluate`: at least 60 rows `{preset or hole, handicap, distance_yd, aim, ratio, override, water_extra, n_grid, result}`, at `n_grid` 41 and 121, with overrides, `water_extra`, and at least one custom hole with three hazards;
  - `best_aim`: every preset at handicaps 0, 10, 18, 28 and 90 and 150 yd.
- `site/aim-sandbox/tests/parity.mjs` replays the fixture against the page's JS and exits non-zero on any miss: dispersion, up-and-down and putts within 1e-9, regions equal, evaluations within 1e-6, best aim within 0.5 yd and 0.005 strokes with the same verdict. `tests/test_contract_parity.py` runs it.
- The page reads the 003 tables it needs (kappa per tier, mishit shares, putting tables) from a JSON file `export.py` writes under `site/aim-sandbox/`.
- Speed: in Chromium with 4x CPU throttle, a drag recompute at `n_grid` 41 takes under 100 ms, and the verdict at 121 finishes within 2 s of release. The gate measures it.

## The page

`site/aim-sandbox/index.html`, unlisted (no nav link, no sitemap entry) until the soak check. `site/augusta-12/` stays unchanged.

URL state (every key optional; explicit keys override the preset):

| Key | Meaning | Default |
|---|---|---|
| `g` | preset name | `water-right-pin-right` |
| `h` | handicap, 0 to 30 | 15 |
| `d` | shot distance, yd, 60 to 220 | 150 |
| `u` | units: `us` or `metric` (display only; keys stay in yd) | `us` |
| `gw`, `gd` | green width and depth, yd | preset |
| `px`, `py` | pin, yd from the green's center | preset |
| `hz` | hazards: `kind:side:gap:width[:length]`, comma separated, or `none` | preset |
| `ax`, `ay` | aim, yd from the green's center; blank shows the best aim | blank |
| `r` | ratio, 2.0 to 3.5 | 2.5 |
| `ol`, `od` | override lateral and depth SD, yd | blank |

Element ids the scenarios use: `answer` (headline), `map`, `cards` (KPI cards), `dispersion` ("Your dispersion"), `draw` ("Draw your own green"), `sources`.

What the page must show:

- The first line names the course-strategy meaning ("where to aim on the green, given your misses").
- The headline: aim offset from the flag in yd left/right and long/short, expected strokes, and strokes better than the flag; tossup wording inside 0.05. When `at_edge`, a plain note that the best aim sits at the edge of the search.
- The map: green, pin, hazards, the 68% and 95% rings at the current aim (the solid core; the short tail drawn or named), the best aim marked, a shading of expected strokes across aim points. The aim drags and has typed inputs beside it.
- KPI cards at the current aim: expected strokes, green %, water %, bunker %, strokes vs the best aim; each labeled modeled.
- "Your dispersion": lateral and depth SD at this distance with basis (derived or modeled), the mishit share, the Broadie second reading with its band and score range and the words "tee shots", the override fields marked USER INPUT, the ratio control.
- The water sensitivity line (`water_extra=0.5`).
- "Why the middle wins more often than you think": one paragraph using numbers on the current screen.
- Sources and assumptions: the modeled ratio, the tee-shot angle transfer, water priced as modeled, no wind, no slopes or run-out, no short-siding, ellipse greens only, extrapolation above 20, S-numbers linked.

## Hard checks at the gate

Every check in the evaluator charter, plus: every number on the page traces to SOURCES.md, 003's source log, or `aim.py`; the judge bar of 0.70 on `eval/aim-sandbox/cases.json`; the speed check above; shipped tools' tests and parity checks pass unchanged, `site/augusta-12/` byte for byte.

## Holdout

A second set of reference values and browser scenarios lives in the evaluator's private repo. The builder does not see it. The gate reports it as pass or fail with a count.

## Notes for the conductor

- `aim.py` imports 003; do not copy 003's numbers into a new table. The JSON export is the only copy, and parity proves it.
- The mishit tail makes "aim long" a common answer for high handicaps. The page should say why in one line when the best aim is long of the flag.
