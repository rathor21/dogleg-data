# Putting speed lab: judge rubric

Read `eval/shared/design-claims.md` first. It holds the ground rules, the eight claims and the output format. This file adds what is specific to this tool.

The tool answers "how hard should I hit a putt, and how far past the hole?" A golfer sets the green speed, the putt length, the slope and how far past the hole the ball should roll, and reads the speed the ball reaches the hole at and how much of the hole it leaves. The picture shows the hole and the width that still catches the ball. Golfers use it on a phone on the practice green, coaches on a tablet or a laptop.

## The first screen

- **Answer:** how much of the hole is left, or the speed at the hole, with its unit.
- **Inputs that matter:** green speed, putt length, slope and roll past the hole.
- **Source line:** the measured speed limit for a ball to drop.
- **One tap away:** the speed off the putter, an off-center putt, units, the table of roll-past targets, the same stroke on other greens and slopes, the published advice and the model's limits.

## What the claims mean here

### c1 answer_readable
- On a table or panel scenario, every label and value in that section must be readable.

### c2 inputs_clear
- All four inputs matter. An off-center entry or a unit may sit in a fold.

### c3 numbers_visible
- A number shown only as a shaded width or a marker position fails.

### c4 controls_reachable
- On a phone the sliders, steppers and fields look thumb sized.

### c5 no_defects
- Fail when labels on the hole picture collide with each other or the ball. Words such as "does not stop" in place of a speed are not a defect.

### c6 hierarchy
- One number leads. The other of the two (width or speed) sits under it, smaller.

### c7 honest_framing
- Speeds and widths say estimate or modeled.
- The 17 in default is called a claim or a convention, never the best or proven distance.
- Published advice names its kind of evidence, and none is called a measured optimum.
- A ball that will not stop is explained in words.

### c8 polish
- The hole picture and any gauge look deliberate.

## Not yours to grade

Whether 0.69 m/s is the right hole speed is not yours to grade.
