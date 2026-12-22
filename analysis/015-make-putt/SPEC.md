# 015 spec: What percentage of putts should I make from this distance? Make-putt odds

Issue #117. Source log: [SOURCES.md](SOURCES.md) (S1 to S14, read 2026-12-22). Model reuse: the strokes-gained putting baseline. The one-putt form is Broadie's Appendix A (S1, eq. A1), checked against the PGA Tour's 2026 bands (S2) and fitted to Arccos handicap bands (S6). Closed form, no integration.

## The question

"What percentage of putts should I make from this distance?" Golfers type it as "putting make percentage by distance", "by handicap", "what percentage of 6 foot putts do pros make". The data give a firm frame: Tour players make about half from 8 ft (S1) and 43.76 percent from 9 to 10 ft (S2); a scratch golfer makes 69 percent from 3 to 5 ft and a 20 handicap 43 percent (S6); past 15 ft handicap makes little difference (S7, S8). The tool shows, for a length the coach sets, the make odds for a Tour player and for the reader's handicap, the measured band it comes from, and the three-putt odds where a source measures them.

The teaching point: most amateurs expect to hole far more from 6 to 10 ft than anyone does. The page asks for a guess before it shows the answer.

## Who uses it, on what device

- A coach on a tablet on the practice green: sets 8 ft, asks the student to guess, reveals Tour 50 percent and 20 handicap near 21 percent, and moves the practice to lag putts.
- A golfer on a phone after a round: types a handicap and a length and reads whether the misses were normal.
- A golfer on a laptop: compares the curves for 0 to 20 handicap from 2 to 30 ft.

## Inputs

| Input | Unit and range | Default | Notes |
|---|---|---|---|
| Putt length | 2 to 40 ft (0.6 to 12 m), step 1 ft | 8 ft | Tour 50 percent point (S1) |
| Handicap | 0 to 20, step 1 | 15 | S6 covers 0 to 20 only; above 20 the page says no source |
| Guess | 0 to 100 percent, optional | empty | Hidden answer until the reader guesses or taps "Show me" |
| Units | ft or m | ft | |

## Outputs

- **Headline (the focal number)**: "From 8 ft a 15 handicap makes about 23 percent. A Tour player makes about 50." Both numbers large, the reader's first.
- **Guess result**: the gap between the guess and the reader's handicap curve, in points, one plain sentence.
- **Measured band beside the curve**: the S6 band that holds the length (3-5, 6-9, 10-14 ft) with its printed value, and the S2 Tour band with its make percent and attempt count. Source named beside each number.
- **Make-odds curve**: Tour and the reader's handicap from 2 to 30 ft, the chosen length marked, S2 and S6 bands drawn as steps behind the curves.
- **Distance ladder**: 3, 4, 5, 6, 8, 10, 15, 20, 30 ft with Tour and handicap make percent.
- **Three-putt odds**: Tour by first-putt band (S3, measured, 2026); amateur three-putt rate by handicap band (S11, Arccos 2017), shown as context with its date. No model.
- **50 percent distance**: Tour 8 ft (S1), 90-golfer 5 ft (S1), score groups 8.2 / 5.8 / 5.1 / 3.8 ft (S5).
- Share URL with every input except the guess.

## The model (MODELED, label on the page)

All distances in yards inside the model, as S1.

