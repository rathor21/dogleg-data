# 005 spec: Weather and altitude carry adjuster

Issue #74. Source log: [SOURCES.md](SOURCES.md) (S1 to S24, read 2026-12-20). Model reuse: the 004 ball flight model (`analysis/004-ball-flight-laws/`).

## The question

"How far will my ball carry today?" A golfer or coach enters the day's temperature, the course elevation and, if known, humidity and pressure. The tool returns each club's carry under those conditions next to its carry on a standard day, and the change in yards.

Search phrasings it answers (from #74): "golf ball distance altitude calculator", "does altitude affect golf ball distance", "how much shorter does a golf ball go in cold weather".

## Who uses it, on what device

- A coach at the range on a phone, on a cold morning, showing a student why the 150 club changed. One-handed, arm's length.
- A coach or player on a laptop the night before a trip to an elevated course, building a yardage card.
- A golfer from search on a phone, once, with only the temperature and the course elevation known.

## Inputs

| Input | Unit and range | Default | Notes |
|---|---|---|---|
| Air temperature | F (C toggle), 20 to 110 F | 70 F | |
| Course elevation | ft (m toggle), -100 to 10,000 ft | 0 ft | |
| Relative humidity | 0 to 100% | 50% | Optional. Small effect (S6e, S21) |
| Pressure | Station pressure, or altimeter setting from a weather app | none | Optional. With none, the tool uses standard pressure at the elevation (S10, S10d). An altimeter setting converts to station pressure with S8. Label the trap: a weather app's sea-level pressure alone erases the altitude effect |
| Player | PGA, LPGA, amateur (004 presets) | amateur | |
| Club speed override | mph per club, optional | preset | Lets a coach match a student |

## Outputs

- Per club (driver through PW, the 004 club list): carry on the standard day, carry today, change in yards and percent.
- A headline for the selected club: "Your 7-iron carries 6 yd shorter today", plus "plays like" in club terms when the change reaches half a gap.
- Air density today and its ratio to standard, with the inputs that set it.
- A printable yardage card (the table, conditions, date).
- A share URL carrying every input, like the lab's query string.

## The model

1. **Air density** from the CIPM-2007 equation of state (S1 to S5) with Z = 1: rho = p * Ma / (R * T) * (1 - 0.3780 * xv), xv = h * f * psv / p. Ma, Mv, R from S2 and S5. psv from S4 (the builder may use Buck S24 if the parity check stays inside tolerance; record which).
2. **Pressure** at the course: station pressure if given; altimeter setting converted with S8; else the barometric formula with S10 base values (101325 Pa, 288.15 K, 0.0065 K/m) and exponent g*Ma/(R*L) = 5.2559 (S10d). The temperature the user enters is the air temperature; the lapse rate only sets standard pressure.
3. **Viscosity** from Sutherland's law (S11, S12: b = 1.458e-6, S = 110.4 K).
4. **Flight**: pass `Air(density, viscosity)` to the 004 `flight.simulate`. Launch conditions stay those of the 004 preset; weather changes the air, not the swing.
5. **Standard day**: sea level, 70 F, 50% humidity, 101325 Pa. This reproduces the 004 model's MODELED 1.194 kg/m^3 (S6d: 1.1940). State on the page that TrackMan normalizes to 77 F and sea level (S22), so its numbers differ from ours at baseline; deltas compare, absolutes do not.
6. **Out of scope for v1**: ball temperature (S23 is one lab test, ball-dependent, no USGA or peer-reviewed figure), wind (not sourced), roll-out changes on firm or wet ground.

### Code changes this implies

- Python: a new `analysis/005-weather-carry/air.py` (density, pressure, viscosity) with tests, and an export of the per-club table for reference values. No edit to 004 files except what the parity check needs.
- JS: `site/ball-flight/flight.js` reads `AIR_DENSITY` and `AIR_VISCOSITY` once at load. The builder makes air a per-call parameter with the 004 values as default, so the lab's output does not change (the lab's tests and parity must still pass), or wraps the model in a new instance per air.

## Reference values

