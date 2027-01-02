# Nine Greens: the evaluator's checks

Written by the evaluator of the build session, 2026-12-31. Each check runs on any checkout with `--root <checkout>`. None of them sends anything anywhere: the clock, the browser's memory and the score service are stand-ins.

| Command | What it does | Time |
|---|---|---|
| `node eval/nine-greens/players.mjs` | four simulated players on 28 nines, The Major and 19 famous putts, and the thumb's room | 70 s |
| `node eval/nine-greens/play.mjs` | plays the game by touch, mouse and keyboard and compares each putt with the model | 2 min |
| `node eval/nine-greens/faults.mjs` | puts faults into a copy and runs the case that should see each | 3 min |
| `node eval/nine-greens/speed.mjs --gate` | frame times at 4x slowdown, page weight, heap over four rounds | 1 min |
| `node eval/nine-greens/green3d.mjs` | all 526 putts drawn and rolled on in 3D, slope colors, the hole's size, 26 cases, budget and parity. The budget cases roll one ball, and in a live match one, three and seven friends' beside it, with a control that has none. `--only budget --jobs 1` off a quiet machine | 20 min |
| `node eval/nine-greens/play.mjs --view 3d` | the same rounds with the 3D view on screen. It counts the putts and fails under 90% in 3D | 3 min |
| `node scripts/design/nine-greens-older-check.mjs` | from a result and from the games page to an older nine, and two of them played to the end (the conductor's, 2027-01-02) | 15 s |
| `node scripts/design/nine-greens-group-check.mjs` | friends in one group: several browsers and the real score service on SQLite (the build session's, 2027-01-01) | 90 s |
| `node scripts/design/nine-greens-room-check.mjs` | the trophy room: its button in every game on 16 screens, each way in and out, and the round under it (the build session's, 2027-01-02) | 20 s |
| `node scripts/design/nine-greens-sudden-check.mjs` | Sudden Death by touch and by mouse on four screens, each putt against the model (the build session's, 2027-01-02). `--view 3d` for the 3D view | 40 s |
| `node scripts/design/nine-greens-pass-check.mjs` | a match with one phone: whose turn, who wins each hole, the board, a rematch, a reload in the middle and the row of games on six screens (the swarm's, 2027-01-02). `--view 3d` for the 3D view | 2 min |
| `FONTS_FROM=<folder> node scripts/design/nine-greens-live-check.mjs` | a live match between two browsers, one of three players with one gone silent, the score row for two to eight players on 14 screens, and no button without a server (the swarm's, 2027-01-02). `--server <port>` for the real server. The row needs `FONTS_FROM` | 2 min |
| `node scripts/design/nine-greens-slopes-check.mjs` | the gauge, the parts on the green clear of each other on 13 screens, the maps, and the walk to the hole and back (the build session's, 2027-01-02) | 40 s |
| `node scripts/design/nine-greens-luck-check.mjs` | the same putts in two browsers stop within 1 mm of each other: two phones, 2D against 3D, and a phone against a laptop (the conductor's, 2027-01-02) | 40 s |
| `FONTS_FROM=<folder> node scripts/design/nine-greens-word-check.mjs` | the red word covers neither the ball, the hole nor the last foot of the putt: a gimme, a short one, a miss on each side, a holed putt and Sudden Death on 13 screens, three of them in 3D too (the conductor's, 2027-01-02) | 80 s |
| `node scripts/design/nine-greens-friend-check.mjs` | a round sent from one browser and played in another: the friend's ball on each hole, in 2D and in 3D, The Major, a famous putt, Sudden Death and links that somebody typed (the conductor's, 2027-01-02) | 50 s |
| `node scripts/design/nine-greens-beat-check.mjs` | the page behind a shared score: a phone lands in the friend's match for each game, by new links and old, Back leaves, and the way on takes under 100 ms (a builder's, 2027-01-02) | 30 s |
| `node scripts/design/nine-greens-clip-check.mjs` | the clip of the best putt: made after a nine, The Major and a famous putt, played back, sent and saved, in under 5 s with the processor slowed 4 times, and the browsers and rounds that get no button (the conductor's, 2027-01-02) | 35 s |
| `node scripts/design/nine-greens-crowd-check.mjs` | applause in the size the call asks for, none for a miss and none before the ball is done, and the time to bake it (the build session's, 2027-01-02) | 60 s |
| `node eval/nine-greens/look.mjs --out <folder>` | the pictures to judge by eye | 40 s |
| `export FONTS_FROM=$(node eval/nine-greens/fonts.mjs)` | fetches the site's fonts, so that `look.mjs` and `film.mjs` show the real layout (the game director's, 2027-01-02) | 2 s |
| `node eval/nine-greens/film.mjs --out <folder> --putt near` | films one putt frame by frame, a drop or a near miss, in 2D or 3D (the game director's, 2027-01-02) | 15 s |
| `WEBKIT_FROM=<folder> node eval/nine-greens/webkit.mjs` | three holes in WebKit | 40 s |
| `node --test site/nine-greens/tests/*.test.mjs`, `pytest analysis/023-nine-greens/tests` | the contract | 15 s |

## The baseline

The old game, at 8043cef. All of it is in `baseline.json`. The players are guesses about people: no real thumb was measured.

| Putt | Thumb room, mean and median px | First-timer holes | Regular | Good reader | Perfect read, 2 px |
|---|---|---|---|---|---|
| 8 ft | 5.3, 6.1 | 26% | 58% | 84% | 79% |
| 14 ft | 2.8, 2.8 | 5% | 12% | 31% | 44% |
| 25 ft | 1.5, 1.5 | 2% | 7% | 14% | 25% |
| 35 ft | 1.3, 1.2 | 1% | 3% | 19% | 25% |

| | Regular nine, putts (se) | Three putts or more, of 100 holes | The Major | Famous putts |
|---|---|---|---|---|
| First-timer | 18.17 (0.04) | 14.8 | 20.17 | 2.16 |
| Regular | 15.54 (0.04) | 1.7 | 16.75 | 1.77 |
| Good reader | 13.19 (0.04) | 0.0 | 14.52 | 1.53 |
| Perfect read, shaky thumb | 12.55 (0.04) | 0.0 | 13.94 | 1.51 |

At phone size with the processor slowed 4 times, five rolls ran at a median of 60 frames a second and the worst frame took 83 ms. A first visit loads 37 files, 599 KB unpacked. The heap holds 9 MB after four rounds. This machine has no graphics chip, so nothing here says how fast a real phone is.

## How each check was shown to fail

"Old page" is 8043cef. "Fault" is a line changed in a copy, by `faults.mjs`.

| Check | What it catches | Shown to fail on |
|---|---|---|
| players: thumb room, putts, three-putts, names | an aim too fine for a thumb, a game too hard or automatic | old page: 2.8 px at 14 ft, 18.17 putts, 14.8% |
| rules.test: the row for a day and a key, frozen rows, The Major stays hard | two difficulties in one day | old page: no `rulesFor` |
| rules.test and test_contract_rules: every old number stands (`row1.json`) | an old round scored by new rules | old page has no row to name. The unnamed half passes there, as it should |
| rules.test: pace and aim apart | words that cannot change unit | old page: no `paceText` |
| pull.test: room at 14 and 25 ft, called off, Escape, reach of every putt | the target, a pull with no way out, a putt no thumb can reach | old page: no `pullAim`, no `onCancel` |
| cups.test: each word at each edge, both sides, away | a wrong word, a flipped side, "good" for a far miss | old page: no `cups.js`. A draft of `moveWords(null)` said "good" and was caught |
| cups.test: no help gives the aim away | the hint Sunny took out | the older page's own words, inside the test |
| sound.test: silent until a tap, no node on each frame | audio set up on load, a leak in the roll | old page: no `sound.js` |
| memory.test: settings, the rules a round keeps | a forgotten switch, a half-played round that changes its rules | old page: undefined |
| test_contract_parity: rolls and levels under each row | Python and JavaScript apart on the new rules | old page: no `RULES` |
| play: rounds by touch, mouse, keyboard on four screens | a wrong count, an aim that is not `pullAim`, a wrong gimme | faults: a putt added, a turn of 0.02, a gimme from 4 ft, a gimme in The Major |
| play: How it works gives today's gimme | a page of rules that no longer fits the game | fault: "A gimme is 2 feet" |
| play: reload in mid-roll, on the last putt | a putt taken back | fault: kept when the ball stops |
| play: called off, phone and desk | a pull with no way out | old page: it scolds, and Escape putts |
| play: turning the phone, a hidden tab | a lost or doubled stroke | faults: the hole starts again, the roll is dropped |
| play: the day of the change, a friend's link, past midnight | mixed rules, a lost card, a lost round | old page keeps no rules. Faults: card dropped, past day counts, round thrown away |
| play: old rounds keep their level | history worked out again | fault: `h` made again |
| play: no rank that day, all of it the day after, sent once | a mixed ranking, a round lost or sent twice | old page ranks. Faults: never comes back, sent twice |
| play: the tag and its switch | a tag that is not the player's own line | old page: inches, no switch |
| play: the words fix the putt | advice that points the wrong way, in more than plain words | fault: left and right swapped |
| play: the next putt in about a second, sooner at a tap or a key | a wait that a player cannot skip | fault: the tap does nothing |
| play: the call over the green is true | a made-up near miss, a run counted wrong | fault: every miss is a near one |
| play: the sound is offered once | a question that comes back | fault: it forgets it asked |
| tests/rolling: a near ball slows down, in or out | a view that gives the outcome away | the old rolling.js slowed down for a holed putt alone |
| play: sound | sound before the tap, a setting forgotten, a download | old page: no button |
| play: no words give the aim away, 27 holes | the hint in any line of help | faults: "It breaks to the left", "Flat, breaks right" |
| play: 12 controls, thumb-sized help | a crowded first screen | fault: five more buttons |
| play: blocked storage, Practice counts for nothing | a page that needs storage, a lesson in the record | faults: storage trusted, Practice kept |
| speed | slow rolls, a growing heap | shown with PR 2 |

## PR 2: the 3D view

This machine draws WebGL in software. None of this says how fast a real phone is.

| Check | What it catches | Shown to fail on |
|---|---|---|
| green3d, holes: missing ground, blank frames | a seam, a hole, a green that does not draw | `--fault holes`, `--fault blank` |
| green3d, holes: pixels that flash, blocks that jump | z-fighting, flicker | `--fault fight`. The first version of that fault drew the same strips in every frame and was not seen, and the fault was at fault |
| green3d, holes: the ball where 2D has it | a camera that is off | `--fault shift`, 3 px |
| green3d, colors | slopes that no longer read | `--fault dull` |
| green3d, hole size | a hole drawn wider than a real one | ng-render at 9878a9c: 1.33 and 1.41 times a real one |
| green3d, falls back | a blank green, a page that stops | `faults.mjs --deep`. The lost-context case once passed with the listener taken out, since it never looked at the picture. It does now |
| play --view 3d | a round lost or miscounted in 3D | an early run passed with only 14 of 25 putts in 3D. It now holds level 1 and counts |
| play, turning the phone, at any moment | a stretched green, a page error | 8acaeae: the 3D canvas kept its old shape after a turn during the glide back |
| speed --view 3d | slow rolls, memory that grows from round to round | not shown to fail: no slow version was at hand |

| green3d, the first hole comes up in 3D | a 2D picture that turns into 3D | 009abd9: "1 2d, then 1 3d". `faults.mjs --deep` |
| green3d, the 3D view comes late | a hole that changes its look while it is played | `faults.mjs --deep` |
| nine-greens-check, "Next hole" | a button under the browser bar | the button in its old row under the words |
| nine-greens-check, a Saturday and every course | words that grow on one day of the week and push the help below the screen | 97fd5dd, six lines, on any day it runs |

Not covered: the slope colors of the night look on the famous 9th are judged by eye alone.

## PR 3: the finish

| Check | What it catches | Shown to fail on |
|---|---|---|
| play, fireworks: the 9th in one, a new best | a show that never comes or never ends | 9c81a2b, which has none. `faults.mjs --finish` |
| play, fireworks: two putts, a tie, an early hole, another day, less motion | a show at the wrong moment | `faults.mjs --finish`. Two faults did nothing at first, since the page guards those moments twice |
| play, opening: once a day, on hole 1, in 3D | an opening on each visit, or with less motion asked for | 9c81a2b, `faults.mjs --finish` |
| play, opening: a thumb ends it | a first putt that has to wait | `faults.mjs --finish`. The case first looked after the opening was over by itself |
| the size of gl/ | files over their limit | the builder's test caught 92,160 bytes, and green3d.mjs let exactly 90 KB through |

A 3D run of play.mjs shows 140 of 141 putts in 3D. The one left over follows the page's own link to yesterday's round, which drops `?view=3d`.
