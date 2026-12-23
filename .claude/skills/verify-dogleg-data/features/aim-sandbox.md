# Aim sandbox

The aim sandbox lets a visitor pick a handicap, pin, carry, aim and wind on Augusta's 12th and see what that aim costs.

## Sub-features

- `aim-score` updates the five numbers and the verdict.
- `aim-wind` adds the wind penalty.
- `aim-map` redraws the aim and dispersion oval on the map.

## How to get to it (user POV)

- `Open the aim sandbox` on the home page.
- `Aim sandbox` in the tool tabs on the other tool pages.
- Links in the article at `/augusta-12/`.

## Driving it with control.mjs

Preconditions: baseline.

- **Open.** `$C open /augusta-12/tool.html`. `$C expect --css '#kpi-score' --contains 3.93` passes and `#sb-headline` reads `Either aim works here`. The defaults are a 15 handicap, the center pin and a 155 yd carry.
- **Bad aim.** `$C set --css '#sb-tier' --value 20`, `$C set --css '#sb-lateral' --value 10`, `$C set --css '#sb-carry' --value 140`.
- **Wind.** `$C set --css '#sb-wind' --value on`. `$C expect --css '#sb-headline' --contains 'gives up strokes'` passes, `#kpi-score` reads `4.30` and `#kpi-delta` reads `+0.11`.
- **Pin.** `$C set --css '#sb-pin' --value 'Sunday (back right)'`. `$C expect --css '#sb-detail' --contains Sunday` passes. The other options are `Left (mid-green)` and `Center`.
- **Proof.** `$C shot --name aim --full` shows the map with the aim right of the flag. Then `$C events`.

## Gotchas

- `#sb-lateral` is a number box from -20 to 20. Positive is right of the flag.
- The page loads three JSON files. If one fails, `#sandbox-error` shows and `#sandbox-body` stays hidden.
