# Tee shot calculator

The calculator tells a visitor how far they need to drive it on a par 4 to score with other golfers of their handicap, and whether to hit driver or a backup club.

## Sub-features

- `tee-need` gives the shortest drive that keeps up, with the reader's score and the average.
- `tee-backup` compares driver with a backup club.
- `tee-chart` plots score by driving distance.
- `tee-holes` lists the drive needed on every hole length.

## How to get to it (user POV)

- `How far do I need to drive it?` on the home page and the tools page.
- Links in the article at `/tee-shot-distance/`.
- A copied link with `h` handicap, `y` hole, `d` drive, `w` fairway width, `c` club (`wood`, `hybrid`, `iron`, `seven_iron`) and `b` its distance.

## Driving it with control.mjs

Preconditions: baseline.

- **Open.** `$C open '/tee-shot-distance/tool.html?h=15&y=400&d=220&w=36'`. `$C expect --css '#answer .tile' --contains 218` passes, and the white tiles read `2`, `5.29` and `5.20`.
- **Short drive on a long hole.** `$C set --css '#hole-range' --value 440` and `$C set --css '#drive-range' --value 180`. `$C expect --css '#answer' --contains 'comes up short'` passes.
- **Backup club.** `$C expect --css '#verdict h3' --contains 'Stick with driver'` passes. `$C click --css '[data-club=seven_iron]'`, and `$C expect --css '#clubs' --contains 7-iron` passes.
- **No drive works.** `$C set --css '#width-range' --value 20`. `$C expect --css '#answer .tile' --contains 'No drive'` passes.
- **Phone.** In a `--viewport phone` run, `$C open '/tee-shot-distance/tool.html?h=15'`. `$C expect --css '#answer .tile' --contains 218 --on-screen` passes.
- **Proof.** `$C shot --name tee --full`, then `$C events`.

`node scripts/design/tee-shot-distance-check.mjs` compares the page with its model at every handicap.

## Gotchas

- The sliders end in `-range`. `#hole-range` moves in steps of 10, `#drive-range` and `#backup-yards-range` in steps of 5.
- The backup distance follows the drive until someone moves it. A new club resets it.
- The average stays at a 36-yard fairway by design. Narrowing `#width-range` raises the reader's score and leaves the average alone.
- The chart and the tables sit in closed folds: `#curve`, `#holes`, `#sources`.
