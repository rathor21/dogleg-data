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

- **Break-even.** `$C open '/fairway-vs-rough/dashboard.html?h=20&d=150&r=moderate&b=125'`. `$C expect --css '#answer .tile' --contains 17` passes. `$C set --css '#yards-range' --value 200`, then `$C expect --css '#answer .tile' --contains 6`.
- **Scramble.** `$C open '/fairway-vs-rough/dashboard.html?h=20&d=160&r=light&b=125'`. `$C expect --css '#verdict h3' --contains 'Play the rough ball'` passes. `$C set --css '#ball-rough-range' --value 155`, then `$C expect --css '#verdict h3' --contains 'Play the fairway ball'`.
- **Old tab links.** `$C open '/fairway-vs-rough/dashboard.html#scramble'`. `$C expect --css '#verdict h3' --contains 'Play the rough ball'` and `$C expect --url 'd=160&r=light&b=125'` pass.
- **Greens hit.** `$C open '/fairway-vs-rough/dashboard.html?h=20&d=150&r=moderate#gir'`. The fold is open and `$C expect --css '#greens' --contains '30%'` passes. `$C set --css '#yards-range' --value 200`, then `$C expect --css '#greens' --contains '10%'`. `$C set --css '#yards-range' --value 50`, then `$C expect --css '#greens' --contains 'no greens-hit numbers'`.
- **Phone.** In a `--viewport phone` run, `$C open '/fairway-vs-rough/dashboard.html?h=15'`. `$C expect --css '#answer .tile' --contains 21 --on-screen` passes.
- **Proof.** `$C shot --name dash --full`, then `$C events`.

`node scripts/design/fairway-vs-rough-check.mjs` compares the page with its model at every handicap and for a Tour pro.

## Gotchas

- `#yards-range` and `#ball-fairway-range` set the same number.
- `#scramble` with no other keys opens at 160 and 125 yards in light rough, as the old tab did. The other links open at 150 yards in normal rough.
- The handicap is the remembered one, 15 on a first visit.
- Past about 220 yards the rough ball can win. The big tile then counts yards farther back.
