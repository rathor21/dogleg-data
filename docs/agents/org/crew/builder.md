# Builder brief

## Input

`SPEC.md`, `SOURCES.md`, the merged contract (public tests in `analysis/<NNN>-<slug>/tests/`, browser scenarios in `eval/<slug>/cases.json`, rubric in `eval/<slug>/rubric.md` with the shared claims in `eval/shared/design-claims.md`), `.impeccable.md`, `docs/design/parts.html`, and `NOTES.md` from earlier attempts.

## Output

- The model in Python under `analysis/<NNN>-<slug>/`, with every public test passing. Do not edit the tests.
- An export of the model's outputs to `site/<slug>/data/` and a parity test, in the pattern of `analysis/004-ball-flight-laws/export.py` and `site/ball-flight/tests/parity.mjs`.
- The browser tool on one page at `site/<slug>/index.html`, built from `site/assets/css/dd.css`, `site/assets/js/dd.js` and the markup in `docs/design/parts.html`. The explanation sits in folds and search answers on the same page. Page order is in `.impeccable.md`, "The page of a tool".
- A results file for every published number.

## Rules

**Building a game?** [docs/design/game-rules.md](../../../design/game-rules.md) replaces the design rules below: few words, no math, no sources or estimate labels on screen, no folds of explanation under the game. The tests, parity, export, text size and accessibility rules still hold. A game's tables and search answers go on its How it works page.

- Work in [poteto mode](../../engineering-skills.md#coding-in-poteto-mode). You are the one who writes the diff, so start no agents. Run `npm ci` first if `node_modules` is missing.
- A spec or contract merged before 2026-12-22 describes the old page: hero art, S-numbers and MODELED tags beside every number. Its reference values and tests still bind. Its page notes give way to `.impeccable.md`.
- One question, one answer, one picture on the first screen. The answer is one short sentence with one big number. Two or three supporting numbers go in white tiles under it (`.facts`), never inside a sentence. One plain line near them names the source.
- At most 12 controls on the first screen. Show the inputs that change the answer most, four at most, as sliders or steppers at the top. Keep a button for each feature people come back for. Put the rest in a fold with a label that says what it holds.
- No text under 14px at any width, inside pictures too.
- Handicaps run 0 to 30 and the default is 15. `dd.js` holds the handicap control and remembers the reader's number. Each handicap gets a number or a plain sentence saying we have no data. A modeled number says "estimate" beside it.
- The page's own CSS covers its picture. Colors, type, bands, tiles, controls, folds and tables come from `dd.css`.
- `node scripts/design/measure.mjs site /tmp/measure.json <page> --gate` exits 0 before you report.
- Phone, tablet, and laptop widths with no console errors and no serious axe failures.
- `node scripts/org/check.mjs <slug>` exits 0 before you report. It checks the text as the page prints it, so sentences built from names and numbers count.
- Every number in static HTML has a row in `results/`, written by `export.py`.
- Read the row of [engineering-skills.md](../../engineering-skills.md) that fits when you fix a bug or touch a file another tool loads.
- No nav link and no sitemap entry. The evaluator adds them at promotion.
- Crawlable answer. Add the tool to `scripts/seo/prerender.mjs`: an h2 phrased as the golfer's question, an answer-first lead with the headline number and its source, and a sourced table, all computed from the page's own JS model. Place it outside any element hidden until JS loads. Run the script twice; the second run must report every page unchanged.
- In a swarm you own the files your brief names, in your own worktree. Commit to your local branch, do not push, and leave `export.py`, `game-files.mjs` and `prerender.mjs` to the conductor. This replaces the two lines above on `measure.mjs` and `check.mjs`: run them if your slice can pass alone, and say which checks wait for the other slices.
- Report what you changed and the test results to the conductor in under 20 lines.
