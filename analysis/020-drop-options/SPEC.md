# 020 spec: Where do I drop, and which relief option is best? Drop options helper

Issue #153. Source log: [SOURCES.md](SOURCES.md) (S0 to S17, G1 to G5, read 2026-12-22). Model reuse: expected strokes to hole out. Tour values are Broadie's published table (S11); the handicap values reuse the MODELED tier scale from 002 (`analysis/002-tee-shot-distance/data.py`, `_tier_scale`), labelled MODELED wherever they show.

## The question

"Where do I drop, and which relief option is best?" Golfers type "golf penalty area rules", "golf red stakes vs white stakes", "golf unplayable lie options", "golf unplayable in bunker", "golf out of bounds drop rule" (issue #153). Two questions sit inside it. First the rule: which options exist for this situation, where each relief area is, and what each costs (S1 to S10). Then the decision: every option in one situation costs the same penalty, except the 2-stroke bunker exit (S4) and Local Rule E-5 (S6), so the best option is the one whose spot leaves the fewest strokes to hole out.

The tool answers both on one screen: a diagram of the legal relief areas for the situation, and a ranked list of options with penalty plus expected strokes from each spot. The teaching point for a coach: the penalty is fixed, so compare the spots, and a longer shot from the fairway can beat a shorter one from the trees.

## Who uses it, on what device

- A golfer on a phone on the course: taps the situation, reads the options and where to drop, and checks which one scores best. One hand, bright light, under a minute.
- A coach on a tablet: walks a student through the rule on the diagram, then changes the distances and lies to show when lateral relief loses to going back.
- A golfer on a laptop at home: reads the rule numbers and the sources.

## Inputs

| Input | Unit and range | Default | Notes |
|---|---|---|---|
| Situation | Red penalty area, yellow penalty area, unplayable (general area), unplayable in a bunker, lost or out of bounds | Red penalty area | Sets the option list (S1, S3, S4, S5) |
| E-5 in play | on or off | off | Shows for lost or out of bounds; says "if the Committee adopted it" (S6) |
| Skill baseline | Tour, or handicap 0, 5, 10, 15, 20, 25 | 15 | Tour is published (S11); handicaps are MODELED |
| Per option: distance to the hole | 10 to 600 yd, step 1 | set per situation preset | The previous spot's distance for stroke and distance |
| Per option: lie | Tee, fairway, rough, sand, recovery | per situation preset | Recovery stands in for trees and bushes (S12, G5) |
| Units | yd or m | yd | |

Each situation loads a preset example (for red: ball crossed the edge 150 yd out; lateral drop in rough at 150 yd, back-on-the-line in fairway at 175 yd, stroke and distance from the tee at 400 yd) so the first screen shows a full answer before any typing.

## Outputs

- **Headline (the focal element)**: the best option and its total, "Lateral drop: 1 + <strokes> = <total> strokes to hole out", with the gap to the next option ("<gap> better than back-on-the-line"); the evaluator's contract fixes the worked values. One focal point on the first phone screen (playbook c6); the diagram and hero art sit below or smaller.
- **Option rows**: one row per legal option, in rank order: option name, rule number, penalty, distance and lie, expected strokes, total. Rows share one precision (two decimals) and the same left edge (playbook). A row with a tie says so.
- **Relief diagram**: a plan view of the hole line, the reference point, and each relief area drawn to scale in club-lengths: 2 club-length arc for lateral, 1 club-length circle on the line for back-on-the-line with an arrow showing "no limit back", 1 club-length around the previous spot for stroke and distance, the E-5 corridor when on. "Not nearer the hole" is drawn as the arc through the reference point. Labels sit in clear space (playbook).
- **The rule card**: for the chosen situation, each option in one plain sentence with its rule number and source link, plus the drop procedure (knee height, must come to rest in the relief area, S10).
- **Coach card**: compare spots, not penalties; the bunker exit costs a second stroke; E-5 only applies when adopted and never in elite events; play it as it lies is always an option in a penalty area at no penalty (S2).
- Share URL with every input.

## The model

1. `options(situation, e5)` returns the legal options with rule id and penalty: red 17.1d(1,2,3) at 1; yellow 17.1d(1,2) at 1; unplayable 19.2(a,b,c) at 1; bunker 19.3a stroke and distance, back-on-the-line in bunker, lateral in bunker at 1 and 19.3b back-on-the-line outside at 2; lost or OB 18.2 at 1 plus E-5 at 2 when on.
2. `tour_strokes(distance, lie)`: S11 Table B.1, linear interpolation between published rows (MODELED between rows), clamped to the table's range. Tee column from 100 yd up; a tee shot under 100 yd uses fairway, flagged.
3. `strokes(distance, lie, baseline)`: tour as above. Handicap `h`: tour value + 0.20 tour-to-scratch offset, times 002's tier scale for `h` (002 MODELED steps 2 and 3). Same scale for every lie; the page says so.
4. `total = penalty + strokes(spot)`; rank ascending, ties within 0.005 shown as ties.
5. Out of scope for v1: putting-green distances in feet (green relief is free or stroke and distance only); provisional balls; free relief (Rule 16); Model Local Rule B-2; any claim about how often golfers choose each option (G3).

### Code changes this implies

- Python: `analysis/020-drop-options/relief.py` (options, tour table, interpolation, handicap scale, ranking), tests, `export.py` writing `results/` (the table, the option lists, published texts) and a parity fixture.
- JS: a new page at `site/drop-options/` with `relief.js` matching the Python, parity check, prerender entry. The 002 tier scale is copied into `results/` by `export.py` with its source path, so no shared file changes.

## Reference values

| Figure | Value | Source |
|---|---|---|
| Penalty area relief | 1 stroke each option; red adds lateral | S1 |
| Lateral relief area | 2 club-lengths, not nearer the hole | S1, S3 |
| Back-on-the-line relief area | 1 club-length, no limit back | S2, S3 |
| Bunker exit, back-on-the-line | 2 strokes in total | S4 |
| Lost ball search | 3 minutes | S5 |
| E-5 | 2 strokes, casual play, Committee adopts | S6 |
| Club-length | longest club but the putter | S7 |
| Tour, 160 yd | fairway 2.98, rough 3.23, sand 3.28, recovery 3.81 | S11 |
| Tour, 400 yd tee | 3.99 | S11 |
| Recovery over fairway, 150 to 300 yd | about 0.6 | S12 |
| Next Rules edition | 2028-01-01; 2023 edition current | S0 |

## Page outline

URL `site/drop-options/` (unlisted until promotion: no nav link, no sitemap entry).

1. Title and one-line answer: "Every option costs the same penalty, so drop where you score best. Here is where each one lets you drop."
2. Situation chips and the best option headline: first screen on a phone.
3. Option rows with distance and lie inputs.
4. The relief diagram.
5. The rule card for the situation.
6. With a student: the coach card.
7. Sources and assumptions: tour data from PGA Tour shots, handicap values MODELED, recovery stands in for trees, interpolation between rows, the 2023 Rules edition.

## Done, as a coach sees it

- On a tablet I tap Red penalty area; I see three options and three relief areas, lateral drawn at 2 club-lengths, back-on-the-line at 1 with "no limit back".
- I switch to Yellow; lateral disappears from the list and the diagram.
- I set the lateral spot to recovery at 150 yd and back-on-the-line to fairway at 175 yd; back-on-the-line moves to first, with totals that match S11 plus 1 for Tour.
- Bunker shows the outside option at 2 strokes; Lost with E-5 on shows the corridor and 2 strokes.
- Every number cites a source entry; handicap values carry MODELED. The share URL reproduces the screen. No shipped tool changes.

## Open questions for the evaluator's contract

1. **Interpolation.** Linear between S11 rows, or hold the published rows only and round distances to them.
2. **Handicap model.** Reuse 002's single tier scale for sand and recovery, or show Tour only for those lies until a source exists (G1).
3. **Diagram scale.** Draw club-lengths at a fixed 45 in (a typical driver; S7 sets no length) or schematic, not to scale.
4. **Tie rule.** The threshold for showing two options as tied.
5. **E-5 default.** Off, as here, or on with its label, since most casual golfers play it.
