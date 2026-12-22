# Tool 010 source log: how high should I tee my driver, tee height lab

Issue #96. All pages read 2026-12-21. One quote per source document, under 15 words. "Derived" lines are my arithmetic. Page numbers are PDF pages (R22-08 printed numbers match). I downloaded both PDFs and read them with pdftotext.

**R08** = Mase and Myrhum, R22-08 "Effects of Tee Height on Drive Distance" (PDF dated 2021-10-15, 37 pp). https://assets.randa.org/c42c7bf4-dca7-00ea-4f2e-373223f80f76/7b46845a-3e14-409a-a7d5-088f2a4fbb1d/R22-08%20Effects%20of%20Tee%20Height%20on%20Drive%20Distance.pdf
**R07** = R&A and USGA, R22-07 "The effect of impact position on driving distance" (dated Nov 2006, yet cites a 2019 standard). https://rulesworkshops.usga.org/content/dam/usga/pdf/Equipment/R22-07%20The%20effect%20of%20impact%20position%20on%20driving%20distance.pdf

## Read this before modeling
- R08 Tables 5 and 6 are NOT driver-only. Each slope fits four points: own driver (normal, 1 in) and an 11 deg 3-wood (teed, off turf) (pp.19-20). Tee height and club change together.
- Spin rose with a lower tee only in Table 3 (men, Phase I). It fell on average in Tables 5 and 6.
- Ball speed: R08 robot got faster as impact moved down (p.5). R07 robot got slower below center. Unresolved.

## A. R22-08 design and definitions
- **S1** R08 p.4: 13 men and 7 women; 892 metal wood player shots (602 men, 290 women); 492 robot driver shots. GCQuad for players, Science Eye for robot. Distances are simulated from launch data (USGA trajectory model), not measured.
  Quote: "No relationship between men's or women's normal teeing height and driving distance was found."
- **S2** R08 p.12: tee height = ground plane to BOTTOM of ball, inches. Ball radius 0.84 in (p.6). Phase I (9 men): own driver at normal tee (tee length about 2.75 in), red 1.38 in, orange 0.75 in, turf 0. Red and orange are bottom-of-ball heights (Fig. 9).
- **S3** R08 pp.19-20: Phase II (7 men, 7 women): own driver at normal height and on a 1 in step tee; 3-wood teed at player's choice and off turf. 10-12 shots per height. Heights by image analysis (p.10).
- **S4** R08 p.8, Table 1: estimated 2021 US Open tee heights, 9 observations, 0.881 to 1.669 in. Derived: mean 1.30 in (11.696 / 9).
- **S5** R08 pp.28-30, Figs. 24-25: no visible relationship between normal tee height and carry or total, men or women. Read by eye in the report; no statistic given. Attack angle vs distance: inconclusive (p.4).

## B. Player sensitivities per inch of tee LOWERED (positive = value falls)
Columns: men Phase I turf group (n=6, driver incl. turf) / men Phase I no-turf (n=3, driver only) / men Phase II (n=7, mixed clubs) / women Phase II (8 sessions, 7 players, mixed clubs).
- **S6** Sources: R08 Table 3 p.17 (first two), Table 5 p.21, Table 6 p.25. Averages:

| Per inch lower | T3 turf | T3 no turf | T5 men | T6 women |
|---|---|---|---|---|
| Ball speed, mph | 2.34 (sd 1.57) | -0.728 (0.795) | 1.78 (1.60) | 1.6 (3.1) |
| Club speed, mph | 0.630 (2.41) | -0.021 (0.339) | 0.58 (0.73) | 1.3 (0.8) |
| Attack angle, deg | 1.847 (0.550) | 1.69 (0.171) | 1.78 (0.70) | 1.8 (0.8) |
| Launch angle, deg | 3.02 (0.714) | 2.86 (0.199) | 1.04 (0.97) | 1.7 (1.4) |
| Spin, rpm | -292 (200.9) | -84.8 (214) | 114 (332) | 646 (312) |
| Impact height on face, mm | 4.42 (2.77) | 3.65 (1.87) | 2.2 (1.6) | 1.6 (6.8) |
| Carry, yd | 15.4 (6.75) | 5.94 (1.19) | 12.8 (10.3) | 27.2 (20.0) |
| Total, yd | 6.57 (4.87) | -1.39 (2.13) | 6.2 (6.0) | 13 (20) |
| Descent angle, deg | 5.04 (2.39) | 4.02 (0.741) | 4.2 (4.5) | 8.9 (3.5) |
| Spin/launch ratio, rpm/deg | -282 (131) | -47.3 (21.3) | -43 (49) | 11 (48) |

- Derived, men Phase I all nine (6:3 weighted): ball speed 1.32 mph, attack 1.79 deg, launch 2.97 deg, carry 12.2 yd, total 3.9 yd, impact 4.2 mm (p.13 states 4.2 mm).
- Individual spread is large. Table 6 carry runs 6.2 to 71.1 yd per inch. Total runs -11 to 53.
- p.27: women's total is 14.8 yd per inch without players P3504 and P3891.

