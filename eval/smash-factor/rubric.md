# Smash factor check: judge rubric

Read `eval/shared/design-claims.md` first. It holds the ground rules, the eight claims and the output format. This file adds what is specific to this tool.

The tool answers "what is a good smash factor for my handicap?" A golfer picks a club, types club speed and ball speed from a launch monitor, and reads their smash factor beside the average for their handicap. The picture shows the strike or the flight. Golfers use it on a phone at a range or simulator bay, coaches on a tablet or a laptop.

## The first screen

- **Answer:** the user's smash factor.
- **Inputs that matter:** club, club speed, ball speed and handicap.
- **Source line:** TrackMan averages.
- **One tap away:** golfer group, monitor type, units, every handicap's average, the yards each one would add, off-center strikes, irons and wedges, the limits on the club face and the notes on monitors.

## What the claims mean here

### c1 answer_readable
- On a panel, picture or table scenario, every label and value in that section must be readable.

### c2 inputs_clear
- All four inputs matter. Group and monitor type may sit in a fold.

### c3 numbers_visible
- A number shown only as a marker position fails.

### c4 controls_reachable
- On a phone the number fields and pickers look thumb sized.

### c5 no_defects
- Fail when a scale's labels collide with the user's marker.

### c6 hierarchy
- The user's smash leads. The average for their handicap sits beside it, smaller.

### c7 honest_framing
- The averages are called averages, never targets or percentiles.
- A carry says estimate or modeled wherever it shows.
- For a club other than the driver, the page says no amateur average exists and labels the Tour value as Tour.
- A reading above every published average carries a note. No maximum smash number is printed.
- Robot test losses say measured on one robot and one driver.

### c8 polish
- A drawn scale or club face looks deliberate.

## Not yours to grade

Whether 1.415 is the right smash is not yours to grade.
