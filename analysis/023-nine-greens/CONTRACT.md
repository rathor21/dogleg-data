# 023 done contract: Nine Greens. Can you outputt a 15 handicap?

Issue #206. Written by the evaluator on 2026-12-29 from [SPEC.md](SPEC.md) and [SOURCES.md](SOURCES.md). The gate checks the build against this file, the public tests, the browser scenarios in `eval/nine-greens/cases.json`, the rubric beside them, and a holdout set the builder does not see. Where this file and the spec differ, this file wins.

## Corrections to the spec

1. **Expected putts above a 10 handicap.** The spec's table (16.73 / 16.93 / 17.18 / 17.24 at 15 to 30) does not follow from the rule it states. The source for three-putts from 20 feet and out (015 S11) prints three groups, 1-5, 6-10 and 11-15, and says "not given" past 15. The rule is now: put each group at its middle (3, 8, 13), draw straight lines between them, and hold the end values outside. The table under "Reference values" replaces the spec's.
2. **Long one-putts.** 12 of 100 from 15 to 24 feet sits above what 015 gives a 15 handicap from 14 feet (10.8). A golfer never holes more from farther away, so the long rate is capped at the same golfer's rate from 14 feet. This moves only The Major's 20-footer.
3. **Break.** The spec's "about 10 in" for 8 feet on a 2% side slope is S35's first-order figure, which leaves out how friction turns with the ball. The full motion gives 8.0 in.
4. **The calendar repeats, so it needs whole weeks.** A 60-day calendar that starts again puts the Saturday mix on a Wednesday.

## Decisions on the spec's open questions

1. **The tie: half a putt either side**, on the unrounded figure. At a 15 handicap 16 beats, 17 ties and 18 loses.
2. **Expected putts: the rule as corrected**, with "estimate" beside the number. The chart behind the long putts (015 S7) has a second source: Shot Scope (015 S8) averages 11.8 of 100 from 18 to 24 feet and 7.5 from 24 to 30. The regular nine moves by under 0.04 putts between them. The page says in the fold that no source gives long three-putts past a 15 handicap, so the figures from 16 to 30 are likely low.
3. **The course files: rules on every file, no fixed values.** `tests/test_contract_courses.py` measures each shipped nine itself.
4. **Judging a game:** during a round the answer is the putt to be hit, its length and its rise or fall. After a round it is the red tile. The rubric says so.
5. **The count: both.** The coached putts in Practice go in, and the table of putts holed is computed again on the shipped greens into `results/count.csv`. The page prints numbers from that file, never the four in the spec.
6. **The score service:** `workers/scores/test/contract.test.mjs` runs the Worker against a real SQLite database. The page is checked with the service absent, slow and wrong.
7. **The calendar:** 63 days or more in whole weeks, a file for each mode each day, a mix each Saturday, and no course back within ten days. That last rule counts courses, not nines, because The Major uses the other nine, and it holds across the repeat. Nine courses in turn over 63 days meet it.
8. **`r=` as proposed.** One digit from 1 to 9 for each hole played. Nine digits open the finished round.

Also fixed here:

9. **An example round is labeled.** A round opened with `r=` has no real stopping points, so the page prints "Example round. It does not count." and draws positions that fit the digits. It never writes to the streak, the average or the score service.
10. **The share text says "about"** before the handicap figure, because it is an estimate.
11. **"A" and "an".** An 8, an 11 and an 18 handicap.
12. **A link to The Major** opens the regular nine, with a line saying why, until the reader has finished that day's regular nine. A link that carries `r=` opens The Major as asked.
13. **"A person looks at each nine."** `results/nines.csv` names who looked at the drawn greens and maps of each nine. An agent that viewed the images may be named, as an agent. Never write that a person looked when none did.
14. **Fewer than nine good courses.** If nine public courses do not qualify, stop and hand back to the evaluator with the list and the reasons. Do not loosen a rule or repeat a course early.

## Interface the tests import

The tests put this folder on `sys.path` and import `greens`. Standard library only, plus the shipped `makeputt` (015) and `putt` (012). `mode` is `"regular"` or `"major"`; `who` is a handicap from 0 to 30 or `"tour"`. Anything else raises `ValueError`.

