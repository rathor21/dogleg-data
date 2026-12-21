# Tool 008 source log: where should I aim, approach shot aim sandbox

Issue #14. All pages read 2026-12-21. Quotes are under 15 words. "Derived" lines are my arithmetic, not a source claim.
Reading note: WebFetch returns a small-model summary of each page, not raw text. Values are as that summary reported them. The Broadie PDF was downloaded and read locally with pdftotext, so S1 values are direct.

## Reuse (not refetched)

- docs/sources/003_Source_Log.md Anchor 1: approach proximity by handicap near 150-160 yd (Arccos 10 hcp 62 ft at 125-149 yd; 50% GIR distance scratch 165, 5 hcp 147, 10 hcp 129, 15 hcp 110, 20 hcp 92 yd). Use for radial scale per tier.
- 003 Anchor 2: Broadie distance-to-direction error ratio about 3:1 for amateur short game and sand (Table 2 dist/dir 3.1 to 3.3). Approach-iron ratio is unsourced, modeled 2:1 to 3.5:1. Still the weakest link.
- 003 Anchor 5: three-putt rate by handicap; amateur up-and-down and sand save (weak, search summary only).
- 003 Anchor 8: putts by distance (Tour make and three-putt, Shot Scope make % by handicap and distance band).
- 003 Anchor 7 and 10: Tour proximity 150-175 yd, Tour scramble 58%, sand save about 50%.
- analysis/007-strokes-benchmark/SOURCES.md S5 to S8: Shot Scope and Arccos GIR and proximity by band (50-100 and 100-150 yd at scratch/10/20). Not refetched.

## A. Dispersion width by handicap (the gap)

- **S1** Broadie (2008), "Assessing Golfer Performance Using Golfmetrics", Science and Golf V, Table 1. Standard deviation of direction, sigma(alpha), in degrees, on long tee shots: Pro (64-79) 4.0; Am1 (70-83) 5.4; Am2 (84-97) 6.4; Am3 (97-120) 8.1. Group labels are 18-hole score ranges. Same table: 75th percentile tee distance 297/248/237/216 yd. https://business.columbia.edu/sites/default/files-efs/pubfiles/2851/broadie_wscg_v_200802.pdf
  Quote: "A shot with a +4 (deg) error will finish 14 yds to the right"
  This is a primary, numeric, standard-deviation value of the lateral angle by skill band, scaling linearly with distance (angle, not yards). Measured on driver tee shots, not approach irons. Transfer to irons is an assumption, UNVERIFIED. No handicap index given, only score range.
- **S1b** Same paper, Figure 2 regression across individual golfers: sigma(alpha) = -0.0315 x d0.75 + 13.223 degrees, d0.75 in yd, plotted for 160 to 340 yd. Longer hitters are straighter.
- **S1c** Same paper, Table 2, 100-150 yd shots, median fractional remaining length (distance to hole over starting distance), fairway / rough: Pro1 5.4% / 11.1%; Am1 8.7% / 10.4%; Am2 12.0% / 13.5%; Am3 17.3% / 18.4%. Percent on green, fairway / rough: Pro1 85 / 63; Am1 63 / 53; Am2 46 / 34; Am3 25 / 25. Radial scale, not split by axis. Figure 5 holds 50% ellipses for Am1 and Am2 at 100-150 yd, with no printed axis values.
  Quote: "half of the next shots will start within 20 (33) ft of the hole"
- Derived (S1, my arithmetic, 150 yd times tan of sigma(alpha), assuming tee-shot angle applies to a 150 yd iron): lateral SD about 10.5 yd (Pro), 14.2 yd (Am1), 16.8 yd (Am2), 21.3 yd (Am3). Treat as an upper-bound style estimate, UNVERIFIED for irons.
- **S2** GolfTEC data in Golf.com, "key lowering handicap stats", published 2022-09-03. 7-iron dispersion, measured as average distance from the center of the target; depth: scratch 36 ft, 8 hcp 56 ft, 13 hcp 90 ft. Width: numbers sit in a chart image. Prose says 8 hcp width is about 3 ft narrower than 13 hcp. Worst 30% of mishits were removed. https://golf.com/instruction/approach-shots/key-lowering-handicap-stats-golftec/
  Quote: "hitting the ball straight isn't enough"
  Not a standard deviation and trimmed, so tighter than raw spread. Article says 8 hcp depth is "close to 40 percent" above scratch, while 56 vs 36 ft is 56%. Internal conflict.
