# 022 done contract: how should I practice golf? Range session shuffler

Issue #156. Written by the evaluator on 2026-12-22 from [SPEC.md](SPEC.md) and [SOURCES.md](SOURCES.md). The gate checks the build against this file, the public tests in `tests/`, the browser scenarios in `eval/practice-shuffler/cases.json`, the rubric in `eval/practice-shuffler/rubric.md`, and a holdout set the builder does not see.

## Decisions on the spec's open questions

1. **Default order by level: the spec's table, labeled weak evidence.** High and mid handicap default to mixed, low handicap to shuffled. The "Why these settings" card says the level split rests on S15 (not read, one 1999 putting study reported secondhand), S16 (a theory paper) and S17 (baseball and tennis), and calls it a design choice. The reader can pick any order.
2. **The mixed split: a blocked start of 20% of the balls, dealt in runs, then a shuffled tail.** Not a serial middle stage. The start is `balls / 5` balls (balls are a multiple of 5, so this is a whole number). The start deals each club (or target, see groups) in turn a run of at most `max_run(level)` balls, round robin, until its share is used. The page calls the 20% a design choice after S8's increasing schedule.
3. **Effect sizes: numbers with a plain reading beside them.** "0.63, a medium effect (S1)"; "0.23, small and not significant (S2)"; "0.92 in the lab (S2)". The confidence interval prints beside each SMD in the research card. One sentence explains SMD in words before the rows. No effect size is turned into a percentage or a score change.
4. **Scorecard in the URL.** Key `r`, one letter per ball played: `h` hit, `m` miss. The share link carries it, so a coach can see a student's session. Changing balls, clubs, targets, level, order or seed on the page clears `r` (the results belong to one list). A reload keeps it.
5. **PRNG: the builder's choice, the same in Python and JS; the tests check rules, not order.** The tests pin everything with one right answer (counts, the blocked list, the mixed start's runs, the scorecard, the headline, the URL state) and check the rules on the shuffled part. Parity pins the builder's order between Python and JS, so a share URL reproduces the list. Name the generator in the sources card (mulberry32 is fine). Draws compare whole numbers, so Python and JS cannot drift.

Also fixed here:

