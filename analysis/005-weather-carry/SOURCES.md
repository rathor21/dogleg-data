# Tool 005 source log: weather and altitude carry adjuster

Issue #74. All pages read 2026-12-20. Quotes are under 15 words. "Derived" lines are my arithmetic (Python, 2026-12-20), not a source claim.
Rule: the density physics (Part A) is sourced before the model uses it. Part B is validation targets only.

## A. Air physics (primary sources)

### A1. Density of moist air
- **S1** CIPM-2007 equation of state. rho = p*Ma/(Z*R*T) * (1 - xv*(1 - Mv/Ma)); p Pa, T K, xv = water vapor mole fraction, Z = compressibility.
  Picard, Davis, Glaser, Fujii, Metrologia 45 (2008) 149-155. https://www.nist.gov/system/files/documents/calibrations/CIPM-2007.pdf
  Quote: "The density of moist air is evaluated using an equation of state"
  Note: Z is within about 1e-3 of 1 near ambient; the golf model can take Z = 1 (derived judgment, not sourced; error is far below golf-data scatter).
- **S2** Same paper: Ma = 28.96546e-3 kg/mol (dry air, xCO2 = 0.0004); Mv = 18.01528e-3 kg/mol; 1 - Mv/Ma = 0.3780.
- **S3** Same paper: xv = h * f * psv(t) / p, with h relative humidity 0..1 and enhancement factor f = 1.00062 + 3.14e-8 Pa^-1 * p + 5.6e-7 K^-2 * t^2 (t in C).
- **S4** Same paper: psv = 1 Pa * exp(A*T^2 + B*T + C + D/T); A = 1.2378847e-5 K^-2, B = -1.9121316e-2 K^-1, C = 33.93711047, D = -6.3431645e3 K.
  Quote: "The equations and their constants are unchanged from the CIPM-81/91 equation"
  Valid range is stated in the paper's Appendix A (not logged here; check before using outside 15-35 C).
- **S5** Molar gas constant R = 8.314462618 J/(mol K), exact (2022 CODATA). https://physics.nist.gov/cgi-bin/cuu/Value?r
  Quote: "Source: 2022 CODATA" (page lists the value as exact). S1 itself used 8.314472 (CODATA 2006); the difference is 1e-6 relative.
- **S5d** Derived from S2+S5: R_dry = R/Ma = 287.047 J/(kg K); R_vapor = R/Mv = 461.523 J/(kg K).
- **S6** Cross-check, NASA Glenn: equation of state r = p / [.2869 * (T + 273.1)], p in kPa, r in kg/m^3 (so R_dry = 286.9 J/(kg K), rounded). https://www.grc.nasa.gov/www/k-12/airplane/atmosmet.html
  Quote: "temperature decreases linearly and the pressure decreases exponentially" (troposphere).
- **S6d** Derived check with S1-S5, Z = 1: dry air at 101325 Pa, 15 C gives 1.2250 kg/m^3; dry at 70 F (21.11 C) gives 1.1996; 70 F at 50% RH gives 1.1940. So the repo's MODELED 1.194 equals sea level, 70 F, about 50% humidity, 101325 Pa.
- **S6e** Derived: moving from dry to 100% humidity lowers density 0.5% at 50 F, 0.9% at 70 F, 1.8% at 90 F (Buck 1996 psv, Z = 1; Buck is S24 below).
  Status: derived from S1-S4, not independently sourced. Humid air is less dense because water vapor (18.0) is lighter than air (29.0).

### A2. Standard atmosphere and pressure inputs
- **S7** NASA Glenn troposphere fit: T = 15.04 - 0.00649*h (C, h in m); p = 101.29 * [(T + 273.1)/288.08]^5.256 (kPa). Valid 0-11,000 m. https://www.grc.nasa.gov/www/k-12/airplane/atmosmet.html
  Quote: "In the troposphere, the temperature decreases linearly and the pressure decreases exponentially."
  Status: a curve fit, slightly different from ICAO (6.49 vs 6.5 K/km). Use S8-S9 for the model.
- **S8** NWS station pressure from altimeter setting: Pstn = Pa * ((288 - 0.0065*hm)/288)^5.2561; hm = 0.3048*h_ft; Pa in inHg. https://www.weather.gov/media/epz/wxcalc/stationPressure.pdf
  Quote: "station elevation must be converted to meters (m)" (page is a PDF; this is its own wording).
  Gives lapse rate 0.0065 K/m and exponent 5.2561 (rounded 288 K base).
- **S9** NWS pressure altitude: h_alt(ft) = [1 - (Pstn/1013.25)^0.190284] * 145366.45; Pstn in mb. https://www.weather.gov/media/epz/wxcalc/pressureAltitude.pdf
  Quote: "the station pressure must be in units of millibars (mb)".
  Inverts to the standard-atmosphere pressure at a given altitude.
