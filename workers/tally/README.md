# The tally

Counts visits, tool use, game progress, shares and outbound clicks on doglegdata.com. What each count is for: [the analytics plan](../../docs/plans/2026-12-30-analytics-plan.md).

A Cloudflare Worker with a D1 database. It answers `doglegdata.com/tally` and runs in front of the site's Worker on that one path, so a fault here cannot take a page down. `site/assets/js/tally.js` sends the counts. Every page loads it.

## What it stores

One table, `counts`: day, event, page, detail, source, device, country and how many. Each event adds one to its row.

| Event | Means | Detail |
|---|---|---|
| `visit` | First page in a browser tab | Time since this browser's last visit: `first`, `same-day`, `1-day`, `2-7-days`, `8-30-days`, `31-days-up` |
| `month` | This browser's first visit in a calendar month. Add them up for monthly unique browsers | |
| `view` | A page load | The page before it on our site, or nothing |
| `use` | First input or button press on a page. A copy button counts as a share and not a use, and a putt counts under `game` | |
| `game` | A round started, or a hole finished | `regular start`, `regular 1` to `regular 9`, and the same for `major`, `famous`, `practice`, `past`, `again`, `sudden` and `match` |
| `feature` | A button, a fold or a link with an id, on its first use in a page load | Its `data-feature` or its id, such as `walk`, `map` or `trophies` |
| `share` | A press on a copy or share button | `link`, `cite` or the button's id |
| `out` | A click to another site | Its host name |

It never stores an address, a browser name, an id, a handicap, a score or anything a reader typed. Request logs stay off, because they hold the address. The address reaches the rate limiter and goes nowhere else.

## Setup (once)

Done on 2026-12-30, steps 1 to 4. The steps stay here for a rebuild.

Run these from `workers/tally/`, signed in to Cloudflare. Put the Worker live before the site change that sends to it.

1. Create the database, then paste its id into `wrangler.jsonc` and commit it. The id is not a secret.

   ```bash
   npx wrangler d1 create dogleg-tally
   ```

2. Create the table.

   ```bash
   npx wrangler d1 migrations apply dogleg-tally --remote
   ```

3. Store a Cloudflare API token with Account Analytics Read and nothing else.

   ```bash
   npx wrangler secret put ANALYTICS_TOKEN
   ```

4. Deploy, then deploy the relay from `relay/x-post/`, which needs this Worker to exist.

   ```bash
   npx wrangler deploy
   ```

5. Open `https://doglegdata.com/?tally=off` once on each device of ours, so our visits stay out. `?tally=on` undoes it.

## Read it

```bash
node scripts/tally/report.mjs --days 28
```

The publisher's environment attaches the relay token. Elsewhere, set `RELAY_TOKEN`.

The script asks the X relay, and the relay asks this Worker's `reader`, a second entrypoint with no address. Only a Worker with a service binding can call it. It runs the fixed questions in `src/questions.mjs` on this database and on the score service's, and reads Cloudflare's own visit count. It takes no SQL. A change to `src/questions.mjs` shows in the report only after a deploy of this Worker. This way no agent holds a Cloudflare token: "D1 Read" lets a token write, tested on 2026-12-30.

## Add a feature

Do nothing but name it. `tally.js` counts the first press of every button, fold and link with an id in a page load, by its `data-feature` or its id, and the Worker takes any such name without a deploy. In a game, `scripts/org/test/features.test.mjs` fails on a button or a fold with no name. On every page it fails on a name that a script fills in, since an id can hold a group's code. Give those a fixed `data-feature`.

A player who ticked "Leave my score out" in the game is not counted here, on the game or its other pages.

A feature without a button, such as a drag, calls `tally("feature", "its-name")`.

The report shows each feature of the game as a share of the page loads since its first use, and names the ones nobody used.

## Add an event

Add a line to the table of events in `src/worker.mjs` and deploy it. Then import `tally` from `assets/js/dd.js` and call `tally("name", "detail")`. Do not import `tally.js` itself: a blocker that stops that file would stop the page with it. A page that sends an event the Worker does not know loses that event and no other.

## Turn it off

```bash
npx wrangler delete
```

The pages keep working. The database stays until you delete it.

## Tests

```bash
npm run test:tally
```

The browser tests need Playwright with its Chromium, and `openssl`. Neither is in `package.json`. They run the real pages against the Worker on SQLite, because the counter ignores every host but doglegdata.com and every browser a script drives.
