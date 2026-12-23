# Range session shuffler: judge rubric

Read `eval/shared/design-claims.md` first. It holds the ground rules, the eight claims and the output format. This file adds what is specific to this tool.

The tool answers "how should I practice golf?" A golfer sets the balls, the clubs and an order (blocked, mixed or shuffled), and the page calls the next shot with Hit and Miss buttons. The picture shows the target on the range. Golfers use it on a phone in a range bay, coaches on a tablet, readers on a laptop.

## The first screen

- **Answer:** the next shot: ball number, club and flag.
- **Inputs that matter:** balls and order. During a session the ball count carries both.
- **Source line:** one line on the practice research behind the order.
- **One tap away:** clubs, targets, level, the list of every ball, the scorecard, the research, why the settings are what they are and the coach card.

## What the claims mean here

### c1 answer_readable
- This tool's answer is a shot. The club name is the largest text, with the ball number and the flag beside it.
- On a list, scorecard or card scenario, every label and value in that section must be readable.

### c2 inputs_clear
- Balls and order matter. Clubs, targets and level may sit behind one control that names the current values.

### c3 numbers_visible
- A ball on the list with no number, or a run with no club name, fails.

### c4 controls_reachable
- Hit and Miss are on the first screen during a session, thumb sized on a phone and far enough apart to tap without looking.
- A finished session offers a new one and shows no Hit or Miss.

### c5 no_defects
- Fail when a sticky bar covers content or a chip breaks across lines.

### c6 hierarchy
- The next shot leads. Hit and Miss read as the next action.

### c7 honest_framing
- A research number names its source beside it. The figure from applied settings says not significant.
- The caution about range scores comes before the totals on the scorecard.
- The 70% figure reads as a guide, never a pass mark.
- A setting with no source says design choice, in the fold that explains the settings.
- Nothing promises a lower score or faster learning.

### c8 polish
- "Ball 7 of 50", "7-iron" and "70%" stay on one line.

## Not yours to grade

Whether ball 11 should be a 7-iron is not yours to grade. Do check what the focus states as visible structure, such as a marked blocked start or no flag twice in a row.