- **S10** ICAO / ISA / US Standard Atmosphere 1976 base values: sea level 101325 Pa (29.92126 inHg), 288.15 K, lapse rate 6.5 K/km below 11 km. Seen only via a search summary quoting secondary pages (Wikipedia barometric-formula page); the primary report is NOAA-S/T 76-1562, https://ntrs.nasa.gov/citations/19770009539 (fetched, 18 MB scan, no text layer, so I could not read the constants from it). Mark: **UNVERIFIED in primary text**; S7-S9 agree with it to rounding.
- **S10d** Derived: barometric exponent g*Ma/(R*L) = 5.2559 (g = 9.80665); p(1524 m = 5,000 ft) = 84,307 Pa, density ratio 0.862 vs sea level at standard T. Titleist (S19) says "about 14% lower" at 5,000 ft, which agrees.
- **User input trap**: weather apps and airport METARs report sea-level-corrected pressure (altimeter setting). The air at the course has station pressure, which S8 derives from it and the elevation. Using the sea-level value at altitude would erase the altitude effect. The tool must take elevation plus one of: station pressure, or altimeter setting. If no pressure is given, use S10 standard pressure at the elevation (assumes a standard weather day; real pressure varies about +/-3%, derived judgment).

- **S24** Buck (1996) update of Buck (1981), saturation vapor pressure over water: e_w = 6.1121 * exp[(18.678 - t/234.5) * t/(257.14 + t)], hPa, t in C. https://www.eol.ucar.edu/data-software/conventions-and-standards/water-vapor-pressure-formulations
  Quote: "Updated equation from Buck (1981)". Simpler than S4; use either, S4 is the metrology reference.

### A3. Viscosity
- **S11** Sutherland's law, NASA Glenn: mu = mu0*(T/T0)^1.5 * (T0 + 198.72)/(T + 198.72); mu0 = 3.62e-7 lbf s/ft^2, T0 = 518.7 R. https://www.nasa.gov/aeronautics/aeronautics-stem/bga/air-viscosity
  Quote: "reference values given at standard conditions (i.e. sea level)".
  Derived to SI: S = 198.72 R = 110.4 K; mu0 = 1.7333e-5 Pa s at T0 = 288.17 K.
- **S12** Same law, SI form mu = b*T^1.5/(T + S), b = 1.458e-6 kg/(m s K^0.5), S = 110.4 K (CFD-Online wiki, citing Sutherland 1893; Cambridge course notes same). Secondary. https://ftp.cfd-online.com/Wiki/Sutherland_law
  S = 110.4 K also appears in an errata note bundled with the 1976 Standard Atmosphere scan (S10). Cross-checks S11.
- Repo's MODELED mu (about 1.84e-5 Pa s) is not S11 at 70 F; S11 gives about 1.82e-5 at 21 C (derived). Viscosity only matters below about 81 mph (data.py comment), so this is minor.

## B. Golf effects (validation targets; all secondary or manufacturer blog, none peer-reviewed)

### B1. Temperature
- **S13** TrackMan blog "Morning vs Afternoon": 9-iron, 55 F at 6:30 am vs 95 F at 3:30 pm. Value: 7 yards of carry difference (carry numbers are in a chart image, not in text). https://www.trackman.com/blog/morning-vs-afternoon-numbers
  Quote: "7 yards of difference is nearly half a club"
  Derived: 7 yd over 40 F = 1.75 yd per 10 F for a 9-iron. Ball speed and club carry not stated in text.
- **S14** Foresight Sports blog, 2020-11-25: about 2 yards per 10 degrees (scale unstated), 250-yard drive, about 150 mph. https://www.foresightsports.com/blogs/golf-tips/how-altitude-affects-golf-ball-distance
  Quote: "lose around two yards on each drive for every 10 degree decrease"
  Same page: ball "carries around 10% farther" at altitude, and suggests a 6-10% adjustment, with no data behind it. No per-1,000-ft figure.
- **S15** GOLF.com 2018-12 (A. Rice, TrackMan, ball speed 155 mph): "about two yards per 10 degrees of temperature"; example 250 yd at 70 F becomes 254 at 90 F and 246 at 50 F. https://golf.com/instruction/heat-altitude-affect-golf-ball-distance/
  Quote: "capping out at about two yards per 10 degrees"
- **S16** GOLF.com 2019-06-24 (same author, year-long TrackMan study): 2.5 yards per 10-degree change, driver, 155 mph, optimal launch. https://golf.com/instruction/weather-conditions-effect-golf-ball/
  Quote not captured; value read from fetch summary.
- **S17** Arccos blog, 2022-01-19: "just over one yard" longer per 10-degree rise, average player; roughly 5 yd from 40 F to just under 80 F. Data source and club mix not named. https://www.arccosgolf.com/blogs/community/weather-or-not-prepare-for-course-conditions
  Quote: "a player will hit the ball an average just over one yard longer"
