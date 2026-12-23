# Fairway vs rough dashboard

One page with three tabs: which scramble ball to play, how close a rough ball must be to break even, and a simulated chance of hitting the green.

## Sub-features

- `dash-scramble` picks the fairway or rough ball.
- `dash-breakeven` gives the rough distance that ties a fairway distance.
- `dash-gir` charts green-hit chance by lie.
- `dash-hash` opens a tab from the URL.

## How to get to it (user POV)

- `Scramble decision`, `Break-even explorer` and `Monte Carlo GIR%` in the tool tabs on the other tool pages.
- Links in the article at `/fairway-vs-rough/`.
- `/fairway-vs-rough/dashboard.html` with `#scramble`, `#breakeven` or `#gir`.

## Driving it with control.mjs

Preconditions: baseline, network access for Chart.js.

- **Hash entry.** `$C open '/fairway-vs-rough/dashboard.html#breakeven'`. `$C expect --css '.tab-btn.active' --contains Break-even` passes and `#be-kpi-r` reads `133 yd`.
- **Break-even.** `$C set --css '#be-dist' --value 200`. `#be-kpi-r` reads `194 yd` and `#be-kpi-w` reads `6 yd`.
- **Scramble.** `$C click --css '[data-tab=scramble]'`. `#sc-headline` reads `Play the rough ball`. `$C set --css '#sc-rough' --value 155` flips it to `Play the fairway ball`.
- **GIR.** `$C click --css '[data-tab=gir]'`, `$C shot --name gir-150`, `$C set --css '#gir-dist' --value 200`, `$C shot --name gir-200`. For the default 20 handicap the fairway bar drops from about 30 to about 10, and the axis title changes to `GIR% at 200 yd`.
- **Proof.** `$C shot --name dash` on each tab, then `$C events`.

## Gotchas

- Clicking a tab leaves the URL hash alone. Do not assert the hash after a click.
- The GIR results are drawn on canvases with no text version. The two screenshots are the proof.
- The page reads the hash when it loads. Changing the hash on an open page does nothing.
