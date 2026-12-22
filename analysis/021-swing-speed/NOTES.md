# 021 swing speed gain calculator: build notes

## Spec run (conductor, 2026-12-22 ~17:55 UTC)
- #154 `stage:spec`, branch `tool/021-swing-speed` from main 0d3d378. Backlog order in Org state put #154 at the top once 020 went to `stage:unlisted`.
- Researcher (Sonnet, no add_repo held): SOURCES.md S1 to S24, G1 to G7. usga.org refused every PDF (403), so S6 (2.84 yd per mph) stays UNVERIFIED; R&A copies on assets.randa.org loaded (S11, S13, S16, S17). No fetched page held instructions aimed at an AI.
- Key finding: vendor yards-per-mph figures are ceilings (S1, S3); the 004 model gives about 3.1 carry and 2.1 total per mph at 93 to 95 mph (S8, MODELED). Score value from R&A/USGA R56: 0.0070 strokes per yard per hole, amateur (S16). Training: pooled controlled +2.3 mph, low certainty (S20).
- SPEC.md with five open questions for the contract: yards per mph (model or range), carry or total, strokes by handicap, default gain, S6 on or off the page.
- Focal element proposed: "+5 mph: about 10 yd longer, worth about 1.0 stroke a round".
- `check.mjs --queue`: pass, 77 entries. No page yet.
- Next: evaluator writes the contract.

## Contract (evaluator, 2026-12-22 ~19:05 UTC)
- CONTRACT.md: the five open questions decided (004 model total in the headline with the published range beside it; total, not carry; one amateur strokes figure, Tour line from 110 mph; default gain 5; S6 off the page), plus range 75 to 125 mph (the 004 roll cap sets total below 75), whole mph, gain in club mph, printed values first.
- Public tests: `tests/test_contract_speed.py` (constants, R1 to R8, M1 to M11, P1 to P6, URL rules) and `tests/test_contract_parity.py` (fixture coverage, `results/` files). They fail until `speed.py`, `export.py` and the page exist.
- Browser scenarios `eval/swing-speed/cases.json` (12: four phone, one phone landscape, four tablet, three laptop), rubric and judge prompt in `eval/swing-speed/`.
- Holdout written in the evaluator's private repo. Next: the conductor builds.
