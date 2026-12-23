# 013 spec: What tees should I play? Tee picker

Issue #115. Source log: [SOURCES.md](SOURCES.md) (S1 to S10, read 2026-12-22). Model reuse: none for the core. Driver distance by handicap falls back to the R&A measured averages (S7), not to 006. Course Handicap uses the 009 formula (S10, 009 S1).

## The question

"What tees should I play?" Golfers type it with "based on driver distance", "based on handicap", "based on 7 iron distance", and "tee it forward chart". The PGA of America and USGA answer it with one chart (S1, 2011): average driving distance sets an 18-hole length band, 100 to 275 yd in 25 yd rows. The tool takes the golfer's real driver distance, reads the band, and points to the tee set on the golfer's own scorecard that falls in or nearest to it. It then shows, for an example par 4 on each tee set, the club left into the green.

The USGA's 2023 "Best Tees" method (S4) uses 7-iron distance. Its bands sit in a graphic we could not read, so v1 does not model it. The page names it and its two published anchor points (138 yd to about 6,100; 100 yd to about 4,400) as context.

## Who uses it, on what device

- A coach on a tablet at the range: types the student's measured driver distance, shows the band, and shows that from the back tees the student hits fairway wood into most par 4s.
- A golfer on a phone in the car park: types driver distance and the yardage of each tee set from the card, and reads which one to play.
- A golfer who does not know a distance: picks a handicap band and reads the R&A average for it, with a note that handicap explains about 15 percent of the spread in driving distance between golfers (S7c).

## Inputs

| Input | Unit and range | Default | Notes |
|---|---|---|---|
| Driver distance (total) | 100 to 300 yd, step 5 (or m) | 225 | S1 says "average driving distance"; the page asks for total and says so |
| Or handicap band | <6, 6-12, 13-20, 21+ (men); <6 to 29+ (women) | none | S7 table, fills driver distance |
| Tee sets on the card | up to 6, name + 18-hole yards | 5 sets: 3,600 / 4,400 / 5,200 / 6,000 / 6,800 | S4 suggested setup |
| Example par 4 length | 240 to 490 yd per tee set | see open question 3 | S10c par bounds |
| Course Rating, Slope, par per set | optional | empty | For the handicap panel; S10 |
| Units | yd or m | yd | |

## Outputs

- **Headline**: "With a 225-yard drive, play an 18-hole course of 5,800 to 6,000 yards. On this card that is the White tees (5,900)."
- **Band strip**: the S1 rows as a horizontal ladder, the golfer's distance marked, each tee set placed by its length. Exact rows show the S1 band; between rows, the band is interpolated and labeled MODELED.
- **Tee verdict per set**: in band, short of band, long of band, with the gap in yards.
- **Approach club on an example par 4**, per tee set: drive total, yards left, club (S5 carry percentages, S6 method). Uses the golfer's driver carry from total minus the S5 roll for that column, MODELED.
- **Handicap panel** (when CR, Slope and par are typed): Course Handicap per set and the change between two sets (S10, 009 S1), plus Rule 6.2b on different pars (S10b).
- **Context strip**: the "proportionally equivalent" Tour line (S3: 6,700 yd for a 275 yd hitter vs 8,100 for a Tour player); R&A averages by handicap (S7); Best Tees anchors (S4).
- Share URL with every input.

## The model (MODELED where marked)

