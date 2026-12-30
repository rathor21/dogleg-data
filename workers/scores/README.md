# Score service for Nine Greens

Live since 2026-12-30, 04:11 UTC, with Sunny's go-ahead. The database id is in `wrangler.jsonc`. To ship a change, run steps 1, 2 and 6 of the setup.

A Cloudflare Worker with a D1 database at `scores.doglegdata.com`. After a round that counts, the game sends it here. The service keeps one round a day for each player and mode, and answers with the day's totals and that player's past rounds. The page turns them into "Top 5% of players today", the chart of everyone's putts and the player's record.

It deploys apart from the site, as the X relay does, so a fault here cannot take a page down. The rules come from [SPEC_2.md](../../analysis/023-nine-greens/SPEC_2.md), section 3, and [CONTRACT.md](../../analysis/023-nine-greens/CONTRACT.md), "The score service".

## API

Both paths take a JSON `POST` from `https://doglegdata.com` or `https://www.doglegdata.com`, with credentials included.

### `POST /round`

```json
{ "day": "20270115", "mode": "regular", "scores": [1, 2, 1, 2, 2, 1, 2, 4, 1], "player": "k3J9x_Qm2LrT8vWb5NcY1A" }
```

- `day` is yesterday, today or tomorrow in UTC.
- `mode` is `regular` or `major` with nine scores, or `famous` with one. Each score is 1 to 9.
- `player` is the random id the browser made: 16 to 64 letters, digits, `-` or `_`.

```json
{ "rounds": 412, "totals": { "15": 31, "16": 58 }, "one_putts": [201, 55, 240, 90, 77, 130, 61, 8, 215],
  "counted": true, "yours": [1, 2, 1, 2, 2, 1, 2, 4, 1],
  "history": [["20270115", "regular", "121221241"], ["20270114", "famous", "3"]] }
```

- `rounds`, `totals` and `one_putts` cover that day and mode, up to the last run of the minute job. The player's own round joins them within about a minute, so the first player of a day gets zeros. `totals` maps a round's putts to the number of rounds. `one_putts` has one count for each hole, so a famous putt has one.
- `counted` is false when an earlier round stands for that player, day and mode. `yours` is the round that stands. If an answer gets lost and the page sends the same round again, it gets `counted: false` with its own scores in `yours`.
- `history` is the player's newest 400 rounds, newest day first. Within a day the order is regular, major, famous.

### `POST /forget`

`{ "player": "..." }` deletes that player's rows, clears the cookie and answers `{ "forgotten": 12 }`.

The day's totals keep the count. That holds for a round the minute job has not read yet: it waits in a queue with no player id, and the job counts it once. So the totals come out the same whichever ran first. A player who deletes their scores and then plays the same day again is a new player to the service, and both rounds are in that day's totals.

### The cookie

`/round` answers with a cookie, `__Host-player`, that holds the player's id. It lasts 400 days and each round renews it. Page scripts cannot read it, and the browser sends it to this host only. It is there because Safari can clear a page's own storage after seven days without a visit. When the cookie and the body name different players, the cookie wins. A damaged cookie counts as none.

The id works like a password: whoever holds it can read or delete that player's rounds. It goes back to its own browser in the cookie, and no answer or error repeats it.

### Errors

| Status | Meaning |
|---|---|
| 400 | Bad JSON, a content type other than `application/json`, a field that breaks a rule, or no good player id in the cookie or the body |
| 403 | The call came from another site |
| 404, 405 | Wrong path or method |
| 413 | Body over 1,024 bytes |
| 429 | More than ten calls in a minute from one address |
| 503 | The database failed. The answer gives no detail |

Any program can fake the origin header, so a made-up score can get in. The game has no names and no prizes, and one bad row moves a rank little.

## What it stores

- One row for each player, day and mode: the random player id, the day, the mode and the scores. **The id joins a player's days**, so the rows show how one browser scored over time. They do not say who it was.
- A queue of rounds the minute job has yet to count: the day, the mode and the scores. The job empties it.
- One summary row for each day and mode, with the counts.

"Delete my scores" removes the player's rows from the live database at once. Cloudflare keeps a copy of the past 7 days on the free plan, or 30 on the paid one, for repairs, and [it cannot be turned off](https://developers.cloudflare.com/d1/reference/time-travel/). The call to `/forget` leaves a log like any other, see below.

## What it does not store

- A name, an email, an account or a handicap. The Worker ignores any extra field in the body.
- The caller's internet address, in the database. The Worker hands it to the rate limiter as a key and uses it nowhere else. Cloudflare's request logs do hold it, see below.

## Request logs

On since 2026-12-30: Sunny turned them on in the dashboard, and `wrangler.jsonc` matches. Each call leaves a log with the caller's internet address and browser, for [7 days at most](https://developers.cloudflare.com/workers/observability/logs/workers-logs/). Cloudflare hides the cookie and leaves out the body, so a log holds no player id and no score. The game page tells players this. If you turn the logs off, change the page too.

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

