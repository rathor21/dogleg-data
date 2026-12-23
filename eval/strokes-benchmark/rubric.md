# Where do I lose strokes: judge rubric

Read `eval/shared/design-claims.md` first. It holds the ground rules, the eight claims and the output format. This file adds what is specific to this tool.

The tool answers "where do I lose strokes to the next level?" A golfer picks a handicap from 0 to 30 and a goal, and sees which part of the game holds the biggest share of the gap. The picture is a hole seen from above with a number pinned to each part. A coach can type a student's stats to see what to practice first. Coaches use it on a phone after a playing lesson, on a tablet in the studio and on a laptop to plan practice.

## The first screen

- **Answer:** the part of the game with the biggest gap, and its strokes.
- **Inputs that matter:** handicap and goal.
- **Source line:** the averages behind the split, by name, with the word estimate for the strokes.
- **One tap away:** the golfer's own stats, the handicap each stat plays like, the full table for handicaps 0 to 30, the two data sets compared, units and the method.

## What the claims mean here

### c1 answer_readable
- On a table, chart or list scenario, every row, bar or label in that section must be readable.

### c2 inputs_clear
- Handicap and goal matter. Stats the scenario enters are on screen or behind a labeled fold such as "Use my own numbers".

### c3 numbers_visible
- A number shown only as a bar length or a line width fails.

### c4 controls_reachable
- On a phone the handicap and goal controls look thumb sized.

### c5 no_defects
- Fail when tiles on the hole collide or table columns are crushed.

### c6 hierarchy
- The biggest gap leads. The other parts of the game are smaller, on the hole or below it.

### c7 honest_framing
- Strokes to the goal say estimate or modeled.
- A measured average names Shot Scope or Arccos near it.
- Any number above the handicaps the sources cover says estimate or modeled.
- In the full table, a value we worked out is told apart from a measured one.
- On a screen scrolled to the sources: the one-stroke-per-handicap rule of thumb, no penalty data and no women's data.

### c8 polish
- Table numbers line up on the right or on the decimal.

## Not yours to grade

Whether 1.9 strokes is the right approach share is not yours to grade.
