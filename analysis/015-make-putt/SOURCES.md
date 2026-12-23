# Tool 015 source log: make-putt odds

Issue #117. All pages read 2026-12-22. Quotes are under 15 words. "Derived" lines are my arithmetic, not a source claim.
Reading note: (full text) means I fetched the file or page with curl and read its text. (chart) means I read values off a chart image. (summary) means web search returned a small-model summary.

## Read this before modeling
- **Tour curve: S1 model plus S2 data.** S1 gives the form and parameters (2003-2010). S2 is the PGA Tour's 2026 season in one-foot bands from 3 to 10 ft. Derived check: the S1 model matches S2 within about 2 points at the band midpoints from 3.5 to 9.5 ft.
- **S2 labels are band tops.** "Putting from 8'" means 7 to 8 ft. Do not plot it at 8 ft.
- **Amateur by handicap: a banded curve is defensible.** S6 (Arccos, 0/5/10/15/20 hcp) is the data owner's own chart with printed values for 3-5, 6-9 and 10-14 ft. S7 adds 0-2 ft and 15+ ft, read off bars. No per-foot values, no sample sizes, no 25 or 30 hcp.
- **Recommendation:** show Tour per foot (MODELED, checked against S2). Show amateurs as S1-form curves fitted to S6 bands, labeled MODELED, with 0 to 20 hcp and no higher. Show the S6 band value beside the curve.
- **Fit check (derived, S10):** one angle SD per handicap reproduces S6 within 0.3 points for 0 and 5 hcp, within 3 points for 10, 15, 20. Distance SD is not identified by these bands.
- **Amateur sources disagree.** Arccos (S6) is below Broadie's score groups (S5) and Shot Scope (S8, S9). Do not blend them.
- **Past 15 ft, handicap makes little difference** in Arccos (S7). Shot Scope (S8) shows a gap at 18-24 ft. Lag skill shows in three-putts (S11).
- **Expected putts:** Tour from S1 formula (J(d) needs a three-putt term whose parameters are unpublished) or the S4 table (secondhand). **No amateur expected-putts table found.** Any amateur value is MODELED.
- **Three-putt odds:** Tour from S3 (measured, bands). Amateur from S11 (2017, coarse bands).
- **UNVERIFIED:** S4 table, MyGolfSpy chart (S12), hole diameter (S13), all chart-read values in S7.

## A. Tour

**S1. Broadie, "Assessing Golfer Performance on the PGA TOUR", Interfaces 42(2):146-165, 2012.** ShotLink 2003-2010, over 8 million shots. (full text, pages 18-19 also read as images)
- URL: https://business.columbia.edu/sites/default/files-efs/pubfiles/4996/assessing_golfer_performance.full.pdf
- Draft with the same Appendix A: http://www.columbia.edu/~mnb2/broadie/Assets/strokes_gained_pga_broadie_20110408.pdf
- Quote: "PGA TOUR golfers one-putt 50 percent of the time"
- One-putt 50%: Tour **8 ft**; 90-golfers **5 ft**. Two putts on average from **33 ft** (Tour), **19 ft** (90-golfers). Three-putts per round **0.55** (Tour), **2.3** (90-golfers). Tour three-putt probability stays at or under 10% until 40 ft.
- **Appendix A model** (all distances in yards):
  - Roll length `l ~ N(d + t, ((d + t) * sd)^2)`; start angle `a ~ N(0, sa^2)`.
  - Holed when `|a| <= ac = atan(r / d)` and `d <= l <= d + h`. r = hole radius **2.125 in**.
  - (A1) `p1 = (2 Phi(ac / sa) - 1) * (Phi((h - t) / (sd (d + t))) - Phi(-t / (sd (d + t))))`
  - **sa = 1.46 deg, sd = 0.057**, fitted. **t = 1/2 yd (1.5 ft), h = 2/3 yd (2 ft)**, fixed by choice.
  - (A2) `p3 = 1 / (1 + exp(a0 + a1 d + a2 d^2)) + a3`. **a0 to a3 are not printed.**
  - (A3) `J(d) = p1 + 2 (1 - p1 - p3) + 3 p3`.
- Appendix B is strokes to hole out off the green (10 to 600 yd). **It holds no putting distances.**
- The paper prints no one-putt or expected-putts table by distance. Figures 3 and 4 are plots.
- Derived from A1 (my arithmetic), one-putt %:
| ft | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 15 | 20 | 25 | 30 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| % | 99.3 | 95.4 | 86.7 | 76.1 | 66.2 | 57.6 | 50.4 | 44.4 | 39.3 | 23.1 | 14.9 | 10.3 | 7.5 |

