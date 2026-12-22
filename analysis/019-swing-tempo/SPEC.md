# 019 spec: What is a good golf swing tempo? Swing tempo trainer

Issue #139. Source log: [SOURCES.md](SOURCES.md) (S1 to S17, G1 to G7, read 2026-12-22). Model reuse: none. The tool is a timed audio count plus a table of measured swing times; every time it plays is arithmetic on the reader's settings (SOURCES.md section E), and every reference figure cites a source entry.

## The question

"What is a good golf swing tempo?" Golfers type "golf swing tempo", "golf tempo trainer", "golf swing tempo bpm", "golf tempo 3 to 1" (issue #139). The common answer is "3 to 1": three units of backswing for one of downswing. The sources back 3:1 as a tour reference count and no more. Tour figures run from about 3.0 (S1, S5, S8) to 3.2 (S7), with 3.7 to 3.9 UNVERIFIED (S9). In the one study that states a group average for amateurs, the ratio did not separate skill; the times and the swing-to-swing spread did (S2, S10). No source shows that moving a golfer to 3:1 improves results (G2). Putting runs near 2:1 (S15, S16).

The tool answers with a count the golfer can hear and swing to, set by total time and ratio, and puts the measured times beside it with their sources. The teaching point for a coach: pick a count the player can repeat, since the measured difference between skilled and less skilled golfers is the backswing time and its consistency, not the ratio.

## Who uses it, on what device

- A golfer on a phone at the range or at home: picks a preset (24/8, 21/7, 27/9, putting 2:1), presses play, swings to three tones: takeaway, top, impact. Phone on the ground or in a pocket, so the controls must work with one tap and the sound must keep looping until stopped.
- A coach on a tablet: sets a student's measured backswing and downswing times (from video or a launch monitor), hears their count beside a tour count, and shows where the student sits in the table of measured times.
- A golfer on a laptop: reads the table and the reasons 3:1 is a reference, not a rule.

## Inputs

| Input | Unit and range | Default | Notes |
|---|---|---|---|
| Mode | Full swing, putting | Full swing | Putting default ratio 2.1 (S15) |
| Preset | 18/6, 21/7, 24/8, 27/9, 30/10 frames at 30 fps (S5, S6); putting: SAM tour mean (S15) | 24/8 | Frames converted to seconds on screen |
| Backswing time | 0.40 to 2.00 s, step 0.01 | 0.80 s | Takeaway to top |
| Downswing time | 0.15 to 0.80 s, step 0.01 | 0.27 s | Top to impact |
| Ratio lock | on or off | on | With the lock on, changing one time moves the other to hold the ratio |
| Pause between reps | 2 to 10 s | 4 s | Time to reset the club |
| Sound | three tones, or a steady beat (section E) | three tones | |

## Outputs

- **Headline (the focal element)**: the count itself, "0.80 s back, 0.27 s down: 3.0 to 1", with the play button beside it, no larger than it. One focal element on the first phone screen (playbook c6); hero art smaller than it.
- **Visual count**: a bar or dial that fills on the backswing and the downswing in time with the tones, for golfers with the sound off; it respects `prefers-reduced-motion` (show the phase name instead of animating).
- **Where this sits**: the reader's times plotted against measured points, each labelled with its source beside it (playbook c7): S4 single golfers (tour pro, college player, 10 and 25 handicap, long drive), S10 group means (scratch and 20 handicap), S7 TPI tour driver, S11 elite junior girls, S15 tour putting. Points from one golfer say "one golfer".
- **The 3:1 check**: a short block naming the figures (3.0 S1, 3.2 S7, 3.6 to 3.7 S11, 3.7 to 3.9 S9 UNVERIFIED) and the caution that each system times the top its own way. The caution sits before the figures at every width (playbook).
- **Coach card**: measure the backswing time on video at 30 or 60 fps (frames divided by fps), count it three times, and work on consistency first (S10, S11).
- Share URL with every input.

## The model

No physics. Arithmetic only:

1. Tone times for one rep: `t0 = 0`, `t1 = backswing`, `t2 = backswing + downswing`, then the pause, then repeat.
2. Ratio = backswing / downswing, printed to one decimal.
3. Frames to seconds: `frames / 30`. 24/8 gives 0.800 s and 0.267 s.
4. Steady beat mode: beat length = downswing; beats per minute = 60 / downswing (225 bpm for 24/8, 257 for 21/7, section E).
5. Audio scheduled with the Web Audio API clock (`AudioContext.currentTime`), not `setTimeout`, so tones land within a few milliseconds of their times. Audio starts only on a user tap (browser autoplay rules).
6. Out of scope for v1: microphone or motion-sensor detection of the golfer's own swing; a ratio-by-handicap recommendation (G1); any claim that a ratio improves results (G2); chip and pitch presets presented as measured (G3; a 2:1 short game preset may appear only labelled as a vendor suggestion, S17).

### Code changes this implies

- Python: `analysis/019-swing-tempo/tempo.py` (tone schedule, ratio, frames to seconds, beat mode), tests, `export.py` writing `results/` (presets in seconds, the reference table with source ids, published texts) and a parity fixture.
- JS: a new page at `site/swing-tempo/` with `tempo.js` matching the Python, an audio scheduler, parity check, prerender entry. No shared file changes.

## Reference values

| Figure | Value | Source |
|---|---|---|
| Tour Tempo 24/8 at 30 fps | 0.800 s back, 0.267 s down, 3.0 | S5, derived |
| Tour Tempo 21/7 | 0.700 s, 0.233 s, 3.0 | S5, S6, derived |
| Tour pros, 5 iron, n=12 | backswing 0.7 to 0.8 s, ratio 2.5 to 3.5, mean near 3.0 | S1 |
| One pro, 7 swings | 731 ± 21 ms, 258 ± 8 ms, 2.8 | S4 |
| TPI tour, driver | 847 ms (SD 111), 233 to 296 ms, 3.2 | S7 |
| Skilled, handicap 0.3, n=10 | 0.80 ± 0.12 s, 0.29 ± 0.03 s, 2.8 derived | S10 |
| Unskilled, handicap 20.3, n=10 | 1.04 ± 0.25 s, 0.34 ± 0.05 s, 3.1 derived | S10 |
| Elite junior girls, 7 iron, n=11 | 1.14 s, 0.32 s, 3.56 | S11 |
| Tour putting, n=99 | 670 ms back, 317 ms to impact, 2.1 | S15 |
| Tour range, Sportsbox | 3.7 to 3.9 | S9 UNVERIFIED |

## Page outline

URL `site/swing-tempo/` (unlisted until promotion: no nav link, no sitemap entry).

1. Title and one-line answer: "Tour players swing near 3 to 1: about 0.8 s back and 0.27 s down. The ratio matters less than repeating it."
2. Preset chips, the count and play: first screen on a phone. The count is the focal element.
3. Times and ratio lock, pause, sound mode.
4. "Where this sits": the measured points.
5. "Is 3 to 1 right?": the figures and their caution.
6. With a student: the coach card.
7. Sources and assumptions: frame counts at 30 fps, how each source times the top, preprints and vendor data marked, no proof that a ratio helps.

## Done, as a coach sees it

- On a tablet I tap 24/8 and play; I hear three tones at 0, 0.80 and 1.07 s, repeating after the pause, and the bar fills in time.
- I type a student's 1.04 s and 0.34 s; the page shows 3.1 to 1 and places the point beside the 20 handicap group mean (S10), labelled.
- I switch to putting; the count changes to 0.67 s and 0.32 s, 2.1 to 1 (S15).
- Every reference number cites a source entry; S9 and S17 carry UNVERIFIED. The share URL reproduces the screen. No shipped tool changes.

## Open questions for the evaluator's contract

1. **Timing accuracy.** How to test tone timing in a headless browser: check the scheduled times on the Web Audio clock (an `OfflineAudioContext` render) against the model to 1 ms, or test the schedule function alone.
2. **Ratio lock rule.** Which time moves when the reader edits the other with the lock on.
3. **S9.** Show the UNVERIFIED 3.7 to 3.9 figure with its label, or leave it to the sources section.
4. **Short game preset.** Offer the vendor 2:1 chip preset labelled (S17), or omit it until a measurement exists (G3).
5. **Sound off.** Whether the visual count alone must pass the scenarios, for readers with muted phones.
