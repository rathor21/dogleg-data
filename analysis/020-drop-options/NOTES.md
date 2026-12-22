# 020 drop options: build notes

## Spec run (conductor, 2026-12-22)
- #153 `stage:spec`, branch `tool/020-drop-options`. SOURCES.md S0 to S17, G1 to G5; SPEC.md with five open questions. Spec PR #160.

## Contract (evaluator, 2026-12-22 17:10 UTC)
- CONTRACT.md: decisions (linear between the S11 rows SOURCES.md prints; one MODELED handicap scale on every lie; diagram in club-lengths with no yard length; ties on equal printed totals; E-5 off by default), spot and lie rules, presets per situation, interface for `relief.py`, R1 to R8, M1 to M14, P1 to P6, URL rules with the decoding rule stated, parity fixture lists, results files.
- Public tests: `tests/test_contract_relief.py` (39 cases), `tests/test_contract_parity.py` (coverage and results). 12 browser scenarios in `eval/drop-options/cases.json`, rubric and judge prompt beside them. Holdout committed privately.
- Focal element: the headline "Back-on-the-line: 1 + 3.74 = 4.74 strokes to hole out" with "0.16 better than lateral drop".
- Next: builder writes `relief.py`, `export.py`, `results/`, `site/drop-options/` with `relief.js` and `tests/parity.mjs`; run `check.mjs drop-options --queue`.
