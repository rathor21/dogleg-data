# Where should I aim: judge rubric

Read `eval/shared/design-claims.md` first. It holds the ground rules, the eight claims and the output format. This file adds what is specific to this tool.

The tool answers "where should I aim on this green, given my misses?" A golfer picks a handicap, a distance and a green with a pin and hazards. The page shows the aim point with the lowest expected score, how far it sits from the flag and the strokes it saves. The picture is the green with its hazards, the spread of shots and the best aim. Coaches use it on a phone on the range, on a tablet in a lesson bay and on a laptop to plan a session.

## The first screen

- **Answer:** how far from the flag to aim, in yards or meters, or the words for a toss-up. It can be two red tiles side by side, one for left or right and one for long or short. Together they are one answer.
- **Inputs that matter:** handicap, distance, and the green or preset.
- **Source line:** where the spread of shots comes from.
- **One tap away:** the lateral and depth spread, the user's own spread, the ratio, custom hazards, the cards for another aim, the second reading from tee shots, the method and what the model leaves out.

## What the claims mean here

### c1 answer_readable
- On a map scenario, the green, the hazards, the pin and the best aim must be told apart at this size.

### c2 inputs_clear
- Handicap, distance and the green matter. An override or a ratio the scenario sets may sit in a fold.

### c3 numbers_visible
- A number shown only as a marker position or a ring size fails.

### c4 controls_reachable
- The aim marker looks draggable, or typed inputs for it sit one labeled tap away.

### c5 no_defects
- Fail when a map label collides with the pin or the rings, or a marker is drawn off the map without a reason.

### c6 hierarchy
- The aim is read first and the map second.

### c7 honest_framing
- Expected strokes, rates and the best aim say estimate or modeled.
- A spread the user typed is marked as the user's own.
- The reading from tee shots is never called an iron measurement.
- On a screen scrolled to the sources: the depth-to-lateral ratio and the water cost are modeled, and wind, slopes, run-out and short-siding are left out.

### c8 polish
- Water, sand and green are told apart by color and by label.

## Not yours to grade

Whether 7 yards left is the right aim is not yours to grade.
