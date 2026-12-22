# Tool 021 source log: swing speed gain calculator

Issue #154. All pages read 2026-12-22. At most one quote per source, under 15 words. "Derived" lines are my arithmetic or inference, not a source claim.
Reading note: (full text) means I fetched the file or page and read its text. (summary) means a small model read the page or search result for me. (reused) means the value is already sourced in this repo and I did not refetch it unless the entry says so.
usga.org refused every PDF fetch (403). R&A-hosted copies on assets.randa.org loaded.

## Read this before building
- **The 2.84 yd per mph figure stays UNVERIFIED** (S6). I never read the document.
- **The vendor rules of thumb are ceilings or rough guides:** TrackMan "up to" 3 yd per mph club speed (S1), FlightScope "up to" 2.5 yd carry (S3).
- **The repo's flight model gives more carry than those ceilings:** about 3.1 yd carry per mph for the amateur preset at 93 to 95 mph, and about 2.1 yd total (S8, MODELED). Do not print one number as settled.
- **The best score value is from an R&A/USGA report** (S16): 0.0070 strokes per yard per hole, amateur data. It is an association and does not show that adding speed causes the gain.
- **No peer-reviewed multi-week overspeed trial was found** (G3). Do not promise a gain.

## A. Yards per mph

- **S1** TrackMan, "What is Club Speed?", page published 2024-09-23. Driver, 1 mph club speed: up to 3 yd (2.7 m). A ceiling, not an average; carry or total not stated.
  https://www.trackman.com/blog/golf/what-is-club-speed (full text).
  Quote: "can increase your distance by up to 3 yards"
- **S2** TrackMan, "What is Ball Speed?", page published 2024-09-23. Driver, 1 mph ball speed: up to 2 yd. Carry or total not stated.
  https://www.trackman.com/blog/golf/ball-speed (full text).
  Quote: "can increase your driver distance by up to 2 yards"
- **S3** FlightScope, "Optimizing Your Club Speed in Golf", undated. Driver, 1 mph club speed: up to 2.5 yd carry. No data or method.
  https://flightscope.com/pages/optimizing-your-club-speed-in-golf (full text).
  Quote: "can increase carry distance by up to 2.5 yards"
- **S4** Foresight Sports, "What Is Ball Speed in Golf", undated. 1 mph ball speed: about 2 yd carry. Called a rough approximation; no data.
  https://www.foresightsports.com/blog/what-ball-speed-golf-breaking-down-data (full text).
  Quote: "every mile per hour extra of ball speed equates to two extra yards"
- **S5** TrackMan Driver Fitting Chart (2010), model output, (reused) `docs/sources/004_Source_Log.md` Anchor 4 and `analysis/004-ball-flight-laws/data.py` (`TRACKMAN_CARRY_2010`, `TRACKMAN_TOTAL_2010`). Derived, carry optimizer, attack 0: carry 154 yd at 75 mph and 296 yd at 120 mph, 3.2 yd per mph; 219 to 235 yd from 95 to 100 mph, 3.2 yd per mph. Launch and spin are re-optimised at each speed, so this is not one golfer's swing getting faster.
  https://wishongolf.com/wp-content/uploads/2012/07/TrackMan-Driver-Optimization_2010.pdf (not refetched).
- **S6** **UNVERIFIED.** USGA, "TrackMan DI Project" (Golfer Performance Measurement, 2023 update). Recreational golfers, driver: 2.84 yd per 1 mph club speed and 2.02 yd per 1 mph ball speed. Also reported: club speed explains 92% of the variation in driving ability, and 627 golfers (the sample count and a fit, total = 2.84 x club speed - 45.89, come from secondary sites in the search results). Carry or total not confirmed. All of this is from search-result excerpts; the PDF returned 403 to curl and WebFetch.
  https://usga.org/content/dam/usga/images/course-care/GolferExperience/DI_Golfer_Performance_Measurement%202023%20Update.pdf (summary). No quote.
  Next step: a person opens this PDF in a browser. It is the one document that would settle A.
