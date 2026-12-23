# Tool 007 source log: where do I lose strokes, handicap benchmark

Issue #76. All pages read 2026-12-21 unless noted. Quotes are under 15 words. "Derived" lines are my arithmetic, not a source claim.
Reuse: analysis/002-tee-shot-distance/data.py and docs/sources/002_Source_Log.md already hold Broadie 2008 Tables 1 and 2 (anchors B, D), Broadie 2011 ShotLink Table 9 tour expected-strokes curves, and Shot Scope par-4 benchmarks by handicap (anchor E). Not refetched. This log adds Broadie 2008 Table 4 and the per-band stat lines.
Reading note: WebFetch returns a small-model summary of each page, not raw text. Values below are as that summary reported them. Broadie PDFs were downloaded and read locally with pdftotext, so those values are direct.

## A. Share of the strokes gap by category (strokes gained, handicap to handicap)

- **S1** Golf Monthly, "Want to save 5 shots a round", Arccos data, published 2024-02-22. Per round, 15 vs 20 hcp: GIR 4.9 vs 3.6; doubles or worse 4.5 vs 6.6; birdies 0.5 vs 0.3. Share of the 5-shot gap: approach 38%, driving 26%, short game 16%, putting 20%. Proximity 33 ft vs 36 ft (about 3 ft). https://golfmonthly.com/features/want-to-save-5-shots-a-round-new-data-reveals-the-key-differences-between-15-and-20-handicappers
  Quote: "reducing the big scores is far more valuable"
  Confirms every issue value. The issue's link (how-do-you-compare-to-a-15-handicap-golfer) is a different article, see S5. Putting totals and fairway % are not on this page.
- **S2** Golf Monthly, "12 handicap vs scratch", Arccos (750 million shots), published 2023-08-30. Share of the roughly 12-shot gap: approach 40%, off the tee 28%, around the green 16%, putting 16%. https://www.golfmonthly.com/features/12-handicap-vs-scratch-how-do-the-stats-compare
  Quote: "It's hitting into greens where scratch players excel"
  Same page, per round scratch vs 12 hcp: fairways 51% vs 45%; GIR 10.08 vs 5.58; putts 30.7 vs 34; doubles or worse 0.7 vs 3.5; birdies about 2.2 vs 0.6; bogeys 4.6 vs 8.1; up-and-down within 25 yd "over half" vs "just over a third". Penalties not given.
- **S3** Arccos, "Race to scratch", 14 golfers from 17M+ rounds, published 2024-02-28. Annual strokes gained improvement, 5 hcp to scratch: drive 0.81, approach 1.02, short 0.42, putt 0.25 (total 2.5). Alternative share (negatives zeroed): drive 23%, approach 36%, short 25%, putt 16%. https://www.arccosgolf.com/blogs/community/the-race-to-scratch-what-it-takes-for-a-5-handicap-to-reach-scratch
  Quote: "if you want to get to scratch, you need a strong approach game."
  Small sample, improvement over time, not a cross-section of golfers at 5 hcp and 0 hcp. Cohort start hcp 6.1.
- **S4** Golf Digest via search summary only, **UNVERIFIED**: Arccos Strokes Gained Analytics example, 15 to 10 hcp needs about 1 shot off the tee and 3.5 around the green. Page not read. https://www.golfdigest.com/story/want-to-know-exactly-how-to-take-your-crushingly-mediocre-15-han
  The "3.5" has no stated unit basis beyond strokes. Treat as a pointer, not an input.

## B. Per-handicap stat lines

