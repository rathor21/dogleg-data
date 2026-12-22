# Tool 013 source log: what tees should I play?

Issue #115. All pages read 2026-12-22. Quotes are under 15 words. "Derived" lines are my arithmetic, not a source claim.
Reading note: PDFs marked (text) were read with pdftotext. Entries marked (summary) came through WebFetch or web search, which return a small-model summary.
usga.org was not read for this log: it has returned 403 before, and the auto mode classifier blocked my command that requested it and an archive.org lookup of it.

## Read this before modeling
- **Primary model: the Tee It Forward chart (S1).** Governing bodies, readable in full, one input (driver distance). Label it a guideline, as the chart itself does.
- **A newer USGA method exists: "Best Tees", from 7-iron distance (S4).** I found it only as a 2023 prototype. Its yardage bands sit in a graphic I could not read, so it cannot be modeled yet. No source says it formally replaces the 2011 chart.
- **The chart's gaps between rows are unfilled.** Rows step 25 yd and length bands do not touch. Any interpolation is MODELED.
- **Chart stops at 275 yd on the handout.** A draft (S2) adds 300 yd. Do not extrapolate past it.
- **Define the distance input.** S1 says "average driving distance" and does not say carry or total. Longleaf (S5) uses carry and lists roll separately.
- **Handicap-to-distance defaults disagree widely** (S7 vs S9). Ask for the golfer's real distance; use handicap only as a fallback.
- **No real-world par-4 length mix was sourced.** Approach club per tee needs a stated example par 4 or the user's scorecard.

## A. Choosing tees

**S1. PGA of America and USGA, "Tee It Forward: Guidelines for Selecting Tees" (handout hosted by Mass Golf).** (text) All rows confirmed.

| Driver distance (yd) | 18-hole length (yd) | Derived: midpoint / driver |
|---|---|---|
| 275 | 6,700-6,900 | 24.7 |
| 250 | 6,200-6,400 | 25.2 |
| 225 | 5,800-6,000 | 26.2 |
| 200 | 5,200-5,400 | 26.5 |
| 175 | 4,400-4,600 | 25.7 |
| 150 | 3,500-3,700 | 24.0 |
| 125 | 2,800-3,000 | 23.2 |
| 100 | 2,100-2,300 | 22.0 |

- Program dates on the handout: July 5-17. The PDF's own metadata is dated 2011-05-23.
- The ratio is not constant, so a single "driver x N" rule does not reproduce the chart.
- URL: https://www.massgolf.org/wp-content/uploads/2023/06/Tee_It_Forward_Guidelines.pdf (same file at https://pdf.pgalinks.com/p-g-a/Tee_It_Forward_Guidelines.pdf).
- Quote: "to be used as a guideline to help golfers"

**S2. PGA of America, draft chart (Word file, "to be proposed").** (text, via strings)
- Adds two rows above S1: "PGA Tour Professional" 7,600-7,900 and 300 yd 7,150-7,400. The other yardage bands match S1; their distance labels did not extract.
- Draft status. Use S1 where they overlap.
- URL: https://pdf.pgalinks.com/regmemos/DistanceChart.doc
- Quote: "aligned with their average driving distance"

**S3. Launch year and rationale: press release of 2011-05-24, reproduced by G. Shackelford.** (summary) Secondary copy of the primary text.
- Launch year **2011**. Agrees with the S1 file date. The USGA's own 2011 page was not read.
- A 6,700-yard amateur course is "proportionally equivalent" to a Tour player on 8,100 yd.
- URL: https://www.geoffshackelford.com/homepage/2011/5/24/pga-usga-launch-tee-it-forward.html
- Quote: "competing on a course measuring 8,100 yards"

