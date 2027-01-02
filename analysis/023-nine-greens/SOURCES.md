# 023 source log: Nine Greens (first named Nine Putts) and the games section

All pages read 2026-12-29. At most one quote per source, under 15 words. "Derived" lines are my arithmetic or inference, not a source claim.
Reading note: (full text) means I fetched the file or page and read its text. (summary) means a small model read the page or search result for me. Treat (summary) figures as UNVERIFIED before they go on the site.

## Read this before building
- **The golf daily space is crowded.** I found more than a dozen daily golf or putting games (S15-S21). Concept 3 already exists almost feature for feature (S17).
- **None of the games I checked says what real handicap you played like** (S21). That gap is real, but nine game putts cannot fill it honestly (S28).
- **A new daily game mostly gets nothing from a launch.** Show HN "daily" posts in the past year: median 2 points (S9).
- **Make rates by handicap disagree a lot** (S27). Any "out of 100" answer must name its source and band. No per-foot amateur data exists (015).
- **The misjudgment evidence is anecdotal** for Tour numbers, and the one study of golfers' own putting found them fairly well calibrated (S23, S24).
- **"The Daily Nine" is taken** (S31).
- **Real greens work.** USGS heights and OpenStreetMap shapes cover a full nine (S37, S38). OpenStreetMap's license binds the course files we ship.
- r/golf and r/WebGames rules were not read (G5).

## A. What brings new visitors

- **S1** Wordle player counts: about 90 on 2021-11-01, over 300,000 on 2022-01-02, over 2 million about a week later; peak March 2022, about half that a year later. About 1.2 million results posted on Twitter 2022-01-01 to 01-13. https://en.wikipedia.org/wiki/Wordle (summary).
- **S2** Wardle credits one puzzle a day, the same for all. A New Zealand player made the emoji grid; he built it in and left the link out. Game released October 2021, viral after the grid. https://slate.com/culture/2022/01/wordle-game-creator-wardle-twitter-scores-strategy-stats.html (summary). Quote: "They were sharing for themselves."
  Against: one outlier in a pandemic winter, with family and New Zealand word of mouth first. It does not show a grid makes a new game spread.
- **S3** NYT Games 2025: over 11.2 billion puzzle plays, Wordle 4.2 billion, Connections 1.6 billion. 2024 Wordle was 5.3 billion. Press reports of company figures. https://www.nbcnewyork.com/entertainment/entertainment-news/hardest-wordle-connections-games-2025/6436464/ (summary). UNVERIFIED.
- **S4** LinkedIn Games: 84% of players return next day, 80% still play a week later (Zip announcement, 2025). Earlier: 80% and 76%. Logged-in network with its own notifications, so no guide for a standalone site. https://news.linkedin.com/2025/linkedin-announces-zip- (summary). UNVERIFIED.
- **S5** Globle: the maker posted it in two Reddit communities; geography fans took it up, web developers did not. Teachers later spread his games. https://sg.finance.yahoo.com/news/globle-shows-free-games-become-204214361.html (summary). Player figures (about 1.3 to 1.4 million a day, 2023) came from a search summary only, UNVERIFIED.
- **S6** Heardle: 69 million monthly visits March 2022, 41 million shortly before Spotify bought it in July 2022, shut May 2023 (Similarweb). https://techcrunch.com/2023/04/14/spotify-is-shutting-down-heardle-the-wordle-like-music-guessing-game-it-bought-last-year (summary). Failure case: share-driven peaks decay.
- **S7** One indie daily puzzle maker: a finished first session predicted return; streaks keep existing players and bring no new ones; grids remind friends. Would drop accounts, tutorials, timers. No numbers given. https://dev.to/andystanly/retention-lessons-from-building-a-daily-puzzle-the-streak-is-not-the-feature-435k (summary). No quote.
- **S8** Silverman and Barasch, "On or Off Track", J. Consumer Research 49(6), 2023. Seven studies: a logged intact streak raises later engagement compared with a broken one; repair weakens the harm. Not about daily games or acquisition. https://udspace.udel.edu/items/42ce576b-8e1f-429a-8541-e29e48dbcfbb (summary).
- **S9** Derived from the HN Algolia API: Show HN stories from the past 365 days matching "daily game" or "daily puzzle" with "daily" in the title: n = 245, median 2 points; 12 reached 10, 6 reached 50, 3 reached 100; top 320. https://hn.algolia.com/api/v1/search_by_date?tags=show_hn&query=daily%20game (full data). Points are not visits.
- **S10** Show HN golf dailies: Putt.day 320 points (2026-06-12), Three Pins 5 (2026-09-01), Kinda Hard Golf 1 (2025-04-18). Putt.day comments complain mostly about physics, touch aiming (thumb covers the line, short putts too hard) and blank screens; one praises the share image showing where putts landed. https://news.ycombinator.com/item?id=48510341 (full text). Quote: "my thumb covers the indicator at low power"
- **S11** In that thread the maker of Squiggle Golf (a daily 2D golf game) reports "a couple thousand plays every day" after a couple of years, unpolished. Self-report, unaudited. Same URL (full text). Quote: "it gets a couple thousand plays every day somehow"
- **S12** Human Benchmark, typing tests, "you are X" results and challenge links: I found blog opinion only and no measured effect (G2). Daily 9 offers a challenge-a-friend link and a card that hides the score (S18).

