# Drop options: judge rubric

Read `eval/shared/design-claims.md` first. It holds the ground rules, the eight claims and the output format. This file adds what is specific to this tool.

The tool answers "where do I drop, and which relief option is best?" A golfer picks a situation (red penalty area, yellow penalty area, unplayable, unplayable in a bunker, lost or out of bounds) and a skill level. The page names the best option with its strokes to hole out and its gap to the next one. The picture shows the relief areas. Golfers use it on a phone on the course, coaches on a tablet, readers on a laptop.

## The first screen

- **Answer:** the best option by name, with its strokes to hole out.
- **Inputs that matter:** the situation and the skill level.
- **Source line:** the PGA Tour shots behind the values, and the word estimate for a handicap.
- **One tap away:** each spot's distance and lie, units, the E-5 local rule, the ranked rows for the other options, the rule cards, the coach card and the model's limits.

## What the claims mean here

### c1 answer_readable
- On a rows, picture, rule card or coach scenario, every label and value in that section must be readable.

### c2 inputs_clear
- The situation and the skill level matter. Distances and lies may sit in a fold.

### c3 numbers_visible
- A relief area drawn without its club-length label fails.

### c4 controls_reachable
- The situation choices sit above the fold on a first screen. On a phone they look thumb sized.

### c5 no_defects
- Fail when a label sits on a relief area's edge, an arrow or another label.

### c6 hierarchy
- The best option is read first. Its gap to the next option sits under it, smaller.

### c7 honest_framing
- Handicap values say estimate or modeled. Tour values name the PGA Tour.
- A 2 stroke option is marked as costing 2. A tie reads as a tie.
- E-5 says it applies only if the Committee adopted it.
- The picture says it is in club-lengths and the hole is not to scale, on the picture or in its caption.
- Rule numbers show on the ranked rows and the rule cards. A first screen passes without them.
- Nothing claims a ruling for a real round.

### c8 polish
- "1 + 3.74 = 4.74", "175 yd" and "0.16 better" stay on one line.

## Not yours to grade

Whether 4.74 is right or a rule number is correct is not yours to grade.
