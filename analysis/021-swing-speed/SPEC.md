# 021 spec: How many yards is 1 mph of swing speed worth? Swing speed gain calculator

Issue #154. Source log: [SOURCES.md](SOURCES.md) (S1 to S24, G1 to G7, read 2026-12-22). Model reuse: the ball flight model of 004 (`analysis/004-ball-flight-laws/`, amateur driver preset, speed scaled with loft, attack, path, face and spin trim held) for carry and total, and the R&A/USGA value of distance (S16) for strokes. Both are labelled MODELED or "estimate from averages" wherever they show.

## The question

"How many yards is 1 mph of swing speed worth?" Golfers type "swing speed to distance", "how many yards per mph swing speed", "increase swing speed by 5 mph" (issue #154). The common answer is "3 yards per mph". The sources put it at 2 to 3 yd per mph of club speed, with 3 a ceiling (S1, S3, S7), and the 004 model gives about 2 yd of total and 3 of carry for an average amateur (S8). The second half of the question is the one the ball flight lab does not answer: what the yards are worth on the card. The R&A/USGA "Value of Distance" report puts a yard of amateur driving distance at 0.0070 strokes per hole, about 0.1 per round (S16).

The tool answers with a before and after: your speed now, your speed with the gain, the yards between them, and the strokes per round those yards are worth on average. The teaching point for a coach: 5 mph is a large gain (controlled training trials pooled 2.3 mph, S20), worth about a stroke a round, and only if strike and accuracy hold (G5).

## Who uses it, on what device

- A golfer on a phone after a launch monitor session or a fitting: types the driver speed the screen showed, picks a gain, reads the strokes per round.
- A coach on a tablet planning a speed block: shows a student what 2, 5 and 10 mph would be worth, beside what trials measured.
- A golfer on a laptop deciding whether to buy a speed training system: reads the training evidence and the sources.

## Inputs

| Input | Unit and range | Default | Notes |
|---|---|---|---|
| Driver club speed now | 60 to 130 mph, step 1 (km/h toggle) | 94 | S9 average man. Presets from S9 rows and S10 Tour |
| Speed gain | 1 to 15 mph, step 1 | 5 | Presets 2 (S20 pooled), 5, 10 |
| Speed kind | club or ball speed | club | Ball speed input converts with smash (S12) |
| Smash factor | 1.30 to 1.52 | 1.44 | S9; only used for ball speed input and the ball speed readout |
| Units | yd or m | yd | |

## Outputs

- **Headline (the focal element)**: "+5 mph: about 10 yd longer, worth about 1.0 stroke a round", the yards from the model (or the agreed range, question 1) and strokes from S16. One focal point on the first phone screen (playbook c6); hero art smaller than it.
- **Before and after strip**: two rows, now and with the gain: club speed, ball speed, carry, total (MODELED, S8). One precision per column (playbook).
- **The rule of thumb check**: the yards per mph the page used beside the published figures: TrackMan up to 3 (S1), FlightScope up to 2.5 carry (S3), about 2 per mph of ball speed (S2, S4), TrackMan 2010 chart 3.2 with launch re-optimised (S5). A caution before the figures at every width: vendor figures are ceilings and say no carry or total.
- **Where your speed sits**: the reader's two speeds on the S9 ladder (men and women by handicap) and S10 Tour, each source named beside its value (playbook c7).
- **What training has measured**: S20 pooled +2.3 mph (0.9 to 3.8, low certainty), S21 strength plus golf-specific about 4% of club speed, S22 overspeed warm-up +2.6 mph with no ball speed gain; company figures S23 and S24 labelled as company-run with no control group shown. The page promises no gain.
- **Coach card**: measure three swings on the same monitor, compare like with like (club to club, ball to ball), and check strike (011) and dispersion before banking the yards.
- Share URL with every input.

## The model

1. `ball_speed(club, smash) = club * smash`; ball speed input divides by smash.
2. `carry_total(club_mph)`: 004's amateur driver preset scaled to the speed (`scale_speed`, `fly`, `flight.roll`), as S8 ran it. Ported to JS through `export.py` as a table at 1 mph steps from 60 to 130 mph; the page interpolates nothing between steps since inputs are whole mph.
3. `yards_gained = total(now + gain) - total(now)` (and carry the same way).
4. `strokes_per_round = yards_gained * 0.0070 * 14` (S16 amateur, 14 drives). Tour reader (speed 110 and up, or a Tour preset): 0.0050 (S16 Tour row), shown as a second line, not mixed.
5. Out of scope for v1: irons and wedges; age; female-specific strokes value (S16's 0.0139 comes from another model); any claim that training adds a given speed; accuracy loss with speed (G5).

### Code changes this implies

- Python: `analysis/021-swing-speed/speed.py` (inputs, the table read, yards and strokes), tests, `export.py` writing `results/` (the speed table from the 004 model, the S9 and S10 ladder, published texts) and a parity fixture. 004 is imported read-only; no 004 file changes.
- JS: a new page at `site/swing-speed/` with `speed.js` matching the Python, parity check, prerender entry.

## Reference values

| Figure | Value | Source |
|---|---|---|
| Yards per mph club speed | up to 3 | S1 |
| Carry per mph club speed | up to 2.5 | S3 |
| Yards per mph ball speed | about 2 | S2, S4 |
| Model, amateur 93 to 95 mph | about 3.1 carry, 2.1 total per mph | S8 (MODELED) |
| USGA recreational | 2.84 per mph club, 2.02 per mph ball | S6 UNVERIFIED, not shown |
| Average man | 94 mph club, 133 ball, smash 1.44 | S9 |
| Tour | 115 mph club, 171 ball, 1.49 | S10 |
| Strokes per yard of drive, amateur | 0.0070 per hole, 0.098 per round | S16 |
| Strokes per yard of drive, Tour | 0.0050 per hole, 0.070 per round | S16 |
| Training, pooled controlled | +2.3 mph (0.9 to 3.8), low certainty | S20 |

## Page outline

URL `site/swing-speed/` (unlisted until promotion: no nav link, no sitemap entry).

1. Title and one-line answer: "About 2 to 3 yards per mph, and about a tenth of a stroke a round per yard."
2. Speed now, gain, and the headline: first screen on a phone.
3. Before and after strip.
4. Where your speed sits (S9, S10 ladder).
5. The rule of thumb check, caution first.
6. What training has measured.
7. With a student: the coach card.
8. Sources and assumptions: the 004 model and its preset, strokes as an average association (S16 R^2 low, fairway hit held), S6 not read.

## Done, as a coach sees it

- On a tablet I type 94 mph and +5; I see about 10 yd of total, more of carry, and about 1 stroke a round, each with its source.
- I switch to ball speed and type 133; the club speed reads 92 at smash 1.44 and the answer follows.
- I set 112 mph; the Tour strokes line shows beside the amateur one.
- The training card shows 2.3 mph pooled before any company figure, and the page never says a plan will add speed.
- Every number cites a source entry; model values carry MODELED. The share URL reproduces the screen. No shipped tool changes.

## Open questions for the evaluator's contract

1. **Yards per mph.** Use the 004 model's total (S8, about 2.1 per mph at 94 mph), or the published range 2 to 3 (S7) and show the answer as a range.
2. **Carry or total in the headline.** S16's value is per yard of driving distance (total); the vendor figures mix carry and total.
3. **Strokes value by handicap.** One amateur figure (S16, 0.0070) for every reader, or scale it (G4, MODELED).
4. **Default gain.** 5 mph (the phrasing golfers type) or 2 mph (S20 pooled).
5. **S6.** Leave the UNVERIFIED USGA 2.84 off the page, as here, or show it marked UNVERIFIED.
