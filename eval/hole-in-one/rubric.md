# Hole-in-one odds: judge rubric

Read `eval/shared/design-claims.md` first. It holds the ground rules, the eight claims and the output format. This file adds what is specific to this tool.

The tool answers "what are my odds of a hole in one?" A golfer sets a par 3 length and a handicap, and the page prints the odds for one tee shot as "1 in N", an estimate built on average distance to the pin. The picture shows the shot pattern around the pin. Golfers use it on a phone, coaches on a tablet, readers on a laptop.

## The first screen

- **Answer:** the reader's "1 in N", or the plain sentence that replaces it.
- **Inputs that matter:** hole length with its unit, and handicap.
- **Source line:** the average distance to the pin and who measured it.
- **One tap away:** green speed, par 3s a year, years to an ace, the published claims, the chart and table by length, the coach card and the model's limits.

## What the claims mean here

### c1 answer_readable
- On a picture, chart or table scenario, every label and value in that section must be readable.

### c2 inputs_clear
- Length and handicap matter. Green speed may sit in a fold.

### c3 numbers_visible
- A number shown only as a point on the chart fails.

### c4 controls_reachable
- On a phone the length and handicap controls look thumb sized.

### c5 no_defects
- Fail when text sits on a ring or a chart line. A missing number is by design when the page says why.

### c6 hierarchy
- The reader's odds lead. Tour odds and published claims are smaller.

### c7 honest_framing
- The odds and the years say estimate or modeled.
- A registry's or an insurer's odds read as claims, wherever they show.
- No odds print outside 100 to 250 yards, and the page says why. Odds past 225 yards say they run past the data.
- Above the handicaps the sources cover, the page prints an estimate labeled as one or a plain sentence that no source covers it. Either passes.

### c8 polish
- "1 in" and its number stay on one line.

## Not yours to grade

Whether 1 in 14,800 is right is not yours to grade.
