# Tool 011 source log: smash factor check

Issue #97. All pages read 2026-12-21. One quote per source document, under 15 words; later entries from the same document point back to it. "Derived" lines are my arithmetic. PDFs read with pdftotext.

## Read this before modeling
- **TrackMan's amateur smash is not its ball speed divided by its club speed.** Average male golfer: 133 / 94 = 1.415 against a published 1.44 (S1-S3). Do not derive one column from another.
- **Combine numbers are averages of unknown samples, not targets.** The pages give no sample size, date range, radar model or setting. Page date 2024-09-23.
- **Optimizer values are model outputs**, not measurements (S4).
- **Monitors measure club speed at different points** (S7). Radar (TrackMan) and camera smash values need not match. S8 and S9 show gaps and odd values.
- **No good iron or wedge smash by handicap exists** in anything I found. Do not interpolate one from driver data.
- **The model's strike loss differs from the R&A robot data** (S19, S20). `SMASH_LOSS_PER_MM2 = 0.0002` is MODELED, symmetric and quadratic. A modern 457 cc driver lost far less at 25 mm toe, and more on the heel than the toe.
- **Say "239 µs plus 18 µs tolerance", not "COR 0.830 = 239 µs".** R&A equates 239 µs with COR 0.822 (S14). The 0.830 figure is 0.822 plus 0.008.
- A higher smash is not always better with lofted clubs; the TrackMan page in S1 carries that caveat.

## A. TrackMan amateur and Tour data

**S1. Driver smash factor by handicap, TrackMan Combine averages.** Unit: ratio.
- Men: scratch or better 1.49; 5 HCP 1.45; 10 HCP 1.45; average golfer (14.5) 1.44; bogey 1.43.
- Women: scratch or better 1.46; 5 HCP 1.45; 10 HCP 1.44; 15 HCP 1.41.
- Tour: PGA driver 1.49, 6 iron 1.39. LPGA driver 1.49, 6 iron 1.41.
- Stated guides: driver near 1.50; pitching wedge near 1.25. Loft up, smash down.
- URL: https://www.trackman.com/blog/golf/smash-factor (same text at https://www.trackman.com/blog/smash-factor). Read 2026-12-21.
- Quote: "A PW should have a Smash Factor near 1.25."

**S2. Driver club speed by handicap, TrackMan Combine.** Unit: mph.
- Men: 110 / 101 / 95 / 94 / 92 (scratch, 5, 10, 14.5, bogey).
- Women: 90 / 87 / 83 / 79 (scratch, 5, 10, 15).
- Tour: PGA driver 115, 6 iron 94. LPGA driver 96, 6 iron 80.
- URL: https://www.trackman.com/blog/what-is-club-speed. Read 2026-12-21.
- Quote: "The linear speed of the club head’s geometric center just prior"

**S3. Driver ball speed by handicap, TrackMan Combine.** Unit: mph.
- Men: 161 / 147 / 138 / 133 / 131. Women: 131 / 125 / 119 / 111. Same handicap order as S2.
- Tour: PGA driver 171, LPGA driver 143.
- Derived ball/club ratios: men 1.464, 1.455, 1.453, 1.415, 1.424. Women 1.456, 1.437, 1.434, 1.405.
- URL: https://www.trackman.com/blog/ball-speed. Read 2026-12-21.
- Quote: "increase your driver distance by up to 2 yards"

**S4. TrackMan Optimizer default speeds (MODEL OUTPUT).** Unit: mph. Pages of S2 and S3.
- Driver 94 club, 137 ball (0 deg attack, optimised carry). 6 iron 80 and 110. PW 72 and 86.
- Derived smash: 1.457, 1.375, 1.194.

**S5. PGA Tour smash by club, TrackMan 2023 averages.** Unit: ratio (club mph / ball mph).

| Club | Smash | Club | Ball |
|---|---|---|---|
| Driver | 1.49 | 115 | 171 |
| 3 wood | 1.47 | 110 | 162 |
| 5 wood | 1.47 | 106 | 156 |
| Hybrid | 1.47 | 102 | 149 |
| 3 iron | 1.46 | 100 | 145 |
| 4 iron | 1.44 | 98 | 140 |
| 5 iron | 1.41 | 96 | 135 |
| 6 iron | 1.39 | 94 | 130 |
| 7 iron | 1.34 | 92 | 123 |
| 8 iron | 1.33 | 89 | 118 |
| 9 iron | 1.29 | 87 | 112 |
| PW | 1.24 | 84 | 104 |

