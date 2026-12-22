# 022 range session shuffler: build notes

## Spec run (conductor, 2026-12-22 ~19:55 UTC)
- #156 `stage:spec`, branch `tool/022-practice-shuffler` from main 342137e. Backlog order in Org state (#153, #154, #156, #155) put #156 at the top once 021 went to `stage:unlisted`.
- Researcher (Sonnet, no add_repo held): SOURCES.md S1 to S26, G1 to G7. pga.com 403 (S25 UNVERIFIED); wwwb.golfcanada.ca did not resolve (S26 UNVERIFIED). No fetched page held instructions aimed at an AI.
- Key facts: retention SMD 0.63 overall (S1), 0.23 not significant in applied settings (S2); golf trials are putting and chipping with novices (S6); no full-swing study (G1); no score or handicap study (G2). S18 gives the most-balls-in-a-row rule by level.
- SPEC.md written: generator with seeded shuffle, no model reuse; five open questions for the contract.
- Next: evaluator writes the contract on PR "022 spec".

## Contract (evaluator, 2026-12-22 ~21:15 UTC)
- CONTRACT.md, `tests/test_contract_shuffler.py` (98 cases), `tests/test_contract_parity.py`, `conftest.py`, `eval/practice-shuffler/` (13 cases, rubric, judge prompt). Holdout written in the private repo.
- Decisions: default order by level as the spec, labeled weak evidence; mixed = 20% blocked start in round-robin runs of at most max_run, then a shuffled tail; SMD numbers with a plain reading; scorecard in the URL (`r`); the tests check rules, not order, and parity pins the order.
- Rules shown satisfiable on 151,632 sessions with a reference order. Shot split is target-major so club totals differ by at most one ball.
- Next: conductor builds `shuffler.py`, `export.py`, `site/practice-shuffler/`.

## Build attempt 1 (builder, 2026-12-22)
- Built `shuffler.py`, `export.py`, `results/` (published.json, research, golf, rules, presets CSVs) and `site/practice-shuffler/` (`index.html`, `shuffler.js`, `view.js`, `app.js`, `practice.css`, `tests/`). `practiceShuffler()` added to `scripts/seo/prerender.mjs`; no other shipped file changed.
- Generator: mulberry32, draw = output x total // 2^32. Each pick skips a group that would leave the rest impossible to order, and weights by balls left. Mixed start: one flag per run, next flag on the next round.
- Focal element: `#next-shot`, fixed three-line height on phone so Hit and Miss never move. The setup follows it at every width; under 700 px, and in phone landscape, it folds behind one control that names all five values.
- Strip: one grid of equal chips (4 columns phone, 10 tablet and laptop, 15 on laptop past 60 balls); a run spans its chips with the club once above; blocked start tinted with rules. Hit = filled denim, miss = dashed oxblood, next = clay outline, with a key. 200 balls on a phone runs about 3,300 px long, no sideways scroll.
- A setup change, New order or New session clears `r`; "Bring it back" restores the whole earlier state until the next result. The setup warns first. Level change moves the order only when the reader is still on the old level's default.
- New session ignores taps for 600 ms after the last ball (double tap). Focus goes to the headline when Hit and Miss leave; the headline is aria-live.
- Caution also sits before the running tally in the answer card. In blocked order it reads "A range score is no proof of learning (S4)".
- `tests/parity.mjs` also checks the research, golf, rule and preset figures typed into `index.html` against `results/`.
- Hero slot `#hero` empty and hidden; artist adds `has-art`, the img and the og:image tags.
- Results: pytest 106 passed; parity OK; prerender second run unchanged on all 15 pages; `node scripts/org/check.mjs practice-shuffler` exit 0 (tests, parity, page in 16 states), run with CHROME_PATH=/opt/pw-browsers/chromium.
- Self-check (Playwright, all 13 cases at their viewports, screenshots read): no sideways scroll, no target under 44 px, no clipped chip. Bottom of Hit and Miss: 413 of 844 phone, about 206 of 390 landscape. Setup controls on one row share top edge and height (47 px). Drove Hit, Miss, Undo, finish, new session, restore, every setting, reload, shared link, Back, print PDF.
- Open risks: judge and holdout not run. "Your range is closer to this row" (applied settings) is our reading, not a source line. On laptop the why card ends about 140 px above the research card's end. Screen reader not tested.
