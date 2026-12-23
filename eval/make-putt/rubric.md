# Make-putt odds: judge rubric

Read `eval/shared/design-claims.md` first. It holds the ground rules, the eight claims and the output format. This file adds what is specific to this tool.

The tool answers "what percentage of putts should I make from this distance?" A golfer sets a putt length and a handicap, may type a guess, and sees the make percent beside the Tour's. The picture shows the putt on a green. Golfers use it on a phone after a round, coaches on a tablet on the practice green, readers on a laptop.

## The first screen

- **Answer:** the make percent for this handicap, or the plain sentence that replaces it.
- **Inputs that matter:** putt length with its unit, and handicap.
- **Source line:** Arccos for amateurs and the PGA Tour for pros.
- **One tap away:** the guess, the measured bands with their attempt counts, the curve, the table by length, three-putt odds, the practice drill and the model's limits.

## What the claims mean here

### c1 answer_readable
- On a curve, table or drill scenario, every label and value in that section must be readable.
- If the page hides the answer until the reader guesses, the line about Tour 8-footers counts as the answer on a first visit.

### c2 inputs_clear
- Length and handicap matter. A guess the scenario sets is on screen or in the sentence that compares it.

### c3 numbers_visible
- A number shown only as a point on the curve fails.

### c4 controls_reachable
- On a phone the length and handicap controls look thumb sized.

### c5 no_defects
- Fail when curve labels collide. An answer hidden before a guess is by design when the page says how to reveal it.

### c6 hierarchy
- The reader's percent leads. The Tour percent is smaller.

### c7 honest_framing
- The handicap percent says estimate or modeled and names Arccos near it.
- A Tour percent names the PGA Tour. Its season may sit one tap away.
- Above the handicaps the sources cover, the page prints an estimate labeled as one or a plain sentence that no source covers it. Either passes.
- The same holds past the lengths the handicap data cover (14 ft).
- On a screen scrolled to the sources: the assumptions the focus names.

### c8 polish
- A percent and its sign stay on one line.

## Not yours to grade

Whether 23 percent is right is not yours to grade.
