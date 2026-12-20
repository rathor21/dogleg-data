# 005 build notes

## 2026-12-20 08:2x UTC, conductor, stage:spec

- Picked #74 under charter rule 4: no backlog order in Org state, and #74 ranked first on demand in the study handoff (#72).
- Researcher (Sonnet 5.5) wrote SOURCES.md: S1 to S24, about 24 web requests. No page held agent instructions. Subagent held no add_repo tool.
- Conductor checked the CIPM density arithmetic: 1.2250 (dry, 15 C), 1.1996 (dry, 70 F), 1.1940 (70 F, 50% RH, matches 004's 1.194).
- First model run (004 flight.simulate with CIPM density and Sutherland viscosity, presets unchanged): driver PGA +1.04 yd per 10 F, +2.77 yd per 1,000 ft; amateur driver +0.87 per 10 F; 9-iron PGA +1.50 per 10 F. Temperature effect sits at the low end of the field band; field data mix in ball temperature (S23). Table in SPEC.md.
- Gaps to keep: Titleist figures read via search summaries only (HTTP 403); USSA-1976 primary scan has no text layer; no USGA ball-temperature figure; wind not sourced.
- Next: evaluator writes the contract. Then builder: air.py, JS air parameter without changing the lab's output.
