# 023 build notes

- 2026-12-29, spec, first draft. Researcher (Sonnet) wrote S1 to S36. No fetched page held instructions aimed at an AI. It favored a quiz on golf odds; the conductor kept the putting game and took its two warnings: no handicap from one round, and no thumb over the line.
- 2026-12-29, spec, second draft. Sunny asked for real greens, both maps and the QB Dimes loop. The conductor wrote QB_DIMES.md and S37 to S39.
- A throwaway prototype put nine putts on the front nine of Bethpage Black with real heights. Lessons for the build:
  - Fairways can be OpenStreetMap relations. Reading ways alone left holes 1, 8 and 9 bare.
  - Skip patches of ground that face away from the camera, or a hump shows the far side through it.
  - Hole 8's outline runs onto the bank of the pond, so its edge reads 15%. The edge rules matter there.
  - Sand behind a hump needs a depth check. The prototype draws it over the hump on hole 2.
  - The nine as plain JSON is 730 KB. Heights stored as steps and packed come to about 120 KB.
- 2026-12-29, spec, third draft, after Sunny played the prototype. "Everything goes short" and "the momentum just stops" had three causes, none in the roll itself, which matched v² / 2a:
  - The dot marked where the ball stops dead, so a putt aimed at the hole arrived with nothing left. It now carries a foot past.
  - The roll played 1.35 times too fast, and the zoom grew as the ball slowed, which hid the slowing.
  - The ball moved in steps of 1/50 s with no blending between them.
- A shape cut where it passes behind the camera must follow the ground along the cut. A straight cut through a dip hid the whole green in the cup view.
- 2026-12-29, spec, five additions from issue #206 (a 2K25 tutorial, S41): numbers on the dot, green speed, 3-foot squares, a counting lesson, pace and aim graded apart. Lessons for the build:
  - The count was fitted on 583 random putts across Bethpage Black's 18 greens, placed by the rules in "The putts", at Stimp 10 and the solver's pace. Counting exact sideways slope at 1.5 inches a point holds 66 of 100 inside 14 feet. Counting by eye (whole, half, nothing) holds 73 from 4 to 8 feet and 54 from 8 to 14.
  - It works because a rolling ball loses speed at a steady rate, so each square of slope moves it about the same amount. The last square or two count for less.
  - One arrow of growing size could not be counted. One arrow for each 1% can.
  - A mode change must cancel a roll in progress, or the old putt finishes in the new round.
  - With reduced motion on, redraw on every pull. The prototype drew once and never showed the line.
- 2026-12-29, spec: Sunny renamed the game from Nine Putts to Nine Greens, asked for the database behind "You vs. everyone", and asked for a new nine each day from one course or a mix. The score service is its own Worker because the site's build token lists no D1 permission (S42), so a database on the site's Worker could break the site's deploy.
- The prototype is not in the repo.
- This one runs in a cloud session Sunny started, on branch `claude/pensive-thompson-qis4b8`.

## Build, attempt 1

