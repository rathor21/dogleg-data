# 005 done contract: weather and altitude carry adjuster

Issue #74. Written by the evaluator on 2026-12-20 from [SPEC.md](SPEC.md) and [SOURCES.md](SOURCES.md). The gate checks the build against this file, the public tests in `tests/`, the browser scenarios in `eval/weather-carry/cases.json`, the rubric in `eval/weather-carry/rubric.md`, and a holdout set the builder does not see.

## Interface the tests import

The tests in `tests/` put this folder and `analysis/004-ball-flight-laws/` on `sys.path`, then import two modules.

`air.py`

| Name | Signature | Returns |
|---|---|---|
| `saturation_vapor_pressure` | `(temp_k)` | Pa, S4 (or Buck S24; record which in NOTES.md) |
| `density` | `(temp_c, pressure_pa, rh)` | kg/m^3, CIPM-2007 with Z = 1 (S1 to S5); `rh` from 0 to 1 |
| `standard_pressure` | `(elev_m)` | Pa, barometric formula with S10 base values and the S10d exponent |
| `station_pressure_from_altimeter` | `(altimeter_inhg, elev_ft)` | inHg, S8 |
| `viscosity` | `(temp_k)` | Pa s, Sutherland with b = 1.458e-6, S = 110.4 K (S12) |
| `conditions` | `(temp_f, elev_ft, rh=0.5, station_pa=None, altimeter_inhg=None)` | a 004 `flight.Air`. Station pressure wins over altimeter; with neither, standard pressure at the elevation |
| `STANDARD_DAY` | constant | `conditions(70, 0)`: 70 F, sea level, 50% RH, 101325 Pa |

`conditions` raises `ValueError` for temperature outside 20 to 110 F, elevation outside -100 to 10,000 ft, `rh` outside 0 to 1, a pressure that is not finite and positive, or both pressures given.

`carry.py`

| Name | Signature | Returns |
|---|---|---|
| `club_table` | `(player, temp_f, elev_ft, rh=0.5, station_pa=None, altimeter_inhg=None, club_speeds=None)` | one dict per club in `presets.CLUBS` order, keys `club`, `standard_yd`, `today_yd`, `change_yd`, `change_pct` |

`standard_yd` flies the 004 preset through `STANDARD_DAY`; `today_yd` flies the same launch through `conditions(...)`. Launch conditions come from the 004 preset and do not change with the weather. `club_speeds` maps a club to a club speed override in mph (004 `presets.scale_speed`).

## Reference values

Tolerances cover rounding in the source and the choice of S4 or S24 for vapor pressure.

| Id | Quantity | Value | Tolerance | Source |
|---|---|---|---|---|
| R1 | Density, dry, 101325 Pa, 15 C | 1.2250 kg/m^3 | 0.0005 | S6d (S1 to S5) |
| R2 | Density, dry, 101325 Pa, 70 F | 1.1996 kg/m^3 | 0.0005 | S6d |
| R3 | Density, standard day | 1.1940 kg/m^3 | 0.0005 | S6d; equals 004 `data.AIR_DENSITY_KG_M3` within 0.001 |
| R4 | Standard pressure, 1524 m (5,000 ft) | 84,307 Pa | 20 Pa | S10d |
| R5 | Density ratio, 5,000 ft vs sea level, both at ISA temperature (15 C and 5.09 C), dry | 0.862 | 0.002 | S10d; Titleist "about 14% lower", S19 |
| R6 | Density ratio, 5,000 ft vs sea level, same air temperature (70 F, 50% RH) | 0.832 | 0.002 | S10d pressure ratio. This is what the tool uses: the user's temperature is the air temperature (SPEC model step 2) |
| R7 | Density ratio, 40 F vs 70 F, sea level, 50% RH | 1.063 | 0.001 | SPEC reference table (S1 to S5) |
| R8 | Density ratio, 95 F vs 70 F, sea level, 50% RH | 0.949 | 0.001 | SPEC reference table (S1 to S5) |
| R9 | Station pressure, altimeter 29.92 inHg at 5,000 ft | 24.892 inHg | 0.002 | S8 |
| R10 | Viscosity at 288.15 K | 1.7894e-5 Pa s | 1e-8 | S12 |

Model values (the 004 model fed this air; tolerance 0.3 yd on carries, 0.1 yd on the per-10 F rate, 0.15 yd on the per-1,000 ft rate, 0.3 points on percent):

