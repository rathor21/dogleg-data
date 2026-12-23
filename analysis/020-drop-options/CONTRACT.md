# 020 done contract: where do I drop, and which relief option is best? Drop options helper

Issue #153. Written by the evaluator on 2026-12-22 from [SPEC.md](SPEC.md) and [SOURCES.md](SOURCES.md). The gate checks the build against this file, the public tests in `tests/`, the browser scenarios in `eval/drop-options/cases.json`, the rubric in `eval/drop-options/rubric.md`, and a holdout set the builder does not see.

## Decisions on the spec's open questions

1. **Interpolation: linear between the S11 rows SOURCES.md prints.** The tour table is the 19 rows in SOURCES.md S11 (10, 20, 30, 40, 60, 80, 100 to 260 by 20, 300, 400, 500, 600 yd), the tee column from 100 yd. Values between rows are linear and labeled MODELED. No row outside SOURCES.md enters the table, 002's 50, 70 and 90 yd rows included, so every lie uses the same grid. A tee lie under 100 yd uses the fairway column and says so.
2. **Handicap model: one scale for every lie, labeled.** Handicap values are `(tour + 0.20) * TIER_SCALE[h]` for all five lies, with 002's scale (`analysis/002-tee-shot-distance/data.py`, `_tier_scale`, copied into `relief.py` with its source path, not imported). The page marks every handicap number MODELED and says once that sand and recovery use the same scale with no amateur source (G1).
3. **Diagram: to scale in club-lengths, no yard length.** The diagram is a close-up plan around the reference point. Relief areas are drawn to one scale in club-lengths (lateral 2, back-on-the-line 1, stroke and distance 1, E-5 2 on each side). The page prints no club-length in inches or yards (S7 sets none). The hole sits off the drawing as an arrow with its distance in words. A caption says "drawn in club-lengths; the hole is not to scale".
4. **Tie rule: equal totals as printed.** Totals print to two decimals, half up. Two options whose printed totals match are tied. Ties keep the order `options()` lists them in, and both rows say "tied".
5. **E-5 default: off.** It shows only for lost or out of bounds, as a toggle labeled "E-5 in play (only if the Committee adopted it)". The coach card says it is for casual and club play and not for elite events (S6).

Also fixed here:

6. **Spots and distances.** Every distance is whole yards, 10 to 600. The reader sets the reference distance (where the ball last crossed the edge, or where it lies for an unplayable or bunker ball, or where it was lost or went out). A lateral spot sits at the reference distance: the reader sets its lie, not its distance. Back-on-the-line spots and the E-5 spot are never nearer the hole than the reference distance. The stroke and distance spot is the previous stroke's spot, any distance in range.
7. **Lies per option.** Tee only for stroke and distance. The two in-bunker options are sand and nothing else. Every other option takes fairway, rough, sand or recovery.
8. **Metres.** Distances live in yards. Metres print `round_half_up(yd * 0.9144)`; a typed metre value becomes `round_half_up(m / 0.9144)` yd.
9. **Presets.** Each situation loads one worked example (table below), so the first screen shows a full answer.

| Situation | Reference | Stroke and distance | Back-on-the-line | Lateral | Other |
|---|---|---|---|---|---|
| `red` | 150 | 400 tee | 175 fairway | rough | |
| `yellow` | 150 | 400 tee | 175 fairway | | |
| `unplayable` | 140 | 390 tee | 165 rough | rough | |
| `bunker` | 30 | 110 fairway | in the bunker 34 sand | in the bunker sand | outside 45 rough |
| `lost` | 230 | 420 tee | | | E-5 230 fairway |

## Interface the tests import

The tests put this folder on `sys.path` and import `relief`. Standard library only.

