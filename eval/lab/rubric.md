# Ball flight lab: judge rubric

Read `eval/shared/design-claims.md` first. It holds the ground rules, the eight claims and the output format. This file adds what is specific to the lab, and it replaces three claims: c1 is `shot_readable`, c2 is `flight_legible` and c7 is `teaching_fit`.

The lab answers "why does my ball do that?" The reader moves the club and watches the shot change: the face sets the start line, face-to-path sets the curve, attack angle changes launch and spin. A coach uses it on a phone or tablet at the range and on a laptop or TV in the studio.

## The first screen

- **Answer:** the shot's name with two red tiles side by side: how far it carries and how far it curves. Where it finishes is on the map or in the line under the tiles.
- **Picture:** the ball flight over the range.
- **Inputs that matter:** club, path, face, club speed and attack angle.
- **Source line:** where the player's numbers come from.
- **One tap away:** loft, lie and strike, hand, player, the full set of numbers, the side and top views, the nine windows, compare and the model's limits.

The range picture is an illustration. Do not grade the artwork, only whether the flight is legible over it.

## What the claims mean here

### c1 shot_readable
The shot name (for example "Draw", "Slice", "Push") and where it finishes (for example "finishes 12 yd right") are readable at this viewport without zooming.
- Pass: both are on screen, with the name larger than body text and the finish at body size or larger. On a TV and in Present mode, both read from across a room (name about 5% of screen height or more).
- Fail: either is missing, cut off, hidden behind another element, low contrast against the picture, or so small it needs zooming.
- Edge: "No carry" counts as a shot name.

### c2 flight_legible
The ball flight is visible and its curve can be told from the screen.
- Pass: a line is visible on the range or in a side or top view, thick enough to follow, and you can say which side it starts on and whether it curves left, right or stays straight.
- Fail: no flight is on screen, the line is thin or faint, lines overlap into a knot, or the direction is ambiguous.
- Edge: for Compare, A and B must be told apart by a label as well as a color. For nine windows, the flights must be distinct enough to tell each one's direction.

### c3 numbers_visible
- A number shown only as a position on a slider, without its value, fails. A summary line ("Path -4.0°, face 0.0°") passes.

### c4 controls_reachable
- Path and face are on screen or one labeled tap away. In Present mode, a slim bar of controls at the edge passes when it is legible and out of the way.

### c5 no_defects
- Fail when a label hides the landing or the flight. A flight passing under a translucent label is not a defect.

### c6 hierarchy
- The shot name, the two red tiles and the flight are read first, together. Carry and curve are one answer. Tables, sliders and other numbers are quieter.

### c7 teaching_fit
A coach could use this screen for the scenario's teaching moment without explaining the interface.
- Pass: you can point at the start line, the curve and the numbers that cause it, and a student would follow. The lab's numbers say estimate or modeled, or one line on screen says so for all of them.
- Fail: the coach would have to hunt for the number or control, or decode an unlabeled element. For a lefty scenario, fail if the hand and the mirrored direction are not evident.
- Edge: in Present mode and on phone landscape, the estimate line may sit one tap away. Judge the lesson, not the general quality of the tool.

### c8 polish
- The controls look like one set. Angles share one precision.

## Not yours to grade

Whether a path of -4 with a square face curves 30 yards is not yours to grade.
