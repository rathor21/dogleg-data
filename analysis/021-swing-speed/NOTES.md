# 021 swing speed gain calculator: build notes

## Spec run (conductor, 2026-12-22 ~17:55 UTC)
- #154 `stage:spec`, branch `tool/021-swing-speed` from main 0d3d378. Backlog order in Org state put #154 at the top once 020 went to `stage:unlisted`.
- Researcher (Sonnet, no add_repo held): SOURCES.md S1 to S24, G1 to G7. usga.org refused every PDF (403), so S6 (2.84 yd per mph) stays UNVERIFIED; R&A copies on assets.randa.org loaded (S11, S13, S16, S17). No fetched page held instructions aimed at an AI.
- Key finding: vendor yards-per-mph figures are ceilings (S1, S3); the 004 model gives about 3.1 carry and 2.1 total per mph at 93 to 95 mph (S8, MODELED). Score value from R&A/USGA R56: 0.0070 strokes per yard per hole, amateur (S16). Training: pooled controlled +2.3 mph, low certainty (S20).
- SPEC.md with five open questions for the contract: yards per mph (model or range), carry or total, strokes by handicap, default gain, S6 on or off the page.
- Focal element proposed: "+5 mph: about 10 yd longer, worth about 1.0 stroke a round".
- `check.mjs --queue`: pass, 77 entries. No page yet.
- Next: evaluator writes the contract.

## Contract (evaluator, 2026-12-22 ~19:05 UTC)
- CONTRACT.md: the five open questions decided (004 model total in the headline with the published range beside it; total, not carry; one amateur strokes figure, Tour line from 110 mph; default gain 5; S6 off the page), plus range 75 to 125 mph (the 004 roll cap sets total below 75), whole mph, gain in club mph, printed values first.
- Public tests: `tests/test_contract_speed.py` (constants, R1 to R8, M1 to M11, P1 to P6, URL rules) and `tests/test_contract_parity.py` (fixture coverage, `results/` files). They fail until `speed.py`, `export.py` and the page exist.
- Browser scenarios `eval/swing-speed/cases.json` (12: four phone, one phone landscape, four tablet, three laptop), rubric and judge prompt in `eval/swing-speed/`.
- Holdout written in the evaluator's private repo. Next: the conductor builds.

## Build attempt 1 (builder, 2026-12-22)
- Built `speed.py` (contract interface; reads 004's `presets` and `flight` read only; adds `ball_range`, `smash_text`, `url_from_state`), `export.py` (`site/swing-speed/table.js` with the 004 carry and total at 75 to 140 mph, the parity fixture, `results/published.json` with default, every scenario and the prerender `answers`, `speed_table.csv`, `ladder.csv`, `strokes.csv`), and `site/swing-speed/`: `index.html`, `speed.js` (port, model through `table.js`), `view.js` (every model text; mirrored by `page_view` in export.py), `app.js`, `swing.css`, `tests/parity.mjs`.
- URL decoding as in 020: Python splits on `&`, `+` to space, `unquote` (UTF-8, replace); JS `URLSearchParams`; first key wins. A digit string over 1,000,000 for a ball speed falls back before the division (Python would overflow on a 400-digit `v`).
- Focal element: `#headline`, "+5 mph: about 10 yd longer, worth about 1.0 stroke a round", in one serif style; the source chips sit on the line under it (10 yd: MODELED; 1.0 stroke: S16), so the sentence keeps one type style (playbook, tool 017). Inputs above it on phone and tablet, beside it on laptop and phone landscape. Hero slot `#hero` empty and hidden until the artist adds `has-art`.
- Builder's call, ball speed out of range: the typed value stays in the field, marked, with "300 mph ball speed is 208 mph club speed at smash 1.44, outside 75 to 125 mph. Type a ball speed from 108 to 180 mph."; the answer and the URL keep the last valid state. The steppers stop at the ball range for the smash; a smash step that would push the typed ball speed out of range is disabled.
- Gain presets: "2 mph / trials, S20", "5 mph", "10 mph", plus a stepper for any gain 1 to 15. Kind toggle reads Club and Ball on phone ("Club speed" clipped at 390 px).
- Ladder: S9 and S10 rows with the reader's now and after rows placed by club speed, source beside each value; women rows tinted denim, Tour rows paper, reader rows clay, with a legend. A group tag before each label repeated the label's first word and failed check.mjs's doubled-word rule; first wrong step: the tag restated the label. Removed the tag; the label, tint and legend tell the groups apart.
- Prerender: `swingSpeed()` in `scripts/seo/prerender.mjs`, after `</main>`; lead from the default view, table of +5 mph at each ladder speed, checked against `published.json` "answers". Second run: every page unchanged.
- Self-check (my puppeteer script, every cases.json scenario at its viewport): headline top/bottom 529/625 px of 844 on phone default and 2 mph, 553/650 on phone ball speed, 115/203 of 390 on phone landscape (speed input bottom 158), 558/644 of 1180 on tablet 112 mph, 278/367 of 900 on laptop. No sideways scroll anywhere; no tap target under 44 px at 390 px; no console errors.
- Results: pytest 84 passed; parity OK (max deviation 0); `node scripts/org/check.mjs swing-speed --queue` exit 0:
  `PASS post queue, 77 entries` / `PASS swing-speed: parity (parity OK (max deviation 0.00e+0))` / `PASS swing-speed: tests (84 passed)` / `PASS swing-speed/ in 23 states`.
- Open risks: the headline sits at 529 px on a 844 px phone, below four input rows; it is the largest type on screen, but the judge may weigh the input block (c6). The rule of thumb card prints vendor figures in yards in metres mode (the sources state yards). Tap targets and fold were measured with my script, not the gate's.
