# Tee picker: judge rubric

Read `eval/shared/design-claims.md` first. It holds the ground rules, the eight claims and the output format. This file adds what is specific to this tool.

The tool answers "what tees should I play?" A golfer types a driver distance, or picks a handicap band that fills an average one, and the tee sets from the scorecard. The page names the set that fits the Tee It Forward chart. The picture shows the tees on a hole. Golfers use it on a phone in the car park, coaches on a tablet or a laptop.

## The first screen

- **Answer:** the tee set to play, with its length.
- **Inputs that matter:** driver distance and the tee sets.
- **Source line:** the Tee It Forward chart from the PGA of America and the USGA.
- **One tap away:** the handicap band, par 4 lengths and the club left into them, course ratings and Course Handicap, units, the chart's rows, the coach card and the notes.

## What the claims mean here

### c1 answer_readable
- On a chart, table or panel scenario, every label and value in that section must be readable.

### c2 inputs_clear
- The drive and the tee sets matter, and the drive says it is total distance. Ratings and par 4s may sit in a fold.

### c3 numbers_visible
- A number shown only as a marker position fails.

### c4 controls_reachable
- On a phone the drive control and the tee fields look thumb sized.

### c5 no_defects
- Fail when set labels collide with each other or the drive marker. An empty handicap cell passes when the page says what to type.

### c6 hierarchy
- The tee set leads. The length band sits under it, smaller.

### c7 honest_framing
- The chart is a guideline, and no set is called correct or required.
- A band between two chart rows says estimate or modeled.
- A drive filled from a handicap band is called an average of measured golfers.
- A drive above 275 yd says the chart stops there.

### c8 polish
- The tee drawing or strip looks deliberate.

## Not yours to grade

Whether 5,800 to 6,000 yd is the right band is not yours to grade.