| Name | Signature | Returns |
|---|---|---|
| `SITUATIONS`, `DEFAULT_SITUATION` | constants | `("red", "yellow", "unplayable", "bunker", "lost")`, `"red"` |
| `LIES` | constant | `("tee", "fairway", "rough", "sand", "recovery")` |
| `BASELINES`, `DEFAULT_BASELINE` | constants | `("tour", 0, 5, 10, 15, 20, 25)`, `15` |
| `DIST_YD` | constant | `(10, 600)` |
| `TOUR_TO_SCRATCH` | constant | `0.20` |
| `TOUR_TABLE` | constant | `{lie: ((yd, strokes), ...)}`, the S11 rows above, ascending |
| `TIER_SCALE` | constant | `{0: 1.0, 5: ..., 25: ...}`, equal to 002's `_tier_scale()` within 1e-12 |
| `NAMES` | constant | option id to name: `sd` "Stroke and distance", `line` "Back-on-the-line", `lateral` "Lateral drop", `line_in` "Back-on-the-line in the bunker", `lateral_in` "Lateral drop in the bunker", `line_out` "Back-on-the-line outside the bunker", `e5` "E-5 fairway drop" |
| `PRESETS` | constant | `{situation: {"ref": yd, "spots": {option_id: (yd, lie)}}}`, the table above; a lateral spot's yd equals `ref` |
| `round_half_up` | `(x, dp=0)` | `x` rounded half up on its absolute value after rounding to 9 decimals, sign kept |
| `tour_strokes` | `(yd, lie)` | S11 value, linear between rows; tee under 100 yd reads the fairway column |
| `tee_fallback` | `(yd, lie)` | `True` when lie is tee and yd < 100 |
| `strokes` | `(yd, lie, baseline)` | tour value for `"tour"`, else `(tour + 0.20) * TIER_SCALE[baseline]` |
| `options` | `(situation, e5=False)` | list of `{id, name, rule, penalty, fixed_lie}` in this order: red `sd` 17.1d(1), `line` 17.1d(2), `lateral` 17.1d(3); yellow `sd`, `line`; unplayable `sd` 19.2a, `line` 19.2b, `lateral` 19.2c; bunker `sd` 19.3a, `line_in` 19.3a, `lateral_in` 19.3a, `line_out` 19.3b; lost `sd` 18.2b, then `e5` "E-5" only when `e5` is true. Penalty 1, except `line_out` and `e5` at 2. `fixed_lie` is `"sand"` for `line_in` and `lateral_in`, else `None`. `e5` is ignored outside `lost` |
| `rank` | `(situation, e5, baseline, ref_yd, spots)` | `spots` maps each option id to `(yd, lie)`. Returns the options as rows, best first, each the `options()` dict plus `yd`, `lie`, `strokes`, `strokes_text` (2 dp, half up), `total` (`penalty + strokes`), `total_text` (`penalty` + the rounded strokes, 2 dp), `tee_fallback`, `tied`. Sort by printed total, then by `options()` order |
| `headline` | `(rows)` | `{"headline": "<name>: <penalty> + <strokes_text> = <total_text> strokes to hole out", "gap": ...}`; gap is `"<d> better than <next name>"` with `d` the printed totals' difference to 2 dp and the next name's first letter lower case (E-5 keeps its capital), `"Tied with <next name>"` on a tie, `"The only option"` for one row |
| `yd_to_m`, `m_to_yd` | `(whole number)` | decision 8 |
| `state_from_url` | `(qs)` | dict `situation`, `e5`, `baseline`, `units`, `ref`, `spots` (URL rules below) |

`ValueError` for: an unknown situation, lie or baseline; a distance outside `DIST_YD` or not a whole number; a value that is not finite, a boolean, or a string where a number belongs; `e5` not a bool; in `rank`, a missing spot, a lateral spot not at `ref_yd`, a back-on-the-line or E-5 spot nearer than `ref_yd`, a tee lie on any option but `sd`, and a lie other than sand on `line_in` or `lateral_in`. No function mutates a constant.

## Reference values

