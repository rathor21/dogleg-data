# Range ball converter: judge rubric

Read `eval/shared/design-claims.md` first. It holds the ground rules, the eight claims and the output format. This file adds what is specific to this tool.

The tool answers "how much shorter are range balls?" A golfer picks a club group, types the carry a range screen showed and says which ball is in the bucket. The page returns the range of on-course carries that published tests imply. The picture shows the two flights or the range on a line. Golfers use it on a phone in a range bay, coaches on a tablet or a laptop.

## The first screen

- **Answer:** the on-course carry as a range, with its unit, or the plain sentence that replaces it.
- **Inputs that matter:** club group and range carry.
- **Source line:** the tests behind the range, by name.
- **One tap away:** the ball type, whether the screen already converts, units, each test's own number, the robot test, the launch table, the coach card and the notes on the tests.

## What the claims mean here

### c1 answer_readable
- On a test, table or card scenario, every label and value in that section must be readable.

### c2 inputs_clear
- Club group and range carry matter, and the carry says it was read with range balls. Ball type and the screen question may sit in a fold unless they change the answer.

### c3 numbers_visible
- A number shown only as a marker position fails.

### c4 controls_reachable
- On a phone the club choices, stepper and field look thumb sized.

### c5 no_defects
- Fail when marker labels collide. A greyed strip under "no correction needed" is not a defect.

### c6 hierarchy
- The range leads, or the sentence that replaces it.

### c7 honest_framing
- The answer is a range from named tests, never one conversion factor.
- The wedge warning that tests disagree comes before the wedge number.
- Limited flight balls get no corrected number, and a seller's figure is called a seller's claim.
- A model's carry says estimate or modeled wherever it shows.

### c8 polish
- Both ends of the range and their unit stay on one line.

## Not yours to grade

Whether 173 to 177 yd is the right range is not yours to grade.