| Id | Club, player | Standard-day carry | Per 10 F (60 to 80 F, sea level) | Per 1,000 ft (70 F) | Change at 5,000 ft |
|---|---|---|---|---|---|
| M1 | Driver, PGA | 282.6 yd | +1.04 yd | +2.77 yd | +4.2% |
| M2 | Driver, amateur | 212.9 yd | +0.87 yd | +1.95 yd | +3.8% |
| M3 | 7-iron, amateur | 141.3 yd | +1.15 yd | +2.18 yd | +7.3% |
| M4 | 9-iron, PGA | 146.3 yd | +1.50 yd | +2.82 yd | +9.6% |

## Model properties

- P1. At standard-day inputs, `change_yd` is 0 for every club and player.
- P2. `standard_yd` sits within 1.0 yd of the 004 `presets.fly` carry for every club and player (the viscosity moves from 1.84e-5 to 1.82e-5).
- P3. Carry rises from 40 F to 70 F to 95 F, and from 0 to 5,000 ft, for every club and player.
- P4. Humidity from 0 to 100% at 70 F and sea level raises carry, by less than 1.5 yd, for every club (PGA). The model gives 0.6 to 1.0 yd.
- P5. For PGA and amateur, the driver's percent gain at 5,000 ft is smaller than the pitching wedge's.
- P6. The pressure trap: altimeter 29.92 inHg at 5,000 ft gives a density within 0.2% of the no-pressure path. Passing 101325 Pa as station pressure at 5,000 ft (the trap) gives at least 15% more density.
- P7. `conditions` raises `ValueError` on each bad input listed above.

## Field bands: disclosure, not a check

The field figures (S13 to S20) are secondary, disagree with each other, and mix ball temperature into air temperature. The model's amateur driver (0.87 yd per 10 F) sits below their 1 to 2.5 yd band, by physics the page states. So the gate checks the bands as disclosure: the page shows them beside the model, labeled as field figures that include ball temperature, with S-numbers. The gate does not require the model inside the band.

## JS port and parity

- `site/ball-flight/flight.js` takes air per call, defaulting to the 004 values. The lab's tests and parity check (`analysis/004-ball-flight-laws/tests/`, `site/ball-flight/tests/`) pass unchanged, and the lab's output does not change.
- The page's JS air module matches `air.py` within 1e-6 relative on density, pressure and viscosity, and the page's carries match `carry.club_table` within 0.01 yd (the lab's trajectory tolerance), on a grid of at least 3 players x 12 clubs x 6 conditions that covers both pressure inputs and the range edges.
- The builder adds `analysis/005-weather-carry/export.py`, which writes the grid to `site/weather-carry/tests/parity_fixture.json`, and `site/weather-carry/tests/parity.mjs`, which replays it and exits non-zero on any miss. `tests/test_contract_parity.py` runs it.

## The page

`site/weather-carry/index.html`, unlisted (no nav link, no sitemap entry) until the day-later check.

URL state, so every scenario and every share link is reproducible:

| Key | Meaning | Default |
|---|---|---|
| `t` | air temperature, F | 70 |
| `e` | elevation, ft | 0 |
| `h` | relative humidity, % | 50 |
| `ps` | station pressure, inHg | none |
| `al` | altimeter setting, inHg | none |
| `p` | player: `pga`, `lpga`, `amateur` | `amateur` |
| `c` | selected club, 004 club key | `7i` |
| `cs` | club speed override for the selected club, mph | preset |
| `u` | units: `us` or `metric` (display only; the keys stay in US units) | `us` |
| `more` | `1` opens the "More" row | closed |

Element ids the browser scenarios use: `why` on the "Why" section (`scrollTo:#why`). The cases name their page with a `page` key (`weather-carry/`); the runner generalization in `eval/lab/run.mjs` reads it.

Pressure: an entry the user marks "from a weather app" is an altimeter setting. The page names the trap in one line beside the pressure input.

## Hard checks that apply at the gate

Every check in the evaluator charter, plus: every number on the page traces to SOURCES.md or to `carry.club_table`; the page says which effects it leaves out (ball temperature, wind, roll) and that TrackMan normalizes to 77 F (S22); the yardage card prints with the conditions and the date; the judge bar of 0.70 on `eval/weather-carry/cases.json`.

## Holdout

A second set of reference values and browser scenarios lives in the evaluator's private repo. The builder does not see it. The gate reports it as pass or fail with a count.

## Notes for the conductor

- SPEC.md's reference row "density ratio 0.862 at standard temperature" at 5,000 ft holds only when the air at altitude is also colder by the ISA lapse rate (R5). At the same air temperature the ratio is 0.832 (R6), which is what the tool computes. The page should not quote 14% as the tool's own effect.
- SOURCES.md S11 lists mu0 = 3.62e-7 lbf s/ft^2 (1.733e-5 Pa s), which disagrees with S12 (1.789e-5 at 288 K) by 3%. The contract uses S12. Viscosity moves carry by under 0.5 yd above 81 mph.
