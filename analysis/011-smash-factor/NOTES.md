# 011 build notes: smash factor check

Conductor notes, newest last. 150 lines at most; older attempts trimmed to one line.

## 2026-12-21 spec run (conductor)
- Picked #97: no tool in flight, no revert or live-check issue, no demand study open, no backlog order written. #98 holds until a roll-deceleration source exists, so #97 carried the strongest ready demand evidence.
- Researcher (Sonnet 5.5) wrote SOURCES.md, S1 to S23. Tool list checked: no add_repo. No page held instructions.
- Key traps: TrackMan amateur smash does not equal its ball/club averages (1.44 vs 1.415); no amateur iron or wedge smash source; lab strike loss runs well above the R&A robot data for a modern driver (S19); usga.org returned 403, Distance Insights Report unread.
- SPEC.md written; six open questions for the contract.
- Next: evaluator writes CONTRACT.md. Then builder, artist, writer, search specialist.

## Contract, 2026-12-21 22:40 UTC (evaluator)
- CONTRACT.md settles the six open questions: robot data (S19) leads the strike panel, lab figure disclosed in one line; forced smash by scaling the lab's center shot (equals the lab's `params` path, P3); S1 shown as published with the 1.415 ratio note; no maximum smash printed, warning above 1.50; published handicap columns only; parity 1e-9 arithmetic, rel 1e-7 flight.
- Finding: at 94 mph and 133 mph the model carries 204.57 yd; the 14.5 rung (1.44) adds 5.21 yd, scratch (1.49) 15.16. The lab's own amateur driver smash at center is 1.454.
- Public tests: `tests/test_contract_smash.py` (89 cases, green against a throwaway prototype, not committed) and `tests/test_contract_parity.py`. Browser: `eval/smash-factor/` 12 cases, 8 claims. Holdout committed to the private repo.
- Next: builder writes `smash.py`, `export.py`, `results/`, and `site/smash-factor/`. No change to `site/ball-flight/` or `analysis/004-ball-flight-laws/`. If spin parity misses on the lab's rounded spin trim, copy 010's fix (full-precision preset in the tool's own data file).

## Build attempt 1, 2026-12-21 23:06 UTC (conductor)
- Builder (Opus 5.5), cb9407b: `smash.py`, `export.py`, `results/` (published.json default + 12 case ids, rungs.csv 315 rows), `site/smash-factor/` (index.html, smash.js, view.js, app.js, smash.css, data/smash.json, tests/parity.mjs, fixture price 220 / shot 144 / strike 6). Tool list held no add_repo.
- Conductor re-ran: pytest 011 93 passed; 011 parity OK (max diff 3.3e-10); 004 parity OK; no diff under `site/ball-flight/`, `analysis/004-ball-flight-laws/` or `site/sitemap.xml`.
- `data/smash.json` holds full-precision amateur presets for all 12 clubs: the lab's rounded presets.json misses spin parity on 1,730 checks.
- Builder's open points: face drawing width is an unsourced sketch (page says so; height 53 mm per S18); axe not run (not installed).
