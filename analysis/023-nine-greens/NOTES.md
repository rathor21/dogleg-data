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

## The read fixes and the gate on PR #211 (2026-12-29 and 30)

Cut to the lessons. The tables and figures are in this file's history, at `af69115`.

- An arrow is worth 1 inch under 8 feet, 1.5 to 14 and 2.5 past that, since a ball that rolls longer breaks more. Holed by the count at the right pace: 102 of the 207 regular first putts, 54 before. `tune.mjs count` and `levels` print the figures. All come from simulated players, and the thumb sizes are guesses.
- Aim advice is in inches at the hole. "Missed low" and "Missed high" name the side. "Level" names the side a putt breaks to.
- A caller says which map it draws: the size alone mistook a full map for the small one. `check.mjs` counts the arrows.
- What a putt shows is worked out at release in `book()`, so a reload in mid-roll loses nothing.
- `parity.mjs` tests putts in 36 directions, since a swap of x and y passed when all ran along x.
- `results/nines.csv` is kept by hand, though `CONTRACT.md` lists it under the export.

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

## Three reviews, the release and its first two follow-ups (2026-12-30)

Cut to the lessons. The full text is in this file's history, at `cfe79d3`.

- **The rank** counted a tie as half, so 40 of 100 players on the best score each read "Top 20%". Ties count in full, and `test_every_rank_is_true_with_ties` holds it.
- **`save()` in `memory.js`** wrote the memory as it was when the page opened, so a second tab wiped finished rounds. It reads, changes and writes in one step now.
- A new player most often lands past 30. The result there says "Closest on our list" and names one of a few people.
- `greens/build.py calendar` trades a day's 9th when the Saturday mix would hold two greens from one course.
- `PEOPLE.md` names nobody who is off the list, and does not say what a search found about anyone on it.
- **Heights.** The view gives up room for the rows around it, by the tallest version of the page: a first putt has two more links, and a narrow phone has a two-row line over a famous putt. On the 9th a phone names the golfer alone.
- Hover colors in `dd.css` change only under a mouse, so a tap leaves none behind. `width-check.mjs` looks inside button bars.
- **Left as it is.** The source line sits below the first screen on a phone under 706 px tall and at 1024 x 768.
- **Not verified.** A real phone, Safari (the 400-day cookie, the share sheet, the back button), a real thumb behind the scale, and the rank on a real day with 50 rounds or more.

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

## The story of a famous putt fits its rows

- 2026-12-31, conductor. The two slips #247 left (375 x 553 and 667 x 375) came from the story card, not from the putt. **First wrong step:** the card spans the view's grid rows, so a story taller than them stretched them and pushed the rows down until the player took the putt. The slip changed with the day's putt: at 667 x 375, 12 of the 19 famous putts had it.
- The card has smaller type and gaps on a phone held sideways and on a phone up to 640 px tall, and 10 px less space on other phones. Its ground is solid now, so the flag no longer shows through.
- `nine-greens-check.mjs` opens all the famous putts on a day each is on, as its own game and as the 9th hole, at 12 phone sizes. The old check saw only the day it ran on.
- Left as it is: at 320 x 568 the help row of six famous putts ends 15 px below the screen, with or without the story. Main has the same.

## Arrows from the first putt

- 2026-12-31. Sunny: "Sometimes the arrows don't load on hole 1 first when you hit play". They were off on purpose. `redraw()` hid the net while `fresh()` was true, which is the first putt of anyone who had not finished a round or Practice, so hole 1 had arrows for some visits and none for others. It was not a loading fault: 40 loads by a returning player with every file held up at random, half of them resized on the way, all drew the arrows.
- **First wrong step:** the contract's rule that a new player's first hole shows no arrows. To a player it reads as a broken page. The arrows now show from the first putt, and the line of help says what they mean. The help buttons and the green speed still wait for the second hole or the first miss.
- The touch line lost "on the green", so it stays on two rows on a 375 x 667 phone and the link to Practice stays on the first screen.
- `nine-greens-check.mjs` now fails when hole 1 of a first visit differs from hole 1 of a later one. It fails on the old code.

