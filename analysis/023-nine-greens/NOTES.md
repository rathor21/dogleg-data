# 023 build notes

The first drafts and attempt 1 are cut to their lessons. The full text is in this file's history, at `817ae75`.

## The spec and attempt 1 (2026-12-29)

- Sunny asked for real greens, both maps, the QB Dimes loop (QB_DIMES.md), a new nine each day and a database behind the rank. The conductor turned down the researcher's quiz on golf odds and kept its two warnings: no handicap from one round, no thumb over the line.
- **Data.** Fairways can be OpenStreetMap relations. The USGS catalog lists some surveys its image service hands out empty, so the script takes the newest that answers. A survey can be older than the green. Nine courses qualify, with none to spare; the ones dropped and why are in `greens/courses.py`. No rule was loosened.
- **Drawings beat tests.** Looking at every green caught a canal that flooded Cog Hill, and a fix that removed Lake Michigan.
- **The view.** Paint ground solid from far to near, so a hump hides what is behind it. A shape cut behind the camera follows the ground along the cut.
- **The roll** felt short because the dot marked where the ball stops dead, the roll played 1.35 times too fast, and the zoom hid the slowing. The physics was right.
- **The arrows.** One arrow for each 1% can be counted; one arrow of growing size cannot. Each square moves the ball about the same amount, since it loses speed at a steady rate.
- A mode change cancels a roll in progress. With reduced motion on, redraw on every pull.
- The score service is its own Worker: the site's build token lists no D1 permission (S42), so a database there could break the site's deploy.
- A putt counts at release (contract, decision 15): `book()` in `play.js` saves the stroke before the ball rolls.
- Sunny dropped the handicap question during the build: the game names the level the round was putted at.
- Rolls run near 47 frames a second at phone size with the processor slowed 4 times, in headless Chromium.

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

## The gate on PR #211, and after (2026-12-30)

- `drawGreenMap` told the small map from the full one by its size, so a full map on a short laptop lost its arrows. The caller now says which it is. `check.mjs` counts the arrows in the pixels at three sizes; fewer than 3 fails.
- The help line gave the first putt's length on a later putt after a reload. It now uses the length from where the ball lies.
- The "missed low" or "missed high" mark was worked out when the ball stopped, so a reload in mid-roll lost it. `book()` works it out at release. 14 of 14 marks survive a reload; main lost all 14.
- `parity.mjs` tests `missSide` on putts in 36 directions: every test putt used to run along x, so a swap of x and y passed.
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
- `share.png` and `view.webp` are drawn again from the same hole.

## After Sunny played it on a phone

- 2026-12-30, conductor. Sunny opened The Major from a result and the row of games dropped to the bottom of the screen.
  - **The row of games.** Each screen shape has its own grid, and on a phone and a tablet the row had one place in play and another on a result: 745 and 49 px on a 390 x 844 phone, 1065 and 140 px on an 820 x 1180 tablet. It has one place now, at the top. A phone held sideways still has it under the view.
  - **"Next hole" on a short phone.** The row above the view takes 59 px, so the view gives up room under 664 px tall: 41 px on a 375 x 553 phone.
  - **The share button on a phone under 760 px tall.** The row used to go last there to keep that button on the first screen. The row goes first now. Up to 640 px tall the red tile shrinks, and the disclaimers are gone at every size, so the whole button shows at 375 x 553 on a plain result. With a friend's card it can still fall below the first screen.
  - **The maps on a phone** open in a box over the green. They used to be 700 px down the page.
  - **Three more.** A lock marks The Major while it is shut, where only a paler grey did. "Show the line, 1 left" says it is one a round before the tap that spends it. A tap on the green goes to the next hole after a putt is down. It waits 0.7 seconds, and it never ends the round: in review a double tap on the last hole opened the share sheet.
- `scripts/design/nine-greens-check.mjs` checks all of it but the lock and the label. It failed on the old page.
- **No disclaimers.** Sunny asked for the result to be said straight, since it is a game and should be as cheeky as the X posts. "Our scale, made for fun. Luck decides a lot of one round." and "Matched on handicap, not putting stats." are gone, and so is "made for fun" on every page. The golfer's line reads "Plays off about +9.2, says Golf Monthly." The folds still say how the scale works and where each number comes from. This replaces the contract's line on the caution beside the result.

## The arrows at the cup