## Turn it off

```bash
npx wrangler delete
```

This removes the Worker and keeps the database. Deploy again to bring it back. To erase the stored rounds as well, run `npx wrangler d1 delete dogleg-scores`. After that, setup starts over at step 3.

## When it is down

The game plays on. It asks once after the last putt, waits 3 seconds, and leaves out the rank line if no good answer comes. The round still counts in the player's browser. The page sends it again until one good answer comes, in the same visit or a later one. It sends today's rounds and yesterday's, since the service takes yesterday. A player who stays away longer than that keeps the round in the browser only.

The page also sends today's finished round once more each time the player opens its card, to bring the rank up to date. The service answers with `counted: false` and adds nothing.

If the minute job stops, rounds still go in and the totals stand still. The next job adds all the rounds it missed, on days that ended too.

## Room on the free plan

Limits read on 2026-12-30 from Cloudflare's pages for [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/), [D1 limits](https://developers.cloudflare.com/d1/platform/limits/) and [Workers limits](https://developers.cloudflare.com/workers/platform/limits/). Our counts come from Cloudflare's local copy of D1.

| | Uses | Free allowance |
|---|---|---|
| Row writes for a round | 3: stored, queued, taken off the queue. A repeat writes 0 | 100,000 a day |
| Row writes for a job | 1 for each day and mode with new rounds. A job with no new rounds writes 0 | same 100,000 |
| Row reads for a round | 2, plus 1 for each round in the history it sends back | 5 million a day |
| Row reads for a job | 3 with no new rounds, or about 3 for each new round | same 5 million |
| Requests | 2 for a round: the browser asks permission first, then sends | 100,000 a day |
| Storage | About 62 bytes a round | 500 MB a database, near 8 million rounds |

A forget writes 1 row and reads about 3 for each round it deletes.

**Writes run out first, near 30,000 rounds a day.** With three modes busy on two dates at once, the job writes 6 rows a minute, or 8,640 a day. The other 91,360 writes hold 30,453 rounds at 3 each. The request limit comes later, at 50,000 rounds. At 30,000 rounds a day the storage lasts about 9 months. At 1,000 a day it lasts 22 years.

**400 rounds of history fits.** A round reads about 5 rows plus the player's history, and empty jobs read at most 4,320 rows a day.

| Average history sent back | Rounds a day before reads run out |
|---|---|
| 30 | 142,733 |
| 150 | 32,230 |
| 400, every player full | 12,334 |

So reads run out before writes only when the average player has more than about 159 rounds. A player who plays all three modes each day takes 134 days to reach 400. If the average ever passes 150 and the game is near 30,000 rounds a day, set `HISTORY` in `src/worker.mjs` to 150, or move to the paid plan, which has no daily limit.

Past a daily limit, calls fail until 00:00 UTC. The rank line drops out, and rounds finished in that time never reach the database. The request allowance covers the whole account, so a flood here could also stop the X relay until then.

Nothing deletes old rounds. You can delete any rows from `rounds` by hand, the newest too, and the totals stay right. Leave `pending` alone: its rows are not counted yet.

## Why a queue

The first draft gave each round a number and kept a mark at the last one counted. SQLite gives a deleted top number out again, so a forget could make the job skip the next player's round. Now a round waits in `pending` until the job counts it, and the job empties the queue in the same transaction. There is no number to reuse. It costs one more row write a round, and it lets the queue hold no player id.

## Tests

From the repo root:

```bash
node --test workers/scores/test/*.test.mjs
```

`contract.test.mjs` belongs to the evaluator. `worker.test.mjs` covers what it leaves out. Both run the Worker against SQLite in memory, and no test calls Cloudflare.

## Checked on the live service

On 2026-12-30, from curl and from Chromium on doglegdata.com: the first round stands and a second is refused, the cookie wins over the body and lasts 400 days, another origin gets a 403, the minute job counted the test round once, and `/forget` removed the test player. The first job ran within 9 minutes of the deploy. One test round of 18 putts stays in the totals of 2026-12-29, a day before the game's calendar starts.

## Not verified

- Whether Safari keeps the cookie for 400 days. It [cuts a cookie to 7 days](https://webkit.org/tracking-prevention/) when it decides that a subdomain belongs to another company, and it judges by DNS names and internet addresses. Both hosts are on Cloudflare in one zone, so it should not. Check on an iPhone. Each round renews the cookie either way.
- Cloudflare's page does not say whether the rate limiter works on the free plan. Without it, or if it fails, the Worker still answers and one address can send as much as it likes, up to the daily limits.
- The limiter counts in each Cloudflare location and is approximate. Players who share one address, such as a clubhouse network, share the ten calls.
- Whether the minute job counts toward the daily requests. If it does, it uses 1,440 of the 100,000.
