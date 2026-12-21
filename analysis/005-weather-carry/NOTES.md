# 005 build notes

## 2026-12-20 08:2x UTC, conductor, stage:spec

- Picked #74 under charter rule 4: no backlog order in Org state, and #74 ranked first on demand in the study handoff (#72).
- Researcher (Sonnet 5.5) wrote SOURCES.md: S1 to S24, about 24 web requests. No page held agent instructions. Subagent held no add_repo tool.
- Conductor checked the CIPM density arithmetic: 1.2250 (dry, 15 C), 1.1996 (dry, 70 F), 1.1940 (70 F, 50% RH, matches 004's 1.194).
- First model run (004 flight.simulate with CIPM density and Sutherland viscosity, presets unchanged): driver PGA +1.04 yd per 10 F, +2.77 yd per 1,000 ft; amateur driver +0.87 per 10 F; 9-iron PGA +1.50 per 10 F. Temperature effect sits at the low end of the field band; field data mix in ball temperature (S23). Table in SPEC.md.
- Gaps to keep: Titleist figures read via search summaries only (HTTP 403); USSA-1976 primary scan has no text layer; no USGA ball-temperature figure; wind not sourced.
- Next: evaluator writes the contract. Then builder: air.py, JS air parameter without changing the lab's output.

## 2026-12-20, builder, stage:build (attempt 1)

- Vapor pressure: **S4** (CIPM-81/91) in `air.py` and `air.js`. Buck (S24) is not used.
- Barometric exponent computed as g Ma / (R L) = 5.2560 (S10d quotes 5.2559); R4 gives 84,307 Pa. inHg to Pa from S10 (101325 / 29.92126).
- Added `air.py`, `carry.py` (contract names), `export.py` (writes `site/weather-carry/tests/parity_fixture.json` and `results/005_results.{json,csv}`). `air.py` appends the 004 folder to `sys.path` so `python export.py` runs standalone.
- `site/ball-flight/flight.js`: `simulate(..., {air: {density, viscosity}})`, defaults to model.json air. Checked bit for bit: 108 lab shots identical to the old file.
- Page: `site/weather-carry/` (index.html, weather.css, app.js, air.js, carry.js, tests/parity.mjs). Loads the 004 data from `../ball-flight/data/`. Hero-art slot is a hidden `<figure id="hero-art">` in the header.
- Parity grid: 3 players x 12 clubs x 11 conditions (both range corners, altimeter 30.10 at 6,000 ft, station 95,000 Pa, a club speed override). Max dev: air 4e-12 relative, carry 3e-4 yd. parity.mjs also checks the 9 static `<span data-num>` numbers in index.html against `published` in the fixture.
- R6: the density ratio at 5,000 ft is 0.8313 (pressure ratio 0.8320, humidity term moves it). Page prints "0.83" and "17% thinner"; it cites Titleist's 14% only as an ISA-cooled figure (0.86).
- Tests: 005 contract 50 passed; 004 1238 passed, 42 xfailed (needs scipy installed); lab parity 21,263 checks OK; article-numbers 195 OK; weather parity 2,817 checks OK.
- Browser: all 11 cases.json scenarios plus 390, 820, 1280 px: no console errors, no horizontal scroll. Phone pressure-trap and club-speed cases fit the first screen (pressure block moves first in "More" when a pressure is set). Print emulation shows the card with conditions and date.
- Next: run the judge on the 11 cases; writer polish of prose; artist fills the hero slot (keep it off the phone first screen).

## 2026-12-20, artist, stage:build (hero art)

- Model: `gemini-3-pro-image` (generateContent, aspectRatio 16:9). Two generations; picked v2 (bolder arcs read at 300 px). Subagent held no add_repo tool.
- Art: `site/weather-carry/art/hero-720.webp` (19 KB), `hero-1376.webp` (42 KB), from one 1376x768 image. Pixel audit: 0 green or yellow pixels. No text in the image. Generic scene, no real place.
- Slot filled with srcset `<img>`, width/height, short alt. Shown beside the title from 700 px (clamp 15 to 22rem; 24rem from 1100 px). Hidden below 700 px and on landscape phones, so the phone first screen is unchanged; `loading="lazy"` means phones never download it.
- Checked: Playwright at 390, 820, 1280 and 844x390: no console errors, no horizontal scroll. parity.mjs OK (2,817 checks).
- Prompt v1 (house context block from Gemini_Image_Prompts.md, then the scene):

  > Brand: "Dogleg Data," a golf analytics brand with a vintage country-club-meets-streetwear aesthetic, inspired by Malbon Golf's retro-leisure style. Flat vector illustration, screen-print texture acceptable, no gradients, no 3D, no photorealism, no drop shadows. Strict palette: cream #F4EDE0, soft ink black #1C1B18, baked clay orange #C05A36, faded denim blue #5B7FA6, oxblood #7D362E. Never use green or yellow.
  > A wide horizontal retro travel-poster illustration split into two halves that share one continuous ground line, like a 1970s screen print. Left half: a cold morning at sea level, a flat coastal golf links beside a calm sea, faded denim blue sky, pale cream low sun, a few cream frost speckles in the air, ink-black dune grass silhouettes. Right half: a warm afternoon high in the mountains, jagged mountain ridges in oxblood and baked clay, a large baked clay sun, warm cream sky. In each half a golfer is seen small in silhouette on a tee at the bottom-left of that half, and a white golf ball's flight is drawn as a thin dashed cream arc: on the cold sea-level side the arc is shorter and lands earlier, on the warm mountain side the same arc rises and carries visibly farther before landing near a small oxblood flag. Fairways and ground drawn in cream, saddle tan and clay tones, never green. Generous empty cream sky in the upper area, balanced composition, clean flat shapes, subtle halftone grain. No text, no letters, no numbers, no logos, no borders, no frame.

- Prompt v2 (used): v1 with "a thin dashed cream arc" replaced by "a bold, thick dashed cream arc that stays clearly visible at small size".

## 2026-12-20, writer, stage:build (prose, posts, LinkedIn)

- Page: added a "What this answers and how to use it" section (`#how`, between the tool and `#why`; reuses `.sources` styles) covering the question, range use, trip use and where the numbers come from (S1 to S5, S8, S10, S13 to S20). No new numbers. Existing ids, data attributes and `data-num` spans untouched. parity.mjs: PARITY OK (2,817 checks). Never quotes 14% as the tool's own effect (page text keeps it as an ISA-cooled figure, S19).
- Posts: `docs/agents/post-queue.jsonl`, 005-01 to 005-05, all `after: stage:live`, 005-01 alone carries the link. Images `launch/005-social/01.png` to `05.png`, Playwright screenshots of the page (01 and 03 at 390 px, 02/04/05 at 1100 px). Numbers: 141.3, 137.7 (-3.5) amateur 7-iron at 40 F; 141 to 152 at 5,000 ft; 20% (trap-denser); 17% and 0.83; 0.87 yd per 10 F amateur driver (M2). Rounded in text.
- LinkedIn: draft at `launch/005-social/linkedin.md`, trigger "tool promoted to live". Carousel PDF skipped: `launch/004-social/export.mjs` does not exist.

## 2026-12-20, search-specialist, stage:seo (tool unlisted)

- Head of `site/weather-carry/index.html`: title "Golf distance in cold weather and at altitude: carry by club · Dogleg Data"; description phrased as "how much farther does the ball go at altitude / how much shorter in the cold", every clause traced to the lede, standard-day line and yardage card. Canonical, Open Graph, Twitter card (hero-1376.webp), one JSON-LD `@graph` (WebApplication plus WebPage). No FAQ block: the page holds no Q&A.
- `site/llms.txt` entry added (the tool is unlisted but the file is not a crawl index; evaluator may drop the line if it wants llms.txt to wait for promotion).
- NOT done by design: no sitemap entry, no inbound links, no nav change.
- Prepared sitemap entry (add at promotion; match the file's existing format and set lastmod to the promotion date):

  ```
  <url>
    <loc>https://doglegdata.com/weather-carry/</loc>
    <lastmod>PROMOTION-DATE</lastmod>
  </url>
  ```

- Internal links to add at promotion (source page, anchor text, target):
  1. `site/ball-flight/index.html`, in the methods or lab call-out: "Weather and altitude carry adjuster" -> `/weather-carry/`
  2. `site/ball-flight/tool.html`, near the air or carry readout: "See how temperature and elevation change carry" -> `/weather-carry/`
  3. `site/index.html` (home), latest-analysis or tools list: "Weather and altitude carry adjuster" -> `/weather-carry/`
  4. Site nav on article pages that list tools: "Carry adjuster" -> `/weather-carry/`
  5. `site/tee-shot-distance/index.html`, where distance is discussed: "how cold air and altitude change your carry" -> `/weather-carry/`
  6. `site/cite/index.html`, if the hero art or charts are offered: "Weather and altitude carry adjuster" -> `/weather-carry/`
  7. `site/llms.txt` already lists it.

## 2026-12-20 09:3x UTC, conductor, stage:build attempt 1 (pre-gate)

- Crew run in order: builder (Opus), artist (Opus), writer (Sonnet), search specialist (Sonnet). None held an add_repo tool.
- Conductor reran: 005 contract 50 passed; 004 tests 1238 passed, 42 xfailed; lab parity.mjs OK (21,263 checks); article-numbers 195 match; weather parity OK (2,817 checks).
- Decisions: only `index.html` built (contract names `site/weather-carry/index.html`; no separate tool.html). Hero art lazy-loaded and hidden under 700 px. llms.txt entry added now; sitemap entry and internal links held in this file for promotion.
- Not run: judge, axe. Evaluator still owes the run.mjs `page` key generalization and #73 before the gate.
- Next: evaluator gate on the PR. On a fail, raise the lowest rubric claims first.

## 2026-12-20 10:3x UTC, conductor, small fixes after the gate (stage:unlisted)

- Branch `fix/005-small-fixes`, CSS only, plus `.gitignore` and the untracked `__pycache__`. Done by the conductor, no subagent.
- Clipped elevation: on main, the 10,000 ft input showed 6 of 62 px at 1100 px and 31 at 1280; 390 px phones clipped 1 px, 360 px 16 px. Fix: `.inputs` is a size container; the two core steppers stack below 23.5rem (21rem where the label carries the unit), the More steppers below 20.5rem (17rem). The in-box unit hides under 700 px, where the label shows it.
- Side effects: steppers stack on portrait phones and on the phone-landscape layout (adds about 75 px of height); laptop's left column stacks too. Club speed at 1280 had clipped (18 of 30 px); fixed by the same rule.
- Tap targets (coarse pointer): stepper buttons 44 px wide (were 41.6), units toggle and club select 44 px, home link 44 px. Inline source links left as they are (inline text, WCAG 2.5.8 exception). The phone-landscape layout keeps its compact 2.1rem buttons.
- Found and fixed: 7 px horizontal scroll at 1100 to 1119 px from the carry table; the % column hides from 1100 to 1129 px.
- Checked: 320, 360, 390, 820 (touch), 1024, 1100, 1280, 1440, 844x390, with three URL states each: no clipped input, no horizontal scroll, no console errors, no touch target under 44 px. 005 contract 50 passed; weather parity OK (2,817 checks). Judge not rerun.

## 2026-12-21 02:1x UTC, conductor, inbound links after promotion (stage:live)

- Branch `fix/005-inbound-links`, no subagent. Added NOTES items 1 (ball-flight article, Conventions item) and 5 (tee-shot-distance, distance caution paragraph). Article numbers 195 match.
- Not done: item 2 (lab `tool.html`, the quality bar; left untouched), item 4 (nav has no per-tool entries; needs a nav decision), item 6 (cite page offers no 005 chart pack).