1. **One-putt probability** (S1 eq. A1): `p1(d) = (2 Phi(ac / sa) - 1) * (Phi((h - t) / (sd (d + t))) - Phi(-t / (sd (d + t))))`, `ac = atan(r / d)`, r = 2.125 in, t = 0.5 yd, h = 2/3 yd.
2. **Tour**: sa = 1.46 deg, sd = 0.057 (S1). Check: within about 2 points of S2 at band midpoints from 3.5 to 9.5 ft (S1 derived).
3. **Handicap 0, 5, 10, 15, 20**: sd fixed (contract decision, open question 1), sa fitted per handicap so the band mean of `p1` matches the S6 band values (3-5, 6-9, 10-14 ft). The fit and its residuals go to `results/`. Researcher's first fit with sd at its floor: sa 2.48 / 2.82 / 3.22 / 3.82 / 4.2 deg, RMS 0.3 to 3.0 points (S10). Conductor's check with sd fixed at 0.057: sa 2.26 / 2.60 / 2.98 / 3.57 / 3.94 deg, RMS 1.0 to 3.7 points; 8 ft gives 34.8 / 30.7 / 27.0 / 22.7 / 20.7 percent (MODELED, not a contract).
4. **Between handicaps**: linear interpolation of sa between the fitted points.
5. **Band mean**: average of `p1` over equal steps across the band's edges (S10's assumption; the real putt mix inside a band is unknown). Name it on the page.
6. **Out of scope for v1**: expected putts to hole out (S1's three-putt parameters are unpublished and no amateur table exists), handicaps above 20, slope, break and green speed (012 covers speed), blending Shot Scope (S8, S9) with Arccos, any per-foot amateur figure presented as measured.

### Code changes this implies

- Python: `analysis/015-make-putt/makeputt.py` (steps 1 to 5), tests, `export.py` writing `results/` (the curve per handicap 0 to 20 and Tour, 2 to 40 ft; the fit table) and a parity fixture.
- JS: a new page at `site/make-putt/` with its own model file, app, CSS; parity check against Python; prerender entry.
- No edit to any shipped tool. Links from 007, 012 and the tools hub wait for promotion.

## Reference values

From the source log, before modeling. Not a contract.

| Case | Value | Source |
|---|---|---|
| Tour 50 percent one-putt distance | 8 ft | S1 |
| 90-golfer 50 percent one-putt distance | 5 ft | S1 |
| Tour model one-putt at 3 / 5 / 8 / 10 / 20 ft | 95.4 / 76.1 / 50.4 / 39.3 / 14.9 percent | S1 (derived) |
| Tour 2026, 3-4 / 4-5 / 7-8 / 9-10 / 10-15 ft | 92.46 / 81.81 / 53.91 / 43.76 / 31.86 percent | S2 |
| Arccos 3-5 ft, 0 / 5 / 10 / 15 / 20 hcp | 69 / 63 / 55 / 47 / 43 percent | S6 |
| Arccos 6-9 ft, same | 39 / 34 / 32 / 28 / 26 percent | S6 |
| Arccos 10-14 ft, same | 22 / 20 / 20 / 18 / 17 percent | S6 |
| Tour three-putt, 5-10 / 20-25 / over 25 ft | 0.30 / 1.84 / 8.71 percent | S3 |
| Three-putt rate, 1-5 / 6-10 / 11-15 / 15+ hcp | 9.44 / 11.71 / 14.51 / 19.58 percent | S11 |
| Hole radius | 2.125 in | S1, S13 |

## Page outline

URL `site/make-putt/` (unlisted until promotion: no nav link, no sitemap entry).

1. Title and one-line answer: "Tour players make half their 8-footers. A 15 handicap makes about one in four."
2. Length, handicap, guess: first screen on a phone. The make percent for the reader's handicap is the one focal number; no hero art larger than it.
3. Guess reveal and the headline, with the measured band and its source beside the number.
4. "From every distance": the curve and the ladder.
5. "Three-putts": S3 and S11, each with its year.
6. With a student: a guess-then-reveal drill card and what it means for lag practice.
7. Sources and assumptions: Arccos bands with no sample size, band-mean assumption, Tour data by era (2003-2010 model vs 2026 bands), sources that disagree (S8 vs S6) and why the page does not blend them.

## Done, as a coach sees it

- On a tablet I set 8 ft and 20 handicap, the student guesses 60, and the page shows about 21 percent and the gap, with Arccos named beside the number, on the first screen.
- I move to 4 ft and read Tour near 87 percent beside the 2026 Tour band value 81.81 to 92.46.
- I type 25 handicap and the page says no source covers it instead of extrapolating.
- Every number cites a source entry or says MODELED. The share URL reproduces the screen. No shipped tool changes.

## Open questions for the evaluator's contract

1. **Distance SD for amateurs.** Fix sd at Tour's 0.057, or a larger fixed value, before fitting sa. S6 bands do not identify it (S10).
2. **Tour curve.** S1 model (2003-2010) as the curve with S2 bands behind it, or a fit to S2 2026 bands. The check gap is about 2 points.
3. **Band edges.** S2 band 344 to 347 edges are inferred (S2); S6 edges taken as printed. Confirm the band-mean method.
4. **Handicap range.** Stop at 20, or allow 21 to 36 with a "no source" state and no number.
5. **Guess.** Required before the reveal, or optional with "Show me".
6. **Parity tolerance.** 1e-9 on `p1` and fitted sa.
