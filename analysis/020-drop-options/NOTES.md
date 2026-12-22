# 020 drop options: build notes

## Spec run (conductor, 2026-12-22)
- #153 `stage:spec`, branch `tool/020-drop-options`. SOURCES.md S0 to S17, G1 to G5; SPEC.md with five open questions. Spec PR #160.

## Contract (evaluator, 2026-12-22 17:10 UTC)
- CONTRACT.md: decisions (linear between the S11 rows SOURCES.md prints; one MODELED handicap scale on every lie; diagram in club-lengths with no yard length; ties on equal printed totals; E-5 off by default), spot and lie rules, presets per situation, interface for `relief.py`, R1 to R8, M1 to M14, P1 to P6, URL rules with the decoding rule stated, parity fixture lists, results files.
- Public tests: `tests/test_contract_relief.py` (39 cases), `tests/test_contract_parity.py` (coverage and results). 12 browser scenarios in `eval/drop-options/cases.json`, rubric and judge prompt beside them. Holdout committed privately.
- Focal element: the headline "Back-on-the-line: 1 + 3.74 = 4.74 strokes to hole out" with "0.16 better than lateral drop".
- Next: builder writes `relief.py`, `export.py`, `results/`, `site/drop-options/` with `relief.js` and `tests/parity.mjs`; run `check.mjs drop-options --queue`.

## Build attempt 1 (builder, 2026-12-22)
- Built `relief.py` (stdlib, contract interface; 002's `_tier_scale` copied with its source path), `export.py` (parity fixture, `results/published.json` with default, every scenario and the prerender `answers`, `tour_table.csv`, `tier_scale.csv`, `options.csv`), and `site/drop-options/`: `index.html`, `relief.js` (port), `view.js` (every model text; mirrored by `page_view` in export.py), `app.js` (render, inputs, SVG diagram), `drop.css`, `tests/parity.mjs`.
- URL decoding: Python splits on `&`, `+` to space, `unquote` (UTF-8, replace); JS uses `URLSearchParams`; first key wins. Lost keeps its E-5 spot in the state whether E-5 is on or off, so the toggle has a spot; `rank` ignores spots for options the situation lacks.
- Focal element: `#headline` in the answer card, chips and baseline above it, quieter. Hero slot `#hero` is empty and hidden until the artist adds `has-art` and an image.
- Diagram: one 360 x 420 SVG, 1 club-length = 24 units; labels placed per situation in clear space; stroke and distance in its own strip under a break line; the scale note in an HTML strip under the drawing.
- Prerender: `dropOptions()` in `scripts/seo/prerender.mjs`, after `</main>`; rows checked against `published.json` "answers". Second run: every page unchanged.
- Results: pytest 49 passed; parity OK (max deviation 0); `node scripts/org/check.mjs drop-options` exit 0 (tests, parity, page in 19 states); `--queue` pass.
- Open risks: on phone portrait, `phone-yellow-metres` shows back-on-the-line 160 m on the first screen but stroke and distance 366 m sits below the fold (c3). The rubric's tap-target and type checks were measured at 390 px with my own script, not the gate's.