## B. Golf games that exist

- **S13** One Putt is now titled "Inside Left": one putt a day on a real green (USGS heights), one try, closest wins a skin, your miss goes on the map, post to X. No handicap. https://greens.playspin.golf/putt/ (full text). No quote.
- **S14** Putt.day: one mini golf hole a day, drag to putt, first finish counts, live ghost players. https://putt.day/ (summary). Listed on CrazyGames. No player count shown.
- **S15** Putting dailies: Read the Green (three putts, same green, score out of 300, only first round counts) https://readthegreengame.com/ and https://github.com/Kieren-Foenander/read-the-green (full text); Greenle (3D, contour view, desktop) https://aaronrahm.github.io/greenle/ (full text of README); puttle (blind read: watch a roll, pick aim and pace) https://github.com/SelbinaButter/puttle (full text of README). No figures on any.
- **S16** Other golf dailies: Daily Holes https://dailyholes.com/ (app: 200 US ratings), TallyHo https://tallyhogolf.com/today ("More than 20,000 daily games" played, self-report, full text), Mini Golf Club https://minigolfclub.io/daily/, Minigolfle https://minigolfle.com/, PUTTLE https://puttle.golf/daily, PuttDaily https://puttdaily.com/, Kinda Hard Golf https://kindahardgolf.com/, Three Pins https://threepins.golf/, Daily Putt (iPhone, 41 ratings). Mixed (full text) and (summary).
- **S17** Concept 3 exists: One Fairway Golf Daily, one 3D hole a day, one try, choose club and aim, wind and slope, share, streak, world board; at Daily #80 on 2026-12-29. Its handicap is in-game and comes only from 9 and 18 hole rounds. https://onefairwaygolf.com/daily-golf-challenge (full text). Also dailygolf.fun: three daily holes, pick a club, read wind https://dailygolf.fun/ (full text). Quote (One Fairway): "Choose your club, aim, and swing with a meter"
- **S18** Daily 9: nine daily holes, first round counts, share card can hide the score, challenge a friend, closest-to-pin on a par 3 with five balls. https://daily9.golf/golf-wordle/ (summary).
- **S19** Apple's search API, 2026-12-29, US ratings: Coffee Golf 26,566; 9Daily Golf 143; Swingle: Daily Golf 88. Coffee Golf (five holes a day, since June 2023) shows a daily golf habit can be large. https://itunes.apple.com/search?country=us&entity=software&term=Daily%20Nine%20golf (full data). Later queries returned 403 and I stopped.
- **S20** Golf guessing and trivia dailies: Golfdle (guess the golfer) https://bingedle.com/golf/ ; golf versions of Krillion, a rare-answer trivia game, e.g. https://golfkrillion.org/ (seven questions, ball moves down the hole) and Fairway Krillion on wordleverse.net. Google autocomplete shows people asking for them (S22). (summary).
- **S21** Handicap: the word does not appear on the pages of Daily Holes, Daily 9, dailygolf, Read the Green, TallyHo or Inside Left (full text of the raw HTML; script-rendered text not seen). I found no daily golf guessing game about make rates or odds. Absence in my search, not proof.

