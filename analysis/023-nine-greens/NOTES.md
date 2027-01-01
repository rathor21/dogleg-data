# 023 build notes

The first drafts and attempt 1 are cut to their lessons. The full text is in this file's history, at `817ae75`. Lines cut from the next four sections on 2026-12-31 are at `8a557f1`.

## The spec and attempt 1 (2026-12-29)

- Sunny asked for real greens, both maps, the QB Dimes loop (QB_DIMES.md), a new nine each day and a database behind the rank. The conductor turned down the researcher's quiz on golf odds and kept its two warnings: no handicap from one round, no thumb over the line.
- **Data.** Fairways can be OpenStreetMap relations. The USGS catalog lists some surveys its image service hands out empty, so the script takes the newest that answers. A survey can be older than the green. Nine courses qualify, with none to spare; the ones dropped and why are in `greens/courses.py`. No rule was loosened.
- **The view.** Paint ground solid from far to near, so a hump hides what is behind it. A shape cut behind the camera follows the ground along the cut.
- **The arrows.** One arrow for each 1% can be counted; one arrow of growing size cannot. Each square moves the ball about the same amount, since it loses speed at a steady rate.
- The score service is its own Worker: the site's build token lists no D1 permission (S42), so a database there could break the site's deploy.
- A putt counts at release (contract, decision 15): `book()` in `play.js` saves the stroke before the ball rolls.

## The read fixes and the gate on PR #211 (2026-12-29 and 30)

Cut to the lessons. The tables and figures are in this file's history, at `af69115`.

- An arrow is worth 1 inch under 8 feet, 1.5 to 14 and 2.5 past that, since a ball that rolls longer breaks more. Holed by the count at the right pace: 102 of the 207 regular first putts, 54 before. `tune.mjs count` and `levels` print the figures. All come from simulated players, and the thumb sizes are guesses.
- Aim advice is in inches at the hole. "Missed low" and "Missed high" name the side. "Level" names the side a putt breaks to.
- A caller says which map it draws: the size alone mistook a full map for the small one. `check.mjs` counts the arrows.
- `parity.mjs` tests putts in 36 directions, since a swap of x and y passed when all ran along x.
- `results/nines.csv` is kept by hand, though `CONTRACT.md` lists it under the export.

## The second release: front and center

- 2026-12-30. Sunny asked for the game to lead the site. [SPEC_2.md](SPEC_2.md) is the spec and lists what was built. Agents built it side by side, one writer for each file.

## Three reviews, the release and its first two follow-ups (2026-12-30)

Cut to the lessons. The full text is in this file's history, at `cfe79d3`.

- A new player most often lands past 30. The result there says "Closest on our list" and names one of a few people.
- `greens/build.py calendar` trades a day's 9th when the Saturday mix would hold two greens from one course.
- `PEOPLE.md` names nobody who is off the list, and does not say what a search found about anyone on it.
- **Heights.** The view gives up room for the rows around it, by the tallest version of the page: a first putt has two more links, and a narrow phone has a two-row line over a famous putt. On the 9th a phone names the golfer alone.
- **Left as it is.** The source line sits below the first screen on a phone under 706 px tall and at 1024 x 768.
- **Not verified.** A real phone, Safari (the 400-day cookie, the share sheet, the back button), a real thumb behind the scale, and the rank on a real day with 50 rounds or more.

## How long a putt looks

- 2026-12-30. Sunny: "a 3 footer looks far and a 20 footer looks close." The first wrong step was in `behindBall()`: the camera stood back and up by about half the length of the putt, so every putt filled the same part of the view, and the flag was held between 62 and 120 px tall. Now the eye stands in one spot behind the ball for every putt, and the flag, the cup and the ball are drawn in true proportion, with a smallest size for each. The cup of a 4 footer is 20% of the view above the ball, and that of a 35 footer 61%.
- The camera leans with the line from ball to cup. Without that, the steeper ground would add feet to a climb and take them off a drop.
- `tests/camera.test.mjs` holds it at four sizes on all 526 putts, and fails on the old camera. Like the other `.test.mjs` files here, `check.mjs` does not run it.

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

Cut to the lesson. The full text is in this file's history, at `8043cef`.

- Held sideways, a phone shows the source line beside the green. Chromium stretched the last `auto` row by the height of the help line, so those rows are `min-content`.

## The aim is the player's to find

