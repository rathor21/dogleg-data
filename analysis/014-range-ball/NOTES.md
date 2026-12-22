# 014 build notes: range ball converter

Conductor notes, newest last. 150 lines at most; older attempts trimmed to one line.

## 2026-12-22 spec run (conductor, 03:57 UTC, on the merge of #125)
- Picked #116: #125 (013) merged and #115 moved to `stage:unlisted`, so no tool in flight. No revert or live-check issue, `stuck` empty, no demand study open. Org state's backlog order named only #98, now shipped, so I took the strongest-demand open `tool-idea`: #116 (study 3 rated strong; #117 and #118 medium).
- Researcher (Sonnet), no add_repo held, wrote SOURCES.md S1 to S10. No page held instructions. HTTP refusals: 403 on two TrackMan support articles, Foresight help, MyGolfSpy; 402 Today's Golfer.
- Best model inputs: S1 (Golf Monthly, QuadMax: driver, 7i, PW with launch, spin, peak) and S2 (GOLF.com, GC Quad: driver, 6i). Driver carry gap runs 2.0% (S4) to 10.6% (S1); wedge direction disagrees (S3 range ball 4 yd longer).
- TrackMan Japan (S5) gives ball categories and a 2% ball speed threshold for limited flight, no distance factor. Limited flight correction stays out of v1.
- SPEC.md written; six open questions for the contract.
- Next: evaluator writes CONTRACT.md. Then builder, artist, writer, search specialist.

## Artist, 2026-12-22
- Opus 5.5, no add_repo held. `gemini-3-pro-image` (generateContent, aspectRatio 21:9, 1584x672), 1 generation kept; API returned an image only, no text part.
- Prompt v1: 010's house-style preamble (through "Never use green or yellow."), then "A wide horizontal retro travel-poster illustration, like a 1970s screen print, of a quiet driving range at a practice tee, seen from a low side angle. In the lower left, a small hitting mat in faded denim blue with a short rubber tee, and beside it a plain wire range bucket tipped on its side, spilling a loose pile of worn range balls: each ball cream and slightly scuffed with one simple stripe around it, some stripes baked clay orange and some oxblood. A few balls sit on the mat. No club, no person. Beyond the practice tee, a wide flat range field in muted cool dusty saddle tan and lighter greyish tan, never green, with no gold, ochre, mustard or yellow cast, dotted with a scatter of tiny cream balls and two or three small plain target flags on slim ink poles with clay pennants, no letters. A low ink net line and ink tree silhouettes at the far edge, layered faded denim hills, a low clay sun and a calm cream sky. Calm, sparse, lots of empty space, big flat shapes, clean edges. The artwork bleeds off all four edges of the canvas with no cream margin, no border, no vignette, no strip at any edge. No text, letters, numbers, logos, frame, people or hands."
- It still drew a ~20 px cream margin on three sides; cropped to (24,64)-(1560,648), no retouch. Art: `site/range-ball/art/hero-1376.webp` (31 KB, 1376x523), `hero-720.webp` (13 KB, 720x274). Pixel check (hue 75 to 170, sat over 0.12, value over 0.25): 27 / 21 px, antialias at ink edges; none visible. No green turf.
- Fit: builder's CSS unchanged (hidden under 700 px and under 761 px tall; 80 to 140 px high). Playwright: 390x844 and 844x390 no hero; 768x1024 358x140 at y 590 under the 46 px band; 1280x800 253x100 at y 533; 1280x1024 358x140. Band number "173 to 177" stays the largest, darkest mark; no console errors, no sideways scroll.
