# Tool 016 source log: hole-in-one odds

Issue #118. All pages read 2026-12-22. Quotes are under 15 words. "Derived" lines are my arithmetic, not a source claim.
Reading note: (full text) means I fetched the page or file with curl and read its text. (tool) means WebFetch returned a small-model summary. (summary) means I have a web search summary and no page text.

## Read this before modeling
- **No source gives measured ace odds by yardage and handicap.** The tool's numbers are MODELED. Show registry and tour figures as checks.
- **Registry and insurer odds are claims.** No method, sample or period (S1, S2).
- **Tour aces are counted; tour par-3 attempts are not published beside them.** The one attempt count found is a hobby site with a garbled table (S8).
- **Roll matters.** Derived (S12): a rolling ball that would stop up to 2.4 m past the hole can drop at stimp 10, so the catch area is about 15 times the cup. A land-and-stop dispersion model understates odds.
- **Amateur proximity past 100 yd exists by handicap** (S9, S10). It is a mean miss, not a density at the pin. The model needs a distribution shape.
- **Tour proximity excludes shots that miss the green surrounds** (S7). It reads tighter than the full pattern.

## Reuse (not refetched)
- analysis/008-aim-sandbox/SOURCES.md: S1, S1b (Broadie direction SD by score band, tee shots), S1c (100-150 yd remaining fraction, green %), S2, S3 (depth dispersion), S4 (unsourced, use as a bound), S6 (Arccos proximity 60-80 and 100-120 yd by handicap). Its gap holds: no lateral and depth SD by handicap for irons.
- docs/sources/003_Source_Log.md: Anchor 1 (Arccos 10 hcp 62 ft at 125-149 yd; 50% GIR distance 165/147/129/110/92 yd for 0/5/10/15/20), Anchor 2 (distance to direction ratio about 3:1 short game, iron range 2:1 to 3.5:1 modeled).
- analysis/007-strokes-benchmark/SOURCES.md: S5 (15 hcp proximity 59/92/169 ft from 100/150/200 yd), S6 (0/10/20 proximity 50-150 yd).
- analysis/006-club-gapping/SOURCES.md: S4, S5 (7-iron carry by handicap, men and women), S9 (tour carry by club). Picks the club for a yardage.
- analysis/004-ball-flight-laws: docs/sources/004_Source_Log.md Anchor 1 (TrackMan 2023 land angle by club, PGA 7-iron 51 deg, PW 52 deg). data.py ROLL_* is MODELED from a driver chart; its iron and wedge roll is extrapolation. Do not use it for green roll-out.
- analysis/012-putting-speed/SOURCES.md: S1 (Penner level-green deceleration), S4 (stimp table), S6 (capture speed 1.63 m/s center hit, off-center fit, effective width), S7 (restates Holmes 1991, 1.626 m/s), S8 (ball at least 1.680 in), S9 (hole 4 1/4 in, secondhand), S15, S16 (green speeds).
- analysis/015-make-putt/SOURCES.md: S13, S14 (cup and ball, same facts).

## A. Ace rates and claims

**S1. National Hole in One Registry, "Facts & Feats". CLAIM, no method.** (full text)
- URL: https://www.nationalholeinoneregistry.com/facts-and-feats/
- Quote: "Average player making an ace: 12,000 to 1"
- Odds per player: Tour 3,000 to 1; low handicapper 5,000 to 1; average 12,000 to 1.
- One ace every 3,500 rounds. 1 to 2% of golfers make one in a year. Average handicap of ace makers 14.
- From the section on women: average hole length **116 yd**, most used club 7-iron, 16% of aces by women. No all-golfer average length on the page.

**S2. Prize insurer actuaries, as quoted on Wikipedia. CLAIM, secondhand.** (full text)
- URL: https://en.wikipedia.org/wiki/Hole_in_one (cites US Hole In One; that site's odds page, read by tool, gives the same: https://www.holeinoneinsurance.com/hole-in-one-odds.html)
- Quote: "average golfer making a hole in one at approximately 12,500 to 1"
- Tour professional 2,500 to 1. No method.

**S3. Francis Scheid, via Golf Digest (David Owen). UNVERIFIED.** (tool)
- URL: https://en.wikipedia.org/wiki/Francis_Scheid
- Quote: "He estimated them at 12,000 to 1 for an average player." (tool rendering)
- Wikipedia dates it 2005 and cites golfdigest.com/magazine/gd200509-david-owen-aces, which I did not read. Search summaries date the study to 2000 and attach 3,000 (tour), 5,000 (low hcp), and 150,000 to 1 for an average player at 200 yd. Method not seen.