**S4. D. Pierce (USGA), "Helping Golfers Choose Their Best Tees", Green Section Record 61(11), June 2023, as reprinted by NGCOA.** (summary of the reprint; USGA original not read)
- Input: **7-iron distance**. Stated averages: men 138 yd, women 100 yd. Recommended par-72 length: about 6,100 yd (men), 4,400 yd (women).
- Suggested course setup: about 3,600, 4,400, 5,200, 6,000, 6,800 yd. Model course: four par 3s, ten par 4s, four par 5s.
- Par 4 approach: about right at driver then 6-iron; too short below driver then gap wedge; too long beyond driver then fairway wood.
- States no multiplier. The 7-iron ranges are in a graphic: **UNVERIFIED**.
- Derived: 6,100 / 138 = 44.2; 4,437 / 100 = 44.4 (4,437 is from S4b). Two points only; do not treat 44 x 7-iron as the USGA method.
- URL: https://www.ngcoa.org/golf-business-weekly/2023/july-2023/week-1781/best-tees
- Quote: "Golfers whose 7-iron distance falls between yardage ranges"
- **S4b.** J. Sens, GOLF.com, 2023-06-22 (summary), confirms 138 yd to 6,100 and 100 yd to 4,437, in testing at 60 courses. https://golf.com/news/how-far-7-iron-answer-tell-which-tees-play/ No quote taken.
- **S4c.** Golf Inc., 2023-11-14 (summary): "reasonable" par 4 length 359 yd (men), 259 yd (women). https://golfincmagazine.com/content/usga-lets-talk-about-teeing-options No quote taken.
- Status after 2023: no 2025 or 2026 rollout announcement found in search. **UNVERIFIED**.

**S5. ASGCA Foundation and U.S. Kids Golf Foundation, "Longleaf Tee System" (2016).** (text) Industry bodies, not a rules body.
- Input: driver **carry**. Players hit drives and take the tee matching average carry.

| Driver carry (yd) | 100 | 125 | 150 | 175 | 200 | 225 | 250 | 275 |
|---|---|---|---|---|---|---|---|---|
| Roll (yd) | 25 | 25 | 23 | 23 | 20 | 20 | 15 | 15 |
| 18-hole length (yd) | 3130 | 3786 | 4386 | 5040 | 5618 | 6276 | 6830 | 7482 |

- Club carry as % of driver carry: driver 100, 3-metal 90, 3-hybrid 84, 4i 79, 5i 74, 6i 69, 7i 64, 8i 59, 9i 54, PW 50, GW 46, SW 42, LW 39. Credited to TrackMan measurements; data not shown.
- Example 9 holes: two par 3s, five par 4s, two par 5s. Par 4s play as driver plus 1/2 LW, SW, 8i, 6i, 4i. At 200 yd carry: 259, 312, 341, 361, 383 yd.
- Derived: mean of those five par 4s at 200 carry = 331 yd.
- URL: https://longleafgfc.com/wp-content/uploads/sites/9351/2024/02/Longleaf-Tee-System.pdf
- Quote: "proper scaling means players will have similar tests on their approach"
- Same document, citing the USGA female bogey golfer: 150 yd total drive, reaches a 280 yd hole in two.

## B. Approach club on a par 4

**S6. Derived method (not a source claim).** Approach yd = hole length - (driver carry + roll). Pick the club whose S5 carry plus roll is nearest.
- S5 club roll at 200 carry: 3-metal 15, 3-hybrid 10, 4i 5, 5i 4, 6i 3, 7i 3, 8i 2, 9i 2, PW 1, GW and below 0. Roll differs by carry column; read S5 for other columns.
- Derived check: 200 + 20 + 138 (6i) + 3 = 361, matching the S5 table.
- A hole length to feed it must come from the scorecard or an example. Scaling one tee set's total to a par 4 is MODELED.
- Par limits for par 4 (S10c): men 240-490 yd, women 200-420 yd. These are bounds, not a typical mix.

## C. Driver distance by handicap

**S7. R&A/USGA "2024 Distance Report", UK club golfers measured on course in 2019.** (text) Governing body, measured, total drive distance. All clubs off the tee, 88% driver (men).

| Handicap (CONGU) | <6 | 6-12 | 13-20 | 21-28 | 29+ | All |
|---|---|---|---|---|---|---|
| Men 2019 (yd) | 239.2 | 219.8 | 200.0 | 176.6 (21+) | | 215.6 |
| Women 2013-19 (yd) | 196.7 | 177.5 | 155.0 | 141.5 | 119.8 | 147.9 |

