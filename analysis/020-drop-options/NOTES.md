# 020 drop options: build notes

## Spec run (conductor, 2026-12-22)
- #153 `stage:spec`, branch `tool/020-drop-options`. SOURCES.md S0 to S17, G1 to G5; SPEC.md with five open questions. Spec PR #160.

## Contract (evaluator, 2026-12-22 17:10 UTC)
- CONTRACT.md: decisions (linear between the S11 rows SOURCES.md prints; one MODELED handicap scale on every lie; diagram in club-lengths with no yard length; ties on equal printed totals; E-5 off by default), spot and lie rules, presets per situation, interface for `relief.py`, R1 to R8, M1 to M14, P1 to P6, URL rules with the decoding rule stated, parity fixture lists, results files.
- Public tests: `tests/test_contract_relief.py` (39 cases), `tests/test_contract_parity.py` (coverage and results). 12 browser scenarios in `eval/drop-options/cases.json`, rubric and judge prompt beside them. Holdout committed privately.
- Focal element: the headline "Back-on-the-line: 1 + 3.74 = 4.74 strokes to hole out" with "0.16 better than lateral drop".
- Next: builder writes `relief.py`, `export.py`, `results/`, `site/drop-options/` with `relief.js` and `tests/parity.mjs`; run `check.mjs drop-options --queue`.