- **S5** Golf Monthly, "How do you compare to a 15 handicap", Shot Scope paid partnership, published 2024-06-17. 15 hcp per round: fairways 8.46; GIR 3.78; birdies 0.36; doubles or worse 4.68; three-putt once per 9.7 holes; makes under 60% from 6 ft. Proximity 59 ft from 100 yd, 92 ft from 150 yd, 169 ft from 200 yd, 18 ft inside 50 yd. https://www.golfmonthly.com/features/how-do-you-compare-to-a-15-handicap-golfer
  Quote: "15 handicap golfers drive it shorter than you might think on average"
  Issue said this page carries the Arccos 20 vs 15 table. It does not. It carries no 20 hcp data and no gap shares.
- **S6** Golf Monthly, "Scratch vs 10 vs 20", Shot Scope, last updated 2025-04-06 (no original date). https://www.golfmonthly.com/features/scratch-vs-10-vs-20-handicap-how-the-stats-compare
  Quote: "What is it they say about better players keeping big number off the scorecard?"
  Scratch / 10 / 20 hcp: fairways 50/48/45%; driver 285/259/225 yd; GIR 59/32/14%; up-and-down 54/39/31%; sand save 37/20/15%; putts per round 29.9/31.2/33.4; putts per GIR 1.85/2.01/2.16; 3-putt 3/7/13%; birdies 2.34/0.72/0.36; bogeys 3.87/7.2/7.38; doubles or worse 0.27/2.88/6.66. Proximity 50-100 yd 26/41/49 ft; 100-150 yd 38/57/81 ft. No penalties, no score average, no strokes gained.
- **S7** Golf Monthly, GIR 5/10/15, Shot Scope 2026 data, published 2026-09-11. GIR 41% (about 7 per round), 32%, 21% (about 3 per round). https://www.golfmonthly.com/features/how-many-greens-in-regulation-5-10-and-15-handicap-golfers
  Quote: "That translates to three greens in regulation, four less than a 5-handicap golfer."
- **S8** Golf Monthly, "Scratch vs 18 handicap", Arccos (540M shots, 11.5M rounds), last updated 2023-10-24. Scratch vs 18 hcp: fairways 51% vs 42%; GIR 10 vs 4 per round (56% vs 23%); 1-putts 5.2 vs 3.1; 3-plus putts 1.3 vs 3.7; doubles or worse 0.7 vs 5.7; birdies 2.2 vs 0.4. Up-and-down 0-25 yd 57% vs 26%; sand 0-25 yd 39% vs 15%. https://www.golfmonthly.com/features/scratch-vs-18-handicap-how-the-stats-compare
  Quote: "the longer the hole is, the more strokes a scratch golfer gains"
  No penalties and no strokes gained by category.
- **S9** Shot Scope par-4 and putting by band, via search summary of Golf Monthly and MyGolfSpy, **UNVERIFIED** here. Putts per round 5/10/15/20/25 hcp: 30.3 or 32.1 (sources conflict), 31.2, 32.1, 33.4, 34.3. 25 hcp fairways and GIR: no percentage found. The par-4 table (0 to 25 hcp: score 4.2 to 5.9, GIR 52% to 9%) is already read in 002 anchor E (MyGolfSpy, 2025-01-03).
- **S10** Arccos via search summary, **UNVERIFIED**: 16-20 hcp three-putt rate 19% vs 8% scratch; 10 hcp GIR 34% vs scratch 58%; driving distance 209 yd (16-20 hcp) vs 243 yd (0-5). Secondary source, not named, not opened.
- Derived (S6, 10 to 20 hcp): fairways -3 pts; GIR -18 pts; up-and-down -8 pts; putts +2.2; three-putt +6 pts; doubles or worse +3.78 per round; proximity 100-150 yd +24 ft.

## C. Strokes gained by category versus a baseline (Broadie)

