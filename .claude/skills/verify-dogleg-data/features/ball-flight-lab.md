# Ball flight lab

The lab lets a visitor set a club, a player and a swing, watch the ball fly over a range, and read the shot's name and numbers.

## Sub-features

- `lab-setup` changes club, player and hand.
- `lab-swing` moves the swing sliders and renames the shot.
- `lab-share` restores a shot from its URL and copies that URL.
- `lab-windows` loads one of the nine windows or flies all nine.
- `lab-compare` pins shot A and tables it against shot B.
- `lab-present` shows the large presentation view.
- `lab-reset` returns the swing to the ideal.
- `lab-phone` puts the swing sliders in a bottom drawer.

## How to get to it (user POV)

- `Open the Ball flight lab` on the home page.
- `Open the Ball flight lab` in the article at `/ball-flight/`.
- `Ball flight lab` in the tool tabs on the other tool pages.
- A shared link such as `/ball-flight/tool.html?c=driver&p=amateur&pa=-4&f=0`.

## Driving it with control.mjs

Preconditions: baseline, desktop viewport unless the step says phone.

- **Open.** `$C open /ball-flight/tool.html`. `$C read --css '#shot-label'` shows `Straight`, `172 yd carry` and the 7-iron defaults appear in the URL.
- **Setup.** `$C click --role radio --name Driver`, then `$C click --role radio --name Amateur`. `$C expect --url 'c=driver&p=amateur'` passes.
- **Swing.** `$C set --css '#sl-path' --value -4` and `$C set --css '#sl-face' --value 0`. `$C expect --css '#sl-name' --contains Slice` and `$C expect --url 'pa=-4'` pass. The other sliders are `#sl-clubSpeed` and `#sl-attack`.
- **Copy link.** `$C click --role button --name 'Copy link'`. `$C expect --css '#copy-status' --contains 'Link copied'` passes.
- **Shared link, left-handed.** `$C open '/ball-flight/tool.html?c=driver&p=amateur&h=l&pa=4&f=0'`. The label reads `Slice`, `finishes 24 yd left`. This is the mirror of the right-handed slice above.
- **Compare.** Open `'/ball-flight/tool.html?c=driver&p=amateur&pa=-4&f=0'`, then `$C click --role radio --name Compare` and `$C click --role button --name 'Pin this shot'`. Set `#sl-path` to 3 and `#sl-face` to 1. `$C read --css '#cmp-body tr'` ends with `Shot  Slice  Draw  changed`.
- **One window.** `$C open '/ball-flight/tool.html?m=w'`, then `$C click --css '#win-grid button[data-key="low_fade"]'`. `$C expect --url 'w=low-fade'` passes and `#win-recipe` reads `Low fade`, `sliders match the recipe`.
- **All nine.** `$C click --role button --name 'Fly all nine'`, then `$C expect --css '#fly-all[aria-pressed="false"]' --contains 'Fly all nine' --timeout 60000` waits for the last ball. Take a screenshot: nine numbered tracers are on the range.
- **Present.** `$C click --role button --name Present`, screenshot, then `$C press --key Escape`. The normal layout returns.
- **Reset.** `$C click --role button --name 'Reset to ideal'`. `$C expect --url 'pa=0&f=0'` passes.
- **Phone drawer.** In a `--viewport phone` run, open the shared slice link, then `$C click --css '#swing-toggle'` and `$C set --css '#sl-path' --value 2`. `$C expect --css '#swing-name' --contains Draw` passes. Click `#swing-toggle` again and `#adj-text` reads `Adjust shot`.
- **Proof.** `$C shot --name lab` after the slice, and `$C events`.

## Gotchas

- `#sl-name` is hidden while the phone drawer is open. The name shows in the drawer header as `#swing-name`.
- Path follows attack angle by default, and loft does too. Moving `#sl-attack` moves the path and loft sliders, so set attack first.
- 9 Windows mode always switches to the 7-iron.
- The lie and strike sliders sit inside the closed `Advanced` section. Click `#advanced summary` first.
- `#win-grid button:first-child` matches nothing, because the grid starts with header cells. Use `data-key`.