| Name | Returns |
|---|---|
| `LENGTHS`, `STIMP`, `GIMME_FT`, `COUNT_IN` | the spec's lengths by mode; `{"regular": 10, "major": 12}`; `2`; `1.5` |
| `one_putt_pct(ft, who)` | percent. 015's `make` to 14 ft; then 12 below 25 ft and 6 from 25 ft, capped at the rate from 14 ft. Tour: 015's curve |
| `three_putt_pct(ft, who)` | percent. 2 to 14 ft (G12, an assumption); then the rule in correction 1, the 20-25 ft row below 25 ft and the 25+ ft row from 25 ft. Tour: 015 S3, lower band edge included |
| `expected_putts(mode, who)` | the sum over the nine of 2, less the one-putt rate, plus the three-putt rate. Not rounded |
| `verdict(mode, hcp, putts)` | `"beat"`, `"tied"` or `"lost"` |
| `result_line(mode, hcp, putts, course=None)` | "You beat a 15 handicap at Bethpage Black." No course means "on today's mix" |
| `share_text(mode, hcp, scores, day, course=None)` | four lines, as in the tests |
| `rank_line(putts, totals)` | `totals` maps a total to its rounds. Ties count half, half up, 99 at most; under 50 rounds, "You are one of the first 50 today." |
| `arrows(slope_pct)` | none under 0.5%, else the nearest whole percent (half up), 4 at most |
| `side_value(angle_deg)` | angle between arrow and line, 0 to 90: 0 below 22.5, 0.5 below 67.5, else 1 |
| `count_read(ground, ball, hole)` | `squares` (from the cup's square to the ball's, both included), `count`, `aim_in`. Plus means aim left |
| `plays_like_ft(ft, rise_in, stimp)` | `ft` plus the level roll that costs the same as the rise: 1.06 ft an inch at Stimp 10 |
| `dot_speed(dot_ft, stimp)` | launch speed, m/s, that rolls the dot's distance plus one foot on level ground |
| `roll(ground, ball, v, hole=None, stimp=10)` | `holed`, `end`, `path` (rows of t, x, y, speed), `off_green`, `lie` (where the next putt starts) |
| `solve(ground, ball, hole, stimp)` | a launch velocity `(vx, vy)` that goes in, near the middle of the cup |
| `grade(hole_ft, pull_ft, pull_deg, right_ft, right_deg, reached)` | `pace`, `aim`, `text`. Degrees count up to the left. The pace allowance is the wider of 1.5 ft and 10% |
| `day_entry(calendar, day)` | the entry for `YYYYMMDD`, repeating; `None` before the first day |
| `state_from_url(qs, launch, today)` | `{"d", "m", "h", "r"}`. A bad or missing key falls back alone; the first of two wins; percent escapes decode |
| `load_nine(path)` | the decoded file, below |

`h` is the handicap key every page uses; `None` means the remembered handicap, else 15.

### The ground

`load_nine` returns a dict: `course` (`None` on a mix), `license` (`"ODbL-1.0"`), `modes` (which sets of putts it holds), `surveys` (rows of `course`, `dataset`, `read` as an ISO date) and `holes`. How the file packs them is the builder's choice.

Each hole: `number`, `course`, `par`, `yards`, `green` (outline as `[x, y]` in meters), `x0`, `y0`, `step` (0.5), `nx`, `ny`, `z_mm` (whole millimeters, x fastest), and `putts`, which maps a mode to `{"ball", "hole"}`. Files are `<course>-front`, `<course>-back`, `mix-<n>-front` and `mix-<n>-back`, plus `practice.json` (three holes) and `days.json`: `{"days": [{"date", "course", "regular", "major"}]}`, where the last two are file names without `.json`.

Slope is the height difference across one meter, half a meter each way, on heights read between grid points in straight lines. The rules in the spec's "The putts" hold by that measure at the hole, on rings of 0.3, 0.6 and 0.9 m around it, and every 0.25 m along the straight line.

"The nine mix uphill, downhill and sidehill" means at least one putt that rises 2 inches, one that falls 2 inches, and one with an average side slope of 1%.

## Reference values

| # | Figure | Value | Allowance | Source |
|---|---|---|---|---|
| R1 | Expected putts, regular, 0 / 5 / 10 / 15 / 20 / 25 / 30 | 15.67 / 16.02 / 16.37 / 16.71 / 16.87 / 17.12 / 17.18 | 0.0015 | 015 model, S7, S11, G12 |
| R2 | Expected putts, regular, Tour | 14.29 | 0.0015 | 015 S1, S3 |
| R3 | Expected putts, The Major, 0 / 15 / 30 / Tour | 17.01 / 17.82 / 18.10 / 15.81 | 0.0015 | as above |
| R4 | Level putt | stops at v² / 2a, a = 0.549 m/s² at Stimp 10 | 0.5% | 012 |
| R5 | 1.5 m/s on 2% up / 2% down / 4% up / 4% down | 1.632 / 2.750 / 1.357 / 4.184 m | 1% | 012 |
| R6 | Break at 8 ft, Stimp 10, 18 in past, on 1 / 2 / 3% | 4.0 / 8.0 / 12.0 in | 0.15 in | S35's forces, solved in full |
| R7 | Capture speed at the center, and 30 mm off it | 1.63, 1.13 m/s | | 012 S6, S7 |
| R8 | Plays like, each inch of rise, Stimp 10 / 12 | 1.06 / 1.28 ft | 0.002 | 012, derived |

