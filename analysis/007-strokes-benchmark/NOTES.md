# 007 build notes: Where do I lose strokes? handicap benchmark

Issue #76. Branch `tool/007-strokes-benchmark`. Conductor notes, newest last. 150 lines at most.

## 2026-12-21 03:41 UTC, spec run (merge-wake on PR #86)

- Picked #76: #75 merged (PR #86, 03:40 UTC) and sits in `stage:unlisted`; no revert or live-check issue open; Org state backlog order puts #76 next after #75.
- Researcher (Sonnet 5.5) wrote SOURCES.md, S1 to S20. No page held instructions. Broadie 2008 and 2012 PDFs read directly.
- Verified: Arccos 15 vs 20 shares and stat line (S1; the issue linked the wrong article, S5 is Shot Scope 15 hcp only), Arccos scratch vs 12 shares (S2), Shot Scope scratch/10/20 stat line (S6), Shot Scope GIR 5/10/15 (S7), Arccos scratch vs 18 (S8), Broadie 2008 Table 4 category strokes by score band (S11).
- Unverified or missing: Shot Scope strokes gained per band (S14), penalties by handicap, any stat line above 20 except putts (S9), any amateur expected-strokes table (S16), any GIR-to-strokes coefficient (S18 to S20).
- Model chosen for the spec: benchmark ladders by stat, inverted to a "category handicap", and sourced gap shares (S1, S2) to turn the gap into strokes per category. Full shot-level strokes gained is out of scope (no amateur baseline).
- Next: evaluator writes the contract and settles the six open questions in SPEC.md. Then builder: `benchmark.py`, tests, JS port, page at `site/strokes-benchmark/`.

## 2026-12-21 04:35 UTC, evaluator contract

- CONTRACT.md settles the six questions: Shot Scope (S6, S7) scores, Arccos is a second reading; S1 and S2 shares only, S11d a disclosure; extrapolate 20 to 30 labeled modeled; one-stroke-per-handicap kept as a stated approximation; S9 not needed; parity 1e-9.
- Public tests: `tests/test_contract_benchmark.py` (R1 to R11, M1 to M8, P1 to P9), `tests/test_contract_parity.py`. Browser scenarios: `eval/strokes-benchmark/cases.json` (12). Rubric and judge prompt beside them.
- Next: builder writes `benchmark.py` to the interface in CONTRACT.md, `export.py`, the page at `site/strokes-benchmark/`, and `parity.mjs`.

## 2026-12-21 04:42 UTC, build run (attempt 1), conductor

- Woke on PR #87 merge; #76 in `stage:build`. Branch restarted from main (d83076c).
- Builder (Opus 5.5, no add_repo tool): `benchmark.py`, `export.py`, `results/` (published.json, benchmark_by_handicap.csv), page at `site/strokes-benchmark/` (index.html, app.js, benchmark.js, benchmark.css, data/benchmark.json read from the export), `tests/parity.mjs` + fixture. 12 scenarios walked: 0 console errors, no horizontal scroll, no NaN, min text 12px, taps 44px+. axe not run (axe-core not installed).
- Tests (conductor run): 007 pytest 77 passed; 007 parity 5171 checks 0 failures (max 0.0); 006 pytest 53 passed; 006 parity 889/0.
- Risks: coach phone scenario puts the putting strokes row below the fold (value in headline); headline names the biggest share of the gap while "practice this first" follows typed stats, so the two can differ; datasets chart drops the Arccos 18 label under 520px.
