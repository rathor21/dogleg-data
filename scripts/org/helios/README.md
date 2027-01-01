# HELIOS

A full-screen show of the Dogleg Data agent org at work. Internal: it is not part of `site/` and never deploys.

Open `helios.html` in Chrome, click once, and it goes full screen with sound. Everything on it comes from the org's own records on GitHub: the usage ledger (issue 69), merged pull requests, the post log (issue 70) and the tools page. Between live runs it replays that history at speed and says so on the screen.

Keys: `Space` surge, `1` `2` `3` agents, `0` overview, `T` transform, `B` briefing, `G` greet guests, `M` mute, `H` panels, `F` full screen, `N` the New Year's moment. On December 31 it counts down and turns the year by itself.

The copy opened from disk links to GitHub and shows new runs as they land. A copy served as a claude.ai artifact cannot reach GitHub, so it replays the snapshot built into it.

## Files

| File | Job |
|---|---|
| `helios.html` | The built page, one file. Do not edit it. |
| `src/index.html`, `src/style.css` | Page shell and look |
| `src/scene.js` | The 3D core, the agents and the pulses (three.js) |
| `src/hud.js` | Panels, feed, clock, timeline |
| `src/audio.js` | Synth sound and the spoken lines |
| `src/ledger.js` | Turns a ledger comment, pull request or post into an event. Pure; the browser and the snapshot both use it. |
| `src/live.js` | Reads new ledger lines from GitHub while the page is open |
| `src/main.js` | Boot, replay clock, keys |
| `snapshot.mjs` | Reads GitHub, writes `src/data.json` |
| `build.mjs` | Joins `src/` into `helios.html` |
| `test/` | Checks that each event reads true and is safe to show guests |

## Refresh

```bash
node scripts/org/helios/snapshot.mjs && node scripts/org/helios/build.mjs
```

## Rules for a module in `src/`

`build.mjs` joins the modules into one script. So: each top-level name is unique across all of `src/`, local imports are one line each, and an export is `export function` or `export const` at the start of a line. No default exports.

## Data shape (`src/data.json`)

```
{ generatedAt: ISO string,
  since: epoch seconds of the first run,
  totals: { runs, minutes, merges, tools, posts, commits },
  agents: { conductor|evaluator|publisher: { runs, minutes, last } },   // last: epoch seconds
  usage: { h5, d7 },                                                    // 0 to 1, latest reading
  runs:   [[start, seconds, agentIndex, kind, text]],                   // oldest first
  merges: [[epoch, number, title]],                                     // oldest first
  posts:  [[epoch, label]],                                             // oldest first
  tools:  [{ name, slug }] }
```

`agentIndex`: 0 conductor, 1 evaluator, 2 publisher. `kind`: `watch`, `plan`, `build`, `fix`, `gate`, `merge`, `post`, `scout`.
