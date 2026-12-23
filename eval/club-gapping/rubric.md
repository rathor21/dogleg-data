# Distance by handicap gapping chart: judge rubric

Read `eval/shared/design-claims.md` first. It holds the ground rules, the eight claims and the output format. This file adds what is specific to this tool.

The tool answers "how far should I hit my 7-iron for my handicap?" A golfer picks a handicap and golfer group (men or women) and sees the carry for a club, measured by Shot Scope where it publishes one and estimated by our model where it does not. A coach can type a driver speed, remove clubs and set a target gap to find overlaps and holes in a bag.

## The first screen

- **Answer:** the chosen club's carry for this handicap, in yards or meters.
- **Inputs that matter:** handicap, golfer group and club.
- **Source line:** Shot Scope for a measured carry, or the word estimate for a model's.
- **One tap away:** driver speed, removed clubs, target gap, units, a second handicap, the full bag table, why the gaps shrink, the model's shortfall against the measured 7-iron and the missing wedges.

## What the claims mean here

### c1 answer_readable
- On a table or chart scenario, every row or bar label must be readable.

### c2 inputs_clear
- Handicap, group and club matter. Driver speed, removed clubs and the target gap may sit in a fold unless the scenario's answer depends on them.

### c3 numbers_visible
- A number shown only as a bar length fails.

### c4 controls_reachable
- On a phone the handicap control, the club choice and the group toggle look thumb sized.

### c5 no_defects
- Fail when chart labels collide or table columns are crushed.

### c6 hierarchy
- One carry leads. When a measured carry and an estimate both show, the measured one is larger.

### c7 honest_framing
- A measured carry names Shot Scope. An estimate says so. The two are never merged into one unlabeled number.
- Where gap flags show, the screen says they come from a standard set's lofts, or has a labeled fold for that note.
- Above the handicaps the sources cover, the page prints an estimate labeled as one or a plain sentence that no source covers it. Either passes.
- On a screen scrolled to the sources: the model's shortfall against the measured 7-iron and what the tool leaves out.

### c8 polish
- Carries line up on the right or on the decimal.

## Not yours to grade

Whether 141 yards is the right 7-iron carry is not yours to grade.
