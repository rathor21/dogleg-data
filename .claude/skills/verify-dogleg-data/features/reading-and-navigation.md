# Reading and getting around

A visitor lands on the home page, reads an analysis, moves on to its tool, and gets a way back from a bad link.

## Sub-features

- `nav-home` links each analysis and tool.
- `nav-tools` moves between tools.
- `nav-articles` opens every article without errors.
- `nav-signup` offers the percentages card by email.
- `nav-404` shows the branded not-found page.

## How to get to it (user POV)

- `/`, the articles `/ball-flight/`, `/augusta-12/`, `/tee-shot-distance/`, `/fairway-vs-rough/`, and `/about/` and `/cite/`.
- Any address that does not exist.

## Driving it with control.mjs

Preconditions: baseline.

- **Home board.** `$C open /`, `$C set --css '#hcp input' --value 20`. `$C expect --css '#board' --contains 'You, 20'` passes.
- **Home to tool to tool.** `$C click --css 'main a[href="augusta-12/tool.html"]'`, `$C expect --url /augusta-12/tool.html`. Then `$C click --css '.site-nav a[href="../tools/"]'`, `$C click --css 'main a[href="../tee-shot-distance/tool.html"]'` and `$C expect --css '#hcp input' --contains 20`, because the site remembers the handicap.
- **Tools page.** `$C open /tools/`. `$C read --css 'main h3 a'` prints 22 questions.
- **Article to tool.** The green button under the first chart asks the tool's question. `$C open /ball-flight/`, `$C click --role link --name 'Why does your ball curve?'`, `$C expect --url /ball-flight/tool.html`. The others: `/fairway-vs-rough/` has 'What is the fairway worth to you?', `/tee-shot-distance/` has 'How far do you need to hit it?', and `/augusta-12/` has "Where should you aim at Augusta's 12th?".
- **Article answer.** On each article `$C read --css '.answer'` prints the red number, its unit and up to three white tiles. `/fairway-vs-rough/` prints 17, `/tee-shot-distance/` 230, `/ball-flight/` 83%, and `/augusta-12/` 7 and 9.
- **Folds in an article.** `$C open '/ball-flight/#sources'` opens the Sources fold. `$C click --css '#method summary'` opens the full method.
- **Augusta chapters.** `$C open /augusta-12/`, scroll with `$C press --key PageDown`. The map beside the text changes its flag, aim and tiles at each step. `$C open '/augusta-12/?settled=1'` shows the hero with all five shots landed.
- **Chart numbers.** `node scripts/design/article-charts-check.mjs` compares every number the charts plot with its results file.
- **Every page.** For each path above: `$C open <path>` prints `HTTP 200`, and `$C events` prints no errors.
- **Bad link.** `$C open /nope` prints `HTTP 404`. `$C read --css main` includes `out of bounds`. `$C click --role link --name 'Go to the home page'` opens the home page: `$C expect --css h1 --contains 'Golf numbers for your handicap'` passes.
- **Signup form.** `$C open /`. `$C read --css '.signup button'` prints `Send me the card`. Stop there: a submit goes to the live mailing list. The driver blocks that host as a backstop.
- **Phone.** In a `--viewport phone` run, `$C open /`. `$C expect --css h1 --contains 'Golf numbers' --on-screen` passes.
- **Proof.** `$C shot --name home --full` and one `--full` shot of each article you changed.

## Gotchas

- `events` reports the 404 itself after `/nope`. It logs two entries, one `http` and one `console`. Both are expected.
- Images below the fold load late, so a `--full` screenshot can show gaps. Take a second one after scrolling with `$C press --key End`.
