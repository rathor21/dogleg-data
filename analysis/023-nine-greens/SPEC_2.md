# 023 spec, second release: the game goes front and center

Sunny asked for this on 2026-12-30. It builds on [SPEC.md](SPEC.md) and [CONTRACT.md](CONTRACT.md). Where this file differs from them, this file wins, and the contract is amended to match.

**Goal.** Nine Greens becomes the main thing on Dogleg Data. People open it on a phone on a commute or at a desk, play today's nine once for a score that counts, see who they putted like, and send it to a friend. They come back tomorrow.

## What changes

1. The level goes below 0, and the scale follows the putts real golfers take.
2. The result names a well-known golfer at that handicap.
3. The database keeps each player's rounds over time, one a day for each game.
4. The result says where the round finished today: "Top 5% of players today".
5. A friend's link carries their score, and the result compares the two.
6. The course and where it is are easy to see, on every hole.
7. The 9th hole of the regular nine is a famous putt. A Famous putts mode plays one a day.
8. How to play says how the courses rotate.
9. The home page leads with the game.

## 1. The level

Replaced on 2027-01-01 by putts plus average miss: [CONTRACT.md](CONTRACT.md), "The level". Older rounds keep this one.

A handicap better than 0 is a "plus" handicap. Golfers write it +3. In code it is -3. The page prints `+3`.

The putts and the average first-putt miss make one number, `x`, and a curve turns `x` into a handicap.

```
t = clamp((miss_ft - 0.9) / 1.2, 0, 1), or 0.5 when miss_ft is None
x = putts - (2 in The Major) - shift + 0.9 * (t - 0.5)
number = half_up(curve(x)), at least -10. Past 30 it is None and the key is "30+"
```

`curve` draws straight lines between these points and holds the slope of the end segments outside them:

| x | 9 | 14.29 | 15.67 | 16.02 | 16.37 | 16.71 | 17.6 | 18.6 | 19.5 |
|---|---|---|---|---|---|---|---|---|---|
| handicap | -10 | -5.4 | 0 | 5 | 10 | 15 | 20 | 25 | 30 |

- From a Tour pro (14.29) to a 15 handicap (16.71) the points are the expected putts in the contract, R1 and R2. That is what "realistic" means here. The points come from `expected_putts`, not from typed copies.
- Past 15 real golfers sit too close together to tell apart: 17.18 for a 30. There the scale stretches, for fun, and the page says so.
- -5.4 for a Tour pro is an estimate, from Lou Stagner's run of 2016 to 2020 Tour rounds ([SOURCES.md](SOURCES.md), S43).
- The misses are centered on 1.5 ft, a typical average miss for simulated players who read the break (`tune.mjs levels`).
- `shift` is for the famous 9th: `expected(ft) - expected(6)` for a 15 handicap, by the one-putt and three-putt rules. It is a fraction of a putt. A 20-footer costs more than the 6-footer it replaces, and the level must not punish that.

The number picks the name. Nothing else does.

| Number | key | Name | Tagline |
|---|---|---|---|
| -10 to -8 | `better` | The Cheat Code | Check that putter for magnets. |
| -7 to -4 | `tour` | Tour Pro | Quit your job. Tell your boss we said so. |
| -3 to -1 | `plus` | The Ringer | Nobody believes you play twice a month. |
| 0 | `scratch` | Scratch | Your friends have stopped betting you. |
| 1 to 30, 30+ | as before | as before | as before |

`golfer()`: "a +3 handicap", "a scratch golfer", "a 12 handicap", "a 30-plus handicap". Tile: `+3`, `Scratch`, `12`, `30+`.

## 2. Who you putted like

`site/nine-greens/people.js`, no page access:

```js
export const PEOPLE = [{ id, name, kind, hcp, basis, as_of, source }];
// kind: "tour" | "youtube" | "invitational"; hcp: number, plus handicaps negative; basis: "estimate" | "reported"
export function playedLike(number, seed) // -> person. number null means past 30. Same input, same person.
export function likeLine(number, person) // -> "You putted like X." or, past 30, "Closest on our list: X."
```

- Every handicap from -10 to 30 gets a person. Past 30 the list has few people, so everyone at 25 or higher stands in. Several people for each level, so the answer changes from day to day.
- Living adults who play in public. Each reported handicap has a source and a date. A Tour pro has no official handicap, so theirs is an estimate and says so.
- The copy is kind to the person. It says the match is on handicap, not on their putting stats. No photos. "Not connected with any player."

## 3. One round a day, kept over time

- The first finished round of today's nine counts, one for each of Regular, The Major and Famous putts. The page says so before the first putt ("This one counts") and on a replay ("Replay. Today's score is in: 16").
- The browser keeps a list of every counted round. The server keeps it too, under a random player id. No name, no email.
- The browser makes the id, keeps it and sends it. The service answers with a cookie holding the same id, which lasts longer than browser storage on an iPhone. The cookie wins when the two differ.
- "Delete my scores" removes the player's rounds from the server and the browser. "Leave my score out" stays.

`POST /round`, credentials included, JSON `{ day, mode, scores, player }`. `mode` is `regular`, `major` (nine scores) or `famous` (one score). The answer:

