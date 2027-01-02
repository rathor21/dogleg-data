# 023 spec: What handicap do you putt like? Nine Greens, a daily game on real greens

Issue #206. Source log: [SOURCES.md](SOURCES.md) (S1 to S42, G1 to G13, read 2026-12-29). The model for the loop: [QB_DIMES.md](QB_DIMES.md). This version replaces two drafts. Sunny asked for real greens, both maps and the QB Dimes loop, then for slope colors and a grid, a hard mode, stroke scoring with gimmes, a camera that follows the ball and a close-up of the cup, then for five ideas from a PGA TOUR 2K25 putting tutorial (S41). On 2026-12-29 Sunny also named the game, asked for a database behind "You vs. everyone", and asked for a different nine each day, from one course or from several. Model reuse: make rates from 015, friction and capture speed from 012. New code: the ground, the roll across it, the view and the course files. After the contract merged, Sunny changed the result: no handicap to beat, no plus and minus, and a final score that names the level the player putted at, with a funny name for each. The section "The level" holds it.

## The question

"What handicap do you putt like?" The game asks for nothing and tells the player at the end. Each day the player putts nine real greens, most days one nine of one course, played until the ball is in or close enough for a gimme, the same for everyone. The answer is a level, from Tour pro through scratch and 1 to 30 to past 30, set by the putts taken on this round. See "The level".

## Why this game

- **For.** Coffee Golf, a daily golf app, has 26,566 US ratings (S19). QB Dimes, a daily read-the-defense game three weeks old, showed 49,835 finished rounds on one day by its own counter (S39). Of the golf dailies checked, none compares the player with a real handicap (S21).
- **Against.** Daily putting games are common (S13 to S16), and one already uses real greens and the same elevation data, one putt a day (S13). A launch alone brings little (S9).
- **What sets this apart:** a whole nine of a course the player may know, seen from behind the ball, with both maps, and a result in the unit golfers brag in: a handicap.

## What the game must not claim

Drawing a true 15 handicap's rounds from the rates below 4,000 times, the middle 80% read as:

| Rounds | Reads as a handicap from |
|---|---|
| 1 | 0 to past 30 |
| 10 | 8 to past 30 |
| 20 | 10 to 25 |
| 30 | 11 to 23 |

So the level belongs to the round and to the game. The page says "You putted like a 12 handicap at Bethpage Black", in the past tense, about this round. It adds no disclaimer beside the result (Sunny, 2026-12-30): it is a game, and it is cheeky. It never says it measures real putting or names the player's handicap. Hole locations are ours, not the course's, and the page says so. The slopes come from a survey with 1 m steps, so the page calls them an estimate.

## Who plays it, on what device

- A golfer on a phone who tapped a link in a group chat: one thumb, about two minutes, no sign-up.
- A golfer who has played the course and wants to see its greens.
- A golfer at a desk with a mouse, or with a keyboard alone.

## How a round goes

1. **The nine.** A new nine each day. "Today: the front nine at Bethpage Black." On Saturdays it is a mix: "Today: nine greens from nine courses." The tile on each hole then names its course. Lengths by hole: 8, 14, 5, 25, 10, 4, 12, 35 and 6 feet. Seven sit inside the 14 feet our handicap averages reach (015). The two long ones cross the green's levels.
2. **The hole.** A white tile gives the length and the rise or fall in inches. A second gives the green speed, on every putt in both modes: "Green speed: Stimp 10". Two maps sit beside the green on a wide screen and under it on a phone, with a small green map in the corner of the view:
   - **The green from above:** its real outline, slope in four steps from pale to orange, arrows downhill, the ball, the hole, and the bunkers and water around it.
   - **The hole from above:** tee at the bottom, green at the top, with fairway, bunkers, water and trees. A red ring marks the green. Below it: hole number, par and yards.
