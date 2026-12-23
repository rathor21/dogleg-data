# Newer tools

The 18 calculators with one page each. Every row below opens a page, changes one input and opens one old link. Copy a row's cells into the commands under it.

## Sub-features

- `tool-open` shows the answer for a 15 handicap or the page's own start.
- `tool-change` moves the answer when one input moves.
- `tool-link` restores the state in an address.
- `tool-phone` holds the answer on a phone's first screen.

## How to get to it (user POV)

- The questions on the home page and on `/tools/`.
- A copied link with the inputs in it. The address keys are in the comment at the top of each tool's `app.js` or `view.js`.

## Driving it with control.mjs

Preconditions: baseline. For each row:

1. `$C open '<Open>'`, then `$C expect --css '#answer' --contains '<Shows>'`, then `$C events`.
2. `$C set <Change>`, then `$C expect --css '#answer' --contains '<Then>'`.
3. `$C open '<Old link>'`, then `$C expect --css '#answer' --contains '<Link shows>'`, then `$C events`.
4. In a `--viewport phone` run, open `<Open>` and run `$C expect --css '#answer .tile' --contains '<Tile>' --on-screen`.

| Open | Shows | Tile | Change | Then | Old link | Link shows |
|---|---|---|---|---|---|---|
| `/aim-sandbox/?h=15` | Aim left and long 9 yards left | 9 | `--css '#hcp input' --value 0` | Aim left 6 yards left | `/aim-sandbox/?g=water-left-pin-left&h=5&d=180&r=3.5` | Aim right 6 yards right |
| `/club-gapping/?h=15` | 154 yards | 154 | `--css '#hcp input' --value 0` | 178 yards | `/club-gapping/?h=20&g=w&c=7i` | 107 yards |
| `/drop-options/?h=15` | Back-on-the-line | 4.74 | `--css '#ref-range' --value 100` | 4.53 strokes | `/drop-options/?h=tour` | 4.06 strokes |
| `/hole-in-one/?h=15` | 1 in 14,800 | 1 in 14,800 | `--css '#length-range' --value 125` | 1 in 8,670 | `/hole-in-one/?y=150&h=5&s=12&n=37` | 1 in 4,810 |
| `/make-putt/?h=15` | 23% of 8-foot putts | 23% | `--css '#length input' --value 6` | 32% of 6-foot putts | `/make-putt/?d=8&h=15&g=60` | 37 points high |
| `/practice-shuffler/?l=mid` | Ball 1 of 50 | Driver | `--css '#balls input' --value 30` | Ball 1 of 30 | `/practice-shuffler/?b=30&c=driver,7i&t=2&l=mid&o=blocked&s=7&r=hm` | Ball 3 of 30 |
| `/putt-start-line/` | Misses right 0.83° | 0.83° | `--css '#dial-f-range' --value 2` | Misses right 1.66° | `/putt-start-line/?d=8` | Drops 0° |
| `/putting-speed/` | 11.4 feet | 11.4 | `--css '#dial-p-range' --value 2` | 14.3 feet | `/putting-speed/?s=12&d=20&p=-2` | 14.9 feet |
| `/range-ball/` | 173 to 177 yards | 173 to 177 | `--css '#carry input' --value 128` | 135 to 137 yards | `/range-ball/?g=driver&c=240&s=yes` | 240 yards, the same |
| `/shots-received/?i=15` | 18 shots | 18 | `--css '#index input' --value 5` | 7 shots | `/shots-received/?i=15&f=singles_match` | 19 shots |
| `/smash-factor/?h=15` | 1.415 is your smash factor | 1.415 | `--css '#ball-speed-range' --value 140` | 1.489 is your smash factor | `/smash-factor/?cs=100&sf=1.53&h=15` | 1.530 is above every |
| `/strokes-benchmark/?h=15&t=10` | Approach 2.0 of the 5.0 | 2.0 | `--css '#goal input' --value 5` | Approach 4.0 of the 10.0 | `/strokes-benchmark/?h=20&t=15&gir=30` | Off the tee 1.3 |
| `/swing-speed/?h=15` | +10 yards | +10 | `--css '#gain-range' --value 10` | +20 yards | `/swing-speed/?k=ball&v=133` | +16 yards of carry |
| `/swing-tempo/` | 3.0 to 1 | 3.0 | `--css '#preset' --value own` | Your times | `/swing-tempo/?b=900&d=400` | 2.3 to 1 |
| `/tee-height/?h=15&t=1.6` | +1.1 yards | +1.1 | `--css '#next-range' --value 1.8` | +1.7 yards | `/tee-height/?cs=95` | 216 yards of carry |
| `/tee-picker/` | 6,000 yards | 6,000 | `--css '#drive input' --value 180` | Closest: the Forward tees | `/tee-picker/?d=180` | Closest: the Forward tees |
| `/uphill-yardage/` | 165 yards | 165 | `--css '#height-range' --value -30` | 141 yards | `/uphill-yardage/?m=1&d=140&h=10` | 155 meters |
| `/weather-carry/` | −2.9 yards | −2.9 | `--css '#temp input' --value 90` | +2.3 yards | `/weather-carry/?t=65&e=6000&al=30.10&more=1` | +11.4 yards |

- **Folds.** Settings, tables and sources sit in closed `<details>`. Open one with its id in the address, such as `$C open '/make-putt/#ladder'`, or click `#ladder summary`.
- **Make-putt, guess first.** `$C open '/make-putt/?d=8&h=15'` hides the answer. `$C expect --css '#answer' --contains 'What is your guess?'` passes, then `$C click --css '[data-answer=show]'` and `$C expect --css '#answer' --contains '23%'`.
- **Practice shuffler.** `$C open '/practice-shuffler/?l=mid'`, `$C click --css '#hit-btn'`. `$C expect --css '#shot' --contains 'Ball 2 of 50'` passes.
- **Swing tempo.** `$C open /swing-tempo/`, `$C set --css '#back-range' --value 1`. The ratio holds and `$C expect --css '#facts' --contains '0.33 seconds down'` passes.
- **Proof.** `$C shot --name <tool>` after the change.

`node scripts/design/<slug>-check.mjs` compares the page with its model at every handicap or at the ends of every input. The strokes tool's file is `strokes-check.mjs`.

## Gotchas

- `/aim-sandbox/` is the any-green sandbox. The Augusta one is `/augusta-12/tool.html`.
- A bare `/putt-start-line/`, `/tee-height/` and `/weather-carry/` open on an example. An address with any key opens on the neutral start the old links had.
- `set` types in steppers and exact-number boxes as well as sliders. A stepper cuts a number to its range, and `set` then fails with the number it holds.
- `node scripts/org/check.mjs <slug>` runs a tool's tests, parity and page checks. Run it as well.