**S4. PGA TOUR Media Guide 2026, updated through the 2026 Open.** (full text, pdftotext)
- URL: https://pgatourmedia.pgatourhq.com/static-assets/page/files/mediaguides/2026%20Media%20Guide_07.20.pdf
- Quote: "Season with the most holes-in-one (since start of 1983 season)"
- Aces per season, the top six: **44** (1994), 41 (2014-15), 39 (2002), 39 (1996), 38 (2020-21), 38 (2010).
- Player record in a season: 3 (Joe Highsmith, 2024). Career: 10 (Robert Allenby, Hal Sutton).
- No attempts, no yardage split.

**S5. LPGA, "22 Holes-In-One ... 2025 LPGA Tour Season".** (full text)
- URL: https://www.lpga.com/news/2025/look-back-at-the-22-holes-in-one-that-were-made-during-the-2025-lpga-tour-season
- Quote: "Twenty-two holes-in-one were recorded during the 2025 LPGA Tour season"
- 2025: **22** aces. 2024: 29 (title of the 2024 article, summary). No attempts.

**S6. DP World Tour, "2025 Race to Dubai by the numbers".** (full text)
- URL: https://www.europeantour.com/dpworld-tour/news/articles/detail/2025-race-to-dubai-by-the-numbers/
- Quote: "The number of holes-in-one on the DP World Tour this season"
- 2025: **31** aces. No attempts.
- PGA Tour 2025: **25** aces, a media list (tool), https://ca.sports.yahoo.com/news/holes-one-pga-tour-during-180048051.html

**S7. PGA Tour stats, 2026 season.** (full text)
- URL pattern: https://www.pgatour.com/stats/detail/{id}
- Quote: "The shot also must end on or around the green or in the hole."
- Proximity after approach, from fairway (tee on a par 3). Attempts are my sums over 173 ranked players, all shot types, par 3s and other holes mixed.

| id | Distance yd | Tour average | Attempts |
|---|---|---|---|
| 076 | 50-75 | 17 ft 1 in | 2,960 |
| 075 | 75-100 | 18 ft 0 in | 8,928 |
| 074 | 100-125 | 20 ft 2 in | 17,133 |
| 339 | 125-150 | 23 ft 7 in | 23,886 |
| 338 | 150-175 | 28 ft 6 in | 30,170 |
| 337 | 175-200 | 34 ft 0 in | 29,523 |
| 336 | over 200 | 50 ft 5 in | 37,322 |
| 331 | all | 37 ft 1 in | 202,648 |

- Stats 074 to 076 state fairway, with no par-3 tees. Stats 336 to 339 include par-3 tees.
- Par 3 scoring 3.05 (id 142); the ranked players played 55,248 par-3 holes, a partial field. No ace stat found among stat titles.

**S8. Golf Science Newsletter, "Hole in One Odds, PGA". WEAK, UNVERIFIED.** (full text) Hobby analysis, no data source named.
- URL: https://probablegolfinstruction.com/golf-science-newsletter-hole-in-one-odds-pga-yardage.html
- Quote: "the longer the par 3, the more difficult it is"
- 2014: **71,496** par-3 attempts, 17 aces, printed 1 in 4,246 (17 of 71,496 is 1 in 4,206, derived).
- 2014+2015 by yardage (aces/attempts): under 120 yd 9/26,491 (1 in 2,943); 120-150 7/6,734 (1 in 962); 150-180 16/33,125 (1 in 2,070); 180-200 11/33,292 (1 in 3,027); over 200 16/45,652 (1 in 2,853). Total 59/146,656 (1 in 2,486).
- Flaws: the 2015 part claims 42 aces part way through a season, above S4's 41 for all of 2014-15; the table has stray numbers. Do not fit to it. Sample per band is tiny.
- Derived: with about 71,500 attempts, 25 aces (S6) is about 1 in 2,900 and 44 (S4) about 1 in 1,600. The years differ, so use it as a sanity range.

## B. Proximity by handicap (adds to the reuse list)

**S9. Golf Monthly, approach proximity, Shot Scope data, updated 2025-04-06.** (full text) No sample size.
- URL: https://www.golfmonthly.com/features/how-close-to-the-pin-do-amateur-golfers-hit-their-approach-shots
- Quote: "our official data partner, Shot Scope, to run some numbers"
- Mean proximity, ft (tool read of the table):

| hcp | 50-100 yd | 100-150 | 150-200 | 200+ |
|---|---|---|---|---|
| 0 | 26 | 38 | 54 | 92 |
| 5 | 36 | 50 | 82 | 150 |
| 10 | 41 | 57 | 92 | 190 |
| 15 | 48 | 72 | 122 | 264 |
| 20 | 49 | 81 | 132 | 291 |
| 25 | 57 | 91 | 168 | 362 |

**S10. Golf Monthly, par-3 stats, Shot Scope data, 2025-05-02.** (full text for prose, tool for tables) Best match: par-3 tee shots. No sample size.
- URL: https://golfmonthly.com/features/do-you-play-par-3s-better-than-the-average-amateur-golfer-compare-using-the-latest-2025-data
- Quote: "playing the average par-3 hole (which is also broken down into distance brackets)"

