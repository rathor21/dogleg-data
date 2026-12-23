# Aim sandbox

The aim tool for Augusta's 12th lets a visitor pick a handicap, a flag and the wind, then drag the aim and see what it costs.

## Sub-features

- `aim-score` updates the red tiles and the three white tiles.
- `aim-wind` takes 8 yards off the carry and spreads the shots.
- `aim-map` moves the red target and the 100 dots.

## How to get to it (user POV)

- `Where do I aim at Augusta's 12th?` on the home page, or the same question on `/tools/`.
- `Try it on Augusta's 12th` on `/aim-sandbox/`.
- Links in the article at `/augusta-12/`.

## Driving it with control.mjs

Preconditions: baseline.

- **Open.** `$C open '/augusta-12/tool.html?h=15'`. `$C expect --css '#answer' --contains 'yards left of the flag'` passes. The defaults are the Sunday flag and no wind. The tiles read 6 yards left and 10 yards short.
- **Aim at the flag.** `$C click --css '[data-aim=flag]'`. `$C expect --css '#answer' --contains 'Your aim: the flag'` passes.
- **Wind and flag.** `$C click --css '[data-wind="1"]'` and `$C click --css '[data-pin=center]'`. `$C expect --css '#answer' --contains 'toss-up'` passes.
- **State by address.** `$C open '/augusta-12/tool.html?h=20&p=sunday&w=1&ax=10&ay=150'` sets everything, and `$C expect --css '#answer' --contains 'Your aim'` passes. `ax` is yards right of the center flag's line and `ay` is the carry.
- **No data.** `$C open '/augusta-12/tool.html?h=27'`. `$C expect --css '#no-data' --contains 'no numbers for a 27 handicap'` passes and the numbers are for a 20.
- **Phone.** In a `--viewport phone` run, `$C open '/augusta-12/tool.html?h=15'`. `$C expect --css '#answer .tile' --contains '6 | 10' --on-screen` passes.
- **Proof.** `$C shot --name aim --full`. Then `$C events`.

`node scripts/design/augusta-aim-check.mjs` compares the page with its model.

## Gotchas

- Only 0, 5, 10, 15 and 20 have numbers. The page uses the nearest one and says so.
- The carry slider and the typed side sit in the fold `#settings`.
- The page loads two JSON files. If one fails, `#app-error` shows.
