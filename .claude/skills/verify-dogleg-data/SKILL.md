---
name: verify-dogleg-data
description: Drives the Dogleg Data static site (site/) in headless Chrome the way a visitor does and saves proof. Use after changing anything under site/, such as the ball flight lab, aim sandbox, tee shot calculator, fairway-vs-rough page, any other calculator, the Nine Greens putting game or the article pages, or when asked to prove a site change works.
---

# Verify Dogleg Data

The surface is the static site in `site/`: article pages plus interactive tools. Four tools and the Nine Greens game have full recipes. The other 18 tools have one row each: open, change an input, open an old link, and check the phone's first screen. There is no build step, login, database or seed data. `control.mjs` in this folder serves the checkout, owns a Chrome with a throwaway profile, and performs one user action per command.

Run everything from the repo root:

```bash
C=.claude/skills/verify-dogleg-data/control.mjs
$C help
```

`node scripts/org/check.mjs` stays the required check before a PR. `node scripts/design/check-all.mjs` compares every page with its model and checks widths and hover. This skill adds the visitor's path. Other surfaces are out of scope here: `npm run test:relay`, `npm run test:org`, the pytest suites under `analysis/*/tests`, and `eval/lab/run.mjs`, which scores the lab's design.

## Launch

```bash
npm ci        # when node_modules is missing, as in a fresh worktree
$C launch     # or: $C launch --viewport phone
```

Ready is the line `READY run <id> at http://127.0.0.1:<port>`. It prints after the server listens and Chrome answers. Chrome comes from `CHROME_PATH`, `PUPPETEER_EXECUTABLE_PATH`, or the usual install paths.

To check another worktree's site, pass `--site <path to its site/>`.

Each run has its own port, profile and folder, so runs can go side by side. With more than one live, add `--run <id>` to every command. Launch one run per feature to check features in parallel.

## Doctor

```bash
$C doctor
```

Read-only. It checks that the daemon is ours, the home page returns 200, and the bytes match the site folder being served. Exit 1 means do not drive it: run `$C stop`, then launch again. A daemon that never starts leaves its error in `.verify/<run-id>/daemon.log`.

## Drive

Read [the feature map](features/README.md), then follow the file for the feature you changed. The short version:

```bash
$C open /ball-flight/tool.html
$C set --css '#sl-path' --value 3
$C expect --css '#sl-name' --contains Hook
$C click --role button --name 'Copy link'
$C events
```

- `open` waits for the network to go quiet and clears the event log.
- `set` presses arrow keys on sliders, types in steppers and number boxes, picks select options by value or text, and takes `on` or `off` for checkboxes.
- `expect` polls visible text for 10 s and exits 1 on a miss. Use it in place of sleeps. `--on-screen` counts only what fits the window with no scroll.
- `drag` presses on an element, pulls and lets go. `--by 0,120` is in px, `--by 0,22%` is in hundredths of the element's height, and `--shot <n>` takes a picture before the release.
- `clipboard` prints what a copy button copied.
- In a phone run `click` taps and `drag` uses a finger. On desktop both use the mouse.
- `click` takes `--role` and `--name` (exact accessible name) or `--css`. The URL it prints can lag, because the lab rewrites its URL after a short delay. Assert URLs with `expect --url`.

## Play the game

After any change to `site/nine-greens/`, or to `dd.css` or `dd.js` which it loads, play a whole round as a visitor would. Do not stop at a page that loads.

```bash
$C open /nine-greens/
.claude/skills/verify-dogleg-data/play-nine.mjs --shots mouse
```

It pulls, reads the page's words, putts out all nine holes and exits 1 if the page's count or level differs from its own. Play one by mouse, one in a phone run and one with `--with keys`, then the paths in [nine-greens.md](features/nine-greens.md) that the change could touch.

## Evidence

Proof goes to `.verify/<run-id>/evidence/`, which git ignores. `transcript.log` records the commands and their output. Add `$C shot --name <n>` (`--full` for the whole page; it waits for animations to settle, and `--now` skips the wait) and `$C snapshot --name <n>` for the accessibility tree.

A proof needs all of these:

- The visitor's path: page controls, links and URLs. No calls into page JavaScript, no edits to state.
- The state before the action, the action, and the state after it.
- The side effect beside the visible change, such as the URL a slider writes.
- `$C events` with no errors after the last action. It covers page errors, console errors, failed requests and HTTP errors since the last `open`.
- A screenshot you opened and looked at. The range in the ball flight lab is a canvas, so text checks cannot see it.

A failed `expect` is a finding. Report it, and do not loosen the check to get a pass.

## Cleanup

```bash
$C stop
```

This closes the Chrome and server this run started, after checking a token that proves they are ours, and deletes the throwaway profile. The evidence stays. Never kill Chrome or node by name: the user has their own open.

## Limits

- The email signup forms post to the live Buttondown list. The driver's Chrome cannot reach buttondown.com, so check that the form is there and stop short of submitting it anywhere else.
- Cloudflare serves the live site from `wrangler.jsonc`. The local server copies its 404 page and folder redirects. It does not copy Cloudflare's own `.html` redirects, headers or caching, so check those on the deployed site.
- Fonts come from Google. Offline, `events` lists the failed requests and the pages fall back to system fonts.

When the site's features change, update the map with `/pstack:maintain-verification-skill`.
