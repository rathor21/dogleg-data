# Ball flight lab

The lab lets a visitor set a club and a swing, see why the ball curves, and read the carry and the curve.

## Sub-features

- `lab-swing` moves the club path, face angle, attack angle and club speed sliders and renames the shot.
- `lab-view` switches the picture between the map and the driving range.
- `lab-share` restores a shot from its URL and copies that URL.
- `lab-windows` loads one of the nine windows or flies all nine.
- `lab-compare` keeps shot A and tables it against shot B.
- `lab-present` fills a TV with the picture and the numbers.
- `lab-settings` holds the player, the hand, the rest of the swing and the reset.

## How to get to it (user POV)

- `Why does my ball curve?` on the home page and the same tool on `/tools/`.
- `Why does your ball curve?` under the first chart of the article at `/ball-flight/`.
- A shared link such as `/ball-flight/tool.html?c=driver&p=amateur&pa=-4&f=0`.

## Driving it with control.mjs

Preconditions: baseline, desktop viewport unless the step says phone.

- **Open.** `$C open /ball-flight/tool.html`. It opens on a slice: `$C expect --css '#shot-label' --contains 'Slice 220 yards of carry 27 yards of curve right'`.
- **Swing.** `$C set --css '#sl-path' --value 3` and `$C set --css '#sl-face' --value 1`. `$C expect --css '#sl-name' --contains Draw` and `$C expect --url 'pa=3&f=1'` pass. The other two sliders are `#sl-attack` and `#sl-clubSpeed`.
- **Club.** `$C set --css '#club' --value 7-iron`. `$C expect --url 'c=7i'` passes.
- **Copy link.** `$C click --role button --name 'Copy link'`. `$C expect --css '[data-copy=link]' --contains Copied` passes for about a second.
- **Shared link, left-handed.** `$C open '/ball-flight/tool.html?c=driver&p=amateur&h=l&pa=4&f=0'`. `$C expect --css '#sl-finish' --contains '24 yards left'` passes. This mirrors the slice above.
- **Range view.** `$C click --role button --name 'On the range'`. `$C expect --url 'v=range'` passes. Take a screenshot: the ball flies over the range painting.
- **Compare.** `$C open '/ball-flight/tool.html?c=driver&p=amateur&pa=-4&f=0'`, `$C click --role button --name 'Compare two shots'`, `$C click --role button --name 'Keep this as shot A'`. Then `$C set --css '#sl-path' --value 3` and `$C set --css '#sl-face' --value 1`. `$C expect --css '#cmp-body' --contains 'Shot Slice Draw new shape'` passes.
- **One window.** `$C open '/ball-flight/tool.html?m=w'`, then `$C click --css '#win-grid .win:nth-child(9)'`. `$C expect --url 'w=low-fade'` and `$C expect --css '#win-grid [aria-pressed="true"]' --contains 'Low fade'` pass.
- **All nine.** `$C click --role button --name 'Fly all nine'`. `$C expect --css '#fly-all[aria-pressed="false"]' --contains 'Fly all nine' --timeout 60000` waits for the last ball.
- **Big screen.** `$C open /ball-flight/tool.html`, `$C click --role button --name 'Big screen'`. `$C expect --css '#present-btn' --contains 'Leave big screen'` passes. Take a screenshot, then `$C press --key Escape`.
- **Settings.** `$C click --css '#settings summary'`, `$C set --css '#player' --value 'PGA Tour'`, `$C click --css '#reset-btn'`. `$C expect --css '#shot-label' --contains 'Straight 287'` passes.
- **Phone.** In a `--viewport phone` run, `$C open /ball-flight/tool.html`. `$C expect --css '#shot-label .tile' --contains '220 | 27' --on-screen` passes with no scroll.
- **Proof.** `$C shot --name lab` after the slice, and `$C events`.

`node scripts/design/lab-check.mjs` compares the lab with its model.

## Gotchas

- `/ball-flight/tool.html` with no keys opens on the slice. The article's links and shared links set their own shot.
- Path and loft follow the attack angle. Moving `#sl-attack` moves both, so set attack first.
- Nine windows opens on the 7-iron. The path, face, attack and speed sliders hide there.
- The lie and strike sliders sit in the fold `#settings`, and every number in `#numbers`.
- `Big screen` hides on a phone.