- **S7** Derived from S1 to S6: the published figures run from 2 to 3 yd per mph of club speed, and about 2 yd per mph of ball speed. S1 and S3 are upper bounds.
- **S8** MODELED, (reused model) `analysis/004-ball-flight-laws` (`presets.preset("driver","amateur")`, `scale_speed`, `fly`, `flight.roll`). Run by me 2026-12-22. Loft, attack, path, face and spin trim held fixed.

| Club speed (mph) | Carry (yd) | +1 mph carry (yd) | +1 mph total (yd) |
|---|---|---|---|
| 80 | 164 | 3.7 | 2.3 |
| 93 | 210 | 3.1 | 2.1 |
| 95 | 216 | 3.0 | 2.0 |
| 100 | 230 | 2.8 | 2.0 |
| 110 | 256 | 2.2 | 1.8 |

  The total column is carry plus a fitted roll estimate (MODELED). At very low speeds the roll cap changes the total step (70 mph gives 5.2 yd), so check the low end before publishing it.

## B. Club speed and ball speed

- **S9** TrackMan Combine, driver, (reused) `analysis/011-smash-factor/SOURCES.md` S1 to S3. Club speed row also confirmed on the S1 page today. Sample size and dates not stated.

| Group | Club (mph) | Ball (mph) | Smash (published) |
|---|---|---|---|
| Men scratch or better | 110 | 161 | 1.49 |
| Men 5 hcp | 101 | 147 | 1.45 |
| Men 10 hcp | 95 | 138 | 1.45 |
| Men average (14.5) | 94 | 133 | 1.44 |
| Men bogey | 92 | 131 | 1.43 |
| Women scratch or better | 90 | 131 | 1.46 |
| Women 5 hcp | 87 | 125 | 1.45 |
| Women 10 hcp | 83 | 119 | 1.44 |
| Women 15 hcp | 79 | 111 | 1.41 |

  https://www.trackman.com/blog/golf/smash-factor , https://www.trackman.com/blog/what-is-club-speed , https://www.trackman.com/blog/ball-speed
- **S10** Tour, TrackMan 2023 averages, driver, (reused) `docs/sources/004_Source_Log.md` Anchors 1 and 2: PGA 115 mph club, 171 ball, 1.49 smash, 282 yd carry; LPGA 96, 143, 1.49, 223.
- **S11** R&A, "Clubhead Speed" (Distance Insights library R12). PGA Tour ShotLink/TrackMan averages: 112.4 mph club and 165.4 ball in 2007, 113.7 and 169.2 in 2018. Differs from S10 (2023, a different sample). Says average male amateurs swing near the LPGA average.
  https://assets.randa.org/c42c7bf4-dca7-00ea-4f2e-373223f80f76/55727333-c10e-40f7-b40d-a70ee264ca81/R12%20-%20Clubhead%20Speed.pdf (full text).
  Quote: "male amateur golfer having swing speeds very near the LPGA average"
- **S12** Smash factor for the input mapping: (reused) S9 and `analysis/011-smash-factor/SOURCES.md`. Use the golfer's own value or about 1.44 for an average man (S9). Published smash is not ball speed over club speed (133/94 = 1.415), so say which is used.
- **S13** R&A, "Analysis of Amateur Driving Distance 1996-2018" (R05). UK male amateurs, driver only, 2018: 245 yd (handicap under 6), 223 (6 to 12), 207 (13 to 20), 190 (21 and over), 217 all. No club speeds. Context for a distance-by-handicap line.
  https://assets.randa.org/c42c7bf4-dca7-00ea-4f2e-373223f80f76/373ac107-1f1c-4f35-a24c-fa3139747bf5/R05%20-%20Analysis%20of%20Amateur%20Driving%20Distance%201996-2018.pdf (full text). No quote.