## Build attempt 1 (builder, 2026-12-22)
- Built `relief.py` (stdlib, contract interface; 002's `_tier_scale` copied with its source path), `export.py` (parity fixture, `results/published.json` with default, every scenario and the prerender `answers`, `tour_table.csv`, `tier_scale.csv`, `options.csv`), and `site/drop-options/`: `index.html`, `relief.js` (port), `view.js` (every model text; mirrored by `page_view` in export.py), `app.js` (render, inputs, SVG diagram), `drop.css`, `tests/parity.mjs`.
- URL decoding: Python splits on `&`, `+` to space, `unquote` (UTF-8, replace); JS uses `URLSearchParams`; first key wins. Lost keeps its E-5 spot in the state whether E-5 is on or off, so the toggle has a spot; `rank` ignores spots for options the situation lacks.
- Focal element: `#headline` in the answer card, chips and baseline above it, quieter. Hero slot `#hero` is empty and hidden until the artist adds `has-art` and an image.
- Diagram: one 360 x 420 SVG, 1 club-length = 24 units; labels placed per situation in clear space; stroke and distance in its own strip under a break line; the scale note in an HTML strip under the drawing.
- Prerender: `dropOptions()` in `scripts/seo/prerender.mjs`, after `</main>`; rows checked against `published.json` "answers". Second run: every page unchanged.
- Results: pytest 49 passed; parity OK (max deviation 0); `node scripts/org/check.mjs drop-options` exit 0 (tests, parity, page in 19 states); `--queue` pass.
- Open risks: on phone portrait, `phone-yellow-metres` shows back-on-the-line 160 m on the first screen but stroke and distance 366 m sits below the fold (c3). The rubric's tap-target and type checks were measured at 390 px with my own script, not the gate's.

## Art (artist, 2026-12-22)
- Opus 5.5, no add_repo held. `gemini-3-pro-image` (generateContent, IMAGE only, aspectRatio 21:9, 1584x672 JPEG), 3 generations, v3 kept. Not a real place.
- Prompt v1 (dropped: a fence of about 40 stakes, gray-khaki turf, RGB 143,128,105): 010's house-style preamble (through "Never use green or yellow."), then "A wide horizontal retro travel-poster illustration, like a 1970s screen print, of the edge of a pond on a quiet golf hole, seen from a low side view at ground level. Across the middle runs a calm flat faded denim blue pond with a few simple cream ripple lines. Along the near bank stands a neat row of short wooden stakes painted baked clay red, evenly spaced, marking the edge of the water. In the foreground, on flat muted cool dusty saddle tan turf, never green, with no gold, ochre, mustard or yellow cast, a single cream golf ball rests just outside the line of stakes, a short distance from the water. Beyond the pond, a slim ink flagstick with a small plain clay pennant with no letters, low ink tree silhouettes, layered faded denim hills, a low clay sun and a calm cream sky. Calm, sparse, lots of empty space, big flat shapes, clean edges. The artwork bleeds off all four edges of the canvas with no cream margin, no border, no vignette, no strip at any edge. No text, letters, numbers, logos, frame, people, hands or clubs."
- Prompt v2 (dropped: stakes right, but the turf went clay orange, RGB 184,114,62, and the stakes sank into it): v1 sent with v1 attached, plus "Same design as the attached image, minor variations: keep its composition, shapes and colors, the calm denim pond with cream ripple lines, the ink bank edge, the slim ink flagstick with its plain clay pennant, the low clay sun, the denim hills and the ink trees, and the single cream golf ball resting on the turf just outside the stakes. Change three things: use far fewer stakes, only six or seven short baked clay red stakes spaced widely and evenly along the near edge of the water with plenty of open turf between them, like penalty area markers rather than a fence; make the turf a warm dusty saddle tan like sand-colored suede, clearly brown-orange, never olive, khaki, gray, green, gold or yellow; and make the ripple lines cream, not white. Full-bleed edge-to-edge artwork, no frame, no border, no strip at any edge. No text, letters, numbers, people, hands or clubs."
- Prompt v3 (kept): v1 sent with v2 attached, plus "Same design as the attached image, minor variations: keep its composition, shapes and colors exactly, the widely spaced short stakes along the near edge of the water, the calm denim pond, the ink bank edge, the slim ink flagstick with its plain clay pennant, the low clay sun, the denim hills, the ink trees and the single cream golf ball resting on the turf just outside the stakes. Change two things: make the turf a lighter, softer dusty saddle tan like pale sand-colored suede, clearly lighter and less orange than the stakes, never olive, khaki, gray, green, gold or yellow; and paint the stakes a bright baked clay red so they stand out clearly against the turf and the water. Keep the ripple lines cream. Full-bleed edge-to-edge artwork, no frame, no border, no strip at any edge. No text, letters, numbers, people, hands or clubs."
- No crop: v3 bleeds on all four edges; turf RGB 212,163,120. Pixel check as 019: source 0 green, 81 yellow (all value under 0.25, ink); dark pixels (value under 0.35, sat over 0.14) set to sat 0.14, 64,578 px changed, then 0 and 0. Decoded webp fringes: 1376 has 12 green, 284 yellow; 720 has 13, 217. `site/drop-options/art/hero-1376.webp` (18 KB, 1376x584), `hero-720.webp` (8 KB, 720x305), webp q82.
- Wired as 019: `#hero` gets "has-art" and the img with alt="" (the figure is aria-hidden), sizes 80px at 700 px and up; og:image (width, height, alt) and twitter:image. twitter:card left as "summary" for the search specialist. No CSS change (builder's cap is 2rem).
- Fit (puppeteer-core, deviceScaleFactor 1, default state): 390x844 no hero, no sideways scroll. 820x1180 hero 67x32 at y 110 beside the title vs headline 739x82 (36.8 px type). 1440x900 hero 67x32 at y 99 beside the title vs headline 598x79 (35.2 px). No console errors or failed requests.
- `node scripts/org/check.mjs drop-options`: exit 0 (49 tests, parity max deviation 0, 19 page states).

## Writer (2026-12-22)
- Prose (sepia, minimal edits): lede, coach card, list heading ("Relief options, best first"), source line, interpolation line; "every legal option" became "each relief option" in meta and JSON-LD (play as it lies and Local Rule B-2 are not ranked). No ids, numbers or JS changed; prerender run left the page as is.
- Queue 020-01 to 020-05 (`after: stage:live`, 020-05 carries the one link), element shots at 2x in `launch/020-social/`.
- No LinkedIn draft or carousel: none of the publisher.md triggers holds yet. It qualifies when the tool is promoted to live.

## Search (search specialist), 2026-12-22
- Head: title and description in golfers' phrasing, twitter:card summary_large_image, JSON-LD image and primaryImageOfPage (no FAQ, as 019), `site/llms.txt` line. No add_repo held. No sitemap, nav, hub, home or inbound edit: unlisted until promotion, as 019.
- Sitemap at promotion: `<url><loc>https://doglegdata.com/drop-options/</loc><lastmod>(promotion date)</lastmod><priority>0.9</priority></url>`
- `site/tee-shot-distance/index.html`, after the paragraph starting "So when does the safe club pay?": `<p>Already out of bounds or lost? Compare your <a href="/drop-options/?s=lost">lost ball and out of bounds options</a>.</p>`
- `site/augusta-12/index.html`, end of the chapter on April 14, 2019 (before the `model-vs-history` section): `<p>When your own ball finds water, see <a href="/drop-options/">where you can drop</a>.</p>`
- `site/tools/index.html`, new item after the newest "Tool N&ordm;" item: `<li><span class="kicker">Tool N&ordm; 020</span><h2><a href="../drop-options/">Drop options helper</a></h2><p class="q">Where do I drop, and which option is best?</p><p>Pick the situation and set each spot. See your relief options ranked by expected strokes, handicap values modeled.</p></li>` Add `{"@type": "ListItem", "position": (next), "url": "https://doglegdata.com/drop-options/", "name": "Drop options helper"}` to the page's ItemList.
- `site/index.html`, new first tool card, same markup as the others: thumb `drop-options/art/hero-720.webp` (720x305, alt as the page's og:image:alt), kicker "Tool N&ordm; 020", h3 "Where Do I Drop?", meta (promotion date), dek "See your relief options ranked by expected strokes to hole out. Handicap values are modeled.", button "Open the drop options helper" to `drop-options/`.

## Gate run (conductor, 2026-12-22 ~17:15 UTC)
- `npm ci`, then `node scripts/org/check.mjs drop-options --queue`: exit 0. PASS parity (max deviation 0.00e+0); PASS tests (49 passed); PASS drop-options/ in 19 states; PASS post queue, 77 entries.
- Known risk: `phone-yellow-metres` puts stroke and distance (366 m) below the first phone screen (c3). Judge not run here; the evaluator runs it.
- Next: evaluator gate on the build PR.

## 2026-12-22, any handicap from 0 to 30

- The model and the URL take every whole handicap from 0 to 30. 26 to 30 are modeled (30: 160 yd fairway 3.94 strokes, 3.91 at 25).
- The page still shows seven buttons. A link with `h=22` works and shows "22 handicap" with no button pressed. A handicap stepper belongs to the redesign.

## Inbound links (conductor, 2026-12-25)
- Added the links from `tee-shot-distance/` (end of "When does the safe club pay?", `?s=lost`) and `augusta-12/` (end of the April 14, 2019 chapter). `check.mjs` on both pages: exit 0.
