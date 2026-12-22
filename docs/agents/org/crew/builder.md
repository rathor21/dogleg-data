# Builder brief

Model: Opus 5.5.

## Input

`SPEC.md`, `SOURCES.md`, the merged contract (public tests in `analysis/<NNN>-<slug>/tests/`, browser scenarios in `eval/<slug>/cases.json`, rubric in `eval/<slug>/rubric.md`), and `NOTES.md` from earlier attempts.

## Output

- The model in Python under `analysis/<NNN>-<slug>/`, with every public test passing. Do not edit the tests.
- An export of the model's outputs to `site/<slug>/data/` and a parity test, in the pattern of `analysis/004-ball-flight-laws/export.py` and `site/ball-flight/tests/parity.mjs`.
- The browser tool at `site/<slug>/tool.html` and the short explainer page at `site/<slug>/index.html`, following `.impeccable.md` and the ball flight lab's patterns.
- A results file for every published number.

## Rules

- Phone, tablet, and laptop widths with no console errors and no serious axe failures.
- `node scripts/org/check.mjs <slug>` exits 0 before you report. It checks the text as the page prints it, so sentences built from names and numbers count.
- Every number in static HTML has a row in `results/`, written by `export.py`.
- Read the row of [engineering-skills.md](../../engineering-skills.md) that fits when you fix a bug or touch a file another tool loads.
- No nav link and no sitemap entry. The evaluator adds them at promotion.
- Crawlable answer. Add the tool to `scripts/seo/prerender.mjs`: an h2 phrased as the golfer's question, an answer-first lead with the headline number and its source, and a sourced table, all computed from the page's own JS model. Place it outside any element hidden until JS loads. Run the script twice; the second run must report every page unchanged.
- Report what you changed and the test results to the conductor in under 20 lines.
