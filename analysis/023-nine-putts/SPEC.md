# 023 spec: Can you outputt a 15 handicap? Nine Putts, a daily game

Issue #206. Source log: [SOURCES.md](SOURCES.md) (S1 to S36, G1 to G9, read 2026-12-29). Model reuse: make rates from 015, the roll and the capture speed from 012. New code: the roll on a side slope and the nine putts of the day.

## The question

"Can you outputt a 15 handicap?" The number is the reader's own handicap. The player putts nine putts from 3 to 14 feet, the same nine for everyone that day. The answer is the number that went in, beside the number a golfer of that handicap makes from the same nine distances.

## Why this game

- **For.** Coffee Golf, a daily golf app, has 26,566 US ratings (S19). Putt.day, a daily drag-to-putt game, got 320 points on Show HN, against a median of 2 for daily games (S9, S10). Of the golf dailies checked, none compares the player with a real handicap (S21), and that comparison is what this site knows.
- **Against.** Daily putting games are common (S13 to S16). No source shows that a launch, a share grid or a challenge link brings new players to a small game (S9, G1, G2). The comparison is the one thing that sets this one apart, so it sits in the heading.
- **Not built.** A daily quiz on golf odds is open ground, with no sign that people play one; it is the candidate for game two. A daily par 3 exists already (S17).

## What the game must not claim

One round of nine cannot tell a scratch golfer from a 20 (S28). Drawing a true 15 handicap's rounds from the 015 rates 4,000 times, the middle 80% of readings ran:

| Rounds | Reads as a handicap from |
|---|---|
| 1 | 0 to past 30 |
| 5 | 5 to past 30 |
| 10 | 9 to 25 |
| 20 | 12 to 22 |

So a round's result is a count and a comparison, never "you putt like a 7". Pulling back on a screen is not a putting stroke, so no line says the game measures the player's real putting. A reading in handicap terms waits for ten daily rounds and prints with its range.

## Who plays it, on what device

- A golfer on a phone who tapped a link in a group chat: one thumb, about a minute, no sign-up.
- A golfer at a desk with a mouse, or with a keyboard alone.
- Someone who comes back the next day and wants to see their average move.

## How a round goes

1. **The nine.** Lengths 3, 4, 5, 6, 7, 8, 10, 12 and 14 feet, in that order. All sit inside the 14 feet our handicap averages reach (015). The date sets the slopes, through a seeded generator.
2. **The read.** Arrows on the green point downhill, longer for steeper. A white tile gives the length, the way it breaks and uphill or downhill, in words.
3. **The putt.** Press anywhere on the green, pull back, let go. The line starts at the ball, so the thumb never covers it (a complaint about Putt.day, S10). On flat ground a pull of a third of the putt rolls the ball that far. A pull under 8 px cancels.
   Keyboard: arrow keys turn the line and change the pace, Shift for bigger steps, Enter putts.
4. **The roll.** The ball rolls and the view moves in when it gets near the hole. After a miss, a dashed line shows a putt that goes in, with a line of text: how far away it finished, short or past, and how many of 100 the chosen handicap makes from there.
5. **The card.** Nine white tiles along the top fill as the round goes: a green dot for in, a dash for out.
6. **The result.** See below.

The first round of the day counts. After it, "Play another nine" deals a random nine that does not count, and says so. A reload in the middle of a round returns to the same putt with the score so far.

## Inputs

| Input | Range | Default | Notes |
|---|---|---|---|
| Handicap to beat | 0 to 30 | the remembered handicap, else 15 | `dd.js`. Changing it changes the comparison, never the putts |
| Aim and pace | the pull | | |
| Day | `d=YYYYMMDD`, from 20261229 to today | today, local date | A shared link opens that day's nine. Another day does not count toward the average |
| Practice nine | `n=<seed>` | | Does not count |

## The result (the answer)

- **Red tile:** `4 of 9`. The bold line: "You beat a 15 handicap." / "A 15 handicap beats you today." / "You tied a 15 handicap." The tie covers half a putt either side.
- **White tiles, three:** what the chosen handicap makes (2.8, estimate), what a Tour pro makes (5.3, estimate), and how many misses came up short.
- **The picture:** all nine finishes around one hole, each miss where it stopped, to scale. One Putt.day commenter praised its share image for showing where the putts finished (S10).
- **One line on what to work on**, from the misses, with one link: more short than not, to putting speed; more past or wide, to the putt start-line lab; no pattern, to make-putt odds. Needs four misses. It speaks of the round, not the player's golf.
- **Your average**, from daily rounds only, the last 20: from round one, a plain average ("3.2 a round over 4 rounds"). From round ten, "about a 10 handicap in this game", with the range beside it.
- **Buttons:** share my score, play another nine.

Share text, with the link to that day's nine:

```
Nine Putts, Dec 29: 4 of 9
🟢🟢⚪🟢⚪⚪🟢⚪⚪
A 15 handicap makes 2.8.
doglegdata.com/nine-putts/?d=20261229
```

The phone's share sheet opens where the browser has one, and the text is copied elsewhere.

## The model

