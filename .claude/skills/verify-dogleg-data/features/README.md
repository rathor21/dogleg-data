# Dogleg Data verification map

This directory is the maintained source for verifying what a visitor can do on the site. Read this index, then use the matching feature file as the recipe.

## Baseline preconditions

- `C=.claude/skills/verify-dogleg-data/control.mjs`, run from the repo root.
- `$C launch` printed `READY` and `$C doctor` exits 0.
- Start each recipe with its own `open`. The site stores nothing on a server. It remembers the reader's handicap in localStorage (`dd-hcp`), so one page's handicap carries to the next. Nine Greens remembers its rounds (`dd-nine-greens`). Put `h=` in the address, or launch again, when a recipe needs a set one. Each launch starts with an empty profile, and a 15 handicap.
- Never drive an instance this run did not start.

## Driving conventions

- Quote URLs that contain `?` or `#`.
- Prefer `--role` with `--name`. Use the ids in the recipes for sliders, steppers and boxes.
- The answer is in `#answer`, with the big number in `.tile` and the supporting numbers in `.facts`. The lab uses `#shot-label`.
- `expect` with `--on-screen` counts only what fits the window with no scroll. Use it in a phone run to show the first screen holds the answer.
- A setting you cannot see is in a closed fold. Click its `summary`, or open the page with the fold's id after a `#`.
- Numbers in the recipes were read on 2026-12-23. A model or data change can move them. If a number differs, find out whether the change was meant to move it before calling it a failure.

## Proof and skip reporting

- Save a screenshot and the transcript for each feature, and open the screenshot.
- Finish each recipe with `$C events`.
- Name the entry point you used. A feature with other entry points listed is not covered by one of them.
- Report a path you could not reach with the command you tried and what blocked it.

## Scripted checks

Run these beside the recipes. Each opens its own Chrome, so run one at a time on a busy computer.

- `node scripts/design/<slug>-check.mjs` compares one tool with its model across its inputs. The names that differ: `strokes-check.mjs`, `lab-check.mjs` and `augusta-aim-check.mjs`. `article-charts-check.mjs` covers the four articles.
- `node scripts/design/width-check.mjs <page>` finds anything that sticks out from 320 to 1920 wide.
- `node scripts/design/hover-check.mjs <page>` finds button text that turns unreadable under the mouse.
- `node scripts/design/check-all.mjs` runs all of them on every page in about three minutes. Run it after a change to `dd.css`, `dd.js` or `site/assets/js/pictures/`. Add `--pages` for the width, hover and measure checks alone.

## Features

- [Ball flight lab](./ball-flight-lab.md) covers the sliders, club and player, nine windows, comparing two shots, the big screen and share links.
- [Aim sandbox](./aim-sandbox.md) covers aiming at Augusta's 12th by handicap, pin and wind.
- [Tee shot calculator](./tee-shot-calculator.md) covers the drive you need and the driver-or-backup verdict.
- [Fairway vs rough page](./fairway-vs-rough-dashboard.md) covers what the fairway is worth, the scramble call and greens hit.
- [Nine Greens](./nine-greens.md) covers the daily putting game: a putt, a full round, Practice, The Major, reloads and sharing. Play it after every change to it.
- [Newer tools](./newer-tools.md) covers the other 18 calculators, one row each.
- [Reading and getting around](./reading-and-navigation.md) covers articles, links between pages and the 404 page.
