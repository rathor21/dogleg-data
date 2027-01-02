# Nine Greens

A daily putting game. A visitor pulls back from the ball, lets go, putts nine real greens and gets the handicap and the golfer they putted like. The 9th is a famous putt. After any change to `site/nine-greens/`, play it: a page that loads and passes `check.mjs` can still count a round wrong.

## Sub-features

- `nine-putt` turns a pull, a finger or the arrow keys into a putt, and says how it missed.
- `nine-round` counts nine holes and names the level.
- `nine-keep` holds the round through a reload or a change of game, in mid-roll too.
- `nine-practice` teaches three putts that never change.
- `nine-famous` tells the story of a famous putt before it, on the 9th and in a mode of its own.
- `nine-major` opens after today's nine. No grid, no numbers on the dot, no gimmes.
- `nine-after` names a golfer, shares the score with the card in the link, and offers a replay that does not count.
- `nine-record` keeps every counted round: streak, chart, calendar, badges, courses. It can delete them.

## How to get to it (user POV)

- `Play the putting game` on the home page and `/tools/`. `Play today's nine` on `/games/`.
- `Games` in the header and footer of every page.
- The links on `/make-putt/`, `/putt-start-line/` and `/putting-speed/`.
- A friend's link with `?d=` and `&c=` in it.

## Driving it with control.mjs

Preconditions: baseline. Launch again for each full round: the first round of the day is the one that counts, and the browser remembers it.

How a pull works: `$C drag --css '#view' --by X,Y%`. Straight down 22% puts the red dot at the hole. Farther down hits it harder. Moving right aims left, like a slingshot.

