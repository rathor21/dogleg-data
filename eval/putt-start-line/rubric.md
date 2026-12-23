# Putt start-line lab: judge rubric

Read `eval/shared/design-claims.md` first. It holds the ground rules, the eight claims and the output format. This file adds what is specific to this tool.

The tool answers "why do I miss putts left or right?" A golfer sets a putt length and the putter face and path at impact, and the page says where the putt starts and whether it drops. The picture shows the putt from above. Golfers use it on a phone, coaches on a tablet, readers on a laptop.

## The first screen

- **Answer:** what happens at the hole as the heading ("Misses right" or "Drops"), with where the putt starts in degrees and its side as the big number. The two are one answer.
- **Inputs that matter:** putt length with its unit, face and path with their sides.
- **Source line:** the studies behind the face share.
- **One tap away:** the spread, the hole speed, the split between face and path, the chance of a make from start line alone, the chart, the tolerance table, the coach card and the model's limits.

## What the claims mean here

### c1 answer_readable
- On a picture, chart, table or coach scenario, every label and value in that section must be readable.

### c2 inputs_clear
- Length, face and path matter, each with its side in words. Spread and hole speed may sit in a fold.

### c3 numbers_visible
- A number shown only as a point on the chart fails.

### c4 controls_reachable
- On a phone the length, face and path controls look thumb sized.

### c5 no_defects
- Fail when text sits on a line, the fan or the hole. A blank table cell passes when the column says why.

### c6 hierarchy
- The result at the hole and the start direction lead together, as heading and red tile. No third number is as large.

### c7 honest_framing
- The start, the result and the make chance say estimate or modeled.
- Where the make chance shows, the caution that it counts start line alone comes first.
- A spread names its source and says whether it is relative to the aim or the target. A typed spread reads as the reader's own.
- Real make rates read as rates from all causes.

### c8 polish
- "0.83 deg right" and "62 in 100" stay on one line.

## Not yours to grade

Whether 0.83 deg is right is not yours to grade.
