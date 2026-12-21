# 009 spec: How many shots do I get? shots-received converter

Issue #99. Source log: [SOURCES.md](SOURCES.md) (S1 to S9, read 2026-12-21). Model reuse: none. This is a formula tool built on the World Handicap System Rules of Handicapping (S1 to S7). It links to 007 (where you lose strokes) as further reading, with no modeled bridge.

## The question

"How many shots does a 15 handicap get on this course?" A golfer enters a Handicap Index and the tee's Course Rating, Slope Rating and par. The page shows the Course Handicap, the Playing Handicap for the chosen format, which holes get a stroke, and what each part of the formula adds.

Search phrasings it answers (from the #99 demand evidence): "how many shots does a 15 handicap get", "what is my course handicap", "course handicap calculator", "what is the course handicap formula", "playing handicap vs course handicap", "golf course rating vs slope".

Free calculators already answer the number. This tool must also teach: it splits the shots received into the slope part and the rating-minus-par part, so a golfer sees why the same Index gives 13 shots on one tee and 19 on another.

## Who uses it, on what device

- A golfer on a phone, at home or on the first tee: types an Index and the numbers off the scorecard, reads "You get 19 shots: one on every hole, plus a second on stroke index 1."
- A club golfer before a competition: picks the format (individual stroke play, four-ball, match play) and reads the Playing Handicap with the recommended allowance.
- A coach or club captain on a laptop: compares two or three tee sets side by side to show why moving up a tee changes the shots received.

## Inputs

| Input | Unit and range | Default | Notes |
|---|---|---|---|
| Handicap Index | +10.0 to 54.0, steps of 0.1 | 15.0 | Plus Index entered as "+2.3" (S4); 54.0 cap (S5c) |
| Holes | 18 or 9 | 18 | 9-hole formula S1d |
| Course Rating | 50.0 to 85.0 (18), 25.0 to 42.5 (9) | 73.1 | Default from the S9 sample tee |
| Slope Rating | 55 to 155, integer | 132 | Range UNVERIFIED (S5b); 113 marked standard (S5) |
| Par | 27 to 80 (18-hole range wide enough for par-3 courses) | 72 | Par 72 for the default is an assumption, labeled |
| Format | individual stroke play 95%, Stableford 95%, four-ball stroke play 85%, four-ball par/bogey 90%, singles match play 100%, four-ball match play 90%, custom % | individual stroke play 95% | S3; labeled "recommended, your committee may set others" |
| Field under 30 players | toggle | off | Sets 100% for individual stroke play (S3 note) |
| Stroke index per hole | optional, 18 integers | 1 to 18 in hole order | For a hole-by-hole card; without it, show counts by stroke index |
| Compare tees | up to 3 extra (Rating, Slope, Par) | none | Side-by-side table |
| Match play opponent | optional second Index | none | Lowest plays off zero, other gets the difference (S3b) |

## Outputs

- **Headline**: "A 15.0 Index gets 18 shots in individual stroke play on this tee (Course Handicap 18.6, Playing Handicap 18 at 95%)."
- **Formula breakdown**: Index 15.0, times Slope 132 / 113, gives 17.5 (the slope part adds 2.5); plus Course Rating minus par, 1.1; Course Handicap 18.6. A bar shows the Index, the slope part, and the rating part, each its own segment.
- **Stroke card**: 18 holes by stroke index, each marked 0, 1, 2 (or a give-back for plus handicaps, S4), with net par and net double bogey per hole when par per hole is entered (S7).
- **Tee comparison table**: Course Handicap and Playing Handicap for each tee set entered.
- **Match play line**: strokes the higher handicap receives and on which stroke indexes.
- **Sensitivity strip**: shots received for Index 0 to 36 on this tee, so a coach can read every student off one chart.
- Share URL with every input. Print view sized for a scorecard holder.

## The model

1. **Course Handicap, 18 holes** (S1): CH = Index x Slope / 113 + (Course Rating - par). Keep the full value (S1b).
2. **Course Handicap, 9 holes** (S1d): CH9 = (Index / 2) x Slope9 / 113 + (Rating9 - par9).
3. **Playing Handicap** (S1c, S2, S3): PH = round_half_up(CH x allowance). Apply the allowance to the unrounded CH. At 100%, PH = round_half_up(CH).
4. **Plus handicaps** (S4): a plus Index is a negative number in the formula. A negative PH gives strokes back from stroke index 18 down. Rounding a negative value: the source example (+4 at 85% gives +3) must be honored; the contract decides the rule for halves (open question 2).
5. **Stroke allocation** (S6): stroke n goes to the hole with stroke index ((n - 1) mod 18) + 1. For 9 holes, ascending order of the 18-hole indexes on those holes (S6b).
6. **Match play** (S3b): each player's PH, then the lowest plays off zero.
7. **Net double bogey** (S7): par + 2 + strokes received on the hole, using CH rounded half up at 100%.
8. **Decomposition for teaching**: slope part = Index x (Slope / 113 - 1); rating part = Course Rating - par. CH = Index + slope part + rating part. This is algebra on S1, not a new claim.
9. **Out of scope for v1**: Rule 6.2b (tees with different pars in one competition), team foursomes allowances beyond showing the 50% note, Score Differential and Handicap Index calculation, course rating lookup (no primary course database read; the user types the scorecard numbers).

### Code changes this implies

- Python: `analysis/009-shots-received/` with `shots.py` (the formulas above), tests, and `export.py` writing a parity fixture and `results/` tables (CH and PH for a grid of Index, Slope, Rating minus par).
- JS: a new page at `site/shots-received/` with `shots.js` (port), `app.js`, `shots.css`, and a parity check against Python. No edit to shipped tools.
- Optional link from `site/strokes-benchmark/` back to this page waits for promotion.

## Reference values

From the source log, before modeling. Not a contract.

| Case | Inputs | Expected | Source |
|---|---|---|---|
| Sample tee, 100% | Index 15.0, CR 73.1, Slope 132, par 72 (par assumed) | CH 18.62, PH 19 | S1, S9 derived |
| Sample tee, 95% | same | 17.69, PH 18 | S1c, S3, S9 derived |
| Four-ball match play 90% | CH 10, 18, 27, 39 | PH 9, 16, 24, 35 | S3c (PDF worked example) |
| Plus handicap 85% | PH +4 | +3 | S4 (PDF example) |
| Allocation over 18 | CH 22 | 2 strokes on SI 1 to 4, 1 on SI 5 to 18 | S6 derived |
| Plus give-back | PH +3 | gives back on SI 18, 17, 16 | S4 |
| Standard slope | Slope 113, CR = par | CH = Index | S1, S5 |

Context only: average Index 14.2 men, 28.7 women (S8, UNVERIFIED, year to confirm). Shown on the page only if the researcher confirms it.

## Page outline

URL `site/shots-received/` (unlisted until promotion: no nav link, no sitemap entry).

1. Title and one-line answer: "How many shots you get on this course".
2. Index, Course Rating, Slope, Par, format: first screen on a phone, numeric keypad inputs.
3. Headline answer and the stroke card.
4. "Where your shots come from": the formula breakdown bar, with the slope part and the rating part named.
5. "Same Index, different tees": the comparison table and the sensitivity strip.
6. "Course handicap or playing handicap?": one paragraph on allowances, with the S3 table.
7. "Next: where do those strokes go?" link to 007.
8. Sources and assumptions: Rules of Handicapping edition, allowances are recommended, par assumption on the default tee, no course database.

## Done, as a coach sees it

- On a phone I type 15.0, 73.1, 132, 72 and read 18 shots for individual stroke play and 19 at 100%, without scrolling past the first screen.
- The breakdown shows that 2.5 of those shots come from slope and 1.1 from the rating above par.
- I add a forward tee (say 69.8, 121, 72) and the table shows the drop in shots, live.
- I enter +2.3 and see which holes give a stroke back.
- I switch to four-ball match play against a 24.0 and see who gets how many, on which holes.
- Every number cites a rule. The share URL reproduces the screen on my laptop. Shipped tools work as before.

## Open questions for the evaluator's contract

1. **Edition.** The read PDF says "Effective January 2020" but carries the current rounding note (S2). Whether the researcher must confirm the 2024 edition text before the build.
2. **Rounding negatives.** .5 rounds up for positive values. For plus handicaps (negative in the formula), round toward the larger number or away from zero? The S4 example (+4 at 85% = +3.4, gives +3) does not settle the half case.
3. **Slope range** 55 to 155 is UNVERIFIED (S5b). Validate inputs to it, or accept any positive integer with a warning.
4. **9-hole stroke allocation.** S6b allows a committee re-rank; v1 uses ascending 18-hole indexes only.
5. **Average Index line** (S8) on the page or dropped, given it is unread.
6. **Parity tolerance**: exact integers for PH and allocation; 1e-9 on CH.
