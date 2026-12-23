# Uphill and downhill yardage: judge rubric

Read `eval/shared/design-claims.md` first. It holds the ground rules, the eight claims and the output format. This file adds what is specific to this tool.

The tool answers "how much club for an uphill shot?" A golfer sets the distance, the height change and a player, and the page says what the shot plays like. The picture is a side view of the flight to the raised or lowered green. Golfers use it on a phone, coaches on a tablet, readers on a laptop.

## The first screen

- **Answer:** what the shot plays like, in yards or meters, or the message that replaces it.
- **Inputs that matter:** distance, and height change with up or down in words.
- **Source line:** TrackMan for a Tour player, or the words for the average amateur.
- **One tap away:** the player, units, the margin on the club, the rules of thumb, the table by club, the coach card and the model's limits.

## What the claims mean here

### c1 answer_readable
- On a picture, table or rules-of-thumb scenario, every label and value in that section must be readable.

### c2 inputs_clear
- Distance and height matter. The player is on screen, or named by the fold that holds it. A height shown only as a bare minus sign fails.

### c3 numbers_visible
- A number shown only as a point or line on the picture fails.

### c4 controls_reachable
- On a phone the distance and height controls look thumb sized.

### c5 no_defects
- Fail when text sits on a flight line or the green. A "does not reach" cell passes when it reads as words.

### c6 hierarchy
- The plays-like distance leads. The change and the club sit beside it, no larger. The rules note is quiet.

### c7 honest_framing
- The plays-like distance and the change say estimate or modeled.
- The note that measuring slope is not allowed in a round (Rule 4.3a(1)) shows on the first screen, before the answer.
- The average amateur says it has no handicap source. That line may sit in the fold with the player choice.
- Each rule of thumb names its source beside it, and forum rules read as unverified.
- A target out of reach says why in words.

### c8 polish
- "Plays like 165 yd" and "+15 yd" stay on one line.

## Not yours to grade

Whether 165 yd is right is not yours to grade.
