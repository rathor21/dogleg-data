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

- **Open.** `$C open /augusta-12/tool.html`. `$C expect --css '#answer' --contains 'yards left of the flag'` passes. The defaults are a 15 handicap, the Sunday flag and no wind. The tiles read 6 yards left and 10 yards short.
- **Aim at the flag.** `$C click --css '[data-aim=flag]'`. `#answer` then says `Your aim: the flag`.
- **Wind and flag.** `$C click --css '[data-wind="1"]'` and `$C click --css '[data-pin=center]'`. `#answer` says `It's a toss-up`.
- **State by address.** `/augusta-12/tool.html?h=20&p=sunday&w=1&ax=10&ay=150` sets everything. `ax` is yards right of the center flag's line and `ay` is the carry.
- **No data.** `?h=27` shows `We have no numbers for a 27 handicap here` in `#no-data` and the numbers for a 20.
- **Proof.** `$C shot --name aim --full`. Then `$C events`.

## Gotchas

- Only 0, 5, 10, 15 and 20 have numbers. The page uses the nearest one and says so.
- The carry slider and the typed side sit in the fold `#settings`.
- The page loads two JSON files. If one fails, `#app-error` shows.
