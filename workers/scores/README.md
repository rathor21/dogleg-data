# Score service for Nine Greens

Live since 2026-12-30, 04:11 UTC, with Sunny's go-ahead. The database id is in `wrangler.jsonc`. To ship a change, run steps 1, 2 and 6 of the setup. When the change has a new file in `migrations/`, run step 5 before step 6.

**Groups are built and not live yet.** [Ship the groups](#ship-the-groups) has the two commands.

A Cloudflare Worker with a D1 database at `scores.doglegdata.com`. After a round that counts, the game sends it here. The service keeps one round a day for each player and mode, and answers with the day's totals and that player's past rounds. The page turns them into "Top 5% of players today", the chart of everyone's putts and the player's record.

It also runs the groups in which friends play each other. A group is a code in a link. Whoever has the link can put a name in the group, and its members see each other's regular nines.

It deploys apart from the site, as the X relay does, so a fault here cannot take a page down. The rules come from [SPEC_2.md](../../analysis/023-nine-greens/SPEC_2.md), section 3, and [CONTRACT.md](../../analysis/023-nine-greens/CONTRACT.md), "The score service". The rules of the groups come from [SPEC_3.md](../../analysis/023-nine-greens/SPEC_3.md), and [ADR 0006](../../docs/adr/0006-group-names.md) says why they store a name.

The service also keeps what the page worked out about the round: its level, its misses, its time and each first putt. We use that to tune the scoring and to find what is worth a post or a page. `GET /stats` gives it back as totals over many players.

## API

Every path but `/stats` takes a JSON `POST` from `https://doglegdata.com` or `https://www.doglegdata.com`, with credentials included. The three group paths also take the same JSON as `text/plain`: a browser sends that without asking permission first, which saves a request and a round trip each time. The origin check still turns other sites away.

### `POST /round`

```json
{ "day": "20270115", "mode": "regular", "scores": [1, 2, 1, 2, 2, 1, 2, 4, 1], "player": "k3J9x_Qm2LrT8vWb5NcY1A" }
```

- `day` is yesterday, today or tomorrow in UTC.
- `mode` is `regular` or `major` with nine scores, or `famous` with one. Each score is 1 to 9.
- `player` is the random id the browser made: 16 to 64 letters, digits, `-` or `_`.
- `extra` is optional, and the answer is the same with it or without it:

```json
"extra": { "rules": 2, "level": 8, "miss_ft": 1.94, "secs": 212,
  "detail": [[8, 0, 0, 1, null, null], [14, 1.24, 2.46, 0, -0.28, 19.45], ...] }
```

| Field | Holds | Limits |
|---|---|---|
| `rules` | Key of the row in `RULES`, `site/nine-greens/greens.js`. Needed, or nothing in `extra` is kept | 1 to 99 |
| `level` | The level the page showed. 31 is past 30. Null for a famous putt | -10 to 31 |
| `miss_ft` | How far from the hole the first putts that missed stopped, on average, as the level counts it. Null when none missed | 0 to 999 |
| `secs` | From the first stroke to the last, breaks and all. Null when the page does not know | 0 to 86,400 |
| `detail` | One entry a hole, about its first putt: length in feet, feet past the hole (minus is short), feet right of it (minus is left), 1 if holed, pace, aim | Length 1 to 200, the rest within 999 |

Pace is how many feet the pull was past the one that goes in, minus when it was less. Aim is how many inches the line had to move at the hole, plus to the left, and 0 when it was good. Both are null for a holed putt and when the page found no line that goes in. Aim is null too when it was more than 45 degrees off.

One bad value drops all of `extra`, and the round is stored without it. When a round is already stored with no extras, a repeat with the same scores fills them in. Extras that are there never change. The page keeps its whole body under 1,000 bytes, and a test holds it to that.

```json
{ "rounds": 412, "totals": { "15": 31, "16": 58 }, "one_putts": [201, 55, 240, 90, 77, 130, 61, 8, 215],
  "counted": true, "yours": [1, 2, 1, 2, 2, 1, 2, 4, 1],
  "history": [["20270115", "regular", "121221241"], ["20270114", "famous", "3"]],
  "groups": ["k3j9xqm2lrt8"] }
```

- `rounds`, `totals` and `one_putts` cover that day and mode, up to the last run of the minute job. The player's own round joins them within about a minute, so the first player of a day gets zeros. `totals` maps a round's putts to the number of rounds. `one_putts` has one count for each hole, so a famous putt has one.
- `counted` is false when an earlier round stands for that player, day and mode. `yours` is the round that stands. If an answer gets lost and the page sends the same round again, it gets `counted: false` with its own scores in `yours`.
- `history` is the player's newest 400 rounds, newest day first. Within a day the order is regular, major, famous.
- `groups` has the codes of the player's groups, in order. It is empty for a player in none. The page offers groups only when this key is there.

### `POST /groups`, `/join` and `/leave`

| Path | Body | Does |
|---|---|---|
| `/groups` | `{ "day", "player"?, "code"? }` | Reads the caller's groups, and the one in `code` if they are not in it |
| `/join` | `{ "day", "player", "code", "name" }` | Puts the caller in a group, or changes their name there. The first to join a code starts the group |
| `/leave` | `{ "day", "player", "code" }` | Takes the caller out of a group |

- `day` and `player` follow the rules of `/round`.
- `code` is exactly 12 small letters and digits. The page makes it.
- `name` is 1 to 16 characters: letters, marks and digits of any script, spaces, periods, hyphens and the two apostrophes, `'` and `’`. One of them has to be a letter or a digit. The service takes the spaces off the ends and turns a run of spaces into one. It stores the name in Unicode's NFC form and counts code points. Anything else gets a 400, and so does a character that prints nothing.

All three give the same answer:

```json
{ "groups": [{ "code": "k3j9xqm2lrt8", "joined": true, "members": [
  { "name": "Sunny", "you": true, "cards": { "20270115": "121221241", "20270114": "222221221" } },
  { "name": "Mike", "you": false, "cards": {} }] }] }
```

- `cards` holds the member's regular nines of `day` and the 7 days before it. A round from before the day they joined never shows. A replay changes nothing. The cards sit in the member's row in `members`, and only the transaction that stores a round changes them.
- Members stand in the order they joined. The caller's groups stand in the order of their codes. The group in `code` comes last when the caller is not in it, and has no members when nobody is. After `/leave` that is the group they left.
- A group holds 100 members, and a player can be in 10 groups. A join past either cap is no error. It answers `joined: false` and stores nothing. A member of a full group can still change their name.
- Joining twice is the same as joining once, and the day they joined does not move. Somebody who leaves and comes back joins anew, on that day and at the end of the list.
- Somebody who opened a link and has never played has no id. `/groups` answers them with the group in `code` alone, and makes no id. A player id that is there and breaks the rule still gets a 400.

Anyone with the link can read the board and join it, and nobody can remove another member. A group with a stranger in it starts again with a new link.

### `POST /forget`

`{ "player": "..." }` deletes that player's rounds, takes them and their name out of every group, clears the cookie and answers `{ "forgotten": 12 }`. The number counts rounds only. All of it goes in one transaction, or none.

The day's totals keep the count. That holds for a round the minute job has not read yet: it waits in a queue with no player id, and the job counts it once. So the totals come out the same whichever ran first. A player who deletes their scores and then plays the same day again is a new player to the service, and both rounds are in that day's totals.

### `GET /stats`

Public, for any site or program, and the same for everyone. It holds totals and averages, with no id and no single round.

```json
{ "made": "2027-02-01T10:00:12.000Z",
  "groups": [{ "mode": "regular", "rules": 2, "rounds": 412, "players": 120,
    "putts": { "15": 31, "16": 58 }, "levels": { "-3": 4, "8": 22, "31": 9 }, "miss_ft": { "1": 80, "1.5": 140 },
    "average_miss_ft": 1.62, "one_putt_rate": 0.31, "three_putt_rate": 0.042,
    "lengths": [{ "ft": 4, "rounds": 405, "players": 118, "misses": 71, "average_putts": 1.18, "one_putt_rate": 0.825,
      "three_putt_rate": 0.002, "leave_ft": 1.3, "short_rate": 0.21 }] }],
  "left_out": { "groups": 2, "rounds": 15, "lengths": 3 } }
```

- There is one group for each mode and `rules`. Rounds stored without extras have `rules: null`.
- `putts`, `levels` and `miss_ft` map a value to its number of rounds. `miss_ft` goes in steps of half a foot, by the low end. Rates are shares of holes, 0 to 1.
- `lengths` has one row for each length of first putt. `leave_ft` and `short_rate` are about the misses: how far they stopped, and the share that stopped short of the hole. The rest ran past it. Both are null under 20 misses or 10 players who missed, and so is the average miss of a group.
- A group or a length with fewer than 20 rounds or 10 players stays out. `left_out` counts them: the small groups with their rounds, and the small lengths inside the groups that are shown.
- The minute job works it out once an hour at most and keeps it as one row. Each call reads that row. A browser may keep the answer for 15 minutes. Before the first run `made` is null.

`node scripts/scores/report.mjs` turns it into a short report: how rounds spread over the levels, whether the scale is off, which lengths cost the most putts, and facts worth a post.

### The cookie

`/round` and `/join` answer with a cookie, `__Host-player`, that holds the player's id. It lasts 400 days and each of the two calls renews it. `/groups` and `/leave` read it and set none. Page scripts cannot read it, and the browser sends it to this host only. It is there because Safari can clear a page's own storage after seven days without a visit. When the cookie and the body name different players, the cookie wins. A damaged cookie counts as none.

The id works like a password: whoever holds it can read or delete that player's rounds, and join or leave a group as them. It goes back to its own browser in the cookie, and no answer or error repeats it. A group's answer marks the caller's own row with `you` and says nothing about the ids of the others.

### Errors

| Status | Meaning |
|---|---|
| 400 | Bad JSON, a content type other than `application/json`, a field that breaks a rule, or no good player id in the cookie or the body. `/groups` does without an id |
| 403 | The call came from another site |
| 404, 405 | Wrong path or method. `/stats` takes only `GET` |
| 413 | Body over 1,024 bytes |
| 429 | Too many calls in a minute from one address: more than 10 to `/round` and `/forget` together, or more than 60 to the three group paths together. The two counts are apart |
| 503 | The database failed. The answer gives no detail |

Any program can fake the origin header, so a made-up score can get in. The game has no prizes, and one bad row moves a rank little. In a group it can win a day. Only somebody with the link can do that, and the others see the name they gave.

## What it stores

- One row for each player, day and mode: the random player id, the day, the mode, the scores and the extras above, which are null for a round stored before migration 0002. **The id joins a player's days**, so the rows show how one browser scored over time. For a player in no group they do not say who it was.
- One row for each member of each group: the code, the random player id, the name they typed, the day they joined, their place in the order, and their regular nines of the last 10 days at most, which repeat what is in `rounds`. **This is the one thing here that a person types.** The id in this row is the one on their rounds, so the database ties a member's name to all their scores. An answer shows only the cards above.
- A queue of rounds the minute job has yet to count: the day, the mode and the scores. The job empties it.
- One summary row for each day and mode, with the counts.
- One row with the answer to `/stats`.

Leaving a group deletes the name from that group. "Delete my scores" removes the player's rounds from the live database at once, extras and all, and their name from every group. `/stats` drops them the next time it is worked out. Cloudflare keeps a copy of the past 7 days on the free plan, or 30 on the paid one, for repairs, and [it cannot be turned off](https://developers.cloudflare.com/d1/reference/time-travel/). The call to `/forget` leaves a log like any other, see below.

## What it does not store

- An email, an account or a handicap. The Worker ignores any field not named above.
- A name, for a player in no group.
- A list of groups that anybody can read or search. An answer shows the caller's own groups and the one whose code they sent.
- The caller's internet address, in the database. The Worker hands it to the rate limiter as a key and uses it nowhere else. Cloudflare's request logs do hold it, see below.

## Request logs

On since 2026-12-30: Sunny turned them on in the dashboard, and `wrangler.jsonc` matches. Each call leaves a log with the caller's internet address and browser, for [7 days at most](https://developers.cloudflare.com/workers/observability/logs/workers-logs/). Cloudflare hides the cookie and leaves out the body, so a log holds no player id, no score, no name and no group code. The game page tells players this. If you turn the logs off, change the page too.

## If you move to a paid plan

Read on 2026-12-30. Change these on the same day, since the game page makes a promise about both:

| What | Free plan | Paid plan | Change |
|---|---|---|---|
| [Backup copies](https://developers.cloudflare.com/d1/reference/time-travel/) | 7 days | 30 days | In `site/nine-greens/index.html`, under "Delete my scores", the sentence that says the logs and the backup copies run out within 7 days. Write: "The logs run out within 7 days, and the backup copies within 30." |
| [Request logs](https://developers.cloudflare.com/observability/pricing/) | 7 days | 7 days | Nothing, while the setting stays at 7. Cloudflare plans to add a setting for 30, 90 or 365 days. If you pick one, change "7 days" under "What our host logs" too |

Then correct the two day counts in this file, under "What it stores" and "Request logs". The limits under "Room on the free plan" no longer hold.

## Setup (done on 2026-12-30, kept for a rebuild)

The first deploy went through the Cloudflare API and not Wrangler. The table Wrangler uses to track migrations was filled in too, so step 5 finds nothing left to apply.

Do these in order on a Mac. Each block is one command. Wrangler may print a notice about a newer tool named `cf`. Skip it.

1. Go to this folder in your copy of the repo.

   ```bash
   cd workers/scores
   ```

2. Sign in to Cloudflare. A browser opens. Choose the account that holds doglegdata.com.

   ```bash
   npx wrangler login
   ```

3. Create the database. If it offers to add the database to the config file, answer no.

   ```bash
   npx wrangler d1 create dogleg-scores
   ```

4. Copy the `database_id` it printed. Open the config file and paste the id over the old `database_id`. Save it. The id is not a secret, so commit the change.

   ```bash
   open -e wrangler.jsonc
   ```

5. Create the tables. Answer yes.

   ```bash
   npx wrangler d1 migrations apply dogleg-scores --remote
   ```

6. Deploy. This also creates the DNS record and the certificate for `scores.doglegdata.com`. If it refuses `ratelimits`, delete that block from `wrangler.jsonc` and run it again.

   ```bash
   npx wrangler deploy
   ```

7. Send a test round. It is dated yesterday, which keeps it out of today's ranks.

   ```bash
   curl -i https://scores.doglegdata.com/round -H 'origin: https://doglegdata.com' -H 'content-type: application/json' -d "{\"day\":\"$(date -u -v-1d +%Y%m%d)\",\"mode\":\"regular\",\"scores\":[2,2,2,2,2,2,2,2,2],\"player\":\"setup-check-000000\"}"
   ```

   Expect a 200, a `set-cookie` line, `"rounds":0` and `"counted":true`.

8. Wait two minutes and run step 7 again. Expect `"rounds":1` and `"counted":false`. That shows the minute job runs and a repeat does not count twice. Cloudflare says a new job can take up to 15 minutes to start, so wait and try again if `rounds` is still 0.

9. Delete the test player.

   ```bash
   curl -i https://scores.doglegdata.com/forget -H 'origin: https://doglegdata.com' -H 'content-type: application/json' -d '{"player":"setup-check-000000"}'
   ```

   Expect `{"forgotten":1}`. One test round stays in yesterday's totals.

If step 7 gives a 403 with an HTML page, the zone's bot protection stopped curl, as it did on the X relay's domain. Open doglegdata.com in a browser and send the same round with `fetch` from its console. If the browser gets the challenge too, players will as well, and the zone's security settings need a change before scores can work.

### Ship the groups

Not done yet. Do steps 1 and 2 of the setup above, then these two, in this order.

1. Create the table. It should list `0003_groups.sql` and nothing else. Answer yes.

   ```bash
   npx wrangler d1 migrations apply dogleg-scores --remote
   ```

   If it lists `0002_details.sql` too and stops with "duplicate column name", nothing has changed. The columns are there and only Wrangler's list lacks them. Put the file on the list, then run step 1 again.

   ```bash
   npx wrangler d1 execute dogleg-scores --remote --command "INSERT INTO d1_migrations (name) VALUES ('0002_details.sql')"
   ```

2. Deploy.

   ```bash
   npx wrangler deploy
   ```

The order matters. The Worker that runs now takes no notice of the new table. The new Worker without the table answers 503 to every round.

The page goes on without this change. Until the service lists `groups` in its answer to a round, the page offers no groups and the game is what it was. So the page can go live first.

To check, ask for the groups of nobody. It stores nothing.

```bash
curl -s https://scores.doglegdata.com/groups -H 'origin: https://doglegdata.com' -H 'content-type: application/json' -d "{\"day\":\"$(date -u +%Y%m%d)\"}"
```

Expect `{"groups":[]}`.

## Turn it off

```bash
npx wrangler delete
```

This removes the Worker and keeps the database. Deploy again to bring it back. To erase the stored rounds and names as well, run `npx wrangler d1 delete dogleg-scores`. After that, setup starts over at step 3.

## When it is down

The game plays on. It asks once after the last putt, waits 3 seconds, and leaves out the rank line if no good answer comes. The round still counts in the player's browser. The page sends it again until one good answer comes, in the same visit or a later one. It sends today's rounds and yesterday's, since the service takes yesterday. A player who stays away longer than that keeps the round in the browser only.

The page also sends today's finished round once more each time the player opens its card, to bring the rank up to date. The service answers with `counted: false` and adds nothing.

A group's board needs the service each time it shows. With no answer a member reads that the board did not load, and the group is still there the next time.

If the minute job stops, rounds still go in and the totals stand still. The next job adds all the rounds it missed, on days that ended too.

## Room on the free plan

Limits read on 2026-12-30 from Cloudflare's pages for [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/), [D1 limits](https://developers.cloudflare.com/d1/platform/limits/) and [Workers limits](https://developers.cloudflare.com/workers/platform/limits/). Our counts come from Cloudflare's local copy of D1, the ones for groups on 2027-01-01.

| | Uses | Free allowance |
|---|---|---|
| Row writes for a round | 3: stored, queued, taken off the queue. A repeat writes 0, or 1 when it fills in extras. One more for each group the player is in | 100,000 a day |
| Row writes for `/stats` | 2 each time it is worked out, 48 a day at most | same 100,000 |
| Row writes for a group | 2 to join, 1 to change a name, 1 to leave, 0 to join again or to read | same 100,000 |
| Row writes for a job | 1 for each day and mode with new rounds. A job with no new rounds writes 0 | same 100,000 |
| Row reads for a round | 3, plus 1 for each round in the history it sends back and 1 for each of the player's groups | 5 million a day |
| Row reads for a group's board | 1 for each member, and 1 for each of the caller's groups. Two members read 3, eight read 9, 30 read 32 and 100 read 102 | same 5 million |
| Row reads to join | The board, and about 1 for each member there and each group the player is in | same 5 million |
| Row reads for a job | 3 with no new rounds, or about 3 for each new round. 2 more to see whether `/stats` is due | same 5 million |
| Row reads to work out `/stats` | About 26 for each round stored. Past 2,666 rounds it waits longer than an hour, which keeps it under 1.92 million a day | same 5 million |
| Row reads for `GET /stats` | 1 | same 5 million |
| Requests | 2 for a round: the browser asks permission first, then sends. 1 for a board | 100,000 a day |
| Storage | About 395 bytes a round, 70 without extras. About 115 for each member of each group, from SQLite in memory | 500 MB a database, near 1.27 million rounds |

A forget writes 1 row and reads about 3 for each round it deletes, and writes and reads 1 for each group.

**With no groups, writes run out first, near 30,000 rounds a day.** With three modes busy on two dates at once, the job writes 6 rows a minute, or 8,640 a day. `/stats` writes 48. The other 91,312 writes hold 30,437 rounds at 3 each. The request limit comes later, at 50,000 rounds. At 30,000 rounds a day the storage lasts about 6 weeks. At 1,000 a day it lasts about 3.5 years.

**`/stats` gets older as rounds add up.** With 10,000 rounds stored it is worked out about every 4 hours, and with 100,000 about every 38.

**400 rounds of history fits.** A round reads about 6 rows plus the player's history. Empty jobs read at most 7,200 rows a day, and `/stats` at most 1.92 million.

| Average history sent back | Rounds a day before reads run out |
|---|---|
| 30 | 85,355 |
| 150 | 19,697 |
| 400, every player full | 7,568 |

So with no groups, reads run out before writes only when the average player has more than about 94 rounds. A player who plays all three modes each day takes 134 days to reach 400. If the average ever passes 90 and the game is near 30,000 rounds a day, set `HISTORY` in `src/worker.mjs` to 90, or move to the paid plan, which has no daily limit.

**With groups, about 20,000 rounds a day fit.** Say each player has 30 rounds of history and is in one group, and the page reads the board three times for each round. The three is a guess, since no group has played yet. `node scripts/scores/rows.mjs` sends real requests to this Worker on Cloudflare's local D1 and counts:

| Members | Reads for a board | Rounds a day by reads | By writes | By requests |
|---|---|---|---|---|
| no group | 0 | 85,355 | 30,437 | 50,000 |
| 2 | 3 | 55,869 | 22,828 | 20,000 |
| 8 | 9 | 42,093 | 22,828 | 20,000 |
| 30 | 32 | 21,338 | 22,828 | 20,000 |
| 100 | 102 | 8,680 | 22,828 | 20,000 |

The first version read each card from `rounds` on every look. A board of eight cost up to 219 reads and one of 30 up to 815. A card in the member's row costs one write when the round is stored, and then every look is one row a member. The next gain is in `/round`: its queue takes 2 of the 4 writes, and its answer could carry the board and save a request.

**The limit for groups does not stop a flood.** One address may call 60 times a minute. At 102 reads for a full group, that spends the day's 5 million reads in about 14 hours.

Past a daily limit, calls fail until 00:00 UTC. The rank line drops out, and rounds finished in that time never reach the database. The request allowance covers the whole account, so a flood here could also stop the X relay until then.

Nothing deletes old rounds or quiet groups. You can delete any rows from `rounds` by hand, the newest too, and the totals stay right. A group's board keeps its own copy of the last days, in `members.cards`. You can delete rows from `members` by hand too. Leave `pending` alone: its rows are not counted yet.

## Why a queue

The first draft gave each round a number and kept a mark at the last one counted. SQLite gives a deleted top number out again, so a forget could make the job skip the next player's round. Now a round waits in `pending` until the job counts it, and the job empties the queue in the same transaction. There is no number to reuse. It costs one more row write a round, and it lets the queue hold no player id.

## Tests

From the repo root:

```bash
node --test workers/scores/test/*.test.mjs
```

`contract.test.mjs` belongs to the evaluator. `worker.test.mjs` covers what it leaves out, and checks that the Worker takes the longest body the page can send. `groups.test.mjs` covers the groups. All three run the Worker against SQLite in memory, and no test calls Cloudflare.

## Checked on the live service

On 2026-12-30, from curl and from Chromium on doglegdata.com: the first round stands and a second is refused, the cookie wins over the body and lasts 400 days, another origin gets a 403, the minute job counted the test round once, and `/forget` removed the test player. The first job ran within 9 minutes of the deploy. One test round of 18 putts stays in the totals of 2026-12-29, a day before the game's calendar starts.

The groups have run on Cloudflare's local runtime and not on the live service. There, on 2027-01-01, Wrangler applied the migration, two players joined and left a group, a name in Hindi came back whole, and the limit stopped the 61st group call in a minute while `/round` still answered.

## Not verified

- Whether Safari keeps the cookie for 400 days. It [cuts a cookie to 7 days](https://webkit.org/tracking-prevention/) when it decides that a subdomain belongs to another company, and it judges by DNS names and internet addresses. Both hosts are on Cloudflare in one zone, so it should not. Check on an iPhone. Each round and each join renews the cookie either way.
- Cloudflare's page does not say whether the rate limiter works on the free plan. Without it, or if it fails, the Worker still answers and one address can send as much as it likes, up to the daily limits.
- The limiter counts in each Cloudflare location and is approximate. Players who share one address, such as a clubhouse network, share the ten calls, and the 60 for groups.
- Whether the live database counts the group reads as the local copy does.
- Whether the minute job counts toward the daily requests. If it does, it uses 1,440 of the 100,000.
