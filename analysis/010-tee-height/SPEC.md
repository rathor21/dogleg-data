# 010 spec: How high should I tee my driver? Tee height lab

Issue #96. Source log: [SOURCES.md](SOURCES.md) (S1 to S18, read 2026-12-21). Model reuse: ball flight (`site/ball-flight/flight.js` and its Python source in `analysis/004-ball-flight-laws/`). The lab already takes `attack` and `strikeUp`; this tool adds tee height in front of them.

## The question

"How high should I tee my driver?" The honest answer from the best data (S1, S5): no single height wins, and a player's normal tee height did not predict driving distance. What tee height does change is where the ball meets the face and the angle of attack, and those two move carry. The tool shows a golfer what lowering or raising the tee does to their own drive, and where the rule of thumb (S18) sits.

Search phrasings it answers (from the #96 demand evidence): "how high should I tee my driver", "what is the optimal tee height for driver", "tee height for driver in inches", "tee height for driver mm", "does tee height affect distance".

## Who uses it, on what device

- A golfer on a phone at the range: enters a club speed and their usual tee height, drags a tee slider, reads "Teeing it 0.5 in lower costs about N yards of carry for a swing like yours."
- A coach on a laptop or tablet with a student: shows that the tee works through strike height and attack angle, and why the right height differs by swing.
- A golfer who read "half the ball above the crown": sees what that rule gives in inches and where it sits against tour heights (S4).

## Inputs

| Input | Unit and range | Default | Notes |
|---|---|---|---|
| Club speed | 60 to 130 mph | 95 | Lab domain limits apply |
| Usual tee height | 0.25 to 2.5 in above ground to the bottom of the ball (S2), mm toggle | 1.3 in | Default from S4 mean (1.30 in, 2021 US Open estimates); labeled as such |
| Usual attack angle | -5 to +6 deg | lab driver default | Optional; "I don't know" uses the lab default |
| Usual strike height | -10 to +10 mm from face center | 0 | Optional; "I don't know" uses center |
| New tee height | same range as usual | usual | The slider the page is built around |
| Sensitivity set | men driver-only (T3 no turf), men Phase I all (derived), men Phase II, women Phase II | men Phase I all | S6; each labeled with n and whether clubs were mixed |
| Units | in or mm; yd or m | in, yd | |

## Outputs

- **Headline**: "Lowering your tee from 1.3 in to 0.8 in moves your strike about 2 mm down the face and your attack angle about 0.9 deg down. Modeled carry: 245 to 239 yd."
- **Two-lever breakdown**: carry change split into the strike-height part and the attack-angle part, each run through the ball flight model with the other held fixed, plus the combined run.
- **Ball and face picture**: a driver face (53 mm, S17) with the ball's impact point moving as the tee slider moves, and a side view of ball, tee and ground with tee height measured to the bottom of the ball.
- **Report finding panel**: "Across 20 tested players, normal tee height did not predict distance" (S1, S5), with the US Open range 0.88 to 1.67 in (S4).
- **Robot panel**: the robot lost 2 to about 14 yd of total when impact dropped 15 mm (S8, S10). Shown as the source's number, not modeled.
- **Rule of thumb marker**: half the ball above the crown (S18) shown on the side view for a face height the user can set (default 53 mm, S17).
- **Tee limit note**: the tee itself may be at most 4 in long (S15).
- Share URL with every input.

## The model

1. **Tee height to strike height**: delta_strike_mm = -k_strike x delta_tee_in, where k_strike comes from the chosen S6 sensitivity set (default 4.2 mm per inch, men Phase I all nine, stated on R08 p.13).
2. **Tee height to attack angle**: delta_attack_deg = -k_attack x delta_tee_in (default 1.79 deg per inch, derived from Table 3). All four sets agree within 1.69 to 1.85 deg per inch, which is the most stable number in S6.
3. **Tee height to club speed**: delta_speed_mph = -k_speed x delta_tee_in from the same set (0.02 to 1.3 mph per inch). Shown, applied, and flagged as small and noisy.
4. **Ball flight**: run the lab's driver model with clubSpeed, attack, and strikeUp shifted by steps 1 to 3; dynamic loft follows attack through `loftForAttack` (MODELED in the lab). Carry, total, launch, spin, and descent all come from the lab model.
5. **Check against the source**: for each sensitivity set, the modeled per-inch carry change is shown next to the measured S6 carry slope. The page states the gap; it never tunes the lab to close it.
6. **Out of scope for v1**: fairway woods and irons off a tee (Tables 5 and 6 mix clubs, S6 note), turf lies, recommending a single "best" height for a player (no source gives one, Gaps), face height lookup by driver model (S17 UNVERIFIED).

### Code changes this implies

- Python: `analysis/010-tee-height/` with `tee.py` (steps 1 to 3 plus a call into the 004 flight model), tests, and `export.py` writing a parity fixture and `results/` tables (carry change per inch for a grid of club speed and sensitivity set).
- JS: a new page at `site/tee-height/` with `tee.js` (port of steps 1 to 3), `app.js`, `tee.css`, reusing `site/ball-flight/flight.js` and its model JSON read-only. Parity check against Python.
- No edit to the ball flight lab or any shipped tool. A link from the lab to this page waits for promotion.

## Reference values

From the source log, before modeling. Not a contract.

| Case | Value | Source |
|---|---|---|
| Strike height per inch lowered, men Phase I | 4.2 mm | S6 (R08 p.13) |
| Attack angle per inch lowered, four sets | 1.69 to 1.85 deg | S6 |
| Carry per inch lowered, measured | 5.9 (men, driver alone), 12.2 (men Phase I, derived), 12.8 (men II), 27.2 (women II) yd | S6 |
| Robot total loss, impact 15 mm low | 2 to about 14 yd | S8, S10 |
| US Open tee heights | 0.881 to 1.669 in, mean 1.30 | S4 |
| Normal tee height vs distance | no relationship | S1, S5 |
| Tee length limit | 4 in (101.6 mm) | S15 |
| Driver ball speed peak | about 2 mm above face center | S12 |

## Page outline

URL `site/tee-height/` (unlisted until promotion: no nav link, no sitemap entry).

1. Title and one-line answer: "There is no one right tee height. Here is what yours changes."
2. Club speed, usual tee height, new tee height slider: first screen on a phone.
3. Headline result and the side view with the ball, tee, and face.
4. "Two levers": strike height and attack angle, each with its share of the carry change.
5. "What the test found": the 20-player finding, the US Open range, the robot panel.
6. "Half the ball above the crown": the rule of thumb on the picture, labeled as a rule of thumb.
7. Next: link to the ball flight lab for the full delivery.
8. Sources and assumptions: R22-08 sample size and elite players, mixed clubs in Phase II, simulated distances, the lab's symmetric smash loss.

## Done, as a coach sees it

- On a phone I set 95 mph and 1.3 in, drag to 0.8 in, and read the carry change and the two levers without scrolling past the first screen.
- I switch the sensitivity set to women Phase II and the page says the sample mixed driver and 3-wood.
- The page tells my student that tee height alone did not predict distance in the test, and shows why: it works through strike and attack.
- Every number cites a source entry. The share URL reproduces the screen on my laptop. The ball flight lab works as before.

## Open questions for the evaluator's contract

1. **Smash loss shape.** The lab's smash loss is symmetric about face center. R07 puts peak ball speed about 2 mm above center; the R08 robot gained ball speed as impact dropped (S9). Keep the lab model as is and disclose, or block the build until the gap is measured against S14?
2. **Default sensitivity set.** Men Phase I all nine (n=9, driver incl. turf) or the driver-only no-turf group (n=3)? The spec picks the first for sample size.
3. **Club speed slope.** Apply it (noisy, 0.02 to 1.3 mph per inch) or hold club speed fixed and show the slope as a note.
4. **Measured vs modeled carry.** What gap between the lab's per-inch carry and the S6 carry slope is acceptable to ship with disclosure.
5. **Range of tee heights.** 0.25 to 2.5 in exceeds the tested range (0.75 to about 1.67 in plus normal). Clamp to the tested range, or extrapolate with a warning.
6. **Parity tolerance**: 1e-9 on steps 1 to 3; the lab's existing parity tolerance on carry.