- **S17b** Titleist rule (search summary only, page 403): 1.5% loss per 20 F drop, air temperature alone; about 3 yd on 200 yd between 50 F and 70 F. UNVERIFIED (https://www.titleist.com/learning-lab/performance/temperature-and-golf-ball-performance, HTTP 403).

### B2. Altitude
- **S18** GOLF.com 2018 (S15 page): "an extra 2.5 yards per 1,000 feet of altitude", driver.
- **S18b** GOLF.com 2019 (S16 page): 4.5 extra yards of carry per 1,000 ft of elevation gain, driver, 155 mph, optimal launch.
- **S19** Titleist blog, "The Effect of Altitude on Golf Ball Performance": multiply elevation in ft by .00116 for the percent gain (5,000 ft gives 5.8%); air about 14% less dense at 5,000 ft. https://www.titleist.com/teamtitleist/gb/b/weblog/posts/the-effect-of-altitude-on-golf-ball-performance
  Read via search summaries only; the page itself returned HTTP 403. Value matches the issue's UNVERIFIED item, so it is now **partly confirmed (secondary summary), not read on the page**.
  Interpretation: 0.00116 per ft = 1.16% per 1,000 ft (about 2.9 yd on 250 yd; 2.3 yd on 200 yd). One summary notes a Titleist Learning Lab page garbles it as "a tenth of a percent per foot".
- **S20** MyGolfSpy chart (secondary, via search summary): 1.2% per 1,000 ft; says some cite 2% and call that too strong. https://mygolfspy.com/news-opinion/instruction/golf-distance-chart-for-altitude-how-to-adjust-your-yardages/ Not fetched.

### B3. Humidity
- **S21** GOLF.com 2018 (S15 page), Rice TrackMan study: humidity had "almost no effect on carry". Consistent with S6d/S6e (a few percent at most in density; carry effect smaller still). No peer-reviewed measurement found.

### B4. TrackMan normalization
- **S22** TrackMan blog "Normalization feature explained": default normalization is 77 F and sea level (0 ft). Humidity and pressure not stated. https://www.trackman.com/blog/normalization-feature-explained
  Quote: "Default values are 77°F and sea level (0 feet altitude)."
  Confirms the issue's UNVERIFIED item. Implication: TrackMan carry numbers are reported at 77 F, not 70 F; the model's baseline (70 F) differs from TrackMan's, so compare deltas, not absolutes.

### B5. Ball temperature (separate from air density)
- **S23** Golf Monthly, Foresight QuadMAX, 3 balls, ball conditioned at 5 C, 17 C, 50 C. Carry (as reported): 7-iron Chrome Tour X 179.3 yd room vs 170.2 cold; Q-Star Tour 179.9 vs 173.9; TruFeel +0.9 cold. Driver Q-Star Tour 283.5 room, 273.5 cold, 279.6 hot. https://golfmonthly.com/features/how-does-temperature-affect-golf-ball-performance
  Quote: "The summer heat won't buy you extra yards."
  Setting (indoor/outdoor, air temp) not stated, so ball temperature is plausibly separable here, but it is one lab, a few shots, and ball-dependent (one ball showed no cold loss). Wedge spin also changed (e.g. 4,466 rpm cold vs 8,791 hot, TruFeel).
- No USGA or peer-reviewed COR-vs-temperature figure found. Frank Thomas "2 yards per 10 degrees" appears in a search summary only. UNVERIFIED.
- Separability: yes in principle (COR/ball speed vs air density), but field data (S13-S17) mix both, because a ball sitting in a cold or hot ambient also takes the air temperature. Treat the field yards-per-10-F as air plus ball combined; v1 should model air density only and show the field range as the validation band, labeled as such.

## Conflicts (log both, do not resolve)
1. Carry per 10 F: about 1.0+ yd (S17 Arccos) / 1.75 yd, 9-iron (S13 derived) / about 2 yd (S14 Foresight, S15) / 2.5 yd (S16) / Titleist 1.5% per 20 F, about 1.5 yd per 10 F at 200 yd (S17b, unverified). Differences in club, ball speed, and whether ball temperature is included.
2. Altitude per 1,000 ft: 2.5 yd (S18, 2018) vs 4.5 yd (S18b, 2019), same author, both driver and about 155 mph. Percent forms: Titleist 1.16% (S19), MyGolfSpy 1.2% (S20), Foresight 10% total at "high altitude" (S14, unsupported). On a 250 yd drive 1.16% is 2.9 yd per 1,000 ft, near S18 and well below S18b.
3. Baseline temperature: TrackMan normalizes to 77 F (S22); repo model baseline 70 F.
4. The 1.194 kg/m^3 repo density is 70 F at about 50% humidity (S6d); a dry-air 70 F baseline gives 1.1996. Neither is sourced as "standard"; state which humidity the tool assumes.

## UNVERIFIED
- Titleist altitude coefficient 0.00116: seen via search summaries only, page 403.
- Titleist temperature rule (1.5% per 20 F): same.
- US Standard Atmosphere 1976 / ICAO constants (101325 Pa, 288.15 K, 6.5 K/km): secondary only; the primary scan has no text layer. S7-S9 (NASA, NWS) match.
- Z compressibility range and the CIPM-2007 validity range of S4 (not read).
- Any USGA or peer-reviewed ball temperature (COR) effect.
- Any peer-reviewed or maker-measured humidity effect on carry (only S21 anecdote).
- FlightScope data: none found. Wind: out of scope, not searched.