- 2026-12-30, conductor. The follow-ups from the gate on PR #233, where four of the five c5 misses were arrows over the cup.
  - **The cup's own square.** The net puts the cup in the middle of a square, so that square's arrows ran across the hole. They now sit 0.34 m to the side of it, in front or to the right, and toward the low side, so the practice ring on the high side does not cover them. `countRead` does not change, and the same number of arrows shows.
  - **The square past the cup** no longer draws arrows in the middle column. They sat behind the flagpole, and the count never took them.
  - **The white box round the cup was missing on 113 of the 274 regular putts.** `layNet()` asked `a === cam.L` after adding a square and taking it off again, which does not always give `L` back. `netRows` counts squares from the cup instead. The first version of this fix had the same fault and passed its test, because the test used `cam.L` itself. The pictures showed it. The test now uses the page's own rows, and it fails with either fault put back.
  - Post images 01, 04 and 05 are drawn again. All three showed the old camera.

## After the gate on PR #235

- 2026-12-30, conductor. Held sideways, a phone now shows the source line beside the green, from the second putt on. It used to start under the first screen. The rows above it are `min-content`: with `auto` rows Chromium stretched the last one by the height of the help line and pushed the games down.
- Left as it is: the row of games stays under the green on a phone held sideways, as `.impeccable.md` says, and the first putt of a round keeps its source line below, since How to play fills that space.
- The story over a famous putt sits on a darker ground, so the flagpole no longer shows through the words. The alt text of 023-01, 023-04 and 023-05 names only what all three pictures show.

## The aim is the player's to find

- 2026-12-30. Sunny: "in the game we shouldnt be giving away where to aim ... the fun is to figure out where to aim". The help line said "This one is straight. Aim at the cup." or gave inches for each arrow, and the tile said "Level, breaks right". Both are gone from today's nine and the famous putts. The line now says the arrows point downhill, and the tile gives the height alone: "Level with the cup".
- This undoes two of "The read fixes" above: the line of help that prints the number for the putt, and the side on a level putt. "Level" alone misled because it read as "no break". "Level with the cup" can only mean height.
- Practice still coaches the aim, since it is a lesson and nothing counts.
- The level scale was set with simulated players who follow the count. Without the number on screen, real scores may run higher. Check the scale against the first real rounds.
- `node scripts/org/check.mjs nine-greens`: 57 data files match, parity OK, 427 tests passed, the page in 102 states. `nine-greens-check.mjs`: 139 states, 0 problems. `measure.mjs --gate` passed. Full rounds by phone and by keyboard ended in PASS, and the coached putts in Practice still go in.

## Arrows from the first putt

- 2026-12-31. Sunny: "Sometimes the arrows don't load on hole 1 first when you hit play". They were off on purpose. `redraw()` hid the net while `fresh()` was true, which is the first putt of anyone who had not finished a round or Practice, so hole 1 had arrows for some visits and none for others. It was not a loading fault: 40 loads by a returning player with every file held up at random, half of them resized on the way, all drew the arrows.
- **First wrong step:** the contract's rule that a new player's first hole shows no arrows. To a player it reads as a broken page. The arrows now show from the first putt, and the line of help says what they mean. The help buttons and the green speed still wait for the second hole or the first miss.
- The touch line lost "on the green", so it stays on two rows on a 375 x 667 phone and the link to Practice stays on the first screen.
- `nine-greens-check.mjs` now fails when hole 1 of a first visit differs from hole 1 of a later one. It fails on the old code.
- Not from this change: the same script reports two slips on this day's famous putt, at 375 x 553 ("Next hole" ends at 561 px) and 667 x 375 (the source line ends at 383 px). They are there on the old code too.

## More golfers at the high end

- 2026-12-31. Sunny asked for more famous golfers at the higher handicaps, since the game is hard. The score database held three rounds of the regular nine and one of The Major, all from December 30. The regular nine took 17, 20 and 22 putts, and The Major 20. On that day's shift 20 putts is 28 to past 30 and 22 is past 30 whatever the misses. That is four rounds, so it says little about the scale.
- Eleven people joined from 15 up, most of them known away from golf ([PEOPLE.md](PEOPLE.md)). Past 30 now draws on five people and not three, from 25 up.
- A level now widens until its people are of two kinds. Level 19 had six people of one kind.
- The level scale is untouched. Check it once there are 50 rounds or more.
