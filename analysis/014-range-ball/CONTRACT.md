# 014 done contract: how much shorter are range balls? Range ball converter

Issue #116. Written by the evaluator on 2026-12-22 from [SPEC.md](SPEC.md) and [SOURCES.md](SOURCES.md). The gate checks the build against this file, the public tests in `tests/`, the browser scenarios in `eval/range-ball/cases.json`, the rubric in `eval/range-ball/rubric.md`, and a holdout set the builder does not see.

## Decisions on the spec's open questions

1. **Woods and hybrids: left out.** No test in SOURCES.md hits one. The club choice has three groups: driver, mid iron (5i to 7i), short iron and wedge (PW, 50 deg). The page says in one line that woods and hybrids have no test.
2. **S3 is a marker outside the band.** S3 prints yard gaps with no baseline carry, so it cannot give a ratio. The page shows it as a fixed yard offset from the typed carry (driver +12, mid iron +8, wedge -4 yd), labeled "robot, yard gap at its own club speed", on the same strip as the other tests but outside the band.
3. **Band: min to max of the ratio tests, each test also marked.** S1, S2 and S4 each give a ratio, premium carry / range carry. The band runs from the smallest to the largest ratio times the typed carry. Each test is its own marker with its source beside it.
4. **Flight check: show both, flag a miss over 5 percent.** Every printed S1 and S2 row appears with its printed carry and the model's carry from the same launch numbers, labeled MODELED. A row where the model misses the printed carry by more than 5 percent of it carries a visible flag ("the model misses this row by more than 5 percent"). No row is dropped. Today the two S2 driver rows are flagged (model 5.4 and 5.3 percent short).
5. **Screen converts: show the number unchanged, band greyed.** With "yes", the headline says the bay screen already reports a premium-ball carry, so the course carry is the typed carry, citing S5 to S7. The test strip stays on the page, greyed, under "if your screen did not convert". "Yes" wins over the ball type: TrackMan's conversion covers limited flight balls too (S5).
6. **Parity tolerance.** 1e-9 absolute on ratios, bands and offsets. 0.01 yd on flown carries (the lab's trajectory tolerance, as in tool 005).

Three findings from writing the contract:

- **The module is `rangeball.py`, not `range.py`.** A module named `range` hides Python's `range()` in any file that imports it.
- **The model flies every printed row short**, by 1.7 to 5.4 percent. Both balls in a test move together, so the modeled gap is smaller than the printed gap at the driver (S1: 23.0 yd modeled vs 30 yd printed). Show it; do not tune the model. The camera-computed carry in S1 and S2 is one likely cause (SOURCES.md, "Read this before modeling").
- **Wedge direction.** Both ratio tests at the wedge (S1 PW, S4 50 deg) have the range ball shorter; S3 has it 4 yd longer. The wedge group reports `disagree: True` and the page shows the warning before any number.

## Interface the tests import

The tests put this folder and `analysis/004-ball-flight-laws/` on `sys.path` and import `rangeball`. `rangeball` imports `flight` from 004 read only.

| Name | Signature | Returns |
|---|---|---|
| `TESTS` | constant | tuple of dicts `id`, `source`, `group`, `club`, `premium_yd`, `range_yd`, `method`, `shots`, in this order: `S1-driver` 284 / 254, `S2-driver` 298 / 280, `S4-driver` 290.1 / 284.2, `S1-7i` 177 / 165, `S2-6i` 190.75 / 181.5, `S1-pw` 132 / 128, `S4-50` 128.1 / 124.8. `method` is `"monitor"` for all seven; `shots` is 10 for S4 and None otherwise |
| `OFFSETS` | constant | `{"driver": 12, "mid": 8, "wedge": -4}`: S3's premium carry minus range carry, yd |
| `LAUNCH` | constant | tuple of `(source, club, ball, ball_speed_mph, launch_deg, spin_rpm, carry_yd)`, the ten printed S1 and S2 rows in SOURCES.md order, `ball` `"premium"` or `"range"` |
| `GROUPS` | constant | `("driver", "mid", "wedge")` |
| `BALLS` | constant | `("standard", "limited", "unsure")` |
| `CONVERTS` | constant | `("yes", "no", "unsure")` |
| `CARRY_INPUT` | constant | `(30.0, 320.0)` |
| `DEFAULT_CARRY_YD`, `DEFAULT_GROUP` | constants | 165, `"mid"` |
| `SPEED_DROP` | constant | 0.98 (S5's 2 percent threshold) |
| `FLAG_PCT` | constant | 5.0 |
| `ratios` | `(group)` | list of dicts `id`, `source`, `club`, `ratio`, `gap_pct`, in `TESTS` order |
| `band` | `(group, carry)` | dict `lo_yd`, `hi_yd`, `n_tests`, `points` (list of `id`, `source`, `club`, `carry_yd`, in `TESTS` order), `s3_yd` |
| `convert` | `(group, carry, ball="unsure", converts="unsure")` | dict `state` (`"band"`, `"no_correction"`, `"limited"`), `band`, `course_yd`, `disagree` |
| `flight_check` | `()` | list of ten dicts `source`, `club`, `ball`, `printed_yd`, `modeled_yd`, `diff_yd`, `diff_pct`, `flagged`, in `LAUNCH` order |
| `speed_alone` | `(group)` | dict `club`, `base_yd`, `slow_yd`, `loss_yd`, `ratio` |

The model, step by step:

1. **`ratios(g)`**: for each test in group `g`, `ratio = premium_yd / range_yd` and `gap_pct = (premium_yd - range_yd) / premium_yd x 100`.
2. **`band(g, c)`**: each point's `carry_yd = c x ratio`; `lo_yd` and `hi_yd` are the smallest and largest; `n_tests` counts the points; `s3_yd = c + OFFSETS[g]`. S3 never enters `lo_yd` or `hi_yd`.
3. **`convert(g, c, ball, converts)`**: `converts == "yes"`: state `"no_correction"`, `band` as in step 2, `course_yd = c`. Else `ball == "limited"`: state `"limited"`, `band` None, `course_yd` None. Else state `"band"`, `band` as in step 2, `course_yd` None. `disagree` is True when the ratio tests and S3 point opposite ways in the group (some ratio above 1 and `OFFSETS[g] < 0`, or some ratio below 1 and `OFFSETS[g] > 0`); today that is the wedge group alone.
4. **`flight_check()`**: for each `LAUNCH` row, `modeled_yd = flight.simulate(ball_speed, launch, 0, spin, 0).carry_yd` in standard air with the default step; `diff_yd = modeled_yd - printed_yd`; `diff_pct = diff_yd / printed_yd x 100`; `flagged = abs(diff_pct) > FLAG_PCT`.
5. **`speed_alone(g)`**: the S1 premium row for the group (driver, 7i, PW), flown as in step 4 (`base_yd`) and again with ball speed x `SPEED_DROP` (`slow_yd`); `loss_yd = base_yd - slow_yd`; `ratio = slow_yd / base_yd`. MODELED.

`ValueError` for: an unknown group, ball or converts key; a carry outside `CARRY_INPUT`; a value that is not finite; a boolean or a string where a number belongs. No function mutates a constant.

## Reference values

| Id | Quantity | Value | Tolerance | Source |
|---|---|---|---|---|
| R1 | S1 rows: ball speed, launch, spin, carry for driver, 7i, PW, both balls | the six S1 rows of `LAUNCH` | exact | S1 |
| R2 | S2 rows: driver and 6i, both balls | the four S2 rows of `LAUNCH` | exact | S2 |
| R3 | S4 carries, premium / range | driver 290.1 / 284.2; 50 deg 128.1 / 124.8 yd; 10 shots per ball per club | exact | S4 |
| R4 | S3 yard gaps, premium minus range | driver 12; 5-iron 8; PW -4 yd | exact | S3 |
| R5 | Driver gap, percent of premium carry | 10.56 / 6.04 / 2.03 (S1 / S2 / S4) | 0.01 | S1, S2, S4 (derived) |
| R6 | Limited flight threshold | ball speed 2 percent or more lower: `SPEED_DROP` 0.98 | exact | S5 |
| R7 | Limited flight distance | no sourced number: `convert` returns no band | exact | S5, S10 |

Model values (1e-6 unless marked):

| Id | Call | Result |
|---|---|---|
| M1 | `convert("mid", 165)` | state `band`, 173.409091 to 177.0, 2 tests (S1-7i 177.0, S2-6i 173.409091), S3 marker 173, `disagree` False |
| M2 | `convert("driver", 254)` | 259.273047 to 284.0, 3 tests (S1 284.0, S2 270.328571, S4 259.273047), S3 marker 266 |
| M3 | `convert("wedge", 128)` | 131.384615 to 132.0, S3 marker 124, `disagree` True |
| M4 | `convert("driver", 254, "limited", "no")` and `convert(..., "limited", "yes")` | `limited`, band None, `course_yd` None; then `no_correction`, `course_yd` 254 |
| M5 | `flight_check()` modeled carry, 0.01 yd | S1 driver 272.66 / 249.66; 7i 172.07 / 160.67; PW 127.57 / 123.27; S2 driver 281.79 / 265.25; 6i 185.66 / 176.84 (premium / range); flagged: the two S2 driver rows only |
| M6 | `speed_alone`, 0.01 yd | driver 272.66 to 265.46; 7i 172.07 to 168.38; PW 127.57 to 124.61 |

## Model properties

- P1. `band(g, k x c)` equals `k x band(g, c)` on `lo_yd`, `hi_yd` and every point (the band scales with carry); `s3_yd - c` is fixed.
- P2. `lo_yd` and `hi_yd` are two of the points, and every point lies between them.
- P3. Every ratio in `TESTS` is above 1: in every ratio test the premium ball carried farther.
- P4. With `converts == "yes"`, `course_yd == c` for every ball key; with `"limited"` and not `"yes"`, no number comes back.
- P5. In each printed test, the model flies the range row shorter than its premium row, and `speed_alone` loses distance in every group.
- P6. `ValueError` on each bad input above.
- P7. No function mutates `TESTS`, `OFFSETS` or `LAUNCH`.

## JS port and parity

- `analysis/014-range-ball/export.py` writes `site/range-ball/tests/parity_fixture.json` with three lists:
  - `convert`: `{args, result}` for at least 120 calls covering every group, ball and converts key, carries 30 and 320, whole and fractional carries;
  - `flight`: the `flight_check()` rows;
  - `speed`: `{args, result}` for each group.
  - The args are `{group, carry, ball, converts}` for `convert` and `{group}` for `speed`; each result is the Python return value.
- `site/range-ball/tests/parity.mjs` replays the fixture against the page's JS and exits non-zero on any miss beyond the tolerances in decision 6. The page flies its rows with `site/ball-flight/flight.js`, read only. `tests/test_contract_parity.py` runs it and checks coverage.
- `export.py` also writes `results/published.json` with a `default` entry and a `scenarios` object keyed by case id: every number the page prints on its default screen and on each public scenario's URL state; `results/tests.csv`, one row per `TESTS` entry with its ratio and gap; and `results/flight_check.csv`, the `flight_check()` rows. A number on the page with no row in `results/` or line in SOURCES.md fails the gate.

## The page

`site/range-ball/index.html`, unlisted (no nav link, no sitemap entry, no tools hub card) until the soak check.

URL state:

| Key | Meaning | Default |
|---|---|---|
| `g` | club group: `driver`, `mid`, `wedge` | `mid` |
| `c` | range carry, yd | 165 |
| `b` | ball: `standard`, `limited`, `unsure` | `unsure` |
| `s` | screen converts: `yes`, `no`, `unsure` | `unsure` |
| `m` | `1` shows yards as metres; URL values stay yards | off |

A bad or missing value falls back to its default. Element ids the scenarios use: `answer` (headline and inputs), `strip` (test strip), `ball` (which ball is in the bucket), `why` (launch table, flight check, speed alone), `coach`, `sources`.

What the page must show:

- The headline: the typed carry, the club group, the course band and the test count ("A 165-yard range 7-iron carries about 173 to 177 yards with a premium ball. Two tests, both on camera monitors."). With one number per test it names each source beside its marker.
- The test strip: one marker per ratio test with its source, club, method and shot count where printed; the band between the outer two; the S3 marker apart from the band, labeled as a robot yard gap.
- The wedge group: the warning that tests disagree on direction (S3 longer; S1 and S4 shorter) and on spin (S1 more, S3 half, S4 about 400 rpm less) sits above the band.
- Limited flight (and not "screen converts"): no corrected number; the S5 threshold and the S10 seller claim, named as a seller claim.
- Screen converts "yes": "no correction needed" and the typed carry as the course carry, with S5 to S7; the strip greyed below.
- "What the launch numbers show": per S1 and S2 row, ball speed, launch, spin and printed carry for both balls, and the model's carry labeled MODELED, with the gap between printed and modeled carry shown and the flag on rows over 5 percent.
- Speed alone: the chosen group's S1 premium row flown at 2 percent less ball speed, MODELED.
- A coach card: the club group, the range carry, the band and the one-line caution for the group.
- Sources and assumptions: small tests, one tester or robot each, range ball makes unnamed in three of four tests, carry computed by camera monitors in S1 and S2, S3 at its own club speeds, S8 and S9 unverified and not used, woods and hybrids not covered.
- The page never states one conversion factor as the answer, and never prints a limited flight number.

## Hard checks at the gate

Every check in the evaluator charter, plus: every number on the page traces to SOURCES.md or `results/`; the judge bar of 0.70 on `eval/range-ball/cases.json`; the ball flight lab's tests and parity pass unchanged; no file under `analysis/004-ball-flight-laws/` or `site/ball-flight/` changes.

## Holdout

A second set of reference values and browser scenarios lives in the evaluator's private repo. The builder does not see it. The gate reports it as pass or fail with a count.

## Notes for the conductor

- Lead with the band and its sources. The flight check is the "why", not the headline.
- Read the playbook's c6 lesson before the page: on a phone the headline and the carry input sit above any art.
- Name the source beside each marker, not only in a caption (playbook, tool 011 c7).
