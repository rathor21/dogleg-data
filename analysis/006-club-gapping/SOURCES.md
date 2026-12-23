# Tool 006 source log: distance by handicap gapping chart

Issue #75. All pages read 2026-12-21 unless noted. Quotes are under 15 words. "Derived" lines are my arithmetic, not a source claim.
Reuse: tool 004 already sources TrackMan 2023 tour tables, the Combine 14.5 driver, and Optimizer defaults (see analysis/004-ball-flight-laws/presets.py and data.py). This log adds only the handicap-banded values 004 lacks.
Reading note: WebFetch returns a small-model summary of each page, not raw text. Tables below are as that summary reported them.

## A. Club speed by handicap (TrackMan)

- **S1** TrackMan blog, driver club speed, male, Combine averages: scratch 110, 5 hcp 101, 10 hcp 95, average 14.5 hcp 94, bogey 92 mph. https://www.trackman.com/blog/what-is-club-speed
  Quote: "Increasing Club Speed is the equivalent to adding more potential distance."
  Confirms the issue values. The page gives them as driver speed only. No iron speeds by handicap exist on the page.
- **S2** Same page, driver, female: scratch 90, 5 hcp 87, 10 hcp 83, 15 hcp 79 mph. Driver only.
- **S3** Same page, irons: PGA Tour 6-iron 94 mph; LPGA Tour 6-iron 80 mph; TrackMan default 6-iron 80 mph; default pitching wedge 72 mph. No handicap tie. Tour driver 115 mph is also stated in the issue; the page text I received did not list it, so it rests on S9. LPGA driver 96 mph (issue) is **UNVERIFIED**, not in the fetched text.
  Conflict flag: the issue called 6-iron 80 and PW 72 the "average male" values. The page calls them defaults and gives LPGA 6-iron as 80 too. Treat 80/72 as a TrackMan default, not a measured male average.
- **S3d** Derived: default amateur ratios to the 94 mph driver: 6-iron 80/94 = 0.851; PW 72/94 = 0.766. Tour 6-iron 94/115 = 0.817. LPGA 6-iron 80/96 = 0.833 (uses the unverified 96).

## B. Carry by handicap per club

- **S4** Golf Monthly 2026, men's 7-iron carry, citing Shot Scope: scratch 178, 5 hcp 164, 10 hcp 161, 15 hcp 154, 20 hcp 146, 25 hcp 132 yd. Overall amateur average 155 yd. https://www.golfmonthly.com/features/average-amateur-golfer-distance-7-iron-2026
  Quote: "The average amateur golfer hits their 7-iron 155 yards"
  Confirms the issue's five values and adds 25 hcp. Shot Scope's own page was not readable (Troon mirror returned 404), so the Shot Scope link is second-hand.
- **S5** Golf Monthly 2026, women's 7-iron carry, citing Shot Scope: scratch 149, 5: 138, 10: 126, 15: 119, 20: 107, 25: 103, 30: 98 yd. https://www.golfmonthly.com/features/how-far-does-the-average-female-golfer-hit-their-7-iron-in-2026
  Quote: "scratch golfers averaging 149 yards"
- **S6** Golf Monthly 2026-07-10, pitching wedge carry, citing Shot Scope (gender not stated in my read; assume men, **UNVERIFIED**): 0: 141, 5: 126, 10: 127, 15: 121, 20: 108, 25: 90 yd. Average 118 yd. https://www.golfmonthly.com/features/how-far-amateur-golfer-hit-pitching-wedge-2026
  Quote: "The average amateur golfer hits their pitching wedge 118 yards."
  Data flaw: 5 hcp (126) is below 10 hcp (127). Do not fit this series raw.
- **S7** Takomo Golf, men's carry by handicap, 4-iron to PW (secondary, cites Shot Scope, Golf Monthly, MyGolfSpy; no date). https://takomogolf.com/blogs/articles/iron-distances
  Quote: "All yardages below are carry distances."
  Scratch / 10 / 15 / 20 / 25 hcp, yd: 4i 205/182/168/155/140; 5i 195/173/160/147/133; 6i 185/165/151/138/126; 7i 175/158/143/130/118; 8i 162/146/132/120/108; 9i 150/133/120/109/98; PW 138/120/108/98/88.
  Women, by skill (beginner / mid / low), from "Golfing Focus and GreenCard Golf": 7i 72/90/107; PW 50/67/78; 4i 95/115/135. Skill bands, not handicaps.
  Status: secondary, no primary table behind it. Use only as a cross-check, not as a model input.
