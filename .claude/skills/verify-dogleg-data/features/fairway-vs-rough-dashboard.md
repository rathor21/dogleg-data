# Fairway vs rough page

One page that says how many yards the fairway is worth, which of two balls to play in a scramble, and how often each lie finds the green.

## Sub-features

- `dash-breakeven` gives how much closer a rough ball has to be to match a fairway ball.
- `dash-scramble` picks the fairway or rough ball.
- `dash-gir` gives greens hit by lie, in a fold.
- `dash-tour` switches every number to a Tour pro, in the `#golfer` fold.
- `dash-hash` opens a part of the page from the URL.

## How to get to it (user POV)

- `Is the fairway worth less distance?` on the home page, and the tools page.
- Links in the article at `/fairway-vs-rough/`.
- `/fairway-vs-rough/dashboard.html` with `#scramble`, `#breakeven` or `#gir`, from the old tabs.
- A copied link with `h` handicap, `d` fairway ball, `r` rough (`light`, `moderate`, `deep`), `b` rough ball, and `p=tour` for a Tour pro.

## Driving it with control.mjs

Preconditions: baseline.

- **Break-even.** `$C open '/fairway-vs-rough/dashboard.html?h=20&d=150&r=moderate&b=125'`. `#answer .tile` reads `17`. `$C set --css '#yards-range' --value 200` turns it to `6`.
- **Scramble.** `$C open '/fairway-vs-rough/dashboard.html?h=20&d=160&r=light&b=125'`. `#verdict h3` reads `Play the rough ball`. `$C set --css '#ball-rough-range' --value 155` flips it to `Play the fairway ball`.
- **Greens hit.** `$C open '/fairway-vs-rough/dashboard.html?h=20&d=150&r=moderate#gir'`. The fold is open and `#greens` reads `30%` from the fairway. Set `#yards-range` to 200 and it reads `10%`. Under 60 it says there are no numbers.
- **Proof.** `$C shot --name dash --full`, then `$C events`.

`node scripts/design/fairway-vs-rough-check.mjs` compares the page with its model at every handicap and for a Tour pro.

## Gotchas

- `#yards-range` and `#ball-fairway-range` set the same number.
- `#scramble` with no other keys opens at 160 and 125 yards in light rough, as the old tab did. The other links open at 150 yards in normal rough.
- The handicap is the remembered one, 15 on a first visit.
- Past about 220 yards the rough ball can win. The big tile then counts yards farther back.
