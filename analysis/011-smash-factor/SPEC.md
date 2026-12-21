# 011 spec: What is a good smash factor for my handicap? Smash factor check

Issue #97. Source log: [SOURCES.md](SOURCES.md) (S1 to S23, read 2026-12-21). Model reuse: ball flight (`site/ball-flight/flight.js` and its Python source in `analysis/004-ball-flight-laws/`). The lab already computes smash from spin loft (`smash_of`) and an off-center loss (`smash_strike_factor`); this tool puts a golfer's own number next to handicap benchmarks and prices the gap in carry.

## The question

"What is a good smash factor for my handicap?" For the driver the best public data answers it: TrackMan Combine averages run from 1.43 (bogey, men) to 1.49 (scratch and Tour) (S1). For irons and wedges no amateur benchmark exists (S6, Gaps); the page says so and shows Tour values by club (S5) as the sole reference. The tool turns a number golfers see on every launch monitor into a target with a price: "Your 1.41 sits below the 10 handicap average of 1.45. At your club speed, closing that gap adds about N mph of ball speed and N yards of carry."

Search phrasings it answers (from the #97 demand evidence): "what is a good smash factor", "good smash factor for driver", "smash factor for 7 iron", "what is a good ball speed for my club speed", "ball speed vs club head speed calculator".

## Who uses it, on what device

- A golfer on a phone at a simulator bay or range: types club speed and ball speed from the monitor, picks a handicap, reads where they sit and what the gap costs.
- A coach on a tablet with a student: shows that the same swing speed buys more ball speed from a centered strike, and how much carry the student leaves behind.
- A golfer with a 7 iron number: learns there is no amateur benchmark, sees the Tour value by club, and reads why a lofted club's smash runs lower.

## Inputs

| Input | Unit and range | Default | Notes |
|---|---|---|---|
| Club | driver, 3w, 5w, hybrid, 3i to 9i, PW (S5 rows) | driver | Handicap benchmarks exist for the driver alone |
| Club speed | 60 to 130 mph (lab domain) | 94 | S2 average male golfer |
| Ball speed or smash | mph, or a smash value | 133 mph | S3 average male golfer; either field drives the other |
| Benchmark group | men or women | men | S1 columns |
| Handicap | men: scratch, 5, 10, 14.5, bogey; women: scratch, 5, 10, 15 | 14.5 | Published columns, no interpolation |
| Monitor type | radar or camera | radar | A note (S7, S8); changes no number |
| Units | yd or m; mph or m/s | yd, mph | |

## Outputs

- **Headline**: "Your smash factor is 1.415. The average golfer (14.5 handicap) column shows 1.44, scratch 1.49." Driver rungs; other clubs show the Tour value for that club (S5) and the line "No published amateur benchmark exists for this club" (S6).
- **Benchmark ladder**: the S1 values for the chosen group as a short scale with the user's marker on it. Each rung cites S1 and states "TrackMan Combine averages; sample size not published."
- **Price of the gap**: ball speed at each benchmark smash for the user's club speed (club speed x smash), and modeled carry for each through the lab's driver model with the lab's default delivery for that club. Carry differences come from the model, not from the S17 rules of thumb.
- **Where smash goes**: a driver face (53 mm, S18) with the R&A robot loss at center, 12.7 mm and 25.4 mm toe, heel, high and low for the modern 457 cc driver (S19), shown as the source's numbers. The page states the lab's own off-center loss beside it and that the two differ (see open question 1).
- **Ceiling panel**: no governing body gives a maximum smash (S16). The rules cap face spring at 239 µs plus 18 µs (S11) and COR at 0.822 plus 0.008 (S14). The page says what those limits are and does not print a "max smash" number unless the contract allows a derived one.
- **Monitor note**: TrackMan measures club speed at the head's geometric center; camera units use the face center (S7), so smash can differ by device (S8).
- **Your average vs their average**: a short note that TrackMan's published smash does not equal its ball speed over club speed averages (S1 to S3, 1.44 against 1.415), so a golfer who matches both speeds can still "miss" the smash rung.
- Share URL with every input.

## The model

1. **Smash**: smash = ball speed / club speed. If the user enters smash, ball speed = club speed x smash.
2. **Benchmark lookup**: the S1 table for the chosen group and handicap. Driver rungs. Tour by club from S5.
3. **Ball speed at each rung**: club speed x rung smash.
4. **Carry at each rung**: run the lab model with clubSpeed fixed and smash forced to the rung value. The lab today derives smash from spin loft; the builder adds a read-only override path in the 011 wrapper (no edit to the lab), or scales the lab's smash with the strike factor input. Which path is a contract decision (open question 2).
5. **Strike panel**: S19 values printed as data, not fitted.
6. **Out of scope for v1**: amateur iron and wedge benchmarks (none sourced), percentiles (no spread published), a handicap estimate from smash, any "max smash" figure without a governing body source, fitting the lab's strike loss to S19.

### Code changes this implies

- Python: `analysis/011-smash-factor/` with `smash.py` (steps 1 to 4, calling the 004 model read-only), tests, and `export.py` writing a parity fixture and `results/` tables (carry at each benchmark rung for a grid of club speeds).
- JS: a new page at `site/smash-factor/` with `smash.js`, `app.js`, `smash.css`, reusing `site/ball-flight/flight.js` and its model JSON read-only. Parity check against Python.
- No edit to the ball flight lab or any shipped tool. A link from the lab and from 010 waits for promotion.

## Reference values

From the source log, before modeling. Not a contract.

| Case | Value | Source |
|---|---|---|
| Men driver smash, scratch / 5 / 10 / 14.5 / bogey | 1.49 / 1.45 / 1.45 / 1.44 / 1.43 | S1 |
| Women driver smash, scratch / 5 / 10 / 15 | 1.46 / 1.45 / 1.44 / 1.41 | S1 |
| Men driver club speed, same order | 110 / 101 / 95 / 94 / 92 mph | S2 |
| Men driver ball speed, same order | 161 / 147 / 138 / 133 / 131 mph | S3 |
| PGA Tour smash, driver / 7i / PW | 1.49 / 1.34 / 1.24 | S5 |
| Modern driver, ball speed lost at 12.7 mm heel / high / low | 2.1 / 2.8 / 1.9 percent | S19 (derived) |
| Modern driver, center ball speed at 109 mph | 158.4 mph (1.453) | S19 |
| Face flexibility limit | 239 µs plus 18 µs | S11 |
| COR limit | 0.822 plus 0.008 | S14 |

## Page outline

URL `site/smash-factor/` (unlisted until promotion: no nav link, no sitemap entry).

1. Title and one-line answer: "For a driver, 1.44 is the average golfer and 1.49 is scratch. Here is where you sit."
2. Club, club speed, ball speed, handicap: first screen on a phone.
3. Headline and the benchmark ladder with the user's marker.
4. "What the gap costs": ball speed and modeled carry at each rung.
5. "Where smash goes": the face picture with the robot losses.
6. "Irons and wedges": Tour values by club, and why no amateur number exists.
7. "Is there a maximum?": the rules limits.
8. Next: link to the ball flight lab for the full delivery.
9. Sources and assumptions: unpublished samples, radar against camera, smash not equal to the ratio of averages, robot data on one modern driver.

## Done, as a coach sees it

- On a phone I enter 94 and 133 with a driver and read 1.415, the 14.5 rung at 1.44, and the carry each rung buys, without scrolling past the first screen.
- I switch to a 7 iron and the page tells my student no amateur benchmark exists and shows the Tour 1.34.
- I show the face picture and the student sees a heel strike costs more than a toe strike on a modern driver.
- Every number cites a source entry. The share URL reproduces the screen on my laptop. The ball flight lab works as before.

## Open questions for the evaluator's contract

1. **Strike loss.** The lab's symmetric quadratic loss gives 3.2 percent at 12.7 mm and 12.9 at 25.4 mm; the R&A robot on a modern driver lost 1.6 (toe) to 6.8 (heel) at 25.4 mm (S19). Print the robot data alone and disclose the lab's figure, or keep the lab out of the strike panel.
2. **Smash override.** Force the rung smash into the lab run through a wrapper, or reach it through the strike factor. The first is plain; the second keeps the lab's own physics.
3. **Ratio mismatch.** Show S1 smash as published (1.44) while S2 and S3 imply 1.415, with the note, or show both.
4. **Ceiling.** Allow the 1.488 figure derived in 004's source log (Anchor 13), or print no maximum.
5. **Handicaps between columns.** Snap to the nearest published column (spec) or interpolate.
6. **Parity tolerance**: 1e-9 on steps 1 to 3; the lab's existing parity tolerance on carry.
