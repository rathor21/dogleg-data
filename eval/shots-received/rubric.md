# How many shots do I get: judge rubric

Read `eval/shared/design-claims.md` first. It holds the ground rules, the eight claims and the output format. This file adds what is specific to this tool.

The tool answers "how many shots does a 15 handicap get on this course?" A golfer types a Handicap Index and the tee's ratings, picks a format, and reads the shots received. The picture shows which holes get a stroke. Golfers use it on a phone on the first tee, club captains on a tablet, coaches on a laptop. It accepts an Index up to 54.0.

## The first screen

- **Answer:** the shots received for this format.
- **Inputs that matter:** Handicap Index, Course Rating, Slope Rating, par and format.
- **Source line:** the Rules of Handicapping.
- **One tap away:** holes, the opponent, the field size, other tees, the split of the Course Handicap, net par and net double bogey, the chart by Index and the notes on rounding.

## What the claims mean here

### c1 answer_readable
- On a card, table or chart scenario, every hole, row or label in that section must be readable.

### c2 inputs_clear
- All five inputs matter. An opponent, a field size or another tee may sit in a fold.

### c3 numbers_visible
- A number shown only as a dot or a bar length fails.

### c4 controls_reachable
- On a phone the number fields look thumb sized.

### c5 no_defects
- Fail when card or table cells are crushed so numbers wrap.

### c6 hierarchy
- The shots received lead. The Course Handicap is smaller.

### c7 honest_framing
- The shots received name their format and allowance. They are never confused with the Course Handicap.
- A plus handicap reads as shots given back, never as a negative number.
- The default tee is called a sample.
- Allowances are called recommended, where the page describes them.
- On a screen scrolled to the sources: the Rules of Handicapping, the rounding rule for plus halves and the lack of a course database.

### c8 polish
- Card columns line up.

## Not yours to grade

Whether 18 is the right number of shots is not yours to grade.