- Men n = 1,141 shots, mean handicap 10.8 (the 21+ band has 60 shots). Women n = 2,513.
- URL: https://assets.randa.org/c42c7bf4-dca7-00ea-4f2e-373223f80f76/138e4fb6-ef49-4d22-bc26-d759fc07e3f2/Distance%20Report%202024%20Annual%20Driving%20Distance%20Report.pdf
- Quote: "the lower handicap groups averaged longer driving distances"
- **S7b.** R&A 1996-2018 amateur analysis (text), men 2018 driver only: <6 245, 6-12 223, 13-20 207, 21+ 190, all 217 yd. https://assets.randa.org/c42c7bf4-dca7-00ea-4f2e-373223f80f76/373ac107-1f1c-4f35-a24c-fa3139747bf5/R05%20-%20Analysis%20of%20Amateur%20Driving%20Distance%201996-2018.pdf
  Quote: "drive distances with only shots hit by driver included"
- **S7c.** R&A/USGA "The Value of Distance" (text): 1 stroke of Game Golf handicap = 2.1 yd; R^2 0.15. https://assets.randa.org/c42c7bf4-dca7-00ea-4f2e-373223f80f76/099206c0-a888-4918-97a3-56c7fd9614a6/R56%20-%20The%20Value%20of%20Distance.pdf
  Quote: "handicap explained about 15% of the variance in driving distance"

**S8. Arccos 2025 Driving Distance Report, Arccos blog.** (summary) Men average about 225 yd, women about 176; men under 5 handicap close to 250. Carry or total not stated. https://www.arccosgolf.com/blogs/community/launch-it-like-a-firework-3-driving-distance-insights-you-should-see
- The 2026 edition blog: scratch-to-4.9 men hit about 63 yd farther than 30+. https://uk.arccosgolf.com/blogs/community/does-distance-or-accuracy-matter-more-in-golf-the-data-decides
- Full report is behind an access request and was not read. 250.0 (<5) and 184.9 (30+) by band remain **UNVERIFIED** (also 006 S8b). No quote taken.

**S9. Shot Scope via Golf Monthly, 2026.** (summary) Secondary. Men: scratch 285, 5 261, 10 259, 15 236, 20 225, 25 204 yd. https://golfmonthly.com/features/how-far-does-the-average-amateur-golfer-drive-the-golf-ball-in-2026
- A search summary calls these "Performance Average" (poor shots removed). Carry or total: **UNVERIFIED**. No quote taken.
- Conflicts with 006 S8 (scratch 258.1, itself UNVERIFIED) and sits far above S7. Do not use as a default.
- See also 006 S1 and S2 (TrackMan club speed by handicap) and 006 S8.

## D. Handicap effect of moving tees

**S10. USGA and R&A Rules of Handicapping, "Effective January 2020" copy served by SCGA.** (text) Already logged in tool 009: see 009 S1 (Rule 6.1a, Course Handicap = Index x Slope / 113 + (CR - par)), S1b and S1c (rounding, allowance), S5 (standard Slope 113), S5b (range 55-155, UNVERIFIED).
- **S10b.** Rule 6.2b (PDF p.65): tees with different pars. In gross or net stroke and match play, the higher-par player gets the par difference as extra strokes. Results scored against par need no adjustment.
  Quote: "must receive additional strokes for the round"
- **S10c.** Appendix F (PDF p.100), recommended par by length, below 2,000 ft altitude. Men: par 3 to 260, par 4 240-490, par 5 450-710 yd. Women: 220, 200-420, 370-600.
  Quote: "It is recommended that par be established for each hole"
- URL: https://scga.org/pdfs/Rules%20of%20Handicapping_USGA_Final.pdf
- The 2024 revision was not read; see the edition caution in 009.
- Each tee set has its own Course Rating, Slope and possibly par, so the tool needs all three from the card. Derived: change in Course Handicap = Index x (S2 - S1) / 113 + (CR2 - par2) - (CR1 - par1).

## UNVERIFIED
- Best Tees 7-iron bands and yardage table; any post-2023 status; whether it supersedes S1.
- USGA pages: the Best Tees original and the 2011 launch article.
- Carry versus total for S1, S8, S9. Arccos band table.
- Typical par-4 length distribution on real courses.

## Pages holding instructions
None held instructions aimed at an AI. Arccos pages carried ordinary sales prompts.