- **S8** Shot Scope driver carry, scratch 258.1 and 20+ 211.4 yd (issue). **UNVERIFIED.** A search found no Shot Scope driver carry by handicap. The only driver figure was 236 yd total distance with no handicap tie.
- **S8b** Arccos 2026 annual report, via search summary only: driver total distance (carry plus roll) 250.0 yd at 0-4.9 hcp, 184.9 yd at 30+. About 10 million tee shots in 2025. **UNVERIFIED on the page**; total distance, not carry. https://uk.arccosgolf.com/blogs/community/does-distance-or-accuracy-matter-more-in-golf-the-data-decides
  Same search: Arccos 2023 report, men 225 yd, women 178.1 yd average. Total distance. Arccos publishes no per-club carry by handicap that I could read.
- **S9** Golf Monthly, PGA Tour by club, TrackMan, club speed / ball speed / carry: driver 115/171/282; 3w 110/162/249; 5w 106/156/236; hybrid 102/149/231; 3i 100/145/218; 4i 98/140/209; 5i 96/135/199; 6i 94/130/188; 7i 92/123/176; 8i 89/118/164; 9i 87/112/152; PW 84/104/142 (mph/mph/yd). https://www.golfmonthly.com/tour/how-far-pga-tour-players-hit-every-club-in-the-bag
  Quote: "PGA Tour pros' club speed was usually around 115mph with a driver"
  Table label says TrackMan 2024; text says 2023 for driver and 3w. Year is inconsistent. Overlaps 004's TrackMan 2023 tour table; check that 004 matches before reuse. 7i row matches the separate Golf Monthly 7-iron page (92 mph, 123 mph, 176 yd; https://golfmonthly.com/features/how-far-does-the-average-pga-tour-player-hit-his-7-iron).
- **S9d** Derived tour speed ratio to driver (S9): 3w 0.957, 5w 0.922, hybrid 0.887, 3i 0.870, 4i 0.852, 5i 0.835, 6i 0.817, 7i 0.800, 8i 0.774, 9i 0.757, PW 0.730.

## C. USGA R22-01

- **S10** USGA R22-01 "Launch conditions of male and female golfers of different skill levels." The PDF returned HTTP 403 on usga.org and on the digital-plt.usga.org mirror; the supplemental-reports index page also returned 403. https://usga.org/content/dam/usga/pdf/Equipment/R22-01%20Launch%20conditions%20of%20male%20and%20female%20golfers%20of%20different%20skill%20levels.pdf
  **UNVERIFIED**: I read no values from the report. A search summary of snippets says: pro female driver club speed 93.8 +/- 3.8 mph vs male 113.7 +/- 4.6; female sample 1,667 driver and 897 6-iron shots; male 16,832 driver and 3,010 6-iron shots; most male data is PGA Tour TrackMan 2018. Summary of search snippets, not the page.
  Same summary cites a companion USGA/R&A document, driver averages (club mph / ball mph / launch deg): PGA Tour 113/167/10.9; LPGA 94/140/13.2; male amateur 93/133/12.6; female amateur 72/103/12.2. **UNVERIFIED**, document not named or opened.

## D. Gapping guidance (teaching reference)

- **S11** GOLF.com, L. Kerr-Dineen, "What is gapping": about 10 yd between clubs is "pretty much standard"; GOLFTEC's B. Skupaka: a club for roughly every 20 yd between longest iron and shortest wood. https://golf.com/gear/what-is-gapping-why-is-it-costing-you-shots/
  No loft gap given.
- **S12** Golf Monthly, "What is the correct gapping in golf": "aim for around 8-10 yards between clubs". https://www.golfmonthly.com/features/what-is-the-correct-gapping-in-golf
  No loft number given.
- **S13** GOLF.com club-gapping article named in the issue: no yard or loft gap stated; it urges knowing carry for every club. https://golf.com/gear/club-gapping-key-to-lower-scores/
  Quote: "knowing how far you hit the golf ball with each club in your bag."
- **S14** Search summary only, **UNVERIFIED**: MyGolfSpy, Dick's, Scheels pages list 8-15 yd gaps, 10-15 yd as the traditional setup, and a 3 yd per degree of loft rule of thumb (so 4 degrees is about 12 yd). Also a fitter method of 7-iron ball speed divided by 10. No page read. No TrackMan, Titleist, or PING gapping figure found.
  Derived check of the 3 yd per degree rule against S9: tour 7i to 8i loft step is not in S9, so it cannot be tested. Not usable as a model input.

## E. Club speed down the bag