- **S11** Broadie (2008), "Assessing Golfer Performance Using Golfmetrics", Science and Golf V, Table 4, total shot value per 18-hole round vs a scratch golfer. Groups by 18-hole score: Pro1 64-71, Pro2 72-79, Am1 70-83, Am2 84-97, Am3 98-120. https://www.columbia.edu/~mnb2/broadie/Assets/broadie_wscg_v_200804.pdf
  Quote: "Comparing any two amateur groups shows that the long game is the most important factor"
  Putting / long game (over 100 yd) / short game / sand game / total, strokes per round: Pro1 1.4/7.1/0.6/0.5/9.6; Pro2 -0.4/5.0/-0.5/0.2/4.3; Am1 -0.8/-2.2/-0.8/-0.2/-4.0; Am2 -2.3/-9.3/-3.4/-0.6/-15.5; Am3 -5.1/-17.5/-7.3/-1.1/-31.0. Read directly from the PDF with pdftotext on 2026-12-21.
  Caveats: bands are score ranges, not Handicap Index. Data is a single collection of unnamed vintage, tour data from PGA events. Long game and short game split at 100 yd, so "long game" merges driving and approach.
- **S11d** Derived from S11, Am1 to Am2 (11.5 strokes): long game 7.1 (62%), short game 2.6 (23%), putting 1.5 (13%), sand 0.4 (3%). Am2 to Am3 (15.5 strokes): long 8.2 (53%), short 3.9 (25%), putting 2.8 (18%), sand 0.5 (3%).
- **S12** Same paper, text: 90-golfers one-putt 50% of the time from 5 ft; tour from 8 ft. Average two-putt distance 19 ft for 90-golfers vs 33 ft tour. Quote: "Amateur 90-golfers three-putt about 2.3 times per round" (Broadie 2012, Interfaces 42(2), 146-165, same author, tour data; read directly from the PDF). https://business.columbia.edu/sites/default/files-efs/pubfiles/4996/assessing_golfer_performance.full.pdf
- **S13** Broadie (2012) Interfaces: long game (over 100 yd) explains about two-thirds of score variability among tour golfers. Tour only. Same URL as S12.
- **S14** Shot Scope strokes gained by handicap (0/5/10/15/20/25 benchmark groups, four categories: Off the Tee, Approach, Around the Green, Putting). The app offers these groups (2021 launch coverage, via search summary). https://thegolfnewsnet.com/golfnewsnetteam/2021/07/12/shot-scope-users-can-now-benchmark-their-strokes-gained-against-a-variety-of-skill-levels-123431/
  **UNVERIFIED** for values. No page lists the per-category numbers per band. The URL above was copied from search results and not opened. 002 anchor D records the Shot Scope strokes gained ebook as unreadable.

## D. Expected-strokes baselines

- **S15** Tour: Broadie (2011) ShotLink Table 9, already in 002 data.py (TOUR_CURVES) and 002 anchor D. Not refetched. The Interfaces 2012 PDF (S12) holds Table B.1 with tour strokes to hole out by distance for tee, fairway, rough, sand, recovery (8M+ shots, 2003-2010). Same family of numbers.
- **S16** Amateur: no published expected-strokes table by handicap found. Nearest is Broadie 2008 Table 2 (proximity and green-hit % by score band, in 002 anchor D) and Table 4 (S11). Converting either to strokes to hole out is MODELED.
- **S17** Lou Stagner and DECADE posts, via search only, **UNVERIFIED**: no table found. Stagner's own newsletter #56 (5 index only, table behind a paywall) is logged in 002 anchor E as FAILED.

## E. Mapping GIR, putts, fairways to strokes gained

- **S18** GOLF.com, Nick Dimengo citing Lou Stagner and Arccos, published 2024-03-20. Reported strokes per round: 15 hcp, about 8 for hitting half of GIR; 5 hcp about 5; 10 hcp about 6. Fairways: about 3 strokes (15 hcp). https://golf.com/instruction/greens-in-regulation-vs-fairways-hit-lou-stagner/
  Quote: "it's clear which stat is more important for the average golfer"
  Ambiguous in the summary: the 5 and 10 hcp values may be the GIR-versus-fairway gap, and the metric is not defined. No sample size. Do not use as a coefficient.
