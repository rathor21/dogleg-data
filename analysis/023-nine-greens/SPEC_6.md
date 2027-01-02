# Nine Greens, version 6: a match

Built on 2027-01-02. Sunny asked for a way to play with friends at the same time. This adds to [SPEC_5.md](SPEC_5.md) and follows [game-rules.md](../../docs/design/game-rules.md).

**Goal.** Two friends, one minute, somebody wins. Then one of them taps "Rematch".

## The rule

One putt each from the same spot. Closest wins the hole.

- Five holes: 6, 10, 15, 20 and 30 feet. They are dealt from the day's greens the way Sudden Death deals its putts, so a seed gives the same five in every browser.
- Holed beats not holed. Then the nearest ball wins, in whole inches, as the page says them. Players who are level each win the hole.
- Level after five: the players in front putt one more 20-footer at a time until somebody wins. A match still level after 30 holes ends level.
- No gimmes and no hint. Colors, arrows, maps and the walk stay.
- A match counts for nothing: no card, streak, medal, golfer, best run or score service.

A player is a ball color with its name and its letter. Nobody types a name.

## Pass the phone

"Match" on the row of games asks "How many?", 2, 3 or 4, and the first hole is up.

- The call, the ball, the flag and the slim score row all say whose turn it is. The next turn comes by itself.
- **No read given away.** The last to putt could copy the line of the first. So each player gets a clean green, and all they hear of the others is the distance to beat. All the balls show once the last one stops, then the winner. Who putts first moves on each hole and each rematch.
- The score moves after the balls show, never before.
- The end: who won and by how much, one thing the loser did better when there is one, the holes as tiles, "Rematch" and "Share". The link opens the box that asks how many.
- The tab keeps the strikes, so a reload comes back to the same putt. Closing the tab ends the match.

## Live, on your own phones

"Each on your own phone" in the same box makes a link. The friend taps it, one of them taps "Start", and the first green is up on every screen. Two to eight players.

- Everybody is on the same green at once and putts when ready. A player's own ball rolls the moment they let go.
- **Nobody reads off a friend.** Until you have putted, all you learn is "Blue has putted." Then their ball rolls beside yours. A friend who putts later rolls live on your screen.
- The hole ends when the last ball stops, and the next one comes by itself.
- Silent for 20 seconds: "Go on without Blue".
- A dropped line comes back by itself, with the seat, the score and the putt it owed. So does a reload.
- "Rematch" starts once two have asked. A friend who comes late watches nothing and plays the next one.
- **What goes out**: a key made for this match, the day, and each putt as six signs. No name, no player id. We store none of it, and every phone works out the match by itself. Cloudflare logs each connection for up to 7 days, with the internet address, the browser and the code in the link, and no putts.
- The button shows only while the server answers. Without it the box asks how many, as before. A friend who opens a link while the server is off reads "Live matches are off right now." within five seconds, with one big button: "Play on one phone".

The protocol is in `workers/live/README.md`.

## Files

`match.js` has the rules and the words, `match-page.js` the box, the score row and the board, `balls.js` draws the balls with their names, `match.css` the look. `play.js` rolls the putts. `live.js` has the box where friends meet and what the server said, `live-service.js` the line to it.

## How we know

`site/nine-greens/tests/match.test.mjs` has the rules. `scripts/design/nine-greens-pass-check.mjs` plays whole matches in a browser and compares each putt with the model. `nine-greens-live-check.mjs` plays two browsers against each other, with a stand-in server or the real one on the same machine. Nobody has watched two people play yet.