## C. Score value of extra distance

- **S14** Broadie (2012) tour expected strokes from the tee by distance, (reused) `analysis/020-drop-options/SOURCES.md` S11 and `analysis/002-tee-shot-distance/data.py`. Tour only.
- **S15** Broadie, 90-golfer average score from the tee: 2.79 + 0.0066 x yards, as cited in Broadie (2011), "Assessing Golfer Performance on the PGA TOUR" (from Broadie 2008). Tour slope: 0.41 strokes per 100 yd. This is hole length, not driving distance.
  http://www.columbia.edu/~mnb2/broadie/Assets/strokes_gained_pga_broadie_20110408.pdf (full text).
  Quote: "adds 0.66 strokes to the average score of 90-golfers"
  Derived: if a yard of drive equals a yard of shorter hole, over 14 drives that is 0.092 strokes per round per yard.
- **S16** R&A and USGA, "The Value of Distance" (Distance Insights library R56), data to 2018. Strokes per yard of driving distance, per hole (report's per-round figure uses 14 drives).

| Data | Per yard per hole | Per yard per round |
|---|---|---|
| PGA TOUR ShotLink 2013-16 | 0.0050 | 0.070 |
| Amateur, Game Golf 2013-16 (handicap and hole length controlled, Table 18) | 0.0070 | 0.098 |
| Amateur, World Amateur Handicap, two holes 2006-10 (handicap controlled) | 0.0074 | 0.104 |

  Game Golf set: about 161,000 par-4 and par-5 tee shots, average handicap 11.7, average drive 217 yd. Without the Game Golf handicap control the value is 0.0081 to 0.0091. Male only, simple model: 0.0089; female: 0.0139 (different model, do not mix with 0.0070). The report's R^2 values are low (0.16 to 0.26 for most amateur models) and fairway hit is held constant.
  https://assets.randa.org/c42c7bf4-dca7-00ea-4f2e-373223f80f76/099206c0-a888-4918-97a3-56c7fd9614a6/R56%20-%20The%20Value%20of%20Distance.pdf (full text).
  Quote: "value of distance is higher in the amateur game"
- **S17** Same report (S16). One stroke of handicap goes with about 2.75 yd of driving distance (World Amateur data, SE 0.1, R^2 0.30) or 2.1 yd (Game Golf, R^2 0.15). No quote. Do not turn this into "speed lowers your handicap".
- **S18** **UNVERIFIED.** Broadie, Every Shot Counts: 20 extra yd is worth about 0.8 strokes per round (tour), 1.3 (80-golfer), 1.6 (90), 2.3 (100). Secondary sites only; book not read. One other search summary gives 0.6 for an average amateur. Derived: 1.6 / 20 = 0.080 per yard per round, near S16 (0.098) and below S15's arithmetic (0.092).
  https://golfingfocus.com/should-beginners-high-handicappers-use-a-driver-yes-yes/ (summary). No quote.
- **S19** Derived from S7 and S16 (amateur 0.098, rounded to 0.1). Per 1 mph: 2 yd gives 0.20 strokes per round, 3 yd gives 0.29. Per 5 mph: about 1.0 to 1.5. Label as an estimate from averages.

## D. Speed training: what studies measured

Peer reviewed:
- **S20** Johansen et al., "Effects of Physical Training Interventions on Golf Shot Performance", Sports Medicine, published 2026-08-27. 33 studies, 798 golfers, interventions of at least 4 weeks. Controlled pooled gains: club speed 1.05 m/s (95% CI 0.39 to 1.71), ball speed 2.20 m/s, carry 9.33 m, total 10.55 m. Derived: 2.3 mph (0.9 to 3.8) club, 4.9 mph ball, 10.2 yd carry, 11.5 yd total. Certainty low. This is physical training in general, not overspeed alone.
  https://link.springer.com/article/10.1007/s40279-026-02531-3 (full text). DOI 10.1007/s40279-026-02531-3.
  Quote: "The certainty of evidence was low for all controlled outcomes"
- **S21** Uthoff, Sommerfield and Pichardo, J Strength Cond Res 35(9), 2021, systematic review of 20 resistance-training studies: combined general and golf-specific training averaged 4.1% club speed, general strength alone 1.6%. Derived: at 93 mph, about 3.8 and 1.5 mph.
  https://pubmed.ncbi.nlm.nih.gov/34224506/ (abstract).
  Quote: "adaptations vary depending on the type and intensity of training"
- **S22** Hébert-Losier and Wardell, Sports Biomechanics 23(6), 2024. 12 golfers, handicap under 3. SuperSpeed weighted-club WARM-UP, acute: +2.6 mph club speed on the first set, no significant ball speed change, fading after it. Not a training effect. Funding not checked.
  https://pubmed.ncbi.nlm.nih.gov/36112940/ (abstract). DOI 10.1080/14763141.2021.1887344.
  Quote: "There was no significant change in ball speed"
- Also in the literature, abstracts give no mph: Oranchuk et al. 2020 (12 college golfers, 8 weeks, average club speed up against control, peak not significant, https://pubmed.ncbi.nlm.nih.gov/29461422/); Parker et al. 2017 (20 pre-elite golfers, 9 weeks, neither group gained club speed, https://pubmed.ncbi.nlm.nih.gov/29238597/).
- Warm-up, Fradkin et al. 2004 (issue #154 link, PubMed 15562177): abstract reports 12.8% to 24% gains stated as "3-6 m/s" and "7-10 m/s", measured by 2D video. These are far outside every other study (my view). Do not use.

Company run, not peer reviewed:
- **S23** Par4Success (training business), "Low Volume Overspeed Training", 2019, two in-house randomized trials. 6 weeks, 29 golfers: average +1.8 mph (2.04%). 8 weeks, 17 golfers: +2.9 mph in the three-stick group with one outlier, 1.6 without; 0.7 mph one-stick; neither significant.
  https://par4success.com/wp-content/uploads/2019/09/Overspeed-Training-Low-Volume-Protocol-Research-1.pdf (full text).
  Quote: "The average CHS increase across all groups was 1.8 mph"
- **S24** SuperSpeed Golf (seller), research page, studies led by its own Director of Research, 6 weeks: +5 mph club speed (15 recreational golfers), +6 mph (on-course study, sample not on the page), +4 mph (11 golfers), +8 mph (9 juniors). The page shows no control groups for these.
  https://superspeedgolf.com/pages/does-overspeed-training-work (full text).
  Quote: "Fifteen recreational golfers were measured with Trackman"

## Page instructions

No fetched page held an instruction aimed at an AI. Pages carried marketing, sale and cookie text only.

## G. Gaps

- **G1** The USGA 2.84 / 2.02 document: not read (403). No other governing-body or peer-reviewed yards-per-mph coefficient was read.
- **G2** A yards-per-mph figure split by carry and total, from measured amateurs: none read. S8 is MODELED.
- **G3** Peer-reviewed overspeed training trial over weeks with mph: none found (PubMed and web search, limited). Bishop et al. 2026 (Prof Strength Cond J 76, strength vs strength plus swing speed work, groups of 5 and 6) is listed in S20's references; full text not read.
- **G4** Strokes value by handicap band: S16 gives one amateur average. Scaling it by handicap or speed is MODELED. S18's band values are UNVERIFIED.
- **G5** Effect of added speed on accuracy and strike, and so net score: no source measures it for a golfer who trains. S16 holds fairway hit constant.
- **G6** Club speed by age, and measured amateur speed with a stated sample: TrackMan states no sample (S9). No primary Arccos speed data found.
- **G7** Realistic gain for an older or high-handicap golfer: S20 pools mixed groups. Subgroup values not read.
Search coverage was limited, so "none found" is not proof that none exists.
