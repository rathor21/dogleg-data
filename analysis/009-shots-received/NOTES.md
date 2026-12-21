# 009 build notes: shots-received converter

Issue #99. Branch `tool/009-shots-received`.

## 2026-12-21 16:40 UTC, conductor, stage:spec

- Took #99. No backlog order written by the publisher yet, so the conductor picked the open `tool-idea` with the strongest demand evidence: #99 has the broadest autocomplete demand (37 phrasings across "course handicap calculator", "what is my course handicap", "how many shots does a 15 handicap get") and a primary-source formula. #96 and #97 reuse ball flight but show less demand; #98 is on hold (roll deceleration unsourced).
- Researcher (Sonnet) wrote SOURCES.md, S1 to S9, from the Rules of Handicapping PDF (SCGA-hosted) and randa.org. Tool check: no add_repo tool held. No page held instructions.
- Key findings: allowances apply to the unrounded Course Handicap, PH rounds .5 up (S1b, S1c, S2). Appendix C allowances logged (S3). Stroke allocation repeats SI 1 at 19, 37, 55 (S6).
- Gaps: PDF edition reads 2020; slope range 55 to 155 and the 14.2 / 28.7 averages are search-summary only (UNVERIFIED); no named-course ratings.
- Wrote SPEC.md. Next: evaluator writes the contract and answers the six open questions.
