# Site redesign rollout

Goal: every page of doglegdata.com matches `combo.html`, works for handicaps 0 to 30, and prints the same numbers as before unless a source changed.

## The route

One session runs the whole job. It builds the shared parts, sends pages to subagents four at a time, and merges each page after it passes. Sunny opens no extra chats.

pstack skills used: `figure-it-out` for the plan, `principle-build-the-lever` for the shared layout and checker, `swarm` for the waves, `principle-sequence-verifiable-units` for the page loop, and `show-me-your-work` for the log.

Routes we turned down:

- **One big swarm now.** The tools have 22 separate stylesheets and no shared layout. Each agent would write its own version of the new look.
- **One chat per page.** Sunny would manage 31 chats, and each would start without the decisions made here.
- **The hourly agent org.** Its rules required the old cream design. The new rules are on this branch and the org reads `main`, so it switches at launch.

## What needs work

`scripts/design/measure.mjs` measured all 31 pages on 2026-12-22, from `origin/main` at `d827625`. Results are in `baseline.json`.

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

**Done on 2026-12-22: the go-forward inputs.** These files teach the new design, so a person or agent who reads them builds the new look.

| Input | What it says now |
| --- | --- |
| `.impeccable.md`, `CLAUDE.md`, `CONTEXT.md`, [ADR 0005](../../adr/0005-scoreboard-design.md) | The rules, where they live, the words for the parts, why the look changed |
| `Dogleg_Data_Brand_Spec.md`, `Gemini_Image_Prompts.md` | Logo colors, social images, charts, voice, sponsors, when to generate art |
| `docs/agents/org/`, `docs/agents/playbook.md`, `docs/agents/writing-skills.md` | Charters, crew briefs and lessons for the new page layout |
| `eval/shared/design-claims.md`, every `eval/*/rubric.md`, `judge_prompt.md` and `cases.json` | A screen passes on the answer, one source line and the inputs that matter |
| `analysis/002-tee-shot-distance/style.py`, `brand/percentages_card_gen.py` | Chart and PDF colors and fonts, in code. Nobody has rerun them yet |
| `brand/`, `launch/`, `Dogleg_Data_Launch_Strategy.md` | Handicaps 0 to 30, and the new look |

The change to the judge needs Sunny's yes: [GATE_CHANGE.md](GATE_CHANGE.md).

### 2. Data for 0 to 30, one agent

This runs beside stage 1 because it touches models and source logs, not page design.

Done on 2026-12-22.

| Tool | Before | Now |
| --- | --- | --- |
| Strokes | Greens hit fell to 0% at 30. Values at 5 and 15 were straight-line estimates. | Shot Scope's own figures at 0, 5, 10, 15, 20 and 25. Greens hit at 30 is 5.8%, an estimate. |
| Make-putt | No answer above 20 | An estimate to 30, out to 14 feet. Past that there is no data. |
| Hole-in-one, drop options | Stopped at 25 | An estimate from 26 to 30. |
| Club gapping | 25 was the last group | An estimate from 26 to 30. |

No source prints a full stat line for a 30 handicap, so 26 to 30 stays labeled as an estimate. Each `SOURCES.md` lists the pages opened. The weakest numbers are hole-in-one odds, the 7-iron and putts at a 30 handicap.

Two tools keep a wider range. Course handicap and tee picker accept up to 54.0, because the handicap system does.

### 3. Three pilot tools, one at a time

Strokes, ball flight lab, make-putt. Each uses a different picture, and the ball flight lab is the most crowded page. What we learn becomes one `redesign-page` skill that every later agent reads and cannot edit.

**Built on 2026-12-22. Sunny approved them the same day and asked for two changes on every tool:** highlight the few numbers that matter, and keep the features people come back for on the first screen. Both are now rules 8 and 9 in `.impeccable.md`. The scores below include the changes.

| Tool | Judge, old page | Judge, new page | Controls on the first laptop screen |
| --- | --- | --- | --- |
| Strokes | 0.82 | 0.97 | 6 |
| Make-putt | 0.91 | 0.95 | 6 |
| Ball flight lab | 0.57 | 0.90 | 11 |

