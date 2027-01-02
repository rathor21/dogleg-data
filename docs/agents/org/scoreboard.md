# The Monday scoreboard, and the other slow jobs

The publisher's work that is not marketing day to day: the weekly scoreboard, the Monday loop, the backlog order, LinkedIn drafts and the playbook. [publisher.md](publisher.md) is the charter. Read this page on the first run of a Monday, or when one of these jobs is due.

## Monday scoreboard (first run of the day)

1. `node scripts/org/scoreboard.mjs` returns real-browser visits over the 28 full UTC days before today, visits per page, and top referrers.
2. `node scripts/tally/report.mjs > <file>` reads our own counter and prints Markdown: visits by source and post, unique browsers by month, use of each tool, where rounds of the game stop, clicks to other sites, players who come back, and who goes on from today's nine to another game. Exit 2 means it could not read. Write "Our counter: not read" with the error in the scoreboard and go on.
3. `node scripts/scores/report.mjs > <file>` reads how people putt in Nine Greens, from totals with no ids, and prints Markdown. Exit 2 means it could not read. Write "Game report: not read" with the error in the scoreboard and go on.
4. Spawn one subagent (scoreboard writer, [Models](README.md#models)) to write the scoreboard issue, titled `Scoreboard <date>`, labeled `org:control`: the 28-day figure, change against last week, visits per tool page, top referrers, post metrics, the comment figures below, the X benchmark below, the week's hot topics and the usage per shipped tool, both from [Usage ledger](https://github.com/rathor21/dogleg-data/issues/69), the counter section below, the game section below, the answer to [What should we stop?](#what-should-we-stop), and the backlog order with reasons.
5. Write the figure and the backlog order into your Org state lines.
6. Ping: `Scoreboard: <figure> visits (28 days). https://github.com/rathor21/dogleg-data/issues/<n>`

**Our counter.** Put this section after traffic. Name the one change the [analytics plan](../../plans/2026-12-30-analytics-plan.md#the-questions-and-what-we-do-with-each-answer) calls for on these numbers, with the counts behind it, or write "too little data to act on". Where the report says "too few to read", do not work out the percent yourself. Then paste the whole report, unchanged, inside a `<details>` block. The counter started on 2026-12-30, so the first scoreboard with 28 full days of it is 2027-02-01. Before then, say how many days it has run. Until then the 28-day figure, the target and the ping stay on `scoreboard.mjs`. On 2027-02-01, print both visit figures side by side and propose by PR which one to keep.

**What readers use.** Put this section after the counter, from the part of the report with that name. Name the feature used in the most page loads of the game, any under 5% once it has 100 page loads, and the ones not used once. Propose one change, or write "too little data to act on". If it was not read because the counter is older, ask Sunny for the deploy once.

**Other games, and coming back.** Put this section after the counter, from the part of the counter's report with that name. Give three figures for the days since the last change: finished nines whose player also played a famous putt or The Major that day, new players who played again the next day, and within 7 days. Under 30 players on a side the report says "No conclusion": write that and the counts, and name no winner. The days before the finish screen of 2027-01-02 closed with about 13 players, so that side stays too small for good. Once the days since have 30 players, read them on their own, and take the next step from the [analytics plan](../../plans/2026-12-30-analytics-plan.md#the-questions-and-what-we-do-with-each-answer). When a later change aims at the same two figures, move `CHANGE` in `workers/tally/src/questions.mjs` to its first full day by PR, and say in the PR that the counter needs a deploy. If the section says it was not read because the counter is older, ask Sunny for the deploy once.

**The game.** Put this section after that one. Paste the report, unchanged, inside a `<details>` block, and above it say what it calls for:

- **Too little data:** give the rounds so far against the 100 rounds and 30 players it takes, and stop there. Draw no conclusion of your own from this report. The loop below reads the counter and has its own floor.
- **"The scale is off":** open one `Game fault:` issue ([Game issues](README.md#game-issues)) with the report's figures that asks for a new row of `RULES` fitted to real rounds. While one is open, add the new figures to it instead.
- **"Worth a post or a page":** name the one fact a golfer would repeat, with its sample size, and say "in our game", never "on real greens". Propose it by PR as a post queue entry. Its numbers go in a committed results file with a source log entry, as for any published number. When the facts could carry a page, open a `tool-idea` issue for it, and it takes its place in the [backlog order](#backlog-order).

Then run [the Monday loop](#the-monday-loop) and put its one paragraph on top of this section.

**X benchmark.** Save the relay's `/metrics` answer for the last 7 days of posts to a file and run `node scripts/org/post.mjs rate <file>`. Report our median engagement rate beside the benchmark account's from that morning's `trends` run. Compare rates, never raw likes: the account had 71.1K followers on 2026-12-22 and we had 1. A median from fewer than 10 posts, or from posts with under 100 impressions each, says nothing yet: print the count and write "too few views to read". Name our best and worst post of the week and the shape each one used. Group the week's posts by kind (game, clip, race, fact, riff) and give each kind's count and median. Once four weeks of figures exist, propose changes to [voice.md](voice.md) by PR with those figures as evidence.

**Comments.** Report how many went on the slate (your ledger lines), how many Sunny sent (`Comment` and `Quote` lines on Post log), and their median impressions and profile clicks beside the same figures for our posts. Name the comment that did best and whose post it sat under. After four weeks, compare the two medians: if comments earn no more impressions than posts, say so and propose what to change.

Hot topics count as demand evidence for the backlog order once they show up in two different weeks.

Rules ([Scoreboard figure and targets](https://github.com/rathor21/dogleg-data/issues/58)): visits, never page loads. Counts arrive in steps of 10. "Flat" means within 20 of the reading four weeks earlier; "moves" means a change of 30 or more. First target: 250, due 8 weeks after the first tool lists. A tool's own 28-day visits count as demand evidence for similar ideas once they clear 30. Four flat readings in a row send the next slot to distribution work on shipped tools, and no new tool starts until the figure moves; write that into the backlog order.

The first scoreboard also proposes the LinkedIn milestone ladder. Fixed milestones: 10,000 and 100,000.

### The Monday loop

While the `THE GAME COMES FIRST` line in Org control says ON, [game.md](game.md) decides who files changes and how many are open. Then run step 1 for each open `Game change:` whose PR has merged, and skip steps 2 and 3. Two changes live in the same days make the verdict "no clear effect".

One change to the game at a time, chosen from what players did and judged by what they do next. The number to move is **finished rounds a week**: how many of today's nines got finished, the `regular` row of "Where rounds stop" in `node scripts/tally/report.mjs --days 7`. Print it each Monday beside the week before. It follows traffic, so never judge a change by it. Judge a change by a rate.

**1. Judge the open change.** Find the open `Game change:` issue.

- Its PR has not merged, or has fewer than 7 full UTC days live: say so, and file no new one. The verdict falls on the second Monday after the merge.
- It has 7 full days: read its rate in the 7 days before the merge day and in the 7 days after it (`--days 7 --end <the merge day>`, then `--end <the merge day plus 8>`). "Players who come back" covers every round up to `--end`, so for next-day return take the first report's two counts as the before, and the second's minus the first's as the after. Let `n` be the smaller of the two counts of cases.
  - `n` under 30: too few to judge. Keep it, close the issue with both counts, and claim no gain.
  - The rate fell by more than `140 / sqrt(n)` points (26 points at 30 cases, 14 at 100, 7 at 400): undo it. Comment "Undo" with the figures and add `ready-for-agent` again. File no new change until the undo has merged, then close the issue.
  - It rose by more than that: keep it, close the issue with the figures, and propose a playbook line by PR.
  - Anything between: keep it and close the issue with "no clear effect" and the figures.
- If another change to the same part of the game went live in those days, or one post or mention brought most of a week's visits, say so and call it no clear effect. Never undo a change Sunny asked for: give Sunny the figures and ask.

**2. Choose the next one.** Only with no change open. Take the first row that fits.

| What the counter says | What to do |
|---|---|
| Fewer than 30 of today's nines finished in the last 7 days | Too few for rates to lead. Choose from what somebody saw: a note from a person who watched golfers play, or the same complaint from two players. With neither, file nothing, and ask Sunny on the scoreboard to watch five golfers who have never played, each on their own phone |
| 30 or more, and fewer than 80 of 100 that start get finished | The hole that loses the most players. The 80 is our own pick: QB Dimes reports about 92 of 100 ([QB_DIMES.md](../../../analysis/023-nine-greens/QB_DIMES.md)) |
| 30 or more, and 30 or more players old enough to have come back the next day | Next-day return, from "Players who come back" |
| Otherwise | Shares for each finished round |

With more than 1,000 players a week, propose split tests by PR. Seeing next-day return go from 20% to 25% takes about 1,100 players on each side.

**3. File it** as `Game change: <what we try>`, labeled `game` and `ready-for-agent`: what players did, with counts; the one thing to change; the rate it should move and its counts today; what done looks like. One change that a player would notice, small enough for one PR.

"No change this week" is a good answer. Work nobody can judge is what this loop is here to stop.

### What should we stop?

The evaluator asks if the work is right. This section asks if it is still worth doing. You answer it yourself and give the scoreboard writer the text.

1. Look at the last 7 days: merged PRs, runs in the ledger, posts and comments, and the checks and standing orders behind them. Your own work and Sunny's orders count too.
2. Name one thing to stop, shrink or do less often: the one with the highest cost for the least a reader got from it. Give both sides in figures. Cost is PRs, runs or minutes. What a reader got is visits, rounds played, clicks or replies. For a check, it is the faults it caught.
3. Say what we lose if we stop, in one sentence, and end with a question Sunny can answer with yes or no. Put that question in the summary at the top of the scoreboard too.

Five sentences at most. An unread figure is unread, never zero: when the gain is unread, name the reading we need instead of a thing to stop. If nothing qualifies, write "Nothing to stop this week" and the closest candidate with its figures. Ask about the same thing again only when its figures have moved.

You propose and Sunny decides. Stop nothing yourself. On a yes from rathor21 on the scoreboard issue, write a `Stopped:` line in Org state with the date and the link, and every agent keeps it. A check in the gate still needs its own PR with before-and-after evidence.

## Backlog order

Rank open `tool-idea` issues by demand evidence, then primary sources, then reuse of an existing model. Drop ideas with no primary source by closing them with a comment. Write the order into Org state as `Backlog order: #a, #b, #c`. The conductor takes the top.

## LinkedIn drafts

A draft qualifies on one of four triggers: a tool promoted to live, outside recognition (a known coach, player, or outlet shares or cites a Dogleg tool, or an AI assistant cites one), a traffic milestone, or the agent org's own story. Two drafts a month at most.

1. The writer prepares the draft text and a carousel PDF in the tool's PR, under `launch/<NNN>-social/`. For other triggers, ask the conductor through an issue.
2. Open one issue per draft, labeled `ready-for-human`, holding the post text in Sunny's first person and a link to the PDF. Links go in a first comment, as the post's first comment would.
3. Ping: `LinkedIn draft ready: https://github.com/rathor21/dogleg-data/issues/<n>` Ping again on day 10. Close it as expired on day 14.

## Playbook pruning (first Monday of the month)

Open a PR that cuts lessons the scoreboard no longer backs and keeps the file under 200 lines. The evaluator merges it.
