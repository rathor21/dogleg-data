# Swing tempo trainer: judge rubric

Read `eval/shared/design-claims.md` first. It holds the ground rules, the eight claims and the output format. This file adds what is specific to this tool.

The tool answers "what is a good golf swing tempo?" A golfer picks a count or types a backswing and downswing time, and the page shows the count with a play button that sounds it. The picture is the count on a line with its tone marks. The screenshot is a still: no sound plays and nothing moves. Golfers use it on a phone, coaches on a tablet, readers on a laptop.

## The first screen

- **Answer:** the count: seconds back, seconds down and the ratio.
- **Inputs that matter:** the chosen count, or the typed times.
- **Source line:** where the count comes from.
- **One tap away:** the ratio lock, the pause, the sound choice, putting, the measured swing times, whether 3 to 1 is right, the coach card and the notes on the sources.

## What the claims mean here

### c1 answer_readable
- The ratio or the times may be the largest number. All three show together.
- On a chart, card or 3 to 1 scenario, every label and value in that section must be readable.

### c2 inputs_clear
- The chosen count or the typed times matter. Lock, pause and sound may sit in a fold.

### c3 numbers_visible
- A number shown only as a point or a line on the chart fails.

### c4 controls_reachable
- The play button sits on the first screen. On a phone it and the count choices look thumb sized.

### c5 no_defects
- Fail when two tone marks' times collide. An empty track at rest passes when its marks and times are drawn.

### c6 hierarchy
- The count leads. The play button sits beside it, no larger.

### c7 honest_framing
- The chosen count names its source beside it. Typed times read as the reader's own.
- On the chart, each point says one golfer or a group.
- Nothing claims a ratio improves results or gives one for a handicap.
- Where the 3 to 1 figures show, the caution comes first and an unverified source says so.

### c8 polish
- "0.80 s", "3.0 to 1" and "225 bpm" stay on one line.

## Not yours to grade

Whether 0.27 s is right is not yours to grade.