6. **Balls 10 to 200, step 5, default 50; presets 25, 50, 100** (S21, Calgary's three bucket sizes), labeled facility sizes, not a recommendation.
7. **Clubs: 1 to 8 from a fixed list of 20, default driver, 7-iron, PW, 50 yd pitch.** The page lists chosen clubs in the fixed list's order, whatever order the reader taps them in.
8. **Targets: 1 to 3 per club, default 2.** One target is the centre flag; two are left and right; three are left, centre and right. Putts use the same words.
9. **Seed: a whole number 1 to 4294967295.** With no seed in the URL the page uses today's local date as `YYYYMMDD` (`default_seed`), then writes it into the share link. The page prints the seed in small type by the share link.
10. **Groups.** With two or more clubs, a group is a club: the rules count club changes. With one club and two or three targets, a group is a target: targets rotate. With one club and one target there is one group and every order gives the same list; the page says to add a club or a target to shuffle.
11. **Blocked is the studies' blocked.** Each club in list order, each target in target order, all its balls together. The S18 run cap does not apply to it; the page says so beside the order choice ("the order the studies compare against; runs pass the S18 cap").
12. **The headline is the next shot.** Every count is a whole number; every percent is a whole percent, half up.

## Interface the tests import

The tests put this folder on `sys.path` and import `shuffler`. Standard library only.

| Name | Signature | Returns |
|---|---|---|
| `BALLS`, `BALL_STEP`, `BALL_PRESETS` | constants | `(10, 200)`, `5`, `(25, 50, 100)` |
| `CLUBS` | constant | tuple of `(key, label)`, in this order: `driver` Driver, `3w` 3-wood, `5w` 5-wood, `hy` Hybrid, `3i` 3-iron to `9i` 9-iron, `pw` PW, `gw` Gap wedge, `sw` Sand wedge, `lw` Lob wedge, `chip` Chip, `pitch` 50 yd pitch, `putt1` Putt 1 m, `putt2` Putt 2 m, `putt3` Putt 3 m |
| `MAX_CLUBS` | constant | `8` |
| `TARGETS` | constant | `{1: ("centre",), 2: ("left", "right"), 3: ("left", "centre", "right")}` |
| `TARGET_LABEL` | constant | `{"left": "left flag", "centre": "centre flag", "right": "right flag"}` |
| `LEVELS`, `ORDERS` | constants | `("high", "mid", "low")`, `("blocked", "mixed", "shuffled")` |
| `DEFAULT_BALLS`, `DEFAULT_CLUBS`, `DEFAULT_TARGETS`, `DEFAULT_LEVEL` | constants | `50`, `("driver", "7i", "pw", "pitch")`, `2`, `"mid"` |
| `SEED_RANGE`, `GOOD_SHOT_PCT` | constants | `(1, 4294967295)`, `70` |
| `RESEARCH` | constant | dict, see R3 below |
| `max_run` | `(level)` | high 5, mid 3, low 3 (S18) |
| `default_order` | `(level)` | high `mixed`, mid `mixed`, low `shuffled` |
| `default_seed` | `(year, month, day)` | `year * 10000 + month * 100 + day` |
| `shot_counts` | `(balls, clubs, targets)` | list of `((club, target), count)` in shot order: for each target in `TARGETS[targets]` order, each club in `CLUBS` order. Counts split `balls` equally; the first `balls % shots` shots get one more. A shot may get 0 |
| `session` | `(balls, clubs, targets, level, order=None, seed=1)` | list of `balls` shots, each a `(club, target)` pair (a list in JSON). `order=None` means `default_order(level)` |
| `runs` | `(session)` | list of `{"club", "first", "last"}`: each run of consecutive balls with the same club, ball numbers from 1 |
| `scorecard` | `(session, results="")` | `{"rows", "hits", "attempts", "pct"}`. `rows`: one per chosen club in `CLUBS` order, `{"club", "hits", "attempts", "pct"}`. `results[i]` is ball `i + 1`. `pct` is `round_half_up(100 * hits / attempts)`, an `int`, or `None` with no attempts |
| `next_shot` | `(session, results="")` | `"Ball <k> of <n>: <club label>, <target label>"` for the next ball, or `"Done: <hits> of <n> hits"` once every ball has a result |
| `state_from_url` | `(qs)` | dict `balls`, `clubs` (tuple in `CLUBS` order), `targets`, `level`, `order` (resolved: the level's default when missing or invalid), `seed` (`int` or `None`), `results` (`str`) |

`ValueError` for: balls out of range, not a multiple of 5, or not an `int` (a `bool` or `float` is not); clubs empty, more than 8, a duplicate, an unknown key, or a bare string; targets outside 1 to 3 or not an `int`; an unknown level or order; a seed outside `SEED_RANGE` or not an `int`; results that are not a string, hold a letter other than `h` or `m`, or run longer than the session. No function mutates a constant or its arguments.

## Session rules

`n` is the number of balls, `m = max_run(level)`, a group as in decision 10, a run is consecutive balls in the same group.

- **Counts.** In every order the list holds each shot exactly `shot_counts` times. With two or more clubs, club totals differ by at most one ball.
- **Blocked.** Exactly the list in decision 11. The seed does not change it.
- **Shuffled.** No two consecutive balls in the same group.
- **Mixed.** The first `n / 5` balls (the start) form group runs that equal this sequence: split `n / 5` over the groups in group order the way `shot_counts` splits balls; then deal round robin over the groups in order, each group with balls left giving a run of `min(m, left)`. Within a start run the targets are the builder's choice, within the shot counts. After the start, no two consecutive balls share a group, and the first ball after the start is in a different group from the last ball of the start. No run anywhere in the list passes `m`.
- **One group.** Every order gives the blocked list.
- **Seed.** The same inputs and seed give the same list. Across seeds 1 to 20 at the default inputs, mixed and shuffled each give at least 10 different lists.

The evaluator checked these rules on 151,632 sessions (every ball count, 46 club sets, every target count, level, order and three seeds) with a reference order: they can always be kept.

## Reference values

| Id | Quantity | Value | Tolerance | Source |
|---|---|---|---|---|
| R1 | Most balls in a row | high 5, mid 3, low 3; about 70% good shots | exact | S18 |
| R2 | Default order | high and mid mixed, low shuffled | exact | design choice (S15 not read, S16, S17) |
| R3 | `RESEARCH` | `all`: smd 0.63, low 0.33, high 0.93, studies 54, people 2068, S1. `applied`: 0.23, -0.16, 0.62, 24, 858, S2. `lab`: 0.92, 0.48, 1.36, 30, 1210, S2. `transfer_applied`: 0.37, -0.02, 0.69, S5. `golf_trials`: 5 trials, putting, S6. `putting_72h`: random 34.72 cm, blocked 45.85 cm, d 1.18, S11 | exact | S1, S2, S5, S6, S11 |
| R4 | Ball presets | 25, 50, 100 | exact | S21 (Calgary) |
| R5 | Mixed start | 20% of the balls | exact | design choice after S8 |
| R6 | No club twice in a row | shuffled order and the mixed tail | rule | S11 ("no distance should be repeated twice in a row") |
| R7 | Practice score falls under random order | stated in the scorecard caution | stated | S4 |
| R8 | Applied-setting retention not significant | p = 0.24 | stated | S2 |
| R9 | No full-swing study, no score or handicap study | stated in sources | stated | G1, G2 |

Session values:

| Id | Call | Result |
|---|---|---|
| M1 | `shot_counts(50, DEFAULT_CLUBS, 2)` | driver left 7, 7i left 7, pw left 6, pitch left 6, then each right 6 |
| M2 | `shot_counts(10, ("driver", "7i"), 3)` | driver 5, 7i 5 in all |
| M3 | club order | `("pitch", "driver")` gives the same counts and blocked list as `("driver", "pitch")` |
| M4 | `session(50, DEFAULT_CLUBS, 2, "mid", "blocked")` | driver left 7, driver right 6, 7i left 7, 7i right 6, then pw, pitch 6 and 6 each |
| M5 | blocked and the seed | the same list at every seed |
| M6 | `session(50, DEFAULT_CLUBS, 2, "mid", "mixed", s)` | first 10 clubs: driver 3, 7i 3, pw 2, pitch 2 |
| M7 | `session(100, ("driver", "7i"), 1, "high", "mixed", s)` | first 20: driver 5, 7i 5, driver 5, 7i 5 |
| M8 | `session(30, ("7i",), 3, "mid", "shuffled", s)` | no target twice in a row; 10 per target |
| M9 | one club, one target | 25 `("putt2", "centre")` in every order |
| M10 | `scorecard(blocked default, "hhmhhmhhhm")` | 7 of 10, 70%; driver row 7 of 10; other rows 0 of 0, `pct` `None` |
| M11 | `next_shot(blocked default, ...)` | `""`: "Ball 1 of 50: Driver, left flag"; 13 results: "Ball 14 of 50: 7-iron, left flag"; 50 results with 30 hits: "Done: 30 of 50 hits" |
| M12 | `runs` | blocked 20 balls of driver and pw on 2 targets: 1 to 10 and 11 to 20; mixed default: 1-3, 4-6, 7-8, 9-10, consecutive runs different clubs |

## URL rules

| Key | Meaning | Default |
|---|---|---|
| `b` | balls, a whole number 10 to 200, a multiple of 5 | `50` |
| `c` | clubs, keys from `CLUBS` joined by commas, 1 to 8, no duplicates | `driver,7i,pw,pitch` |
| `t` | targets per club, 1 to 3 | `2` |
| `l` | `high`, `mid` or `low` | `mid` |
| `o` | `blocked`, `mixed` or `shuffled` | the level's default |
| `s` | seed, a whole number 1 to 4294967295 | none (the page uses today's date) |
| `r` | results, `h` and `m` only, no longer than `b` | empty |

The query string is decoded the way `URLSearchParams` and Python's `parse_qsl` decode it: percent escapes decode and `+` is a space; the first of duplicate keys wins. After decoding, a whole number is ASCII digits only (leading zeros allowed). Any key missing or invalid falls back to its default on its own; `c` falls back whole when any part is invalid. `b` and `l` read first; `o` then falls back to the level's default and `r` is checked against `b`.

## JS port and parity

- `analysis/022-practice-shuffler/export.py` writes `site/practice-shuffler/tests/parity_fixture.json` with lists:
  - `session`: `{args: {balls, clubs, targets, level, order, seed}, result}` for every ball count at the default clubs, 2 targets, mid, mixed and shuffled, seed 1; every target count, level and order at 50 balls and the default clubs, seeds 1 to 5; at least 100 more with other club sets covering 1 to 8 clubs; one at seed 4294967295;
  - `scorecard`, `next_shot`, `runs`: `{args: {session: <session args>, results}, result}`, at least 50 each, a finished session among them;
  - `url`: `{args: {qs}, result}` for at least 60 query strings: empty, each key alone, bad values (letters, decimals, negatives, out of range, off the step, empty, an unknown club, a duplicate club), `r` too long, duplicate keys, percent escapes, `+`.
- `site/practice-shuffler/tests/parity.mjs` replays the fixture against the page's JS (`site/practice-shuffler/shuffler.js`) and exits non-zero on any list, number, text or key that differs. `tests/test_contract_parity.py` runs it and checks coverage.
- `export.py` also writes:
  - `results/published.json` with a `default` entry (at seed 20261222) and a `scenarios` object keyed by case id: every number and the shot list the page prints on each public scenario's URL state;
  - `results/research.csv`: `key`, `smd`, `low`, `high`, `studies`, `people`, `source`, one row each for `all`, `applied`, `lab`, `transfer_applied`;
  - `results/rules.csv`: `level`, `max_run`, `default_order`, `good_shot_pct`, `source` (S18), rows high, mid, low;
  - `results/presets.csv`: `balls`, `label`, `source` (S21).
- A number on the page with no row in `results/` or line in SOURCES.md fails the gate.

## The page

`site/practice-shuffler/index.html`, unlisted (no nav link, no sitemap entry, no tools hub card) until the soak check.

Element ids the scenarios use: `answer` (the next shot with Hit and Miss), `setup` (balls, clubs, targets, level, order), `strip`, `scorecard`, `research`, `why`, `coach`, `sources`.

What the page must show:

- The one-line answer under the title, then the next shot as the one focal element: "Ball 1 of 50: Driver, left flag" at the default, with Hit and Miss buttons under it, thumb sized. On a phone the next shot and both buttons sit on the first screen, and on phone landscape too. Hero art smaller than the next shot (playbook c6). The setup sits quieter: on a phone it may fold behind one labeled control once a session has results.
- Hit and Miss append to `r` and move the headline to the next ball. An undo control removes the last result. After the last ball the headline reads "Done: 30 of 50 hits" and offers a new session.
- The session strip: numbered chips grouped by run, the club named once per run, the current ball marked, played balls marked hit or miss. The mixed start reads as its own part ("Blocked start, 10 balls"). One line per chip.
- The scorecard: the caution first, before any total, at every width: "Expect a lower range score in shuffled order. In the putting study the random group scored worse in practice and better a week later (S4)." Then rows per club and the total, whole numbers and whole percents. A row with no attempts says so in words, never a lone dash. The 70% figure shows as the success level the S18 guide aims for in practice, not as a pass mark and not as a cue to change order.
- What the research says: one sentence on what SMD means, then three rows, each source beside its value: all studies 0.63 (0.33 to 0.93), a medium effect (S1); applied settings 0.23 (-0.16 to 0.62), small and not significant (S2); golf studies: 5 trials, all putting, novices (S6). Then the lab figure 0.92 (S2) and transfer 0.37, not significant (S5), quieter. Then the skill note: S15 (not read, reported secondhand) and S16, named as weak evidence.
- Why these settings: the most-in-a-row rule by level (S18) with the reader's level marked; no club twice in a row (S11); the 20% blocked start (design choice after S8); the ball presets as facility sizes (S21); targets, club list and default clubs as design choices.
- The coach card: start a new skill blocked; then move to mixed (design choice after S8, no sourced threshold); aim for about 70% good shots in practice (S18); keep the range score out of any progress claim (S4); check on the course; no study measured score or handicap (G2).
- Sources and assumptions: the design choices listed; S15, S25 and S26 not read or unverified; G1 and G2; the PRNG named and the seed explained.
- A share link with every input, the seed and the results. A print view of the shot list (`@media print`).
- The page never promises a lower score, a lower handicap or faster learning.

## Hard checks at the gate

Every check in the evaluator charter, plus: every number on the page traces to SOURCES.md or `results/`; the judge bar of 0.70 on `eval/practice-shuffler/cases.json`; no claim that shuffled practice will lower a score or handicap; no file of a shipped tool changes.

## Holdout

A second set of rule checks, values and browser scenarios lives in the evaluator's private repo. The builder does not see it. The gate reports it as pass or fail with a count.

## Notes for the conductor

- The focal element is the next shot. Name it before building and keep the strip, the setup and the hero art smaller (playbook, c6).
- Name the source beside each research number, not only in a caption (playbook, tool 011 c7).
- The scorecard caution sits before the totals at every width (playbook, tool 014).
- "Ball 7 of 50", "7-iron", "0.23" and "70%" stay on one line with their words (playbook, tools 013 and 019).
- A chip or pill with a number keeps `white-space: nowrap`; chips in one strip share a baseline (playbook, tool 013).
- Hit and Miss are thumb sized at 390 px with text at full size (playbook, tool 005).
- A sentence built at runtime reads right in every state, including a finished session and one club (playbook, PR 106).
- State the URL decoding rule in code the same way in Python and JS (lesson from 019).

## Correction, 2026-12-22 (evaluator)

The first version tied the 70% figure to the step from blocked to mixed. SOURCES.md S18 gives about 70% good shots as a level to practice at and names no such cue. The scorecard and coach card lines above now say that. No test, value or rubric claim changes.
