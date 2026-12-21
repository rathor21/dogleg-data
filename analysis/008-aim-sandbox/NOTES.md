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

## 2026-12-21 build run, artist

- Model: `gemini-3-pro-image` (generateContent, aspectRatio 16:9), 3 generations; picked v3: an imaginary approach, dotted flight landing on a clay target ring in the middle of a tan green, pin tucked right beside a denim lake, full bleed. 0 green px, no text. Subagent held no add_repo tool.
- Art: `site/aim-sandbox/art/hero-1376.webp` (31 KB, 1376x508) and `hero-720.webp` (17 KB), cropped from y 165 to 673 of one 1376x768 image, no retouch. Banner from 700 px; at 1100 px and up, height clamp(96px, 100vh - 730px, 250px) so `#answer` stays on the first screen. Hidden and lazy below 700 px, on landscape phones, at 700 to 1099 px under 1000 px tall, and at 1100 px and up under 820 px tall; print hides it. Playwright 390x844, 844x390, 820x1180, 1180x820, 1440x900 (plus 1024x768, 1280x800, 1366x768, 768x1024, 1024x1366, 1920x1080): no console errors, no horizontal scroll, `#answer` fully on the first screen. Parity 12284/0, pytest 67 passed.
- Prompt v3 (kept): house context block from Gemini_Image_Prompts.md (palette plus saddle tan #8A7F6E, never green or yellow), then "a wide horizontal retro travel-poster illustration, like a 1970s screen print, of an imaginary golf approach shot seen from a low elevated angle behind a small golf ball resting in the fairway in the lower left third. The fairway in the foreground is a smooth cream ribbon edged by saddle tan and clay rough bands, never green. Ahead in the middle distance sits a round pale tan putting green ringed by a clay collar. A large flat faded denim blue lake runs along the entire right side of the green, close to its edge. The flagstick, one thin ink line with a clay pennant, is tucked on the right side of the green near the water. A single dotted ink line arcs from the ball in the foreground and lands in the exact center of the green, where a small clay ring target marks the landing spot; the dotted line ends there, far left of the flag and away from the water, and never reaches the flag. Layered hills behind, ink tree silhouettes, low clay sun, open cream sky. The artwork bleeds off all four edges of the canvas: fairway, rough, water and trees run off the left, right and bottom edges with no cream margin, no border, no vignette, no strip at any edge. No text, letters, numbers, logos, frame or people." The pennant came out missing; the bare pin still reads.
- Rejected: v1 (dotted line ends at the flag, the opposite message; cream margin as a frame). v2 (message right, but cream side margins and an oversized ball).

## 2026-12-21 build run, writer

- Page: added `#about` ("What this page answers": the question, how a coach uses it, where each number comes from) before `#sources`, with grid areas and order in `aim.css`. No ids, JS or numbers changed. Default-screen figures (9 yd left, 3 yd long, 3.74, 3.89, 0.15, 0.05 tossup) match `results/published.json`.
- Posts 008-01 to 008-05 in `docs/agents/post-queue.jsonl`, all `after: stage:live`, screenshots in `launch/008-social/` (Playwright, local `python3 -m http.server`, element shots at 2x). 008-05 carries the link. Numbers: 01 default screen, 02 at-flag cards (17% water, 3.89), 03 open-green preset (3.66), 04 dispersion (9.2, 23.0), 05 tablet-override scenario (6/12 yd, 3.36, 0.11). Tool check: no add_repo or repo-attach tool held. No LinkedIn draft: not live.

## 2026-12-21 build run, search

- Search (Sonnet 5.5, no add_repo or repo-attach tool held): title "Where should I aim on the green? Approach shot strategy · Dogleg Data", description, canonical `https://doglegdata.com/aim-sandbox/`, OG/Twitter (image `/aim-sandbox/art/hero-1376.webp`), JSON-LD WebApplication + WebPage, `site/llms.txt` line. No robots meta, as for 007. Phrasing follows the #14 demand evidence ("where should i aim golf", "where to aim on the green", approach shot strategy with water); every description claim traces to the lede, the cards or `#about`.
- Held for promotion: sitemap block (weather-carry format):
  ```
    <url>
      <loc>https://doglegdata.com/aim-sandbox/</loc>
      <lastmod>(promotion date)</lastmod>
      <priority>0.9</priority>
    </url>
  ```
- Inbound links to add after promotion, all to `/aim-sandbox/`:
  - `site/augusta-12/index.html`, anchor "aim on any green, not just the 12th", in the closing section after the pin-by-pin verdicts.
  - `site/tee-shot-distance/index.html`, anchor "where to aim on your approach", in the closing takeaway.
  - `site/club-gapping/index.html`, anchor "once you know your carry, where to aim it", in the about text.
  - `site/index.html`, anchor "Approach shot aim sandbox", in the tools list.

## 2026-12-21 07:20 UTC, conductor, build attempt 1 wrap

- Crew ran in order: builder (Opus), artist (Opus), writer (Sonnet), search (Sonnet). Each reported no add_repo tool.
- Conductor run: 008 pytest 67 passed, parity 12284 checks 0 failures; 007 pytest 77, parity 5171/0; 006 pytest 53, parity OK; 005 and lab parity OK. `site/augusta-12/` and `site/sitemap.xml` unchanged.
- Judge not run by the conductor. Risks for the gate: 95% rings run off the map at high handicaps (labeled); drawn-green inputs stay in yd under metric; tossup cases near 0.05 on the holdout.
- Next: evaluator gates the build PR. On a fail, raise the lowest rubric claims first.

## 2026-12-21 08:00 UTC, conductor, build attempt 2 (gate fail: holdout H2 best_aim)

- Cause: the n_grid 121 surface ripples about 0.006 strokes per yd, and the search refined only the 2 best cells of the n_grid 21 coarse lattice. On `long-narrow-water-short` at 20/200 yd the 0.5 yd brute force puts the optimum on the box edge (0, 30); the search stopped at (0, 27.5). At 24/220 it missed by 0.028.
- Fix in `aim.py` and `aim.js`, same order and tie breaks: rescore every coarse cell within 0.25 strokes of the coarse best (at most 400, box edges included) at n_grid; run the compass from the 4 best rescored cells plus the 2 old coarse leaders. Constants `SEARCH_STARTS`, `SEARCH_COARSE_STARTS`, `SEARCH_BASIN_*` exported to `data/aim.json`.
- Checks: 120 cases (5 presets x handicaps 0, 10, 18, 24, 28, 30 x 90, 150, 200, 220 yd): `best_aim` equals or beats every 1 yd probe on the box edge. Six brute-force cases within 0.0011 of the 0.5 yd lattice or better. Every published best aim equals or beats attempt 1; the default screen (9 left, 3 long, 3.74, 0.15) is unchanged, so prose and posts 008-01 to 008-05 stand.
- Tests: pytest 67 passed; parity 12284 checks, 0 failures. Speed at 4x throttle, main thread: `bestAim` 390 to 720 ms (was about 190). Pages at 390, 820, 1366: no console errors, no sideways scroll.
- Not done: the optional judge items (c5 map captions under ring lines, c6 hero height). A parallel conductor run duplicated the attempt 1 build on its own local branch at 07:07 to 07:55; that work was dropped, nothing of it pushed.

## 2026-12-21, builder, build attempt 3 (gate fail: speed)

- Cause: attempt 2 scored up to 400 basin cells at n_grid 121 (about 490 evaluations a search), and `scheduleSens` ran a second search of the same size on the main thread. Gate at 4x throttle: verdict 1.0 to 2.1 s, phone input p95 about 1.4 s, the runner's perf pass on `tablet-coach-draw` timed out.
- Search (`aim.py` and `aim.js`, same order and tie breaks): rank the basin at n_grid 41 (`SEARCH_MID_N_GRID`), rescore the best 24 at n_grid (`SEARCH_RESCORE`), run the compass as before, then score a 0.5 yd lattice 3 steps each way around the winner (`SEARCH_POLISH`), since the compass stalls on the n_grid ripple. About 190 evaluations at 121 a search. The constants go out in `data/aim.json`.
- JS hot loop: hazard bands as per-row and per-column bit masks, the green test and pin distance split by axis, one table segment search per putt for both tiers. Same arithmetic per cell; parity deviation stays 5e-14.
- Page: `worker.js` (plain module worker) runs bestAim for the verdict and for the water sensitivity in two lanes side by side. A newer input replaces a queued search; the last 8 results answer repeats at once. Without workers, or if `worker.js` fails to load, the lane runs on the main thread. Also fixed: picking a preset left the old hole on screen (`recompute` never rebuilt it).
- Checks: `check_search.py`. 120 cases, 0 edge misses (best_aim beats the best 1 yd edge probe by at least 0.0006 in every case). Brute force at 0.5 yd on `long-narrow-water-short` 18/220, 20/200, 24/220, 28/200, 28/220, 30/220: five beat the lattice, the worst gap is +0.0004 (30/220). A JS 0.5 yd brute force over all 120 cases: worst gap +0.0004 (attempt 2: +0.0035 at 18/220). Every published best aim equals or beats attempt 2.
- Tests: pytest 67 passed; parity 12284 checks, 0 failures; `export.py` rerun twice, byte for byte the same.
- Speed, local Chromium at 4x, handicap input to `#answer` without `pending`, 6 samples each: default 115 to 160 ms (attempt 2 here: 640 to 760), `tablet-coach-draw` 120 to 170 ms (790 to 900), `long-narrow-water-short` 28/200 100 to 175 ms (500 to 530). Drag at n_grid 41: 0 to 4 ms. Runner perf pass (`eval/lab/run.mjs --suite aim-sandbox`, all 12 cases): phone and tablet input p95 31 to 62 ms (attempt 2 here: 1163 to 1338 ms), `tablet-coach-draw` done in 5.7 s. Pages at 390, 820, 1366: no console errors, no sideways scroll.
- Numbers that moved: the default headline stays (9 left, 3 long, 3.74, 0.15). The default water line now reads "10 yd left and 3 yd long, 0.22 better; stays within 1 yd" (was 5 yd long and "moves 2 yd"). Best aims at 15/150 on `long-narrow-water-short` (38 yd long, was 40) and in `phone-beginner-28` (8 yd long, was 9) moved; strokes moved under 0.001. Posts 008-01 to 008-05 stand.

## 2026-12-21, builder, build attempt 4 (gate fail: holdout H2 box edge)

- Tool check: no `mcp__claude-code-remote__add_repo` or repo-attach tool held.
- Cause: attempt 3 ranks the basin at n_grid 41 and rescores 24 cells at n_grid, so edge cells drop out before the rescore, and the 0.5 yd polish around an interior winner never reaches the edge. A sweep of all 5 presets, handicap 0 to 30, 60 to 220 yd every 10 (2635 cases) found the H2 shape: `long-narrow-water-short` 26/200, where attempt 3 stops at (0.4, 25.1) and the edge aim (-0.5, 30) wins by 0.0054 strokes. Along an edge the n_grid surface ripples about 0.002 strokes at the 0.5 yd scale, so a compass from one or two seeds stops in the wrong dip.
- Fix in `aim.py` and `aim.js`, same order and tie breaks: after the interior polish, each box edge (left, right, short, long) gets its own search. Its basin cells go to the mid grid, the best `SEARCH_EDGE_RESCORE` (6) to n_grid. An edge within `SEARCH_EDGE_GATE` (0.02) of the best so far gets a 0.5 yd scan `SEARCH_EDGE_SPAN_YD` (2) each way around every rescored cell within `SEARCH_EDGE_SLACK` (0.004) of its best, then the compass along the edge. The fixed coordinate stays on the box boundary, so `at_edge` holds. The 0.5 yd polish then runs again around the best; when the best did not move, the memo already holds every point. The new constants go out in `data/aim.json`.
- Checks: `check_search.py` now covers 480 seeded cases: presets at handicap 0, 10, 16, 18, 24, 26, 28, 30 x 90, 150, 200, 220 yd; 200 random greens, pins and hazards (60 to 220 yd, handicap 0 to 30); 60 back pins on long greens; 60 water-short holes with a random ratio, override, water_extra or n_grid 61 to 151. Edge: 0 misses against every 0.5 yd probe on each edge (attempt 3: 4 misses, worst 0.0011; a second seed: 0 misses). Brute force at 0.5 yd on 21 cases, H2 shape included: 26/200 lands on the lattice optimum (-0.5, 30) with `at_edge` true; the other 20 within +0.0001 or better. One case goes over: `random 34` 26/150 (water short, long and right on a 15 x 16 green), +0.0026, where the lattice optimum sits on a narrow interior ridge 0.5 yd inside the far edge that the 2 yd coarse lattice misses. Attempt 3 misses it as well. The case lies inside the 0.01 tolerance.
- Sweep against attempt 3 (2635 preset cases): attempt 4 never does worse; 3 results change, all better: long-narrow 26/200 (edge, 0.0054), 26/220 (0.0033) and 16/220 (0.0024). The last two end 0.5 yd inside the long edge after the second polish, 0.0034 and 0.0013 better than the edge itself.
- Tests: pytest 67 passed; parity 12284 checks, 0 failures; JS against Python `best_aim` on all 480 check cases: 0 differences, strokes within 7.5e-14. `export.py` rerun twice, byte for byte the same.
- Speed: evaluations a search, median 200 to 237, max 274 to 378. Local Chromium at 4x, handicap input to `#answer` without `pending`, 6 samples each: default 122 to 181 ms, `tablet-coach-draw` 109 to 196 ms, `long-narrow-water-short` 28/200 109 to 208 ms, long-narrow at 200 and 220 yd across handicaps 16 to 27: 127 to 195 ms. Attempt 3 measured side by side on the same machine under load: no measurable gap. Runner perf pass (`eval/lab/run.mjs --suite aim-sandbox`, 12 cases, from a scratch copy with puppeteer-core): input p95 11 to 98 ms, `tablet-coach-draw` 80 ms, 0 console errors, 0 axe failures.
- Numbers that moved: none. `results/`, the parity fixture and the default screen (9 left, 3 long, 3.74, 0.15, flag 3.89) stay byte for byte the same, so the page prose and posts 008-01 to 008-05 stand.

## 2026-12-21 10:45 UTC, conductor, build attempt 4 wrap

- Builder (Opus) ran alone this attempt; artist, writer and search had nothing to redo, since no published number moved.
- Conductor run: 008 pytest 67 passed, parity 12284 checks 0 failures; 005 pytest 50, 006 pytest 53, 007 pytest 77 passed. Main (940c777, 007 promotion) merged in.
- Known open item: `check_search.py` exits 1 on one brute-force sample (`random 34` 26/150, +0.0026, interior ridge), under the 0.01 tolerance; attempt 3 misses it too.
- Next: evaluator re-gates PR #90. One attempt left after this one.
