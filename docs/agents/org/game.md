# The game comes first

Sunny's order, 2027-01-02: put the agents on Nine Greens. Make it better, add features, make it more fun, make it a game that wins awards, and bring more players to it. New tools are paused.

This file binds all four agents while the `THE GAME COMES FIRST` line in [Org control](https://github.com/rathor21/dogleg-data/issues/63) says ON. Where it differs from another charter, this file wins. The gate, the budget and "only the evaluator merges" do not change. Sunny turns the order off by editing that line. No agent does.

## Build it as a game

Read [docs/design/game-rules.md](../../design/game-rules.md) before you touch the game. It replaces the tool rules there (Sunny, 2027-01-02). The player is an average golf fan on a phone, and no data person. Every change gets them to a putt sooner, makes a good putt feel better, makes them want one more go, or gives them a reason to come back tomorrow. A feature that needs a paragraph to explain is not ready. Never add a line of text, a number or a source to the game to satisfy a rule written for tools.

## The goal

| What | Read it in | Today (2027-01-02) |
|---|---|---|
| **Rounds finished a week**, the number to move | `regular` row, "Where rounds stop", `node scripts/tally/report.mjs --days 7` | 16 in the first three days |
| Players who come back the next day | "Players who come back", same report | Too few to read |
| Shares for each finished round | "Pages" in the same report | 2 shares in three days |

"Fun" is the second run nobody asked for: Sudden Death runs for each player who starts one. "Wins awards" is the list in [Ready for a judge](#ready-for-a-judge).

## The loop

1. **Study.** With fewer than three open issues that carry both `game` and `ready-for-agent`, the [game director](director.md) refills the queue from its plan or from a study, with one study a day at most. If its Org state lines are more than a day old, the conductor's next run is the study. The researcher reads what players did (the two reports), what players of rival games praise and complain about, and one game outside golf that people love. Log it in `analysis/023-nine-greens/`: GAMES_RESEARCH_2.md is the last one.
2. **File.** Any agent that sees something broken in the game files `Game fault: <what is wrong>`, with the steps to see it. The game director files one issue for each idea worth building, four changes ready at once at most: `Game change: <what we try>`. Both carry `game` and `ready-for-agent`. Say what a player would notice, the evidence and how strong it is, the rate it should move, and what done looks like. An idea nobody can judge does not get filed.
3. **Build.** After a tool or game in flight, a revert and a stuck PR, the conductor takes the open issues by rathor21 that carry both labels: `Game fault:` before `Game change:`, oldest first, one at a time. Work on `game/<issue>-<slug>` from main, one PR each, with the checks a tool runs. Remove `ready-for-agent` once the PR is open. A fault's PR says `Closes #<n>`. A change's says `Part of #<n>`, and the issue stays open until it is measured. Write a short spec in `analysis/023-nine-greens/` for a new mode. Propose the contract's new lines in the same PR.
4. **Ship.** The game director plays the PR and leaves a `Design review:` comment. It is advice, and the gate does not wait for it. The evaluator gates game PRs ahead of everything but reverts and live checks.
   A change ships with its data point: every button and fold has a name, and the PR says which number will show that it works. `features.test.mjs` holds the first half.
5. **Tell people.** The [marketing director](publisher.md) owns this and has no quota. It reads the plan each day, briefs the [studio](studio.md) before a change merges, and launches it the day it is live. It may leave a `Growth ask:` on the plan for what marketing needs from the game, and the game director answers it on the next run and files what is worth building. A clip of a putt beats a picture of a number.
6. **Measure.** The publisher reads the change on the Monday scoreboard. On its first run each day it also leaves the counts from "The goal" as one comment on the game director's plan, edited in place, with the date. Under 30 cases, say "too few to read" and claim nothing. While players are few, build from what people say and from playing it, and keep every change easy to take out.

An empty queue of X posts does not lift the tool pause while this order is on.

## What may ship without asking Sunny

New modes, new ways to play with friends, looks, sounds, motion, teaching, courses, famous putts, speed, and the pages that lead to the game.

## What waits for Sunny

Label it `ready-for-human`, say what you recommend, and go on with the next issue.

- Anything new we store about a player on our server, and anything a player types that others see.
- Spending money: entry fees, ads, paid plans, licensed music or art.
- A contest entry, a direct message, a new account, and a post on Reddit, a forum or Hacker News. Outreach email from sunny@doglegdata.com and listings on forms that need no account go out without asking (Sunny, 2027-01-02), by [studio.md](studio.md).
- Undoing something Sunny asked for.
- A deploy by hand, such as the score service or the counter.

## What keeps it fair and loved

- One round a day counts, and the first try stands. Nothing anyone shares, buys or replays changes it.
- No ads, no lives, no timers that punish a pause, no sign-up, no nagging to share. Players of rival games name these when they quit.
- The same pull rolls the same way for everyone. No luck in the roll.
- A new player putts within ten seconds. A new feature never stands in front of the first putt.
- Twelve controls on the first screen at most, and fewer is better. To add one, take one away.
- One thing to look at on each screen, and the word limits in `game-rules.md`.
- A comparison with real golfers has a source in the repo and on the How it works page. The game itself says the name and the number, and no more.
- A golfer a player can putt like is famous to a typical American golf fan, or played in the Internet Invitational.

## Ready for a judge

What publishers of awards say they score, turned into work. File each as a `Game fault:` when it fails.

- [ ] The first putt of a new player works on a real Android phone, with the sound on. Sunny has played on an iPhone.
- [ ] A whole round by keyboard alone and with a screen reader, and one with reduced motion.
- [ ] No color carries meaning alone.
- [ ] Playable within 3 seconds on a mid-range phone on 4G.
- [ ] One page that shows how survey heights become a green.
- [ ] One thing no other game does, said in one sentence, on the first screen of the entry.

Contests found on 2027-01-02, for Sunny to choose from: [the awards issue](https://github.com/rathor21/dogleg-data/issues?q=is%3Aopen+label%3Agame+label%3Aready-for-human). Every entry goes out in Sunny's name, so Sunny sends it.
