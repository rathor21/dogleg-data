# Score service for Nine Greens

Written and tested on 2026-12-29. Not deployed yet.

A Cloudflare Worker with a D1 database at `scores.doglegdata.com`. After a round that counts, the game sends it here and gets back the day's totals. The page turns those into "Better than 62 of 100 players today" and the one-putt count under each hole.

It deploys apart from the site, as the X relay does, so a fault here cannot take a page down. The rules come from [CONTRACT.md](../../analysis/023-nine-greens/CONTRACT.md), "The score service".

## API

`POST /round` takes JSON:

```json
{ "day": "20270115", "mode": "regular", "scores": [1, 2, 1, 2, 2, 1, 2, 4, 1], "code": "k3J9x_Qm2LrT8vWb5NcY1A" }
```

It answers with the totals for that day and mode, up to the last run of the minute job:

```json
{ "rounds": 412, "totals": { "15": 31, "16": 58 }, "one_putts": [201, 55, 240, 90, 77, 130, 61, 8, 215] }
```

`totals` maps a round's putts to the number of rounds. The player's own round joins the totals within about a minute, so the first player of a day gets zeros.

| Status | Meaning |
|---|---|
| 400 | Not a round: bad JSON, a content type other than `application/json`, or a field that breaks a rule |
| 403 | The call did not come from `https://doglegdata.com` or `https://www.doglegdata.com` |
| 404, 405 | Wrong path or method |
| 413 | Body over 1,024 bytes |
| 429 | More than ten calls in a minute from one address |
| 503 | The database failed. The answer gives no detail |

The day must be yesterday, today or tomorrow in UTC. The mode is `regular` or `major`. Each score is 1 to 9. The code is 16 to 64 letters, digits, `-` or `_`.

Any program can fake the origin header, so a made-up score can get in. The game has no names and no prizes, and one bad row moves a rank little.

## What it stores

- The day, the mode, the nine scores and the browser's random code, plus a row number for the order of arrival. The same code stores one round for a day and mode, the first.
- One summary row for each day and mode, with the counts.

## What it does not store

- The caller's internet address. The Worker hands it to the rate limiter as a key and uses it nowhere else.
- Request logs. They hold the address, so `wrangler.jsonc` turns them off. Keep them off: the game page tells players we store none.
- A name, an account, a cookie, a handicap or any extra field in the body.

## Setup (Sunny, once)

Run these from `workers/scores/` on a Mac signed in to Cloudflare. If you are signed out, run `npx wrangler login` first.

1. Create the database.

   ```bash
   npx wrangler d1 create dogleg-scores
   ```

   If it offers to add the database to the config file, answer no.

2. Open `wrangler.jsonc`. Replace `PASTE_THE_DATABASE_ID_HERE` with the `database_id` from step 1. The id is not a secret, so commit the change.

3. Create the tables.

   ```bash
   npx wrangler d1 migrations apply dogleg-scores --remote
   ```

4. Deploy. The first deploy also creates the DNS record and the certificate for `scores.doglegdata.com`.

   ```bash
   npx wrangler deploy
   ```

   If the deploy refuses `ratelimits`, delete that block from `wrangler.jsonc` and deploy again.

5. Check it. This sends one round dated yesterday, which keeps it out of today's ranks.

   ```bash
   curl -i https://scores.doglegdata.com/round -H 'origin: https://doglegdata.com' -H 'content-type: application/json' -d "{\"day\":\"$(date -u -v-1d +%Y%m%d)\",\"mode\":\"regular\",\"scores\":[2,2,2,2,2,2,2,2,2],\"code\":\"setup-check-000000\"}"
   ```

   Before launch, expect a 200 and `{"rounds":0,"totals":{},"one_putts":[0,0,0,0,0,0,0,0,0]}`. Wait for the minute job and send the same line again. Expect `"rounds":1`, which shows that the job runs and that a repeat does not count twice. Cloudflare says a new job can take up to 15 minutes to start.

   A 403 with an HTML page comes from the zone's bot protection, which challenged curl on the X relay's domain. In that case open doglegdata.com in a browser and send the same round with `fetch` from its console. If the browser gets the challenge too, players will as well, and the zone's security settings need a change before the rank line can work.

## Turn it off

```bash
npx wrangler delete
```

This removes the Worker and keeps the database. Deploy again to bring it back. To erase the stored rounds as well, run `npx wrangler d1 delete dogleg-scores`. After that, setup starts over at step 1.

## When it is down

The game plays on. It asks once after the last putt, waits 3 seconds, and leaves out the rank line if no good answer comes. The round still counts in the player's browser. Nothing sends it again later, so that round stays out of the totals.

If the minute job stops, rounds still go in and the totals stand still. The next job adds all the rounds it missed, on days that ended too.

## Room on the free plan

Limits read on 2026-12-29 from Cloudflare's pages for [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/), [D1 limits](https://developers.cloudflare.com/d1/platform/limits/) and [Workers limits](https://developers.cloudflare.com/workers/platform/limits/). Our counts come from Cloudflare's local copy of D1.

| | Uses | Free allowance |
|---|---|---|
| Row writes for a round | 2: the row and its index entry. A repeat writes 0 | 100,000 a day |
| Row writes for a job | 1 for each day and mode with new rounds, plus 1. A job with no new rounds writes 0 | same 100,000 |
| Row reads | 1 for a request, 7 for a job with no new rounds, about 2 more for each new round | 5 million a day |
| Requests | 2 for a round: the browser asks permission first, then sends | 100,000 a day |
| Storage | About 130 bytes a round | 500 MB a database, near 3.8 million rounds |

With both modes busy all day, the job writes 3 rows a minute, or 4,320 a day. That leaves room for 47,840 rounds a day by row writes. The request limit comes next, at 50,000 rounds.

Past a daily limit, calls fail until 00:00 UTC and the rank line drops out. The request allowance covers the whole account, so a flood here could also stop the X relay until then. Nothing deletes old rounds. Before you delete any by hand, read the note in `migrations/0001_rounds.sql`.

## Tests

From the repo root:

```bash
node --test workers/scores/test/*.test.mjs
```

`contract.test.mjs` belongs to the evaluator. `worker.test.mjs` covers what it leaves out. Both run the Worker against SQLite in memory, and no test calls Cloudflare.

## Not verified

- Nothing here has run on Cloudflare. The Worker, the migration and the config ran on Cloudflare's local tools on 2026-12-29.
- Cloudflare's page does not say whether the rate limiter works on the free plan. Without it, or if it fails, the Worker still answers and one address can send as much as it likes, up to the daily limits.
- The limiter counts in each Cloudflare location and is approximate. Players who share one address, such as a clubhouse network, share the ten calls.
- Whether the minute job counts toward the daily requests. If it does, it uses 1,440 of the 100,000.
- Whether the zone's bot protection lets a browser's call through. Step 5 shows it.