- 2026-12-29. The conductor session wrote `greens.py`, `site/nine-greens/greens.js` and the course script; a builder wrote `workers/scores/`.
- Nine courses qualify, the number the contract needs, with none to spare. Tried and dropped, with reasons, in `greens/courses.py`: Chambers Bay, George Wright, Presidio, Rancho Park (no fair putt on some greens), the Irish course at Whistling Straits (file over 150 KB), Bethpage Red (no survey answer), Harbour Town (greens rebuilt in 2025, after the survey). No rule was loosened.
- Pinehurst No. 2, Pebble Beach, TPC Sawgrass, Erin Hills and Bandon Dunes have no 1 m survey in the USGS catalog. Pasatiempo and Bay Hill were left out by hand: the first rebuilt its greens after the survey, the second sells tee times to its guests.
- The USGS catalog lists some surveys its image service hands out as an empty picture (Cog Hill, 2022). The script takes the newest one that answers and keeps its name and date.
- Looking at drawings of every green caught two faults no test did. A canal cut at the edge of the download closed into a lake over all of Cog Hill, and the fix then removed Lake Michigan from Whistling Straits.
- Ground more than 3 m off the green is stored to a centimeter, and sand under 100 square meters more than 60 m from the green is dropped from the map. That took the largest file from 246 KB to 128 KB.
- A survey is older than the course in places. The page must say a green may have changed since it was flown.
- 2026-12-29, Sunny changed the result during the build: the game asks for no handicap and names the level the round was putted at. `h=`, `verdict` and the running comparison go. The scale and the 900 simulated rounds behind it are in the spec, "The level". The evaluator amends the contract.
- 2026-12-29, page: a builder made the page, the export and the parity check. The conductor played it at four sizes and fixed four things: a long course name hid the flag on a Saturday mix, the levels table ran off a phone, "30-plus" broke across lines, and a focus ring framed the result.
- A putt counts at release (contract, decision 15). `book()` in `play.js` writes down the stroke and where the ball will finish before it rolls, so a reload or a mode change cannot dodge a bad putt.
- Every ground patch is painted solid from far to near, so a hump hides what is behind it. Skipping patches that face away, the prototype's way, left saw-toothed crests.
- Rolls run near 47 frames a second at phone size with the processor slowed 4 times, in headless Chromium. No real phone has run this build.
- 2026-12-29, attempt 1 complete. `check.mjs nine-greens --queue` exit 0: 307 tests, parity, 26 page states, the post queue. `measure.mjs --gate` exit 0 on both pages.

## The read fixes