3. **The view.** From behind the ball. The player judges the length by eye, so the eye stands in the same spot for every putt, 3 m behind the ball and 2.4 m over it, and leans with the line to the cup. The ball stays put on screen, and the cup and a 7-foot flag get higher and smaller with every foot. The ground rises and falls as surveyed, drawn 2.5 times steeper so that a level shows on a phone, and the page says so. Contour lines every 10 cm. Bunkers, water and trees stand where they stand on the course.
4. **The help**, in the regular game, each with its own button and remembered:
   - **Colors:** the green shaded by slope, pale green for flat through yellow to orange for steep, the same scale as the map. No red: red is the reader's line and the answer.
   - **Grid:** a faint net of 3-foot squares, always the same size, with the cup in the middle of one. The cup's square has a brighter edge. It runs from the ball to one square past the hole. Each square holds one arrow for every 1% of its average slope, up to four, all pointing downhill. The arrows slide a few inches and back on one shared beat. The column between ball and cup is the brightest, because that is the one to count. A square under half a percent has none. The idea is PGA TOUR 2K's (S40, S41). Its beads run along every line, and that read as noise when we tried it.
   - **Start line hint** (was "Show the line"): the first half of a putt that goes in, once a round.
   - The tile says "Uphill 3 in", "Downhill 4 in" or "Level with the cup". That is the height alone: it never says whether or which way the putt breaks. The line of help says the arrows point downhill and stops there. Working out where to aim is the game (Sunny, 2026-12-30). The tile never says what the putt plays like. Judging the pace is the player's job (Sunny, 2026-12-29). How to play and Practice teach the rule: about a foot for each inch at Stimp 10.