1. **Make rates.** `make(ft, hcp)` from 015, unchanged. Expected makes are the sum over the nine lengths.
2. **The day.** A seeded generator (mulberry32, whole-number steps, same in Python and JS). For each putt: a side slope of 0.5 to 2.5%, left or right, and a slope along the line of -1.5 to 1.5%. The two together stay under 3%, the point where the USGA calls a hole location too steep at Stimp 10 (S33). The spread inside that limit is a design choice: no source gives a measured one (G7).
3. **The roll.** Stimp 10. Friction and gravity on a rolling ball, with the 5/7 factor (012, S35), on a flat tilted plane, which is a fair reading of a green within 10 to 15 feet of the hole (S35). Fixed time steps.
4. **In or out.** The ball drops when its path crosses the hole no faster than the capture speed at that offset (012 `captureSpeed`).
5. **The line that goes in.** Solved for a pace that would roll about 18 inches past. It exists for every putt the generator can deal.
6. **The average as a handicap.** The lowest whole handicap whose expected makes are at or under the average. Past the 30 handicap figure it says "past 30, where our data stops". Above the scratch figure it says "better than scratch".

Not modeled: grain, wind, a second putt, skill at a real stroke.

## Reference values

| Figure | Value | Source |
|---|---|---|
| Expected makes, 0 / 5 / 10 / 15 / 20 / 25 / 30 | 3.99 / 3.58 / 3.21 / 2.75 / 2.52 / 2.16 / 2.08 | 015 `make`, summed over the nine |
| Expected makes, Tour | 5.28 | 015 `make` |
| 15 handicap from 8 feet | 23 of 100 | 015 |
| Break, 8 ft, Stimp 10, 2% side slope, 18 in past | about 10 in, first-order estimate | S35, derived |
| Level putt | stops at v² / 2a, with a from 012 `decelLevel(10)` | 012 |
| Capture speed at the center | 1.63 m/s | 012 S6, S7 |

Source spread to state in the fold: a 15 handicap near 8 feet runs from 24 to 40 of 100, depending on the source (S27). We use Arccos, as the make-putt page does.

## Page outline

`site/nine-putts/`, unlisted until promotion.

- **First screen, before and during a round:** the question, the handicap control, the card, the green, one line of help. The green is the picture. The whole green and the ball fit at 390 x 844, 844 x 390, 820 x 1180 and 1440 x 900 with no scrolling.
- **First screen, after a round:** the red tile, the bold line, the three white tiles, the picture of the nine finishes and the share button.
- **Folds:** how to play; what each handicap makes from the nine distances (0, 5, 10, 15, 20, 25, 30 and Tour); how the game handicap works, with the table above; where the numbers come from.
- **Without JavaScript:** the question, a plain sentence, and the table of makes.
- **At handicaps 0, 15 and 30:** 4.0, 2.8 and 2.1 of 9.

## A Games section

The game launches the section. The build makes `site/games/index.html`, unlisted, in the pattern of `site/tools/index.html`: a heading, one line, and one entry per game with its picture. At promotion the evaluator lists both pages: a "Games" link after "Tools" in the header of every page, a card on the home page, sitemap entries and lines in `site/llms.txt`. The build prepares that as a script or a patch in `NOTES.md`, so promotion is one step. Each putting tool (012, 015, 017) links to the game.

Out of scope: accounts, a leaderboard, a count of how others did. The site holds no database, and nothing leaves the player's browser.

## Design rules this needs

`.impeccable.md` was written for tools. This PR adds a short section, "The page of a game", with three allowances: the picture may sit above the answer until a round ends, the ball and the view may move while a putt rolls, and a game takes a round's result as its answer. Everything else in that file holds, reduced motion included: with it on, the ball goes straight to its finish.

## Done, as a player sees it

- I open the link on my phone, and I am putting without reading anything but one line.
- My friend and I get the same nine.
- I know at the end how I did against my handicap, and one tap sends it to my friend.
- I come back tomorrow and there is a new nine, and my average is still there.
- A miss looks like a miss: the ball never seems to roll over the hole and stay out with no reason.

## Risks

- **Difficulty.** Tested with simulated players only: aim off by 1.5 degrees and pace by 7% makes 3.9 of 9; 2.5 degrees and 10% makes 2.4. Nobody has measured how steady a thumb is here. The pull-to-roll ratio is one constant, so it can change after real players try it.
- **Luck at a small number.** Covered by "What the game must not claim".
- **The name.** "Nine Putts" had no exact match; a practice app called 9Putt exists (S32). No trademark search was run (G9).

## Open questions for the evaluator's contract

1. **The game handicap.** Ten rounds before it shows, with a range, or never. Ten gives a wide range (9 to 25 for a true 15).
2. **The tie.** Half a putt either side of the expected figure, or no tie.
3. **The generator.** Pin it with fixed days in the tests, or test the rules (lengths, slope limits, same day gives same nine) and let parity pin the values.
4. **Judging a game.** The eight claims assume an answer on the first screen. Say in the rubric what the answer is on a screen in the middle of a round: the putt to be hit, with its length, is my proposal.
5. **Reaching states for the judge.** Propose `r=` in the address, one letter per putt (`i` in, `s` short, `p` past, `w` wide), to open a finished or part-played round. Such a round never counts.