Derived by the conductor on 2026-12-20 from S1 to S5 with Z = 1 (checks of the researcher's arithmetic):

| Case | Value |
|---|---|
| Dry air, 101325 Pa, 15 C | 1.2250 kg/m^3 |
| Dry air, 101325 Pa, 70 F | 1.1996 kg/m^3 |
| 50% RH, 101325 Pa, 70 F (standard day) | 1.1940 kg/m^3 |
| Standard pressure at 5,000 ft | 84,307 Pa; density ratio 0.862 at standard temperature (Titleist "about 14% lower", S19) |
| 40 F vs 70 F, sea level, 50% RH | density ratio 1.063 |
| 95 F vs 70 F, sea level, 50% RH | density ratio 0.949 |

Model carries from a first run of the 004 model with this air (conductor, 2026-12-20; not a contract, the evaluator sets those):

| Club, player | Ball speed | Carry, standard day | Per 10 F (60 to 80 F) | Per 1,000 ft | 5,000 ft |
|---|---|---|---|---|---|
| Driver, PGA | 170 mph | 282.6 yd | +1.04 yd | +2.77 yd | +4.2% |
| Driver, amateur | 137 mph | 212.9 yd | +0.87 yd | +1.95 yd | +3.8% |
| 7-iron, amateur | 105 mph | 141.3 yd | +1.15 yd | +2.18 yd | +7.3% |
| 9-iron, PGA | 113 mph | 146.3 yd | +1.50 yd | +2.82 yd | +9.6% |

### Field bands to show beside the model (all secondary, logged as conflicts in SOURCES.md)

- Per 10 F: just over 1 yd (Arccos, S17); 1.75 yd, 9-iron (TrackMan, S13 derived); about 2 yd, driver (Foresight S14, Rice S15); 2.5 yd, driver (Rice S16).
- Per 1,000 ft: 1.16% (Titleist S19, unverified on page); 1.2% (MyGolfSpy S20); 2.5 yd (S18); 4.5 yd (S18b).

The model's temperature effect sits at the low end of the field band. Field figures mix air density with ball temperature (S23), which v1 leaves out. The page says so in one sentence and shows the band. The 9-iron at 1.50 yd per 10 F is close to TrackMan's 1.75 for the same club. The driver altitude effect (2.77 yd per 1,000 ft, about 1.0%) sits between S18 and Titleist's 1.16%, and well under S18b.

## Page outline

URL `site/weather-carry/` (unlisted until promotion: no nav link, no sitemap entry).

1. Title and one-line answer: "How far your ball carries today".
2. Conditions panel: temperature and elevation first (large steppers, thumb sized), then a "More" row for humidity, pressure, player and club speed.
3. Headline result for the selected club, with standard-day carry, today's carry and the change.
4. Club table: every club, standard vs today vs change. Print button for the yardage card.
5. Side profile: the selected club's flight on a standard day and today, overlaid, reusing the lab's side view drawing.
6. "Why": air density in one paragraph and one figure (carry change vs temperature and vs elevation for the selected club, field band shaded).
7. Sources and assumptions: what the model includes and leaves out (ball temperature, wind, roll), the 77 F TrackMan note, the pressure trap, links to S-numbers.

## Done, as a coach sees it

- On a phone at 40 F and sea level, I see my student's 7-iron carry drop and the yards, without scrolling past the first screen.
- I set 5,000 ft and every club in the table moves the right way, and the driver gains less in percent than the wedges, as the model says.
- I paste a weather app's pressure and the page asks whether it is the sea-level (altimeter) reading, so the altitude effect survives.
- I print a yardage card with the conditions on it.
- Every number on the page traces to SOURCES.md or to the model, and the page says which effects it leaves out.
- The lab (`site/ball-flight/`) works and scores as before.

## Open questions for the evaluator's contract

- Tolerance for JS-to-Python parity on carry under non-standard air (the lab's parity tolerance is the starting point).
- Whether the field bands enter the contract as a check (model inside the band) or only as disclosure. The conductor's run puts driver temperature at the band's low edge; a check against "1 to 2.5 yd per 10 F" would pass for the PGA driver and fail for the amateur driver at 0.87.