| Id | Quantity | Value | Tolerance | Source |
|---|---|---|---|---|
| R1 | Tour, 160 yd | fairway 2.98, rough 3.23, sand 3.28, recovery 3.81; tee 2.99 | exact | S11 |
| R2 | Tour, 400 yd from the tee | 3.99 | exact | S11 |
| R3 | Every row of S11 as SOURCES.md prints it | `tour_strokes` returns the printed value at each row | 1e-12 | S11 |
| R4 | Penalty per option | 1 stroke each; 2 for the bunker's back-on-the-line outside and for E-5 | exact | S1, S3, S4, S6 |
| R5 | Options per situation | red 3, yellow 2 (no lateral), unplayable 3, bunker 4, lost 1, lost with E-5 2 | exact | S1, S3, S4, S5, S6 |
| R6 | Relief sizes on the diagram | lateral 2 club-lengths, back-on-the-line 1 with no limit back, stroke and distance 1 (tee: the teeing area), E-5 2 | stated | S1, S2, S3, S6, S9 |
| R7 | Tour-to-scratch offset and tier scale | 0.20; 1, 1.054, 1.108, 1.150, 1.210, 1.228 for 0 to 25 | 1e-3 | 002 data.py, MODELED |
| R8 | Search time, edition | 3 minutes; 2023 edition, next 2028-01-01 | stated | S5, S0 |

Model values (1e-9 absolute unless marked):

| Id | Call | Result |
|---|---|---|
| M1 | `tour_strokes` | (150, fairway) 2.945; (175, fairway) 3.055; (150, recovery) 3.805; (450, tee) 4.20; (90, tee) 2.775 with `tee_fallback` true |
| M2 | `strokes(160, "fairway", b)` | 0: 3.18; 15: 3.657477 (1e-6); 25: 3.905766 (1e-6) |
| M3 | Red preset, Tour | line 3.06 / 4.06, lateral 3.19 / 4.19, sd 3.99 / 4.99; "Back-on-the-line: 1 + 3.06 = 4.06 strokes to hole out", "0.13 better than lateral drop" |
| M4 | Red preset, 15 | line 4.74, lateral 4.90, sd 5.82; gap "0.16 better than lateral drop" |
| M5 | Red preset, gap by baseline | tour 0.13, 0: 0.13, 5: 0.14, 10: 0.15, 15: 0.16, 20: 0.16, 25: 0.16 |
| M6 | Red, Tour, lateral in recovery | lateral 3.81 / 4.81 (3.805 rounds up); "0.75 better than lateral drop" |
| M7 | Red, Tour, back-on-the-line fairway 200 | both 4.19, tied; line first; "Tied with lateral drop" |
| M8 | Yellow preset, 15 | line 4.74, sd 5.82; "1.08 better than stroke and distance" |
| M9 | Unplayable preset, Tour | lateral 4.15, line 4.25, sd 4.96; "Lateral drop: 1 + 3.15 = 4.15 strokes to hole out" |
| M10 | Bunker preset, 15 | lateral_in 4.29, line_in 4.36, sd 4.48, line_out 5.46 |
| M11 | Lost preset | Tour: sd 5.07, "The only option"; with E-5 sd 5.07, e5 5.39, "0.32 better than E-5 fairway drop"; at 15 with E-5 sd 5.92, e5 6.12 |
| M12 | Metres | `yd_to_m(150)` 137, `yd_to_m(400)` 366, `m_to_yd(137)` 150 |
| M13 | `state_from_url("")` | red, e5 off, 15, yd, ref 150, the red preset spots |
| M14 | `state_from_url("s=lost&e=1&e5=250-rough&sd=430-tee")` | lost, e5 on, 15, ref 230, sd (430, tee), e5 (250, rough) |

## Model properties

