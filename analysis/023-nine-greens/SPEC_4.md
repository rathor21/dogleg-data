# Nine Greens, version 4: Sudden Death

Built on 2027-01-02, after Sunny put the game first and asked for new features. This adds to [SPEC.md](SPEC.md), [SPEC_2.md](SPEC_2.md) and [SPEC_3.md](SPEC_3.md).

**Goal.** Give a player who wants more something to play after today's nine, and something short to send a friend.

## The rule

The first putt is 3 feet. Hole it and the next one is a foot longer. Miss and the run is over. The score is how many went in, in a row.

- No gimmes and no start line hint. The colors, the grid and the maps stay. The greens play as in today's nine, by the day's row of `RULES`.
- As many runs as the player likes. Nothing counts for the day, the streak or the level, and nothing goes to the score service. The best run and today's run stay in the browser, and "Delete my scores" clears them.
- After the 30-foot putt there are no more.

## Which putts

Both of the day's nines give 18 greens, and each green has two putts of its own. A run takes one that is long enough and moves the ball up along its line to the cup. So the ball is on the green, and a putt goes in: 980 of 980 tries from 3 to 25 feet had both. No green comes twice in a row.

A seed deals the run. The first run of a day takes its seed from the day, so everybody gets the same putts (added on 2027-01-02, [#319](https://github.com/rathor21/dogleg-data/issues/319)). Each run after it has a new one. A friend's link carries the seed, the day and the run to beat (`?m=sudden&d=20270106&s=4217&b=7`), so both play the same putts.

## Against real golfers

The chance to hole each length, from the make-putt tool's model, gives the average run on real greens: **3.3 for a Tour pro, 1.1 for a 15 handicap**, 2.0 for scratch and 0.8 for a 30 ([results/sudden.csv](results/sudden.csv)). They are estimates, and the board says that the game is easier. Four in a row is "Past a Tour pro".

Simulated players, whose thumbs are guesses: a first-timer averages about 2 in a row, a regular 4, and one who reads the break well 8. The model of the thumb is in `sim.mjs`.

## The page

- **The button** is on the row of games for everyone, always (Sunny, 2027-01-02). Five do not fit a phone, and held sideways they pass the limit of 12 controls, so there the tutorial is the one left out: a new player gets "Take the tutorial" under the green, and it stays in How to play. Tablets and laptops keep the tutorial on the row until the player has done it or finished a round.
- **In play** the next putt comes by itself about a second after one drops. The card shows the lengths around the one in play.
- **The board** comes by itself after a miss: the count in red, what went wrong, and "Go again" right under it. Then the player's best, a Tour pro and the reader's handicap, and the dare.
- **After any round** Sudden Death is the last of the games on offer.

## What we expect to move

Rounds started by a player who has finished today's nine, and visits from shared links. Nobody has published what an endless mode does to a daily game's return rate. So read next-day return before and after January 2, and take the mode off the result screen if it falls.
