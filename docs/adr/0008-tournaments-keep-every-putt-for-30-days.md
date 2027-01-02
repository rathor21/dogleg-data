# ADR 0008: Tournaments keep a name and every putt for 30 days

Date: 2027-01-02 · Status: proposed · Decider: Sunny

## Context

Sunny asked for tournaments in Nine Greens: a link for the group chat, one to four rounds of nine, 24 hours, a leaderboard and a trophy. Friends play at different times and in pieces, on phones that lose their signal.

Today the score service keeps one finished round a day for each player, and a name for a player in a group ([ADR 0006](0006-group-names.md)). A tournament needs more: a round that is half done has to be known to the server, or a second phone, a reload and a board with "thru 14" cannot work.

| What to keep | Why not |
|---|---|
| The finished round, as today | No "thru", no first try that stands, and a friend who leaves at hole 8 shows as not started |
| The putts on each hole | A reload on another phone cannot put the ball back. A hole lost on the way leaves a gap |
| **Every stroke, as one string that only grows** | Chosen |

| Where | Why not |
|---|---|
| A Durable Object for each tournament | Another host, so the cookie that says who a player is does not reach it. "Delete my scores" would have to call each one |
| The link itself | The sender never learns how the friends did |
| **The score service's database** | Chosen |

## Decision

1. Two tables, `tours` and `seats`. A seat holds the name typed, the random player id and one string with every stroke so far.
2. The string only ever gets longer. The first version of a stroke stands.
3. The card, the board, the end and the winner are worked out from the string and the clock each time somebody looks. None of them is stored, and no job has to run.
4. The clock is the database's.
5. A tournament's greens never change while it is open: the row lists the putts, and the file of a green is never edited once published.
6. The server does not roll the putts again to check a score. The free plan allows 10 ms of CPU a call and a cold start of one hole took 49 in our test. The strokes are there to check by hand.
7. Names and strokes are deleted 30 days after the end.
8. **"Delete my scores" empties the player's row at once and keeps it.** The id gives way to a random word. The name and the strokes go. What stays is the tournament's code and the place in the order of joining, and neither leads to the player. Deleting the row would take the cup from a winner whose only rival has left, and would hand "That's everyone" to the next friend who joins.
9. Anyone with the link sees the names and the putts. The link is the key, as for a group.

## What follows

- The privacy words say what a tournament stores, for how long, who sees it and what "Delete my scores" does to it. They go live in the same pull request as the first box that asks for a name.
- For 30 days the database ties a name to a player's strokes and to that player's daily scores, as it does for groups.
- A winner who deletes their scores leaves the board, and the next one is first for anyone who looks after that.
- **The Worker is not rolled back while there are seats.** The old one would leave names and strokes there for good. To turn the feature off, the buttons go and the Worker stays. If it has to go back, both tables are emptied first. SPEC_7.md, section 12, has both ways.
- A player whose link opens in two apps is two players to us. Moving a seat is a later decision, and a count says if it is needed.
- A friend can cheat by practicing under another name, or by deleting their scores and starting again. There is no prize.
- Sunny deploys the Worker once by hand, with the migration first.