- 2026-12-30. Sunny: "in the game we shouldnt be giving away where to aim ... the fun is to figure out where to aim". The help line said "This one is straight. Aim at the cup." or gave inches for each arrow, and the tile said "Level, breaks right". Both are gone from today's nine and the famous putts. The line now says the arrows point downhill, and the tile gives the height alone: "Level with the cup".
- This undoes two of "The read fixes" above: the line of help that prints the number for the putt, and the side on a level putt. "Level" alone misled because it read as "no break". "Level with the cup" can only mean height.
- Practice still coaches the aim, since it is a lesson and nothing counts.
- The level scale was set with simulated players who follow the count. Without the number on screen, real scores may run higher. Check the scale against the first real rounds.

## The story of a famous putt fits its rows

- 2026-12-31, conductor. The story card spans the view's grid rows, so a story taller than them pushed the rows down until the player took the putt. The card is smaller on small phones, and `nine-greens-check.mjs` opens every famous putt at 12 phone sizes, where the old check saw only the day it ran on. Left as it is: at 320 x 568 the help row of six famous putts ends 15 px below the screen.

## Arrows from the first putt

- 2026-12-31. The arrows were off on purpose for a new player's first putt, and to a player that read as a broken page. They show from the first putt now, and `nine-greens-check.mjs` fails when hole 1 of a first visit differs from hole 1 of a later one.

## More golfers at the high end

- 2026-12-31. Eleven people joined from 15 up, most of them known away from golf ([PEOPLE.md](PEOPLE.md)). A level widens until its people are of two kinds. The level scale was untouched. Check it once there are 50 rounds or more.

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
- 2026-12-31, conductor. With Google Fonts blocked, the first heading on a phone ran 59 to 214 px past the screen, since `white-space: nowrap` held the wider fallback font on one row. It wraps now. `nine-greens-check.mjs` measures it at 31 phone widths, with our font and without.
- Not verified: a real phone, a real thumb, Safari on iOS and a real screen reader.

## After the gate on PR #252

- 2026-12-31, conductor. The famous putts' spots were picked at Stimp 10, and three notes in the fold printed a break worked out there. **First wrong step:** the numbers were typed into `greens/famous.py` with no test at the speed the game is played at. At Stimp 9 Scott's needs 7.8 in and not 8.7, Rahm's 5.1 ft and not 6.2. Spaun's was wrong too, which the gate did not list: 10.4 ft and not 11.5. The notes now say what the green does at Stimp 9, and `test_famous.py` holds each printed number to `RULES[-1]`.
- Left as it is: on a phone held sideways the row of games sits under the first screen, which `.impeccable.md` allows.

## The 3D green

- 2026-12-31. `site/nine-greens/gl/` draws the green in WebGL2 in one pass. `scene.js` stays the 2D view and the truth: it takes the pointer, sets the aiming camera, and draws the arrows, the aim line and the numbers over the 3D ground, so both views put them on the same pixels. `play.js` does not know which one runs.
- **`GL_ON` in `gl/on.js` turns 3D off for everyone.** `?view=2d`, `?view=3d`, `?q=0` to `4` and `?fps=1` are for tests.
- **No phone has run it.** The page protects players by itself: it times unseen frames before 3D shows, starts at a modest level, steps down when a putt was slow, and never steps up again on that visit. No WebGL2, a software renderer, a shader error, a lost context or slow frames at the lowest level all land in 2D with the round intact.
- **The first hole used to change from 2D to 3D on screen.** `front.js` drew the 2D green at once, waited for the page to go idle, warmed 3D behind it and faded it in about 1.4 seconds later. On the first hole of the day the opening's dark lines came over a finished green, which read as a reload. Now the green is covered until 3D is ready, has failed or is 4 seconds late, and late 3D waits for the next hole. The loading starts with the page, not after it.
- The hole is drawn at its real size, so "Left edge" on the tag is the edge. The first draft drew it 1.3 times as wide at every length, and on long putts, where the help fades, balls rolled over the drawn hole and stayed out.
- The tally does not count which level players end up on. Its Worker refuses unknown events, and the About page lists what we count.

## The finish

