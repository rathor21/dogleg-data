# Nine Greens, version 7: a tournament with your friends

Written by the game director on 2027-01-02, for Sunny's request of that day, and revised the same day after four reviews. Status: proposed, and nothing of it is built. It adds to [SPEC_3.md](SPEC_3.md) (groups) and [SPEC_6.md](SPEC_6.md) (matches), and follows [game-rules.md](../../docs/design/game-rules.md). The evidence is in [MULTIPLAYER_RESEARCH.md](MULTIPLAYER_RESEARCH.md), the steps in [the plan](../../docs/plans/2027-01-02-multiplayer-plan.md), and the decision on what we store in [ADR 0008](../../docs/adr/0008-tournaments-keep-every-putt-for-30-days.md).

**Goal.** One person starts a tournament, drops a link in the group chat, and everybody has 24 hours to putt the same greens. The fewest putts takes the trophy.

**In one sentence:** you putt when you have a minute, and the board says who you have to catch.

## 1. The player's story

**Sunny** taps "Friends" on the row of games, then "Start a tournament". "How many rounds?" Sunny taps 4, types a name and gets a link. It goes in the chat. Sunny plays all four rounds on the sofa: 15, 14, 13 and 14 putts.

**Mike** sees the link two hours later and taps it. The first green is up at once: "Beat Sunny's 15". Mike pulls back and putts. After the first hole the game asks who is putting. Mike types a name, plays two rounds and has to go. The board says "1 back of Sunny. After 18 holes."

**Jo** plays one round on the train that evening and takes 15 as well: "Level with Sunny. After 9 holes."

The next morning Mike opens the same link in the chat. Round 3 is waiting. Mike plays 13 and 12, and sends one line: "12 putts in round 4. Beat that." Jo plays three rounds over lunch.

At the 24 hours the board closes. Nobody has the page open, and nothing has to run. The next time each of them opens the link or the game, a gold cup comes up with MIKE cut into it. Under it is one button: "Rematch".

## 2. The rules

| | Rule | Why |
|---|---|---|
| Rounds | 1, 2, 3 or 4 rounds of nine holes, picked at the start. Round 1 first, then 2, and so on | Sunny |
| Greens | Each round is nine greens of one real course. No course and no green comes twice in a tournament, and no green is one the daily game plays from yesterday to the day after tomorrow | A round has a name to talk about: "13 at Whistling Straits" |
| The last hole | The last putt of a tournament is a famous one, from where it was hit | The putt that wins it deserves a story |
| Lengths | The nine lengths of the daily game, 4 to 35 feet, in a new order each round. The first hole is 5, 6 or 8 feet. In the last round the famous putt takes the place of the 6-footer, as it does in today's nine | Each round is about as hard as the next, and nobody opens on a bomb |
| The putt | As in today's nine: same speed, same hole, 3 feet is given, 9 strokes at most. Colors, arrows and maps stay. No hint | A hint used on one phone would have to be known on another |
| The clock | 24 hours from the moment the link is made. One clock for everybody, in the database | A clock for each player would never end |
| The score | All putts of all rounds added up | See below |
| First try stands | A stroke counts when the thumb lets go, before the ball rolls | As in the daily game |
| Players | 50 at most. Anyone with the link may join until the clock runs out | A chat of friends, and one row read for each player |
| In it | You are in once your name and your first hole have reached us | The board shows people who play |
| How many | As many tournaments at once as you like | Sunny |

A tournament counts for nothing in the daily game: no streak, no medal for the day, no handicap, no rank. So its result leaves out the handicap and the famous golfer that `game-rules.md` puts on a result. The friends are the result here. Step 5 adds that exception to the rules.

### Total putts, and the two other readings

Sunny wrote "best of 1 round of 9 up to best of 4 rounds of 9". That can mean three things: the fewest putts over all rounds, the best single round, or the most rounds won, as in best of three. This spec adds up all rounds, as a golf tournament does.