The bar is above 0.70. The lab failed its first round at 0.63 because red marked three things at once and the nine small pictures looked like loops. The old and new pages were judged on different rubrics, so the gain is rough. Small layout fixes followed the last judge run on each tool.

The guide is `.claude/skills/redesign-page/SKILL.md`. Two checks came out of the pilots: `hover-check.mjs` finds a button that is unreadable under the mouse, and `width-check.mjs` finds anything cut off between 320 and 1920 wide.

### 4. Waves, four agents at a time

| Wave | Pages |
| --- | --- |
| 1. Hole map | Aim sandbox, tee shot calculator, Augusta 12 tool, fairway dashboard |
| 2. Ball flight | Swing speed, smash factor, tee height, weather carry |
| 3. Mixed | Club gapping, range ball, uphill yardage, hole-in-one |
| 4. Green and scoring | Putting speed, start line, course handicap, tee picker |
| 5. Practice and rules | Session shuffler, tempo trainer, drop options |
| 6. Articles | Fairway vs. rough, tee shot distance, Augusta 12, ball flight laws |

**Built on 2026-12-22.** Every tool and article has the new design except course handicap and tee picker, which are being built. Four builders worked side by side, each on one family of pictures. Judge scores are in [GATE_CHANGE.md](GATE_CHANGE.md).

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
- `hover-check.mjs` and `width-check.mjs` report 0 problems.
- Handicaps 0 to 30 all print a number or a plain sentence saying no data exists.
- The search tables and page address are still there.
- Copy passes `check.mjs` and the unslop rules.

After each wave, the main session opens all finished pages side by side and fixes drift in the shared parts. The next wave starts from that.

### 5. Launch

- Merge `main` into the branch, run every check on every page, and send Sunny a private preview.
- **Sunny approves, then the whole site changes in one merge.** Visitors never see half of each design.
- Score the tools for [GATE_CHANGE.md](GATE_CHANGE.md) before the merge, then post its text on the Gate changelog issue.
- Reshoot the images on the X posts still waiting. All 87 entries in the queue file carry an image, made before the redesign.
- Rerun `brand/percentages_card_gen.py` for the Percentages Card PDF. It needs the League Gothic and Libre Franklin font files. Look at the page before it ships.

#### Inputs outside this repo

| Input | Who changes it | What to do |
| --- | --- | --- |
| X profile @DoglegData: avatar, banner, bio | Sunny | Paste the bio from `brand/bios_and_handles.md`, upload the new avatar and banner |
| LinkedIn profile: banner, headline, about text | Sunny | Same file |
| The three cloud agents | No one | They read their charters and rubrics from `main`, so they switch when the launch merges |
| The evaluator's private scenarios | The evaluator | Check them against the new claims before the first gate run |
| Fonts on the machine that makes the Percentages Card | Sunny | Install League Gothic and Libre Franklin from Google Fonts. The article charts no longer need them |

## Images

| Images | Plan |
| --- | --- |
| 18 poster scenes on tools, 2 sizes each | Remove. The tool's own diagram becomes the picture. |
| 11 article charts, plus their 11 share versions | Done. The page draws them from the results files, and `scripts/seo/chart-images.mjs` makes the images. The Python chart scripts are no longer used for the site. |
| Augusta 12 and driving range scenes | Keep. They show the real hole and the range. |
| Logo, share banner, mascot | Recolor the logo and banner. Keep the mascot. |

## Rules while this runs

- The agent org keeps new tools paused. Its fixes to `main` are merged into the branch before each wave.
- [PR 175](https://github.com/rathor21/dogleg-data/pull/175) changes the fairway article's numbers and charts. It lands before that article is redesigned.
- A wave does not start if the 5-hour usage limit is above 60%, so the org's agents keep room to run.
- `log.tsv` gets one row per page: what changed, check results, judge result, rounds used.