- P1. `tour_strokes` returns each S11 row as printed and sits between its two neighbouring rows' values everywhere between them.
- P2. For every handicap, `strokes` rises with the handicap at a fixed distance and lie, and Tour is lowest.
- P3. `rank` returns each option once, sorted by printed total, ties in `options()` order, and `tied` true for the rows that share a printed total and false for the rest.
- P4. A row's `total_text` equals its penalty plus its `strokes_text`, to the cent.
- P5. `state_from_url` never raises on a string and always returns a state that `rank` accepts.
- P6. `ValueError` on each bad input above; no function mutates a constant.

## URL rules

| Key | Meaning | Default |
|---|---|---|
| `s` | situation | `red` |
| `e` | `1` turns E-5 on (used only for `lost`) | off |
| `h` | baseline: `tour` or `0`, `5`, `10`, `15`, `20`, `25` | `15` |
| `u` | `yd` or `m` | `yd` |
| `r` | reference distance, yd | the situation's preset |
| `sd`, `line`, `line_in`, `line_out`, `e5` | `<yd>-<lie>`, for example `line=175-fairway` | the preset spot |
| `lateral`, `lateral_in` | `<lie>` | the preset lie |

The query string is decoded the way `URLSearchParams` and Python's `parse_qsl` decode it: percent escapes decode and `+` is a space; the first of duplicate keys wins. After decoding, a distance is ASCII digits only (leading zeros allowed) inside 10 to 600. Any key missing or invalid falls back to its default on its own: a bad lie keeps the good distance, and the reverse. Then the spot rules apply: a lateral spot takes `r`; a back-on-the-line or E-5 spot nearer than `r` moves to `r`; a tee lie on any option but `sd` falls back to the preset lie; the in-bunker spots are sand. Keys for options the situation lacks are ignored. Switching situation in the page loads that situation's preset.

## JS port and parity

- `analysis/020-drop-options/export.py` writes `site/drop-options/tests/parity_fixture.json` with lists:
  - `tour_strokes`: `{args: {yd, lie}, result}` for every lie at every whole yard from 10 to 600 that the lie allows;
  - `strokes`: `{args: {yd, lie, baseline}, result}` for at least 300 calls across every baseline and lie;
  - `rank`: `{args: {situation, e5, baseline, ref_yd, spots}, result}` for every preset at every baseline, E-5 on and off for `lost`, plus at least 100 other cases, ties and half-up roundings included; `result` holds each row's `id`, `strokes_text`, `total_text`, `tied`, `tee_fallback`;
  - `headline`: `{args: {situation, e5, baseline, ref_yd, spots}, result}` for every `rank` case;
  - `metres`: `{fn, args, result}` for at least 30 calls each of `yd_to_m` and `m_to_yd`;
  - `url`: `{args: {qs}, result}` for at least 50 query strings: empty, each key alone, bad values (letters, decimals, negatives, out of range, empty, wrong lie for the option), a spot nearer than `r`, duplicate keys, percent escapes, `+`.
- `site/drop-options/tests/parity.mjs` replays the fixture against the page's JS (`site/drop-options/relief.js`) and exits non-zero on any number off by more than 1e-9 or any text, flag or key that differs. `tests/test_contract_parity.py` runs it and checks coverage.
- `export.py` also writes:
  - `results/published.json` with a `default` entry and a `scenarios` object keyed by case id: every number the page prints on its default screen and on each public scenario's URL state;
  - `results/tour_table.csv`: `yd`, `tee`, `fairway`, `rough`, `sand`, `recovery` (blank where S11 has no value), `source` (S11);
  - `results/tier_scale.csv`: `baseline`, `scale`, `offset`, `source` (the 002 path), `status` (MODELED);
  - `results/options.csv`: `situation`, `id`, `name`, `rule`, `penalty`, `relief_size` (club-lengths, or "teeing area" or "no limit back" in words), `source`.
- A number on the page with no row in `results/` or line in SOURCES.md fails the gate.

## The page

`site/drop-options/index.html`, unlisted (no nav link, no sitemap entry, no tools hub card) until the soak check.

