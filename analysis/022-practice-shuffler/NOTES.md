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