- Matches `_PGA_ROWS` in analysis/004-ball-flight-laws/data.py.
- URL: https://images.squarespace-cdn.com/content/v1/63c7e373ff4f92106ce379ce/f40560fd-a473-4f2b-9f8e-194355fb188a/PGA+yards+tour+average.jpg (image, read by eye). Read 2026-12-21.
- Quote: "PGA TOUR AVERAGES YARDS"

**S6. TrackMan Smash Index.** Unit: percent of the expected maximum smash for the club and swing. TrackMan says no accepted "good" iron or wedge value exists. Its example: 7 iron 1.32 = 97% (derived maximum about 1.36). It publishes no formula for the maximum.
- URL: https://www.trackman.com/blog/trackman-talks-master-the-smash-index-and-spin-index (page date 2025-02-11). Read 2026-12-21.
- Quote: "no standard for what a “good” Smash Factor is beyond the driver"

## B. How monitors measure it

**S7. Club speed reference point.** TrackMan uses the geometric center of the head, typically under 6 mm from the center of gravity. It says camera monitors almost always use the face center, where the markers sit. A vendor describing rivals.
- URL: https://www.trackman.com/blog/golf/club-data-definitions. Read 2026-12-21.
- Quote: "Optical-based launch monitors almost always measure Club Speed"

**S8. Radar against radar, TrackMan 4 and Mevo+.** One golfer (handicap index 8.7), indoors, 2025. Unit: smash ratio, mean (TrackMan / Mevo+).
- Driver 1.43 / 1.44. 7 iron 1.33 / 1.29. Pitching wedge 1.19 / 1.18.
- https://pmc.ncbi.nlm.nih.gov/articles/PMC13227226/ (JSAMS Plus 7:100128). Read 2026-12-21.
- Quote: "performed all shots within this analysis"

**S9. 7 iron speeds by skill group, FlightScope Xi.** 10 low handicap (4.3 ± 2.4) and 10 high (29.1 ± 5.4) men, indoors. Unit: mph. Light / medium / heavy shaft.

| | Club speed | Ball speed | Derived ratio of means |
|---|---|---|---|
| Low handicap | 88.74 / 87.84 / 87.77 | 128.94 / 126.70 / 126.50 | 1.453 / 1.442 / 1.441 |
| High handicap | 83.41 / 83.22 / 82.09 | 111.31 / 111.62 / 109.15 | 1.335 / 1.341 / 1.330 |

- The paper reports no smash factor. These ratios exceed the Tour 7 iron (1.34, S5), so do NOT use them as iron benchmarks. The cause is unknown.
- https://pmc.ncbi.nlm.nih.gov/articles/PMC10877370/ (Front Bioeng Biotechnol 12:1343530, 2024). Read 2026-12-21.
- Quote: "the LH group produced significantly higher ball speeds"

**S10. UNVERIFIED (search summary only).** Leach et al. 2017, Measurement 112:125-136, tested TrackMan Pro IIIe and Foresight GC2+HMT against a benchmark: ball data agreed better than club data. The publisher and repository pages returned 403. DOI 10.1016/j.measurement.2017.08.009.

## C. Rules limits and maximum smash

**S11. CT limit.** 239 µs plus 18 µs tolerance (257 µs) at the face center and in the impact area. Outside the impact area: 257 µs plus 18 µs. Applies to lofts of 35 deg or lower, putters excluded. Protocol revision 2.0, 2019-04-09.
- https://assets.randa.org/c42c7bf4-dca7-00ea-4f2e-373223f80f76/fdc1808e-7b32-48c6-83aa-0fb73e8d13f8/Protocol%20for%20Measuring%20the%20Flexibility%20of%20a%20Golf%20Clubhead.pdf. Read 2026-12-21.
- Quote: "greater than 239 µs plus an 18 µs tolerance"

