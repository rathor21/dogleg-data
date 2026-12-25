# 019 swing tempo: build notes

## Spec run (conductor, 2026-12-22 13:52 UTC, on the merge of #148)
- #139 `stage:spec`, branch `tool/019-swing-tempo` from main 4d5b366. Picked as the only open `ready-for-agent` tool idea; Org state's backlog top (#98) is already live.
- Researcher (Sonnet, no add_repo held): SOURCES.md S1 to S17, G1 to G7. Corrects the issue lead: S1's text says both non-tour groups center at 3.0 (S2). S9 (3.7 to 3.9) stays UNVERIFIED (MyGolfSpy 403, read a reprint). No page held instructions.
- Key finding for the page: 3:1 is a reference count; no ratio by handicap (G1), no outcome evidence (G2). Times and spread separate skill (S10), the ratio does not.
- Focal element named before the build (playbook c6): the count "0.80 s back, 0.27 s down: 3.0 to 1" with play beside it.
- Next: evaluator writes the contract; the open questions sit at the end of SPEC.md.

## Contract (evaluator, 2026-12-22 15:05 UTC)
- CONTRACT.md: decisions on the five open questions (schedule tested, not audio; lock moves the other time; S9 shown labeled; no short game preset; visual count carries the page), interface for `tempo.py`, R1 to R7, M1 to M11, P1 to P5, parity fixture lists, results files, URL rules.
- Public tests: `tests/test_contract_tempo.py` (93 cases), `tests/test_contract_parity.py` (coverage and results). 12 browser scenarios in `eval/swing-tempo/cases.json`, rubric and judge prompt beside them. Holdout committed privately.
- Next: builder writes `tempo.py`, `export.py`, `results/`, `site/swing-tempo/` with `tempo.js` and `tests/parity.mjs`; run `check.mjs swing-tempo --queue`.

## Build attempt 1 (builder, 2026-12-22)
- `tempo.py` (stdlib), `export.py` writing `results/` (published.json default + 12 scenarios, presets.csv, points.csv, ratios.csv), `site/swing-tempo/data/reference.json` and the parity fixture (81 schedule, 40 beat, 239 locked_edit, 66 text, 53 url rows). `tempo.js`, `view.js`, `audio.js`, `app.js`, `tempo.css`, `index.html` (no tool.html, as 018). Prerender entry in `scripts/seo/prerender.mjs`, checked against presets.csv and published.json.
- Rounding: `round_half_up` works on the 9-decimal text of the value with integer arithmetic in both languages, so ties like 187.5 bpm (0.32 s) and 0.265 s land the same in Python and JS.
- Audio: `audio.js` books chunks from `schedule(..., REPS + 1)` / `beatSchedule(..., N + 1)`; the next chunk's offset is the first event of the rep after the chunk. setTimeout only wakes the loop; with the tab hidden it books 30 s ahead.
- "Where this sits": the ten points did not fit as a labeled scatter at 390 px (S4 pro and PGA Tour pro sit 4 px apart), so it is one row per source: name and source in their own column, a backswing + downswing bar on a shared seconds axis, and a ratio track with labeled 2 to 1 and 3 to 1 guides.
- Checks: pytest 103 passed; parity max deviation 0; `check.mjs swing-tempo` exit 0 in 28 states; prerender second run all unchanged. Hero slot `#hero` left empty for the artist; post queue left to the writer.

