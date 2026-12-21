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

## 2026-12-21, builder, stage:build

- `aim.py` imports 003 (`data`, `model`): kappa from `data.solid_strike_sigma_iso_ft`, `_anisotropy_split`, `MISHIT_PCT`/`MISHIT_SHORT_FRAC`, `_green_strokes` (vectorized copy of its formula, checked to 1e-9), `MISSED_UP_AND_DOWN_STROKES`. 65 contract tests pass.
- `best_aim` search: coarse lattice (2 yd, n_grid 21), compass search at n_grid from the 2 best lattice points (1, 0.5, 0.25, 0.125 yd), then flag and center. Ranking uses expected strokes rounded to 1e-12 so Python and JS break near-ties alike.
- Model says 15 at 150 yd on the default preset: aim about 9 yd left and 3 yd long of the flag, 3.74 strokes, 0.15 better (the contract's M8). The page prints the model's numbers.
- `export.py` writes `site/aim-sandbox/data/aim.json`, the parity fixture and `results/` (published.json, dispersion_by_handicap.csv).
- Page: `site/aim-sandbox/index.html` (tool page per the contract), `aim.js` (port), `app.js`, `aim.css`. Search runs on the main thread: about 180 ms at 4x CPU throttle, so no worker. Hero slot reserved, empty.