- **S19** Published regression of score on GIR for amateurs: only a 2021 stepwise-regression study (JHSE 16(4)) naming GIR and putt rate as predictors, seen in search snippets, **UNVERIFIED**. No coefficients read. https://rua.ua.es/dspace/bitstream/10045/107171/6/JHSE_16-4_09.pdf
- **S20** Broadie (2012) states strokes gained is an alternative to regression on counting stats (search summary, **UNVERIFIED** wording). A published conversion from GIR, putts, and fairways into per-category strokes gained was not found. Any such mapping in the tool is MODELED.

## F. Handicaps 5, 15 and 25, and the check at 30 (read 2026-12-22)

Each page below was opened and read on 2026-12-22. All Shot Scope pages belong to the series S6 and S7 come from.

- **S7, 25 handicap row.** Same Golf Monthly page as S7, reopened: GIR 59 / 41 / 32 / 21 / 14 / **9**% at 0 / 5 / 10 / 15 / 20 / 25. https://www.golfmonthly.com/features/how-many-greens-in-regulation-5-10-and-15-handicap-golfers
- **S21** Golf Monthly, putts per 18 holes, Shot Scope data, 2025-02-21. Putts at 0 / 5 / 10 / 15 / 20 / 25: 29.9 / 30.3 / 31.2 / 32.1 / 33.4 / **34.3**. https://www.golfmonthly.com/features/how-many-putts-does-the-average-golfer-take-per-18-holes
- **S22** Golf Monthly, short game 2026, Shot Scope data, 2026-12-11. Up-and-down from inside 50 yd: 54 / 47 / 39 / 34 / 31 / **25**%. https://www.golfmonthly.com/features/short-game-2026-amateur-data
- **S23** Golf Monthly, "How Far Do Amateur Golfers Drive The Ball In 2026?", Shot Scope data, 2026-05-29. Driver yd: 285 / 261 / 259 / 236 / 225 / **204**. https://www.golfmonthly.com/features/shot-scope-data-reveals-the-real-secret-to-lower-scores-in-womens-golf
- **S24** Golf Monthly, three-putts by handicap, Shot Scope data, 2024-08-16, updated 2025-04-04. Three-putt % of holes: 3 / 6 / 7 / 11 / 13 / **13**. https://www.golfmonthly.com/features/data-reveals-how-many-3-putts-amateur-golfers-make-per-round
- **S25** Golf Monthly, "3 key differences between a 15 and 25 handicapper", Shot Scope data, 2026-03-23. Double bogey or worse per round: 4.68 at 15, **9.18** at 25. Driver 204 yd at 25 again. https://www.golfmonthly.com/features/3-key-differences-between-a-15-and-25-handicapper
- **S26** Shot Scope, 25 handicap page, 2023-11-17, updated 2025-03-14. Fairways **50%**, GIR 9%, up-and-down 24%, three-putt 13%, driver 204 yd (P-Avg). First-hand check on S7, S23 and S24. https://shotscope.com/blog/practice-green/game-improvement/reduce-your-handicap-25hcp/
- **S27** Shot Scope, 50/50 scenarios, 2026-06-05. Fairways run from 50% (scratch) to **46%** (25 handicap). https://shotscope.com/blog/practice-green/stats-and-data/heads-or-tails-golfs-50-50-scenarios-that-define-your-scores/
- **S28** TheGrint, GIR by handicap, 2013. GIR 10% for 25 to 30 handicaps, **6%** for 30 and up. A check on the modeled 30, never an input. https://thegrint.com/range/2013/03/golf-tips-gir

Not opened: mygolfspy.com and womenandgolf.com (HTTP 403). Their numbers are not used.

**Modeled at 30.** No source prints a 30 handicap Shot Scope stat line. Putts 35.2, up-and-down 19%, driver 183 yd, three-putts 13% and doubles 11.7 carry the 20 to 25 change on. GIR repeats the 14 to 9 ratio: 9 x 9/14 = 5.79%, beside S28's 6%. Fairways hold at 45%.

