# 023 done contract: Nine Greens. What handicap do you putt like?

> **Since 2027-01-02** [SPEC_5.md](SPEC_5.md) and [game-rules.md](../../docs/design/game-rules.md) decide what is on the screen. Where this contract asks for a sum, a stat tile, a table, a source or an estimate label on the game's page, they win. The rules of a round, the physics, the level, the reference values, parity, privacy and accessibility stand.

Issue #206. Written by the evaluator on 2026-12-29 from [SPEC.md](SPEC.md) and [SOURCES.md](SOURCES.md). The gate checks the build against this file, the public tests, the browser scenarios in `eval/nine-greens/cases.json`, the rubric beside them, and a holdout set the builder does not see. Where this file and the spec differ, this file wins.

**Amended 2026-12-29**, for two changes Sunny asked for. The round now ends on a level, not on a handicap to beat, and the page never says what a putt plays like. What moved:

- `level` is new. `result_line`, `share_text` and `state_from_url` changed. `verdict` and the `h` key are gone.
- The page may say "You putted like a 12 handicap" about one round, under the rules in "The level" below.
- A putt counts when it is released (decision 15). Before, leaving during a roll cancelled it.
- `expected_putts` and its reference values did not move. The fold prints them.

**Amended 2026-12-30, accepted by the evaluator**, with the fixes Sunny put ahead of promotion ([the hold](https://github.com/rathor21/dogleg-data/issues/206#issuecomment-8204924231)). The build session wrote these changes to this file, the public tests and the scenarios. The before-and-after figures are in `NOTES.md`, "The read fixes".

- `count_read`: an arrow is worth 1 inch under 8 feet, 1.5 to 14 feet and 2.5 past that. `count_in(ft)` returns it. `COUNT_IN` stays 1.5, the middle value.
- `level`: every row of the regular scale is one putt lower. The Major's scale does not move, so it now takes two putts off, not one.
- `grade`: the aim advice is in inches at the hole. It was in degrees.
- The rise reads "Level, breaks left" or "Level, breaks right" when the putt that goes in starts outside the hole. In The Major it reads "Level, with break". `break_in` and `side_word` are new.
- After a gimme the page draws the putt that goes in, as it does after any other miss.
- A miss that went by the hole says "Missed low" or "Missed high", and the line under the result counts them.
- `results/daily.csv` is new: the count on every regular first putt.

**Amended 2027-01-01, play your friends, proposed by the build session for the evaluator to accept or change**, for a change Sunny asked for that day ([SPEC_3.md](SPEC_3.md), [ADR 0006](../../docs/adr/0006-group-names.md)).

- `/round` answers one more key, `groups`. `/groups`, `/join` and `/leave` are new, and `/forget` deletes a player's names too. `workers/scores/test/groups.test.mjs` covers them.
- Item 5 of "The page": a group adds calls of its own. `/groups` goes out when the page opens, after a round counts and when the page shows again, for a player in a group or with a group's link. It holds the day, the code and, for a player who has one, the id. `/join` and `/leave` go out on a press. A player with neither a group nor a link sends nothing new. Joining turns "Leave my score out" off, and the box says so first.
- The promise "No name." holds for a player in no group. In one, the page says "Your group sees the name you gave it."
- A name from the service is text and never HTML. `node scripts/design/nine-greens-group-check.mjs` plays all of this with several browsers and the real Worker.

**Amended 2026-12-30, a second time, accepted by the evaluator**, for the model half of [SPEC_2.md](SPEC_2.md).

- `level`: a round can read better than a 0 handicap, down to -10, printed `+10`. Putts and misses make one number on a curve, and the number picks the name. Before, the putts alone picked the name.
- The curve follows what real golfers take, from a Tour pro to a 15 handicap. Past 15 it is ours. A Tour pro is -5.4, from S43, where SPEC_2 guessed -5.5. That moves a plus handicap by one in about 3 of 100 cases.
- `rank_line` returns `None` below the middle. `share_text` has a new five-line shape. `state_from_url` takes `m=famous` and returns `c`, a friend's card.
- New: `famous_shift`, `band_putts`, `tile`, `golfer`, `famous_line`, `share_link`, `top_share`.
- The page parts of SPEC_2 are in the third amendment.

**Amended 2026-12-30, a third time, accepted by the evaluator**, for the page half of [SPEC_2.md](SPEC_2.md).

- The browser keeps one list of the rounds that count, `{d, m, s, h}`, and works out the streak, the average, the badges and the ball colors from it. What the first release stored is carried over (`memory.js`, `tests/memory.test.mjs`).
- The hole on the sign is the hole on the card. A famous putt on the last hole keeps the number of the hole it stands in for, 9 or 18, and the story names the hole it was hit on.
- `screen()` in `view.js` and `export.py` gives `file`, `card`, `status` and either `sign`, `putt` and `coach` or `result`. `where` and `example` are gone.
- A new player's first hole shows the arrows (Sunny, 2026-12-31), but no help buttons and no green speed. Those come with the second hole, or with the first miss.
- A putt over 50 feet gets a read in words, since the count falls short there, and the dot says how far left or right of the cup it points.
- The chart of everyone's putts needs 50 rounds, as the rank does. On a phone it sits under the share button, so the button does not move when the answer comes in.
- Opening today's finished card sends the round once more. The service keeps the first one, and the page gets the latest totals. Item 5 of "The page" below changes with it.

**Amended 2026-12-30, a fourth time, accepted by the evaluator**, after three reviews of the release. `NOTES.md`, "Three reviews before the release", says what they caught.

- `rank_line` and `top_share` count ties in full, so each line is true on a day when many share a total. "Better than" is now "Level with or better than".
- `share_text`: a one-putt on the famous 9th of the regular nine adds a line, "I holed J.J. Spaun's 64-footer." Pass the row of `famous.json` as `famous`. Past 30 it leaves the golfer out.
- `results/daily.csv` has holes 1 to 8 only. The 9th is a famous putt, so its old 6-footer is never played.
- A Saturday mix never has its famous 9th on a course that is among its first eight.
- Past a 30 handicap the page names a golfer from the top of the list.
- The regular nine is "Today's nine" everywhere the page names it, and a second go is a "Replay".
- A counted round that never reached the service goes out again, in the same visit or a later one, while the service still takes its day. Item 5 of "The page" changes with it.

**Amended 2026-12-30, a fifth time, proposed by the build session for the evaluator**, for a change Sunny asked for: working out where to aim is the game, so a round no longer gives it away.

- The rise reads "Level with the cup" on every level putt, in every mode. This replaces "Level", "Level, breaks left", "Level, breaks right" and "Level, with break" in the first set of amendments.
- The line of help over a putt never names a side, a distance to aim or a straight putt. This drops the read in words past 50 feet from the third amendment.
- Unchanged: the coaching in Practice, the count in How to play, "Show the line" once a round, the dot's own numbers, and the grade after a miss.

**Amended 2027-01-01, the level adds up, accepted by the evaluator**, for a change Sunny asked for after a friend's round: 17 putts with a 2.3-foot average miss read 21, and 15 putts with 2.5 feet read 11. Sunny picked the sum below on 2027-01-01 and asked for it that day.

- Row 3 of `RULES` is new, from 20270101. It putts as row 2 does. Its level is putts plus the average miss in feet, less 15, times 3. "The level" below has the rule and the reasons.
- New: `average_miss`, `sum_line`, `scratch_score`, and `plays`, the key of the first row whose putts are as hard. "Your fewest putts yet" and the day without a rank go by `plays`, since a change of scale leaves putts comparable.
- **Dropped for row 3, by Sunny's decision:** "a round with more putts never reads better than one with fewer". It now can, when its misses stopped closer. Rows 1 and 2 keep the old line, and so do the tests for them.
- `shift` moves nothing under row 3. Everyone putts the same famous 9th, and a player can check the sum by hand.
- The result prints the sum under the numbers: "17 putts + 2.3 ft = 19.3. Scratch is 15, and each point over it is 3 more."

**Amended 2026-12-31, PR 1, proposed by the build session for the evaluator**, for the easier game Sunny asked for. The numbers of the new rules are row 2 of `RULES`, pinned at the gate on 2026-12-31.

- "The rules of a round" below is new: two rows of rules, and which of them a round is played by. `rules_for` is new. `roll`, `solve` and `level` take a rule's values as last arguments. Left out, they are row 1's, so every older figure in this file stands.
- "The hands" below is new: `pullAim`, a way to cancel, and how much room the thumb has.
- "The aim in words" below is new: cups or inches. `grade` also returns `pace_text` and `off_in`.
- "Sound" below is new. It is off until a tap.
- On the day a row starts, the page shows nothing that ranks one player against the others. Item 12 of "The page".
- Unchanged: no line of help says which way a putt breaks or where to aim, Practice still coaches the aim, "Show the line" is once a round, The Major has a real hole and no gimme, and `putting-speed/putt.js` and `makeputt.js` do not move.

**Amended 2026-12-31, PR 2, proposed by the build session for the evaluator**, for the 3D green Sunny asked for.

- "The 3D view" below is new. The physics, the score, the aiming view and every word stay as they are.
- Item 6 of "The page", the speed rule, now names what a player on a slow device gets. Item 7 covers the 3D view.

**Amended 2026-12-31, PR 3, proposed by the build session for the evaluator**, for the finish Sunny asked for.

- "The finish" below is new: fireworks for two rare moments, and an opening on the first hole of the day.

**Amended 2026-12-31, asked for by Sunny**, after the first hole changed from 2D to 3D on screen.

- "The 3D view" and "The opening": the first green stays covered until its 3D view is ready, and no hole changes view while it is played.
- "Next hole" sits on the green. Item 11 of "The page".

**Amended 2026-12-31, asked for by Sunny**, for first-time players and replays.

- Practice is the **Tutorial** on screen. The code, the address (`?m=practice`), the counts and this contract keep the name practice. Each of its three putts teaches one thing: pull and let go, pull less downhill, aim to the high side at the pink ring. After a miss it coaches the next putt too, with the ring where that putt breaks. The count of the arrows is in the fold "Read a green" only.
- The first putt of a player's first nine offers the tutorial as a button, also after a famous putt, on the first screen of every phone from 320 x 640.
- "Show the line" is the **Start line hint**. It says "1 time use", then "Used this round", and stands apart from the switches. Colors and Grid carry a switch that shows on or off.
- The result has "Replay these, for fun" as a button under the share button, then a button for each of today's other games that is open and has no score yet. The result of another day offers today's games the same way.

**Proposed 2027-01-02, for the evaluator to accept or change**: the game redesigned as a game, asked for by Sunny. [SPEC_5.md](SPEC_5.md) has the whole of it and [game-rules.md](../../docs/design/game-rules.md) the rules.

- Unchanged: the physics, the lengths, the cup, the gimme, the level, what counts, what is stored on the server, the score service, and the links.
- `putt_words` says "Sidehill" for a putt that ends as high as it starts and has 1% of slope or more across its line. It never names a side. "Flat" stays for the rest.
- The method, the tables and the sources stand on `nine-greens/how/`, one link from the game. No page lists the golfers or the famous putts.
- The word for a putt lies on the green again, where it hides neither the ball, the hole nor the last foot of the putt. This replaces the place in the row of help, and keeps what #299 asked for. The same check holds it.
- The Green Jacket asks for 20 of the 29 medals.
- The checks: `scripts/design/game-rules-check.mjs`, and the ones below.

**Proposed 2027-01-02, for the evaluator to accept or change**: slopes a player can see, asked for by Sunny.

- The tile keeps its words, "Downhill 6 in", and gains a gauge: 1 to 4 arrows by the steps of `arrows`, from the rise over the length, with Gentle, Medium, Steep or Severe. A putt that names any inches has one arrow at least, and a level one has no gauge. It stands in every mode, as the rise does.
- The arrows on the green have a color for each step. Their number, their place and the count in "Read a green" stay as they were.
- On a putt of 2.9 m or more, `walk` takes the view to 1.3 m before the hole and back. A pull on the way is no putt. A player's first putt does not offer it, and The Major does.
- `green-map` shows the putt and not the whole green, which is small in its corner. `side-map`, the putt from the side, takes the place of `hole-map`. The small map has arrows, except in The Major.
- Unchanged: no word on the page says what a putt plays like, which way it breaks or where to aim. The first screen has 12 controls at most, with the trophy room.
- The checks: `site/nine-greens/tests/slopes.test.mjs` and `scripts/design/nine-greens-slopes-check.mjs`.

**Proposed 2027-01-02, for the evaluator to accept or change**: a clip of the best putt ([#286](https://github.com/rathor21/dogleg-data/issues/286)).

- A finished nine, Major or famous putt has "Share my best putt" under the share button. It is the longest first putt that went in, or the one that stopped nearest the hole when none did. A replay never takes the place of the round that counts.
- The button shows only where the browser encodes H.264, and only for a round whose first putts this browser kept. An example round has none.
- The file is an MP4 of 1080 by 1350 at 30 frames a second, without sound. The browser makes it and nothing is uploaded. It goes out through the share sheet with the friend's link, or is saved where there is none.
- The words say how the putt ended only after the ball has stopped. The box says that the clip shows how the putt breaks.
- A clip sent or saved counts as a share named `clip`. Opening the box does not.
- The checks: `site/nine-greens/tests/clip.test.mjs` and `scripts/design/nine-greens-clip-check.mjs`.

**Proposed 2027-01-02, for the evaluator to accept or change**: see a friend's ball ([#285](https://github.com/rathor21/dogleg-data/issues/285)).

- A shared link of a round takes `&p=` after `c`: six letters and digits for the first putt of each hole, its line from the cup and its distance. `000000` is a putt the browser did not keep, and with none kept there is no `p`. A Sudden Death link takes one, the putt that missed. `share_link`, `share_text` and `state_from_url` do not change: the page adds `p` and reads it on its own.
- The page hits the putt as `p` would give it back, so a link holds the putt that was rolled. That moves an aim by 0.3 mm on a 12 meter putt.
- After the player's first putt on a hole, and never before it, the line over the sign says "Your friend holed this one." or "Your friend left it 2 ft 3 in away.", and the view goes back behind the spot with both balls on it. With reduced motion it does not move. Holing the famous 9th in one keeps its fireworks, and the line alone says how the friend did.
- A `p` of the wrong length, with other signs, or with a putt that ends another way than `c` says shows nothing. A link without `p` works as before.
- The score service gets none of this. The fold on friends' links says what a link holds.
- The checks: `site/nine-greens/tests/theirs.test.mjs` and `scripts/design/nine-greens-friend-check.mjs`.

**Proposed 2027-01-02, for the evaluator to accept or change**: a shared score says itself in the chat ([#318](https://github.com/rathor21/dogleg-data/issues/318)).

- A shared score links to a page that says it: `/nine-greens/beat/<putts>/` for 9 to 30 putts in a nine or The Major, `beat/famous-<putts>/` for 1 to 9 on a famous putt, and `beat/sudden-<made>/` for 1 to 28 in a row. What follows the question mark is as before. `BEAT` in `greens.js` lists them. Past 30 putts, and for a run of none, the link goes to `/nine-greens/` itself.
- Each page has its own `og:title`, such as "15 putts. Beat that.", and its own picture of 1200 by 630. A score nobody can beat says "Match that."
- A browser goes on to the game at once, with the question mark and all after it kept, and Back leaves for where the player came from. Without scripts there is one button, Play.
- The pages are `noindex`, stand in no sitemap, and have no `og:url` and no canonical link, since an app that followed one would lose the card.
- Links from before work as they did.
- The checks: `site/nine-greens/tests/beat.test.mjs`, `scripts/design/nine-greens-beat-check.mjs` and `scripts/design/nine-greens-friend-check.mjs`, which plays its links through these pages.

**Proposed 2027-01-02, for the evaluator to accept or change**: play any nine from the past ([#284](https://github.com/rathor21/dogleg-data/issues/284)).

- Every nine from the first day to yesterday is two taps from a result: "Pick an older nine" opens the fold `older`, and a row opens the nine. The games page has the same list. Each row gives the course, the day, and the putts where this browser knows them, or "Play".
- With more than seven nines the list offers a choice of course.
- None of them counts: the list of rounds, the streak and the service stay as they were. The first screen has no new control. On the first day there is no list.
- The checks: `site/nine-greens/tests/older.test.mjs` and `scripts/design/nine-greens-older-check.mjs`.

**Proposed 2027-01-02, for the evaluator to accept or change**: Sudden Death, [SPEC_4.md](SPEC_4.md), under Sunny's order that the game comes first.

- `?m=sudden` opens a run: putts of 3, 4, 5 feet and on to 30, no gimmes, no hint, and one miss ends it. `&d=`, `&s=` (1 to 999999) and `&b=` (1 to 28) together name a friend's run, and the same three deal the same putts in every browser. Any of them missing, out of range or from a day later than tomorrow gives a plain run.
- A run is kept nowhere but as the longest one, `sudden` in the browser's memory, and as today's run, `daily` (below). It sends nothing to the score service, and leaves the list, the rounds, the streak and today's nine as they were.
- The average runs of real golfers are in `results/sudden.csv`, and the board calls them estimates and says that the game is easier than a real green.
- The row of games has today's nine, the famous putt, The Major and Sudden Death for everyone. On a tablet or a laptop (wider than 620 px and taller than 480 px) it also has the tutorial, for a player with no finished round and no tutorial.
- Proposed 2027-01-02 (conductor): on a phone the tutorial takes the place of The Major in that row while it is on, so the game in play is always the one marked.
- Proposed 2027-01-02 (conductor): the sign shows every course name whole, at 14 px or more. In Sudden Death it has the course and the putts in a row, and the ladder under it shows which putt is up. A screen reader still hears "Putt 4".
- Proposed 2027-01-02 (conductor, #319): **today's run**. The first run of Sudden Death on a day is the same in every browser: the day's greens, rules and seed, also from the page of an older nine. Each run after it is random. Before the first day it is the first day's.
- Proposed 2027-01-02 (conductor, #319): the first try stands. Each putt counts at release, in `daily`: `d` the day the run began, `made` the putts holed, `out` whether it is over, `before` the longest run ahead of it. A reload or a change of game comes back to the same putt, and after a miss to another run. A second tab that is behind changes nothing. Past midnight a run goes on and stays under its day. "Delete my scores" takes it.
- Proposed 2027-01-02 (conductor, #319): a friend's link opens first and leaves today's run waiting. A link to today's run is the exception: it plays today's run while that waits, and is a dare like any other after that.
- Proposed 2027-01-02 (conductor, #319): the help line of the first putt says "Today's run." and nothing else in play does. Its board has the chip "Today's run", and after a friend's putts a link says "Play today's run" while it waits. The row of games says "Putt 4" when today's run is under way, "Today: 6" when it is over, and the best before that. No word of how a putt ends comes before the ball stops. The words to share begin "Today's Sudden Death: 6 in a row."
- `/tally` takes `sudden start` and `sudden 1` to `sudden 9`. Until the counter's Worker is deployed again, it drops those and keeps the rest.
- The checks: `site/nine-greens/tests/sudden.test.mjs` and `scripts/design/nine-greens-sudden-check.mjs`.

**Proposed 2027-01-02, for the evaluator to accept or change**: a match with one phone, [SPEC_6.md](SPEC_6.md), under Sunny's order that the game comes first.

- The row of games has a fifth button, "Match". It opens a box that asks how many play, 2 to 4, and a tap starts the match. `?m=match` opens the same box over today's nine. This replaces the row of four in the amendment on Sudden Death.
- A match is five holes of 6, 10, 15, 20 and 30 feet, one putt each from the same spot. Holed beats not holed, then the nearest ball in whole inches wins. Level players each win the hole. Level after five, the players in front putt one more 20-footer at a time until somebody wins, 30 holes at most.
- No gimmes and no hint. A new seed deals each match from the day's greens, and the same seed deals the same putts in every browser.
- Who putts first moves on by one each hole and each rematch. Until the last player has struck, no ball, line or side of an earlier putt shows, only how close the best one is.
- It sends nothing to the score service and changes neither the list, the rounds, the streak, the medals nor the best run. The tab keeps the match so that a reload comes back to the same putt.
- `/tally` takes `match start` and `match 1` to `match 9`. Until the counter's Worker is deployed again, it drops those and keeps the rest.
- The checks: `site/nine-greens/tests/match.test.mjs` and `scripts/design/nine-greens-pass-check.mjs`.

**Proposed 2027-01-02, for the evaluator to accept or change**: a live match, each player on a phone of their own, [SPEC_6.md](SPEC_6.md).

- `?match=` and 12 letters or digits opens the box of a live match over today's nine. Anything else in `match` is ignored. The box of "Match" offers a live match only when `GET /ok` of the live server answers, and asks for that only when the box opens.
- Until a player has struck, the page says that a friend has putted and nothing of how. No ball, line, score, sound or word gives it away.
- Every page works out the match from the strikes alone, and all of them show the same score and winner.
- A dropped line or a reload in the middle of a hole comes back to the same seat, hole and score, and a strike or a wish for a rematch the server never got goes out again.
- A link opened with no word from the server within five seconds says "Live matches are off right now." and offers the match with one phone. The address keeps the match, so a reload tries again. Once the server has answered, a dropped line comes back by itself.
- What goes out is a key made for the match, the day and each putt. Never the player's id, a name or a score. We store none of it. The page says that Cloudflare logs the code in the link, and no putts.
- The checks: `site/nine-greens/tests/live.test.mjs` and `scripts/design/nine-greens-live-check.mjs`, with a stand-in server and with `--server` against the real one.

**Proposed 2027-01-02, for the evaluator to accept or change**: no luck in a putt ([#283](https://github.com/rathor21/dogleg-data/issues/283)).

- On one putt under one row of rules, the same line and distance give the same roll, in every browser and both views, to the millimeter. No random call enters the pull, the roll, the playback or what they load.
- How to play and the games page say so. They say "the same line and distance", since the same thumb travel reaches another distance on a screen of another height.
- The checks: `site/nine-greens/tests/luck.test.mjs` and `scripts/design/nine-greens-luck-check.mjs`.

**Proposed 2027-01-02, for the evaluator to accept or change**: the red word leaves the green ([#299](https://github.com/rathor21/dogleg-data/issues/299)).

- While the word shows, it covers neither the ball, the hole, the last foot of the putt, the button nor the help. It stays on the screen, and nothing moves when it goes.
- The check: `scripts/design/nine-greens-word-check.mjs`.

**Proposed 2027-01-02, for the evaluator to accept or change**: the trophy room knows your miss ([#320](https://github.com/rathor21/dogleg-data/issues/320)).

- "Your stats" opens on one line and one picture: a green from above, the ball from the foot, an arrow to the downhill side on the right, and a red smudge where the missed first putts of the last 5 counted rounds of today's nine finished. Far ones are drawn nearer, so they stay on the green. No number stands in the panel but the 3 of the next point.
- The line is "You leave it short.", "You hammer it.", "You miss low.", "You miss high." or "No pattern. Nice." Under 3 rounds it says "Play 3 rounds and we'll tell you your miss." with no smudge.
- Over `miss-sim.mjs`, with 3 rounds and with 5, a player with no lean reads "No pattern. Nice." at least 95 times in 100, and one who is 15% short or hard, or half the break off, gets their own line at least 90 times.
- "Closer than last week." shows when the first putts of the last 7 days finished a tenth closer than those of the 7 before, or more, with at least 3 rounds in each. One in the hole is no distance away. A worse week goes unsaid.
- On the day a round that counts changes the line, the More fold of its result gives the new one, once. Nothing is stored for it.
- An entry of today's nine in the browser's list may carry `f`, one item a hole: 0 for a first putt in the hole, else `[low, past]` in whole inches, 240 at most either way. `low` is plus on the side the ground falls to and 0 on a putt that does not break. `past` is minus for a putt that stopped short. An `f` that is damaged or does not fit the scores goes, and its round stays. A round begun before this release has none.
- The score service gets what it got before, and "Delete my scores" takes all of it. `/tally` takes the feature `your-miss`, once a page load when the line shows, and never which line.
- The checks: `site/nine-greens/tests/miss.test.mjs` and `node analysis/023-nine-greens/miss-sim.mjs`.

**Accepted by the evaluator, 2027-01-01, asked for by Sunny**: more players should find and play the other games.

- **The row of games** is four raised buttons, each with the game's name and its state: Play, Playing, Hole 4 (a nine left on the 4th), 16 putts, Locked, Example, or Learn for the Tutorial. Same place and order as before. Under 360 px "Famous putt" is "Famous", and a finished game drops its check.
- **After a round** the day's other games come right under the share button, ahead of the replay, with a heading and a line over them: "2 more games today", "1 of 3 played. You opened The Major." This replaces the order in the amendment of 2026-12-31. With all three played the line gives the day's putts, and the button offers yesterday's nine, or the day before's when that one is played. Neither counts.
- **The ghost thumb** (`demo.js`) shows the pull before the first putt of a player who has never finished a nine or the tutorial. It is no putt, and nothing is saved or counted. A touch or a key ends it. It comes back 2.6 seconds after one that made no putt. Reduced motion leaves it out.
- **The next color.** Under the streak: "Play 2 more days in a row to open the yellow ball and flag." Gone when every color is open.
- **Hat Trick**, a badge for all three games on one day.

**Amended 2027-01-02, asked for by Sunny, for the evaluator to accept or change**: the page gives less away and says things once.

- The search answers under the folds are gone. They repeated "The levels, and what real golfers take", which keeps both tables. The `abstract` in the JSON-LD stays.
- The list of golfers a level can match is gone. The result still names one golfer, the handicap and who says so. How the match works is in "Where the numbers come from", with no names.
- The list of famous putts is gone, since it said how each one breaks. "Where the greens come from" says the ball and hole spots are ours, set from reports. `placed` stays in `famous.json` and is not printed.
- The check: `site/nine-greens/tests/giveaways.test.mjs`.
- The record, the badges and the collection left the band under the game for the **trophy room**, a box that a button on the green opens in every game, and one on each result. `#yours` in the address opens it. Opening it changes nothing in the round under it.
- A tenth badge, `green-jacket`, is earned with every other badge on offer. Like the others it is worked out from the list of rounds and stored nowhere.
- The record adds the longest run of Sudden Death, which stays in this browser.
- The collection names only the famous putts the player has met, and says how many are still to come.
- The check: `scripts/design/nine-greens-room-check.mjs`.

**Proposed 2027-01-02, for the evaluator to accept or change**: a pool of greens for tournaments ([#347](https://github.com/rathor21/dogleg-data/issues/347)), [SPEC_7.md](SPEC_7.md), "The greens".

- `site/nine-greens/pool/` holds a file for each of the 162 greens of the course nines, with six fair putts of 4, 5, 6, 8, 10, 12, 14, 25 and 35 feet, and one for each famous putt. No page loads them yet, and `data/` is as it was.
- **A file there never changes once it is on main**, since a tournament stores a putt as its green and its place in `pins`. Another set of putts or a better survey gets a new name. So does the roll: 200 strokes end where they did, to 1e-9.
- The checks: `site/nine-greens/tests/pool.test.mjs` and `analysis/023-nine-greens/tests/test_pins.py`.

## Corrections to the spec

1. **Expected putts above a 10 handicap.** The spec's table (16.73 / 16.93 / 17.18 / 17.24 at 15 to 30) does not follow from the rule it states. The source for three-putts from 20 feet and out (015 S11) prints three groups, 1-5, 6-10 and 11-15, and says "not given" past 15. The rule is now: put each group at its middle (3, 8, 13), draw straight lines between them, and hold the end values outside. The table under "Reference values" replaces the spec's.
2. **Long one-putts.** 12 of 100 from 15 to 24 feet sits above what 015 gives a 15 handicap from 14 feet (10.8). A golfer never holes more from farther away, so the long rate is capped at the same golfer's rate from 14 feet. This moves only The Major's 20-footer.
3. **Break.** The spec's "about 10 in" for 8 feet on a 2% side slope is S35's first-order figure, which leaves out how friction turns with the ball. The full motion gives 8.0 in.
4. **The calendar repeats, so it needs whole weeks.** A 60-day calendar that starts again puts the Saturday mix on a Wednesday.

## Decisions on the spec's open questions

1. **The level: the spec's table and its five steps, pinned** under "The level" below. There is no tie, no winner and no handicap to beat.
2. **Expected putts: the rule as corrected**, with "estimate" beside the number. The chart behind the long putts (015 S7) has a second source: Shot Scope (015 S8) averages 11.8 of 100 from 18 to 24 feet and 7.5 from 24 to 30. The regular nine moves by under 0.04 putts between them. The page says in the fold that no source gives long three-putts past a 15 handicap, so the figures from 16 to 30 are likely low.
3. **The course files: rules on every file, no fixed values.** `tests/test_contract_courses.py` measures each shipped nine itself.
4. **Judging a game:** during a round the answer is the putt to be hit, its length and its rise or fall. After a round it is the level in the red tile. The rubric says so.
5. **The count: both.** The coached putts in Practice go in, and the table of putts holed is computed again on the shipped greens into `results/count.csv`. The page prints numbers from that file, never the four in the spec.
6. **The score service:** `workers/scores/test/contract.test.mjs` runs the Worker against a real SQLite database. The page is checked with the service absent, slow and wrong.
7. **The calendar:** 63 days or more in whole weeks, a file for each mode each day, a mix each Saturday, and no course back within ten days. That last rule counts courses, not nines, because The Major uses the other nine, and it holds across the repeat. Nine courses in turn over 63 days meet it.
8. **`r=` as proposed.** One digit from 1 to 9 for each hole played. Nine digits open the finished round.

Also fixed here:

9. **An example round is labeled.** A round opened with `r=` has no real stopping points, so the page prints "Example round. It does not count." and draws positions that fit the digits. It never writes to the streak, the average or the score service.
10. **The share text names the level**, then a known golfer at it, or the nickname when there is none. A scratch golfer carries no nickname there, since it repeats the level.
11. **"A" and "an".** An 8, an 11 and an 18 handicap.
12. **A link to The Major** opens the regular nine, with a line saying why, until the reader has finished that day's regular nine. A link that carries `r=` opens The Major as asked.
13. **"A person looks at each nine."** `results/nines.csv` names who looked at the drawn greens and maps of each nine. An agent that viewed the images may be named, as an agent. Never write that a person looked when none did.
14. **Fewer than nine good courses.** If nine public courses do not qualify, stop and hand back to the evaluator with the list and the reasons. Do not loosen a rule or repeat a course early.
15. **A putt counts at release.** This settles the conductor's question on PR #209. A player could reload to dodge a bad putt, and the rank compares players, so the page saves the stroke and where the ball will finish when the player lets go. The roll is worked out by then. After a reload, a mode change or a closed tab in the middle of a roll, the round picks up where that putt left it: the next lie, the next hole, or the result. A round whose last putt was cut short this way still finishes, joins the average and goes to the score service once. Practice and example rounds save nothing.

## Interface the tests import

The tests put this folder on `sys.path` and import `greens`. Standard library only, plus the shipped `makeputt` (015) and `putt` (012). `mode` is `"regular"` or `"major"`; `who` is a handicap from 0 to 30 or `"tour"`. Anything else raises `ValueError`.

| Name | Returns |
|---|---|
| `LENGTHS`, `STIMP`, `GIMME_FT`, `COUNT_IN` | the spec's lengths by mode; `{"regular": 10, "major": 12}`; `2`; `1.5` |
| `count_in(ft)` | inches of aim for each arrow: 1 below 7.95 ft, 1.5 below 14.5 ft, else 2.5 |
| `break_in(ball, hole, v)` | inches left of the hole that the start line points at. Minus is right |
| `side_word(aim_in)` | "right" for a putt that starts 2.125 in or more left of the hole, "left" for the other side, else `None` |
| `one_putt_pct(ft, who)` | percent. 015's `make` to 14 ft; then 12 below 25 ft and 6 from 25 ft, capped at the rate from 14 ft. Tour: 015's curve |
| `three_putt_pct(ft, who)` | percent. 2 to 14 ft (G12, an assumption); then the rule in correction 1, the 20-25 ft row below 25 ft and the 25+ ft row from 25 ft. Tour: 015 S3, lower band edge included |
| `expected_putts(mode, who)` | the sum over the nine of 2, less the one-putt rate, plus the three-putt rate. Not rounded |
| `level(mode, putts, miss_ft=None, shift=0, rules=row 1)` | `{"key", "number", "name", "tagline"}`, by "The level" below. A plus handicap is below 0, and `None` is past 30 |
| `famous_shift(ft)` | putts a famous 9th of this length costs a 15 handicap over the 6-footer it replaces |
| `LEVELS`, `band_putts(mode)` | rows of best number, worst number, key, name, tagline; and `{"key", "fewest", "most"}` for each, the totals that can reach it |
| `tile(number)`, `golfer({"number"})` | `+3`, `Scratch`, `12`, `30+`; "a +3 handicap", "a scratch golfer", "a 12 handicap", "a 30-plus handicap" |
| `result_line(mode, putts, miss_ft=None, course=None, shift=0)` | "You putted like a 12 handicap at Bethpage Black." No course means "on today's mix" |
| `famous_line(putts, player, took=1)` | "You holed it in 1, same as J.J. Spaun." or "You took 2. J.J. Spaun took 1." |
| `share_link(mode, day, scores)` | the https address with `d`, `m` unless regular, and `c`, the card. Its path is the page of the score, by "a shared score says itself" above |
| `share_text(mode, scores, day, miss_ft=None, course=None, shift=0, person=None, top=None, famous=None)` | five lines, by "The share text" below, and a sixth for a holed famous 9th. `mode` may be `"famous"`, with one score. `famous` is the row of `famous.json`: the putt in Famous putts, the 9th in the regular nine |
| `top_share(putts, totals)` | the share of rounds with as many putts or fewer, ties in full, rounded up, 1 at least. `None` under 50 rounds |
| `rank_line(putts, totals)` | `totals` maps a total to its rounds. Under 50 rounds, "You are one of the first 50 today." With `top_share` at 25 or less, "Top N% of players today". Else `b` is the share with as many putts or more, rounded down: from 50, "Level with or better than b% of players today", and below 50 `None` |
| `arrows(slope_pct)` | none under 0.5%, else the nearest whole percent (half up), 4 at most |
| `side_value(angle_deg)` | angle between arrow and line, 0 to 90: 0 below 22.5, 0.5 below 67.5, else 1 |
| `count_read(ground, ball, hole)` | `squares` (from the cup's square to the ball's, both included), `count`, `aim_in`. Plus means aim left |
| `plays_like_ft(ft, rise_in, stimp)` | `ft` plus the level roll that costs the same as the rise: 1.06 ft an inch at Stimp 10 |
| `dot_speed(dot_ft, stimp)` | launch speed, m/s, that rolls the dot's distance plus one foot on level ground |
| `RULES`, `rules_for(day, key=None)` | the rows of the game's rules, and the row a day or a key picks, by "The rules of a round" below. In greens.js `RULES` and `rulesFor` |
| `roll(ground, ball, v, hole=None, stimp=10, cup=1)` | `cup` is how many times the real radius catches the ball. `holed`, `end`, `path` (rows of t, x, y, speed), `off_green`, `lie` (where the next putt starts) |
| `solve(ground, ball, hole, stimp, cup=1)` | a launch velocity `(vx, vy)` that goes in, near the middle of the cup |
| `grade(hole_ft, pull_ft, pull_deg, right_ft, right_deg, reached)` | `pace`, `aim`, `text`, `pace_text` (the pace half of `text`, with its period) and `off_in` (inches at the hole the aim must move: plus is left, 0 when the aim is good, `None` when it is far). In greens.js `paceText` and `offIn`. Degrees count up to the left, and the text gives inches at the hole ("far" from 45 degrees). The pace allowance is the wider of 1.5 ft and 10% |
| `day_entry(calendar, day)` | the entry for `YYYYMMDD` with every key it holds, repeating; `None` before the first day |
| `state_from_url(qs, launch, today)` | `{"d", "m", "r", "c"}`. `m` is regular, major, famous or practice. `r` is an example round: one digit in famous, none in practice. `c` is a friend's card: nine digits from 1 to 9, one in famous, none in practice. A bad or missing key falls back alone; the first of two wins; percent escapes decode |
| `load_nine(path)` | the decoded file, below |

An `h` in the address is ignored, like any unknown key.

### The rules of a round

A row of `RULES` is `{key, from, stimp, gimmeFt, cup, ...}` and the points of the level scale. `stimp`, `gimmeFt` and `cup` hold a value for `regular` and one for `major`. Famous putts and Practice use `regular`. `cup` is a factor on the radius that catches the ball. Python has the same rows with the same keys.

| | Row 1, from 20261230 | Row 2, from 20261231. Row 3, from 20270101, has all of it but the scale |
|---|---|---|
| Stimp, regular and Major | 10, 12 | 9, 12 |
| Gimme, regular and Major | 2 ft, none | 3 ft, none |
| Cup, regular and Major | 1, 1 | 1.3 to 8 ft and less past that, 1 |
| The pull | 22% of the view reaches the cup, and the line turns 0.6 as much as the pull | a longer pull and a finer line, by `pullAim` under row 2 |
| Inches of aim for each arrow, by length | 1, 1.5, 2.5 | 1, 1.5, 2 |
| The level scale | "The level" below | putts 9, 12, 13, 19 read -10, -5, 0, 30, in straight lines. Row 3: the sum in "The level" |

- **The gimme is 3 feet under row 2**, one length for every putt, in the regular nine, Famous putts and Practice. Sunny, 2026-12-31: "putter length is a typical gimme range so 3ft is good". A ball that stops 3 feet away or less is given and adds one putt. A round under row 1 keeps 2 feet. The dashed ring, the words after a hole, How to play and the fold on reading a green say the distance of the round on screen.
- **The bigger cup** holds in full for a putt from 8 feet or less. From `d` feet past that the extra is `(8 / d)²` of it: 1.3 at 8 feet, 1.1 at 14 and 1.02 at 35. So a short putt is kinder than a real one and a long one is not. The size on the picture is the real hole's.
- `rules_for(day)` is the last row whose `from` is not after the day. A day before the first row gets row 1. `rules_for(day, key)` is the row with that key, whatever the day.
- **A round keeps the rules it began with.** The round stores `rules`, the key. A stored round with a stroke or a hole and no `rules` began under row 1. So a round half played on the old page ends under row 1, the same day or later, and its level is read off row 1's scale.
- A friend's link and an older day use the row of that day.
- `result_line`, `share_text` and `band_putts` take the row last too, and so does anything else that reads the level.
- The `h` kept with a finished round is never worked out again.
- The page's words follow the round on screen: the green speed, the gimme's distance, the ring.

**Targets for row 2**, by `eval/nine-greens/players.mjs`, whose players are guesses about people:

| | Before | Target |
|---|---|---|
| Sideways thumb room, 14 ft and 25 ft, view 398 px tall | 2.8, 1.5 px | 8 and 5 px, or more |
| First-timer, regular nine | 18.2 putts | 16.5 to 17.7 |
| First-timer, three putts or more on a hole | 14.8% | under 7.5%, moved from under 5%: see below |
| Good reader, a round of nine one-putts | 0.06% | under 0.5% |
| Good reader against first-timer | 5 putts better | 1.5 putts better, or more |
| The Major against the regular nine | harder for every player | harder for every player |
| Level names | a good reader is a Tour Pro or better in 95 of 100 rounds | the first-timer's rounds spread over 3 names or more with no name over half, and at most half of the regular player's rounds read Tour Pro or better |

**The three-putt bound moved from 5% to 7.5% on 2026-12-31.** Sunny asked that a first-timer "rarely takes three on a hole". The 5% was the build session's reading of that, from before he set the gimme at 3 feet. The evaluator tried the sets around row 2 with `players.mjs --swap`:

| Regular nine | First-timer | Three putts or more | Good reader, perfect |
|---|---|---|---|
| Row 2: Stimp 9, cup 1.3 on short putts | 16.82 | 6.9% | 0.47% |
| Stimp 8, cup 1.1 | 16.78 | 5.9% | 0.47% |
| Stimp 8, cup 1.2 | 16.57 | 5.3% | 0.54% |
| Stimp 8, cup 1.3 | 16.35 | 4.8% | 0.62% |

The one set under 5% breaks two other targets: the first-timer falls below 16.5, and perfect rounds pass 1 in 200. The sets between them buy one point with greens at Stimp 8, and Sunny asked for greens that are slightly slower. All but a few of the three-putts are on the 14, 25 and 35 footers and the famous 9th. So a first-timer takes three on 1 hole in 14, down from 1 in 7, and half of their rounds still have one.

A target may move if it makes the game feel automatic. The PR gives the numbers and the reason, and this table changes with it.

### The hands

`pullAim({right, back, height, L, rules, ...})` in `pull.js` is pure: thumb travel in CSS px gives `{a, m}`, the angle left of the line to the cup and the meters to the dot, or null for a pull that is no putt.

- Pull back and let go. A thumb that moves right aims left, and farther back is farther to the dot.
- **Cancel.** Bringing the thumb back to where it touched down and letting go there is no putt. So is Escape while a pull or a keyboard aim is up, and so is a pull the browser takes away. The page says in words that nothing was hit, before or as the thumb lets go. No stroke is added.
- A pull under 10 px does nothing and says to pull farther.
- Under row 1 the aim is what the first release gave, to 1e-9.
- The mouse and the keyboard play a full round.

### The aim in words

`cups.js`: `aimWords(leftIn, unit)` says where a line points, `moveWords(offIn, unit)` how far to move it. `unit` is `"cups"`, the default, or `"inches"`. One cup is 4.25 inches.

| Inches left of the middle | Cups | Inches |
|---|---|---|
| 0 | Center | Center |
| 1.06 | Inside left | 1 in left |
| 2.125, the edge | Left edge | 2 in left |
| 4.25 | ½ cup left | 4 in left |
| 6.375 | 1 cup left | 6 in left |
| 8.5 | 1½ cups left | 9 in left |
| 10.625 | 2 cups left | 11 in left |

- Cups count from the edge of the hole, to the nearest half up to 3 and to a whole one past that. The right side is the mirror of the left.
- `leftIn` null, a line that points away from the cup, is "Away". `moveWords` counts from where the aim was, so 4.25 is "1 cup more left". It is "good" for 0 and never "good" for null.
- The tag on the dot, the words after a miss, Practice and the text for a screen reader use the same unit. They say where the player's own line points or pointed. The Major's tag keeps no numbers.
- `#aim-cups` and `#aim-inches` in the settings pick it, the picked one lit, and the browser remembers. A tap on Cups always gives cups (Sunny, 2027-01-02). How to play explains the count in one line, with its source under the sources.

### Sound

`sound.js`: `createSound({on})` gives `{on, set(on), tap(speed), roll(speed), drop(), onePutt(), stop()}`. No file is fetched.

- It is off for a new player. `#sound` turns it on and off, says which it is to a screen reader, and the browser remembers.
- No `AudioContext` exists while the sound is off. With the sound remembered as on, none exists before the reader first touches the page or a key.
- `roll()` runs on each frame and makes no new audio node on each call.

### The 3D view

WebGL2 draws the green where a device keeps up. The 2D view draws it everywhere else.

**One look a hole.** While the 3D view loads, the mascot runs across the covered green and no putt can be hit. The cover goes when 3D is ready or has failed, and after 4 s at the latest. A 3D view that is late, or back after a lost context, comes in with the next hole. Only trouble takes a hole from 3D to 2D. `?view=3d` waits without a limit.

**The same game.** One pull gives the same putt, score and resting place in both views. While the player aims, a point on the ground lands on the same pixel in both, to 1 px, and the camera is still. After a miss the 3D camera comes back to that view, and a thumb that goes down before it is back gets it at once.

**Every hole.** All the greens in `site/nine-greens/data/` draw with no hole, no seam, no blank picture and no pixel that flips from frame to frame. The eye stays over the ground by 0.1 m or more, and the ball stays in the picture until it drops. Colors tell slopes apart as well as they do in 2D.

**Levels.** 4 is the sharpest and 1 the plainest 3D, and 0 is the 2D view: a cap on the pixel ratio goes first, then grass, then shadows. A new device starts at 2.

- It goes up only before the 3D view shows or between putts, one level at a time, on frames with room to spare. It goes down when frames run slow. A level that was too much is not tried again on that visit, so it never bounces.
- It never changes in mid-roll unless frames are failing.
- The level that worked is remembered.

**Back to 2D** when WebGL2 is missing or drawn by software, a shader or the file does not load, a call throws, the context is lost and does not come back, or level 1 is slow. In every case the round goes on: no stroke, lie, aim or setting is lost, the next pull works, and the console has no error.

| Budget, in `gl/budget.js` | Most |
|---|---|
| Draw calls in a frame | 12 |
| Triangles in a frame | 90,000 |
| Textures, with their smaller copies | 8 MB |
| Buffers | 2 MB |
| Files in `gl/`, unpacked | 90 KB, and no library |
| From the start of loading to the 3D view | 4 s, or the hole stays 2D |
| New memory for each frame of a roll | 10 KB |

- Shaders are built and textures are up before the 3D view shows. Nothing of it is built during a roll.
- It draws when something changes. With the grid off and the thumb up it draws nothing, and nothing in a hidden tab.
- A round adds no textures and no buffers to what the first hole took.

**Switches.** `GL_ON` in `gl/on.js` turns 3D off for everyone: then no WebGL context is made and no shader file loads. `?view=2d` and `?view=3d` force a view, and `?view=3d` also takes a software renderer. `?q=1` to `?q=4` hold a level. All of them still fall back when 3D cannot run. `?fps=1` prints frame times and gives scripts `window.nineView`: `view` ("2d" or "3d"), `why`, `level`, `counts`, `budget`, `frames` and `cam` (`eye`, `f`, `r`, `u`, `k`, the camera of the frame on screen).

**Daylight** everywhere. The night look is for the famous 9th alone. The ball and the flag keep the colors the player picked.

**What nobody has measured.** The gate runs on a machine with no graphics chip. It shows the budget, the step down and the fallback. It says nothing about how fast a real phone draws the 3D view, and the PR says so.

### The finish

While one of these runs, `#game` has `data-show="fireworks"` or `data-show="opening"`. It is gone when the show is over.

- **Fireworks** for two moments and no other: a one-putt on the famous 9th of the regular nine, and a counted round with fewer putts than every counted round of that game before it. A first round is no best round, and a tie is none. Neither is the first round under easier rules: a best needs an earlier round under the same rules, and it beats the rounds under the others too. The result then says "Your fewest putts yet." Never in a replay, an example, another day's nine or Practice.
- **The opening.** On hole 1 of today's nine, once a day for each browser, survey lines turn into grass in the 3D view. It takes about a second, 1.5 at most. A thumb, a click or a key ends it at once, and a pull that starts during it is a putt like any other. The 2D view has none. The lines are the first picture of the hole: no finished green shows before them.
- Neither covers a button, the words or the ball for longer than it runs, and fireworks last 4 seconds at most. "Next hole" and "See my score" work from the first moment.
- Reduced motion: neither runs.
- The share card, the page's still and the home page's still show the view as players now see it.

### The level

**Row 3, from 20270101:**

```
miss   = the average of min(6, feet) over the first putts that missed, to one decimal. Unknown is 1.5
score  = putts + miss
number = half up of 3 * (score - 15), or 3 * (score - 17) in The Major. At least -10. Past 30 it is None
```

- **Why the sum.** A player can work it out from the two numbers on the screen. Over 18,000 simulated rounds of the regular nine it gives the better of two players the better number 88.9% of the time, and row 2 does 87.6% (`scale.mjs`, `tuning/scale.csv`). Counting the miss twice gives 89.2%, too small a gain for a longer rule. The players are guesses about people.
- **Why 15 and 3.** They are ours. They put a simulated expert's typical round at +2 and a beginner's at 15 (`tuning/scale_land.csv`). On 2027-01-01 the 12 rounds the score service had under row 2 averaged 17.9 putts, a putt worse than the simulated first-timer, and row 2 read three of them past 30. The service kept no misses, so these numbers want a second look once it has a few hundred rounds with them.
- **Why 6 feet.** A round has about six missed first putts, so one is a sixth of the average. Without the limit one bad putt moves a round by several handicaps.
- **Why one decimal.** The number on the tile has to match the sum on the screen.
- More putts at the same miss never read better, and neither does a farther miss at the same putts.

**Rows 1 and 2:**

```
t = clamp((miss_ft - 0.9) / 1.2, 0, 1), or 0.5 when miss_ft is None
x = putts - (2 in The Major) - shift + 0.9 * (t - 0.5)
number = half up of curve(x), at least -10. Past 30 it is None
```

The curve draws straight lines between these points and runs its end lines on:

| Putts | 9 | R2 | R1 at 0 | at 5 | at 10 | at 15 | 17.6 | 18.6 | 19.5 |
|---|---|---|---|---|---|---|---|---|---|
| Handicap | -10 | -5.4 | 0 | 5 | 10 | 15 | 20 | 25 | 30 |

| `number` | `key` | `name` | `tagline` |
|---|---|---|---|
| -10 to -8 | `better` | The Cheat Code | Check that putter for magnets. |
| -7 to -4 | `tour` | Tour Pro | the spec's |
| -3 to -1 | `plus` | The Ringer | Nobody believes you play twice a month. |
| 0 | `scratch` | Scratch | the spec's |
| 1 to 5 | `1-5` | The Stick | the spec's |
| 6 to 10 | `6-10` | The Sandbagger | the spec's |
| 11 to 15 | `11-15` | The Weekend Warrior | the spec's |
| 16 to 20 | `16-20` | The Bogey Machine | the spec's |
| 21 to 25 | `21-25` | The Hack | the spec's |
| 26 to 30 | `26-30` | The Certified Hack | the spec's |
| `None` | `30+` | The Lawn Mower | the spec's |

- `miss_ft` is the average distance from the hole, in feet and not rounded, at which the first putts that missed stopped. `None` means no first putt missed, or an example round.
- The middle of the misses, 1.5 ft, is a typical average for the simulated players who read the break, 1.3 to 1.7 ft on the regular nine (`tune.mjs levels`). The old middle, 2.5 ft, gave nearly every one of them the best number of their putts.
- The number alone picks the name.
- A round with more putts never reads better than one with fewer on the same day, whatever the misses. The misses are worth 0.9 of a putt at most.
- Under row 1 the points from the Tour to a 15 handicap come from `expected_putts`, and the points past 15 are ours. Under row 2 all of the scale is ours, since the game is easier than a real green. The page says so in every place that explains the scale.
- `shift` is 0 but on a regular nine whose 9th is a famous putt.
- **What the page says about it.** "You putted like", in the past tense, about this round. No disclaimer beside the result (Sunny, 2026-12-30). The fold prints the scale beside what real golfers take, with the word estimate on the second.
- **The reasons for the scale need a results file.** The spec's figures from 900 simulated rounds (80 of 100, 7 to 23 of 100) come from a script that is not in the repo. The page prints neither them nor a claim that rests on them ("would call most rounds a Tour pro or past 30") unless `export.py` writes the run to `results/`. That scratch and a 30 handicap sit about 1.5 putts apart needs nothing new: R1 gives it.

### The share text

```
Nine Greens at Bethpage Black: 17 putts
I putted like a 15 handicap. Like Justin Rose.
⛳🟢⛳🟢🟢⛳🟢⚪🟢
Top 20% today. Beat that:
https://doglegdata.com/nine-greens/beat/17/?d=20261230&c=121221242
```

- A flag is a one-putt, green is two, white is three or more. The rank goes in when `top` is 25 or less.
- With no golfer, and always past 30, the nickname takes its place: "I putted like a 5 handicap. The Stick."
- When hole 9 of the regular nine is a one-putt on the famous putt, a line goes in above the squares: "I holed J.J. Spaun's 64-footer."
- The first line in the other games: "Nine Greens, The Major at Bethpage Black", "Nine Greens, the Saturday mix", "Nine Greens, The Major on the Saturday mix".
- Famous putts: "J.J. Spaun's 64-footer, 2025 U.S. Open", then "I holed it in 1." or "I took 3.", one square, "Beat that:" and the link. After a 1 it says "Match that:".

### The ground

`load_nine` returns a dict: `course` (`None` on a mix), `license` (`"ODbL-1.0"`), `modes` (which sets of putts it holds), `surveys` (rows of `course`, `dataset`, `read` as an ISO date) and `holes`. How the file packs them is the builder's choice.

Each hole: `number`, `course`, `par`, `yards`, `green` (outline as `[x, y]` in meters), `x0`, `y0`, `step` (0.5), `nx`, `ny`, `z_mm` (whole millimeters, x fastest), and `putts`, which maps a mode to `{"ball", "hole"}`. Files are `<course>-front`, `<course>-back`, `mix-<n>-front` and `mix-<n>-back`, plus `practice.json` (three holes) and `days.json`: `{"days": [{"date", "course", "regular", "major"}]}`, where the last two are file names without `.json`.

Slope is the height difference across one meter, half a meter each way, on heights read between grid points in straight lines. The rules in the spec's "The putts" hold by that measure at the hole, on rings of 0.3, 0.6 and 0.9 m around it, and every 0.25 m along the straight line.

"The nine mix uphill, downhill and sidehill" means at least one putt that rises 2 inches, one that falls 2 inches, and one with an average side slope of 1%.

## Reference values

| # | Figure | Value | Allowance | Source |
|---|---|---|---|---|
| R1 | Expected putts, regular, 0 / 5 / 10 / 15 / 20 / 25 / 30 | 15.67 / 16.02 / 16.37 / 16.71 / 16.87 / 17.12 / 17.18 | 0.0015 | 015 model, S7, S11, G12 |
| R2 | Expected putts, regular, Tour | 14.29 | 0.0015 | 015 S1, S3 |
| R3 | Expected putts, The Major, 0 / 15 / 30 / Tour | 17.01 / 17.82 / 18.10 / 15.81 | 0.0015 | as above |
| R4 | Level putt | stops at v² / 2a, a = 0.549 m/s² at Stimp 10 | 0.5% | 012 |
| R5 | 1.5 m/s on 2% up / 2% down / 4% up / 4% down | 1.632 / 2.750 / 1.357 / 4.184 m | 1% | 012 |
| R6 | Break at 8 ft, Stimp 10, 18 in past, on 1 / 2 / 3% | 4.0 / 8.0 / 12.0 in | 0.15 in | S35's forces, solved in full |
| R7 | Capture speed at the center, and 30 mm off it | 1.63, 1.13 m/s | | 012 S6, S7 |
| R8 | Plays like, each inch of rise, Stimp 10 / 12 | 1.06 / 1.28 ft | 0.002 | 012, derived |

Bethpage Black's rises in the spec are checked against the build's own `results/`, not pinned here.

## JS port and parity

- `site/nine-greens/greens.js` is the port. `analysis/023-nine-greens/export.py` writes `site/nine-greens/tests/parity_fixture.json`; `site/nine-greens/tests/parity.mjs` replays it and exits non-zero on any difference over 1e-9. Row shapes and least counts are in `tests/test_contract_parity.py`. Rolls and levels are compared under every row of rules: a roll row names its row in `rules`, absent for row 1, and a level row takes the row, or its key, as the fifth argument.
- `export.py` also writes `results/expected.csv` (`mode`, `who`, `putts`), `results/count.csv` (`lo_ft`, `hi_ft`, `putts`, `count_holed_pct`, `straight_holed_pct`; 500 random putts or more), `results/daily.csv` (`hole`, `ft`, `putts`, `count_holed`, `straight_holed`; the first putts on holes 1 to 8 of every regular nine), `results/nines.csv` (`nine`, `looked_at_by`, `date`, `note`), `results/levels.csv` (`mode`, `putts`, `miss_ft`, `key`, `number`, `name`; `miss_ft` and `number` empty for `None`) and `results/published.json` (`scenarios`, keyed by case id).
- The script that reads USGS and OpenStreetMap sits in `greens/` and records where and when it read them. The tests never call the network.

## The score service

`workers/scores/`: `src/worker.mjs`, `migrations/*.sql`, `wrangler.jsonc`, `README.md` with Sunny's one-time steps. Bindings `DB` (D1) and `LIMITER`. The contract test covers:

- `POST /round` with `{day: "YYYYMMDD", mode, scores, player}`, credentials included, answers 200 with `{rounds, totals, one_putts, counted, yours, history}`. `mode` is `regular`, `major` or `famous`, which has one score. `player` is 16 to 64 letters, digits, `-` or `_`. The answer sets a cookie with the same id, and the cookie wins when the two differ.
- `/round` takes an optional `extra`, `{rules, level, miss_ft, secs, detail}`: the key of the round's rules, its level, the average leave of its missed first putts, its seconds and one entry for each first putt. `workers/scores/README.md` has the fields and their limits. A bad or missing `extra` never loses the round, and the answer is the same. A repeat with the same scores fills in extras where none are stored and never changes any. The page's whole body stays under 1,000 bytes.
- `GET /stats` is public and holds totals only: no id, no single round, and no group under 20 rounds or 10 players. The job works it out once an hour at most, and a call reads one row.
- `POST /forget` with `{player}` deletes that player's rounds, extras too, clears the cookie and answers `{forgotten}`.
- 400 for a bad round (413 for a long body), 403 for any origin but `https://doglegdata.com` and `https://www.doglegdata.com`, 404, 405, 429 past the limit, 503 with no detail on a database fault.
- A player has one round for each day and mode, the first. `counted` is false when an earlier one stands, and `yours` is the one that stands. The job may run twice, late or twice at once, and counts each round once.
- The address never reaches the database. Request logs are on (Sunny, 2026-12-30). They hold the caller's address for 7 days at most, with no id and no score, and the page says so.

It has been live since 2026-12-30. The game must still read as complete without it.

## The page

`site/nine-greens/index.html` and `site/games/index.html`, both unlisted until the soak check. Element ids the scenarios use: `answer`, `play` (the view), `maps`, `card`, `how`, `by-handicap`, `greens`, `sources`.

The spec's "Page outline", "How a round goes" and "The result" stand. The gate also plays the game in a browser and checks:

1. A full round by keyboard alone, and one by touch, each ends on the red tile with the right level and the putts counted right. A pull under 10 px does nothing.
2. A reload in the middle returns to the same hole, lie and score. So does a trip to The Major or Practice. Any of these in the middle of a roll keeps the putt, as decision 15 says, on the last hole too. Leaving never adds or drops a stroke.
3. A second round the same day changes neither the streak nor the average.
4. Score service absent, answering 500, answering text that is not JSON, and silent for 10 seconds: no rank line, no console error the page causes itself, nothing else changes, and the wait ends at 3 seconds.
5. Nothing is sent for Practice, a replay, a round played on another day's nine, an `r=` round, "Leave my score out", or any host but doglegdata.com. One request goes out after a round that counts, with the four fields, the `extra` above and nothing more, and one more each time today's finished card is opened again. A counted round of today or yesterday that got no good answer goes out again, later in the same visit or on a later one, until one answer comes or the next day is over. This is about the score service. Accepted by the evaluator 2026-12-30 (PR 217): the page also sends `/tally` how far a round got (its kind, the start and each finished hole), never a score, and nothing for an `r=` round or with "Leave my score out" on.
6. The roll holds a median of 30 frames a second at phone size with the processor slowed 4 times, and no single frame passes 250 ms at the cut to the cup, or where the 3D view slides over it. This holds for the view the device ends up with. A device too slow for 3D gets there by the second putt.
7. Reduced motion: no camera move in either view, arrows still, ball straight to its finish, and the line still follows the pull.
8. Storage blocked: the game plays and forgets.
9. Before the calendar's first day the page shows the first day. On a Saturday the course line, the result and the share text all speak of the mix.
10. Without JavaScript: the question, a plain sentence and the table of putts for handicaps 0 to 30, in its fold.
11. The first-screen limit of 12 controls holds in play, after a round, in The Major and in Practice. The row of help holds the switch for cups or inches. After a hole, "Next hole" is on the green and on the first screen at every size.
12. On the day a row of rules starts, from row 2 on, scores from both games can sit in the service's totals. So for that day the page shows no rank line, no chart of everyone's putts, no one-putt counts on the card and no "Top N%" in the share text, in every mode. The round still counts, goes out once with the same fields and joins the streak. The day after, all of it is back. A friend's card still compares putts, on any day.

What the page must say: the slopes are an estimate from a survey with 1 m steps; the hole locations are ours; the ground is drawn 2.5 times steeper; what is sent, beside the rank, with the switch; the credits and the license link; "Not connected with any golf course." What it must never say: which golfers a level can match, how a famous putt breaks before the player hits it, that the game measures real putting, what the reader's handicap is ("your handicap is 12", "you are a 12"), that the scale comes from data on golfers, that a rank is data on real golf, or what a putt plays like. In play the rise reads "Uphill 3 in", "Downhill 4 in", or "Level with the cup". Practice may say where to pull the dot and why.

## Hard checks at the gate

Every check in the evaluator charter, plus the list above, the judge bar of 0.70 on `eval/nine-greens/cases.json`, `node eval/nine-greens/players.mjs` against the targets above, `node eval/nine-greens/play.mjs`, and no change to a file of a shipped tool beyond the one link each from 012, 015 and 017. The gate may use more than one run.

## Holdout

More rolls, more figures and more scenarios live in the evaluator's private repo. The gate reports them as pass or fail with a count.

## Notes for the conductor

- Name the focal element of each state first (playbook, c6): the view and the putt's length in play, the red tile after.
- The controls add up fast: three modes, colors, grid, the line, two maps. Plan the 12 before drawing.
- "13 ft ▲2 in", "Stimp 10", "30-plus" and "2.5 ft" stay on one line (playbook, tools 013 and 019).
- The site's own Worker logs requests. The promise on the page is about the score service, so word it that way: "We keep your putts under a random id. No name."
- `d=` and `r=` states print sentences the default never shows. Read them in pairs (playbook, PR 106).
