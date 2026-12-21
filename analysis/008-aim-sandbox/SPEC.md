# 008 spec: Where should I aim? approach shot aim sandbox

Issue #14. Source log: [SOURCES.md](SOURCES.md) (S1 to S9, read 2026-12-21). Model reuse: the Augusta 12 dispersion model (`analysis/003-augusta-12/`, sources in `docs/sources/003_Source_Log.md`), moved from one fixed hole onto a generic green that the user draws.

## The question

"Where should I aim on this green, with my misses?" A golfer or coach sets a green, a pin, the hazards around it, the shot distance and the golfer's handicap, and the page shows the aim point with the lowest expected score, the cost of aiming at the flag instead, and how often each aim finds the water, the bunker, or the green.

Search and coach phrasings it answers (from the #14 demand evidence): "where should I aim golf", "should I aim at the pin or the middle of the green", "aim away from water golf", "how big is my dispersion". The demand phrasing leans toward aim mechanics, so the page names the course-strategy meaning in its first line.

## Who uses it, on what device

- A golfer from search on a phone, once: picks a preset ("pin tucked right, water right"), their handicap and distance, reads "aim 9 yards left of the flag, saves 0.2 strokes".
- A coach on a tablet in a lesson bay: draws the student's home-course green and hazard, sets the student's handicap, drags the aim marker, and shows the expected score change as it moves.
- A coach on a laptop: builds a set of greens for a course-management session and shares each by URL.

## Inputs

| Input | Unit and range | Default | Notes |
|---|---|---|---|
| Handicap | 0 to 30, steps of 1 | 15 | 003 tiers 0, 5, 10, 15, 20 measured or modeled; above 20 extrapolated, MODELED |
| Shot distance | 60 to 220 yd (m toggle) | 150 | Scales dispersion (radial scale per yard, 003 Anchor 1, S6) |
| Green | preset shape (oval, kidney, long-narrow) or width 15 to 45 yd and depth 15 to 45 yd | oval 30 x 28 yd | |
| Pin | drag on the green, or front/middle/back by left/center/right | middle right | |
| Hazards | up to 3: water, bunker, rough-only; side (short, long, left, right), gap from green edge 0 to 15 yd, width | water right, 3 yd off the edge | |
| Aim point | drag, or left-right and long-short inputs in yd | the model's best aim | Explicit inputs beside the marker, as in 003 |
| Advanced: dispersion override | lateral SD and depth SD in yd | from handicap and distance | For a coach with launch-monitor numbers; labeled USER INPUT |
| Advanced: direction-to-distance ratio | 2.0 to 3.5 | 2.5 | 003 Anchor 2 range, MODELED |

Every hazard and override is optional. With no hazard, the tool shows the center-of-green vs pin answer.

## Outputs

- **Headline**: "Aim 9 yd left and 3 yd long of the flag: 3.41 expected strokes, 0.18 better than aiming at the flag." Tossup wording when the best and the flag aim sit within the 002/003 tossup margin (0.05 strokes).
- **Map**: top-down green, hazards, the dispersion oval (68% and 95% rings) at the current aim, the best aim marked, a heat shading of expected score across aim points.
- **KPI cards**: expected strokes, green hit %, water %, bunker %, strokes vs best aim.
- **"Your dispersion" panel**: lateral and depth SD in yd at this distance, with where each comes from (measured, derived, modeled).
- Share URL with every input. Print view.

## The model

1. **Dispersion oval.** Radial scale per handicap at the shot distance from 003 (`data.sigma_isotropic_ft` path, Anchor 1 proximity and GIR50 distances; S6 Arccos proximity at 60-80 and 100-120 yd added for short shots). Split into depth and lateral axes with the direction-to-distance ratio (003 Anchor 2, MODELED 2.0 to 3.5, default 2.5). Keep 003's rev 7 mishit mixture (short tail) for distance error.
2. **Lateral cross-check.** S1 Broadie direction SD (tee shots, by score band: 5.4, 6.4, 8.1 degrees) gives an angle-based lateral SD (S1 derived: 14.2, 16.8, 21.3 yd at 150 yd). The page shows it beside the modeled lateral SD as a second reading. It does not enter the scored model unless the contract says so (open question 1).
3. **Regions.** A landing point is green, fringe-free rough, bunker, or water by the drawn geometry. No slopes, no bank rollback (Augusta specifics stay in 003).
4. **Pricing.** Green: 003 putt model by distance and handicap (Anchor 8). Rough: up-and-down by handicap from S7 (rough column), failed up-and-down priced as in 003. Bunker: S7 bunker column. Water: one penalty stroke (rules, S9) plus the strokes from a drop at the hazard edge, priced as a rough recovery; MODELED.
5. **Integration and search.** 003's grid integration of a bivariate normal mixture over regions (`score_for_oval`), then 003's coarse-then-refine aim search, inside a search box of the green plus 10 yd.
6. **Out of scope for v1**: wind (003 had a toggle; the generic green has no sourced wind effect by distance), slopes and run-out, tee shots, women, the Tour tier.

### Code changes this implies

- Python: `analysis/008-aim-sandbox/` with a generic-geometry region function and pricing table, importing 003's dispersion and putting functions rather than copying them; tests; an export of per-handicap tables and preset greens to JSON.
- JS: a new page at `site/aim-sandbox/` with a port of the model, live recompute on drag (target under 100 ms on a mid phone at a coarse grid, verdict grid on release), and a parity check against Python. No edit to shipped tools; `site/augusta-12/tool.html` stays as it is.

## Reference values

From the source log, before modeling. Not a contract.

| Handicap | Proximity 100-120 yd, ft (S6) | 50% GIR distance, yd (003 A1) | Broadie direction SD, deg (S1) | Derived lateral SD at 150 yd (S1) | Up-and-down rough / bunker (S7) |
|---|---|---|---|---|---|
| 0 | 48.82 (0-5) | 165 | 5.4 (Am1, 70-83) | 14.2 | 59% / 39% |
| 5 | 54.56 (6-10) | 147 | | | 46% / 28% |
| 10 | | 129 | | | 37% / 21% |
| 15 | 61.85 (11-15) | 110 | 6.4 (Am2, 84-97) | 16.8 | 29% / 17% |
| 20 | 70.76 (16-20) | 92 | 8.1 (Am3, 97-120) | 21.3 | 23% / 13% |

Sanity bounds only (S4, unsourced): width 15-20 yd at scratch to 40-45 yd at 25 handicap. Depth at 100 yd (S3): about 6 yd for 70s shooters to 20 yd for 90s shooters.

Worked expectation, by hand: a 15 handicap at 150 yd to a pin 6 yd from a right-side water edge should aim left of the flag; a scratch at 100 yd to the same pin should aim closer to it. If the model says otherwise, the build notes must say why.

## Page outline

URL `site/aim-sandbox/` (unlisted until promotion: no nav link, no sitemap entry).

1. Title and one-line answer: "Where to aim on the green, given your misses".
2. Handicap, distance and preset pickers, first screen on a phone.
3. The map with the draggable aim and the oval; KPI cards under it.
4. Headline verdict: best aim vs flag, tossup band.
5. "Draw your own green": shape, pin, hazards.
6. "Your dispersion": the two readings (proximity-based model, Broadie angle) and the override.
7. "Why the middle of the green wins more often than you think": one paragraph, numbers from the current screen.
8. Sources and assumptions: modeled ratio, tee-shot angle transfer, water pricing, no wind, no slopes; links to S-numbers.

## Done, as a coach sees it

- On a phone I pick "water right, pin right", 18 handicap, 150 yd and see an aim left of the flag with a stroke saving, without drawing anything.
- I drag the aim onto the flag and the cards show the water % rise and the expected score worsen, live.
- I set a scratch at 100 yd and the best aim moves toward the flag.
- I enter my student's launch-monitor dispersion and the answer updates.
- Each number says measured, derived, or modeled. The share URL reproduces the screen on my laptop.
- Shipped tools, including `site/augusta-12/tool.html`, work and score as before.

## Open questions for the evaluator's contract

1. **Lateral SD source.** Proximity-derived oval split by the modeled ratio (003 method), or S1's angle-based lateral SD scored with depth from proximity. They differ; S1 is tee-shot data.
2. **Above 20 handicap.** 003 stops at 20. Extrapolate to 30 with MODELED labels, or cap scored output at 20.
3. **Water pricing.** One stroke plus a drop at the hazard edge priced as rough is MODELED with no amateur source (S9). Whether the contract wants a sensitivity range shown.
4. **Shot distance below 100 yd.** 003's radial scale is anchored near 150 yd; S6 gives 60-80 yd proximity. Whether the contract tests the short end.
5. **Broadie and Ko 2009** holds per-skill distance and direction error parameters but was not read (PDF did not download). Whether the researcher must read it before the build.
6. **Parity tolerance**: 1e-9 on dispersion SDs, 0.005 strokes on expected score at the verdict grid, 0.5 yd on best aim.