## Conflicts (logged, not resolved)

1. 15 hcp GIR: Shot Scope 3.78 per round, 21% (S5, S7) vs Arccos 4.9 per round (S1). Different data sets, different players.
2. 20 hcp GIR: Arccos 3.6 (S1) vs Shot Scope 14% or about 2.5 per round (S6) vs 15% on par 4s only (002 anchor E).
3. Fairway % is flat or non-monotonic in handicap: 002 anchor E par-4 table shows 20 hcp 47% above 15 hcp 43%. S6 gives 50/48/45%. Same finding 002 logged.
4. Gap shares differ by pair: 15 to 20 hcp approach 38%, driving 26%, putting 20% (S1); scratch to 12 hcp 40/28/16/16 (S2); Broadie Am1 to Am2 long game 62% (S11d). Category definitions differ (Broadie long game starts at 100 yd and includes driving).
5. Putts at 5 hcp: 30.3 vs 32.1 (S9). 15 hcp 32.1 is from the same summary and looks duplicated.
6. Arccos benchmarks to scratch (S3 summary), Broadie to scratch (S11), Shot Scope to a chosen handicap (S14), the issue to the next level. Baselines are not interchangeable.
7. 25 hcp fairways: 50% (S26) vs 46% (S27), both Shot Scope. S6 has 45% at 20. The ladder holds 45 past 20 and labels it modeled.
8. 5 and 15 hcp: RESOLVED 2026-12-22. The ladder now holds the printed values: driver 261 and 236 (the old line gave 272 and 242), putts 30.3 and 32.1 (30.55 and 32.3), up-and-down 47 and 34 (46.5 and 35), three-putts 6 and 11% (5 and 10), doubles at 15 4.68 (4.77). S21, S22, S23 and S24 each print 0, 10 and 20 handicap values equal to S6's, so the series is the same. S25 prints doubles at 15 and 25 alone. The match for doubles rests on a second-hand table of Shot Scope 2025 data, 0.3 / 1.4 / 2.9 / 4.7 / 6.7 / 9.2 (stevethomasgolf.com, October 2026), which agrees with S6 and S25 to one decimal. Its 1.4 at 5 is second-hand and rounded, so doubles at 5 stay interpolated (1.575).
9. Level by data set at high handicaps: Game Golf, via Today's Golfer (2018-01-11), prints GIR 23% at 20 and 14% at 28, up-and-down 10% and 5%, driver 196 and 171 yd. https://www.todays-golfer.com/news-and-events/general-news/2017/november/how-do-you-really-compare-to-other-golfers/ Higher GIR and lower up-and-down than Shot Scope, not blended.
10. An older Golf Monthly table prints 15% GIR at 25 against S7's 9%. Different vintage; the ladder keeps S7.

## Gaps (treat as MODELED)

- Strokes gained by category for each of 0/5/10/15/20/25/30 hcp: no per-band table from Arccos or Shot Scope. Only gap shares for two pairs (S1, S2) and Broadie score bands (S11).
- 30 hcp: no per-round stat line found anywhere (searched again 2026-12-22). 25 hcp: closed by section F, except fairways.
- Penalty strokes per round by handicap: not found in any read page. Doubles or worse stands in as the proxy.
- Strokes to hole out for amateurs by distance and lie: none (S16).
- Shot Scope values: all second-hand through Golf Monthly or MyGolfSpy. MyGolfSpy "where golfers lose the most strokes" returned HTTP 403 (and the "next handicap level" chart too); unread.
- Mapping from counting stats to category strokes gained (S19, S20).
- Handicap Index vs score-band mapping for Broadie groups. ASSUMPTION needed.

## Page instructions

No fetched page held an instruction aimed at an AI. Pages carried only subscription, partnership, and marketing text.