## More golfers at the high end

- 2026-12-31. Sunny asked for more famous golfers at the higher handicaps, since the game is hard. The score database held three rounds of the regular nine and one of The Major, all from December 30. The regular nine took 17, 20 and 22 putts, and The Major 20. On that day's shift 20 putts is 28 to past 30 and 22 is past 30 whatever the misses. That is four rounds, so it says little about the scale.
- Eleven people joined from 15 up, most of them known away from golf ([PEOPLE.md](PEOPLE.md)). Past 30 now draws on five people and not three, from 25 up.
- A level now widens until its people are of two kinds. Level 19 had six people of one kind.
- The level scale is untouched. Check it once there are 50 rounds or more.

## After the gate on PRs #248 and #249

- 2026-12-31, conductor. A link to yesterday's famous putt said "Today's famous putt" over the story. **First wrong step:** `tale()` in `view.js` got the game and not the day. It says "A famous putt" on any other day, and the line above names the day. `nine-greens-check.mjs` opens both and fails on the old code.
- The event has more room under the golfer's name on the story, and the story has more under the name on the result.
- Left as it is: the 320 x 568 help row, and the event beside the name on a phone held sideways, where the story has no room to spare.
- The first try at that room pushed one story's rows down 4 px at 359 x 641. The card gave the 4 px back from its padding.
- `check.mjs nine-greens --queue`: 57 data files match, parity OK, 427 tests passed, 102 page states, 97 queue entries, exit 0. `nine-greens-check.mjs`: 1,056 states, 0 problems. `measure.mjs --gate` and `width-check.mjs`: exit 0.

## Easier, on purpose

- 2026-12-31. Players said the controls are tough, the game is too hard, and golfers read aim in cups. Sunny ordered the work, asked for it live the same day, and set the gimme: "putter length is a typical gimme range so 3ft is good".
- **First wrong step of the controls:** the aim was an angle. One px of thumb turned the line as much on a 35 footer as on a 4 footer, so the longer the putt, the less room the thumb had. Now sideways travel moves the end of the line at the cup. A thumb that slips as it lifts is read from where it held still.

  | Room for the thumb, px in total | 8 ft | 14 ft | 25 ft | 35 ft |
  |---|---|---|---|---|
  | Before | 5.3 | 2.8 | 1.5 | 1.3 |
  | After, with the rules below | 17.6 | 9.6 | 5.7 | 4.5 |

- **The rules** (`RULES` in `greens.js`, `tuning/rules.csv` has each step): Stimp 9, a 3 foot gimme, and a hole that takes the ball from 1.3 times as far out up to 8 feet, fading past that. The Major keeps its rules and gets the new pull.

  | Simulated players, regular nine | Before | After |
  |---|---|---|
  | First-timer, putts | 18.17 | 16.82 |
  | First-timer, holes with three putts or more | 14.8% | 6.9% |
  | First-timer, rounds with one of those | 81% | 51% |
  | Good reader, putts | 13.19 | 12.22 |
  | Good reader, perfect rounds | 0.06% | 0.47% |

  The players are guesses. No real thumb was measured. Stimp 8 with the same cup gets three putts under 5% of holes, but it lets perfect rounds past 1 in 200, so the evaluator moved the bound to 7.5%.
- **The scale** past row 1 is ours alone, since the game is easier than a real green. The page says so.
- **A round keeps the rules it began with** (`round.rules`). On the first day of new rules both kinds of round reach the score service, so the page compares nobody that day (`mixedDay()` in `after.js`).
- **Cups** count from the edge of the hole (S44). The experts there disagree, and How to play says which way we count.
- **Sound** is made in the browser and off until tapped. Nobody has listened to it: the checks read levels, lengths and clicks.
- Not verified: a real phone, a real thumb, Safari on iOS and a real screen reader.
