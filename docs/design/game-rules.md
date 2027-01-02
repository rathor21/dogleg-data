# Rules for the games

This file is the source of truth for every game on doglegdata.com. Nine Greens is the first. It decides what goes on the screen, how much of it, and how it feels. Sunny split the games from the tools on 2027-01-02, because rules written for data pages had turned the game into one. [ADR 0007](../adr/0007-games-have-their-own-rules.md) has the reasons.

**Tools and analyses** keep `.impeccable.md`: one question, one answer, a source, an estimate that says so. **Games** follow this file. Where the two differ on a game page, this file wins. A game still takes its colors, type and buttons from `.impeccable.md`.

## Who plays

The average golf fan, on a phone, with one thumb and a minute to spare. They know Josh Allen and do not know what Stimp 9 is. They did not come for data. If a friend at a bar could not read the screen over their shoulder, it holds too much.

## What a game is for

Every change answers one of these. If it answers none, leave it out.

1. Does it get a new player to the first putt sooner?
2. Does it make a good putt feel better?
3. Does it make a player want one more go today?
4. Does it give a player a reason to come back tomorrow?
5. Does it make a player want to send it to a friend?

## The ten rules

1. **One thing per screen.** Each screen has one thing to look at and one big button. Anything else is smaller or one tap away.
2. **Few words.** On a phone's first screen: 30 words at most on a player's first hole ever, 45 on any other, and 60 on the result, where 40 is the aim. No sentence on the game runs past 12 words. If a picture, a number or a sound can say it, cut the words.
3. **Never show the math.** No formulas, no how-the-score-is-worked-out, no averages, no sample sizes, no "says GolfMagic", no sources in the game. They live on the [How it works](../../site/nine-greens/how/index.html) page, one quiet link away.
4. **Words a fan uses.** "Uphill", "fast greens", "tap-in", "just short". Never "average miss", "Stimp", "expected", "estimate", "percentile", "data".
5. **Play first.** A new player putts within ten seconds and learns by doing. No story, menu, notice or sign-up stands in front of the first putt.
6. **Good things are loud, bad things are quick, and nobody knows until the ball drops.** Slow motion near the hole runs for a miss as well, so it never gives the answer away. A one-putt, a long bomb, a run of one-putts, a new best, a new medal: each gets its own moment, and the rarer it is, the bigger. A miss gets a word or two and the next putt. Never scold.
7. **The result is a reveal.** Four things fill a phone's first screen: the handicap, the putts, the famous golfer and Share. Everything else comes after Share, one slim idea to a row. See below.
8. **Always show the next prize.** After a round the player sees one thing they are close to: a medal, a ball color, a golfer, a game not played yet. One, the closest.
9. **Only names people know.** See below.
10. **Keep every feature, hide the clutter.** Adding a feature never adds a row to the screen in play. It gets a place in the menu, the result or the trophy room, or it takes the place of something.

## The result screen

What a player sees after the last putt, top to bottom. Nothing else goes here.

1. The handicap, in the red tile, with the nickname and its one joke. A streak burns in a flame beside it, and "2 new medals!" sits on the edge of the board when the round won some.
2. The putts, and the nine holes as a row of tiles.
3. **You putted like** and a famous name.
4. **Share**, the one big button, with the video of the best putt and a small one to the trophy room beside it. After a friend's nine the big button answers that friend, and **Share my score** is the quiet one under it.
5. Friends, if the player is in a group or came from a friend's link.
6. When the next course comes: the hours left, and that it is new every day.
7. What is next: today's games not played yet, one tap each. On a phone it shows without a scroll (Sunny, 2027-01-02).
8. The prize: what this round won, or the one thing the player is closest to.
9. Tomorrow's course.

Where putts stopped, field numbers, older nines, the replay and settings sit behind one "More" fold.

## Who a player can putt like

A typical American golf fan, or a typical American, knows the name with no line under it. Three groups pass: golfers any fan knows, anyone who played in the Internet Invitational, and people famous away from golf in America, such as quarterbacks, actors, comedians and singers. An Olympic medal, a big following abroad or a good handicap does not pass by itself. In doubt, leave them out. A short list of stars beats a long list of strangers.

Each handicap still needs a page that printed it. Keep that in `analysis/<game>/PEOPLE.md` and off the screen. No page lists the golfers or says how a famous putt breaks: finding out is the game.

## Coming back

Streaks, medals, golfers to collect and ball colors bring people back. They reward playing. They never punish stopping.

- A streak forgives a missed day, and a lost one goes unsaid.
- Every medal shows from the start, so a player can see what there is to win.
- Something new to win on the first day, in the first week, in the first month and past it.
- No fake countdowns, no guilt, no lives, no pay to go on, no "are you sure". Players of other games name these when they quit, and a fan who quits tells friends.

## What stays strict

Simple on screen does not mean loose underneath. These are what make the game fair, and they do not bend.

- The same line and distance roll the same way for everyone. No luck in the roll.
- One round a day counts, and the first try stands.
- The handicap math, the greens and the physics keep their tests and their parity check.
- A real person's handicap has a source in the repo. The joke is never on a real person.
- We say what we keep about a player, one tap away, with a way to delete it.
- Text at 14 px or more, buttons a thumb can hit, no color that carries meaning alone, a full round by keyboard, and `prefers-reduced-motion` turns the shows off.

## Feel

- A ball that drops gets a word and a burst, a sound when sound is on, and a shake where the phone has one. iPhones have no shake and most players have sound off, so the picture has to carry it alone. Most holes: under a second. The best moments of a round: three seconds at most, and a tap skips any of them.
- Sound starts off, and its button is easy to find.
- Numbers count up, medals pop in, tiles turn over. Nothing moves while the player lines up a putt but the green.
- No flashing faster than three times a second.
- The word for a putt never lies over the ball, the hole or the end of the putt. Seeing how close it came is the fun of a miss.
- No part of the page tells how a putt ends before the ball does: not the row of games, not a score, not a sound.

## Why we think so

[GAME_UX_RESEARCH.md](../../analysis/023-nine-greens/GAME_UX_RESEARCH.md) has the evidence for these rules, how strong it is, and what other games do. Read it before you argue with one. Change a rule when players show it wrong.

## Voice

The guy in the group chat who gives you grief because he likes you. Short, dry, cocky. Aim at the putt, the excuse and your buddies: "Nobody was giving you that one." A good putt gets its due, and a miss gets a word or two and the next putt. Jokes are about golf and never about who the player is. Nothing cute, no puns, no swearing, no em dashes. The rest is in the [brand spec](../../Dogleg_Data_Brand_Spec.md#3-voice).

## The check

`node scripts/design/game-rules-check.mjs` plays to each screen and fails when one breaks a rule a machine can read: the word limits, the banned words, the order of the result, one big button, text size. Run it before any PR that touches a game. The judge's rubric in `eval/nine-greens/rubric.md` follows this file.

Before a PR, play a whole round on a phone-sized screen and ask: would someone who does not care about golf stats want another go?