**S2. PGA Tour stats, "Putting from" pages, 2026 season, through 2026-12-21.** (full text) 173 ranked players; attempts are their sum, not the whole field. A `?year=2025` request returned 2026 data.
- URL pattern: https://www.pgatour.com/stats/detail/{id}
- Quote: "percent of putts made when the ball is between 9 and 10 feet"
| id | Band (page's own definition) | Make % | Attempts |
|---|---|---|---|
| 341 | under 3 ft | 99.50 | 125,376 |
| 342 | 3 to 4 ft | 92.46 | 21,619 |
| 343 | 4 to 5 ft | 81.81 | 14,789 |
| 344 | "6'" (5 to 6 ft) | 70.41 | 11,480 |
| 345 | "7'" (6 to 7 ft) | 61.46 | 9,911 |
| 346 | "8'" (7 to 8 ft) | 53.91 | 8,741 |
| 347 | "9'" (8 to 9 ft) | 48.20 | 7,904 |
| 348 | 9 to 10 ft | 43.76 | 7,517 |
| 405 | 10 to 15 ft | 31.86 | 30,429 |
| 406 | "15-20'" | 20.17 | 21,995 |
| 407 | "20-25'" | 12.62 | 16,684 |
| 408 | over 25 ft | 5.40 | 51,096 |
- Band text read for 341-343, 348, 405, 408. For 344-347 the edges are my inference from the pattern.
- Other bands: 3-5 ft 88.11 (id 02427); 4-8 ft 69.01 (id 485); 10 ft and in 88.17 (id 484). One-putt share of holes 39.51% (id 413).

**S3. PGA Tour three-putt avoidance by first-putt band, same season.** (full text) The percent is the three-putt rate. Quote: see S2.
| id | Band | Three-putt % | Three-putts / attempts |
|---|---|---|---|
| 068 | inside 5 ft | 0.12 | 58 / 44,050 |
| 069 | 5-10 ft | 0.30 | 119 / 38,759 |
| 070 | 10-15 ft | 0.63 | 183 / 29,679 |
| 145 | 15-20 ft | 1.35 | 285 / 21,884 |
| 146 | 20-25 ft | 1.84 | 281 / 16,647 |
| 147 | over 25 ft | 8.71 | 4,323 / 51,031 |
- All holes: 2.69% (id 426). Three-putts per round 0.48 (id 400).

**S4. Hurrion, "An Investigation into putt distance, slope, and conversion rate", Quintic, WSCG 2024, Table 1. SECONDHAND, UNVERIFIED.** (full text) The table is labeled ShotLink; its references are a social media post by L. Stagner (2019) and the PGA Tour putting page. Season not stated.
- URL: https://www.quinticballroll.com/research-papers/Investigation-into-Putt-Distance-and-Conversion-Rate.pdf
- Quote: "proximity to hole is certainly a contributing factor"
| ft | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|---|
| Make % | 99.8 | 98.2 | 92.1 | 81.6 | 70.8 | 61.0 | 53.1 | 46.6 | 41.2 | 36.3 |
| Three-putt % | 0.1 | 0.2 | 0.2 | 0.3 | 0.4 | 0.5 | 0.5 | 0.6 | 0.7 | 0.7 |
| Avg putts | 1.00 | 1.02 | 1.08 | 1.19 | 1.30 | 1.39 | 1.47 | 1.54 | 1.59 | 1.64 |
| ft | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20 |
|---|---|---|---|---|---|---|---|---|---|---|
| Make % | 32.4 | 29.3 | 26.5 | 24.0 | 21.5 | 19.7 | 18.2 | 16.6 | 15.5 | 13.0 |
| Three-putt % | 0.9 | 1.0 | 1.1 | 1.2 | 1.3 | 1.5 | 1.7 | 1.8 | 1.9 | 2.2 |
| Avg putts | 1.68 | 1.72 | 1.75 | 1.77 | 1.80 | 1.82 | 1.84 | 1.85 | 1.86 | 1.88 |

## B. Amateur

**S5. Broadie, "Assessing Golfer Performance Using Golfmetrics", Science and Golf V, 2008, Table 1.** (full text) Groups are 18-hole score ranges, not Handicap Index.
- URL: https://www.columbia.edu/~mnb2/broadie/Assets/broadie_wscg_v_200804.pdf
- Quote: "it decreases to 4 ft for high handicappers"
| Group (score) | 50% one-putt distance ft | Average two-putt distance ft |
|---|---|---|
| Pro (64-79) | 8.2 | 30 |
| Am1 (70-83) | 5.8 | 25 |
| Am2 (84-97) | 5.1 | 19 |
| Am3 (97-120) | 3.8 | 12 |

**S6. Arccos, "Get Your Putter Rolling This Season", 2024-02-15.** Data owner. (chart, values printed on bars) No sample size or date range.
- URL: https://eu.arccosgolf.com/blogs/community/get-your-putter-rolling-this-season
- Quote: "average make % from 3-5 feet, 6-9 feet, and 10-14 feet"
| Band | 0 hcp | 5 | 10 | 15 | 20 |
|---|---|---|---|---|---|
| 3-5 ft | 69 | 63 | 55 | 47 | 43 |
| 6-9 ft | 39 | 34 | 32 | 28 | 26 |
| 10-14 ft | 22 | 20 | 20 | 18 | 17 |

**S7. Golf Monthly, "Amateur Golfers Make Less Than 40 Percent", 2024-10-12, Arccos data and Arccos-branded charts.** (full text, chart)
- URL: https://www.golfmonthly.com/features/amateur-golfers-make-less-than-40-percent-of-putts-from-this-crucial-length-arccos-data-reveals-stark-putting-truths
- Quote: "make less than 40 percent of putts at this crucial length"
- Printed in text, 0-2 ft: **97 / 93 / 91 / 86 / 85** for 0/5/10/15/20 hcp. Text also gives 3-5 ft 69 (scratch), 47 (15) and 6-9 ft 26 (20), matching S6.
- Chart-read by me from bar pixels, **UNVERIFIED**, about 1 point: 10-14 ft 23/21/21/20/20; 15-24 ft about 12 for all five; 25-39 ft about 6 for all five.
- The page's two charts disagree at 25-39 ft (about 6 vs about 8 to 9) and by 1 to 4 points in other bands. The all-band chart also puts 40+ ft near 6. Its baseline looks off scale.

**S8. Shot Scope blog, "Putting make percentages by handicap", 2022-03-13, updated 2025-03-17.** Data owner. (full text) No sample size.
- URL: https://shotscope.com/blog/practice-green/stats-and-data/putting-make-percentages-by-handicap-how-do-you-compare/
- Quote: "from 30+ feet there is not a great difference in make percentages"
| Band | 0 hcp | 5 | 10 | 15 | 20 | 25 |
|---|---|---|---|---|---|---|
| 0-6 ft | 92.8 | 90.2 | 89.3 | 84.4 | 84 | 82.5 |
| 6-12 ft | 42.8 | 41.4 | 38.1 | 39.6 | 37.8 | 35.0 |
| 12-18 ft | 25.1 | 23.9 | 20.2 | 20.2 | 18.8 | 16.0 |
| 18-24 ft | 14.5 | 13.0 | 10.3 | 11.2 | 11.8 | 10.1 |
| 24-30 ft | 8.3 | 10.1 | 5.4 | 7.8 | 6.8 | 6.3 |
| 30+ ft | 4.3 | 4.3 | 2.8 | 3.2 | 1.9 | 2.3 |

**S9. Shot Scope release, "Breaks down the stats of putting", 2025-11-21, on First Call Golf.** Shot Scope's own release on a trade wire. (full text)
- URL: https://www.firstcallgolf.com/industry-news/release/2025-11-21/the-thrill-of-draining-bombs-and-the-agony-of-short-misses
- Quote: "challenge of holing putts increases drastically the farther you move"
- 0-3 ft, hcp 0/5/10/15/20/25: **98 / 96 / 96 / 93 / 90 / 88**. 18-24 ft: **12 / 13 / 10 / 9 / 7 / 6** (conflicts with S8).

**S10. Derived fit of S1's A1 to S6 (my arithmetic).** t, h fixed as S1. Band value = mean of p1 over 21 equal steps across the labeled band edges (an assumption; real putt mix is unknown). Grid: sa 1.50 to 6.00 deg, sd 0.040 up.
| hcp | 0 | 5 | 10 | 15 | 20 |
|---|---|---|---|---|---|
| sa deg | 2.48 | 2.82 | 3.22 | 3.82 | 4.2 |
| RMS error, points | 0.3 | 0.3 | 2.2 | 2.8 | 3.0 |
- sd sat on the search floor 0.040 for all five. Do not report it as a finding. The modeler should fix sd (0.057 or more) and refit.

**S11. Arccos, "Pros vs. Joes: Analyzing 3-Putts", 2017-11-09.** (full text) Also logged in 012 S14. Over 75 million shots; no band sample sizes.
- URL: https://ca.arccosgolf.com/blogs/community/pros-vs-joes-analyzing-3-putts
- Quote: "increases in a fairly linear fashion"
| Three-putt rate % | 1-5 hcp | 6-10 | 11-15 | 15+ | Tour (2016) |
|---|---|---|---|---|---|
| All | 9.44 | 11.71 | 14.51 | 19.58 | not given |
| From 20-25 ft | 9.43 | 15.08 | 16.20 | not given | 2.36 |
| From 25+ ft | 19.61 | 25.59 | 26.90 | not given | 9.46 |
- Three-putts per round: 1-5 hcp 1.6; 15+ hcp 3.2.

**S12. MyGolfSpy, "Putting Make Percentage By Handicap", Shot Scope data. UNVERIFIED** (page returned 403; search summary).
- URL: https://mygolfspy.com/news-opinion/putting-make-percentage-by-handicap-full-chart-are-you-above-or-below-average/
- 3-6 ft, 0/5/10/15/20/25: 76/67/65/59/55/48. 6-9 ft: 49/44/39/36/33/30. No quote. Do not use as input.

**S15. Golf Monthly, "Data Reveals How Many 3-Putts Amateur Golfers Make Per Round", Shot Scope data, 2024-08-16, updated 2025-04-04.** (full text, read 2026-12-22)
- URL: https://www.golfmonthly.com/features/data-reveals-how-many-3-putts-amateur-golfers-make-per-round
- Make % from 3 to 6 ft at 0/5/10/15/20/25: 76/67/65/59/**55**/**48**. No sample size. This verifies the S12 3-6 ft row on a page that opens.
- Use: the 25 handicap estimate takes the ratio 48 against 55, never the level.

**S16. Golf Monthly, putter grip test with Shot Scope comparison data, 2025-07-10.** (full text, read 2026-12-22)
- URL: https://www.golfmonthly.com/features/a-gbp30-putter-grip-changed-everything-my-putting-stats-prove-it
- Make % from 3 to 6 ft: 57 at 10 handicap, **48** at 20, **40** at "a handicap of 30 or higher". From 0 to 3 ft: 94, 89, 85. No sample size.
- Its 20 handicap value (48) sits 7 points under S15's (55), so its level is not comparable with S15. Use: the 30 handicap estimate takes the ratio 40 against 48.

## C. Physics anchors

**S13. Hole diameter 4.25 in (108 mm). SECONDHAND.** 012 S9 quotes it from Hogan and Antali, R. Soc. Open Sci. 12:250907 (2025), https://pmc.ncbi.nlm.nih.gov/articles/PMC12585879/ (012 read it 2026-12-21; I did not reread). S1 prints radius 2.125 in, which agrees. No governing body text read.

**S14. R&A Equipment Rules Part 4: ball diameter at least 1.680 in (42.67 mm).** (full text)
- URL: https://www.randa.org/roe/the-rules-of-equipment/part-4-conformance-of-balls
- Quote: "must not be less than 1.680 inches"
- Capture speed and green speed physics: see analysis/012-putting-speed/SOURCES.md S1, S6, S7.

## Conflicts (logged, not resolved)
1. 50% distance: Broadie 90-golfer 5 ft, Am1 5.8 ft (S1, S5). Arccos scratch is 39% at 6-9 ft and 20 hcp 43% at 3-5 ft (S6), so its 50% points are shorter.
2. Short putts: Shot Scope 0-6 ft 92.8% scratch (S8) vs Arccos 3-5 ft 69% (S6). Bands differ, and S12 (UNVERIFIED) has 76% at 3-6 ft.
3. Tour by era and source at 8 ft: 50% (S1, 2003-2010), 46.6% (S4), 53.91% for 7-8 ft (S2, 2026).
4. Arccos three-putt 9.44% for 1-5 hcp (S11) vs Shot Scope 3% scratch, 7% at 10 hcp, 13% at 20 hcp (007 S6, https://www.golfmonthly.com/features/scratch-vs-10-vs-20-handicap-how-the-stats-compare, not reread).
5. Shot Scope 18-24 ft differs between S8 and S9.
6. Shot Scope 3-6 ft at 20 handicap: 55% (S15) vs 48% (S16). Two tables, no sample size on either. Only within-table ratios are used.

## Gaps and refusals
- No per-foot amateur data. No amateur expected putts. No Arccos data for 25 or 30 hcp (searched again 2026-12-22); 21 to 30 is an estimate from S15 and S16.
- Broadie, Every Shot Counts (book) not read. Broadie and Bansal (2008), which may hold amateur parameters, not found.
- HTTP 403: MyGolfSpy (two pages), GolfWRX putting article, Golf Digest strokes-gained putting chart, USGA definitions (two addresses). HTTP 404: one R&A definitions address.

## Page instructions
No page I read held an instruction aimed at an AI. Pages carried subscription, sale and marketing text.