## C. Search demand

- **S22** Google autocomplete, US (https://suggestqueries.google.com/complete/search?client=firefox&q=..., full data, no volumes): "daily golf game", "daily golf game online", "daily golf game browser", "golf wordle", "golf wordle 9 holes", "golf daily game krillion", "golf trivia games", "golf guessing game", "golf putting game online", "daily putting game", "putting handicap test", "how many putts should a 15 handicap take", "8 foot putt make percentage". No suggestion at all for "what handicap do i putt like". "putt like" suggests "putt like a pro".
  Against: "putting game" suggestions are mostly consoles and practice; demand for a handicap-result game is not shown.
  Old handicap tests exist: a forum poster uses the Pelz putting handicap test https://forums.golfwrx.com/topic/2063941-2week-putting-lesson-plan/ (summary), and golf.com maps a 25 ft lag test to handicap https://golf.com/instruction/putting/this-simple-putting-test-will-predict-your-golf-handicap/ (summary, 2019).

## D. Perceived against actual

- **S23** Instructor's account, not a survey: asked the Tour make rate from 8 ft, students usually guess 75%, against 49%; he puts a 15 handicap at about 27%. No n. https://jmlongdrive.com/better-golf-through-better-strategic-decisions/ (full text). Quote: "The usual guess is 75%. In reality it's 49%."
- **S24** Fogarty and Else, "Performance calibration in sport", Int. J. Sport Exercise Psychology 3(1), 2005. 54 golfers, handicap 1 to 27, predicted their own putting and chipping (20 trials each, twice). Reasonably well calibrated on putting, slightly overconfident chipping; no skill-level effect. **This counts against "golfers think they hole more."** DOI 10.1080/1612197X.2005.9671757 (abstract, via OpenAlex). Quote: "golfers tended to be reasonably well-calibrated on the putting tasks"
- **S25** Forum anecdotes: one member's acquaintance guessed 70% from 10 ft; another's uncle put the Tour 50% distance near 15 ft (actual 8 to 9). https://thesandtrap.com/forums/topic/51757-pga-tour-putts-gainedmake-percentage-stats/ (full text). No quote.
- **S26** 2022 lab study, 12 pros and 12 amateurs (handicap 15.0), judging where unseen putts stopped at 2.4 and 4.8 m: amateurs less accurate at 4.8 m (p = 0.015). About distance feel, not make odds. https://www.frontiersin.org/journals/sports-and-active-living/articles/10.3389/fspor.2022.987493/full (summary).
- **S27** Derived from 015: a 15 handicap near 8 ft is 28% (Arccos 6-9 ft, 015 S6), 36% (Shot Scope 6-9 ft, 015 S12 row), 39.6% (Shot Scope 6-12 ft, 015 S8). 015 S10 model at 8 ft with sa 3.82, sd 0.04: about 24%. The "answer" spans 24 to 40 out of 100.
- **S28** Derived from 015 S6, nine putts, three each at the 3-5, 6-9, 10-14 ft band rates. Expected makes: 0 hcp 3.9, 5 3.5, 10 3.2, 15 2.8, 20 2.6. Standard deviation of one round at 15 is about 1.3 makes, as large as the whole 0 to 20 gap. **One day cannot tell scratch from 20.** Drag skill on a screen is also not putting skill (inference; no study read).

## E. Listing and posting

- **S29** Show HN rules: must be something people can try; you must be around to discuss; no sign-up barrier preferred; no quickly generated one-offs. https://news.ycombinator.com/showhn.html (full text). Quote: "Don't post quickly-generated one-offs; anybody can do that now."
  HN guidelines also say not to use HN primarily for promotion, and not to solicit upvotes. https://news.ycombinator.com/newsguidelines.html (full text).
- **S30** Directories:
  dailydles.com: free, browser, daily, no account, plays on a phone, a human plays it; needs "two independent signs of real players". https://dailydles.com/submit (full text). Quote: "We need two independent signs of real players"
  listdle.com: free daily, no login, reviewed in about a week. https://listdle.com/submit (full text).
  dledex.com: link-only submit, free. https://dledex.com/submit (full text).
  wordleverse.net: moderated form; lists golf dailies. https://wordleverse.net/submit (full text).
  dles.gg: about 1,440 games, "Submit game" link; rules not read. https://dles.gg/ (full text of home page).
  Golf newsletters: none found that says it takes reader-made games (G6).
  Against: a listing in a 1,400-game catalog is weak exposure (inference; no referral figures found).

## Names

- **S31** "The Daily Nine": an iOS app of that name and "The Daily Nine - Sudoku" (Apple search API, full data); a golf putting game by that name on EssentiallySports, https://www.essentiallysports.com/es-playzone/golf-daily-nine/ (search summary only; the page returned 404 when fetched). thedailynine.com and dailynine.com answer with empty pages. Close names: Daily 9, 9Daily Golf. **Do not use.**
- **S32** "Nine Putts": no exact match found; a "9Putt" putting practice app exists (summary). "Out of 100": no golf product found. "Putt Like": no product of that exact name found; "Putt Like the Pros" is Tap It In's app tagline, and "putt like a kid" is a headcover search. Search only, no trademark check. "Nine Greens" (added 2026-12-29, two searches, summary): no daily putting game of that name found. Back Nine Greens, a US installer of putting greens, says it dates from 1997: https://backninegreens.com/. A GitHub pull request describes a mini golf game for one to four players called Nine Greens: https://github.com/mcdearman/mira/pull/133.

## F. Physics for a simulation (beyond 012, 015, 017)

- **S33** USGA Green Section Record, July-August 2008, "Putting Green Speeds, Slopes, and Non-Conforming Hole Locations". Keep 2 to 3 ft around the hole as level and uniform as possible; most of a green usually not over 3% (1.7 deg); 3% or more at Stimpmeter 10 ft is too steep for a hole; its figure asks for consistent slope more than 3 ft around. https://gsr.lib.msu.edu/2000s/2008/080721.pdf (full text). Quote: "too steep for hole use"
- **S34** Typical hole-location slope: an AimPoint instructor says about 2%, 1% reads nearly flat, 4% is defensive. Coach opinion, UNVERIFIED. https://collegeofgolf.keiseruniversity.edu/what-is-aimpoint-in-golf/ and search summary; which page carries the figure is not confirmed. No measured distribution found (G7).
- **S35** Side-slope break: the model is already in 012 (S1 Penner, S2 Grober): acceleration down the slope is (5/7) g sin(theta), friction is (5/7) rho g against the velocity. Grober adds: equal-length putts within 30 degrees share one aim point straight above the hole, and it assumes planar greens within 10 to 15 ft. https://arxiv.org/pdf/1106.1698 (full text, abstract and introduction; preprint). Quote: "often a reasonable approximation within 10-15 feet of the hole"
  Derived, first order only (ignores the friction vector turning): 8 ft, Stimp 10, 2% pure side slope, pace 18 in past: a = 0.55 m/s^2, time to hole 1.95 s, side acceleration 0.14 m/s^2, break about 0.27 m (10 in); 1% about 5 in. Integrate numerically in the build.
- **S36** Make rates past 14 ft by handicap: nothing new beyond 015 S7, S8, S9. MyGolfSpy refused (403) and Shot Scope served a verification wall today.

## H. Real greens (added 2026-12-29)

- **S37** USGS 3D Elevation Program, bare-earth elevation service, read for nine greens of Bethpage Black at 0.5 m steps. The 1 m product there is "USGS 1 Meter 18 x62y452 NY_LongIsland_A24", dated 2026-08-19 in the catalog. https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer and https://tnmaccess.nationalmap.gov/api/v1/products (full data).
  Derived after about 1.1 m of smoothing: rise from the lowest to the highest point 0.69 to 1.32 m on holes 1 to 7 and 9, and 2.99 m on hole 8; median slope 2.4 to 5.5%; 19 to 60% of each green under 3%. The raw steps are 1 m, so a small ridge is lost, and edges by a bunker or a pond read too steep.
- **S38** OpenStreetMap: hole lines with par and number, greens, bunkers, fairways, tees, woods and water for Bethpage. Some fairways are stored as relations. https://api.openstreetmap.org/api/0.6/map (full data). License: ODbL, with credit, and a database made from it carries the same license. https://www.openstreetmap.org/copyright (full text). The API is for light use; bulk reads go to planet extracts. https://operations.osmfoundation.org/policies/api/ (full text).
- **S39** QB Dimes, the model for the game's loop: [QB_DIMES.md](QB_DIMES.md). https://qbdimes.io/ (full text and one round played).

- **S40** PGA TOUR 2K putting. Wikipedia's series page, edited 2026-11-21, lists PGA TOUR 2K25 (February 2025) as the latest release; a search found no 2K26. https://en.wikipedia.org/wiki/PGA_Tour_2K (full text). The rest is (summary), from search results, because 2K's pages refused the reader: the grid's beads move with the direction and amount of slope, and the grid turns yellow, then red, as it steepens (a 2K23 guide, https://pgatour.2k.com/2k23/up-your-game/how-to-putt/). "Putt preview" draws a line and can be set to 0, 3, 9, 18 or unlimited a round. Difficulty runs from Perfect Swing to Legend, and each level sets its own aids (https://www.operationsports.com/pga-tour-2k25-how-to-change-difficulty-explained). The putt preview counts and the difficulty levels are UNVERIFIED for 2K25. S41 confirms the beads and the colors for it.
- **S41** "How to Putt in PGA Tour 2K25", Kilbride10, 14 minutes. https://www.youtube.com/watch?v=rMK561SnG84. Read by a second session from the transcript and about a dozen still frames, and logged on issue #206 (2026-12-29); this session did not see the video. The aim marker carries its distance and rise ("16 FT ▲1″"), with the distance to the hole in its own box. Green speed shows on every putt. The grid is in fixed 3-foot squares with the cup in the middle of one, its beads move, and its lines run green, yellow, orange, red as break grows. A preview draws the line. The player scores each grid line from ball to cup, adds them up and aims off by the total: 20 is the edge of the cup's square, 40 one square farther. Those numbers are the player's rule of thumb for 2K, so we use none of them.
- **S42** Cloudflare limits, read 2026-12-29. D1 on the free plan: 5 million rows read and 100,000 rows written a day, reset at 00:00 UTC; past that, queries return errors. https://developers.cloudflare.com/d1/platform/pricing/. Workers on the free plan: 100,000 requests a day, and requests for static files are free. https://developers.cloudflare.com/workers/platform/pricing/. A rate limit binding counts over 10 or 60 seconds, per location, and is approximate. https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/. The token Workers Builds uses by default lists no D1 permission. https://developers.cloudflare.com/workers/ci-cd/builds/configuration/.

## I. The scale below 0 (added 2026-12-30)

- **S43** The handicap of an average PGA Tour pro: **+5.4**, an estimate. Lou Stagner of DECADE Golf ran Tour rounds from 2016 to 2020, players with 100 rounds or more, through the older USGA rule (best 10 of the last 20), with published course ratings that were not adjusted for Tour setups. https://thegolfnewsnet.com/ryan_ballengee/2020/06/11/do-pro-golfers-pga-tour-players-enter-scores-and-carry-a-handicap-what-is-it-119430/ and https://clubhouse.swingu.com/tour/pga-tour-player-handicaps-tiger-woods-rickie-fowler-dustin-johnson-brooks-koepka-rory-mcilroy (summary, both read 2026-12-30). Quote: "On average, Stagner found a PGA Tour player would carry an index of +5.4"
  Agrees: Dean Knuth, 2013, "about plus-5", no method given. https://popeofslope.com/magazine/2013-11-ProIndexes-gd.htm (summary).
  Limits: one analyst, now over six years old. Tour pros hold no official handicap. Handicap covers the whole game, so tying it to Tour putting is ours.

## J. Aim in cups (added 2026-12-31)

- **S44** GOLF.com, Alan Bastable, 2024-09-11, "Why this green-reading lingo has ignited debate, confusion among golfers". https://golf.com/instruction/putting/one-cup-left-confusing-green-reading-guidance/ (full text, read 2026-12-31). He asked two Top 100 Teachers and two caddies whether "one cup left" counts from the edge of the hole or from its middle. **They disagree.** Three count from the edge: teacher Cheryl Anderson, Bandon Dunes caddie Scott Curry and former Tour caddie John Wood. Teacher Brian Manzella counts from the middle.
  Anderson, quote: "I teach my students to read their putts as being either straight, inside left, left edge, 1/2 cup out or 1 cup out. I would say that most professionals read it this way."
  Curry, asked whether a break is from the middle of the hole or from the edge, says "the edge". The article: "At Bandon, “a cup out” is a cup out: 4.25 inches."
  Wood, quote: "To be honest with you, it can vary". On the ball: "Starting it on the edge is splitting the ball, half outside the edge, half inside." So the line runs through the middle of the ball, as ours does. Past one cup, he says, players and caddies point at spots.
  Manzella, quote: "The OBVIOUS answer is in the MIDDLE of the second cup". A second page has his chart: https://golf.com/instruction/top-instructor-shares-helpful-graphic-green-reading/ (full text).
  What we do: count from the edge, and say so in How to play. The steps are ours: halves to three cups, then whole cups.
- **S45** U.S. Geological Survey, fact sheet 2020-3062 on the 3D Elevation Program, read 2027-01-02: the program's goal is to collect lidar ("light detection and ranging") data for the conterminous United States, Hawaii and the territories over 8 years. It gives no error for one green. https://pubs.usgs.gov/fs/2020/3062/fs20203062.pdf (text search of the whole sheet)

## K. Reports of the famous putts (added 2027-01-02)

Where we read about each putt. The page links here. It does not say how a putt breaks, and neither does this list. `greens/famous.py` has the spots we chose.

- **J.J. Spaun, 2025 U.S. Open:** [aol.com](<https://www.aol.com/articles/u-open-1-ago-j-150101881.html>), [wpga.org](<https://www.wpga.org/spauns-putt-delivers-all-time-u-s-open-finish-classic-oakmont-moment/>), [nbcsports.com](<https://www.nbcsports.com/golf/news/j-j-spaun-makes-64-foot-birdie-putt-at-final-hole-to-win-u-s-open>), [sportsmole.co.uk](<https://www.sportsmole.co.uk/golf/us-open-golf/result/class-prevails-through-chaos-spaun-holes-monster-putt-to-win-us-open_575624.html>)
- **Shane Lowry, 2025 Ryder Cup:** [irishtimes.com](<https://www.irishtimes.com/sport/golf/2025/09/28/shane-lowry-produces-moment-of-magic-at-bethpage-to-see-europe-retain-ryder-cup/>), [espn.com](<https://www.espn.com/golf/story/_/id/46413113/europe-holds-us-rally-singles-wins-ryder-cup-again>)
- **Xander Schauffele, 2024 PGA Championship:** [si.com](<https://www.si.com/golf/2024-pga-championship-final-hole-birdie-xander-schauffele-first-major-title>), [foxnews.com](<https://www.foxnews.com/sports/xander-schauffele-walks-it-off-18th-hole-birdie-win-pga-championship>)
- **Lilia Vu, 2023 Chevron Championship:** [irishtimes.com](<https://www.irishtimes.com/sport/golf/2023/04/24/lilia-vu-wins-first-major-title-at-chevron-championship>), [espn.com](<https://www.espn.com/golf/story/_/id/36275382/>), [en.wikipedia.org](<https://en.wikipedia.org/wiki/2023_Chevron_Championship>)
- **Scottie Scheffler, 2022 WM Phoenix Open:** [wtop.com](<https://wtop.com/world/2022/02/schefflers-25-foot-birdie-clinches-wm-phoenix-open-playoff/>), [pgatour.com](<https://www.pgatour.com/article/news/daily-wrapup/2022/02/13/scottie-scheffler-wins-wm-phoenix-open-for-first-tour-victory>)
- **Jon Rahm, 2021 U.S. Open:** [golf.com](<https://golf.com/news/jon-rahm-wins-2021-us-open-thrilling-closing-stretch/>), [en.wikipedia.org](<https://en.wikipedia.org/wiki/2021_U.S._Open_(golf)>)
- **Collin Morikawa, 2020 PGA Championship:** [pgachampionship.com](<https://www.pgachampionship.com/news-media/collin-morikawa-wins-classic-duel-at-2020-pga-championship-with-one-of-golfs-greatest-shots>), [en.wikipedia.org](<https://en.wikipedia.org/wiki/2020_PGA_Championship>)
- **Hannah Green, 2019 Women's PGA Championship:** [startribune.com](<https://www.startribune.com/hannah-green-completes-her-surprising-victory-at-kpmg-women-s-pga-at-hazeltine/511704432>), [sltrib.com](<https://www.sltrib.com/sports/2019/06/24/australias-hannah-green/>)
- **Jennifer Kupcho, 2019 Augusta National Women's Amateur:** [golf.com](<https://golf.com/news/jennifer-kupcho-wins-augusta-national-womens-amateur/>), [golfdigest.com](<https://www.golfdigest.com/story/jennifer-kupcho-made-winning-look-easy-at-augusta-national-but-it-was-far-from-it>)
- **Patrick Reed, 2016 Ryder Cup:** [matchplayworld.com](<https://matchplayworld.com/rory-mcilroy-patrick-reed-singles-ryder-cup/>), [si.com](<https://www.si.com/golf/news/the-greatest-ryder-cup-singles-match-ever-was-seven-years-ago>), [hazeltinenational.com](<https://www.hazeltinenational.com/blog/2014/12/hazeltine-course-changes-for-the-2016-ryder-cup-matches>)
- **Adam Scott, 2013 Masters:** [golfmonthly.com](<https://www.golfmonthly.com/tour/us-masters/masters-news/masters-reflections-adam-scotts-winning-putt-50312>), [golfchannel.com](<https://www.golfchannel.com/news/adam-scott-wins-masters-dramatic-playoff-birdie>)
- **Justin Rose, 2012 Ryder Cup:** [europeantour.com](<https://www.europeantour.com/dpworld-tour/news/articles/detail/rose-s-miracle-putt-wins-september-shot-of-the-month/>), [pressreader.com](<https://www.pressreader.com/usa/daily-freeman-kingston-ny/20121002/282196533171387>), [clippd.com](<https://clippd.com/post/ryder-cup-shot-quality-justin-roses-monster-putt-at-medinah>), [en.wikipedia.org](<https://en.wikipedia.org/wiki/2012_Ryder_Cup>)
- **Martin Kaymer, 2012 Ryder Cup:** [aljazeera.com](<https://www.aljazeera.com/sports/2012/10/3/kaymer-it-was-the-easiest-putt-you-can-get>), [en.wikipedia.org](<https://en.wikipedia.org/wiki/2012_Ryder_Cup>)
- **Martin Kaymer, 2010 PGA Championship:** [oregonlive.com](<https://www.oregonlive.com/sports/2010/08/martin_kaymer_wins_the_pga_cha.html>), [en.wikipedia.org](<https://en.wikipedia.org/wiki/2010_PGA_Championship>)
- **Tiger Woods, 2008 U.S. Open:** [golf.com](<https://golf.com/news/features/oral-history-tiger-woods-birdie-2008-torrey-pines/>), [pgatour.com](<https://www.pgatour.com/article/news/latest/2025/02/12/iconic-18th-hole-location-from-tiger-woods-2008-us-open-victory-expected-to-be-used-for-final-round-of-the-genesis-invitational-torrey-pines>), [en.wikipedia.org](<https://en.wikipedia.org/wiki/2008_U.S._Open_(golf)>)
- **Phil Mickelson, 2004 Masters:** [nbcsports.com](<https://www.nbcsports.com/golf/news/article-sports-network-mickelson-masters-champion>), [golfchannel.com](<https://www.golfchannel.com/news/article-associated-press-mickelson-major-champion>)
- **Justin Leonard, 1999 Ryder Cup:** [clubhouse.swingu.com](<https://clubhouse.swingu.com/instruction/inside-leonards-iconic-ryder-cup-clinching-putt/>), [en.wikipedia.org](<https://en.wikipedia.org/wiki/1999_Ryder_Cup>), [washingtonexaminer.com](<https://www.washingtonexaminer.com/sports/249449/hanse-updates-the-country-club-before-16-olympics/>)
- **Se Ri Pak, 1998 U.S. Women's Open:** [mg.co.za](<https://mg.co.za/news/south-africa/1998-08-14-leader-of-the-pak/>), [en.wikipedia.org](<https://en.wikipedia.org/wiki/1998_U.S._Women's_Open>), [en.wikipedia.org](<https://en.wikipedia.org/wiki/2012_U.S._Women's_Open>), [espn.com](<https://www.espn.com/espnw/news-commentary/article/9417023/shoeless-se-ri>)
- **Jack Nicklaus, 1986 Masters:** [si.com](<https://www.si.com/golf/how-jack-nicklaus-stole-show-and-green-jacket-1986-masters-digital-cover>), [espn.com](<https://www.espn.com/golf/story/_/id/48437441/forty-years-later-jack-nicklaus-1986-masters-win-magical-ever>), [en.wikipedia.org](<https://en.wikipedia.org/wiki/1986_Masters_Tournament>)

## Gaps
- G1 No share rate (share of players who share) for any daily game from a primary source.
- G2 No measured effect for identity results, challenge links, or link against no link.
- G3 No traffic post-mortem with numbers from a golf daily maker, beyond S11 and TallyHo's claim.
- G4 No search volumes (no keyword tool connected).
- G5 r/golf and r/WebGames rules unread: Reddit returned 403 or could not be fetched. A secondhand GOLF.com line says r/golf bans solicitation: https://golf.com/lifestyle/reddit-golf-community-1-million-members/ (summary, about 2024). Third-party lists say r/WebGames takes direct links to no-download, no-sign-up games. Both UNVERIFIED; the owner should read the sidebars.
- G6 No golf newsletter with a stated route for reader games.
- G7 No measured distribution of slope at hole locations.
- G8 No survey of amateurs' guesses of make rates, their own handicap group's or the Tour's, with an n.
- G9 No trademark database check on any name.
- G10 The height error of USGS 1 m data across one green, from a USGS page. The two pages tried gave no readable text.
- G11 Make rates by handicap past 14 ft rest on a chart read once by eye (015 S7).
- G12 Three-putt rates by handicap from 14 ft in. None found in 015's log.
- G13 Whether the rate limit binding is on Cloudflare's free plan. Its page does not say.

## Pages holding instructions
None aimed at me. dledex's submit page offers a "set it up with your agent" option for site owners; I did not act on it.
