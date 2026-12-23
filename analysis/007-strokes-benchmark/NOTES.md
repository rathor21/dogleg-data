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

## 2026-12-21 build run, artist

- Model: `gemini-3-pro-image` (generateContent, aspectRatio 16:9), 4 generations; picked v2 (all four parts of play read left to right: oxblood tee box, cream fairway past bunkers and a denim pond, clay-collared green with a clay pennant, ball and dotted putt line; full bleed). 0 green px, no text. Subagent held no add_repo tool.
- Art: `site/strokes-benchmark/art/hero-1376.webp` (28 KB, 1376x508) and `hero-720.webp` (13 KB), cropped from y 170 to 678 of one 1376x768 image, no retouch. Banner from 700 px; at 1100 px and up, height clamp(180px,26vh,250px), object-position 50% 74% so tee, fairway, ball and cup all show. Hidden and lazy below 700 px and on landscape phones (no image fetched), so pickers and headline stay on the phone first screen; print hides it. Playwright 390x844, 844x390, 820x1180, 1180x820, 1440x900: no console errors, no horizontal scroll, headline fully on the first screen.
- Prompt v1: house context block from Gemini_Image_Prompts.md (palette plus saddle tan #8A7F6E), then "a wide horizontal retro travel-poster illustration, like a 1970s screen print, of an imaginary golf hole seen from a low elevated angle, read left to right as the four parts of play: oxblood tee box with a ball on a tee; a long fairway bending right (a dogleg) in bands of cream, saddle tan and clay, never green; small bunkers and a denim-blue pond near the approach; a round pale cream-tan green with a thin flagstick and clay pennant, a ball rolling to the cup with a dotted putt line; layered hills, ink tree silhouettes, low clay sun, open cream sky; full-bleed, no border; no text, letters, numbers, logos, frame or people." Rejected: fairway lost in stripes, two cups on the green, cream strip at the bottom.
- Prompt v2 (kept): same block, plus "one clear smooth fairway ribbon in cream, edged by saddle tan and clay rough bands", "a round pale tan green ringed by a clay collar, one thin ink flagstick with a clay pennant in a single cup", "full-bleed to every edge, no strip at the bottom". v3 (v2 plus "no shadow or hole beneath the ball", "keep the hole in the middle band") rejected: cream margin acting as a frame, sparser scene. v4 (image edit of v2 to remove the ball shadow) rejected: the shadow stayed and the cup disappeared. The small shadow under the v2 ball reads as a flat cast shadow at banner size.
- Writer (Sonnet 5.5): `#about` section, prose tightened; posts 007-01 to 007-03 (after stage:live, 007-03 carries the link), screenshots in `launch/007-social/`. No LinkedIn draft: not live.
- Search (Sonnet 5.5): title "Where do I lose strokes? Stats by handicap · Dogleg Data", description, canonical, OG/Twitter, JSON-LD WebApplication + WebPage, `site/llms.txt` line.
- Held for promotion: sitemap `<url><loc>https://doglegdata.com/strokes-benchmark/</loc><lastmod>(promotion date)</lastmod><priority>0.9</priority></url>` (multi-line, weather-carry format). Inbound links to add after promotion: `site/club-gapping/index.html` about text "which part of your game holds the most strokes"; `site/tee-shot-distance/index.html` closing takeaway "where else you lose strokes at your handicap"; `site/augusta-12/index.html` approach closing "approach vs putting: where your handicap loses strokes"; `site/index.html` tools list "Handicap strokes benchmark". All -> `/strokes-benchmark/`.
- Final conductor run: 007 pytest 77 passed, parity 5171/0; 006 pytest 53, parity 889/0; 005 parity OK; lab parity OK. Judge not run by the conductor; axe not run (axe-core absent locally).
- Next: evaluator gates the PR. On a fail, raise the lowest rubric claims first.

## 2026-12-22, handicaps 21 to 30

- Added Shot Scope 25 handicap points (SOURCES.md section F) and one modeled point at 30 per ladder. GIR at 30 reads 5.8%, was 0. Fairways hold at 45% past 20 because Shot Scope prints 50% and 46% at 25.
- Follow-up the same day: the printed 5 and 15 handicap values replaced the straight-line ones (driver 272 to 261 and 242 to 236; the rest in SOURCES.md conflict 8). Numbers between 0 and 20 move with them.
- Driver sits at 261 yd for a 5 and 259 for a 10, so a yard of driver moves "plays like" by 2.5 handicaps in that stretch.
- `scripts/seo/prerender.mjs` names the measured handicaps in its caption and source line.
