# Weather and altitude carry adjuster: judge rubric

Read `eval/shared/design-claims.md` first. It holds the ground rules, the eight claims and the output format. This file adds what is specific to this tool.

The tool answers "how far will my ball carry today?" A golfer enters the temperature and the course elevation and sees how much a club's carry changes against a standard day (70 F, sea level). The picture shows the two flights. Coaches use it on a phone at the range, on a tablet in the studio and on a laptop to build a yardage card before a trip.

## The first screen

- **Answer:** the change in carry for the chosen club, with its direction and unit.
- **Inputs that matter:** temperature and elevation with their units, and the club.
- **Source line:** the standard day the change is measured against, and the word estimate.
- **One tap away:** humidity, pressure, player, club speed, units, the full club table, the yardage card, why air changes carry and the model's limits.

## What the claims mean here

### c1 answer_readable
- The change shows its direction (shorter, longer or a sign), with today's carry beside it.
- On a table scenario, every row must be readable.

### c2 conditions_clear
- This claim replaces shared c2 inputs_clear with conditions_clear. Temperature, elevation and club matter. Pressure, humidity and club speed may sit in a fold unless the scenario is about them.

### c3 numbers_visible
- A number shown only as a bar length or a curve fails.

### c4 controls_reachable
- On a phone the temperature and elevation controls look thumb sized.

### c5 no_defects
- Fail when table columns are crushed so numbers wrap.

### c6 hierarchy
- The change leads. The two carries sit under it, smaller.

### c7 honest_framing
- Wherever a change shows, the screen names its baseline: a standard day, 70 F, sea level.
- A pressure input, when on screen, says which kind it takes and warns about the other.
- Field figures are labeled as including ball temperature, apart from the model's line.
- On a screen scrolled to the sources: ball temperature, wind and roll are left out.

### c8 polish
- Table numbers line up on the right or on the decimal.

## Not yours to grade

Whether 6 yards is the right loss is not yours to grade.
