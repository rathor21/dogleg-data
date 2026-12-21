# 006 build notes: Distance by handicap gapping chart

Issue #75. Branch `tool/006-club-gapping`. Conductor notes, newest last. 150 lines at most.

## 2026-12-21 01:45 UTC, spec run

- Picked #75: #74 went live (PR #83 merged 01:41 UTC), backlog order in Org state puts #75 first.
- Researcher (Sonnet 5.5) wrote SOURCES.md, S1 to S15. Holds no add_repo tool. No page held instructions.
- Verified: TrackMan driver speed by handicap (S1 men, S2 women); Shot Scope 7-iron by handicap via Golf Monthly (S4 men, S5 women), PW (S6, non-monotonic). Unverified: USGA R22-01 (403), Shot Scope driver carry, Golf Digest speed ratio.
- Conductor ran the 004 model with the amateur ladder scaled to S1 driver speed. Model 7-iron runs 12 to 18 yd under S4 at every band; PW 11 to 19 yd under S6. Logged as an open calibration question in SPEC.md.
- Next: evaluator writes the contract. Then builder: `gapping.py`, tests, JS port reusing `site/ball-flight/flight.js`, page at `site/club-gapping/`.
