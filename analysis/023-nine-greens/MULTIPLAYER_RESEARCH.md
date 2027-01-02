# Nine Greens: playing friends over a day (read and measured 2027-01-02)

What other games and our own numbers say about a tournament that friends play at different times. Revised the same day, after four reviews of the plan found faults in it: see [What the reviews changed](#what-the-reviews-changed). Each finding says what it changed in [SPEC_7.md](SPEC_7.md). It repeats nothing from [GAMES_RESEARCH.md](GAMES_RESEARCH.md), [GAMES_RESEARCH_2.md](GAMES_RESEARCH_2.md), [GAME_UX_RESEARCH.md](GAME_UX_RESEARCH.md) or the plan's study 4 on live matches.

**Marks.** [o] the page or feed was opened, most through a tool that gives a summary. [x] seen only in a search result, so check it before you quote it. **Strong, fair, weak** is our own grade. Store reviews come from people who chose to write one.

## The answer in six lines

1. Let everyone play at once and never make anybody wait for a turn. It is the first thing designers of such games say, and the first thing players complain about.
2. One clock for everybody, and an end that comes whatever anyone does. Games without one are full of matches that never finish.
3. Show a golf board, round by round. Leave out the number against par while it is open: our players beat par, so it makes a friend with fewer holes look bad.
4. Add up all rounds. The best single round ends level about twice as often.
5. Expect a friend's phone to forget them when a link opens in another app. We cannot repair that, so say what to do in one line.
6. The server can hold this with two small tables, and the free plan has room for about 500 four-round tournaments a day.

## What we read

### Waiting for the other player

| Finding | Source | Strength | What it changed |
|---|---|---|---|
| Play that is not at the same time suits rules "which minimize waiting and keep players involved as much as possible". A game can "still hang if one player neglects to send in a turn" | Soren Johnson, [Game Developer](https://www.gamedeveloper.com/game-platforms/analysis-asynchronicity-in-game-design) [o] | fair, a designer's case with examples | No turns. You may play all your rounds before a friend has opened the link |
| Conclave began with a turn order. "It quickly became apparent that it could lead to frustration." They let players act in any order | [Game Developer](https://gamedeveloper.com/design/making-asynchronous-gameplay-work-for-more-than-two-players) [o] | fair, one team | The same |
| The same team then had to deal with "two players might submit their turns at nearly the same time" | same [o] | fair | Each player writes one row, their own. No two players share one |
| GamePigeon: "Sometimes it is unreasonable how long turns take because it makes you wait for the other player to take their turn then you have to watch what they did." | [App Store feed](https://itunes.apple.com/us/rss/customerreviews/page=1/id=1124197642/sortby=mostRecent/json), 2026-12-27 [o] | fair | The same. A friend's ball shows once you have finished the hole, as a still picture |
| Civilization IV made large games by mail bearable with moves at the same time and a 24-hour timer | Johnson, above [o] | weak for us | 24 hours is a known size for this |

### Games that never end

| Finding | Source | Strength | What it changed |
|---|---|---|---|
| Words With Friends, Instant Games: a game on the other player's turn leaves the list after 14 days and ends after 45 | [Zynga support](https://zyngasupport.helpshift.com/hc/en/78-words-with-friends-instant-games/faq/13043-how-do-i-resign-a-game) [o] | strong as a fact | One clock, worked out on each read, so nothing can hang |
| "Then that game will take up a game spot for 10+ days unless I resign which then messes up my stats." | Words With Friends 2, [feed](https://itunes.apple.com/us/rss/customerreviews/page=1/id=1196764367/sortby=mostHelpful/json), 2019-09-17 [o] | fair | A friend who never finishes costs nobody anything. Nothing to resign |
| "If we just stop playing then they don't get credit for that win." | GamePigeon, [feed](https://itunes.apple.com/us/rss/customerreviews/page=1/id=1124197642/sortby=mostHelpful/json), 2021-01-08 [o] | fair | The trophy is given at the end even when others quit |
| "Make a way for someone leave a game of Crazy 8s without leaving all other players stuck." | same feed, 2020-08-01 [o] | fair | The same |
| "I will tap on the game because it is my turn and it won't do anything" and other reports of a game that does not open | same feeds, several [o] | fair | The link has to open the right hole each time. A failed load says so and offers a way on |
| People run many games side by side: "it's common to start up many games at a time" | Ian Bogost on [Game Developer](https://gamedeveloper.com/design/persuasive-games-i-words-with-friends-i-forever) [o] | fair | No limit, and a list in the Friends box |

### Why friends play at all

| Finding | Source | Strength | What it changed |
|---|---|---|---|
| A fan on a son-in-law: "I would never talk to him, but now we play every day." | Paul Bettner, [Engadget](https://www.engadget.com/2012-02-08-interview-words-with-friends-creator-paul-bettner.html) [o] | weak, one story | The game feeds the chat. One line to send after each round, and no chat of our own |
| "Anytime our talk comes to a end i just send one of these and all of a sudden its back to life" | GamePigeon, [feed](https://itunes.apple.com/us/rss/customerreviews/page=1/id=1124197642/sortby=mostRecent/json), 2026-12-28 [o] | fair | The same |
| A player whose 300-day streak with a friend was reset by the game: "Stupid!!!" | Words With Friends 2, feed, 2026-12-27 [o] | weak | Nothing a friend's tournament earns is taken away by us |
| Ads after each turn are the loudest complaint in the newest reviews of Words With Friends 2 | feed, 50 newest [o] | fair | None, as before |

### How golf shows it

| Finding | Source | Strength | What it changed |
|---|---|---|---|
| A board ranks by the number against par. "Thru" says how far, "F" finished, "E" even, and "T3" a shared place | [Caddie HQ](https://www.caddiehq.com/resources/how-to-read-a-golf-leaderboard) [o] | strong as a habit | R1 to R4, "Thru 9", and a place at the end. "Done" in place of "F", since the word is clearer to a non-fan. The number against par is out: see [the board](#the-board-while-it-is-open) |
| Players who have played a different number of holes are compared on that number, and level ones are listed with more holes first | [Golf News Net](https://thegolfnewsnet.com/ryan_ballengee/2023/04/23/how-to-compare-golfers-scores-when-theyve-played-different-numbers-of-holes-129064/) [x] | fair | We tried it and dropped it. It works on TV because the field plays near par |
| Golf GameBook: "The live leaderboard is the stand out feature on the app in my opinion." | [Golf Monthly](https://www.golfmonthly.com/reviews/golf-gamebook-app) [o] | fair, one reviewer | The board is the one thing on the screen after a round |
| The same review says a friend has to download the app to follow along, and wishes for a link | same, in a search result only [x] | weak | Ours opens from a link with no sign-up. Anyone may look |
| When a playoff is not possible, ties may be settled by matching scorecards, from the end of the round back | USGA Committee Procedures, [5A](https://usga.org/content/usga/home-page/rules/rules-2019/committee-procedures/rule-5.html), refused our read [x] | fair | "The last hole that differs" |
| Golf Clash has seven steps to break a tie, starts with other rounds, and ends with a shared place. A "=" on the board explains it | [Golf Clash support](https://playdemic.helpshift.com/hc/en/6-golf-clash/faq/543-what-happens-if-i-have-the-same-score-as-someone-else-in-my-tournament) [o] | strong as a fact | One step that fits in a sentence, then a shared trophy |
| Mario Golf: World Tour had private tournaments by a number you typed in, open for some days | [Nintendo Life](https://www.nintendolife.com/news/2014/05/play_mario_golf_world_tour_in_the_nlife_masters_round_three) [o] | fair as a fact | The idea has worked before. A link beats a 14-digit number |

### A link in a chat, and who the phone thinks you are

| Finding | Source | Strength | What it changed |
|---|---|---|---|
| Instagram and Facebook open links in a browser of their own on iPhones, and Messenger looked the same | [Felix Krause](https://krausefx.com/blog/ios-privacy-instagram-and-facebook-can-track-anything-you-do-on-any-website-in-their-in-app-browser), 2022 [o] | strong then, old now | A friend may have two browsers, so two memories |
| What a page stores there does not reach Safari: "This is intended behavior. Local storage is not available across processes like WKWebView to Safari." | An Apple engineer, [forum](https://developer.apple.com/forums/thread/765680) [o] | strong | We cannot join the two by ourselves. The name check notices it after the first hole, and the page says where to go on |
| WhatsApp opened links in Safari in 2022 | Krause, above [o] | fair, old | The cookie works there |
| WhatsApp is building "an optional in-app browser" for iPhones. Not released when reported | [MacRumors](https://macrumors.com/2026/10/21/whatsapp-developing-browser-for-chat-links), 2026-10-20 [o] | fair | The same split may come to WhatsApp. Watch `tour-name-taken` |
| On iPhones a page can send notifications only once it is on the Home Screen | [WebKit](https://webkit.org/?p=13878) and vendor pages from 2026 [x] | fair | No push. The chat and the Friends button bring people back |
| Safari clears what a page has stored after seven days without a visit | [WebKit](https://webkit.org/tracking-prevention/) [o], by a reviewer | strong | Nothing for a tournament of a day. The shelf of cups can be lost that way once the server has deleted the tournament |
| A developer reports cookies lost when a web view closes soon after setting them | [Apple forum](https://developer.apple.com/forums/thread/832538) [o], by a reviewer. Apple did not confirm it | weak | The string on the phone is the truth, and the cookie is a help |
| What iMessage does with a link | not found, by two people | | Not known. Our guess is the phone's own browser |

**In its favor:** in a tournament of 24 hours a friend comes back through the same message in the same app. That is the same browser as the first time.

### What the host allows

Read on Cloudflare's pages on 2027-01-02, all [o].

| Fact | Source | What it changed |
|---|---|---|
| 100,000 requests a day, 10 ms of CPU a call, on the free plan | [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) | No rolling of putts on the server |
| 5 million rows read and 100,000 written a day | [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) | One row for each player and not one for each hole or stroke |
| Since 2026-09-01 queries fail past the limit, until 00:00 UTC | [Changelog](https://developers.cloudflare.com/changelog/post/2026-09-01-d1-free-tier-limit-enforcement/) | The page has words for a server that says no |
| A database runs one query at a time, and a batch is one call | [D1 limits](https://developers.cloudflare.com/d1/platform/limits/) | The rules sit inside single statements, and the clock is the database's |
| D1 does not repeat a write by itself after an error. A caller may, if the write can run twice | [D1 errors](https://developers.cloudflare.com/d1/observability/debug-d1/) | Every call can run twice |

## What we measured

On this machine, 4 cores, Node 22. The scripts were throwaway and are gone with the session. What they did is written here so that a builder can do it again.

### The pool of greens

- **28 nines hold 162 different greens**, 18 from each of 9 courses, and 324 putts: one regular and one of The Major on each green. The mixes repeat greens of the courses. 19 famous greens stand beside them.
- **How soon a putt comes back.** A player's round is nine greens of one random course. From today's putts, moved up along their line the way Sudden Death does, 13% of the putts in round 20 are ones they have had, and 34% in round 60. With six new putts a length on each green it is 2% and 6%. The green itself comes back either way: 67% by round 20. 400 simulated players each.
- **Are there six?** Yes, on all 162 greens at every length, 8,748 putts, by the rules `build.py` has for the daily nine and at today's speed and hole. A reviewer ran it. The scarcest green had 31 spots to pick from at 35 feet.
- **Which six matters.** The first six that pass are dull: the middle one breaks 12 inches at 25 feet, where today's putts break 49, and 10 against 21 at 14 feet (40 putts for each length). `build.py` takes the liveliest of a dozen, and so must we.
- **What is left after the daily game.** With both nines and both famous putts of four days kept out, 5 courses were left on 27 of the 63 days and 6 on the other 36. No course that was left had fewer than 16 greens.
- **The famous last hole.** Six of the 19 famous putts lie on a green of the pool. A first version of the deal did not know: 12 of 100 four-round deals ended on a green of the daily game, and 7 had one green twice. With the famous putt's green checked too, 50,400 deals had neither. Eight famous putts were left at the least.
- **A green with its 54 putts is 12,016 bytes** (the middle one; the largest is 20,792). Today's nine is 96 KB, and nine greens are about 99.

**What it changed:** new putts, one file for each green, a course for each round, and a famous putt at the end that is checked like any other green.

### Ties, and what a round looks like

Four kinds of simulated player from `sim.mjs`, 48 rounds on each of the 28 nines, 1,344 rounds a kind. Their thumbs are guesses. Then 20,000 tournaments for each row.

| Player | Putts for nine, middle | 5 in 100 under | 95 in 100 under | Under 18 |
|---|---|---|---|---|
| First-timer | 17 | 15 | 19 | 75% |
| Regular | 14 | 12 | 16 | 100% |
| Good reader | 12 | 10 | 14 | 100% |

Almost everybody beats two putts a hole. That sank the board against par, below.

| Four regulars | Level for first on total putts | Still level after the last hole that differs | Level for first on the best single round |
|---|---|---|---|
| 1 round | 37.8% | 6.3% | 37.8% |
| 2 rounds | 28.0% | 0.2% | 41.7% |
| 3 rounds | 23.3% | under 0.1% | 44.2% |
| 4 rounds | 20.6% | 0 of 20,000 | 45.2% |

Two regulars, one round: 24.2%, then 3.8%. Four players of mixed skill, one round: 23.7%, then 5.7%.

About 31 of 100 one-round tournaments for four are decided by that last hole, so the board has to say so. A second run on other rounds left 8.1% level where this one left 6.3%.

**What it changed:** total putts, and the last hole that differs.

### The board while it is open

Three players of one skill, as in Sunny's case: one thru 36, one thru 18, one thru 9. 50,000 draws from 1,120 simulated rounds for each kind.

| Skill | Against two a hole: thru 9 shows behind thru 36 | By | On shared holes, with the friend just ahead: back / level / up | By, when back |
|---|---|---|---|---|
| First-timer | 88% | 3.7 | 54 / 21 / 25 | 1.5 |
| Regular | 100% | 11.2 | 55 / 21 / 24 | 1.4 |
| Good reader | 100% | 18.0 | 51 / 23 / 26 | 1.3 |

A good reader thru 9 shows behind a regular thru 36 in all of them against two a hole, and in 3 of 100 on shared holes. "Back" comes up a little more than half the time, since the line names the nearest of two friends in front. Four back or more: under 1 in 100.

Could a board rank everybody by shared holes? No. Mike can beat Sunny over 18, Sunny beat Jo over nine, and Jo beat Mike over nine.

**What it changed:** rounds side by side, no total and no place until the end, and one line that compares you with the friend just ahead.

### Rolling the strokes on the server

One fresh process for each of 40 runs, so the first hole is cold, as in a Worker that has just started. A hole is one green to unpack and two putts to roll.

| | Middle | 95 in 100 under | Worst |
|---|---|---|---|
| First hole, CPU | 49 ms | 66 ms | 70 ms |
| Later holes, CPU (320) | 8.7 ms | 23 ms | 29 ms |
| One roll, warm (51,532) | 0.8 ms on average | | |

The free plan allows 10 ms. Nobody has measured it on Cloudflare's machines.

**What it changed:** the server keeps the strokes and does not roll them.

### The server and the phone, as a prototype

The SQL is cut out of SPEC_7.md and run on SQLite in memory, and on Cloudflare's local database through Wrangler 4.177.

- **The service against a model.** 60,000 tournaments in three sets of 20,000 with different seeds, 7.5 million calls, no fault. The model grew from a reviewer's, who wrote it from the rules before looking at our code. It now holds the cup, how it was won, names on a final board and deletions as well.
- **Whole phones over a bad line.** 60,000 tournaments in three sets, 1.7 million calls that arrived and 700,000 messages lost, no fault. A fifth had two tabs, a seventh two phones, and half had a tunnel of up to 15 minutes. 6,179 times a round was under way at the end and had to be saved by the 10 minutes, and it was. No phone called more than 25 times in a minute.
- **Do they find faults?** Fourteen were planted one at a time, in three tries each. All were found each time. The slowest was the Worker's own clock in place of the database's: 175, 406 and 198 tournaments.
- **Sunny's case.** Three players, four rounds, in the order Sunny wrote. 55, 56 and 57 putts at the end, one board for all three.
- **The last putt and a pocket.** One message in 17 lost each way, and the page closed two seconds after the last putt: 233 of 4,000 finished rounds never arrived. With one more send as the page hides, 15.
- **"Rematch" by four friends**, 2,000 times, some tapping twice: with a new code for each tap, up to eight tournaments. With a code worked out from the old one, one tournament with all four, each time.
- **Races on the local database**, 20 times: of 62 who joined at once 50 got in, each with a seat of its own. Of ten called José or JOSÉ, one. Two phones on one hole got one answer. Four taps on "Rematch" made one tournament.
- **Rows**: 1 written for a hole, and one read for each player plus 3 to 7. SPEC_7.md has the table.
- **CPU to build an answer** in Node, measured on the first version: 0.6 ms cold for four players, and 2.6 to 3.8 ms for 50 with four full rounds.

### The phone, in the real page

By a reviewer, with a throwaway tournament inside a copy of Train 2's `play.js`, in Chromium.

- **A hole built again from its string** puts the ball where it was: 23,075 strokes on 271 greens, 0 m off.
- **Nine strokes built again**, Chromium slowed four times: 17.5 ms in the middle for ordinary misses, 30.7 for long ones, 68 at worst (27 loads each). Another reviewer had 24 (12 loads). It happens once, on a load.
- **The mode in `play.js`**: 22 edits for the barest version. A match takes 21 lines today. So the file needs one owner for "what keeps a round" first.

### The game as it is, played

On Train 2 ([#332](https://github.com/rathor21/dogleg-data/pull/332)), by script on stand-ins, with pictures looked at: a regular, a first-timer from a group's link at 390 x 664, and a first-timer from a friend's link.

- A nine takes the script 53 to 56 seconds. A person will take longer.
- A group's link puts a stranger on the first green with "Beat Sunny's 16" over it and nothing to read first. That is the bar for a tournament's link.
- **Starting a group takes a full round and a scroll.** "Play your friends" sits under the next games, the prize and tomorrow. A tournament starts from the row of games.
- "Sunny won by 1 putt" and "Sunny won the week" came up when two had played and half the day was left. Another friend could still join and change it. A tournament says "won" only when nothing can change.
- The box "How many?" for a match, with its big tiles, is the right shape for "How many rounds?".
- Ten screens of the second version were drawn in the same page, with up to twelve players. 21 to 35 words each, and all fit 390 x 664. At 320 x 568 the board of twelve needs a short scroll for its second button.

## Three shapes for the server

| | One row a player in the scores database | One Durable Object for each tournament | No server: cards in links |
|---|---|---|---|
| Who a player is | The cookie is already there | Another host, so no cookie. The live match has this problem | Nobody |
| A player's own list | One index | A second store | None |
| "Delete my scores" | One statement | A call to each object | Cannot |
| The end with nobody there | Worked out on reading | An alarm, or the same | Cannot |
| The board moves while you watch | No. It moves with your next hole | Yes | No |
| To deploy | The Worker that is live | A new one, and the live match does not pass its own check yet | Nothing |

We took the first. A board that moves by itself is worth little when friends play hours apart.

**One string, or a row for each hole?** A row for each hole costs the same to write and 36 times as much to read. It can also lose a hole in the middle. A string cannot have a gap.

## What the reviews changed

Four reviewers attacked the first version on 2027-01-02: the service, the phone, the player's side and the build. These are the faults that changed the plan.

| The first version | What was wrong | Now |
|---|---|---|
| A string that went on into the next round was refused whole after the end | A friend without signal lost a round the 10 minutes should save. Our test had the same mistake in its model | The server also tries the string cut at the end of each round |
| The board ranked everybody against two putts a hole | Later players read "11 back" of a friend who is no better | Rounds side by side, and one line on shared holes |
| Each tap on "Rematch" made a tournament | Four friends, four tournaments | One code, worked out from the old one |
| "Not yet" under the name | The server did not know that player, so the 10 minutes did not hold for them | It is gone |
| "Send it when I am ahead" | A refused string went out 600 times a minute | Send only what the server has not seen |
| "Delete my scores" deleted the row | The winner could lose the cup, and a stranger could get "That's everyone" | The row stays, empty |
| A name could change after the end | So could the name on the cup | Until the end only |
| New files in `data/` | Tests and two scripts read that folder as nines, and break | A folder of its own |
| Greens loaded one by one | A line that drops on hole 4 ended the round | Nine at a time, before the first putt |
| The page stored names a step before the privacy words | | Both in one pull request |
| "To undo, roll the Worker back" | Names and putts would stay for good | Keep the Worker, take the buttons away |

## What we did not find

- Any numbers on how many people finish a tournament among friends, or whether it brings them back to a daily game.
- Complaints about private tournaments in Mario Golf or Golf With Friends. One forum refused our read.
- How Daily 9's leagues or NYT's friends board handle any of this. Nothing more than is in the earlier files.
