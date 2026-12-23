# Tee shot calculator

The calculator tells a visitor whether their drive is long enough for a hole and whether to hit the backup club.

## Sub-features

- `tee-cost-line` compares the drive with the cost line for the hole.
- `tee-backup` compares the driver with a backup club.
- `tee-chart` plots expected score by driving distance.

## How to get to it (user POV)

- `Tee shot calculator` in the tool tabs on the other tool pages.
- Links in the article at `/tee-shot-distance/`.

## Driving it with control.mjs

Preconditions: baseline, network access for Chart.js.

- **Open.** `$C open /tee-shot-distance/tool.html`. `#kpi-score` reads `5.29`, `#kpi-cost` reads `217.8 yd` and `#ts-headline` reads `Your distance is fine on this hole`.
- **Short drive on a long hole.** `$C set --css '#ts-hole' --value 440` and `$C set --css '#ts-drive' --value 180`. `$C expect --css '#ts-headline' --contains 'below the cost line'` passes and `#kpi-sg` reads `-0.37`.
- **Backup club.** `$C read --css '#ts-backup-headline'` reads `Stick with the driver`. Change `#ts-club` or `#ts-backup` and read `#ts-backup-detail` again: its numbers change.
- **Proof.** `$C shot --name tee --full`, check that the chart drew its lines, then `$C events`.

## Gotchas

- `#ts-hole` moves in steps of 10 and `#ts-drive` in steps of 5.
- The slider labels include the live value, so `--role slider --name` breaks after the first move. Use the ids.
- The benchmark stays pinned to a 36 yd fairway by design. Narrowing `#ts-width` lowers strokes gained and leaves the benchmark alone.
