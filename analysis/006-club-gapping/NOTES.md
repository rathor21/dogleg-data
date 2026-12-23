# 006 build notes: Distance by handicap gapping chart

Issue #75. Branch `tool/006-club-gapping`. Conductor notes, newest last. 150 lines at most.

## 2026-12-21 01:45 UTC, spec run

- Picked #75: #74 went live (PR #83 merged 01:41 UTC), backlog order in Org state puts #75 first.
- Researcher (Sonnet 5.5) wrote SOURCES.md, S1 to S15. Holds no add_repo tool. No page held instructions.
- Verified: TrackMan driver speed by handicap (S1 men, S2 women); Shot Scope 7-iron by handicap via Golf Monthly (S4 men, S5 women), PW (S6, non-monotonic). Unverified: USGA R22-01 (403), Shot Scope driver carry, Golf Digest speed ratio.
- Conductor ran the 004 model with the amateur ladder scaled to S1 driver speed. Model 7-iron runs 12 to 18 yd under S4 at every band; PW 11 to 19 yd under S6. Logged as an open calibration question in SPEC.md.
- Next: evaluator writes the contract. Then builder: `gapping.py`, tests, JS port reusing `site/ball-flight/flight.js`, page at `site/club-gapping/`.

## 2026-12-21 build run, artist

- Model: `gemini-3-pro-image` (generateContent, aspectRatio 16:9), 4 generations; picked v3 (full bleed, six irons with correct blade heads, five flags in a clean stagger). No text, 0 green px. Subagent held no add_repo tool.
- Art: `site/club-gapping/art/hero-1376.webp` (27 KB, 1376x508) and `hero-720.webp` (10 KB), cropped from one 1376x768 image. Banner from 700 px (3.2:1 crop from 1100 px); hidden and lazy below 700 px and on landscape phones, so the handicap slider stays on the phone first screen. Playwright 390, 820, 1440, 844x390: no console errors, no horizontal scroll.
- Prompt v1/v2: house context block from Gemini_Image_Prompts.md, then "a wide horizontal retro travel-poster illustration of an empty driving range at dawn, like a 1970s screen print; an oxblood hitting mat with a row of irons fanned longest to shortest and a ball on a tee; range ground in bands of cream, saddle tan and clay, never green; five target flags at evenly staggered distances, alternating clay and denim pennants, thin cream target rings; low clay sun over ink tree silhouettes; no text, numbers, logos, frame or people." Rejected: clubs hanging off the mat, cream frame, flags out of order.
- Prompt v3/v4 (kept): same context block plus "full-bleed, no border; low camera straight down the range; seven irons lying fully on the mat, parallel, longest to shortest, black grip, thin straight shaft, simple solid blade head; flags in a clear line, each farther and smaller; upper third open sky; no text, letters, numbers, logos, brand names, frame or people."

## 2026-12-21 build run, search specialist

- Title: "How far should you hit your 7 iron? Carry by handicap · Dogleg Data". Description and OG/Twitter text trace to the page (Shot Scope 7-iron and PW measured, rest modeled, men/women, yards/meters, gap). Canonical, OG image hero-1376.webp (1376x508), JSON-LD WebApplication + WebPage as on 005.
- Added now: head tags, JSON-LD, `site/llms.txt` entry (005 added it at build in bdf69fa, so it is not a promotion step). Page header comment updated to match. Outbound links to shipped pages unchanged.
- Held for promotion (005 added inbound links after promotion, PR #85): none added to shipped pages. Prepare:
  1. `site/weather-carry/index.html`, near the carry table or standard-day note: "see what each club carries at your handicap" -> `/club-gapping/`
  2. `site/ball-flight/index.html`, methods or Conventions item on amateur presets: "carry by club for your handicap" -> `/club-gapping/`
  3. `site/tee-shot-distance/index.html`, distance caution paragraph: "how far each club carries at your handicap" -> `/club-gapping/`
  4. `site/index.html` home tools list: "Club gapping chart" -> `/club-gapping/`
- Sitemap entry for the evaluator at promotion: `<url><loc>https://doglegdata.com/club-gapping/</loc><lastmod>(promotion date)</lastmod><priority>0.9</priority></url>`, in the weather-carry format.
- Nav link: evaluator at promotion, per the contract.

## 2026-12-21 02:42 UTC, build run (attempt 1), conductor

- Woke on PR #84 merge; #75 in `stage:build`. Branch restarted from main (ca966cc).
- Researcher: S16, R&A/USGA "Bogey Player" Handicap Index about 20.0 men; `BOGEY_HANDICAP_MEN = 20`, mapping TrackMan's bogey to it is an assumption, disclosed on the page.
- Builder: `gapping.py`, `export.py`, `results/`, page at `site/club-gapping/` (index.html, app.js, gapping.js on unchanged `flight.js`), `tests/parity.mjs`. 11 scenarios walked at 390/820/1440 plus own viewport: no console errors, no horizontal scroll, axe no serious issues.
- Artist: hero (gemini-3-pro-image), hidden under 700px. Conductor capped the laptop banner height so the 7-iron answer sits on the first screen at 1180 and 1440.
- Writer: `#about` section, posts 006-01 to 006-04 (after stage:live). No LinkedIn draft: not live.
- Search: title, description, canonical, OG, JSON-LD, llms.txt line. Sitemap line and four inbound links held in this file for promotion.
- Tests (conductor run): 006 pytest 53 passed; 006 parity 889 checks 0 failures (max 3e-10 yd); 004 pytest 1238 passed 42 xfailed; lab parity OK; lab article numbers match. No 004 or lab file changed.
- Judge not run by the conductor. Risks: compare scenario on laptop puts the second 7-iron line below the fold; hybrid to 3i overlap shows at default (ladder lofts, caveat present).
- Next: evaluator gates the PR. On a fail, raise the lowest rubric claims first.

## 2026-12-22, handicaps to 30

- Added `carry_by_handicap` (Python and JS), so a 30 handicap man gets a labeled 7-iron number instead of the 25 band. The current page does not call it yet.
- Open question for a person: Golf Monthly prints the same Shot Scope numbers as carry on one page and as total distance on another (SOURCES.md conflict 2a).