- 2026-12-31. `finish.js` runs two shows and says in `data-show` on `#game` which one is on. What they draw is in `finish/`, loaded late. A show that is not ready in time does not run, and nothing waits for one.
- **Fireworks** go up for a one-putt on the famous 9th of a round that counts, and for a new best round. A round under the easier rules needs an earlier one under the same rules to beat, and it must beat the harder ones too, or everyone's first easy round would be a best (`newBest()` in `record.js`). Four shells, since more than three flashes in a second can harm some people.
- **The opening** uses a copy of the ground's program with the lines added, so the everyday program carries nothing for it. Its two places in the shader text are held by `tests/finish.test.mjs`.
- `gl/` stays under 90 KB: the hooks took the room of parts nobody read.
- `share.png` and `view.webp` are hole 8 of January 7, 2027 (Cog Hill, 35 feet) at `?view=3d&q=4`, with reduced motion on. `share-cards.mjs` draws the 3D view when the address asks for `view=3d`.
- Not verified: a real phone, and how the pops sound.

## First-time players and replays, 2026-12-31

- Sunny's words: a tutorial that teaches the basics fast in place of practice, a line that says what it is and that it is spent once, switches that look like switches, and a replay and the other games under the share button.
- The tutorial dropped the count of the arrows. It took four lines, and a new player needs three moves first. The ring still sits where the count says to aim, so `test_practice_goes_in_when_the_player_follows_the_coaching` still holds it.
- The mode is still `practice` in the code, the address and the daily counts, so old links work and the counts stay comparable.

## The level adds up, 2027-01-01

- Sunny's friend asked why 21 and not 11 with two putts more and a closer miss. The code was right: a putt was worth 5, and both misses were past the 2.1 feet where a miss stopped counting. The rule was the fault, since the page printed a number that no longer moved the answer.
- Row 3 is putts plus average miss. Their rounds read 13 and 8 on it. `scale.mjs` compares it with the older scales, and `tuning/scale.csv` has the figures.
- A test took each row of rules to last two days. Row 2 lasted one.

## After the check of #258, 2026-12-31

- The Famous putt button broke "12 feet" in two on phones: `puttLine` went on the page without `keep()`. It has it now. Do not use a no-break space there: the page reads it back as `&nbsp;`, so `showNext` would make the buttons again each time and lose the keyboard's place.
- Of the 19 famous putts, the break showed on 11 at 360 px and 6 at 390 px, and shows on none now from 320 to 1280 px. `play.mjs` checks it, and `faults.mjs` plants the fault.
- The planted fault "it draws all the time" matches the code again and is seen.

## Cups again, and a picture to share, 2027-01-01

- Sunny: "The aim should default to cups not inches." **First wrong step:** the default was cups all along. The switch is one tap, and the tap was kept for good under `unit`, with no way to tell a pick from a slip. The setting is now `aimIn`, so every stored "inches" is dropped once and a later pick stays. The count in How to play is now given in cups too.
- Sunny: the share button should put an image on the clipboard, for iMessage and Messenger, in the way of Spotify Wrapped. Three designs ran on one brief with eight real rounds: a type poster, a green as a contour poster, and a board of nine tiles. The contour poster won at the size of a message bubble: its picture changes with the day, and the scores stay numbers.
- Safari takes a picture only as a promise handed over during the tap, so `share.js` awaits nothing before `clipboard.write`. Where the clipboard takes no picture, the box says to press and hold it. A phone also gets "Send the picture", which opens the share sheet with the picture and the friend's link.
- `scripts/design/nine-greens-share-check.mjs` reads the real clipboard. Planted faults it caught: words on the clipboard in place of the picture, and `dd.js` copying at the same time.
- Not verified: a real iPhone, a paste into iMessage or Messenger, and the browsers inside X and Facebook.

## Getting people to the other games, 2027-01-01

- Sunny: the buttons for the games do not read as buttons or as games, and a player who finishes today's nine should be asked to play the famous putt or The Major. New tools are on hold; the game is the focus.
- **Where we stood**, from the tally and the score service on 2027-01-01, about three days in, our own visits among them. 116 views of the page, 57 starts of any game, 26 of them today's nine, 16 of those finished. 12 players: 7 played a famous putt, 4 The Major, 5 neither. 2 shares. Too few to rank anything. About half the views led to no putt, some of them by players back to look at a result.
- **What we expect to move:** starts for each view of the page (the ghost thumb), famous and Major starts for each finished nine (the row and the buttons under the result), and players with a second day (the next color). Read them on the Monday scoreboard once 30 players finish a nine in a week.
- The old bar used the switch part from `dd.css`, which everywhere else picks a setting. That is why it read as tabs.
- `done` keeps three days, so the older nines on offer stop at the day before yesterday. Going further back would offer a nine again after it was played.
