# 018 spec: How much club for an uphill shot? Uphill and downhill yardage

Issue #138. Source log: [SOURCES.md](SOURCES.md) (S1 to S17, read 2026-12-22). Model reuse: the 004 ball flight model (`flight.py`, `flight.js`) and its club presets, as 005 uses them, with one change of stop rule: the flight ends where the ball comes down through the target's height, not launch height. No published test measures carry to a raised or lowered green (G1), so every yardage change on the page is MODELED.

## The question

"How much club for an uphill shot?" Golfers type "uphill golf shot distance calculator", "golf slope adjusted distance", "golf elevation calculator". Forums trade three rules of thumb that disagree: 1 yd per yd of rise, 1 yd per 3 ft (the same), and one club per 10 to 30 ft (S15). Rangefinder makers each print a different worked example, 0.83 to 1.0 yd per yd of rise, and publish no formula (S7 to S9).

The tool answers with the ball's own flight: a target 30 ft (10 yd) up costs a Tour 7 iron about 9 yd of carry, an LPGA or average amateur 7 iron about 11, and a Tour driver about 13. A higher, steeper shot loses less. Downhill gains a little less than uphill costs. The teaching point for a coach: the rule of thumb is close for a high iron and short for a low one, and the gap grows with the height change.

## Who uses it, on what device

- A golfer on a phone at home or on the range: types a yardage and a height change from a course guide or GPS app, picks a player type, and reads the "plays like" yardage and the club. Not for use during a round (S11, S12): the page says so.
- A coach on a tablet: shows a student why the same 15 ft rise costs a 5 iron more than a wedge, with the two flights drawn side by side.
- A golfer on a laptop: reads the table of carry change by club for -30 to +30 yd of height.

## Inputs

| Input | Unit and range | Default | Notes |
|---|---|---|---|
| Distance to the target, horizontal | 50 to 300 yd (45 to 275 m), step 1 | 150 yd | Horizontal, not line of sight (S8 note). A help line shows the line-of-sight conversion. |
| Height change, target minus ball | -100 to +100 ft (-30 to +30 m), step 1 | +30 ft | Uphill positive |
| Player | Tour men (S1), Tour women (S2), average amateur (004 preset) | average amateur | 004 presets, unchanged |
| Units | yd/ft or m/m | yd/ft | |

## Outputs

- **Headline (the focal number)**: "Plays like 161 yd" for the reader's shot, with the change beside it, "+11 yd for 30 ft up", MODELED. One focal element on the first phone screen (playbook c6); hero art smaller than it.
- **The club**: the shortest preset club whose modeled carry to the target height reaches the target, and its margin in yards. Same club list as 004.
- **Two-flight picture**: side view, the chosen club's flight on flat ground (dashed) and to the raised or lowered target (solid), the height change drawn to scale with its own scale strip under the drawing (playbook), the yardage gap labelled in clear space.
- **Rule-of-thumb check**: the three forum rules (S15) and the three rangefinder examples (S7 to S9) beside the model's figure for this shot, each with its source next to it (playbook c7).
- **Table by club**: carry change for -30, -20, -10, +10, +20, +30 yd of height, for the chosen player, one precision per column (whole yards, playbook).
- **Too high**: when the target sits above the club's peak height the row reads "does not reach: peak 27 yd" and the picture shows the flight passing under the target.
- **Rules note** (before the headline on every width, playbook caution rule): measuring elevation change is not allowed in a round under Rule 4.3a(1) unless a Local Rule allows it (S11, S12). Use the page to plan and practise.
- Share URL with every input.

## The model (MODELED, label on the page)

1. **Launch**: each club's preset delivery for the chosen player, as 005's `preset_launch` builds it (004 `presets.preset`, `launch.deliver`), standard air, spin axis 0.
2. **Flight**: 004's equations and RK4 step, dt 0.01 s. New stop rule: on the descending side (vz < 0), stop where z falls through the target height H, interpolated linear in the step as 004 does at z = 0. If the peak sits below H, the shot does not reach.
3. **Carry to height**: `c(H)` = downrange distance at that crossing. `c(0)` equals 004's flat carry to the same tolerance as 004's parity.
4. **Change**: `delta(H) = c(0) - c(H)` for each club. Report it against the model's own flat carry, not TrackMan's carry: the model sits 8 to 12 yd short on Tour 7 iron to PW (S17), and the change is less sensitive to that than the absolute carry.
5. **Plays like**: `D + delta(H)` for the club whose `c(H)` first reaches D, with delta read at that club; the shortest such club is the pick.
6. **Out of scope for v1**: wind, temperature and altitude (005 covers them; link after promotion), roll on the slope, lie and stance on a slope (S14 studies the swing, not the carry), line-of-sight input, landing angle changes on the green.