- **Fewer ties.** Four players of like skill end level for first in 21 of 100 four-round tournaments on the total, and in 45 on the best single round ([the numbers](MULTIPLAYER_RESEARCH.md#what-we-measured)).
- **Every round matters.** On the best round, one good nine makes the rest optional, and the scenario Sunny wrote, where two friends come back to finish, loses its point.
- **The board can speak all day.** With most rounds won, nobody knows who won a round before everybody has played it. With friends hours apart, the board would say nothing until the end.

Another reading changes the order at the end, the line over the board, and the words for the chat. The strings, the tables and the calls stay.

### While it is open: nobody has a place

Sunny played four rounds, Mike two and Jo one, and all three putt alike. What does the board say? We tried the number golf shows on TV, against two putts a hole. It fails here. Our players beat two a hole, so each hole played lifts you, and Jo after one round would read "11 back" of a friend who is no better. In simulations the friend with fewer holes shows behind in 88 to 100 of 100 cases, and a much better putter does too.

So the board shows what each has done, round by round, and gives no total and no place:

| | R1 | R2 | R3 | R4 |
|---|---|---|---|---|
| **Sunny**, done | 15 | 14 | 13 | 14 |
| **Mike**, thru 18 | 16 | 14 | | |
| **Jo**, thru 9 | 15 | | | |

Read down a column and you compare like with like. The one who has played the most holes stands first. Level on holes, they stand in the order of joining. It is the same board on every phone.

**The line over it says how you stand, on the holes you have both finished.** For Jo: "Level with Sunny. After 9 holes." For Mike: "1 back of Sunny. After 18 holes." The friend it names is the one just ahead of you:

1. Look at the friends who have finished at least as many holes as you. With none of those, look at everybody with a finished hole.
2. Count both your putts on the holes both have finished.
3. Somebody took fewer: "1 back of Mike", the nearest one. Nobody did, and somebody took as many: "Level with Sunny". Else: "2 up on Jo", the nearest behind.
4. Two at the same distance: the one with more holes, then the one who joined first.

In the same simulations, a third player of like skill reads 55 times "back", by 1.4 putts on average, 21 times "level" and 24 times "up". Four back or more comes up in 1 of 100. The flag after each hole uses the same line.

For a player with rounds to go the board also says "Finish all 4. It beats any score." That is the first rule below.

### Who wins

Once it is over, in this order:

1. **More finished rounds** comes first. Three of four rounds never beats four of four.
2. **Fewer putts** over those finished rounds.
3. **The last hole that differs.** Level on putts, go back from the last hole until one player took fewer. Amateur golf settles ties from the end of the card in the same spirit. It settles about 31 of 100 one-round tournaments for four, and leaves 6 to 8 level. Over four rounds it leaves none.
4. Still level: they share the trophy.

- Holes of a round that was not finished count for nothing at the end. The board shows "2 of 4 rounds".
- A cup needs somebody to beat. One player with a finished hole and nobody else who ever had one gets no cup. Somebody who deleted their scores counts as having been there.
- If nobody finished a round there is no winner.

The server works out the order, the winner and how it was won, and every phone shows what it says. Two phones with different versions of the page can never name two winners.

### The edges of the 24 hours

| Case | What happens |
|---|---|
| A round is half played when the clock runs out | You may finish that round, if its first stroke reached us before the end. You have 10 minutes. No new round starts |
| You finished that round without signal, and even began the next one | In the 10 minutes the finished round still counts. The next one does not |
| You began and finished a whole round without signal, and come back after the end | We never heard of it. It does not count, and the page says so |
| Nobody is in the middle of a round | It is over at once |
| Somebody left a round half played at hour 3 | The board waits the 10 minutes, then it is over |
| A friend opens the link with under 15 minutes left | The name comes before the first putt, so that they are in. From one hour on, the heading says how long is left |
| A friend is on hole 1 when it ends, and has not given a name | Not in. "It ended before you got on the board." |
| A friend opens it after the end | They see the final board, and **Start your own** |
| Everybody has finished early | The player who started it may tap "That's everyone", and it is over |
| The link is opened more than 30 days after the end | "This one is long gone." **Start your own** |

**"That's everyone"** exists because the most common tournament may be one round between two friends. Both are done after ten minutes, and a trophy a day later is a wet firework. We cannot know how many people are in the chat. The one who sent the link can.

- It is there for the player who started it, once they and one more have finished every round, and nobody who has finished a round still has one to play.
- Somebody who left in round 1 does not hold it up. They get the 10 minutes, and so does the cup.
- If that player has deleted their scores, nobody can end it early.

## 3. The screens

Words on screen are exact. All counts are for 390 x 664, an iPhone with its browser bars. Each was drawn inside the real page on 2027-01-02, with up to twelve players, and fits with no scroll. None holds more than 35 words.

**The row of games.** "Match" becomes "Friends". No button is added. Its second line says one thing, the first of these that is true: `Final` when a board is over and you have not seen it, `Round 2` when a round waits for you (of several, the one that ends soonest), `5 h left` when you are done, `Play`.

**Friends box** (30 words with two tournaments). "Friends". Your tournaments, one row each, three at most and the rest in a fold: first the ones over that you have not seen, then the one that ends soonest. A row reads "Jan 10, with Mike, Jo and 2 more" and "Round 2 of 4. 5 h left" or "Final. See who won". It opens the board, which has the link. Then **Start a tournament**, the big pink one, with "Send a link. 24 hours to play." Then "A match, right now", which opens today's box for a match: one phone, or each on your own when live matches are up. The address `?m=match` still opens that box.

**How many rounds?** (15 words). Four tiles, 1 to 4, with 1 picked. "Nine holes each. Fewest putts wins." The name, filled in when this browser knows one. **Make the link**. Then the box that groups have: "Now send the link", **Send the link**, "Copy the link", and "Play my first round".

**A link opens** (24 words). Where it takes you:

| You are | You see |
|---|---|
| New to it | The first green, ready to putt. Nothing stands in front of it, unless under 15 minutes are left |
| In the middle of a round | The hole you were on, with the ball where it lay |
| Between two rounds | The board, and **Play round 3** |
| Done, or it is over | The board |

The heading, while the first hole of a round is up: "Beat Sunny's 15", the fewest putts a friend has taken in this round. Nobody has finished this round: "Sunny is waiting" for somebody new, and "Round 1 of 4" for everybody else, the one who started it too. With under an hour left: "Beat Sunny's 15. 40 min left."

**After a friend's first hole** (21 words). "Who's putting?", one field, "Your friends see your name and your putts.", **Put me on the board**. Under it a quiet link, "Play today's nine instead". It has no "Later": a friend with no name has no place, and would lose the holes when the clock runs out.

**In play.** As today's nine. After each hole the flag over the sign has the line: "1 back of Mike". A round gets no flag before there is somebody to compare with.

**A round is over** (35 words). One thing to look at, the line: "Level with Sunny". Under it "After 9 holes. 5 h 20 min left." Then the board: the first three and you, and "Show 8 more". **Play round 2**, and a plain "Send to the chat". After the last round that one is the big button.

**When everybody in it waits:**

| Case | Words |
|---|---|
| Nobody else has joined | "Nobody else is here yet". **Send the link** |
| You are done, others are not | The line, and "Trophy in 5 h, or when Sunny calls it." For Sunny: "Trophy in 5 h." |
| You may end it | "That's everyone", a plain button, for the one who started it. It asks once: "End it now? Nobody else can join." |
| The clock runs out and a friend is in a round | "Time's up. Mike is finishing a round. 8 min." |
| The clock runs out and it is you | "Time's up. Finish this round: 9 min." No "Play round" button from here on |

**The end** (32 words). Section 4. The heading by how it was won:

| | Heading, and for the winner |
|---|---|
| By putts | "Mike wins by 2", "You win by 2" |
| By the last hole that differs | "Mike wins it on hole 7", with "Level on 56. Mike took hole 7 of round 4." under it |
| By finished rounds | "Mike wins", with "The most rounds finished." |
| Shared | "Mike and Jo share it" |
| One player alone | "Nobody else showed". **Start another**, and no cup |
| Nobody finished a round | "Nobody finished". **Start another**, and no cup |

**When something is wrong**

| Case | Words |
|---|---|
| No answer when the link opens | "The tournament did not load." **Try again**, and "Play today's nine" |
| The name is taken | "Mike is taken. Add an initial." Under it: "Played in another app? Go on there." |
| 50 players | "This one is full." **Start your own** |
| Holes that came too late | "Your last holes got there too late." |
| Another phone of yours was ahead | "You played this hole on another phone. That one counts." |
| This page is too old for it | **Reload to play** |

**What goes to the chat.** No name of a friend, as with groups, and nothing that gives the end away.

- The invitation: "Nine Greens tournament. 4 rounds. Fewest putts wins." and the link alone on the last line. No hours in it, since it may be sent late.
- After a round: "15 putts in round 1. Beat that." and the link.
- At the end: "It's over. See who won." and the link.

The link is `https://doglegdata.com/nine-greens/t/?t=<code>`. That page holds the card a chat shows, "You're in a tournament", and goes on to the game at once, as the `beat/` pages do.

### How it sits beside what we have

| | Where | When | Ends |
|---|---|---|---|
| Group | Everybody's own phone | Today's nine, each day | Never. A champion each week |
| **Tournament** | Everybody's own phone | Any time in 24 hours | With a trophy |
| Live match | Everybody's own phone | The same two minutes | When somebody wins |
| Match | One phone | The same two minutes | When somebody wins |

Groups stay where they are, on the result of today's nine, under "Play your friends". If tournaments do what we hope, the group is the next thing to question: two boards with names may be one too many.

## 4. The trophy

It plays once in each browser, the first time a player opens a tournament that is over, by the link or from "Friends". It starts from the server's word that it is final and from nothing else. Three seconds, and a tap goes to the end of it.

| Second | What moves |
|---|---|
| 0.0 | A dark stage. No names anywhere, or the first row gives it away |
| 0.3 | The cup rises. Sound on: the crowd goes quiet |
| 0.9 | The name is cut into it, a letter at a time |
| 1.4 | "Mike wins by 1", and for Mike "You win by 1". Fireworks over the whole board for the winner, a short burst for the rest. Applause |
| 2.2 | The board comes up with names and numbers, the last place first |
| 3.0 | One line for a player who lost: the best thing they did, such as "You holed the longest putt, 35 feet." Everything is still |

Then **Rematch**, and "Send to the chat". With reduced motion the last frame shows at once. A reload shows the last frame too. A shared trophy has both names on the cup.

**Everybody's "Rematch" leads to the same tournament.** Its code is worked out from the old one. The first tap makes it, with as many rounds and new greens, and the clock starts. Each tap after that joins it. So nobody has to send a link, and the old link still finds the way: old board, "Rematch", new tournament. Somebody who taps when the rematch is over too sees its board, with a "Rematch" of its own.

The winner's cup goes on a shelf in the trophy room, with the day and how many it beat.

**What brings people back, with no push.** A web page on an iPhone can only send a notification once the player has put it on the Home Screen. So the chat does the work: a line after each round, one tap to send. The "Friends" button does the rest for anyone who plays the daily game. We do not ask for an email or a number.

## 5. What everybody sees, and when

- Every player's name, how many holes they have finished, and the putts of each finished round show at all times, to anyone with the link.
- **A friend's putts on a hole show once you have finished that hole,** and so does their ball. The server holds them back. Before that they would tell how the green breaks.
- After the end, everything shows.

So a late player knows what to beat and nothing about how. Knowing the number helps little: on a green you always want the fewest putts. What is left is the pressure, and that is the fun.

**What we cannot stop.** The greens are on the player's phone. Somebody can open the link in a private window, practice under another name, and then play. "Delete my scores" gives the same second try: the old row is emptied and the name is free again. The daily game has the same hole. There is no prize, and the friends are in one chat.

## 6. How it is built

### The one idea

**A player's tournament is one string: every stroke so far, in order.** It only ever grows. The card, the place of the ball, "thru", the board and the winner are all worked out from it. Nothing else is stored about how somebody is doing.

- Two messages out of order, a message sent twice, a page that died: the longer string holds the shorter one, so the answer is the same.
- Two phones of one player that went different ways: the string that got to the server first stands, and the other phone takes it over.
- Whether a tournament is over is worked out from the clock and the strings. No job has to run at the right moment, and no phone has to be open.

We looked at two other shapes. [MULTIPLAYER_RESEARCH.md](MULTIPLAYER_RESEARCH.md#three-shapes-for-the-server) has the comparison.

### The string

A stroke is the six letters and digits that `pack()` in `theirs.js` makes, the same as in a friend's link. A hole ends with one sign:

| Sign | Means | Putts on the hole |
|---|---|---|
| `.` | The ball went in | The strokes |
| `,` | It stopped within 3 feet and was given | The strokes and one more, 9 at most |
| `!` | Nine strokes and still out | 9 |

`0f3Kz9.` is a one-putt. `0f3Kz9aB21xQ.` is a two-putt. Nine holes make a round, by counting. A hole under way is strokes with no sign yet, eight at most. The longest string, 36 holes of nine strokes, has 1,980 characters. A player who takes 15 putts a round has about 400.

The signs in the string are the score. A page that rolls the strokes again uses them to draw a ball, never to change a score. So a change in the code of the roll cannot change a finished hole.

### The greens

Today's 28 nines hold 162 greens with two putts each, 324 putts in all. With those, a third of a player's putts are old friends by round 60. So each green gets a file of its own, with its ground and six new putts for each of the nine lengths. All of it sits in a new folder, `site/nine-greens/pool/`. The folder `data/` stays as it is, because our tests and two scripts read every file in it as a nine.

- **A green** is `pool/<green>.json`, four signs, two letters for the course and two digits for the hole: `bb07`. The middle file is 12,016 bytes and the largest 20,792, from a run over all 162.
- **The 19 famous greens** are `fp01` to `fp19`, in the same form with one putt. Six of them lie on a green of the pool, such as the 18th at Torrey Pines South. Their files name it.
- **`pool/index.json`** lists the courses, the greens, how many putts of each length a green has, and which famous green lies where.
- **A putt** is the green and one sign more: `bb073`. The sign is its place in the green's list.
- **A tournament stores the putts it plays**, 9 to 36 of them, five signs each. The phone that starts it deals them. So the way we deal may change any day, and no open tournament notices.
- **A published file never changes.** A better survey of a green, or more putts on it, gets a new name, `bb07` and then `bb57`, and the old file stays. A file with a hash for each green sits beside the tests. The pull request checks run that test.
- **The rules** are the key of a row in `RULES`, `greens.js`, as for the daily game. `rulesFor()` falls back to another row for a key it does not know, so the page checks the key itself. An unknown key or putt: "Reload to play".

**The deal**, on the phone that starts it:

1. Leave out every green in both nines of the days from yesterday to the day after tomorrow, the famous putts of those days, and the greens those lie on.
2. Pick the last hole: a famous putt that is left, and whose green is left.
3. Pick a course for each round, none twice, from those with ten greens or more left. The last round may be on the famous putt's own course.
4. In each round pick nine greens, in the order of their holes, and eight in the last. No green twice, the famous one counted.
5. Give each a length: each of the nine once, in the last round all but the 6-footer. The first hole gets 5, 6 or 8 feet.

Over the 63 days of the calendar, 50,400 deals of one to four rounds kept all of that. Five courses or more were always left, and eight famous putts or more.

**All nine greens of a round load before its first putt**, side by side, about 99 KB, as much as today's nine. The next round's nine load while this one is played. So a line that drops on hole 1 costs nobody a round.

### The database

Two tables in the database of the score service, in `workers/scores/migrations/0004_tournaments.sql`.

```sql
-- One row for each tournament. holes is the putts it plays, five signs each, 45 for a round. ends is in ms since 1970.
-- Whether it is over is worked out from ends and the seats, so nothing here says so.
CREATE TABLE tours (
  code TEXT PRIMARY KEY,
  ends INTEGER NOT NULL,
  rounds INTEGER NOT NULL,
  rules INTEGER NOT NULL,
  holes TEXT NOT NULL
) WITHOUT ROWID;
CREATE INDEX tours_by_end ON tours (ends); -- finds the old ones

-- One row for each player in each tournament. log is every stroke so far, and it only grows. down is how many holes are
-- finished and begun how many rounds have a stroke. Both are read off log when it is written, so the next write can be
-- checked inside one statement. same is the name as we compare it: two that look alike in any case are one name.
-- seat is the order of joining, and seat 1 started it. A player who deletes their scores leaves an empty row behind.
CREATE TABLE seats (
  code TEXT NOT NULL,
  player TEXT NOT NULL,
  name TEXT NOT NULL,
  same TEXT NOT NULL,
  seat INTEGER NOT NULL,
  log TEXT NOT NULL,
  down INTEGER NOT NULL,
  begun INTEGER NOT NULL,
  PRIMARY KEY (code, player)
) WITHOUT ROWID;
CREATE INDEX seats_by_player ON seats (player, code); -- finds a player's tournaments, and what "Delete my scores" empties
```

Each player writes one row, their own. No two players ever write the same row, so there is nothing to lock.

The time is the database's own, `CAST(unixepoch('subsec') * 1000 AS INTEGER)`, written `NOW` below. A Worker's clock would be read before the call waits its turn. Then a putt could land after somebody has seen the final board. Our random runs found that fault when we planted it.

SQLite's `lower()` knows only plain English letters, so the Worker makes `same`: `name.normalize("NFKC").toLowerCase()`. José and JOSÉ are one name.

```sql
-- START, then SIT, in one transaction. A second try with the same code changes nothing.
INSERT INTO tours (code, ends, rounds, rules, holes)
SELECT ?1, NOW + 86400000, ?2, ?3, ?4 WHERE true
ON CONFLICT (code) DO NOTHING;

-- SIT: a seat, while it is open, has room, and nobody else has the name.
INSERT INTO seats (code, player, name, same, seat, log, down, begun)
SELECT ?1, ?2, ?3, ?4, (SELECT coalesce(max(seat), 0) + 1 FROM seats WHERE code = ?1), '', 0, 0
FROM tours WHERE code = ?1 AND NOW < ends
  AND (SELECT count(*) FROM seats WHERE code = ?1) < 50
  AND NOT EXISTS (SELECT 1 FROM seats WHERE code = ?1 AND same = ?4)
ON CONFLICT (code, player) DO NOTHING;

-- PLAY: the new string has to go on from the one that is there. After the end, only a round already begun goes on.
UPDATE seats SET log = ?3, down = ?4, begun = ?5
WHERE code = ?1 AND player = ?2 AND length(?3) > length(log) AND substr(?3, 1, length(log)) = log
  AND EXISTS (SELECT 1 FROM tours t WHERE t.code = ?1 AND ?5 <= t.rounds
    AND (NOW < t.ends OR (NOW < t.ends + 600000 AND seats.down < 9 * seats.begun AND ?5 = seats.begun)));

-- NAME: a new name for a player who has a seat, until the end.
UPDATE seats SET name = ?3, same = ?4 WHERE code = ?1 AND player = ?2 AND name <> ?3
  AND EXISTS (SELECT 1 FROM tours WHERE code = ?1 AND NOW < ends)
  AND NOT EXISTS (SELECT 1 FROM seats WHERE code = ?1 AND player <> ?2 AND same = ?4);

-- CLOSE: "That's everyone", from seat 1 with all rounds done, once another has done them too. Somebody with a finished
-- round and more to play keeps it open. Somebody who left in round 1 does not.
UPDATE tours SET ends = NOW WHERE code = ?1 AND NOW < ends
  AND EXISTS (SELECT 1 FROM seats WHERE code = ?1 AND player = ?2 AND seat = 1 AND down = 9 * tours.rounds)
  AND (SELECT count(*) FROM seats WHERE code = ?1 AND down = 9 * tours.rounds) > 1
  AND NOT EXISTS (SELECT 1 FROM seats WHERE code = ?1 AND down >= 9 AND down < 9 * tours.rounds);

-- EMPTY: "Delete my scores". The row stays, with nobody in it.
UPDATE seats SET player = 'gone-' || hex(randomblob(8)), name = '', same = '', log = '', down = 0, begun = 0
WHERE player = ?1;

-- MINE: the caller's own, the newest 20, with up to three friends by name.
SELECT t.code, t.ends, t.rounds, NOW AS now, m.name, m.down, m.begun,
  (SELECT json_group_array(name) FROM (SELECT name FROM seats WHERE code = t.code AND name <> '' AND player <> ?1 ORDER BY seat LIMIT 3)) AS friends,
  (SELECT count(*) FROM seats WHERE code = t.code AND name <> '') AS players,
  EXISTS (SELECT 1 FROM seats WHERE code = t.code AND down < 9 * begun) AS busy
FROM seats m CROSS JOIN tours t ON t.code = m.code WHERE m.player = ?1 ORDER BY t.ends DESC LIMIT 20;

-- OLD SEATS, then OLD TOURS: each minute, what ended 30 days ago.
DELETE FROM seats WHERE code IN (SELECT code FROM tours WHERE ends < NOW - 2592000000);

-- OLD TOURS
DELETE FROM tours WHERE ends < NOW - 2592000000;

-- TOUR and SEATS, last in every transaction but the last two: the tournament with NOW beside it, then its seats.
SELECT *, NOW AS now FROM tours WHERE code = ?1;

-- SEATS
SELECT * FROM seats WHERE code = ?1;
```

**PLAY runs more than once in its transaction.** First with the whole string, then with the string cut at the end of each round before that, the longest first. While it is open the first one takes everything and the rest change nothing. In the 10 minutes, a string that has gone on into the next round is refused whole, and then the cut at the end of the round under way gets in. The phone knows nothing of this, so an old page gets it too.

**EMPTY leaves the row.** Deleting it would hand seat 1 to the next friend who joins, and would take the cup from a winner whose only rival has left. The row that stays has a random word for the player, and no name and no stroke. The board hides it. It keeps its place among the 50.

### The calls

Five paths on `scores.doglegdata.com`, in the Worker that is there. It has to be that host: the cookie that says who a player is goes there and nowhere else. They share the checks of the group paths: the origin, JSON as `text/plain` so the browser asks no permission first, the cookie before the body, and `goodName()`. A code is 12 small letters and digits that the page makes, as for a group.

| Path | Body | Does |
|---|---|---|
| `/tour` | `{ v, player?, code? }` | The board of `code`. With no code, the caller's own, the newest 20. It works with no id |
| `/tour/start` | `{ v, player, code, name, rounds, rules, holes }` | Makes it, or finds it, and seats the caller |
| `/tour/play` | `{ v, player, code, name?, log }` | With a name, seats the caller first. It changes no name of somebody who has a seat. Then takes the string, which may be empty |
| `/tour/name` | `{ v, player, code, name }` | Changes the name, until the end |
| `/tour/close` | `{ v, player, code }` | "That's everyone" |

All but the list give one answer. It holds what is true now, whatever the call changed:

```json
{ "v": 1,
  "tour": { "code": "k3j9xqm2lrt8", "state": "open", "left": 19200000, "rounds": 4, "rules": 3, "holes": "bb073bb116..." },
  "log": "0f3Kz9.0f3Kz9aB21xQ.", "why": null,
  "seats": [
    { "name": "Sunny", "you": false, "host": true, "down": 36, "begun": 4, "nines": [15, 14, 13, 14], "card": "12", "shot": "0aK2fQ" },
    { "name": "Mike", "you": true, "host": false, "down": 2, "begun": 1, "nines": [], "card": "12", "shot": "0f3Kz9" }] }
```

- `state` is `open`, `last` (the 10 minutes) or `final`. `left` is milliseconds to `ends`, and `more`, there only in `last`, to the end of the 10 minutes. Neither is a time of day, so a phone with a wrong clock counts right.
- `log` is the caller's own string as the server has it, or null for somebody with no seat. Then `why` says why a name did not get one: `name` (taken), `full` or `over`.
- `seats` stand with the most holes first, then in the order of joining. `nines` has the putts of each finished round. `card` has the putts on the holes the caller has finished, and no more. `shot` is that player's first stroke on the hole the caller finished last, so the page can draw their ball.
- **At the end** `seats` stand in the order of the places. Each has `place` (null with no finished round), `done` (finished rounds), `putts` (of those rounds alone), `won`, and the whole `card`. `tour` has `end` and `again`.
- `end` is how it was won: `{ "how": "putts", "by": 2 }`, `{ "how": "hole", "hole": 34 }` counted from the first hole of round 1, or `rounds`, `shared`, `alone`, `none`.
- `again` is the code of the rematch: the last 12 signs, in base 36, of the SHA-256 of `again:` and the old code.
- No id, ever. `you` marks the caller.
- A code nobody has made, or one deleted after 30 days: `{ "v": 1, "tour": null, "log": null, "why": null, "seats": [] }`.
- The list is `{ "v": 1, "tours": [{ "code", "state", "left", "rounds", "down", "begun", "friends", "players" }] }`. Any failure of it, a path that is not there included, means no tournaments on this page. The browser hides a 404 from us, since the old Worker sends it without the header that would let us read it.
- A call the rules refuse is no error: the answer shows that nothing changed. A body that breaks a rule is a 400, and so is a string that is no string of strokes or has more than 36 holes.
- Bodies to `/tour/play` and `/tour/start` may be 4 KB. The rest keep 1,024 bytes.
- `/tour/start` shares the limit of `/round`, 10 calls a minute from one address, since it writes the most. The other four have a limiter of their own, 60 a minute.

The reading of a string, the cuts, the order and the winner live in `workers/scores/src/tour.mjs`, with no Cloudflare in them, so a test in Node runs the same code.

### When the page talks to the server

| Moment | Sent |
|---|---|
| The link opens, the page shows again | `/tour` |
| The Friends box opens | `/tour` with no code |
| First stroke of each round | `/tour/play`. It tells the server the round has begun, which is what the 10 minutes need |
| Each hole is down | `/tour/play`, with the whole string. The answer is the board |
| The page hides, with strokes the server has not confirmed | `/tour/play` once more, also while another call is under way |
| `left` reaches 0 | `/tour`, and every 30 seconds while the page shows, until the state is `final` |

One call is under way at a time for each tournament. Strokes made meanwhile go with the next one, since it carries everything. With no answer within 3 seconds it goes again: after 5 seconds, 15, and then every 60 while the page is open, and when the line is back. Play never waits for a call.

The send as the page hides is for the last putt and a phone in a pocket. With one message in 17 lost each way and the page closed two seconds after the last putt, 233 of 4,000 finished rounds never reached the board. With that send it was 15.

### On the phone

Each tournament has a key of its own in the browser's storage, `dd-nine-greens-tour:<code>`, with what the last answer said and the string. Two tournaments in two tabs never write the same key. `memory.js` does not change.

**The roll is worked out first. Then the stroke and its sign are written together, before the ball moves.** In two writes, a page that dies between them would leave a ball in the hole and no sign, and after a ninth stroke nobody could read the string. Before the write the page reads the key and checks that the string is the one it is playing from. If another tab has added a stroke, this one does not count, and the page catches up.

**A store that takes nothing**, blocked or full: after a failed write the string in the page is the truth, until a write works again. `memory.js` does the same with its `shared`.

**The one rule for an answer**, in `tour-memory.js`. Mine is the string on the phone now, theirs the one in the answer:

1. **No seat** (`log` is null): keep mine. `why` says what to show. Send again only with a name.
2. **Theirs begins with mine:** the same, or another phone is ahead. Take theirs.
3. **Mine begins with theirs:** I am ahead. If mine has grown since the call went out, send it. If it has not, the server has seen it and said no, so stop. In the 10 minutes and at the end, take theirs and say "Your last holes got there too late."
4. **Neither:** two phones went two ways. Take theirs, and say so.

So the page sends only what the server has not seen. With a rule that just said "send when ahead", a refused string went out 600 times a minute.

**A reload builds the hole from the string.** It rolls the strokes of the hole under way, most often two or three. If the code of the roll has changed since, two cases need care. A stroke that `unpack()` no longer takes leaves the ball where it was. And if the last stroke now ends the hole, its sign is added.

A lost signal, a reload, a crash, a second tab and a second phone all go through these paths and no other.

### The states

```mermaid
stateDiagram-v2
  direction LR
  state "A tournament, worked out on each read" as T {
    [*] --> open: start
    open --> last: 24 hours or That's everyone, a round is half played
    open --> final: 24 hours or That's everyone, none is
    last --> final: the last of them finishes
    last --> final: 10 minutes
  }
  state "A player" as P {
    [*] --> guest: opens the link
    guest --> playing: a name, after hole 1
    playing --> between: nine holes down
    between --> playing: next round
    between --> done: that was the last round
  }
```

Nothing leads out of `final`. That is the promise behind the trophy, and a test holds it.

## 7. What goes wrong, and what happens

| What | What happens |
|---|---|
| The signal drops on hole 4 | Play goes on, this round and the next. Everything goes out when it is back. The board of the others says "thru 3" until then |
| The signal stays away past the end | What got there before the end counts, and the round under way has its 10 minutes. The rest is lost to the board, and the page says so |
| A message arrives twice, or an old one after a new one | The string that is there is as long or longer. Nothing changes |
| The answer gets lost | The page sends again and hears the same |
| The answer to "Make the link" gets lost | The same code goes again. One tournament |
| The page dies while the ball rolls | Stroke and sign were written first. The ball lies where it stopped |
| The last putt, and the phone goes in a pocket | One more send as the page hides. If that is lost too, it goes out when the page opens again |
| Two tabs | The second stroke on one ball does not count. Both show the same hole a moment later |
| One player, two phones with one id | The first string to arrive stands, hole by hole |
| The link opens in Messenger and later in Safari | Two browsers with two memories, so Safari shows a new player and a plain "Play" on the button. After hole 1 the name is taken, and the page says to go on in the app where they started. Moving a seat to another browser is a later step, and the count `tour-name-taken` decides if we need it |
| Two friends called Mike | The second adds an initial |
| 62 people tap join at once, 50 fit | 50 are in, each with a seat of its own |
| Four friends tap "Rematch" | One tournament, four players. The greens are those of the first tap |
| A phone's clock is two days off | Nothing. The page counts down from `left` |
| The phone sleeps past the end | The page asks again when it shows |
| We deploy new code while a tournament is open | An old page goes on: the calls have a version and old ones stay valid. A new page plays old tournaments: the putts are in the row and the greens never change |
| The server is down | The link says so and offers today's nine. A round under way goes on |
| We run out of the free plan for the day | The same, until 00:00 UTC. The daily scores stop too |
| Somebody wipes the browser to play again | They come back as somebody new, and the old name with its holes still stands on the board |
| A player deletes their scores | The name and the strokes go. Anybody below moves up, at the end as well: if it was the winner, the next one is the winner for whoever looks after that. Everyone else keeps what they had |
| The one who started it deletes their scores | It goes on. Nobody can end it early |
| A program sends a made-up card | It can. Only people with the link can do it, the others see the name, and a stroke that does not roll the way the card says shows no ball on a friend's phone |

**Should the server roll the putts again to check a score?** No. A hole takes a cold start 49 ms of CPU and a warm one 9 ms on this machine, and the free plan allows 10 ms a call ([the numbers](MULTIPLAYER_RESEARCH.md#what-we-measured)). It would also make an honest player's score hang on two machines agreeing on a close putt. The strokes are kept, so we can check a card by hand.

## 8. Privacy

Sunny's request is the go-ahead for storing what this needs. [ADR 0008](../../docs/adr/0008-tournaments-keep-every-putt-for-30-days.md) has the decision.

- **Stored:** the name typed, the random player id, and every stroke, for 30 days after the end. Then the job deletes it. Cloudflare's own backups keep it 7 days more.
- **Who sees it:** anyone with the link sees the names and the putts. Nobody sees an id.
- **"Leave my score out"** is about the daily game. Joining a tournament is a choice of its own, and it does not turn the daily scores back on.
- **"Delete my scores"** empties the player's row in every tournament and clears the keys in this browser. The row that stays holds the code, its place in the order of joining and a random word. Nothing in it leads to the player.

These words go live in the same pull request as the first box that asks for a name:

- In the fold "What we keep": "**If you play a tournament,** we keep the name you type and every putt for 30 days after it ends. Anyone with its link sees them."
- In "What we never ask": "no name unless you join a group or a tournament".
- In "Delete my scores": "It takes your name and putts out of every tournament."

## 9. Room on the free plan

Cloudflare's pages, read on 2027-01-02: [100,000 requests a day](https://developers.cloudflare.com/workers/platform/limits/), [5 million rows read and 100,000 written](https://developers.cloudflare.com/d1/platform/pricing/), 10 ms of CPU a call. Since [September 1, 2026](https://developers.cloudflare.com/changelog/post/2026-09-01-d1-free-tier-limit-enforcement/) the database refuses calls past a limit until 00:00 UTC. The limits are for the whole account, so the daily game, the counter and the X relay draw on them too.

Rows as Cloudflare's local database counts them, from a prototype of the SQL above:

| Call | 2 players, read / written | 4 | 8 | 50 |
|---|---|---|---|---|
| Start | 4 / 4 | 4 / 4 | 4 / 4 | 5 / 4 |
| Join with the first hole | 10 / 3 | 18 / 3 | 34 / 3 | 206 / 3 |
| A hole in round 1 | 5 / 1 | 7 / 1 | 11 / 1 | 54 / 1 |
| A hole in round 4, with its three cuts | 8 / 1 | 10 / 1 | 14 / 1 | 57 / 1 |
| The same hole again | 7 / 0 | 9 / 0 | 13 / 0 | 56 / 0 |
| Look at the board | 3 / 0 | 5 / 0 | 9 / 0 | 52 / 0 |
| The list, with one tournament in it | 10 / 0 | 16 / 0 | 28 / 0 | 156 / 0 |
| "Delete my scores", for each tournament | 2 / 2 | 2 / 2 | 2 / 2 | 3 / 2 |
| Size of the answer | 1.0 KB | 1.2 KB | 1.8 KB | 7.3 KB |

The clean-up writes one row for each row it deletes, and reads 4 rows a minute with nothing to do.

Four friends, with eight looks at the board each for four rounds and four for one. The looks are a guess.

| | Requests | Rows written, with the clean-up | Rows read | A day, by requests | By writes |
|---|---|---|---|---|---|
| Four rounds | 193 | 175 | 1,500 | **518** | 521 |
| One round | 57 | 55 | 360 | 1,754 | **1,660** |

**About 500 four-round tournaments for four friends fit in a day, if they had the plan to themselves.** The daily game had 17 finished rounds in its first three days. A seat takes about 650 bytes, so 30 days at that pace take about 40 MB of the 500.

D1 runs one statement at a time. A call took 17 ms from end to end on the local database, median of 36, so 50 calls a second is a safe guess for one database and far past the daily limits.

**A flood.** One address that joins all day, with a new id each time, can use up the writes in about nine hours. `/join` of the groups allows the same today in about fourteen. Then the daily scores stop until 00:00 UTC. Nothing here makes that worse by much, and nothing mends it.

## 10. Tests

The risk here is many phones, a bad line and a clock. Each of these runs on this machine and calls nothing live.

1. **Sunny's case, word for word.** Three players, four rounds: one plays four at once, two plays two, three plays one, two finishes, three finishes. The board and the line after each step, the winner at the 24 hours, and the same board for all three. In Node against the Worker, and in three browsers.
2. **The service against a model.** `workers/scores/test/tour-model.test.mjs` plays random tournaments with one to five players, some with two phones: long stretches with no signal, late strings, names in several alphabets, deletions, "That's everyone", half of the runs crowded into the last 20 minutes, one hole too many. After each call it compares the Worker with a model that shares none of its code: each player a list of strokes, and who beats whom asked pair by pair. It compares the strokes that stand, the state, the names, who holds the cup and how it was won.
3. **Whole phones over a bad line.** `site/nine-greens/tests/tour-phones.test.mjs` runs the page's own files with no screen against the same Worker: messages lost, doubled, late and out of order, tunnels over the end, reloads in the middle of a roll, two tabs, two phones, a store that is blocked or full.
4. **What must always hold:**
   - A stroke that stood never changes.
   - A final board never changes, names included, but for a player who deletes.
   - Nothing of somebody who deleted is left.
   - A friend's hole never shows early.
   - A player with one phone never loses a stroke.
   - Holes of a round the server knew about, sent within the 10 minutes, count.
   - No page calls more than 60 times a minute.
   - Everybody sees one board.
5. **The faults these have to find.** Each breaks one line, and the run has to fail.

   | Planted | Found by |
   |---|---|
   | The string is not cut in the 10 minutes | 2 and 3 |
   | A name changes after the end | 2 |
   | "Delete my scores" deletes the row | 2 |
   | Names compared with `lower()` | 2 |
   | Somebody who left in round 1 blocks "That's everyone" | 2 |
   | A string may be overwritten, or get shorter | 2 |
   | A round begun after the end, a putt after the 10 minutes, a fifth round | 2 |
   | The Worker's clock for the database's | 2 |
   | The page sends whenever it is ahead | 3 |
   | Stroke and sign in two writes | 3 |
   | A full store stops putts from counting | 3 |
   | A new code for each tap on "Rematch" | a test of its own |

6. **Races on Cloudflare's local database**, 20 times each: 62 joins for 50 seats, ten Josés, two phones on one hole, four taps on "Rematch". The file is not named `*.test.mjs`, or the pull request checks would download Wrangler.
7. **The page**, `scripts/design/nine-greens-tour-check.mjs`, with several browsers and the real Worker on SQLite: a friend's first visit, a reload in the middle of a roll, two tabs, the line cut after hole 1 and the whole round and the next one played, answers that come late and out of order, a clock two days off, the 10 minutes, midnight during a round, the trophy once and not twice, twelve players, 390 x 664 and 320 px, by keyboard, with reduced motion.
8. **Old and new.** The page of the last release against the new Worker, and the new page against a Worker without the paths.
9. **The greens never change.** A hash for each file, and 200 strokes with their ends.
10. **After a deploy**, `workers/scores/test/tour-check.mjs https://scores.doglegdata.com`: three programs play Sunny's case against the live service, one call for each round so as to stay under the limit, with the names Test A, B and C. Then they delete themselves. Sunny runs it, as part of the deploy.

Items 1 to 3 and 9 run on each pull request, in `.github/workflows/test.yml`.

**What a prototype of this spec did.** The SQL was cut out of this file. Item 2: 60,000 tournaments in three sets, 7.5 million calls, no fault. Item 3: 60,000 in three sets, 1.7 million calls that arrived and 700,000 messages lost, no fault. Each planted fault was found in each of three tries. Most took fewer than 50 tournaments, and the Worker's clock up to 406. So the test of the plants runs up to 2,000, and stops at the first find.

## 11. What we count

Names only, through `tally("feature", ...)`, which needs no deploy of the counter.

| Name | When |
|---|---|
| `tour-box`, `tour-start`, `tour-send` | The box opened, a link made, something sent to the chat |
| `tour-link` | A link opened by somebody with no seat |
| `tour-join`, `tour-name-taken` | On the board, or the name was gone |
| `tour-round`, `tour-done` | A round finished, all of them finished |
| `tour-final`, `tour-again`, `tour-close` | The trophy seen, "Rematch", "That's everyone" |
| `tour-late`, `tour-other-phone` | Holes that came too late, a string that gave way to another phone's. Both are alarms and should stay near zero |

**The number that says it works:** friends on the board for each tournament started, `tour-join` over `tour-start`. Under 1, people start one and play alone. **The one that says it is fun:** `tour-again` over `tour-final`. Under 30 tournaments, "too few to read".

**What could go down:** rounds of today's nine finished a week, if friends stop playing the daily. Read both on the Monday scoreboard.

## 12. Turning it off

**The way to do it: keep the Worker, take the buttons away.** One line in `tour.js`, `export const OPEN = true`, set to false by a normal pull request:

- "Friends" opens the match alone. No link can be made, and "Rematch" and "Start your own" are gone.
- Links in a chat still open. Open tournaments play on to their end, and their boards show for 30 days.
- "Delete my scores" and the 30 days go on working.

**Do not roll the Worker back while there are seats.** The old one does not know them: "Delete my scores" would leave names and putts there, and nothing would delete them after 30 days. If it has to go back, empty both tables first. Every open tournament ends with that, and its link says "This one is long gone" or "did not load".

```bash
npx wrangler d1 execute dogleg-scores --remote --command "DELETE FROM seats; DELETE FROM tours;"
```

The page `t/` stays for as long as a link may be in a chat.

## 13. Later, and what would bring it on

- **Move my spot to another phone.** When `tour-name-taken` passes one in ten of those who join.
- **The daily group becomes a tournament that renews itself**, when more people start tournaments than groups.
- **Live rows on the board**, with the sockets of the live match, when people sit on the board and reload it.
- **A bigger plan at Cloudflare**, at 250 tournaments a day.

## 14. Not known

- Nobody has played it. Every number here comes from a script, a simulated player or a prototype.
- What iMessage, WhatsApp, Messenger and Instagram each do with the cookie and the storage on a real phone, over a day. WhatsApp is building a browser of its own for iPhones, off unless the player turns it on.
- Safari. No WebKit or Firefox runs here. A browser may also round the last digit of a sine another way. In a simulation that moved a ball by less than a centimeter.
- How long a person takes for nine holes. 10 minutes is our guess with room to spare.
- How fast a call is from a phone to the live database. The check after the deploy prints it.