- **S15** Golf Digest speed-rule article: average 7-iron to driver ratio 1.18 (driver speed is about 1.18 x 7-iron speed). Page returned HTTP 403. **UNVERIFIED**, from a search summary. https://www.golfdigest.com/story/hit-your-irons-farther-by-learning-this-simple-speed-rule-most-golfers-arent-aware-of
  Derived: 1/1.18 = 0.847 for 7i/driver, against tour 0.800 (S9d) and TrackMan default 6i/driver 0.851 (S3d).
- **S16** Rules of Handicapping, definitions, "Bogey Player" (R&A/USGA): Handicap Index of approximately 20.0 for men, approximately 24.0 for women. Unit: Handicap Index. Read 2026-12-21. https://www.randa.org/roh/definitions
  Quote: "Handicap Index of approximately 20.0 for men and approximately 24.0 for women"
  Mapping note: TrackMan (S1) gives bogey 92 mph with no handicap and does not define "bogey" (page read, no number). Taking TrackMan's bogey as the USGA bogey player (men about 20) is an ASSUMPTION. Note S1 lists "average" at 14.5 and bogey at 92, so bogey sits at or above 14.5 hcp in the table, consistent with 20. The older USGA manual wording (Course Handicap about 20 men, about 24 women, rule-14370 page) came from a search summary only; that page returned HTTP 403, **UNVERIFIED**.
- No amateur-by-handicap iron speed table found. Amateur ratios exist only as the TrackMan default pair in S3.

## Conflicts (logged, not resolved)

1. 7-iron carry by handicap: Golf Monthly/Shot Scope (S4) vs Takomo (S7). Scratch 178 vs 175; 10 hcp 161 vs 158; 15 hcp 154 vs 143; 20 hcp 146 vs 130; 25 hcp 132 vs 118. The gap widens with handicap. S4 is the nearer source; one search summary suggested the 146 may be total distance, not carry. Unresolved.
2. Women's 7-iron: Shot Scope scratch 149 (S5) vs Takomo "low-HCP" 107 (S7, different bands). Not comparable.
2a. Carry or total (2026-12-22): Golf Monthly's all-clubs page prints the S4 and S6 numbers for men (7-iron 178/164/161/154/146/132, wedge 141/126/127/121/108/90) under a "Total Distances" heading, updated 2025-03-27, https://www.golfmonthly.com/features/the-game/how-far-do-average-golfers-actually-hit-it-123891. S4's page, reopened the same day, calls the same 7-iron numbers carry. Both cite Shot Scope. If they are totals, the model's shortfall against them (10 to 20 yd) shrinks by the roll. Values unchanged. This is the doubt item 1 raised about the 146.
3. PW series (S6) is non-monotonic (126 at 5 hcp, 127 at 10 hcp).
4. 6-iron 80 and PW 72 mph: the issue calls them average male; TrackMan calls them defaults (S3). LPGA 6-iron is also 80.
5. Tour table year: 2023 vs 2024 (S9).
6. Gap targets: 10 yd (S11), 8-10 yd (S12), 8-15 yd (S14, unverified). Tour 7i to 8i to 9i to PW carry gaps are 12, 12, 10 yd (derived from S9), so a 10 yd rule holds only for fast swingers.

## Gaps (what the model must treat as MODELED)

- Per-club club speed by handicap is MODELED. Source it only for driver (S1, S2). Irons scale from driver by a ratio taken from S9d, S3d, and the unverified S15; no amateur table exists.
- Wood, hybrid, and 3i-5i carry by handicap: no Shot Scope or Arccos carry read. S7 is secondary. These come from the 004 ball flight model.
- Wedge carry beyond PW (GW, SW, LW) by handicap: nothing sourced. MODELED.
- Driver carry by handicap: S8 and S8b are unverified or total distance. MODELED, with S1 and S2 feeding speed.
- Female carry by club other than 7-iron: S5 gives only the 7-iron. S7 uses skill bands. MODELED.
- USGA R22-01 values: unread (403). Ball speed, launch, and spin by skill band are MODELED from the 004 presets.
- Loft gap guidance, and any TrackMan, Titleist, or PING gapping advice: none confirmed.
- 30 handicap, men, 7-iron and wedge carry: no source found (searched 2026-12-22). `carry_by_handicap` runs the 20 to 25 line on: 7-iron 118 yd, wedge 72 yd, MODELED. The wedge figure rests on one 18 yd step and is weak. Women's 7-iron has a printed 30 (98 yd, S5).
- Shot Scope's own pages: not read. Every Shot Scope value here is second-hand through Golf Monthly.
- Validation: check modeled 7-iron and PW carry against S4, S5, and S6 per handicap, and driver speed against S1 and S2.

## Page instructions

No fetched page held an instruction aimed at an AI. Pages carried only sign-up, newsletter, and booking prompts.
