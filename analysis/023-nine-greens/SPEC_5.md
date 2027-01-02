# Spec 5: the simple, loud one

Sunny, 2027-01-02: the game is for average golf fans, and its screens read like an analysis. Keep every feature, show far less, and make it a game people want to play each day. The rules are in [docs/design/game-rules.md](../../docs/design/game-rules.md). This file says what gets built. Where SPEC.md to SPEC_4.md, CONTRACT.md or `.impeccable.md` disagree about what is on the screen, this file wins. The greens, the physics, the level and the rules of a round do not change.

Before: the result and what hangs under it ran 10,117 px tall on a phone, with a formula, three stat tiles, a scatter plot, a calendar, a chart and four tables.

## 1. In play

Phone, top to bottom. The green gets the room that goes free.

| Part | Now | Then |
|---|---|---|
| Row of games | `#modes` | Stays (Sunny, 2027-01-01) |
| `#status` | "This one counts. Saturday mix: nine courses." | Empty and gone, unless it has news: a friend's dare, a replay, an older day, an example, yesterday's round to finish |
| `#sign` | Three tall tiles with the city | One slim row: hole, course, putts. The city goes |
| `#card` | Nine tiles with lengths | Nine small tiles with the putts only. A one-putt stands out with color and shape. One-putts in a row join up |
| `#putt` | "8 ft, Level with the cup" | "8 ft" and a short rise: "▲ 3 in", "▼ 3 in" or "Flat", with the full words for a screen reader |
| `#speed` | "Green speed: Stimp 9" | Gone. The Major says "Fast greens" |
| `#tools` | Four buttons in a row | One hint button and one settings button. Colors, grid, cups or inches and the tutorial sit in the settings sheet. Sound stays on the green |
| `#say` | Two sentences and a grade in cups | One short line: what to do, or how to fix the last putt ("Hit it harder. More to the right.") |
| `.credit` | Two lines under the green | One short line at the foot of the band. OpenStreetMap and USGS stay named |

Laptops keep the maps beside the green.

### Game feel

Each putt ends in a call over the green, by how good it was:

1. One-putt: "One putt!" with a burst. From 20 feet or more: "Bomb!" and a bigger one. The famous putt and a new best keep their fireworks.
2. One-putts on holes in a row: 2 "Two in a row", 3 "Heating up", 4 or more "On fire", growing each time.
3. Two putts: a quick "Tap-in" or "Two putts". No burst.
4. A miss that came within an inch or two of the hole: "So close!". Otherwise one or two words.
5. Three putts or worse: one dry joke, short, never mean. Several, so they do not repeat.

`navigator.vibrate` on the strike and the drop where the phone has it, off with sound off and with reduced motion. Nothing delays the next putt: a tap skips it.

## 2. The result

The order in game-rules.md, "The result screen". On a 390 x 844 phone the red tile, the nickname, the putts, the nine tiles, the famous name and the share button all show without a scroll.

- The tile reads as a handicap to someone who has never seen it: the big number with "handicap" beside it, not a sentence that repeats it.
- The famous name is big. One short line under it says who they are and what they play off.
- It arrives as a reveal: the number counts in, then the name, then the prize. Under 2.5 seconds in all, a tap finishes it, and reduced motion shows it at once. A reload does not play it again.
- Gone from the screen: `#adds-up`, the three `#facts` tiles, `#counted` when there is nothing to say, the privacy paragraph.
- In one "More" fold: where the putts stopped with its one line, the field numbers, the friend's hole by hole card, the replay, older nines, "leave my score out".
- The same for The Major, the famous putt and Sudden Death. A Sudden Death result is the run, the best, "Go again" and "Dare a friend", and one line that puts a Tour pro beside it.
- The share picture and its text stay. Check that neither shows a formula.

## 3. The trophy room

`#yours`, under the result. It replaces the record tiles, the chart, the badge table and the two collections with things to win.