### Code changes this implies

- Python: `analysis/018-uphill-yardage/elevation.py` importing 004's `_make_deriv` and `_rk4` read-only, its own stop rule, tests, `export.py` writing `results/` (the change grid by player, club and height; published texts) and a parity fixture.
- JS: a new page at `site/uphill-yardage/` with its own model file importing `site/ball-flight/flight.js` read-only; parity check against Python; prerender entry.
- No edit to `flight.py`, `flight.js` or any shipped tool. If the builder finds it must touch a shared file, read `blast-radius` first.

## Reference values

Conductor's run, 004 presets through 005's `preset_launch`, standard air, MODELED, not a contract. Change in carry, yd (negative is shorter) for a target at that height:

| Club, player | Flat carry | -20 yd | -10 yd | -5 yd | +5 yd | +10 yd | +20 yd |
|---|---|---|---|---|---|---|---|
| Driver, Tour men | 282.1 | +21.6 | +11.4 | +5.9 | -6.4 | -13.3 | -30.1 |
| 7 iron, Tour men | 171.7 | +16.4 | +8.4 | +4.2 | -4.4 | -9.1 | -19.7 |
| PW, Tour men | 130.5 | +15.7 | +8.0 | +4.1 | -4.3 | -8.9 | -19.9 |
| 7 iron, average amateur | 141.2 | +18.1 | +9.4 | +4.9 | -5.2 | -11.1 | -26.4 |
| PW, average amateur | 106.3 | +16.8 | +8.8 | +4.5 | -4.9 | -10.4 | -26.1 |
| 7 iron, Tour women | 141.2 | | +9.3 | | | -10.9 | |

Peak heights: Tour 7 iron 36.6 yd, amateur 7 iron 26.1 yd, amateur driver 26.7 yd. A target 1 yd above the peak returns "does not reach" for every club tested.

Checks:

| Figure | Value | Source |
|---|---|---|
| Bushnell example, 160 yd at +6% plays 168 | 0.83 yd per yd of rise | S7, derived |
| Leupold example, 150 yd at 6 deg up plays 164 | 0.89 yd per yd | S9, derived |
| Nikon formula, horizontal plus height | 1.0 yd per yd | S8 |
| Model, Tour 7 iron, +10 yd | 0.91 yd per yd | this run |
| Model, amateur 7 iron, +10 yd | 1.11 yd per yd | this run |
| Flat carry at H = 0 | equals 004 carry | 004 parity |

## Page outline

URL `site/uphill-yardage/` (unlisted until promotion: no nav link, no sitemap entry).

1. Title and one-line answer: "A green 30 ft above you plays about 9 to 11 yd longer with a 7 iron; lower, flatter shots lose more."
2. Rules note, then distance, height change and player: first screen on a phone. Plays-like yardage and club are the focal element.
3. "Your shot": the two-flight side view.
4. "What the rules of thumb say": the three forum rules and three rangefinder examples beside the model's figure.
5. Table by club.
6. With a student: a coach card (high shots lose less to a rise; ask for peak height on the launch monitor).
7. Sources and assumptions: TrackMan 2023 presets, carry defined at launch height (S5), no measured validation, model offset from TrackMan on short irons, rules.

## Done, as a coach sees it

- On a tablet I set 150 yd, +30 ft, average amateur, and read a plays-like figure about 11 yd longer with the club named, MODELED, on the first screen.
- I switch to Tour men and the change drops to about 9 yd; the picture shows the higher flight.
- I set +100 ft with a driver range and the page says which clubs do not reach and why.
- Every number cites a source entry or says MODELED. The share URL reproduces the screen. No shipped tool changes.

## Open questions for the evaluator's contract

1. **Distance input.** Horizontal alone (this spec), or a line-of-sight toggle with the angle as a second input.
2. **Player presets.** The 004 "average amateur" preset has no land-angle or peak-height source by handicap (G2). Keep it with a label, or offer Tour men and women only.
3. **Club pick rule.** Shortest club that reaches (this spec), or nearest carry with a plus-or-minus margin.
4. **Parity tolerance.** 004's parity tolerance on c(H); printed values round to whole yards.
5. **Rules note placement.** Before the headline on every width (this spec), or in the sources section.
