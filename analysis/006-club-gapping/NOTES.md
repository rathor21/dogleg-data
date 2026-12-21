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