5. **The putt.** Press anywhere, pull back, let go. A red line runs from the ball to a dot. The dot carries its own numbers, the distance and the rise or fall from the ball, and they change as the player pulls: "13 ft ▲2 in". The Major leaves them off. On level ground the ball reaches the dot with a foot of roll to spare, so a dot on the hole is a good level putt. The thumb never covers the line. A pull under 10 px cancels. Keyboard: arrows aim and set the pace, Shift for bigger steps, Enter putts.
6. **The roll.** In real time, never sped up, so the player sees the ball slow down. The camera follows the ball, and its zoom ends before the last quarter of the roll, so the zoom cannot hide the slowing.
7. **At the hole.** A ball that drops and a ball that passes within one cup (4.25 inches) of the edge get the same close look: from half a meter out the view closes in and time slows, to half speed for most putts. Until the ball is at the rim, nothing on screen tells which it will be. Then it drops below the rim, or it slides by, time goes back to full speed and the view eases out. The word for that miss is "So close". Any other putt plays in real time to its end. (Changed 2027-01-02, #300. Before, the close look came for a ball that would drop, and gave it away.)
8. **A miss.** The camera stops on the ball. One or two words ("Short", "Way by", "Missed low", "Missed high"), then the putt that goes in, drawn, and a grade for each half of the putt: "Pace: good. Aim: 4 in more left." or "Pace: short, pull to 12 ft. Aim: good." The pace advice uses the number on the dot and the aim advice uses inches at the hole, the unit the count teaches. Low is the side the putt breaks to. Over the next putt the advice starts with "Your last putt." Aim is good when the start line, drawn out to the hole, is within the cup's radius of the putt that goes in. Pace is good when the ball reached the hole and carried no more than 1.5 feet, or 10%, past that putt's pace.
   - **Within 2 feet: a gimme.** One putt is added and the hole is done. The putt that goes in is drawn here too. A dashed ring marks 2 feet.
   - **Farther: putt again** from where the ball lies, with a new view and a new read, until it is in or a gimme.
   - **Off the green:** putt from the edge where it left. No penalty.
9. **The card.** Nine white tiles along the top hold the putts on each hole. A one-putt is red.

The first round of the day counts. After it: play today's again, or yesterday's nine, and neither counts. A reload returns to the same lie with the score so far, and so does a trip to The Major or Practice.

## Practice

*Amended 2026-12-31: players see this as the Tutorial, with one short lesson a putt and no count of the arrows. CONTRACT.md has the words that stand.*

A third button beside Regular and The Major. A new player's first line of text points to it. Three putts at Stimp 10, on greens outside the regular nine, and nothing counts. Regular is one tap away at any time.

1. **Uphill, 8 feet.** "Each inch up costs about a foot of roll. Pull until the dot reads 12 ft."
2. **Downhill, 8 feet.** The same, the other way.
3. **Sidehill, 12 feet: the count.** A number on each square between ball and cup, the sum in words, and a ring where the count says to aim: "1 + 1 + 1 + 1 + 2 = 6, all to the right. From 12 feet each is worth an inch and a half, so aim 9 inches left, at the ring."

**The rule.** Count the arrows in the squares from ball to cup. A sideways arrow counts one, a diagonal one half, one that points along the line nothing. Aim to the high side for each: an inch inside 8 feet, an inch and a half from 8 to 14, two and a half inches past that. Practice and How to play teach the rule. No putt in a round prints it. The numbers come from our own roll, not from 2K; see "Reference values". A putt in Practice that follows the coaching must go in.

## Which nine, and when

- **Sunday to Friday: one course.** The regular nine is one nine of a course, and The Major is its other nine. This is the default because "Nine Greens at Bethpage Black" is the line people share.
- **Saturday: the mix.** Nine greens from nine courses. Hole 1 is a real first hole, hole 2 a real second hole, and so on, so the card still reads 1 to 9. The Major that day is a second mix, holes 10 to 18.
- **The lengths stay the same every day,** on a mix too, so the expected putts and the player's average hold across days.
- **The calendar.** The script writes `site/nine-greens/data/days.json`: a date, a file for each mode, and the name to print. It covers 60 days or more, and no single-course nine comes back within ten days. When the calendar runs out the page repeats it from the start, so a missed update never leaves a day empty.
- A curious reader can open the calendar and see future days. We accept that.

## You vs. everyone

After a round that counts, the end screen adds one line and one number for each hole:

- "Better than 62 of 100 players today", with the number of rounds so far. Ties count as half.
- Under each hole on the card: how many of 100 one-putted it.
- With fewer than 50 rounds in, no rank: "You are one of the first 50 today."
- These are counts from the game, never an estimate, and the page never presents them as putting data for real golf.

**What is sent.** The day, the mode, the nine scores, and a random code the browser makes for that day and mode. The code stops a reload from counting twice. A new code each day means two days cannot be joined. No name, no account, no cookie, no handicap, and we store no internet address. A line beside the rank says so, with a "Leave my score out" switch that the browser remembers.

**What never sends:** Practice, a replay, yesterday's nine, a round opened with `r=`, a preview build, a test run.

**When it fails.** The game asks once, after the last putt, and waits 3 seconds. No answer means no rank line. Nothing else on the page changes, and the round still counts in the browser.

**How it is built.**

- Its own small Cloudflare Worker in `workers/scores/`, at `scores.doglegdata.com`, with a D1 database. It is apart from the site's Worker, as the X relay is, so a fault in it cannot take a page down and the site's deploy does not change.
- One call: `POST /round` stores the round and answers with the day's totals. It takes a request only from doglegdata.com.
- It rejects a day more than one day from today (UTC), a mode it does not know, and any hole outside 1 to 9 putts. The same code twice stores one round.
- A limit on calls from one address in a minute. The address is used for the limit and not stored.
- A job each minute adds new rounds to one summary row for the day and mode, so a player's request reads one row and not every round.
- **Room on the free plan (S42):** 100,000 rows written and 100,000 requests a day. At two row writes for a round, that is close to 48,000 rounds a day, by arithmetic. Past it, the rank line drops out and the game plays on.
- **Cheating.** A made-up score can be sent. There are no names and no prizes, and a rank out of 100 moves little for one bad row. Checking each putt on the server can come later.

**What Sunny does once.** Create the database and deploy the Worker from a computer signed in to Cloudflare. No cloud session holds that access. The game can go live before this is done, with no rank line.

## The level

The putts set the category. How close the first putts finished picks the number inside it.

| Putts | Level | Name | Tagline |
|---|---|---|---|
| 12 or fewer | Tour pro | Tour Pro | Quit your job. Tell your boss we said so. |
| 13 | Scratch | Scratch | Your friends have stopped betting you. |
| 14 | 1 to 5 | The Stick | Nobody in your group offers you strokes. |
| 15 | 6 to 10 | The Sandbagger | And that's the handicap you're telling people? |
| 16 | 11 to 15 | The Weekend Warrior | Dangerous on Saturday. Missing by Sunday. |
| 17 | 16 to 20 | The Bogey Machine | Reliable. In the worst way. |
| 18 | 21 to 25 | The Hack | The putter says it was you. |
| 19 | 26 to 30 | The Certified Hack | Somebody yelled fore. On a putt. |
| 20 or more | 30+ | The Lawn Mower | You covered more grass than the greens crew. |

- **The number.** Take the average distance from the hole of the first putts that missed. 1.4 feet or closer gives the best number of the five, 3.6 feet or farther the worst, in five equal steps between. With no missed first putt, or on an example round, take the middle number.
- **The Major** adds two putts to every row, one for its longer putts and one because it has no grid to count: 14 or fewer is Tour pro, 22 or more is 30+.
- **Why a scale of our own.** From these distances scratch and a 30 handicap sit 1.6 putts apart. We tried a scale straight from those figures on 900 rounds by simulated players of five skills: 80 of 100 came out as a Tour pro or past 30. On this scale, one putt higher and with the first count, each category got 7 to 23 of 100. The better count takes about a putt and a half off a player who follows it, so the scale moved down one putt (`NOTES.md`, "The read fixes"). It meets the real figures in the middle, where a 15 handicap takes 16.7 putts, and stretches both ways from there. The fold shows both, side by side.
- The names tease the round, never a person's body, age, sex or home. They stay clean enough to read aloud at a club.

## The Major

The hard mode, our answer to Primetime in QB Dimes. It opens each day when the regular nine is done.

- The course's other nine (a second mix on Saturdays), on faster greens: Stimp 12 against 10.
- Longer putts: 10, 20, 6, 30, 14, 8, 25, 12 and 40 feet.
- No colors, no grid, no contour lines, no numbers on the dot, no line to show, and no correction after a miss. The green map stays, with its slope colors and arrows, so the read is map to ground.
- No gimmes. Every ball goes in the hole.
- Its own score, average and share text. The level needs two putts more. Real golfers take about one more from these distances: a 15 handicap 17.8, not 16.7.
- The name stands for no real event. No page names one.

## Inputs

| Input | Range | Default |
|---|---|---|
| Mode | Regular, The Major, Practice | Regular |
| Colors, Grid | on, off | on, and remembered |
| Aim and pace | the pull | |
| Day | `d=YYYYMMDD`, from launch day to today | today, local date. Another day never counts |

## The result (the answer)

- **Red tile:** the level: `12`, or `Tour pro`, `Scratch`, `30+`. Beside it: "You putted like a 12 handicap at Bethpage Black.", then the name and the tagline: "The Weekend Warrior. Dangerous on Saturday. Missing by Sunday." On a mix, "on today's mix" takes the place of the course.
- **White tiles, three:** putts (16), one-putts (3 of 9), and how far away the first putts that missed finished, on average (2.6 ft).
- **The picture:** where the nine first putts stopped, around one hole, to scale.
- **One line on the misses** with one link: more short than not, to putting speed; more low or high, with which way to change the aim, or more past or wide, to the putt start-line lab. Needs four missed first putts.
- **Your average and streak**, from rounds that counted: "17.2 putts over 12 rounds. Best: a 4 handicap."
- **Unlocks.** A streak of 3, 7, 14 and 30 days opens a ball and flag color. They never change the putt.
- **Buttons:** share my score, challenge a friend (the link to that day's nine).

Share text:

```
Nine Greens at Bethpage Black: 16 putts
🔴🟢🔴🟢🟢🔴🟢⚪🔴
I putted like a 12 handicap: The Weekend Warrior. Your turn.
doglegdata.com/nine-greens/?d=20261229
```

On a Saturday the first line reads "Nine Greens, the Saturday mix: 16 putts". Red is one putt, green two, white three or more.

## The model

1. **The course files.** `analysis/023-nine-greens/greens/` holds a script that builds one nine: the hole lines and shapes from OpenStreetMap (S38), the heights from USGS (S37), smoothed by about 1 m, on a 0.5 m grid in whole millimeters. It writes `site/nine-greens/data/<course>-<front|back>.json`, 150 KB or less, loaded one nine at a time. A mix is its own file, `mix-<number>-<front|back>.json`, built from the same courses, with the course named on each hole. The raw answers from both services are not committed; the script records where and when it read them.
2. **Courses.** Launch with at least nine courses open to the public, both nines of each: the Saturday mix needs nine, and no single-course nine repeats within ten days. Each needs a recent 1 m survey, nine mapped greens and mapped bunkers. A person looks at each nine before it ships. Bethpage Black's front nine is proven.
3. **The putts.** Chosen by the script, not in the browser. The hole sits 3.5 m or more from the edge, with no slope over 3.1% within about 3 feet, near the USGA's limit of 3% at Stimp 10 (S33). The ball sits 1.5 m or more from the edge. No slope over 6% lies on the line. The nine mix uphill, downhill and sidehill. Every first putt must have a line that goes in. For The Major: 2.6% near the hole and 4.5% on the line, since a ball on a steeper slope at Stimp 12 may not stop.
4. **The roll.** Stimp 10, or 12 in The Major. Friction and gravity on a rolling ball with the 5/7 factor (012, S35), on the local slope, in fixed time steps. Off the green, three times the friction, a design choice.
5. **In or out.** The ball drops when its path crosses the hole no faster than the capture speed at that offset (012 `captureSpeed`).
6. **Expected putts.** For each distance: 2, less the one-putt rate, plus the three-putt rate. No source prints a full table for amateurs, so this is an estimate.
   - One-putt rates: 015's `make` up to 14 feet. Past that, 12 of 100 from 15 to 24 feet and 6 of 100 from 25, for every handicap, from one chart read by eye (015 S7, G11).
   - Three-putt rates: Arccos by handicap from 20 to 25 feet and from 25 feet out (015 S11). From 14 feet in, 2 of 100, an assumption (G12): at 0 or 5 of 100 the 15 handicap figure moves from 16.7 to 16.6 or 16.9.
   - Tour: 015's curve and the PGA Tour's three-putt rates by distance (015 S3).

Not modeled: grain, wind, green speed on the day.

## Reference values

| Figure | Value | Source |
|---|---|---|
| Expected putts, regular, 0 / 5 / 10 / 15 / 20 / 25 / 30 | 15.67 / 16.02 / 16.37 / 16.73 / 16.93 / 17.18 / 17.24 | the rule above |
| Expected putts, regular, Tour | 14.29 | the rule above |
| Expected putts, The Major, 0 / 15 / 30 / Tour | 17.01 / 17.85 / 18.19 / 15.81 | the rule above |
| Level putt | stops at v² / 2a, with a from 012 `decelLevel(10)` | 012 |
| Break on a flat 2% side slope, 8 ft, 18 in past | about 10 in, first-order estimate | S35, derived |
| The count, putts holed of 100 by length: 4 to 8, 8 to 14, 14 to 22, 22 to 35 ft | 81, 56, 30, 24 | `results/count.csv`, 2,400 random putts on the shipped greens at Stimp 10, at the right pace |
| The same putts, aimed straight at the cup | 28, 15, 7, 5 | the same run |
| The count on the 184 regular first putts of holes 1 to 8 | 85 holed, 15 aimed at the cup | `results/daily.csv`, at the pace Practice teaches |
| Capture speed at the center | 1.63 m/s | 012 S6, S7 |
| Bethpage Black 1 to 9, rise across the green | 0.69 to 1.32 m, hole 8 2.99 m | S37, derived |

## Page outline

`site/nine-greens/`, unlisted until promotion.

- **First screen, in play:** the question, today's course, the card and the whole view, at 390 x 844, 844 x 390, 820 x 1180 and 1440 x 900. Both maps sit beside the view from 860 px. On a phone the corner map is on the first screen, and a tap brings up both.
- **First screen, after a round:** the red tile, the bold line, the white tiles, the picture and the share button.
- **Folds:** how to play; the level scale, beside what real golfers of each handicap take from the nine distances; where the greens come from; where the numbers come from.
- **Credits on the page:** "Slopes: U.S. Geological Survey. Course shapes: © OpenStreetMap contributors", with a link to its license, and the course files offered under that license. "Not connected with any golf course."
- **Without JavaScript:** the question, a plain sentence and the table of putts by handicap.
- **At handicaps 0, 15 and 30:** the fold prints what each takes: 15.7, 16.7 and 17.2 putts, estimates.

## Course names

The page names the course in plain text, as ADR 0001 does for Augusta: no logos, no photos, no claim of a link. Start with public courses. A course that objects comes out of the list, and its nine is replaced.

## A Games section

The game launches the section. The build makes `site/games/index.html`, unlisted, in the pattern of `site/tools/index.html`. At promotion the evaluator lists both: a "Games" link after "Tools" in every header, a card on the home page, sitemap entries and lines in `site/llms.txt`. The build prepares that as one patch in `NOTES.md`. Each putting tool (012, 015, 017) links to the game.

## Later, and not in this contract

- **What each handicap scores in the game.** It would need the handicap sent with the round. Sunny decides.
- **"You putted like" a Tour player.** Sunny decides.

## Design rules this needs

`.impeccable.md` gains "The page of a game" in this PR. With reduced motion on, the arrows stand still, the camera does not move, and the ball goes straight to its finish.

## Done, as a player sees it

- I am putting within ten seconds of tapping the link.
- I can see the level I have to putt up, and find myself on the green map.
- When I miss, I know why, and I believe it. The ball slows down; it never dies.
- When I make one, I watch it drop.
- I know what handicap I putted like, I laugh at the name, and one tap sends it to my friend, who gets the same nine.
- I come back tomorrow for a new course.

## Risks

- **Difficulty.** Only simulated players have tried it.
- **The count fades with length.** An arrow is worth more on a longer putt, so the rule has three numbers, in How to play. Even so it holds 11 of the 46 daily putts from 25 and 35 feet.
- **Speed.** The view draws a few thousand patches of ground once per lie, then moves the picture. It must hold 30 frames a second on a mid-range phone. The cut to the cup redraws the ground, so it must not stall.
- **A narrow scale.** Scratch and 30 sit 1.6 putts apart over nine greens, so luck decides most rounds. The section on claims covers it.
- **Wrong ground.** A survey blurs small ridges and misreads edges beside sand and water. The rules in "The putts" keep the ball and hole away from edges; a person still looks at each nine.
- **The nearest rival** uses the same heights (S13). We use the public data, not its files.
- **The name.** "Nine Greens", chosen by Sunny. Two searches found no daily putting game under it. They found Back Nine Greens, a US company that has built putting greens since 1997, and a hobby mini golf game on GitHub with the same name (S32). No trademark search was run (G9).
- **The score service.** It is the first thing on the site that stores anything about a visit. The page says what it stores, in plain words, where the rank appears.

## Open questions for the evaluator's contract

1. **The level** replaces the tie. Pin the table, the five steps, and the words "You putted like".
2. **Expected putts.** Accept the rule in "The model", with "estimate" beside the number, after a second read of the chart behind the long putts, or name a better one.
3. **The course files.** What to pin: the rules in "The putts" checked on every nine shipped, or fixed values for one nine as well.
4. **Judging a game.** The claims assume an answer on the first screen. In the middle of a round, my proposal is that the answer is the putt to be hit: its length and its rise or fall.
5. **The count.** What to pin: that a putt in Practice goes in when the player follows the coaching, or the table of putts holed as well.
6. **The score service.** What to pin: the rules in "You vs. everyone" as tests on the Worker with a local database, and the page with the service absent, slow and wrong.
7. **The calendar.** That every day from launch has a file for each mode, that no single-course nine returns within ten days, and that each Saturday is a mix.
8. **Reaching states for the judge.** Propose `r=` in the address, one digit of putts per hole, to open a part-played or finished round. Such a round never counts.
