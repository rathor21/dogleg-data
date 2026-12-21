# 009 build notes: shots-received converter

Issue #99. Branch `tool/009-shots-received`.

## 2026-12-21 16:40 UTC, conductor, stage:spec

- Took #99. No backlog order written by the publisher yet, so the conductor picked the open `tool-idea` with the strongest demand evidence: #99 has the broadest autocomplete demand (37 phrasings across "course handicap calculator", "what is my course handicap", "how many shots does a 15 handicap get") and a primary-source formula. #96 and #97 reuse ball flight but show less demand; #98 is on hold (roll deceleration unsourced).
- Researcher (Sonnet) wrote SOURCES.md, S1 to S9, from the Rules of Handicapping PDF (SCGA-hosted) and randa.org. Tool check: no add_repo tool held. No page held instructions.
- Key findings: allowances apply to the unrounded Course Handicap, PH rounds .5 up (S1b, S1c, S2). Appendix C allowances logged (S3). Stroke allocation repeats SI 1 at 19, 37, 55 (S6).
- Gaps: PDF edition reads 2020; slope range 55 to 155 and the 14.2 / 28.7 averages are search-summary only (UNVERIFIED); no named-course ratings.
- Wrote SPEC.md. Next: evaluator writes the contract and answers the six open questions.

## 2026-12-21 17:43 UTC, evaluator, stage:contract to stage:build

- Contract in CONTRACT.md, public tests in tests/ (78 model cases plus parity and published-results checks), 12 browser scenarios and the rubric in eval/shots-received/. Holdout written.
- Open questions settled: build now on the read PDF; half away from zero for plus halves, stated on the page; slope 55 to 155 as input bounds only; 9-hole by 18-hole indexes; no average Index line; integers exact, floats 1e-9.
- Watch: the allowance goes on the unrounded Course Handicap (M6), and float noise must not flip a half (M10). results/published.json must hold every number the page prints, keyed by scenario id (the #100 lesson).

## 2026-12-21, builder, stage:build

- shots.py to the contract interface; round_handicap adds 1e-9 before the floor so M10 reads 3; the allowance goes on the unrounded Course Handicap (M6).
- export.py writes the parity fixture, results/published.json (default plus every case id, with the exact headline, card and match strings the page prints) and the allowances table into index.html between markers. parity.mjs checks that table against published.json.
- Page at site/shots-received/index.html (shots.js, app.js, shots.css), unlisted. Hero slot left as a hidden figure with the img commented out (art/hero-720.webp, hero-1376.webp), so the page makes no 404 request until the artist adds the files.
- A plus Playing Handicap reads "You give N shots back"; the tee table prints "N back"; the strip and the match table keep the "+N" handicap form.
