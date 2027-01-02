# Live matches for Nine Greens

Two to eight friends putt on the same greens at the same time, and each putt goes to the others as it is struck. This Worker holds the match while it is open. It does not know who won: every page rolls the same putts and works that out.

**Not deployed.** The first deploy waits for Sunny's go. Until then the game has no live play.

Each match code has one [Durable Object](https://developers.cloudflare.com/durable-objects/), which is one small program in one place that all the players' sockets end in. `src/room.mjs` has the rules and knows nothing of Cloudflare. `src/worker.mjs` has the sockets.

## What it speaks

`GET /ok` answers `{"ok":true,"v":1}`. The page asks it when a player opens live play.

`wss://live.doglegdata.com/match/<code>` is the match. The code is 12 letters and digits from `newCode()` in `site/nine-greens/groups.js`. Frames are JSON text, 512 characters at most.

From a page:

| Frame | Meaning |
|---|---|
| `{t:"hi", v:1, day, key}` | The first frame. `day` is YYYYMMDD. `key` is 16 random letters and digits the page makes for this match alone. It brings the seat back after a drop |
| `{t:"start"}` | Deal a match. Needs two players here. With a match on it does nothing, so two at once make one match |
| `{t:"strike", m, h, p}` | My putt on hole `h`, as six signs from `pack()` in `theirs.js`. The first one stands |
| `{t:"skip", m, h, seat}` | Go on without that seat. Taken once the hole has been open for 20 seconds, or the player gone for 20 |
| `{t:"again", m}` | I want a rematch. Two who want it start the next match |
| `{t:"bye"}` | I am leaving for good. Never sent when a page closes, or a reload would lose the seat |
| `ping` | Answered `pong` without waking the object |

From the server:

| Frame | Meaning |
|---|---|
| `{t:"room", v:1, seat, day, m, seed, state, players, strikes}` | The whole match, as the player in `seat` sees it. Sent after `hi` and after each change but a strike. A frame that came too early or too late gets one back too |
| `{t:"go", m, seed, in}` | The match is dealt, and the first hole opens in `in` milliseconds. A `room` frame follows at once |
| `{t:"strike", m, h, seat, p}` | A putt, to everybody, the one who struck it too |
| `{t:"no", why}` | Go away. The socket then closes with code 4000, and the page must not come back |

- `m` names a match. It only goes up, it is 0 before the first match, and it is a clock number, so a frame from a match that a restart lost never fits a new one.
- `players` holds `{seat, here, in, again}`. `in` means they play in this match. It is fixed when the match is dealt, so somebody who comes late watches and plays the next one.
- `strikes` holds `[seat, hole, signs]`, with `null` for a hole that was skipped.
- `state` is `wait` before the first match and `play` from then on. The page works out when a match is over.
- `why` is `full` (eight seats), `old` (another version), `day` (more than two days off our clock), `bad` (not a frame of ours, or more than 50 in ten seconds) or `moved` (the same key opened the match in another tab).
- The day belongs to the first player to arrive. A friend past midnight is let in and plays that day's greens.

A hole is open until each player with `in` has struck it or been skipped. No strike is taken for any other hole. The last is hole 30, counted from 0.

Before a socket opens the Worker can answer 403 (the page is not ours), 404 (no such path), 426 (not a WebSocket), 429 (more than 60 connections a minute from one address) or 503. A program can fake the origin header. With the code in hand it could take a seat in that match, and there is no prize to win.

## What it stores

**We store nothing.** Nothing goes to disk: no name, no player id, no score, no history. The class has a database because the free plan takes no other kind, and the code never touches it.

An open match is in memory: the day, the seed, the seats with their keys, and the putts. Cloudflare drops the object from memory after 10 quiet seconds and builds it again for the next frame, so each open socket carries a copy of the match. The longest match we allow takes under 8 KB of the [16 KB a socket may carry](https://developers.cloudflare.com/durable-objects/best-practices/websockets/). When the last socket closes, the last copy goes with it.

So a match has an end that players can meet:

- One phone locks or loses its signal: the friend plays on, and the key brings the seat and the putts back.
- Everybody is gone at once: the match may live for up to a minute. After that the same link opens an empty room.
- We deploy, or Cloudflare restarts the object: every socket closes and the match is lost. The pages come back to an empty room. Deploy when few play.

## Request logs

On, like the score service's. By [Cloudflare's page on logs](https://developers.cloudflare.com/workers/observability/logs/workers-logs/), each connection leaves a log with the caller's internet address, the browser and the address asked for, which has the match code in it, for 7 days at most. Each frame leaves one that names the kind of event. We print no frame, so no putt and no key is in them. Nobody has looked at a real log yet: step 6 of the setup does.

The page says so: "Logs" in `site/nine-greens/index.html` and "What our host logs" on the How it works page name the code in the link.

## Setup

**Sunny says go first.** Do these in order on a Mac. Each block is one command. Wrangler may print a notice about a newer tool named `cf`. Skip it.

1. Go to this folder in your copy of the repo.

   ```bash
   cd workers/live
   ```

2. Sign in to Cloudflare. A browser opens. Choose the account that holds doglegdata.com.

   ```bash
   npx wrangler login
   ```

3. Deploy. This also makes the DNS record and the certificate for `live.doglegdata.com`. If it refuses `ratelimits`, delete that block from `wrangler.jsonc` and run it again.

   ```bash
   npx wrangler deploy
   ```

4. Ask if it is up. The certificate can take a few minutes.

   ```bash
   curl -i https://live.doglegdata.com/ok -H 'origin: https://doglegdata.com'
   ```

   Expect a 200, `access-control-allow-origin: https://doglegdata.com` and `{"ok":true,"v":1}`.

5. Play a whole match against it, with two players that are programs. It takes a second and leaves nothing behind. It needs Node 22 or newer.

   ```bash
   node test/check.mjs https://live.doglegdata.com
   ```

   Expect `Good: two players, five holes, a drop and a rematch.`

6. Open the Worker `dogleg-live` in the Cloudflare dashboard, then Logs. Look at one line for a connection and one for a message, and check that neither holds a putt or a key. If one does, set `invocation_logs` to `false` in `wrangler.jsonc` and run step 3 again.

If step 4 or 5 gives a 403 with an HTML page, the zone's bot protection stopped it. Open doglegdata.com in a browser and run `fetch("https://live.doglegdata.com/ok").then(r => r.json()).then(console.log)` in its console. If the browser is stopped too, players will be as well, and the zone's security settings need a change.

## Turn it off

```bash
npx wrangler delete
```

Run it in this folder. Open matches end, `/ok` stops answering, and the page stops offering live play. Nothing else of the game needs this Worker. Step 3 brings it back.

## Room on the free plan

Limits read on 2027-01-02 from Cloudflare's pages for [Workers](https://developers.cloudflare.com/workers/platform/limits/) and [Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/). A match here is five holes and a rematch asked for. Each page asks `/ok` once and connects once.

| A day | Free | Two players | Matches | Eight players | Matches |
|---|---|---|---|---|---|
| Worker requests | 100,000 for the whole account | 4 | **25,000** | 16 | **6,250** |
| Object requests: a connection is 1, a frame a twentieth | 100,000 | 2 connections, 15 frames: 2.75 | 36,363 | 8 and 51: 10.55 | 9,478 |
| Object time, if it sleeps between frames, at 10 ms for each frame, connection and close | 13,000 GB-s | 0.027 | over 480,000 | 0.086 | over 150,000 |
| Object time, if it never slept, for a match of 90 seconds | same 13,000 | 11.5 | 1,128 | 11.5 | 1,128 |

**Worker requests run out first, at 25,000 matches of two a day.** The score service, the counter and the X relay draw on the same 100,000, so the real room is what they leave. A rematch in the same room costs no Worker request.

The last row is why nothing in the object sets a timer: one timer would keep it awake and billed. The 10 ms is Cloudflare's own example and not our count. The match lengths are the design's guess.

Past a limit, connections fail until 00:00 UTC. The page then offers no live play, and the daily game goes on. A flood here could also use up the requests the score service needs.

## How fast it is

From a strike leaving one page to the last friend having it, on the local runtime on 2027-01-02. The machine has 4 cores and was busy with other work. A ping takes the same road and is answered without our code.

| | Count, each run | Median, two runs | 95 of 100 within | Worst |
|---|---|---|---|---|
| Two players, a strike | 496 | 2.7 and 2.6 ms | 9.1 and 7.5 ms | 18 and 19 ms |
| a ping | 496 | 1.6 and 0.8 ms | 13.5 and 6.5 ms | 52 and 52 ms |
| Eight players, a strike | 744 | 4.0 and 3.1 ms | 12.2 and 7.7 ms | 26 and 17 ms |
| a ping | 744 | 0.7 and 0.8 ms | 9.2 and 4.6 ms | 18 and 11 ms |

So the room and the sockets add 1 to 2 ms for one friend and 2 to 3 ms for seven. Our own part, from reading the frame to writing the eight copies, takes 0.03 ms in Node on hole 5 and 0.05 ms on hole 31. Between two homes the road takes longer than either, and nobody has measured it yet. To measure again:

```bash
node workers/live/test/latency.mjs
```

## Tests

From the repo root:

```bash
node --test workers/live/test/room.test.mjs
```

The rules with no server, in under a second. The pull request checks run it.

```bash
node --test workers/live/test/serve.test.mjs
```

The Worker on Cloudflare's local runtime with real WebSockets: two and eight players, a drop in the middle of a hole, a second tab, a flood, and an object thrown out of memory three times. It takes about a minute, needs no account and calls nothing of ours.

To play against it from a page on your machine:

```bash
cd workers/live && npx wrangler dev --port 8799 --var EXTRA_ORIGINS:http://127.0.0.1:8080
```

`EXTRA_ORIGINS` is the address your page is served from, and a list takes commas. The match is then at `ws://127.0.0.1:8799/match/<code>`.

## Not verified

Nothing here has run on Cloudflare itself: not the domain, the real logs, the real time billed, nor a match between two phones. How long a strike takes between two homes depends on how far both are from the object, which Cloudflare puts near the first player to connect.
