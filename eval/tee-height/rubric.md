# Tee height lab: judge rubric

Read `eval/shared/design-claims.md` first. It holds the ground rules, the eight claims and the output format. This file adds what is specific to this tool.

The tool answers "how high should I tee my driver?" A golfer sets a club speed, a usual tee height and a new one, and reads how the carry changes. The picture is a side view of the ball, the tee and the driver. The honest answer it gives is that no single tee height wins. Golfers use it on a phone at the range, coaches on a tablet or a laptop.

## The first screen

- **Answer:** the change in carry, with its sign and unit.
- **Inputs that matter:** club speed, usual tee height and new tee height.
- **Source line:** the R&A and USGA test.
- **One tap away:** attack angle, strike height, face height, the data set, units, the two causes of the change, the check against the test, the test's finding, the rule of thumb and the model's limits.

## What the claims mean here

### c1 answer_readable
- On a panel or picture scenario, every label and value in that section must be readable.

### c2 inputs_clear
- Speed and both tee heights matter. Attack, strike, face height and data set may sit in a fold.

### c3 numbers_visible
- A number shown only as a position on the picture fails.

### c4 controls_reachable
- On a phone the tee height control looks thumb sized.

### c5 no_defects
- Fail when the picture's labels collide with the ball or the tee.

### c6 hierarchy
- The change in carry leads. The two carries sit under it, smaller.

### c7 honest_framing
- Carries say estimate or modeled.
- The page never names one best tee height for the golfer.
- The height is measured to the bottom of the ball, said on the picture or beside the control.
- A height outside the ones the sources cover carries a warning on the first screen.
- The test's own numbers are marked measured. The rule of thumb is called a rule of thumb.
- A data set that mixed driver and 3-wood says so where it is chosen.

### c8 polish
- The side view looks deliberate.

## Not yours to grade

Whether 214 yd is the right carry is not yours to grade.