## C. R22-08 robot (level attack, 120 mph club speed)
- **S7** R08 p.5: setup about 10 deg launch, about 2500 rpm. Tee lowered 0.2 in steps to 0.6 in below setup; nothing else changed. Robot data: three drivers, two balls, four heights, 12 shots per point.
- **S8** R08 p.5: setup height 1.2 in is ASSUMED (from image analysis), so robot heights are 1.2, 1.0, 0.8, 0.6 in. Setup impact counts as face center; 0.6 in lower = -15 mm (p.13).
- **S9** R08 pp.5-6, Fig. 3: as impact dropped, ball speed rose (then leveled), launch fell (face roll), spin rose (vertical gear effect). No tabulated values.
- **S10** R08 p.4: total distance fell 2 to 13 yd (max-distance height vs lowest). p.7 text says 13-14 yd for the 360 cc control club and 2-4 yd for Club 1; Fig. 5 shows about 14 at the top. Safe wording for the page: 2 to about 14 yd. Some club and ball pairs gained a little from a small drop (p.7, Fig. 4).
- **S11** R08 p.34: robot and player tee heights are different quantities; players adapt. The authors could not link the two data sets.

## D. R22-07 impact position (robot, about 115 mph, driver face 53 mm)
- **S12** R07 p.1: baseline ball speed 167 mph, launch 10.5 deg, spin about 3000 rpm, 1 deg up in the forward tee position. Impacts every 2-3 mm, six shots each.
  Quote: "approximately 2 mm above the geometric centre of the face"
  That is where driver ball speed peaked. p.5: carry peaked just above face center.
- **S13** R07 gives NO table or per-mm loss number. Conclusions (p.5): launch rises up the face; spin falls up the face in most cases away from edges.
- **S14** Graph reads by me, Figs. 1 and 5 (pp.2, 5), driver, about +/-1 mph and +/-3 yd. UNVERIFIED (not stated by the source). Impact 15 mm below center vs center (11.5 vs 26.5 mm above face bottom):
  ball speed: forward about 159 vs 167; intermediate 161 vs 169; neutral 159 vs 168.5 mph.
  carry: forward about 241 vs 267; intermediate 232 vs 263; neutral 184 vs 242 yd.
  Derived: about 8 to 10 mph ball speed lost. Carry loss varies with setup (about 26 to 58 yd).

## E. Equipment limits and rule of thumb
- **S15** R&A Rules of Equipment, Part 6, Rule 6.1: tee length max 4 in (101.6 mm). https://www.randa.org/roe/the-rules-of-equipment/part-6-devices-and-other-equipment . Edition date not shown on the page text I read. The usga.org copy returned 403.
  Quote: "be longer than 4 inches (101.6 mm)"
  This limits the whole tee, not the height above ground.
- **S16** Same Rules, Part 2: clubhead sole to crown max 2.8 in (71.12 mm); volume max 460 cc plus 10 cc tolerance. https://www.randa.org/roe/the-rules-of-equipment/part-2-conformance-of-clubs
- **S17** Face height: R07 p.1 test driver 53 mm; R08 p.6 says "about" 2 in at face center for 2021 drivers. A market-wide typical value or range from maker specs: UNVERIFIED.
- **S18** RULE OF THUMB, not research: GOLF.com, half the ball above the crown with the club soled; Top 100 Teachers poll, about 1.5 in driver tee height. Page date 2020-11-21. https://golf.com/instruction/driving/tee-ball-up-correct-height
  Quote: "half the ball “peeks” above the crown after you sole the club"
  The article does not say how the 1.5 in is measured (tee length or height above ground): UNVERIFIED.

## Gaps
- No source gives an optimal tee height in inches by player. R08 found none.
- R08 has no error bars on group averages beyond standard deviation; samples are small and elite (college and pro-level players).
- R08 p.6 geometry: level swing off turf hits 0.16 in below center (2 in face, 0.84 in ball radius). It ignores sole clearance, lie and dynamic loft.

## Model hook (site/ball-flight/flight.js)
Mapping only, no new numbers. Tee height is not a model input today; the lab would translate it into these delivery fields.
- `strikeUp` (metric `strike_up_mm`): the direct hook. Drives roll (loft change), vertical gear effect (spin) and the smash strike factor. Check `domain.strike_up_mm` in model.json.
- `attack` (metric `attack_deg`): Tables 3, 5, 6 give a per-inch slope (5 and 6 mix clubs). `loftForAttack` makes loft follow attack (MODELED).
- `clubSpeed`: small per-inch slope in the same tables.
- Caution: the header describes smash loss as distance from face center squared, symmetric. R07 puts the peak above center and R08's robot gained speed low on the face. Compare before relying on it.
