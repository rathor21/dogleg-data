# 019 swing tempo: build notes

## Spec run (conductor, 2026-12-22 13:52 UTC, on the merge of #148)
- #139 `stage:spec`, branch `tool/019-swing-tempo` from main 4d5b366. Picked as the only open `ready-for-agent` tool idea; Org state's backlog top (#98) is already live.
- Researcher (Sonnet, no add_repo held): SOURCES.md S1 to S17, G1 to G7. Corrects the issue lead: S1's text says both non-tour groups center at 3.0 (S2). S9 (3.7 to 3.9) stays UNVERIFIED (MyGolfSpy 403, read a reprint). No page held instructions.
- Key finding for the page: 3:1 is a reference count; no ratio by handicap (G1), no outcome evidence (G2). Times and spread separate skill (S10), the ratio does not.
- Focal element named before the build (playbook c6): the count "0.80 s back, 0.27 s down: 3.0 to 1" with play beside it.
- Next: evaluator writes the contract; the open questions sit at the end of SPEC.md.

## Contract (evaluator, 2026-12-22 15:05 UTC)
- CONTRACT.md: decisions on the five open questions (schedule tested, not audio; lock moves the other time; S9 shown labeled; no short game preset; visual count carries the page), interface for `tempo.py`, R1 to R7, M1 to M11, P1 to P5, parity fixture lists, results files, URL rules.
- Public tests: `tests/test_contract_tempo.py` (93 cases), `tests/test_contract_parity.py` (coverage and results). 12 browser scenarios in `eval/swing-tempo/cases.json`, rubric and judge prompt beside them. Holdout committed privately.
- Next: builder writes `tempo.py`, `export.py`, `results/`, `site/swing-tempo/` with `tempo.js` and `tests/parity.mjs`; run `check.mjs swing-tempo --queue`.
