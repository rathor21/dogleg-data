# Newer tools

The single-page calculators added after the first four tools. This file covers opening each one. It has no recipes for their controls yet.

## Pages

`/tools/` lists the site's tools. The rest: `/aim-sandbox/`, `/club-gapping/`, `/drop-options/`, `/hole-in-one/`, `/make-putt/`, `/practice-shuffler/`, `/putt-start-line/`, `/putting-speed/`, `/range-ball/`, `/shots-received/`, `/smash-factor/`, `/strokes-benchmark/`, `/swing-speed/`, `/swing-tempo/`, `/tee-height/`, `/tee-picker/`, `/uphill-yardage/`, `/weather-carry/`.

## Driving it with control.mjs

Preconditions: baseline.

- **Open.** For each page: `$C open <path>` prints `HTTP 200`, `$C read --css h1` prints its question, and `$C events` prints no errors.
- **Changed a tool.** Read its inputs with `$C snapshot`, change one with `set` or `click`, and `expect` the new answer. Add the steps here once they pass.

## Gotchas

- `/aim-sandbox/` is the any-green sandbox. The Augusta one is `/augusta-12/tool.html`.
- `node scripts/org/check.mjs <slug>` runs a tool's tests, parity and page checks. Run it as well.
