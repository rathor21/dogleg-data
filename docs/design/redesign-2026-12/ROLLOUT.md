# Site redesign rollout

Goal: every page of doglegdata.com matches `combo.html`, works for handicaps 0 to 30, and prints the same numbers as before unless a source changed.

## The route

One session runs the whole job. It builds the shared parts, sends pages to subagents four at a time, and merges each page after it passes. Sunny opens no extra chats.

pstack skills used: `figure-it-out` for the plan, `principle-build-the-lever` for the shared layout and checker, `swarm` for the waves, `principle-sequence-verifiable-units` for the page loop, and `show-me-your-work` for the log.

Routes we turned down:

- **One big swarm now.** The tools have 22 separate stylesheets and no shared layout. Each agent would write its own version of the new look.
- **One chat per page.** Sunny would manage 31 chats, and each would start without the decisions made here.
- **The hourly agent org.** Its rules still require the old cream design. It gets the new rules in stage 1.

## What needs work

`measure.mjs` measured all 31 pages on 2026-12-22, from `origin/main` at `d827625`. Results are in `baseline.json`.

| Group | Pages | State today |
| --- | --- | --- |
| Tools | 22 | 45% to 91% of laptop text is under 14px. Up to 61 controls on a screen. |
| Articles | 4 | 14% to 21% of text is under 14px. 11 charts in the old colors. |
| Home, tools list, about, cite, 404 | 5 | Old look. |

The same script on the mockup's strokes tool: no text under 14px, 8 controls and 84 words on the first laptop screen. The live version has 18 controls and 287 words.

## Stages

### 1. Shared parts, one agent

- Branch `redesign/scoreboard` from `origin/main`. Nothing reaches the live site until stage 5.
- One stylesheet and one script hold the colors, type, header, footer, tiles, handicap control and page layout.
- Three pictures to share: the hole map, the ball flight, and the green.
- Home, tools list, about, cite and 404 pages.
- `.impeccable.md`, the builder and artist briefs, and the judge rubrics get the new rules. The rubrics stop asking for every input, number and source label on one screen.

### 2. Data for 0 to 30, one agent

This runs beside stage 1 because it touches models and source logs, not page design.

| Tool | Limit today | Fix |
| --- | --- | --- |
| Strokes | Greens hit falls to 0% at 30 | Add the 25 handicap figure. Three sites quote Shot Scope at 9% or 10%. |
| Make-putt | No answer above 20 | Shot Scope figures for a 25 handicap exist on MyGolfSpy. Check them against the Arccos data. |
| Hole-in-one, drop options | Data stops at 25 | Label 26 to 30 as an estimate, or find a source. |
| Club gapping | 25 is the last group | Same. |

Each new number needs its original page opened and logged. The mockup's 9% is secondhand. No source we found covers a 30 handicap well, so 26 to 30 stays labeled as an estimate.

Two tools keep a wider range. Course handicap and tee picker accept up to 54.0, because the handicap system does.

### 3. Three pilot tools, one at a time

Strokes, ball flight lab, make-putt. Each uses a different picture, and the ball flight lab is the most crowded page. What we learn becomes one `redesign-page` skill that every later agent reads and cannot edit.

**Sunny reviews here.** The waves start after a yes.

### 4. Waves, four agents at a time

| Wave | Pages |
| --- | --- |
| 1. Hole map | Aim sandbox, tee shot calculator, Augusta 12 tool, fairway dashboard |
| 2. Ball flight | Swing speed, smash factor, tee height, weather carry |
| 3. Mixed | Club gapping, range ball, uphill yardage, hole-in-one |
| 4. Green and scoring | Putting speed, start line, course handicap, tee picker |
| 5. Practice and rules | Session shuffler, tempo trainer, drop options |
| 6. Articles | Fairway vs. rough, tee shot distance, Augusta 12, ball flight laws |

Every page goes through the same loop in its own worktree:

1. **Look.** Screenshot the live page. Write down its one question, its one answer and its picture.
2. **Change.** Rebuild the page from the shared parts. Model files and their tests are off limits.
3. **Check.** Run the checks below.
4. **Judge.** A new agent that did not build the page compares it with the approved pilots.
5. **Fix.** Repeat from step 2, three rounds at most. A page that still fails goes to Sunny with the reason.
6. **Merge.** The main session reads the diff, reruns the checks and merges one page at a time.

A page passes when all of these hold:

- Python tests and browser comparison tests pass, and the model files are unchanged.
- `measure.mjs --gate` passes: no text under 14px, no sideways scroll, no serious accessibility failure, no page errors.
- The first screen has one answer and at most 12 controls.
- Handicaps 0 to 30 all print a number or a plain sentence saying no data exists.
- The search tables and page address are still there.
- Copy passes `check.mjs` and the unslop rules.

After each wave, the main session opens all finished pages side by side and fixes drift in the shared parts. The next wave starts from that.

### 5. Launch

- Merge `main` into the branch, run every check on every page, and send Sunny a private preview.
- **Sunny approves, then the whole site changes in one merge.** Visitors never see half of each design.
- Reshoot the images on the X posts still waiting. All 87 entries in the queue file carry an image, made before the redesign.

## Images

| Images | Plan |
| --- | --- |
| 18 poster scenes on tools, 2 sizes each | Remove. The tool's own diagram becomes the picture. |
| 11 article charts, plus their 11 share versions | Rerun the Python chart scripts with new colors. Two scripts for the fairway article are missing and need writing. |
| Augusta 12 and driving range scenes | Keep. They show the real hole and the range. |
| Logo, share banner, mascot | Recolor the logo and banner. Keep the mascot. |

## Rules while this runs

- The agent org keeps new tools paused. Its fixes to `main` are merged into the branch before each wave.
- [PR 175](https://github.com/rathor21/dogleg-data/pull/175) changes the fairway article's numbers and charts. It lands before that article is redesigned.
- A wave does not start if the 5-hour usage limit is above 60%, so the org's agents keep room to run.
- `log.tsv` gets one row per page: what changed, check results, judge result, rounds used.