```json
{ "rounds": 412, "totals": { "15": 31 }, "one_putts": [201, 55, 240, 90, 77, 130, 61, 8, 215],
  "counted": true, "yours": [1, 2, 1, 2, 2, 1, 2, 4, 1],
  "history": [["20261230", "regular", "121221241"]] }
```

One round for each player, day and mode, and the first one stands. `counted` is false when an earlier one stands, and `yours` is the one that stands. `history` is that player's newest 400 rounds, newest first.

`POST /forget`, JSON `{ player }`, deletes that player's rows, clears the cookie and answers `{ "forgotten": n }`. Day totals keep the count.

## 4. You vs. everyone

`rank_line(putts, totals)`. A low rank makes people try less ([GAMES_RESEARCH.md](GAMES_RESEARCH.md)), so nobody is shown one. Most of a day's players share a few totals, so ties count in full against the player. Each line is then true.

- `top` is the share of rounds with as many putts or fewer, rounded up, 1 at least. `top_share` returns it, and the share text uses the same number.
- `level` is the share of rounds with as many putts or more, rounded down.

| Rounds so far | | Returns |
|---|---|---|
| under 50 | | "You are one of the first 50 today." |
| 50 or more | `top` 25 or less | "Top {top}% of players today" |
| 50 or more | else, `level` 50 or more | "Level with or better than {level}% of players today" |
| 50 or more | else | `None` |

With `None` the page names the green the player one-putted that the fewest others did ("Only 8 of 100 one-putted the 8th. You did."), or the field's average. The same totals draw a bar chart of everyone's putts, with the player's bar red.

## 5. A friend's link

`c=` in the address holds nine digits, a friend's putts on each hole, with `d=` and `m=`. The heading says "Beat 16 putts", and after each hole a flag says who is up. The result shows both cards hole by hole and who won. The digits are all that is in the link. A bad `c` is ignored. There is one share button: every shared link carries the player's card, so "Challenge a friend" goes.

The share text, words before the squares, and a flag for a one-putt since red and green look alike to some people:

```
Nine Greens at Bethpage Black: 16 putts
I putted like a 12 handicap. Like <name>.
I holed J.J. Spaun's 64-footer.
⛳🟢⛳🟢🟢⛳🟢⚪⛳
Top 20% today. Beat that:
https://doglegdata.com/nine-greens/?d=20261230&c=121221241
```

The third line goes in only when hole 9 of today's nine is a one-putt on the famous putt. The rank goes in only for the top 25%, else its line is "Beat that:". Past 30 the nickname takes the golfer's place.

## 6. The record

`site/nine-greens/record.js` turns the list of counted rounds into: rounds, average, best level, streak, longest streak, a chart of the last 30 rounds, a calendar, the courses played (of all in the calendar), famous putts holed, and badges. All of it comes from the list. Nothing is stored twice.

- **The streak bends.** One missed day in any seven is forgiven. After a real break the page leads with rounds played, not with a lost streak.
- **Tomorrow.** After a round: "Tomorrow: Torrey Pines South, San Diego. Opens in 5 h 12 min."
- **Order after a round:** who won, if a friend's link opened it; the red tile, the golfer and the luck line; putts and rank; Share; tomorrow and the streak; one next game; the record below.

## 7. Famous putts

`site/nine-greens/data/famous.json`:

```json
{ "putts": [ { "id": "spaun-2025", "player": "J.J. Spaun", "event": "U.S. Open", "year": 2025, "course": "Oakmont",
  "place": "Oakmont, Pennsylvania", "hole": 18, "ft": 64, "for": "birdie",
  "story": "One or two plain sentences.", "placed": "What we know of where the ball and hole were, and what we chose.",
  "sources": [ { "title": "", "url": "" } ] } ] }
```

- Each has a course file `data/famous-<id>.json` in the shape of a nine with one hole and a `regular` putt, built by the same script from USGS heights and OpenStreetMap shapes.
- `days.json` gains two keys a day: `ninth`, the famous putt that is hole 9 of the regular nine, and `famous`, the one for Famous putts mode. They never name the same putt on one day, and a day's `famous` is not the next seven days' `ninth`. On a Saturday mix the `ninth` is on a course that is not among the first eight holes. `greens/build.py calendar` deals them.
- The page says the ball and hole spots are ours, set from reports, and when the green was surveyed.
- `places.js` gives each course in the calendar its city and one sourced fact.

## Files and owners

One writer for each file. Nobody runs a git command that writes; the conductor commits.

| Owner | Files |
|---|---|
| model | `greens.py`, `site/nine-greens/greens.js`, `export.py`, `tune.mjs`, `results/`, `tests/`, `site/nine-greens/tests/parity*` |
| people | `site/nine-greens/people.js`, `site/nine-greens/tests/people.test.mjs`, `PEOPLE.md` |
| famous | `greens/`, `site/nine-greens/data/`, `site/nine-greens/places.js`, `FAMOUS.md` |
| service | `workers/scores/` |
| record | `site/nine-greens/record.js`, `record.css`, `versus.js`, `site/nine-greens/tests/record.test.mjs` |
| research | `GAMES_RESEARCH.md` |
| front | `site/index.html`, `site/games/`, `site/tools/`, header and footer links on every page but the game's, `site/sitemap.xml`, `site/llms.txt`, `.impeccable.md` |
| page | the rest of `site/nine-greens/`, `scripts/seo/prerender.mjs`, `eval/nine-greens/` |
