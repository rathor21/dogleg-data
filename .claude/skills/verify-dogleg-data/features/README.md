# Dogleg Data verification map

This directory is the maintained source for verifying what a visitor can do on the site. Read this index, then use the matching feature file as the recipe.

## Baseline preconditions

- `C=.claude/skills/verify-dogleg-data/control.mjs`, run from the repo root.
- `$C launch` printed `READY` and `$C doctor` exits 0.
- Start each recipe with its own `open`. The site stores nothing on a server. The lab keeps two first-visit flags in localStorage, and each launch starts with an empty profile.
- Never drive an instance this run did not start.

## Driving conventions

- Quote URLs that contain `?` or `#`.
- Prefer `--role` with `--name`. Use the ids in the recipes for sliders whose label text includes the live value.
- Numbers in the recipes were read on 2026-12-22. A model or data change can move them. If a number differs, find out whether the change was meant to move it before calling it a failure.

## Proof and skip reporting

- Save a screenshot and the transcript for each feature, and open the screenshot.
- Finish each recipe with `$C events`.
- Name the entry point you used. A feature with other entry points listed is not covered by one of them.
- Report a path you could not reach with the command you tried and what blocked it.

## Features

- [Ball flight lab](./ball-flight-lab.md) covers the sliders, club and player, 9 Windows, Compare, Present, share links and the phone drawer.
- [Aim sandbox](./aim-sandbox.md) covers aiming at Augusta's 12th by handicap, pin and wind.
- [Tee shot calculator](./tee-shot-calculator.md) covers the drive you need and the driver-or-backup verdict.
- [Fairway vs rough page](./fairway-vs-rough-dashboard.md) covers what the fairway is worth, the scramble call and greens hit.
- [Newer tools](./newer-tools.md) covers opening the other calculators.
- [Reading and getting around](./reading-and-navigation.md) covers articles, links between pages and the 404 page.
