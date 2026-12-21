# 012 spec: How hard should I hit a putt? Putting speed lab

Issue #98. Source log: [SOURCES.md](SOURCES.md) (S1 to S16, read 2026-12-21). Model reuse: none. The tool needs a rolling-deceleration model tied to the Stimpmeter (S1, S2, S4) and a capture-speed model (S6, S7). Both are new and small: closed-form kinematics, no integration.

## The question

"How hard should I hit a putt, and how far past the hole?" Golfers ask it as "how hard to hit a putt", "how to judge putting speed", "putting distance control". The physics gives a firm frame: on a level green at stimp 10 the ball slows at about 0.55 m/s² (S4, MODELED from S1); a ball dead center drops at up to 1.63 m/s (S6, S7) and an off-center ball needs less. The tool shows, for a putt the coach sets up, the launch speed for each roll-past, the speed at the hole, the width of hole that still catches the ball at that speed, and where the ball stops after a miss.

No data-based optimum roll-past exists in the sources (S10 to S13). The page shows the trade-off and names the claims (Pelz 17 in, a vendor claim; Broadie's 1.5 ft, a model assumption) without endorsing one.

## Who uses it, on what device

- A coach on a tablet on the practice green: sets stimp, putt length and slope, shows a student that a putt hit to stop 17 in past meets a hole about 8 cm wide, and one hit 6 ft past meets a hole about 4 cm wide.
- A golfer on a phone: reads how much farther past the hole a downhill putt runs on fast greens for the same stroke, and when a downhill putt does not stop.
- A golfer before a round: types the club's posted stimp and sees the launch speed change from a 9 to an 11.

## Inputs

| Input | Unit and range | Default | Notes |
|---|---|---|---|
| Green speed | stimp 6 to 14 ft, step 0.5 | 10 | S4, S15, S16 |
| Putt length | 1 to 60 ft (0.3 to 18 m) | 10 ft | |
| Slope along the line | -4 to +4 percent grade, uphill positive | 0 | Straight up or down only in v1 (S1 eq. 36) |
| Target roll-past | 0 to 8 ft (0 to 2.4 m) | 17 in (0.43 m) | The ball's stopping point past the hole if it missed; the user may also drag it |
| Entry offset | 0 to hole radius | 0 (center) | Optional, for the capture panel |
| Units | ft/in or m; mph or m/s | ft, m/s | |

## Outputs

- **Headline**: "To finish 17 in past on a stimp 10 green, the ball reaches the hole at 0.69 m/s. The hole catches a centered ball up to 1.63 m/s, so you have room to hit it firmer."
- **Speed at the hole and effective hole width** at that speed: `2 RH sqrt(1 - v / 1.63)` (S6 derived), drawn as the hole with the catchable width shaded.
- **Roll-past ladder**: for roll-past 0, 6 in, 17 in, 18 in (S2 convention), 3 ft, 6 ft: launch speed, hole speed, effective hole width. Marks where hole speed passes 1.63 m/s (lip-out at center) for this stimp and slope.
- **Same stroke, other greens**: the launch speed fixed, roll-past at stimp 8, 10, 12 (S4 table).
- **Slope panel**: roll-past and hole speed uphill and downhill; a "does not stop" state when the downhill grade reaches `rho_g` (S1 eq. 18; 4.5 deg at stimp 10, S4).
- **Context strip**: Arccos three-putts per round, 1.6 (1-5 HCP) against 3.2 (15+) (S14); Tour and 90-golfer 50 percent make distances, 8 ft and 5 ft (S13). Context only; the model does not use them.
- **Roll-past claims panel**: Pelz 17 in (S10, vendor claim, no data shown), Broadie 1.5 ft (S13, model assumption), Hyvärinen 0.5 m (S11, model output). The page states that none is a measured optimum.
- Share URL with every input.

## The model (MODELED, label on the page)

1. **Deceleration from stimp** (S1, S2): Stimpmeter exit speed `v_s = 1.83 m/s`; level-green deceleration `a0 = v_s² / (2 · 0.3048 · S)`; `rho_g = a0 / ((5/7) g)`, g = 9.81 m/s².
2. **Slope** (S1 eq. 36): grade p percent, `phi = atan(p / 100)`; `a = (5/7) g (rho_g cos phi + sin phi)`, phi positive uphill. If `a <= 0` the ball does not stop.
3. **Launch speed for a roll-past r over length d**: `v0 = sqrt(2 a (d + r))`.
4. **Hole speed**: `vh = sqrt(2 a r)` (equal to `sqrt(v0² - 2 a d)`).
5. **Capture**: `vc(delta) = 1.63 (1 - (delta / RH)²)`, RH = 0.054 m (S6, Penner's fit to Holmes); effective width `2 RH sqrt(1 - vh / 1.63)`. Slope correction to `vc` (S1 eq. 30) is a contract decision (open question 3).
6. **Same stroke on another green**: hold `v0`, recompute `a`, roll-past `v0² / (2a) - d`.
7. **Out of scope for v1**: breaking putts and aim (the aim sandbox covers lines; S2 geometry is a later tool), grain, skid and hop at launch, speed-dependent drag, flagstick in, a make-probability model, any "best roll-past" figure.

### Code changes this implies

- Python: `analysis/012-putting-speed/putt.py` (steps 1 to 6), tests, `export.py` writing `results/` (a grid of stimp x length x slope x roll-past) and a parity fixture.
- JS: a new page at `site/putting-speed/` with `putt.js`, `app.js`, `putt.css`; parity check against Python.
- No edit to any shipped tool. Links from the aim sandbox and the tools hub wait for promotion.

## Reference values

From the source log, before modeling. Not a contract.

| Case | Value | Source |
|---|---|---|
| Stimpmeter exit speed | 1.83 m/s (calculated, not measured) | S1, S2 |
| Level deceleration, stimp 8 / 10 / 12 | 0.687 / 0.549 / 0.458 m/s² | S4 (derived) |
| Downhill no-stop slope, stimp 8 / 10 / 12 | 5.6 / 4.5 / 3.7 deg | S4 (derived) |
| Max capture speed, center | 1.63 m/s (1.626) | S6, S7 |
| Hole speed at 17 in past, stimp 10 | 0.69 m/s | S4 (derived) |
| Roll-past at 1.63 m/s, stimp 8 / 10 / 12 | 6.3 / 7.9 / 9.5 ft | S4 (derived) |
| Effective hole width at 0 / 0.5 / 1.0 / 1.5 m/s | 10.8 / 9.0 / 6.7 / 3.1 cm | S6 (derived) |
| Hole diameter | 4.25 in (108 mm) | S9 (secondhand) |
| Ball diameter, minimum | 1.680 in (42.67 mm) | S8 |
| Three-putts per round, 1-5 / 15+ HCP | 1.6 / 3.2 | S14 |

## Page outline

URL `site/putting-speed/` (unlisted until promotion: no nav link, no sitemap entry).

1. Title and one-line answer: "Firm enough to finish past the hole, soft enough to drop: here is the window for your green."
2. Stimp, length, slope, roll-past: first screen on a phone.
3. Headline, the hole with its catchable width, the speed gauge against 1.63 m/s.
4. "How far past": the roll-past ladder.
5. "Same stroke, faster green": stimp 8, 10, 12.
6. "Uphill and downhill": the slope panel and the no-stop state.
7. "What about 17 inches?": the claims panel.
8. With a student: a speed drill card built on the numbers.
9. Sources and assumptions: exit speed calculated, constant deceleration, straight putts, no grain, historic stimp tables.

## Done, as a coach sees it

- On a tablet I set stimp 10, 10 ft, level, 17 in past, and read 0.69 m/s at the hole and a catchable width near 8 cm on the first screen.
- I drag roll-past to 6 ft and the student sees the catchable width shrink and then vanish past about 7.9 ft.
- I set a 4 percent downhill on a stimp 12 green and the page says the ball does not stop, and why.
- Every number cites a source entry or says MODELED. The share URL reproduces the screen. No shipped tool changes.

## Open questions for the evaluator's contract

1. **Exit speed.** Use 1.83 m/s (S1, S2, calculated) alone, or show a sensitivity band (S1 says errors square; UNVERIFIED measured values run 1.88 to 1.95 m/s). Do not use S3's 95.5 in/s.
2. **Default roll-past.** 17 in (S10, vendor claim, most searched) or 18 in (S2 convention). Either way the page labels it a convention.
3. **Slope correction to capture speed.** Apply S1 eq. 30 (Penner's small-slope approximation) or hold 1.63 m/s on slopes and say so.
4. **Slope range.** Cap at 4 percent (S16: 3 percent at stimp 10 is already too steep for a hole) or allow up to the no-stop state on every stimp.
5. **Units.** Hole speed in m/s (the sources' unit) or mph for US readers, or both.
6. **Parity tolerance.** 1e-9 on all outputs (closed form).