## Artist, 2026-12-22
- Opus 5.5, no add_repo held. `gemini-3-pro-image` (generateContent, IMAGE only, aspectRatio 21:9, 1584x672 JPEG), 2 generations, v2 kept. Not a real place.
- Prompt v1 (dropped: composition right, but the turf came out khaki olive, median RGB 164,159,129, with 1,992 px in the green band, and the shadows faded in gradients): 018's house-style preamble (through "Never use green or yellow."), then "A wide horizontal retro travel-poster illustration, like a 1970s screen print, of a quiet empty fairway at dusk seen from a low side view. Near the center, a slim ink flagstick with a small plain clay pennant with no letters stands in flat muted cool dusty saddle tan turf, never green, with no gold, ochre, mustard or yellow cast. A low clay sun sits just above the horizon behind it, and the flagstick casts long soft ink shadows that fan across the turf in a gentle pendulum arc. Along the ground in front, three small round oxblood markers sit evenly spaced in a calm row, like beats of a steady count. Beyond, layered faded denim hills, low ink tree silhouettes and a calm cream sky. Calm, sparse, lots of empty space, big flat shapes, clean edges. The artwork bleeds off all four edges of the canvas with no cream margin, no border, no vignette, no strip at any edge. No text, letters, numbers, logos, frame, people, hands, golf balls or clubs."
- Prompt v2 (kept): v1 sent with v1 attached, plus "Same design as the attached image, minor variations: keep its composition, shapes and colors, the slim ink flagstick with its clay pennant, the low clay sun, the denim hills and water, the ink trees, the fan of long shadows from the flagstick base and the three evenly spaced oxblood markers. Change two things: make the turf a warm dusty saddle tan like sand-colored suede, clearly brown-orange, never olive, khaki, green, gold or yellow; and make the shadows flat solid ink shapes with clean edges and no gradient or fade. Full-bleed edge-to-edge artwork, no frame, no border, no strip at any edge. No text, letters, numbers, people, hands, golf balls or clubs."
- No crop: v2 bleeds on all four edges. Art: `site/swing-tempo/art/hero-1376.webp` (19 KB, 1376x584), `hero-720.webp` (9 KB, 720x305), webp q82.
- Pixel check (as 018: green hue 75 to 170, sat over 0.12, value over 0.25; yellow hue 45 to 75, sat over 0.30). Source v2: green 0, yellow 547, all at value under 0.25 (ink). As 017/018, dark pixels (value under 0.35, sat over 0.14) set to sat 0.14, 156,993 px changed: source then 0 green, 0 yellow. Decoded webp (4:2:0 chroma): 1376 has 11 green and 1,366 yellow, 19 over value 0.25; 720 has 2 and 739, 8 over 0.25, ink-edge fringes. Turf median RGB 182,138,94.
- Wired as 018: `#hero` gets "has-art" and the img (sizes 80px at 700 px and up, 100vw below), plus og:image (width, height, alt) and twitter:image. twitter:card left as "summary" for the search specialist.
- CSS: hero height cap 2.25rem to 2rem (tempo.css). The count's type is 2.05rem (32.8 px) at 1100 px and 33.28 px at 1280, under the 36 px hero; the old comment's claim was wrong.
- Fit (Playwright, default 24/8 count, two lines): 390x844 and 844x390 no hero (builder's CSS); count, play and presets on the first screen (presets foot 682 px and 200 px). 768x1024 hero 67x32 at y 122 beside the title vs count 685x111 (36.8 px type); 1280x800 hero 67x32 at y 129, intro column 3, vs count 610x105 (33.28 px); 1100x800 hero 67x32 vs count 516x104 (32.8 px). No console errors, no failed requests, no sideways scroll.
- `node scripts/org/check.mjs swing-tempo`: exit 0 (103 tests, parity max deviation 0, 28 page states).

## Writer, 2026-12-22
- No add_repo held. `sepia` refactor: lede, lead line, coach card, ratio summary, sources bullets (view.js, export.py, regenerated; parity OK). No number, id, model or URL rule changed; the caution is as built.
- Coach card fix: it now says to turn the ratio lock off before typing two times (lock on moves the other time).
- Queue 019-01 to 019-05 (`after: stage:live`, 019-05 carries the one link), screenshots in launch/019-social/. No LinkedIn draft: not live, no milestone.

## Search specialist, 2026-12-22
- Head: title and description in golfers' phrasing, twitter:card summary_large_image, JSON-LD image (no FAQ), `site/llms.txt` line. No add_repo held. No sitemap, nav, hub, home or inbound edit: unlisted until promotion (site/ball-flight/ gets none).
- Sitemap at promotion: `<url><loc>https://doglegdata.com/swing-tempo/</loc><lastmod>(promotion date)</lastmod><priority>0.9</priority></url>`
- `site/smash-factor/index.html`, `section#next`, new last paragraph: `<p>For the timing of the swing, see <a href="/swing-tempo/">golf swing tempo</a>.</p>`
- `site/putting-speed/index.html`, `section#drill`, after `ol#drill-list`: `<p class="ctx">To time the stroke, open the <a href="/swing-tempo/?m=putt">putting tempo count</a>.</p>`
- `site/tools/index.html`, new item after the newest "Tool N&ordm;" item: `<li><span class="kicker">Tool N&ordm; 019</span><h2><a href="../swing-tempo/">Swing tempo trainer</a></h2><p class="q">What is a good golf swing tempo?</p><p>Pick a count or type your own times and hear it. See measured tempos with their sources.</p></li>` Add `{"@type": "ListItem", "position": (next), "url": "https://doglegdata.com/swing-tempo/", "name": "Swing tempo trainer"}` to the page's ItemList.
- `site/index.html`, new first tool card, same markup as the others: thumb `swing-tempo/art/hero-720.webp` (720x305, alt as on the page), kicker "Tool N&ordm; 019", h3 "What Is a Good Golf Swing Tempo?", meta (promotion date), dek "Hear a 3 to 1 count or set your own times, with measured tempos and their sources.", button "Open the swing tempo trainer" to `swing-tempo/`.

## Build run wrap-up (conductor, 2026-12-22 15:15 UTC), attempt 1
- Contract merged with #151 (3b9f233); #139 `stage:build`. Branch `tool/019-swing-tempo` recreated from main.
- Crew: builder c6a2641..0bb7800, then 8da0df3 (laptop Where gap 224 to 309 px to 0; count 3 lines to 2 at 390), artist 4156a22 (hero 32 px, under the count's type), writer 791cfd2 (019-01 to 019-05, no LinkedIn), search 8c74908. None held add_repo.
- `npm ci`, then `check.mjs swing-tempo --queue` exit 0: 103 tests, parity 0, 28 states, queue 72. Files outside 019: post-queue.jsonl, prerender.mjs, llms.txt only.
- Builder's open risks: Where is a row chart, not a scatter (labels collide at 390 in a scatter); the coach card stretches up to 24 px at laptop; reduced-motion phase words show only while playing; prerender table scrolls inside its own region on a phone.
- Not run: judge, holdout (evaluator's gate). Next: gate on the build PR; on a fail raise the lowest rubric claims first.

## Inbound links (conductor, 2026-12-25)
- Added the links from `smash-factor/` (coach fold; the "next" section in the draft is gone since the redesign) and `putting-speed/` (drill fold, `?m=putt`). `check.mjs` on both pages: exit 0.
