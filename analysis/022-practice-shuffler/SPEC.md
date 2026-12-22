# 022 spec: How should I practice golf? Range session shuffler

Issue #156. Source log: [SOURCES.md](SOURCES.md) (S1 to S26, G1 to G7, read 2026-12-22). Model reuse: none. The tool is a session generator with a seeded shuffle, plus a reading of the research on blocked and random practice. Every research number names its source; every generator default is labelled a design choice where no source sets it (SOURCES "Read this before building").

## The question

"How should I practice golf?" Golfers type "how should I practice golf", "golf practice plan", "golf practice routine", "golf random practice" (issue #156). The common coach answer is "stop hitting the same club at the same target; mix it up". The research behind it (contextual interference) finds that a mixed order lowers practice scores and raises what the learner keeps a day or more later: retention SMD 0.63 (0.33 to 0.93) across 54 studies (S1). Outside the lab the effect shrinks to 0.23 (-0.16 to 0.62), not significant (S2). Golf studies cover putting, chipping and pitching with novices (S6); none tests the full swing (G1) and none measures score or handicap (G2).

The tool answers with a session: the golfer sets the balls, clubs and targets, and gets a numbered shot list in the order the research points to for their level, with a scorecard. Beside it, the honest version of the evidence. The teaching point for a coach: a shuffled session will score worse on the range (S4) and that is the expected cost, and the gain is a modest one that the field studies have not pinned down.

## Who uses it, on what device

- A golfer on a phone at the range, one hand free: sets 50 balls and four clubs, then reads one shot at a time and taps hit or miss.
- A coach on a tablet planning a lesson block: builds a blocked warm-up then a shuffled block for a student, shares the URL.
- A golfer on a laptop before buying a bucket: reads why the order matters and how strong the evidence is.

## Inputs

| Input | Range | Default | Notes |
|---|---|---|---|
| Balls | 10 to 200, step 5 | 50 | Presets 25, 50, 100 from bucket sizes (S21). Design choice |
| Clubs or shots | 1 to 8 from a list (driver, woods, hybrid, 3i to 9i, PW, wedges, chip, pitch, putt 1 m / 2 m / 3 m) | driver, 7i, PW, 50 yd pitch | Design choice |
| Targets | 1 to 3 per club (left, centre, right flag) | 2 | Design choice; studies use 2 to 4 variations (S19) |
| Level | high, mid, low handicap | mid | Sets the most balls in a row, S18 |
| Order | blocked, mixed (blocks then shuffled), shuffled | by level | See the model |
| Seed | integer | from the date | So the share URL reproduces the list |

## Outputs

- **Headline (the focal element)**: the next shot, large: "Ball 7 of 50: 7-iron, right flag", with hit and miss buttons under it. On a phone this is the first screen; hero art sits smaller than it (playbook c6).
- **Session strip**: the whole list as numbered chips grouped in runs, so the reader sees where clubs change. Each run shows its club once; one precision, no wrapping inside a chip.
- **Scorecard**: hits per club and in total, with the caution placed before the totals at every width: "Expect a lower range score in shuffled order. In the putting study the random group scored worse in practice and better a week later (S4)."
- **What the research says**: three rows, each source named beside its value: all studies 0.63 (S1), applied settings 0.23, not significant (S2), golf studies putting and chipping with novices (S6). A plain-language reading of SMD. Then the skill note: one putting study read secondhand favoured blocked for novices and random for skilled golfers (S15, not read), and the challenge point idea (S16).
- **Why these settings**: the most-in-a-row rule from S18 by level, no club twice in a row in shuffled order (S11), the ball presets (S21) as facility sizes, not a recommendation.
- **Coach card**: start a new skill blocked, move to mixed when the coach judges the student ready (a design choice with no threshold; S18 aims for about 70% good shots in practice and gives no cue to switch), keep the range score out of any progress claim, and check on the course.
- Share URL with every input and the seed. A print view of the shot list.

## The model

1. `max_run(level)`: high 5, mid 3, low 3 (S18). Low-handicap technique work allows 6 (S18), out of scope for v1.
2. `blocked(balls, shots)`: each shot (club x target) in turn, balls split in equal shares, remainder to the first shots.
3. `shuffled(balls, shots, seed)`: same per-shot counts as blocked; order from a seeded PRNG (mulberry32 or similar, same in Python and JS) with two rules: no same club twice in a row when more than one club is chosen (S11), and a club change at least every `max_run` balls. With one club, targets rotate instead.
4. `mixed(...)`: the first 20% of balls blocked (rounded to whole balls), the rest shuffled. Design choice, after the increasing schedule in S8.
5. Default order by level: high, mixed; mid, mixed; low, shuffled (S15, S16, labelled as weak evidence). The reader can override.
6. `scorecard(hits)`: hits and attempts per shot and in total, as whole numbers and a whole percent.
7. Out of scope for v1: prescribing what to practice (tool 007's job), any yardage or dispersion model, any score or handicap claim (G2), timers (G4: no measured time per ball).

### Code changes this implies

- Python: `analysis/022-practice-shuffler/shuffler.py` (the generator and its rules), tests, `export.py` writing `results/` (the research values, the S18 rule table, the bucket presets) and a parity fixture of sessions across seeds, levels and orders.
- JS: a new page at `site/practice-shuffler/` with `shuffler.js` matching the Python list for list, parity check, prerender entry. No shipped tool changes.

## Reference values

| Figure | Value | Source |
|---|---|---|
| Retention, all studies | SMD 0.63 (0.33 to 0.93), 54 studies, 2068 people | S1 |
| Retention, applied settings | SMD 0.23 (-0.16 to 0.62), not significant | S2 |
| Retention, laboratory | SMD 0.92 (0.48 to 1.36) | S2 |
| Transfer, applied | about 0.37 (-0.02 to 0.69), not significant | S5 |
| Golf trials on practice order | 5, all putting | S6 |
| Putting, random vs blocked, 72 h retention | 34.72 vs 45.85 cm, d = 1.18 | S11 |
| Most balls in a row | high hcp 5, mid 3, low 3 | S18 |
| Good shots to aim for | about 70% | S18 |
| Bucket sizes | 25 to 40 small, 50 to 80 medium, 100 to 120 large | S21 |

## Page outline

URL `site/practice-shuffler/` (unlisted until promotion: no nav link, no sitemap entry).

1. Title and one-line answer: "Mix clubs and targets so no shot repeats, and expect a worse range score for it. The lab gain is medium; on the range it is small and unproven."
2. Balls, clubs, level, and the headline next shot: first screen on a phone.
3. Session strip.
4. Scorecard, caution first.
5. What the research says.
6. Why these settings.
7. With a student: the coach card.
8. Sources and assumptions: design choices listed, S15 and S25, S26 not read, gaps G1, G2.

## Done, as a coach sees it

- On a tablet I set 50 balls, driver, 7-iron, PW and a pitch, two targets, mid handicap; I get a mixed list where no club repeats back to back after the blocked start and no run passes 3 balls.
- I switch to blocked and the per-club counts stay the same; only the order changes.
- I share the URL and the student's phone shows the same list.
- I tap through 10 shots on a phone; the scorecard counts them and the caution sits above the totals.
- The research card shows 0.23 not significant for applied settings beside 0.63 overall, and the page never promises a lower score or handicap.
- Every number cites a source entry; every default with no source says "design choice".

## Open questions for the evaluator's contract

1. **Default order by level.** Use S15 (blocked for novices) through a mixed default for high handicaps, or shuffled for all levels with S1 as the basis. S15 was not read.
2. **The mixed split.** 20% blocked then shuffled (design choice after S8), or a serial middle stage as S8's increasing schedule ran it.
3. **Effect size wording.** Show SMD numbers with a plain reading, or words only ("medium", "small, not significant") with numbers in the sources.
4. **Scorecard persistence.** Hits kept in the URL (shareable, long) or in the page only (lost on reload).
5. **PRNG.** Name the generator and the seed rule so tests can fix sessions, or test the rules (counts, no repeats, run caps) and leave the order free.
