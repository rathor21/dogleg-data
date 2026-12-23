# Swing speed gain calculator: judge rubric

Read `eval/shared/design-claims.md` first. It holds the ground rules, the eight claims and the output format. This file adds what is specific to this tool.

The tool answers "how many yards is 1 mph of swing speed worth?" A golfer types a driver speed, picks a gain in mph and sees the yards it adds and the strokes a round those yards are worth. The picture shows the flight before and after. Golfers use it on a phone at the range, coaches on a tablet, readers on a laptop.

## The first screen

- **Answer:** the yards gained, in yards or meters.
- **Inputs that matter:** speed now and the gain in mph.
- **Source line:** the study behind the strokes, and the word estimate for the yards.
- **One tap away:** ball speed instead of club speed, smash factor, units, the before and after table, the published speeds, the rule of thumb, the training studies, the coach card and the model's limits.

## What the claims mean here

### c1 answer_readable
- On a table, scale or card scenario, every label and value in that section must be readable.

### c2 inputs_clear
- Speed now and the gain matter, and the speed says club or ball. Smash factor may sit in a fold.

### c3 numbers_visible
- A speed on the scale drawn without its label fails.

### c4 controls_reachable
- On a phone the speed control and the gain choices look thumb sized and sit on the first screen.

### c5 no_defects
- Fail when a label sits on a flight line or another label.

### c6 hierarchy
- The yards lead. The strokes sit under them, smaller. A Tour line is quieter than both.

### c7 honest_framing
- Yards say estimate or modeled.
- Strokes name their source. A Tour figure says Tour.
- A seller's figure comes after its caution. A company's own test is called company run.
- Nothing promises that training or a product adds speed.

### c8 polish
- "+5 mph", "10 yd" and "1.0 stroke" stay on one line.

## Not yours to grade

Whether 10 yd or 1.0 stroke is right is not yours to grade.
