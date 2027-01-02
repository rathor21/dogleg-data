# Nine Greens: judge rubric

Read `eval/shared/design-claims.md` first. It holds the ground rules, the eight claims and the output format. This file adds what is specific to this game.

The game asks "What handicap do you putt like?" The player putts nine real greens a day, seen from behind the ball, and the round ends on a level: a plus handicap to +10, scratch, a handicap from 1 to 30, or 30+. Each level has a nickname and a tagline, and beside it the page names a known golfer near that handicap. The last hole is a putt from golf history, and Famous putts plays one of those a day. Players use a phone with one thumb, readers a laptop.

## The two first screens

- **In play.** The answer is the putt to be hit: its length, with the rise or fall. The picture is the green, and it is the thing you play, so it is the largest element.
- **After a round.** The answer is the red tile with the level and the line that says it in words. The picture shows where the first putts stopped.
- **Inputs that matter:** the game (Today's nine, Famous putt, The Major, Tutorial; a phone under 360 px drops "putt"). The four are raised buttons above the view, each with its name and its state, such as Play, Playing, 16 putts or Locked, in the same place in play and on the result. A lock marks The Major until today's nine is done. The game asks for no handicap, so a missing one is never a fault.
- **Source line:** one line crediting the U.S. Geological Survey for the slopes and OpenStreetMap for the shapes.
- **One tap away:** the count, the levels and what real golfers take, where the greens come from, what the page keeps, the sources. On a phone, the large map of the putt and the putt from the side. The page does not list the golfers a level can match or say how a famous putt breaks before it is hit: finding out is the game. Do not fail a page for leaving them out.

## What the claims mean here

### c1 answer_readable
- In play, the length of the putt is the largest number outside the picture, with its unit. A white tile passes.
- After a round, the level in the red tile (a number, "+6", "Scratch" or "30+") is the largest text on screen, and the line with it says "You putted like". After a famous putt the tile holds the putts taken.

### c2 inputs_clear
- The four games are visible, and the chosen one looks different from the others.

### c3 numbers_visible
- In play: the hole number, the course, its city and state, the length, the rise or fall, and the green speed. A new player's first putt leaves the green speed for later. After: the level, the putts, the one-putts and how far away the missed first putts stopped.

### c4 controls_reachable
- In play the view itself is the control. One line of help says how to putt and that the arrows point downhill. It never says which way the putt breaks or where to aim: working that out is the game. Do not fail a page for leaving it out. The Tutorial shows the aim with a pink ring, and the fold "Read a green" teaches the count. Colors and Grid carry an on and off switch. The start line hint stands apart and says it can be used one time. While the player pulls, the tag says where the line points, in cups from the edge of the hole or in inches. The help buttons are thumb sized on a phone. One of them switches cups and inches, and a sound button on the green says whether it is on. On putts of 10 feet or more a button walks the view to the hole and back. The gauge beside the length says how steep the climb or fall is. It is information about the ground, not the answer: a word such as "Steep" passes, and a distance to hit does not.
- After a round, the share button is on the first screen.

### c5 no_defects
- Fail when the hole, the ball or the flag is hidden or cut off, when ground shows through ground, or when a map label sits on a line.
- Slope arrows drawn on the green are part of the picture, not clutter.

### c6 hierarchy
- In play, the green leads and the length of the putt comes next. This is the one place a picture may outweigh the answer. Fail when maps, tiles or buttons compete with either.
- After a round, the red tile leads.

### c7 honest_framing
- What a real golfer takes says "estimate" beside it, over it or in the line under it.
- The result carries no disclaimer: Sunny wants it said straight. Do not fail a page for that. How the scale works sits in a fold.
- "You putted like a 12 handicap" passes, since it speaks of this round. Fail a line that says the game measures real putting or tells players what their handicap is.
- A round marked as an example says so on screen.
- That The Major's figures for real golfers come from greens of normal speed may sit one tap away.

### c8 polish
- The slope colors run from pale green through yellow to orange. The arrows run from white through yellow to orange on the same scale. No red on the green except the reader's line.
- A red tile on the card for a one-putt does not compete with the answer: it is small and it marks the reader's own data.
- "8 ft", "Stimp 10", "2.5 ft" and "30-plus" stay on one line.
- The nickname and the tagline read as one joke under the answer, quieter than the level.
- The golfer's name stands apart from the joke, so the joke is never on a real person.

## Not yours to grade

Whether the slopes, the break, the level or the expected putts are right is not yours to grade. Nor is the taste of the jokes.
