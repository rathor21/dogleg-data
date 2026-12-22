# 017 build notes: putt start-line lab

Conductor notes, newest last. 150 lines at most; older attempts trimmed to one line.

## 2026-12-22 spec run (conductor, 09:43 UTC, on the merge of #140)
- Picked #137: #140 (016) merged as 34c49a9 and #118 moved to `stage:unlisted`, so no tool in flight. No revert or live-check issue, `stuck` empty, no demand study open. Org state's backlog order names only #98 (shipped) and the publisher has not ranked #137 to #139; #137 carries the only "Demand: strong" (#138, #139 medium).
- Overlap check: 012 covers speed and capture, 015 make odds by length and handicap. Neither weighs face against path.
- Researcher (Sonnet), no add_repo held, wrote SOURCES.md S1 to S18. No page held instructions; a web search result carried a "REMINDER" to list sources (tool text, ignored). HTTP 403: Quintic site copy, GolfWRX, PAAH proof PDF, USF repository; 404: one guessed MacKenzie address.
- Best inputs: S1 Karlsen 2008 full text (0.83/0.17, 0.034 deg/mm, elite start SD 0.59, regression 0.027 x hcp + 0.54 for +6 to 10), S10 MacKenzie 2011 (31 amateurs, face SD 0.99 at 4 m, derived start SD 0.87), S17 effective width from 012 S6.
- My check: start-line-alone make, centred: 0.39 deg at 4 m dying 95.3% (S1 claims about 95%); 0.87 deg at 4 m firm 50.0%.
- Gaps: no spread by handicap band past 10; S1 relative to aim vs S10 relative to target; impact sign UNVERIFIED.
- Same run: 016 follow-ups PR #142 (scale bar strip, S10 rows on the card, two playbook lessons).
- Next: evaluator writes CONTRACT.md. Then builder, artist, writer, search specialist.

## Build run (conductor, 2026-12-22 10:45 UTC, on the merge of #143), attempt 1
- Contract merged with #143 (5d74cd0); #137 `stage:build`. Fresh branch `tool/017-putt-start-line` from main.
- Focal element named before the build (playbook c6): the start direction "Starts 0.83 deg right" with the result at the hole beside it, no larger. Hero art smaller than it.
- Builder (Opus, no add_repo held): 6b0a36e model, 77d3a77 export/JS port/parity, 55c1687 page (unlisted, empty `#hero` slot hidden on phone), 88bfe89 prerender. pytest 80 passed; parity max dev 1.06e-12; check.mjs putt-start-line exit 0 (16 states); prerender second run unchanged.
- Builder's risks: picture stretched sideways so the hole is an ellipse to scale across only; phone spread chips reach y 780 of 844, speed note below the fold; laptop "Starts 0.33 deg left" wraps; metric chart note says "2 to 20 ft"; parity fixture 911 KB.