- **S3** GolfTEC blog, "How to hit better 100-yard approach shots", published 2025-10-14. Depth dispersion at 100 yd, front-to-back spread of landing spots, by score group: 70s about 6 yd; 80s about 10 yd; 90s up to 20 yd. No lateral values, no handicap. https://golftec.com/blog-posts/how-to-hit-better-100-yard-approach-shots-a-data-driven-guide
  Quote: "The higher your dispersion, the more you should favor a target past the pin."
  Measure type (SD, range, or average) not stated.
- **S4** HackMotion, "Shot Dispersion in Golf", no date shown. Table of approximate width / depth in yd: scratch 15-20 / 10-15; 5 hcp 20-25 / 15-20; 10 hcp 25-30 / 20-25; 15 hcp 30-35 / 25-30; 20 hcp 35-40 / 30-35; 25 hcp 40-45 / 35-40. https://hackmotion.com/shot-dispersion-in-golf/
  Quote: "Shot dispersion is the average of your misses."
  No data source, club, or method stated. Not a primary source. UNVERIFIED as measurement. Use only as a sanity bound.
- **S5** Shot Scope via MyGolfSpy, "The Stock Yardage Myth", date not read. Search summary only: a 15 hcp finishes within 5 yd of their own 7-iron average about 14% of the time. Page returned 403. **UNVERIFIED**. https://mygolfspy.com/news-opinion/instruction/the-stock-yardage-myth-how-often-amateurs-actually-hit-their-number/
- **S6** Arccos, "Course Management 101", published 2018-11-08. Average proximity to hole, feet, by handicap, 60-80 yd / 100-120 yd: 0-5 41.38 / 48.82; 6-10 45.20 / 54.56; 11-15 50.49 / 61.85; 16-20 55.21 (printed "yards", likely feet) / 70.76; 20+ 62.43 / 83.46. https://uk.arccosgolf.com/blogs/community/course-management-101-what-layup-yardage-is-your-sweet-spot
  Quote: "Every handicap bracket hits it closer from 60-80 yards versus 100-120 yards."
  Confirms the values you gave. Radial proximity only.

## B. Hazard and miss costs (secondary)

- **S7** Golf Monthly, Arccos data, published 2024-07-01. Up-and-down within 25 yd, rough / bunker: scratch 59/39%; 5 hcp 46/28%; 10 hcp 37/21%; 15 hcp 29/17%; 20 hcp 23/13%. Tour inside 10 yd: 65% from bunker, 87% from other lies. Bunker costs "at least 0.2 shots" more than rough inside 20 yd. https://www.golfmonthly.com/features/is-it-better-to-miss-the-green-in-the-bunker-or-rough-the-data-is-clear-cut
  Quote: "will cost you at least 0.2 shots on average"
  No strokes to hole out by handicap on the page. Fringe not covered.
- **S8** Shot Scope via MyGolfSpy bunker case study, search summary only, **UNVERIFIED**: 2 hcp 2.68 shots to finish once out of the bunker; 26 hcp 3.54. Definition disputed in comments. Page not opened.
- **S9** Water penalty from an approach: no amateur source found. Rules penalty is one stroke (USGA/R&A, search summary, **UNVERIFIED**). Cost is the stroke plus the next shot from the drop. Model it from the strokes-to-hole-out curve at the drop distance. Anchor 10 of the 003 log holds Broadie Tour figures (bunker 10 yd 2.47, rough 100 yd 3.02), also search summary only.

## Conflicts and gaps

- No source publishes lateral and depth dispersion in yards for approach shots by handicap as a standard deviation. Closest primary value is S1 (SD of direction angle by skill band, tee shots).
- S2 and S4 give width and depth but are average-miss or unsourced, and are not SDs. S3 and S4 differ in scale: S4 depth at scratch 10-15 yd, S3 depth for 70s shooters 6 yd at 100 yd.
- Direction-to-distance ratio for irons stays at the 003 modeled range 2:1 to 3.5:1. S2 depth over width cannot test it because width is missing.
- Skill bands are score ranges (S1, S3) or handicap (S2, S4, S6). Mapping to index is an assumption.
- Broadie and Ko (2009 Winter Simulation Conference) holds per-skill distance and direction error parameters. The PDF would not download, so the values are not read. Worth a follow-up with another mirror.
- No amateur water penalty cost, no fringe cost.

## Pages holding instructions

none