**S12. Same limit, R&A notice (2016-01-21).** Also names a follow-up cannon test: more than 0.008 above a baseline plate fails.
- https://www.randa.org/en/articles/spring-effect-and-dynamic-properties. Read 2026-12-21.
- Quote: "Clubs which measure more than 0.008 above a baseline plate"

**S13. Rule text.** The Equipment Rules ban spring effect above the limit in the Pendulum Test Protocol; the rule text gives no number.
- https://www.randa.org/roe/the-rules-of-equipment/part-2-conformance-of-clubs. Read 2026-12-21.
- Quote: "the limit set forth in the Pendulum Test Protocol"

**S14. COR limit.** USGA set 0.822 + 0.008 (= 0.830) for woods in 1998; R&A from 2003. CT 239 µs correlates to COR 0.822 ± 0.0008.
- https://assets.randa.org/c42c7bf4-dca7-00ea-4f2e-373223f80f76/fc539504-fcff-4857-a4f8-7151255eba0d/R48%20-%20Review%20of%20Driver%20Clubhead%20Characteristics%201992-2018.pdf. Read 2026-12-21.
- Quote: "coefficient of restitution (COR) of woods at 0.822 + 0.008"

**S15. COR and distance.** About 1.7 yd per 0.01 COR (simple constant-COR simulation). COR falls as impact speed rises, so a "0.83" club does not hold 0.83 at all speeds.
- https://assets.randa.org/c42c7bf4-dca7-00ea-4f2e-373223f80f76/f4ad65a9-cdcf-4896-a947-37f7a10c2121/R19%20-%20Effect%20of%20Equipment%20on%20Distance%20-%20Driver.pdf. Read 2026-12-21.
- Quote: "equivalent to a CoR of 0.83"

**S16. Theoretical maximum smash. UNVERIFIED as a governing body statement.** I found no USGA or R&A figure. analysis/004's source log (Anchor 13) derives 1.488 at center from Cross and Nathan (2009) with a 200 g head, COR 0.83, 45.93 g ball. I did not re-read that paper. Forum and coach pages say 1.495 to 1.50: not a source.

## D. Rules of thumb (vendor, no method shown)

**S17.** TrackMan: 10 mph more ball speed is about 20 yd (page of S1); 1 mph ball speed up to 2 yd with driver (S3); 1 mph club speed up to 3 yd with driver (S2). "Up to" means a ceiling, not a slope. The site's flight model should compute carry itself.

## E. Strike location

**S18. R&A/USGA R22-07** (Nov 2006; cites a 2019 standard). Robot, about 115 mph, ball speed 167 mph at setup, 53 mm driver face. Peak driver ball speed about 2 mm above face center. Forward tee about 1 mph lower at the peak. No table and no per-mm number.
- https://rulesworkshops.usga.org/content/dam/usga/pdf/Equipment/R22-07%20The%20effect%20of%20impact%20position%20on%20driving%20distance.pdf. Read 2026-12-21.
- Quote: "approximately 2 mm above the geometric centre of the face"
- **UNVERIFIED graph reads** (Fig. 1, p.2, about ±0.5 mph; center = 26.5 mm above face bottom). Forward / intermediate / neutral, mph:

| From center | Ball speed |
|---|---|
| -15 mm | 159 / 161 / 159 |
| -9 mm | 164 / 165 / 164 |
| 0 | 167.3 / 168.5 / 168.5 |
| +9 mm | 166 / 167 / 167.5 |
| +15 mm | 160.5 / 162 / 163.5 |

- Derived, intermediate tee, loss from center: -15 mm 4.6%, -9 mm 1.9%, +9 mm 0.9%, +15 mm 3.9%. Model gives 4.5%, 1.6%, 1.6%, 4.5%.

**S19. R&A robot face mapping (R47).** 109 ± 0.5 mph, 10 deg launch, 2520 rpm setup, 10 shots per point, GCQuad ball data. Position grid 12.7 mm vertical and horizontal. Ball speed LOST against face center, mph (negative = gain). Center row is absolute ball speed. PDF dated 2020-01-23.

