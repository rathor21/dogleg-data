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

## 2026-12-21, artist

- Model: `gemini-3-pro-image` (generateContent, aspectRatio 16:9), 3 generations; picked v2: an imaginary course seen from behind a wide first tee, one row of tee markers in five colours (oxblood, denim, clay, cream, ink) in front, and nine holes with clay pennants receding over rolling hills like the columns of a scorecard. Full bleed, 0 green px, no text. Subagent held no add_repo tool.
- Art: `site/shots-received/art/hero-1376.webp` (38 KB, 1376x508) and `hero-720.webp` (19 KB, 720x266), cropped from y 150 to 658 of one 1376x768 image, no retouch. Tablet banner shows the full crop (markers and flags); at 1100 px and up the banner height is clamp(96px, 100vh - 812px, 220px) at object-position 50% 12%, so the row of flags shows. Hidden and lazy below 700 px, on landscape phones, at 700 to 1099 px under 1000 px tall, and at 1100 px and up under 908 px tall (the 009 answer card is 579 px tall, so 008's 820 px cut would push its foot below the fold); print hides it. og:image, og:image:width/height/alt, twitter:card summary_large_image and twitter:image added.
- Checks: Playwright 390x844, 844x390, 820x1180, 1280x800, 1440x900 (plus 1180x820, 1024x768, 768x1024, 1024x1366, 1366x768, 1920x1080, 1440x908, 1440x960, 1280x1024): no console errors, no failed requests, no horizontal scroll. `#answer` sits on the first screen at each size except 844x390 (card 402 px in a 390 px viewport) and 1366x768 (foot at 789 px); both have no hero, so the art does not cause them. Banner shows at 820x1180, 768x1024, 1024x1366, 1920x1080, 1440x908 and up. Parity 5421/0, pytest 81 passed.
- Prompt v2 (kept): house context block from Gemini_Image_Prompts.md (palette plus saddle tan #8A7F6E, never green or yellow), then "A wide horizontal retro travel-poster illustration, like a 1970s screen print, of an imaginary golf course seen from a low elevated angle just behind a wide first tee. Across the lower middle of the picture, the flat saddle tan tee box holds one long horizontal row of chunky round tee markers spread evenly from left to right, each pair a different colour: oxblood, faded denim blue, baked clay orange, cream, ink black. Beyond the tee, many holes spread out over rolling layered hills and recede into the distance, each a cream fairway ribbon with a small tan green and one thin ink flagstick with a clay pennant, the flags set at a steady rhythm across the whole width of the picture, smaller and smaller toward the horizon, like the columns of a scorecard. Rough bands in saddle tan and clay, never green. Ink tree silhouettes between the holes, one small faded denim pond, a low clay sun, a calm cream sky. The artwork bleeds off all four edges of the canvas: turf, rough and trees run off the left, right and bottom edges with no cream margin, no border, no vignette, no strip at any edge. No text, letters, numbers, logos, frame or people."
- Rejected: v1 (markers stacked in a column and every flag lined up on one fairway, reads as one hole). v3 (one dogleg hole with markers as a ladder; good, but nothing of the many-holes rhythm, and the hole sits too low for the laptop band).

## Writer

- Page prose: rewrote the lede in `site/shots-received/index.html` into two paragraphs (the question the tool answers, how a coach or partner uses it, where the figures come from). No numbers, ids, tables or contract-fixed text changed.
- Posts 009-01 to 009-05 appended to `docs/agents/post-queue.jsonl`, all `after: stage:live`, screenshots in `launch/009-social/` (01 #answer, 02 #tees, 03 #answer plus Index, 04 #match, 05 #breakdown). Only 009-05 carries the link.
- No LinkedIn draft: it qualifies when the tool is promoted to live.

## 2026-12-21, search

- Search (Sonnet 5.5, no add_repo or repo-attach tool held): `<head>` of `site/shots-received/index.html` finished: title "How many shots do I get? Course Handicap calculator · Dogleg Data", description, canonical `https://doglegdata.com/shots-received/`, OG/Twitter title and description (artist's og:image kept), JSON-LD WebApplication + WebPage, `site/llms.txt` line. No robots meta, as for 007 and 008. Phrasing follows the #99 autocomplete evidence ("how many shots does a 15 handicap get", "course handicap calculator"); every description claim traces to the lede, the cards or `#allowances`. Body, numbers and ids untouched. Not worked into the head: "playing handicap vs course handicap" and "course rating vs slope" live in the `#allowances` and `#breakdown` headings; the evaluator may want an FAQ block at promotion.
- Internal links: 008 added no inbound links before promotion (its list was held in NOTES; the home card landed in the promotion commit dde3503). Followed that, so none added. The page already links out to `/strokes-benchmark/`. Inbound links to add after promotion, all to `/shots-received/`:
  - `site/strokes-benchmark/index.html`, anchor "how many shots you get on this course", near the handicap picker or the about text.
  - `site/club-gapping/index.html`, anchor "the shots you get on your course", in the about text.
  - `site/tee-shot-distance/index.html`, anchor "Course Handicap calculator", in the closing takeaway.
  - `site/index.html`, anchor "Shots received calculator", in the tools list and the tools hub card.
- Held for promotion: sitemap block (weather-carry format):
  ```
    <url>
      <loc>https://doglegdata.com/shots-received/</loc>
      <lastmod>(promotion date)</lastmod>
      <priority>0.9</priority>
    </url>
  ```

## 2026-12-21 18:20 UTC, conductor, build attempt 1

- Crew: builder (Opus), artist (Opus), writer (Sonnet), search specialist (Sonnet), one at a time. Each listed its tools: none held add_repo. No web page held instructions.
- Conductor checks: pytest 009 81 passed; 002 58, 005 50, 006 53, 007 77, 008 67 passed (004 needs scipy here, 003 is long-running: both untested this run, unchanged). Parity: all six shipped parity.mjs pass; 009 5421 checks, 0 failures.
- eval/lab/run.mjs hard checks (builder, no judge): 12 scenarios, 0 console errors, 0 serious axe failures.
- Open: no judge score yet (the evaluator's gate runs it). At 844x390 and 1366x768 the bottom of #answer falls below the fold with no hero shown; try a tighter answer card if the judge marks it.
- Next: the evaluator's gate on the build PR.

## 2026-12-21 19:20 UTC, conductor, build attempt 2

- Gate FAIL on 7cfaf63 (judge 0.906): prose, "than the your tee" at app.js:535.
- Fix, by the conductor, no crew: new `teeRef()` writes "your tee" and "your 9 holes" without "the", other names with "the" ("the sample tee"). Small field on: the allowances table's individual stroke play row reads "100% (field under 30)" while highlighted, 95% otherwise (runtime text only; export.py output unchanged).
- Checked in Playwright at 390x844: sample, your tee and 9-hole sentences read right; small-field row on and off; 0 page errors. pytest 81 passed; parity 5421/0; export.py leaves the tree clean.
- Not run: `eval/lab/run.mjs` (puppeteer-core missing in this session).
- Left as is: tees table at 390 px sits in `.tbl-wrap{overflow-x:auto}`, so it scrolls inside its card; coach strip label size; #answer foot below the fold at 844x390 and 1366x768.