- 2026-12-29. A [design review](https://github.com/rathor21/dogleg-data/issues/206#issuecomment-8204892397) found three faults in what the game teaches, and Sunny held promotion until they are fixed. A local session built them. `node analysis/023-nine-greens/tune.mjs count` and `levels` print the figures below. All of them come from simulated players.
- **The count.** The old rule gave every arrow 1.5 inches. A ball that rolls longer breaks more on the same slope, so it aimed too wide from 4 to 6 feet and too narrow from 14 feet out. An arrow is now worth 1 inch under 8 feet, 1.5 to 14 and 2.5 past that, and the line of help prints the number for the putt.

  | Holed by the count, right pace | Before | After |
  |---|---|---|
  | The 207 regular first putts | 54 | 102 |
  | Four courses the rule was not picked on, 3 to 8 ft, of 100 | 76 | 82 |
  | The same, 8 to 14.5 ft | 57 | 57 |
  | The same, 14.5 to 24 ft | 22 | 31 |
  | The same, 24 to 37 ft | 9 | 21 |

- Past 14 feet, 2 inches holds more random putts from 15 to 24 feet (36 of 100, not 31) and fewer of the daily ones from 25 and 35 (4 of 46, not 11). The daily card has no first putt from 15 to 24, so 2.5 stays. An extra half inch downhill gained 3 daily putts of 207, too few to teach a fourth number.
- **The levels.** The better count takes the simulated player who follows it from 16.4 putts to 14.9 with a 3 px thumb, and from 17.5 to 16.8 with a 6 px thumb. A player who ignores the break stays at 18.9. The regular scale moved down one putt, so the 3 px player still reads 6 to 10. The Major's rows did not move. The thumb sizes are guesses: set the scale again once real golfers have played.
- **A miss.** Aim advice is in inches at the hole, the unit the count teaches. The putt that goes in is drawn after a gimme. "Missed low" and "Missed high" name the side, and the line under the result counts them. The Major shows none of this until the round is over.
- **"Level".** It came from the rise alone, and by the review's count 53 of the 64 regular first putts that carried it break more than a cup's width. It now names the side.
- Finding the putt that goes in takes 3 ms on a laptop, 22 ms at worst. The page does it when a level putt comes up and after a miss, never during a roll.
- The contract, its tests and four scenarios change with this. They sit in a commit of their own, as a proposal: the evaluator owns them.

## The gate on PR #211

- 2026-12-30. [Two faults](https://github.com/rathor21/dogleg-data/pull/211#issuecomment-8206425845). **Arrows:** `drawGreenMap` told the small map from the full one by its size, under 150 px, so a full map on a short laptop screen lost its arrows. The caller now says which map it is. Two more changes came from looking at the maps: arrows are no longer clipped at the green's edge, so each keeps its head, and a map under 150 px uses the smaller ball and flag.
- **Help line:** `tee()` always gave the first putt's length. After a reload or a mode change on a later putt it now prints the same "From here" line as in play, with the length from where the ball lies.
- "Next hole" fills its row again between 861 and 1140 px.
- Checked by script: 10 to 51 arrows on all nine holes, both modes, at 1024 x 768, 1280 x 720 and 1366 x 768, Bethpage Black only. Help line read at 3, 5.1, 10 and 20 feet after a reload, and at the last three after a mode change. `check.mjs nine-greens --queue` exit 0: 327 tests, parity, 26 page states, 97 queue entries. `measure.mjs --gate` exit 0.
- Left for a later PR: a reload in mid-roll lost the "missed low" or "missed high" mark for that putt. The gate called it optional.

## After the pass on PR #211

- 2026-12-30. The mark for a missed first putt was worked out in `settle()`, when the ball stopped, so a reload or a mode change in mid-roll lost it. `book()` now works it out at release and saves it with the stroke.
- Checked by script at 390 px on one day's nine: 15 putts on holes 2, 4, 7 and 9 of the regular round and hole 4 of The Major. Each was played through, reloaded in mid-roll, and left for Practice in mid-roll. 14 earned a mark, and all 14 kept it both ways. Main lost all 14 on a reload.
- Finding the putt that goes in now runs at release, before the first frame of the roll. It takes 3 ms on a laptop, 22 ms at worst, by the earlier measurement. Not timed again.
- `check.mjs nine-greens --queue` exit 0: 327 tests, parity, 26 page states, 97 queue entries. `measure.mjs nine-greens/ --gate` exit 0.

## Checks added (2026-12-30)

- `parity.mjs` tests `missSide` on putts in 36 directions, from a ball away from the middle of the green. Until now every test putt ran along x, so a bug that swapped `cup[0]` for `cup[1]` passed.
- `check.mjs nine-greens` counts the arrows on the green map in the pixels, on all nine holes of both modes at 1024 x 768, 1280 x 720 and 1366 x 768. The 252 greens in the calendar draw 5 to 26 at 1024 x 768. The page that failed the gate on PR #211 draws none. Fewer than 3 fails.
- `export.py` does not write `results/nines.csv`, which is kept by hand, though `CONTRACT.md` lists it under the export.

## Score sending held, then turned on (2026-12-30, issue 220)

- PR #222 stopped the page on main from sending rounds, because the live score service wanted `player` and that page sent `code`. The second release sends `player` and its privacy text names the request logs, so the hold (`SENDING` in `memory.js`) is gone.

## The second release: front and center

- 2026-12-30. Sunny asked for the game to lead the site. [SPEC_2.md](SPEC_2.md) is the spec. Agents built it side by side, one writer for each file. What was built:
  - The level runs from +10 to past 30. From a Tour pro to a 15 handicap it follows the putts real golfers take, and past 15 the scale is ours.
  - The result names a known golfer at that handicap, each with a source ([PEOPLE.md](PEOPLE.md)).
  - One round a day counts for each game. The score service is live and keeps them under a random id.
  - The rank, the chart of everyone's putts, a friend's card in the link, streaks that bend, badges and a record.
  - Nineteen famous putts on their real greens ([FAMOUS.md](FAMOUS.md)): one on the 9th each day, and one a day in a mode of its own.
  - The home page leads with the game, and `/games/` lists the three ways to play.

## Three reviews before the release

- 2026-12-30. Three agents who had built none of it read the claims, hunted for bugs and played it. The fixes went to two builders, one for the model and the site pages and one for the game page.
- **The claims.** The worst was the rank. It counted a tie as half, and most of a day's players share a few totals. With 40 of 100 players on the best score it said "Top 20%" to all 40. Ties now count in full, and `test_every_rank_is_true_with_ties` counts the rounds behind each line on 400 made-up days. Also caught:
  - A table column printed NaN.
  - Both level tables assumed a 6-foot 9th, which nobody plays any more. The same slip was in `daily.csv`: it now has 184 putts, 85 holed by the count and 15 aimed at the cup.
  - On 2027-01-16 the mix had two greens from Whistling Straits. `greens/build.py calendar` now trades that day's 9th with the nearest day that breaks no rule, and only 01-16 and 01-17 changed.
  - Privacy lines that were true before the round was sent and false after.
- **The bugs.** The first wrong step behind the worst one: `save()` in `memory.js` wrote the whole memory as it was when the page opened. A second tab, or a page the back button brought back, then wiped finished rounds and the player's id, or undid a delete. Also caught: a round finished with no signal never reached the database, a late answer brought deleted scores back, and a clock that moved back a day lost the round being played.
- **The play test.** A new player most often lands past 30, and there the result named no golfer. Now it says "Closest on our list" and one of the three people from 26.5 to 30.3. The advice was in inches while the screen showed no inches. The words of the famous story ran over the numbers behind them.
- Chosen here: past 30, "closest" covers three people so the name can change from day to day. Zerkaa, at 30.3, is the nearest of them.
- **Not verified.**
  - No real phone has run this release. Every screen came from headless Chromium.
  - No real thumb stands behind the scale. The misses it is centered on come from simulated players.
  - Safari: the 400-day cookie, the share sheet and the page the back button brings back.
  - The rank on a real day with 50 rounds or more. The lines come from tests and made-up totals.

## The second release, moved to a clean branch

- 2026-12-30, conductor. PR #218 passed the gate on the game and failed on two points: a section of `PEOPLE.md`, and conflicts with main. This branch starts from main and carries #218's files as one commit.
  - `PEOPLE.md` names nobody who is off the list, and does not say what a search found about anyone on it. `people.test.mjs` had a list of names too. It now checks that the page and the log's table hold the same people at the same handicaps.
  - From #223 the home page band and the second sitemap and `llms.txt` entries are gone. `SENDING` is gone.
  - `CONTRACT.md`: amendments two to four are marked accepted, and item 5 says a round with no answer may go again in the same visit.
  - "Martin Kaymer took 1." no longer breaks before the 1.
- Checks on the merged files: `check.mjs nine-greens --queue` with the home, games, tools, about and 404 pages: all pass (427 tests, parity, export, 102 game states, 97 queue entries). `measure.mjs --gate` on the same six pages: exit 0. JavaScript tests: 335 of 335. `home-check.mjs`: exit 0. `play-nine.mjs` by mouse, touch and keyboard, and one famous putt: PASS, no page errors.
- Not fixed, so the judge run stands: no game button on the first screen of the phone and tablet results (c2), and the source line cut by the screen edge on first load (c7).

## After the pass on PR #224

- 2026-12-30, conductor. The two follow-ups the gate left, and one color.
  - **The four games after a round (c2).** They sat under the whole result, at 976 to 1361 px on a phone 844 px tall. On a tablet, and on a phone 760 px tall or more, they now come first. A shorter phone keeps them last, because the share button has to stay on its first screen: at 760 px, with a friend's card and the longest rank line, that button ends at 741 px on a 360 px wide screen.
  - **The source line cut in play (c7).** The number taken off the screen height in `--view` left too little room under the view. On a laptop the line fit from the second hole on and was cut on the first putt, whose two links make the page 13 px taller. On a phone it was cut on every hole. The view gives up 26 px on a phone (33 for a famous putt), 20 on a tablet and 12 on a laptop, and the maps on a tablet 24. On a phone and a tablet "Not connected with any golf course or player" has its own line, so a phone shows the source line whole and that one just below.
  - **Hover colors after a tap.** `.fold summary` in `dd.css` and `.as-link` change color only under a mouse. A tap on a fold heading left it green on main and leaves it as it was here, on three pages.
- Not changed: a phone under 706 px tall, or held sideways, and a laptop 1024 x 768 still show the source line below the first screen. A phone under 760 px tall still shows no game button beside the result of a nine.

## After the pass on PR #225

- 2026-12-30, conductor. The two sizes the gate left, and two faults found on the way.
  - **A famous putt on a narrow phone.** Under 390 px wide the line over the putt takes two rows, so the source line ended 16 px past the screen on every phone from 740 px tall. The view gives up 20 px there.
  - **The 9th hole on a phone under 400 px wide.** The golfer, the year and the event made the advice four rows long, and the source line ended 20 px past the screen. A phone now names the golfer alone. The story just before has the year and the event.
  - **A 768 x 1024 tablet.** The view is at its smallest there, so the maps give up 42 px on a tablet up to 1076 px tall.
  - **"Practice" stuck out of the bar of games** by up to 19 px on a phone 360 to 378 px wide, live since the release. "The Major" is "Major" there now, as it was under 360 px. `width-check.mjs` did not look inside button bars. It does now: it fails on the old page and passes on this one and on every other page.
- Measured with each of the 19 famous golfers' names on the 9th hole, at 360 x 760, 375 x 812, 390 x 844 and 768 x 1024: the source line fits every time.

## How long a putt looks

- 2026-12-30. Sunny: "a 3 footer looks far and a 20 footer looks close." The first wrong step was in `behindBall()`: the camera stood back and up by about half the length of the putt, so every putt filled the same part of the view. The flag was held between 62 and 120 px tall, which hid the distance a second time.
- Now the eye stands in one spot behind the ball for every putt, and the flag, the cup and the ball are drawn in true proportion, with a smallest size for each. The camera leans with the line from ball to cup. Without that, the steeper ground would add feet to a climb and take them off a drop.

  | Ball to cup, share of the view's height at 358 x 398, all 526 putts | Before | After |
  |---|---|---|
  | 4 ft | 22 to 24% | 20% |
  | 10 ft | 32 to 39% | 37% |
  | 20 ft | 37 to 43% | 51% |
  | 35 ft | 42 to 52% | 61% |

- The pull is the same: 22% of the view still reaches the cup at any length. The levels and the scores do not move.
- `tests/camera.test.mjs` holds it at four sizes on all 526 putts: a longer putt looks longer, and the ball, the hole and the flag are in the picture. It fails on the old camera, where an 18 footer looked shorter than a 15 footer. Like the other `.test.mjs` files here, `check.mjs` does not run it.
- For each of the 526 putts, the line that goes in stays inside the view at 350 x 398, 280 x 224, 434 x 330 and 860 x 516.
- `share.png` and `view.webp` are drawn again from the same hole. The first post image, `launch/023-social/01.png`, still shows the old view.

## After Sunny played it on a phone

- 2026-12-30, conductor. Sunny opened The Major from a result and the row of games dropped to the bottom of the screen.
  - **The row of games.** Each screen shape has its own grid, and on a phone and a tablet the row had one place in play and another on a result: 745 and 49 px on a 390 x 844 phone, 1065 and 140 px on an 820 x 1180 tablet. It has one place now, at the top. A phone held sideways still has it under the view.
  - **"Next hole" on a short phone.** The row above the view takes 59 px, so the view gives up room under 664 px tall: 41 px on a 375 x 553 phone.
  - **The share button on a phone under 760 px tall.** The row used to go last there to keep that button on the first screen. The row goes first now. Up to 640 px tall the red tile shrinks, and the disclaimers are gone at every size, so the whole button shows at 375 x 553 on a plain result. With a friend's card it can still fall below the first screen.
  - **The maps on a phone** open in a box over the green. They used to be 700 px down the page.
  - **Three more.** A lock marks The Major while it is shut, where only a paler grey did. "Show the line, 1 left" says it is one a round before the tap that spends it. A tap on the green goes to the next hole after a putt is down. It waits 0.7 seconds, and it never ends the round: in review a double tap on the last hole opened the share sheet.
- `scripts/design/nine-greens-check.mjs` checks all of it but the lock and the label. It failed on the old page.
- **No disclaimers.** Sunny asked for the result to be said straight, since it is a game and should be as cheeky as the X posts. "Our scale, made for fun. Luck decides a lot of one round." and "Matched on handicap, not putting stats." are gone, and so is "made for fun" on every page. The golfer's line reads "Plays off about +9.2, says Golf Monthly." The folds still say how the scale works and where each number comes from. This replaces the contract's line on the caution beside the result.
