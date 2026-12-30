# Nine Greens

A daily putting game. A visitor pulls back from the ball, lets go, putts nine real greens and gets the handicap they putted like. After any change to `site/nine-greens/`, play it: a page that loads and passes `check.mjs` can still count a round wrong.

## Sub-features

- `nine-putt` turns a pull, a finger or the arrow keys into a putt, and says how it missed.
- `nine-round` counts nine holes and names the level.
- `nine-keep` holds the round through a reload or a change of game, in mid-roll too.
- `nine-practice` teaches three putts that never change.
- `nine-major` opens after the regular nine. No grid, no numbers, no gimmes.
- `nine-after` shares the score, offers a replay that does not count, and keeps the average and streak.

## How to get to it (user POV)

- `Play today's nine` on `/games/`.
- The links on `/make-putt/`, `/putt-start-line/` and `/putting-speed/`.
- A friend's link with `?d=` in it.
- The home page, `/tools/` and the sitemap do not list it yet, on purpose (`analysis/023-nine-greens/CONTRACT.md`, "The page").

## Driving it with control.mjs

Preconditions: baseline. Launch again for each full round: the first round of the day is the one that counts, and the browser remembers it.

How a pull works: `$C drag --css '#view' --by X,Y%`. Straight down 22% puts the red dot at the hole. Farther down hits it harder. Moving right aims left, like a slingshot.

- **Way in.** `$C open /games/`, `$C click --role link --name "Play today's nine"`. `$C expect --url /nine-greens/` and `$C expect --css '#answer' --contains ft` pass.
- **The Major is shut.** `$C open /nine-greens/`, `$C click --role button --name 'The Major'`. `$C expect --css '#say' --contains 'The Major opens when you finish'` passes.
- **A pull too small.** `$C drag --css '#view' --by 0,6`. `$C expect --css '#say' --contains 'Pull back a little farther'` and `$C expect --css '#so-far' --contains 0` pass.
- **Practice.** `$C open '/nine-greens/?m=practice'`. `$C expect --css '#answer' --contains 'Uphill 3 in'`, `$C drag --css '#view' --by 0,32% --shot pull`, `$C expect --css '#say' --contains 'One putt.'`, `$C click --css '#next'`. `$C expect --css '#answer' --contains 'Downhill 2 in'`, `$C drag --css '#view' --by 0,16.5%`, `$C expect --css '#say' --contains 'One putt.'`, `$C click --css '#next'`. `$C expect --css '#answer' --contains 'breaks left'`, `$C drag --css '#view' --by -1.9,21.8%`, `$C expect --css '#say' --contains 'That is the whole read'`. Look at `pull.png`: the red line, the dot and its label.
- **A whole round.** `$C open /nine-greens/`, then `.claude/skills/verify-dogleg-data/play-nine.mjs --shots mouse`. It plays every hole with real pulls, counts its own strokes and compares them with the card, the total and the level. It must end in `PASS`. A round takes one to two minutes. Look at the shots and at `$C shot --name result --full`.
- **By touch and by keyboard.** The same in a `--viewport phone` run, and with `--with keys` in a fresh desktop run. Run the three side by side, each with its own `--run <id>`.
- **Reload in mid-roll.** On a fresh putt, `$C drag --css '#view' --by 0,16%` and at once `$C open /nine-greens/`. `$C read --css '#so-far'` is one higher, and `$C read --css '#answer'` gives the shorter putt left. Do the same with Practice and back to Regular in place of the reload.
- **Reload on the last putt.** `play-nine.mjs --holes 8`, then pull and reload until the ball is down. The result shows, and `$C read --css '#average'` says `over 1 round`.
- **Help on the green.** On a fresh round, `$C click --css '#line'`. `$C expect --css '#line' --contains 'Line used'` passes, and it still does after a reload. `#colors` and `#grid` switch off and on. On a phone `#mini` jumps to the maps and `#back` returns.
- **After a round.** `$C click --css '#share'`, `$C clipboard` prints four lines with the same putts and level. `$C click --css '#challenge'`, `$C clipboard` prints a link with today's `d=`.
- **The Major.** After a regular round, `$C click --css '#onward'`, then `play-nine.mjs --shots major`. Its scale allows two putts more. No hole ends in a gimme.
- **Replay.** `$C click --css '#again'`, play it with `play-nine.mjs`. `$C expect --css '#counted' --contains 'A replay does not count'` passes and the average still says `over 1 round`.
- **Example rounds.** `$C open '/nine-greens/?r=111111111'`. `$C expect --css '#level' --contains 'Tour pro'` and `$C expect --css '#example' --contains 'It does not count'` pass. `$C open '/nine-greens/?r=333333333'`, `$C expect --css '#nickname' --contains 'The Lawn Mower'`.
- **Phone.** In a `--viewport phone` run, `$C open '/nine-greens/?m=practice'`. `$C expect --css '#answer' --contains 'Uphill 3 in' --on-screen` passes.
- **Proof.** The shots above, opened, and `$C events` after each round.

`node scripts/org/check.mjs nine-greens` runs the model's tests, the parity check and the page states. It does not play a round.

## Gotchas

- The nine changes each day at the reader's own midnight, so no number from a daily hole belongs in this file. Practice never changes.
- The arrows on the grid never stop moving. Take shots in play with `--now`, or each one waits 6 s.
- The view is a canvas. Text checks cannot see the line, the ball or the arrows, so open the pictures.
- `play-nine.mjs` reads a green roughly, so 16 to 20 putts is normal. A low score is not the test. The count is.
- The score service and the rank line cannot be reached from here: the page calls it only on doglegdata.com. `workers/scores/test/contract.test.mjs` covers the service.
- Saturday's mix, yesterday's nine and a streak past one day need that date to have come. The page treats a later `d=` as today.