- **Way in.** `$C open /`, `$C expect --css '[data-today="course"]' --contains ''`, then `$C click --role link --name "Play the putting game"`. `$C expect --url /nine-greens/` and `$C expect --css '#answer' --contains ft` pass.
- **The Major is shut.** `$C open /nine-greens/`, `$C click --css '#modes [data-mode="major"]'`. `$C expect --css '#say' --contains 'The Major opens when you finish'` passes.
- **A pull too small.** `$C drag --css '#view' --by 0,6`. `$C expect --css '#say' --contains 'Pull back a little farther'` and `$C expect --css '#so-far' --contains 0` pass.
- **Practice.** `$C open '/nine-greens/?m=practice'`. `$C expect --css '#answer' --contains 'Uphill 3 in'`, `$C drag --css '#view' --by 0,32% --shot pull`, `$C expect --css '#say' --contains 'One putt.'`, `$C click --css '#next'`. `$C expect --css '#answer' --contains 'Downhill 2 in'`, `$C drag --css '#view' --by 0,16.5%`, `$C expect --css '#say' --contains 'One putt.'`, `$C click --css '#next'`. `$C expect --css '#answer' --contains 'Level with the cup'`, `$C drag --css '#view' --by -1.9,21.8%`, `$C expect --css '#say' --contains 'That is the whole read'`. Look at `pull.png`: the red line, the dot and its label.
- **A whole round.** `$C open /nine-greens/`, then `.claude/skills/verify-dogleg-data/play-nine.mjs --shots mouse`. It plays every hole with real pulls, counts its own strokes and compares them with the card, the total and the level. It must end in `PASS`. A round takes one to two minutes. Look at the shots and at `$C shot --name result --full`.
- **The famous 9th.** After hole 8 the story covers the green. `$C expect --css '#tale' --contains 'Your last hole is a famous putt'`, `$C click --css '#tale-go'`. `$C expect --css '#sign-hole' --contains 9` passes, and `#sign-course` names the course of the putt.
- **By touch and by keyboard.** The same in a `--viewport phone` run, and with `--with keys` in a fresh desktop run. Run the three side by side, each with its own `--run <id>`.
- **Reload in mid-roll.** On a fresh putt, `$C drag --css '#view' --by 0,16%` and at once `$C open /nine-greens/`. `$C read --css '#so-far'` is one higher, and `$C read --css '#answer'` gives the shorter putt left. Do the same with Practice and back to Today's nine in place of the reload.
- **Reload on the last putt.** `play-nine.mjs --holes 8`, then pull and reload until the ball is down. The result shows, and `$C expect --css '#streak' --contains '1 round played'` passes. A famous putt has its story first: `$C click --css '#tale-go'`.
- **Help on the green.** From hole 2 of a fresh browser, `$C click --css '#line'`. `$C expect --css '#line' --contains 'Line used'` passes, and it still does after a reload. `#colors` and `#grid` switch off and on. On a phone `#mini` opens the map of the putt and the picture from the side in a box, and `#back` closes it. On a putt of 10 feet or more `#walk` goes to the hole, and a second click goes back to the ball. After a putt is down, a tap on the green does what `#next` does.
- **After a round.** `$C expect --css '#like-name' --contains ' '`. `$C click --css '#share'` opens the box with the picture and the apps. `$C click --css '#share-text'`, then `$C clipboard` prints the putts, the level, nine marks and a link with today's `d=` and nine digits in `c=`. The digits are your card.
- **The share box.** In the box, `$C click --css '#share-instagram'`. `$C expect --css '#share-said' --contains 'Your link is copied'` passes, and `$C clipboard` prints the link alone. `#share-back` goes back, and `#share-facebook` does the same. `node scripts/design/nine-greens-share-check.mjs` reads what Messages, Messenger and the phone's share sheet get. Only a real phone shows that the apps open.
- **A friend's link.** `$C open '/nine-greens/?d=<today>&c=121221241'` in a fresh run. `$C expect --css '#status' --contains 'A friend took 16 putts here.'` passes. After a round `#duel-line` says who won and `#duel` shows both cards.
- **The famous putt.** `$C open '/nine-greens/?m=famous'`, then `play-nine.mjs`. The button says `See how you did`, and the result has no level.
- **The Major.** After today's nine, `$C open '/nine-greens/?m=major'`, then `play-nine.mjs --shots major`. Its scale allows two putts more. No hole ends in a gimme.
- **The next game.** After today's nine, `$C expect --css '#onward' --contains '1 of 3 played'` passes, and `$C click --css '#onward [data-mode="famous"]'` opens the famous putt. `$C expect --css '#modes [data-mode="regular"]' --contains putts` passes there.
- **Come back tomorrow.** After today's nine, `$C expect --css '#tomorrow' --contains 'A new course every day'` passes, and the card names tomorrow's course and the time left.
- **The ghost thumb.** In a fresh browser with motion on, `$C shot --name thumb --now` a few seconds after the first green shows it pulling. It goes at the first touch.
- **Replay.** `$C click --css '#again'`, play it with `play-nine.mjs`. `$C expect --css '#status' --contains 'Replay.'` passes in play, and `$C expect --css '#streak' --contains '1 round played'` after it.
- **Example rounds.** `$C open '/nine-greens/?r=111111111'`. `$C expect --css '#level' --contains '+10'` and `$C expect --css '#status' --contains 'It does not count'` pass. `$C open '/nine-greens/?r=333333333'`, `$C expect --css '#nickname' --contains 'The Lawn Mower'`.
- **Phone.** In a `--viewport phone` run, `$C open '/nine-greens/?m=practice'`. `$C expect --css '#answer' --contains 'Uphill 3 in' --on-screen` passes.
- **Proof.** The shots above, opened, and `$C events` after each round.

`node scripts/org/check.mjs nine-greens` runs the model's tests, the parity check and the page states. It does not play a round.

## Gotchas

- The nine changes each day at the reader's own midnight, so no number from a daily hole belongs in this file. Practice never changes.
- The arrows on the grid never stop moving. Take shots in play with `--now`, or each one waits 6 s.
- The view is a canvas. Text checks cannot see the line, the ball or the arrows, so open the pictures.
- `play-nine.mjs` reads a green roughly, so 16 to 24 putts is normal, a few of them on a long famous 9th. A low score is not the test. The count is.
- The score service is live, and the page calls it only on doglegdata.com, so no rank shows here. Never send it a made-up round. `workers/scores/test/contract.test.mjs` covers the service.
- Saturday's mix, yesterday's nine and a streak past one day need that date to have come. The page treats a later `d=` as today.
