# Nine Greens: judge rubric

Read `eval/shared/design-claims.md` for the ground rules, the eight claims and the output format. That file was written for tools. This is a game, so where the two differ this file wins, and they differ a lot. `docs/design/game-rules.md` is what the game follows.

Nine Greens is a daily putting game for the average golf fan, on a phone, with one thumb. The player putts nine real greens, and the round ends on a handicap, a nickname with a joke, and a famous golfer they putted like. The last hole is a putt from golf history.

**Judge it as a player would: is it clear in two seconds, is it fun, do I want another go?** Never fail a screen for leaving out a number, a source, an estimate label or an explanation. Fail it for showing one.

## The screens

- **In play.** The green is the thing you play and the largest thing on screen. Over it: how long the putt is and whether it goes uphill or down. Around it: the row of games, the hole, the course, the putts so far, one short line of help.
- **The result.** The handicap in the red tile, its nickname and joke, the putts, the nine holes, "You putted like" a famous name, one big Share button. Then what to play next and what the player won or is close to.
- **The trophy room.** Streak, medals, golfers to collect.
- **What the page keeps to itself.** It does not list the golfers a level can match or say how a famous putt breaks before it is hit. Finding out is the game, so never fail a page for leaving them out.
- **How it works** (`nine-greens/how/`) is for the curious. Judge that page by the shared claims alone.

## What the claims mean here

### c1 answer_readable
- In play: the length of the putt reads at a glance. After a round: the handicap is the largest thing on screen and reads as a handicap.

### c2 inputs_clear
- The games are buttons, and the one being played looks different.

### c3 numbers_visible
- In play: the hole, the length, uphill or downhill, the putts so far. After: the handicap and the putts. **Fail** when the screen shows a formula, an average, a percentage, a sample size or more than five numbers beside the nine holes.

### c4 controls_reachable
- In play the green is the control, and one short line says how to putt. Never fail a screen for not saying which way the putt breaks: that is the game. Settings and maps may be one tap away. After a round Share is on the first screen.

### c5 no_defects
- As shared. Also fail when the hole, the ball or the flag is hidden or cut off. Slope arrows on the green are part of the picture. So are bursts and medals.

### c6 hierarchy
- One thing leads: the green in play, the handicap after. One big button. **Fail** when a fan would not know where to look, or when it reads as a page of text.

### c7 honest_framing
- Here this claim is about fairness to people: no joke lands on a named golfer, the game never says it measures real golf, and an example round says so. No source or estimate label is needed.

### c8 polish
- It looks like a game someone made with care: consistent type, even spacing, color with a purpose, words that sound like a friend. **Fail** for dashboard looks: rows of stat tiles, tables, small gray notes. The one small line "Greens: USGS, © OpenStreetMap" has to stand there, since the license asks for it, so it always passes.
- The arrows run from white through yellow to orange as the ground gets steeper, on the green and in the gauge beside the length. No red on the green but the player's own line.

## Not yours to grade

Whether the slopes, the break or the handicap are right.