Element ids the scenarios use: `answer` (situation chips, baseline, headline), `options` (the ranked rows and their inputs), `diagram`, `rules` (the rule card), `coach`, `sources`.

What the page must show:

- The headline as the one focal element: "Back-on-the-line: 1 + 3.74 = 4.74 strokes to hole out" with "0.16 better than lateral drop" under it at the default. Situation chips and the baseline sit above or beside it, quieter. Hero art smaller than the headline (playbook c6).
- The option rows, best first: name, rule number with its source link, penalty, distance (with unit) and lie, expected strokes, total. Two decimals in both number columns; the same left edge for every row (playbook, tool 014); a tied row says "tied". The handicap number carries MODELED beside it, Tour carries S11. A tee under 100 yd says it reads the fairway column.
- Inputs: the reference distance and each row's distance and lie, with steppers thumb sized on a phone; the baseline; units; E-5 for lost or out of bounds. The headline and the situation chips on the first phone screen, portrait and landscape.
- The relief diagram (decision 3): each relief area drawn and labeled in clear space, "no limit back" on back-on-the-line, "not nearer the hole" as the arc through the reference point, the red stakes' lateral area missing for yellow, the in-bunker areas inside a bunker outline and the outside option behind it, the E-5 corridor when on. The best option's area stands out.
- The rule card: each option in one plain sentence with its rule number and source, and the drop procedure (knee height, must come to rest in the relief area, S10).
- A coach card: compare spots, not penalties; the bunker's outside option costs a second stroke (S4); E-5 only where adopted and never in elite events (S6); in a penalty area you may play it as it lies for no penalty (S2).
- Sources and assumptions: tour values from PGA Tour shots 2003 to 2010 (S11); handicap values MODELED from 002, the same scale on every lie, no amateur table (G1); recovery stands in for trees and bushes (S12, G5); values between table rows MODELED; the 2023 Rules edition, next 2028 (S0); no data on which options golfers choose (G3).
- A share link with every input.

## Hard checks at the gate

Every check in the evaluator charter, plus: every number on the page traces to SOURCES.md or `results/`; the judge bar of 0.70 on `eval/drop-options/cases.json`; no claim that one option is the right ruling in a real round (the page models scores, the Rules decide what is legal); no file of a shipped tool changes.

## Holdout

A second set of reference values and browser scenarios lives in the evaluator's private repo. The builder does not see it. The gate reports it as pass or fail with a count.

## Notes for the conductor

- The focal element is the headline. Name it before building and keep the diagram and the hero art smaller (playbook, c6).
- Name the source beside each number: S11 beside Tour values, MODELED beside handicap values (playbook, tool 011 c7).
- One precision per column; rows share a left edge; the odd row (the 2-stroke option) gets a tint, not an inset (playbook, tool 014).
- Labels on the diagram get their own clear space; a scale note sits in its own strip under it (playbook, tools 008 and 016).
- Numbers with units and "1 + 3.74 = 4.74" stay on one line (`white-space: nowrap`) (playbook, tools 013 and 019).
- State the URL decoding rule in code the same way in Python and JS (lesson from 019).

## Amendment, 2026-12-22: any whole handicap from 0 to 30

The 0 to 30 range is standard on every tool. Values at the six old baselines do not change.

- `strokes` and `rank` take "tour" or any whole handicap in `HCP_RANGE`, (0, 30). `tier_scale(h)` returns `TIER_SCALE` at the fives up to 25, a straight line between, and `SCALE_30` = 4.126 / 3.33 = 1.239039 at 30 (G6 in SOURCES.md).
- `baseline_basis(b)`: "measured" for tour, "interpolated" for 0 to 25, "modeled" for 26 to 30.
- `h` in the URL takes "tour" or a whole number 0 to 30 with no leading zero. Anything else falls back to 15. `h=7` used to fall back.
- `BASELINES` stays the page's menu of seven buttons. `TIER_SCALE` keeps its six keys, so R7 still compares it with 002.
