# 006 spec: Distance by handicap gapping chart

Issue #75. Source log: [SOURCES.md](SOURCES.md) (S1 to S15, read 2026-12-21). Model reuse: the 004 ball flight model (`analysis/004-ball-flight-laws/`), amateur presets.

## The question

"How far should I hit my 7-iron for my handicap?" A golfer picks a handicap and sees what each club carries for golfers at that level. A coach then drags club speed to match a student and sees every club's carry and the gap to the next club, with gaps that fall outside the target band marked.

Search phrasings it answers (from #75): "how far should i hit my 7 iron", "how far should i hit my 7 iron by handicap", "as a beginner", "women", "meters".

## Who uses it, on what device

- A golfer from search on a phone, once: picks a handicap, reads the 7-iron number and the table.
- A coach at the range on a phone with a launch monitor reading: enters the student's driver club speed, sees the bag's carries and where two clubs overlap or leave a hole.
- A coach on a laptop building a bag plan: compares two handicap bands side by side.

## Inputs

| Input | Unit and range | Default | Notes |
|---|---|---|---|
| Handicap | 0 to 30, steps of 1 (bands shown: 0, 5, 10, 15, 20, 25, 30) | 15 | Sets the default driver club speed and the measured reference points |
| Golfer | Men, women | Men | Women's speeds from S2, 7-iron reference from S5 |
| Driver club speed | mph (km/h toggle), 60 to 125 | from handicap (S1, S2) | A coach override. Every club scales from it |
| Units | yards, meters | yards | "meters" appears in the autocomplete list |
| Clubs in the bag | toggle per club, driver through PW | all on | A coach removes clubs the student does not carry; gaps recompute |
| Target gap | 8 to 15 yd | 10 yd | S11 (about 10), S12 (8 to 10) |

Driver speed by handicap between published points interpolates in a straight line. Above the highest published handicap (bogey, 92 mph men; 15, 79 mph women) the tool extends the line and marks the value MODELED.

## Outputs

- Headline for the selected club: "At a 15 handicap, a 7-iron carries about 154 yd" (measured, S4), with the model's carry at the chosen speed beside it.
- The bag table: club, club speed, modeled carry, gap to the next club, and the measured reference where one exists (7-iron S4/S5, PW S6). Each value labeled measured or modeled.
- The gapping chart: one bar per club, carry on the axis, gaps drawn between bars, gaps under 6 yd or over 1.5 times the target marked (an overlap or a hole).
- A share URL carrying every input, like the lab's query string. A print view of the table.

## The model

1. **Driver club speed** from handicap: S1 (men) and S2 (women), interpolated between published points.
2. **Club speed down the bag**: the 004 amateur preset ladder (`presets.preset(club, "amateur")`) gives each club's speed at a 94 mph driver. The tool scales the ladder by driver speed / 94. Iron speed by handicap is MODELED (SOURCES Gaps). The ratios sit near the cross-checks: 004 amateur 7-iron / driver 0.834, TrackMan default 6-iron 0.851 (S3d), tour 7-iron 0.800 (S9d).
3. **Carry**: `presets.fly(presets.scale_speed(preset, speed))` at standard air. Attack, dynamic loft and spin trim stay those of the amateur preset.
4. **Women**: the same ladder and model, driven by S2 speeds. Loft and attack stay the amateur preset's; the page says so.
5. **Measured reference points** sit beside the model, never replace it: men's 7-iron S4, women's 7-iron S5, PW S6 (shown raw, with its non-monotonic flaw noted).
6. **Out of scope for v1**: GW, SW, LW (nothing sourced), total distance and roll, dispersion, loft-based gap advice (S14 unverified).

### Code changes this implies

- Python: `analysis/006-club-gapping/gapping.py` (speed by handicap, bag table, gap flags) with tests, and an export of reference tables. No edit to 004 files.
- JS: a new page reusing `site/ball-flight/flight.js` and the launch code. The lab's output must not change; its tests and parity must still pass.

## Reference values

First run of the 004 model by the conductor, 2026-12-21. Not a contract; the evaluator sets those. Men, driver speed from S1, the ladder scaled.

| Handicap | Driver mph | Driver | 3w | 5w | Hybrid | 4i | 5i | 6i | 7i | 8i | 9i | PW |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 0 | 110 | 256 | 240 | 231 | 216 | 204 | 193 | 178 | 164 | 153 | 142 | 126 |
| 5 | 101 | 233 | 218 | 209 | 198 | 187 | 178 | 165 | 152 | 141 | 131 | 115 |
| 10 | 95 | 216 | 201 | 193 | 183 | 173 | 165 | 154 | 143 | 132 | 123 | 108 |
| 14.5 | 94 | 213 | 198 | 190 | 180 | 171 | 163 | 152 | 141 | 131 | 121 | 106 |
| Bogey (~18) | 92 | 206 | 192 | 184 | 175 | 166 | 159 | 149 | 138 | 127 | 118 | 104 |

Carry in yards, standard air (1.194 kg/m^3).

### The model against the measured points

| Handicap | Model 7i | S4 7i | Model PW | S6 PW |
|---|---|---|---|---|
| 0 | 164 | 178 | 126 | 141 |
| 5 | 152 | 164 | 115 | 126 |
| 10 | 143 | 161 | 108 | 127 |
| 15 (model 14.5) | 141 | 154 | 106 | 121 |

The model runs 12 to 18 yd short of the Shot Scope 7-iron and 11 to 19 yd short of the PW at every band. Likely causes: amateur iron speeds above the 004 ladder (S15, unverified, implies 7-iron / driver 0.847 against the ladder's 0.834), stronger lofts in game-improvement sets, and Shot Scope's "carry" possibly holding some roll (S4 conflict note). The 004 driver at 110 mph (256 yd) sits near the unverified Shot Scope scratch driver carry, 258.1 (S8).

## Page outline

URL `site/club-gapping/` (unlisted until promotion: no nav link, no sitemap entry).

1. Title and one-line answer: "How far you should hit each club for your handicap".
2. Handicap picker (large slider plus band chips) and golfer toggle, first screen on a phone.
3. Headline for the 7-iron (the search question), measured and modeled.
4. Gapping chart with flagged gaps; tap a club to select it.
5. Bag table with the "measured" and "modeled" labels. Print and share.
6. Coach panel ("Match a student"): driver speed override, clubs in the bag, target gap.
7. "Why the gaps shrink": slower speed compresses the gaps at the long end; one paragraph and one figure (gap vs club for two handicaps).
8. Sources and assumptions: measured vs modeled, the model gap to Shot Scope and its likely causes, the missing wedges, links to S-numbers.

## Done, as a coach sees it

- On a phone I pick 15 and see the 7-iron answer and the whole bag without hunting.
- I enter a student's 88 mph driver speed and every club moves down, and the long-club gaps shrink, so I can show why a 4-iron and 5-iron fly the same.
- I switch off the 3-iron and 4-iron and the hybrid-to-5-iron gap appears and gets flagged if it is a hole.
- Each number says whether it is measured (with its source) or modeled.
- The lab (`site/ball-flight/`) works and scores as before.

## Open questions for the evaluator's contract

- Calibration: ship the 004 ladder as is and disclose the 12 to 18 yd shortfall against S4, or fit an amateur iron speed ratio so the model's 7-iron meets S4 within a tolerance. The conductor leans to a fit of one ratio per golfer group with the fit documented, since the page's headline answer is the 7-iron.
- Women: S5 gives only the 7-iron; whether the contract checks the women's model 7-iron against S5.
- Whether S6 (non-monotonic, gender unstated) enters any check or only disclosure.
- JS-to-Python parity tolerance on carry (the lab's tolerance is the starting point).