| hcp | Green hit % 100-150 / 150-200 / 200+ | Proximity ft, same bands |
|---|---|---|
| 0 | 65 / 53 / 44 | 31 / 43 / 56 |
| 5 | 51 / 39 / 19 | 39 / 54 / 81 |
| 10 | 42 / 28 / 14 | 48 / 70 / 92 |
| 15 | 37 / 20 / 7 | 57 / 92 / 130 |
| 20 | 29 / 18 / 2 | 64 / 100 / 175 |
| 25 | 21 / 9 / 0 | 70 / 118 / 190 |

- No data under 100 yd, no 30 hcp.

## C. Cup, ball, capture, roll

**S11. Hole 4 1/4 in (108 mm), at least 4 in deep. SECONDHAND.** (summary of the USGA definitions page; the page returned 403)
- URL: https://www.usga.org/etc/designs/usga/content/rule-book/rule-14253.html
- Quote: "4¼ inches (108 mm) in diameter"
- Agrees with 012 S9. Ball: R&A minimum 1.680 in (012 S8).

**S12. Derived catch area for a rolling ball (from 012 S4 and S6, my arithmetic).**
- Ball at the hole at speed v is caught across width `2 RH sqrt(1 - v/1.63)`, RH 5.40 cm (center hit 1.63 m/s).
- On level green `v = sqrt(2 a r)`, r = distance it would stop past the hole. `rmax = 1.63^2 / (2a)`: 2.42 m at stimp 10.
- Catch area in stop-point space = `2 RH * (8/15) * rmax`, about **0.139 m^2** at stimp 10, against 0.0092 m^2 for the cup circle.
- Assumes pure roll on the line, level, flagstick out, no hop or backspin, no direct fly-in. A real tee shot arrives bouncing with spin. Treat as an upper-bound style figure.

**S13. Penner, "The run of a golf ball", Can. J. Phys. 80:931-940 (2002).** (full text)
- URL: http://www.raypenner.com/golf-run.pdf
- Quote: "for firm enough greens, initially bounce forward before running backwards"
- Model of bounce plus roll: rolling `a = -(5/7) rho_g g`, rho_g 0.131. Turf bounce rests on one measured impact (Haake). 9-iron: impact 23.8 m/s, 34 deg from vertical, spin 809 rad/s; at 1000 and 1200 rad/s on a firm green the ball runs back 1.11 m to 4.74 m.
- Run lengths per club sit in figures with no printed table. No measured green roll-out by club found.

## D. Par-3 length
- S8 says most PGA Tour par 3s are over 200 yd; its own 2014 bands show 23,965 of about 71,000 over 200 yd (34%). Its prose is wrong.
- Derived from S8 2014+2015: under 120 yd 18%, 120-150 5%, 150-180 23%, 180-200 23%, over 200 31%. Odd split, UNVERIFIED.
- No typical amateur par-3 length found.

## Conflicts and gaps
1. Average amateur: 12,000 (S1, S3) vs 12,500 (S2). Tour: 3,000 (S1) vs 2,500 (S2) vs 2,486 and 4,246 (S8).
2. Proximity: S9 100-150 yd runs above S10 (all lies vs par-3 tee). S10 is the closer match. 10 hcp: 48 ft (S10) vs 57 (S9) vs 62 at 125-149 (003).
3. Average ace length: 147 yd appears on GolfPass (tool), https://www.golfpass.com/travel-advisor/articles/hole-in-one-stats-odds-more, naming the registry among sources; S1 does not show it. UNVERIFIED.
4. No peer-reviewed study of ace odds found. No published odds by yardage beyond S8 (tour) and S3's one 200 yd figure (UNVERIFIED).
5. No tour ace total for 2026. No par-3 attempt count from any tour body. No LPGA or DP World attempts.
6. No capture measurement with the flagstick in, or for a ball landing straight into the cup. Holmes 1991 unread (012).
7. No lateral or depth SD by handicap for irons; no roll-out data for par-3 tee shots. Both MODELED.
8. 30 handicap: no par-3 proximity found (searched 2026-12-22). S10 reopened the same day and its 25 handicap row reads 70 / 118 / 190 ft again. 26 to 30 run the 20 to 25 line on: 76 / 136 / 205 ft at 30, MODELED.
9. HTTP 403: Golf Digest ace-season article, PGA.com odds explainer (the issue's link), USGA definitions, MyGolfSpy par-3 study. HTTP 404: two R&A definitions addresses, PGA Tour stats ids 02517 to 02524 (par-3 efficiency by yardage).

## Pages holding instructions
None. Pages carried subscription, sale and marketing text.
