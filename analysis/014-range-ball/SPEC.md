# 014 spec: How much shorter are range balls? Range ball converter

Issue #116. Source log: [SOURCES.md](SOURCES.md) (S1 to S10, read 2026-12-22). Model reuse: ball flight (`site/ball-flight/flight.js` and its Python source in `analysis/004-ball-flight-laws/`), read only, to check each test's printed launch conditions against its printed carry.

## The question

"How much shorter are range balls?" Golfers type it with "compared to real balls", "distance loss", "distance calculator" and "vs pro v1". The answer is a range, not one factor. Four first-hand tests put the driver gap between 2.0 and 10.6 percent of carry (S1 to S4), and at the wedge one test has the range ball 4 yd longer (S3) while two have it shorter (S1, S4). The tool takes the carry a golfer reads on the range, the club, and the kind of range ball, and returns the on-course carry band those tests imply, with each test shown as its own point. It then shows why: the launch numbers each test printed, flown through the lab's model.

## Who uses it, on what device

- A coach on a tablet at the range: types the student's range 7-iron carry, shows the band of on-course carry, and warns that wedge numbers from range balls can run either way.
- A golfer on a phone at the range bay: types the carry the bay screen shows, picks the ball type off the bucket, and reads a course number for the club.
- A golfer on a laptop who saw a fitting number on range balls and wants to know how far off it is.

## Inputs

| Input | Unit and range | Default | Notes |
|---|---|---|---|
| Club group | driver, mid iron (5i to 7i), short iron and wedge (PW, 50 deg) | 7-iron (mid iron) | Groups match where the tests have data; woods and hybrids have none (open question 1) |
| Range carry | 30 to 320 yd, step 1 (or m) | 165 | S1 range 7-iron carry |
| Range ball type | standard practice ball, limited flight, not sure | not sure | S5 categories; limited flight gets a warning, no number (S5, S10) |
| Screen converts to premium? | yes, no, not sure | not sure | S5 to S7: if the bay screen already converts, apply no correction |
| Units | yd or m | yd | |

## Outputs

- **Headline**: "A 165-yard range 7-iron carries about 173 to 177 yards with a premium ball. Two tests, both on camera monitors." Range and test count come from the chosen club group.
- **Test strip**: one marker per test with a number for that club group (S1 to S4), each labeled by source, method (monitor or robot), and shot count where printed. The band runs from the smallest to the largest gap.
- **Wedge warning**: in the short-iron group, the line that the tests disagree on direction (S3 longer, S1 and S4 shorter) and on spin (S1 more, S3 half, S4 about 400 less).
- **Ball type note**: limited flight (S5: ball speed 2 percent or more lower; S10 seller claim about 30 percent less distance) prints no corrected number in v1. "Screen converts: yes" prints "no correction needed" with S5 to S7.
- **Why it happens**: per test and club, the printed ball speed, launch and spin for both balls, the printed carry, and the lab model's carry from the same launch numbers, labeled MODELED. The gap between printed and modeled carry is shown, not hidden.
- **Speed alone**: the lab model's carry with ball speed 2 percent lower and all else held (the S5 threshold), MODELED, for the chosen club group's S1 launch row.
- Share URL with every input.

## The model (MODELED where marked)

1. **Gap per test** (S1 to S4): gap = premium carry / range carry, from each test's printed numbers. S3 prints yard gaps with no baseline carry; it enters as a yard offset at its stated club speed, or is shown as a marker with no ratio (open question 2).
2. **Band**: on-course carry = range carry x gap, for each test in the chosen club group; the band is the min and max. With one test in a group, the band is that point, labeled "one test".
3. **Club groups**: driver (S1, S2, S3, S4), mid iron (S1 7i, S2 6i, S3 5i), short iron and wedge (S1 PW, S3 PW, S4 50 deg). No interpolation between groups in v1.
4. **Flight check** (MODELED): run `simulate()` on each printed row of S1 and S2 (ball speed, launch, spin; spin axis 0, start direction 0, standard air) and report modeled carry against printed carry. S1 and S2 carries come from camera monitors (source log inference), so dimple wear may not show in them.
5. **Speed alone** (MODELED): S1 premium row for the group with ball speed x 0.98, through the same model.
6. **Out of scope for v1**: a limited-flight correction factor (no maker number), wear and age (no data), woods and hybrids, dispersion (S3 says driver lateral spread doubles; no numbers to model), altitude and temperature (tool 005 covers them).

