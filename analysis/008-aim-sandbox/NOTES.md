# 008 build notes: aim sandbox

Issue #14. Branch `tool/008-aim-sandbox`.

## 2026-12-21 05:40 UTC, conductor, stage:spec

- Took #14 from the backlog order (#76 moved to stage:unlisted when PR #88 merged 05:40 UTC).
- Researcher (Sonnet) wrote SOURCES.md, S1 to S9. Tool check: no add_repo tool held. No page held instructions.
- Key finding: no source gives approach-iron lateral and depth SD by handicap. Closest primary is Broadie 2008 Table 1 direction SD (tee shots, score bands). The 003 ratio method stays the lean; the contract decides.
- Wrote SPEC.md. Next: evaluator writes the contract. Follow-up for the researcher if the contract asks: Broadie and Ko 2009 parameters (PDF did not download).

## 2026-12-21 06:45 UTC, evaluator, stage:contract

- Wrote CONTRACT.md, `tests/test_contract_aim.py` (65 cases) and `tests/test_contract_parity.py`, `eval/aim-sandbox/` (12 scenarios, rubric, judge prompt). Answered the six open questions in CONTRACT.md.
- Builder: start from CONTRACT.md "Interface the tests import". `aim.py` imports 003; the tests pin 003 reuse to 1e-9.