1. **Band from distance** (S1): at a chart row, the band as printed. Between rows, linear interpolation of both band edges in driver distance (MODELED). Below 100 or above 275 yd: clamp to the end row and say so; the S2 300 yd row is a draft and is not used.
2. **Tee verdict**: a tee set is "in band" if its length lies in the band; otherwise report the yards short or long. Recommend the in-band set, else the nearest set by yards (ties go to the shorter set, per the program's "tee it forward" aim; contract decision).
3. **Handicap fallback** (S7): R&A 2019 men and 2013-19 women total drive means by CONGU band. Label "average of measured club golfers, UK".
4. **Carry from total** (S5): carry = total - roll, roll read from the S5 column by linear interpolation (MODELED).
5. **Approach** (S5, S6): yards left = par 4 length - driver total. Club = the S5 club whose carry (percent of driver carry) plus its roll is nearest; a "driver can reach" state under 0 yards left; a "more than a 3-metal" state when even 3-metal falls short.
6. **Course Handicap** (S10): `Index x Slope / 113 + (CR - par)`, rounded per 009; change between sets as in S10 "Derived".
7. **Out of scope for v1**: the Best Tees 7-iron model (bands unread), the Longleaf length scale as a second chart (open question 1), carry vs total conversion beyond S5 roll, altitude, women's par bounds as a separate mode beyond the S7 and S10c tables, any per-hole scorecard import.

### Code changes this implies

- Python: `analysis/013-tee-picker/tees.py` (steps 1 to 6), tests, `export.py` writing `results/` (the S1 table, the interpolated grid 100 to 275 yd, the S7 table, the S5 table) and a parity fixture.
- JS: a new page at `site/tee-picker/` with `tees.js`, `app.js`, `tees.css`; parity check against Python.
- No edit to any shipped tool. Links from the gapping chart (006) and shots-received (009) wait for promotion.

## Reference values

From the source log. Not a contract.

| Case | Value | Source |
|---|---|---|
| 275 / 250 / 225 / 200 yd drive | 6,700-6,900 / 6,200-6,400 / 5,800-6,000 / 5,200-5,400 yd | S1 |
| 175 / 150 / 125 / 100 yd drive | 4,400-4,600 / 3,500-3,700 / 2,800-3,000 / 2,100-2,300 yd | S1 |
| Band midpoint / drive | 22.0 to 26.5, not constant | S1 (derived) |
| Best Tees anchors (7-iron) | 138 yd to about 6,100; 100 yd to about 4,400 | S4, S4b |
| R&A men total drive, <6 / 6-12 / 13-20 / 21+ | 239.2 / 219.8 / 200.0 / 176.6 yd | S7 |
| R&A women, <6 / 6-12 / 13-20 / 21-28 / 29+ | 196.7 / 177.5 / 155.0 / 141.5 / 119.8 yd | S7 |
| Longleaf roll at 200 / 250 carry | 20 / 15 yd | S5 |
| Club carry, % of driver: 3-metal / 7i / PW / SW | 90 / 64 / 50 / 42 | S5 |
| Par 4 at 200 carry, driver + 6i | 361 yd | S5, S6 check |
| Par 4 bounds, men / women | 240-490 / 200-420 yd | S10c |

## Page outline

URL `site/tee-picker/` (unlisted until promotion: no nav link, no sitemap entry).

1. Title and one-line answer: "Pick the tees by how far you drive it, not by your ego: here is the length that fits."
2. Driver distance (or handicap band) and the card's tee sets: first screen on a phone.
3. Headline with the band and the matching tee set; the band strip.
4. "What you hit into a par 4": the approach table per tee set.
5. "Does it change my handicap?": the Course Handicap panel.
6. "Where the chart comes from": S1, S3, and the Best Tees note.
7. With a student: a card a coach can use on the first tee.
8. Sources and assumptions: total distance, chart rows step 25 yd, interpolation MODELED, Longleaf club percentages credited to TrackMan with data not shown.

## Done, as a coach sees it

- On a tablet I type 225 yd and the five default sets, and read "5,800 to 6,000 yards" and the 6,000 set on the first screen.
- I type 212 yd and see an interpolated band labeled modeled, and the verdict changes as I step the distance.
- I set the back tees' par 4 and the student sees fairway wood left in, then moves up a set and sees a mid-iron.
- Every number cites a source entry or says MODELED. The share URL reproduces the screen. No shipped tool changes.

## Open questions for the evaluator's contract

1. **Second chart.** Show Longleaf (S5, driver carry, longer lengths than S1 at the same distance) beside S1, or S1 alone with Longleaf only for the club percentages.
2. **Interpolation.** Linear between rows (MODELED), or snap to the nearest row and show only printed bands.
3. **Example par 4 length.** User types it per set; or a default scaled from the set's 18-hole length (no sourced mix; S4c's 359 yd "reasonable" men's par 4 is a summary only); or the S5 par-4 ladder at the golfer's carry.
4. **Tie rule.** When two sets sit the same distance from the band, recommend the shorter (program aim) or the longer.
5. **Distance definition.** Total (S7 measures total; S1 silent) or carry (S5). The page must say which.
6. **Parity tolerance.** 1e-9 on all outputs (closed form, table lookups).