### Code changes this implies

- Python: `analysis/014-range-ball/range.py` (steps 1 to 5, calling the 004 model read only), tests, `export.py` writing `results/` (the test table, gap ratios, band per group, flight check per row) and a parity fixture.
- JS: a new page at `site/range-ball/` with `range.js`, `app.js`, `range.css`, reusing `site/ball-flight/flight.js` and its model JSON read only. Parity check against Python.
- No edit to the ball flight lab or any shipped tool. Links from 005 and 006 wait for promotion.

## Reference values

From the source log. Not a contract.

| Case | Value | Source |
|---|---|---|
| Driver carry, premium / range | 284 / 254; 298 / 280; 290.1 / 284.2 yd | S1, S2, S4 |
| Driver gap, percent of premium carry | 10.6 / 6.0 / 2.0; S3 12 yd at 95 and 105 mph | S1, S2, S4, S3 (derived) |
| Mid iron carry, premium / range | 7i 177 / 165; 6i 190.75 / 181.5 yd; S3 5i 8 yd shorter | S1, S2, S3 |
| Wedge carry, premium / range | PW 132 / 128; 50 deg 128.1 / 124.8 yd; S3 PW 4 yd longer | S1, S4, S3 |
| Ball speed ratio, range / premium, driver | 0.945 (S1), 0.964 (S2) | derived |
| Limited flight threshold | ball speed 2 percent or more lower | S5 |
| Limited flight seller claim | about 30 percent less distance | S10 |
| Derived example: 165 yd range 7-iron | x 177/165 = 177; x 190.75/181.5 = 173.4 yd | S1, S2 (derived) |

## Page outline

URL `site/range-ball/` (unlisted until promotion: no nav link, no sitemap entry).

1. Title and one-line answer: "Range balls fly 2 to 11 percent shorter with a driver, and the wedge can go either way."
2. Club, range carry, ball type: first screen on a phone.
3. Headline with the band; the test strip with sources beside each marker.
4. "Which ball is in the bucket?": the S5 categories in plain words, the limited flight warning, and the converts-to-premium check.
5. "Why range balls fly differently": the launch table per test and the flight check.
6. With a student: what to tell a golfer who gapped wedges on range balls.
7. Sources and assumptions: small tests, one tester or robot each, unnamed range ball makes, camera-computed carry.

## Done, as a coach sees it

- On a tablet I pick 7-iron, type 165, and read a band with two sources named beside it on the first screen.
- I switch to wedge and see the warning that tests disagree on direction before I see any number.
- I pick limited flight and the tool tells me it has no sourced correction instead of inventing one.
- Every number cites a source entry or says MODELED. The share URL reproduces the screen. No shipped tool changes.

## Open questions for the evaluator's contract

1. **Woods and hybrids.** Leave them out, or map them to the driver group with a label.
2. **S3 in the band.** Use S3's yard gaps as fixed offsets, scale them by range carry, or show S3 only as a marker outside the band.
3. **Band width rule.** Min to max of tests, or each test as its own point with no band.
4. **Flight check mismatch.** If the model misses a printed carry by more than a set tolerance, show both or drop the row. Name the tolerance.
5. **Converts to premium.** If "yes", hide the band or show it greyed with "no correction needed".
6. **Parity tolerance.** 1e-9 on table lookups; the lab's existing tolerance on flown carries.