| Strike | Wood (197 g) | Steel | 3 wood | Modern 457 cc (MOI 5128) | Small Ti 233 cc |
|---|---|---|---|---|---|
| Center | 154.4 | 157.1 | 157.7 | 158.4 | 155.8 |
| Toe 1 | 3.9 | 3.1 | 0.5 | -0.7 | 5.0 |
| Toe 2 | 7.0 | 12.0 | 7.6 | 2.5 | 15.3 |
| Heel 1 | 3.1 | 2.3 | 3.9 | 3.4 | 0.4 |
| Heel 2 | 13.4 | 10.3 | 14.4 | 10.7 | 7.0 |
| High | 7.8 | 7.8 | 10.0 | 4.5 | 6.6 |
| Low | 3.6 | 4.0 | 0.2 | 3.0 | 4.6 |

- Derived, modern driver (457 cc): 12.7 mm toe -0.4%, heel 2.1%, high 2.8%, low 1.9%. 25.4 mm toe 1.6%, heel 6.8%. The model gives 3.2% at 12.7 mm and 12.9% at 25.4 mm. "Toe 2" = 25.4 mm is my reading of the 12.7 mm grid; the report does not print it.
- Derived center smash, modern driver: 158.4 / 109 = 1.453.
- https://assets.randa.org/c42c7bf4-dca7-00ea-4f2e-373223f80f76/22e94a24-3f0a-4521-bfe1-c89c748afb9c/R47%20-%20Results%20of%20Robot%20Facemapping.pdf. Read 2026-12-21.
- Quote: "as the MOI of a club increases, less distance is lost"

**S20. Total distance lost, same report (Table 2), modern 457 cc driver.** Face center 275.6 yd total. Lost: toe -0.1% and 3.9%; heel 2.8% and 9.2%; high center 1.7%; low center 6.3%; low heel 8.3%. Simulated distances. URL, date and quote as S19.

## F. Amateur distance and speed from governing bodies

**S21. Male amateur driving distance by handicap, 2019, UK club golfers.** Unit: yd (total drive). Under 6: 239.2; 6-12: 219.8; 13-20: 200.0; 21+: 176.6; all: 215.6 (mean handicap 10.8).
- https://assets.randa.org/c42c7bf4-dca7-00ea-4f2e-373223f80f76/138e4fb6-ef49-4d22-bc26-d759fc07e3f2/Distance%20Report%202024%20Annual%20Driving%20Distance%20Report.pdf (PDF pp.22-23). Read 2026-12-21.
- Quote: "216 yards while 88% of the shots were hit using a driver"

**S22. Female amateur driving distance, 2013-2019.** Unit: yd. Under 6: 196.7; 6-12: 177.5; 13-20: 155.0; 21-28: 141.5; 29+: 119.8; all: 147.9. Same report as S21 (Table 7).

**S23. Clubhead speed.** R&A: average male amateur driver speed sits very near the LPGA average. Female golfers in R&A data (n=1667, pros to high handicaps) ran 62.6 to 93.8 mph. No table by handicap.
- https://assets.randa.org/c42c7bf4-dca7-00ea-4f2e-373223f80f76/55727333-c10e-40f7-b40d-a70ee264ca81/R12%20-%20Clubhead%20Speed.pdf. Read 2026-12-21.
- Quote: "average male amateur golfer having swing speeds very near the LPGA average"

## Gaps
- **Iron and wedge smash by amateur handicap: UNVERIFIED, none found.** Searched TrackMan, Foresight, Arccos, Shot Scope, peer-reviewed work and R&A. Commercial chart sites give ranges with no method; I left them out.
- No TrackMan sample size, dates or spread for any amateur average. No distribution, so no percentiles.
- No female average-golfer (14.5) column; no data past bogey (men) or 15 (women).
- No governing body theoretical max smash (S16).
- No governing body clubhead or ball speed table by handicap.
- No iron strike-location ball speed loss. S18 and S19 cover drivers and one 3 wood with robots.
- usga.org returned 403 for all its PDFs (Distance Insights Report, protocols). R&A copies or pages stand in; the Distance Insights Report itself is unread.
- Foresight's own measuring point is not confirmed from Foresight (S7 is TrackMan's account).

## Model hook
- `smash_of` (launch.py) and `smashOf` (flight.js): quadratic in spin loft, capped at the top published value. `smash_strike_factor`: see S18-S20 before relying on it off center.