Bethpage Black's rises in the spec are checked against the build's own `results/`, not pinned here.

## JS port and parity

- `site/nine-greens/greens.js` is the port. `analysis/023-nine-greens/export.py` writes `site/nine-greens/tests/parity_fixture.json`; `site/nine-greens/tests/parity.mjs` replays it and exits non-zero on any difference over 1e-9. Row shapes and least counts are in `tests/test_contract_parity.py`.
- `export.py` also writes `results/expected.csv` (`mode`, `who`, `putts`), `results/count.csv` (`lo_ft`, `hi_ft`, `putts`, `count_holed_pct`, `straight_holed_pct`; 500 random putts or more), `results/nines.csv` (`nine`, `looked_at_by`, `date`, `note`) and `results/published.json` (`scenarios`, keyed by case id).
- The script that reads USGS and OpenStreetMap sits in `greens/` and records where and when it read them. The tests never call the network.

## The score service

`workers/scores/`: `src/worker.mjs`, `migrations/*.sql`, `wrangler.jsonc`, `README.md` with Sunny's one-time steps. Bindings `DB` (D1) and `LIMITER`. The contract test covers:

- `POST /round` with `{day: "YYYYMMDD", mode, scores, code}` answers 200 with `{rounds, totals, one_putts}` from the summary row. `code` is 16 to 64 letters, digits, `-` or `_`.
- 400 for a bad round (413 for a long body), 403 for any origin but `https://doglegdata.com` and `https://www.doglegdata.com`, 404, 405, 429 past the limit, 503 with no detail on a database fault.
- The same code stores one round, the first. The job may run twice, late or twice at once, and counts each round once.
- The address never reaches the database. **Request logs stay off** in `wrangler.jsonc`: Cloudflare's request logs hold the caller's address, and the page tells the reader we store none.

No agent deploys it. The game ships without it and must read as complete.

## The page

`site/nine-greens/index.html` and `site/games/index.html`, both unlisted until the soak check. Element ids the scenarios use: `answer`, `play` (the view), `maps`, `card`, `how`, `by-handicap`, `greens`, `sources`.

The spec's "Page outline", "How a round goes" and "The result" stand. The gate also plays the game in a browser and checks:

1. A full round by keyboard alone, and one by touch, each ends on the red tile with the putts counted right. A pull under 10 px does nothing.
2. A reload in the middle returns to the same hole, lie and score. So does a trip to The Major or Practice. A mode change during a roll cancels the roll.
3. A second round the same day changes neither the streak nor the average.
4. Score service absent, answering 500, answering text that is not JSON, and silent for 10 seconds: no rank line, no console error the page causes itself, nothing else changes, and the wait ends at 3 seconds.
5. Nothing is sent for Practice, a replay, another day, an `r=` round, "Leave my score out", or any host but doglegdata.com. One request goes out after a round that counts, with the four fields and nothing more.
6. The roll holds a median of 30 frames a second at phone size with the processor slowed 4 times, and no single frame passes 250 ms at the cut to the cup.
7. Reduced motion: no camera move, arrows still, ball straight to its finish, and the line still follows the pull.
8. Storage blocked: the game plays and forgets.
9. Before the calendar's first day the page shows the first day. On a Saturday the course line, the result and the share text all speak of the mix.
10. Without JavaScript: the question, a plain sentence and the table of putts for handicaps 0 to 30.
11. The first-screen limit of 12 controls holds in play, after a round, in The Major and in Practice.

What the page must say: the slopes are an estimate from a survey with 1 m steps; the hole locations are ours; the ground is drawn 2.5 times steeper; what is sent, beside the rank, with the switch; the credits and the license link; "Not connected with any golf course." What it must never say: that the game measures the reader's handicap or real putting, or that a rank is data on real golf.

## Hard checks at the gate

Every check in the evaluator charter, plus the list above, the judge bar of 0.70 on `eval/nine-greens/cases.json`, and no change to a file of a shipped tool beyond the one link each from 012, 015 and 017. The gate may use more than one run.

## Holdout

More rolls, more figures and more scenarios live in the evaluator's private repo. The gate reports them as pass or fail with a count.

## Notes for the conductor

- Name the focal element of each state first (playbook, c6): the view and the putt's length in play, the red tile after.
- The controls add up fast: three modes, colors, grid, the line, the handicap stepper, two maps. Plan the 12 before drawing.
- "13 ft ▲2 in", "Stimp 10" and "16.7" stay on one line (playbook, tools 013 and 019).
- The caution that luck decides most single rounds sits beside the result, not in a fold only.
- The site's own Worker logs requests. The promise on the page is about the score service, so word it that way: "We store the nine scores and a random code."
- `d=` and `r=` states print sentences the default never shows. Read them in pairs (playbook, PR 106).