- **Streak**: the count with a flame, the last seven days as dots, and the next ball color. Tapping an open color picks it. The color fold goes.
- **Medals**: a grid of round medals, drawn in SVG in the site's colors, earned ones in full color and the rest in outline with how far along. A tap says how to win it. The nine we have stay, and new ones fill the gaps: something in the first round, the first week, the first month and later; for skill, for Sudden Death, for The Major, for the famous 9th. About 24. All worked out from what the browser keeps.
- **Golfers**: every famous golfer the player has putted like, as a collection with a count. The browser keeps the ids, so a later change to the list takes nobody away.
- **Courses** and **famous putts**: short, with the count.
- **Your stats**: one fold with the average, the best, the chart and the calendar.

## 4. Under that

Three short steps on how to play, with a picture each. Then folds: play an older nine, and what we keep with the way to delete it. Then one link, "How it works". Nothing else.

## 5. How it works

`/nine-greens/how/` takes everything else: how to read a green, the count, the levels, what real golfers take, the golfers with their sources, the famous putts, the surveys, how the courses rotate, the sources, the search answers. It is a page for the curious, and the tool and analysis rules hold there.

## 6. The pages that lead in

- **Home**: the first band has one line, the picture of the green, one big button, and what is on today in a few words. A returning player sees their streak. The games under it are four cards with a picture or icon and five words or fewer. The tools start right after.
- **Games**: four cards, this week's courses, older nines.

## Files that join the parts

To let people build side by side, these are fixed:

```js
// medals.js, no page access
export function medals({ list, before, calendar, famous, met, sudden, today })
//   -> [{ id, name, how, earned, have, need }]   every medal, in the order shown
export function medalArt(id, { earned })          // -> an <svg> string, aria-hidden
export function wonBy(before, after)              // -> the medals in `after` earned and not in `before`
export function nextPrize({ medals, streak, tint }) // -> { kind: "medal" | "color", id, name, line, have, need } or null: the one closest

// album.js, no page access
export function golferFor(number, day, mode, scores) // -> a person of people.js. The draw that after.js makes now
export function album(list, met)                     // -> [{ person, first }] newest first: the kept ids, and those the list gives
```

`memory.js` gains `met`, the ids of golfers met with the day of each: `{ id, d }`. It stays in the browser and "Delete my scores" clears it.

## Done

1. `scripts/design/game-rules-check.mjs` passes.
2. A whole round by touch, by mouse and by keyboard counts right, and every check that passed before passes, or its line changed for a reason named in the PR.
3. Nothing a player could do before is gone.
4. Someone who has never seen the page can say their score, their handicap and who they putted like within three seconds of the last putt.

## Built, 2027-01-02

The redesign met five changes that reached main the same night: the friend's ball, the clip, the share box, the trophy room on the green, and the slope gauge with the walk. Sunny had asked for most of them, so they all stay. What changed here to fit them:

- **The trophy room is a box**, as on main, with the new room in it: streak, ball colors, medals, golfers, courses, famous putts, stats. It opens from the green and from a result.
- **29 medals.** The Green Jacket came over from main. It asked for every other badge, which took 100 days. It asks for 20 medals now, and has a shelf of its own.
- **The gauge** stands in the tile with the length. The walk sits over the sound button. The map's pink bar says "Open map".
- **Sudden Death is always on the row.** On a phone the tutorial leaves it, and stands under the green on a first visit and in the settings after that.
- **The call** is put where it hides neither the ball nor the hole (`room-for.js`). It reads where they are from the camera in use.

A reviewer who had never seen the game then played it. What came of that:

- The row of games showed the final putts, and opened The Major, while the last ball still rolled. It waits for the ball now.
- "Flat" stood over putts that broke two cups. A putt with 1% of slope or more across its line says "Sidehill" instead. That gives no side away.
- A first-time player's lesson on the arrows lost its place to the gimme rule on most holes. The lesson comes first now, and the rule is told once.
- "Last putt: more to the right" read as advice on the next putt. It goes after 2.5 seconds.
- The share picture names the golfer: "I putted like Matt Damon". The text beside it always did.
- New medals and the streak stood below the fold. They are on the board now.
- Fireworks also go up for a round as good as scratch, and for a run past a Tour pro.

Left for Sunny: 23 of the golf YouTubers from the Internet Invitational are names a casual fan may not know, and a round of +4 to scratch gives one of those 13 to 23 times in 100 by the reviewer's count. Sunny asked to keep everyone from the Invitational, so they stay. The Major still makes a player hit a putt of a few inches, since it has no gimmes.
