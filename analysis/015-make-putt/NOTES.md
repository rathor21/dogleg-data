# 015 build notes: make-putt odds

Conductor notes, newest last. 150 lines at most; older attempts trimmed to one line.

## 2026-12-22 spec run (conductor, 05:41 UTC, on the merge of #127)
- Picked #117: #127 (014) merged as f1ad012 and #116 moved to `stage:unlisted`, so no tool in flight. No revert or live-check issue, `stuck` empty, no demand study open. Org state's backlog order named only #98, now shipped, so I took the stronger open `tool-idea`: #117 over #118 (both medium demand; #117 has a primary Tour model and a data owner's handicap bands, and the stronger teaching use; #118's yardage odds have no source).
- Overlap check: 007 ranks stroke categories, 012 covers putt speed and lists make probability out of scope. No shipped tool answers make odds at a distance.
- Researcher (Sonnet), no add_repo held, wrote SOURCES.md S1 to S14. No page held instructions. HTTP 403: MyGolfSpy (two pages), GolfWRX, Golf Digest putting chart, USGA definitions (two); one R&A 404.
- Best inputs: S1 Broadie Appendix A (form and Tour parameters), S2 PGA Tour 2026 bands (check), S6 Arccos 0 to 20 hcp bands (fit). S8/S9 Shot Scope disagree with S6 and stay out of the fit.
- My check of A1 with sd fixed at 0.057, band-mean fit to S6: sa 2.26 / 2.60 / 2.98 / 3.57 / 3.94 deg for 0 / 5 / 10 / 15 / 20 hcp, RMS 1.0 to 3.7 points. 8 ft: Tour 50.4, 15 hcp 22.7, 20 hcp 20.7 percent.
- SPEC.md written; six open questions for the contract. Expected putts out of v1 (S1's three-putt parameters unpublished).
- Next: evaluator writes CONTRACT.md. Then builder, artist, writer, search specialist.

## 2026-12-22 build (builder, Opus 5.5)
- makeputt.py per the contract: the fit runs bisection on the slope of the squared error (60 steps inside SA_BOUNDS), so Python and JS land on the same sa to 1e-14. 49 tests pass.
- makeputt.js: erfc from a positive-term series below 2.5 and Lentz's continued fraction above; within 8e-16 of math.erfc from -10 to 10. Parity max deviation 5.7e-14.
- Focal number: the reader's handicap make percent, whole, Fraunces 900 in clay, after a MODELED caution and before the inputs at phone width; Tour beside it, smaller. Hidden until a guess or Show me.
- Build bug, first wrong step: the handicap stepper sat in a column flex box, so its 11rem flex-basis set its height. Fixed with `.fld > .step{flex:none}`.
- `node scripts/org/check.mjs make-putt --queue`: exit 0 (tests, parity, 15 page states, post queue). Prerender second run: every page unchanged. Hero slot empty for the artist.

## Artist, 2026-12-22
- Opus 5.5, no add_repo held. `gemini-3-pro-image` (generateContent, IMAGE only, aspectRatio 21:9, 1584x672), 1 generation kept; no text part returned.
- Prompt v1: 010's house-style preamble (through "Never use green or yellow."), then "A wide horizontal retro travel-poster illustration, like a 1970s screen print, of a quiet putting green seen from a low side angle near ground level. In the right half, a round dark ink cup cut into the putting surface with a slim ink flagstick standing in it, carrying a small plain clay pennant with no letters. A few feet to the left of the cup, a single cream golf ball with simple dimples rests on the surface. No putter, no club. The putting surface is a broad flat oval in muted cool dusty saddle tan with a lighter greyish tan collar ring around it, never green, with no gold, ochre, mustard or yellow cast. Beyond the green, low ink tree silhouettes, layered faded denim hills, a low clay sun and a calm cream sky. Calm, sparse, lots of empty space, big flat shapes, clean edges. The artwork bleeds off all four edges of the canvas with no cream margin, no border, no vignette, no strip at any edge. No text, letters, numbers, logos, frame, people or hands."
- No crop: the art bleeds on all four edges (left, right and bottom are turf; top is sky). Art: `site/make-putt/art/hero-1376.webp` (22 KB, 1376x584), `hero-720.webp` (10 KB, 720x305), webp q82.
- Pixel check (as 014: hue 75 to 170, sat over 0.12, value over 0.25): 0 px; yellow (hue 45 to 75, sat over 0.30): 0 px. Putting surface is saddle tan with a grey-tan collar.
- Wired: `#hero` gets "has-art" and the img (sizes 132px at 700 px and up), plus og:image and twitter:image (builder's slot). twitter:card left as "summary" for the search specialist (014 uses summary_large_image).
- Fit (builder's CSS unchanged, after Show me): 390x844 and 844x390 no hero; 768x1024 hero 124x56 at y 541 vs "23%" 128x64 (64 px type) at y 269; 1280x800 and 1280x1024 hero 124x56 at y 704 vs "23%" 133x67. No console errors, no sideways scroll.
- `node scripts/org/check.mjs make-putt --queue`: exit 0 (49 tests, parity 5.68e-14, 15 page states, queue 47 entries).

## Writer, 2026-12-22
- No add_repo held. `sepia` refactor on page prose: lede, drill ctx, finish-window line, source notes, three-putt note; "Tour only" became "Tour alone" (view.js, export.py, regenerated; parity OK). No number, id or model changed.
- Queue 015-01 to 015-05 (`after: stage:live`, 015-05 carries the one link), screenshots in launch/015-social/. No LinkedIn draft: not live, no milestone.

## Search specialist, 2026-12-22
- Head: title, description, og and twitter tags (summary_large_image, hero-1376.webp), JSON-LD WebApplication + WebPage with image (no FAQ), as 014. `site/llms.txt` line added with the build. No add_repo held.
- No sitemap, nav, hub, home or inbound link edit: the page stays unlisted until the soak check.
- Sitemap at promotion: `<url><loc>https://doglegdata.com/make-putt/</loc><lastmod>(promotion date)</lastmod><priority>0.9</priority></url>`
- Inbound links at promotion (site/ball-flight/ gets none: read only):
  - `site/putting-speed/index.html`, "What it leaves out" list, append to the "No best roll-past, no make odds." item: ` For make odds by distance and handicap, see the <a href="/make-putt/">make-putt odds</a>.`
  - `site/tools/index.html`, new item after the newest "Tool N&ordm;" item: `<li><span class="kicker">Tool N&ordm; 015</span><h2><a href="../make-putt/">Make-putt odds</a></h2><p class="q">What percentage of putts should I make?</p><p>Set the putt length and your handicap, guess, then see your modeled make percent beside the Tour figure.</p></li>`
  - `site/index.html`, new first tool card, same markup as the other tool cards: thumb `make-putt/art/hero-720.webp` (1376x584, alt as on the page), kicker "Tool N&ordm; 015", h3 "What Percentage of Putts Should You Make?", dek "Set a length and handicap, guess, then see the make percent. Handicap figures are modeled.", button "Open the make-putt odds" to `make-putt/`.

## Build run (conductor, 2026-12-22 06:47 to 07:12 UTC, on the merge of #129), attempt 1
- Builder (Opus, no add_repo held): 7f06396 model/export/results, b5912a5 page/parity/prerender. Focal number: the reader's handicap make percent, big serif, first in the answer card on phone; Tour beside it, smaller; hidden until a guess or "Show me" (decision 6).
- Artist (Opus): cc21061. Writer (Sonnet): db2d4d8, posts 015-01 to 015-05 (all after stage:live, link on 015-05), no LinkedIn draft. Search specialist (Sonnet): 2fcffc9. None held add_repo.
- Check: `check.mjs make-putt --queue` exit 0 on 2fcffc9: 49 tests, parity max dev 5.68e-14, 15 page states, queue 52 entries. Prerender second run: every page unchanged.
- Not run: the judge, the holdout (evaluator's gate).
- Next: evaluator gate on the build PR. On a fail, raise the lowest-scoring rubric claims first; open risk is c1/c3 on the first-visit phone case (answer hidden until guess).

## 2026-12-22, handicaps 21 to 30

- 21 to 30 now return an estimate, labeled so. From 8 ft: 17.5% at 25 and 16.8% at 30 (20.7% at 20, unchanged). Method and backtest in CONTRACT.md, amendment. Sources S15 and S16.
- The 25 to 30 step is small because S15 and S16 are two tables that disagree at 20. Treat 30 as low confidence.
- `eval/make-putt/cases.json`: the `d=8&h=25&v=1` case now expects a labeled estimate (18%), and `d=20&h=28&v=1` covers the state with no data.
- `results/curves.csv` and `fit.csv` keep the committed digits at 0 to 20. A re-export on a Mac moves them in the last bits, and tool 017 checks its copy of curves.csv for exact equality.

## 2026-12-23, guess line (#186)

- First wrong step: `guessText()` in `words.js` returned two shapes, a sentence with no number and an HTML pair for the facts list with one. `app.js` set the pair as text, so readers saw `50%,your guess,<br>27 points high`. The coach drill's step 4 used the same pair and printed stray commas.
- Fix: `guessText()` is always a plain sentence; `guessFact()` is the HTML pair for the answer card. The card reads as before.
- `check.mjs` now fails a page that prints an HTML tag as text (`prose.mjs`). Main at 9da0fbb fails it on make-putt in 2 of 16 states.
- `node scripts/org/check.mjs make-putt --queue`: exit 0 (51 tests, parity 7.11e-14, 16 page states, queue 87 entries). `measure.mjs make-putt/ --gate`: exit 0.

## Inbound link (conductor, 2026-12-23)
- Added the link from `putting-speed/` ("What it leaves out"). `check.mjs putting-speed`: exit 0.

## Why the export differs by machine (2026-12-30)

- In a cloud container `export.py` wrote `curves.csv`, `published.json` and the parity fixture with other last digits than main, up to 1.4e-14 of a value.
- Cause: `math.erfc` in `_phi`. The C libraries of Linux and macOS round it one unit apart. Moving only the `erfc` results by one unit gives main's digits on all 24 of the 58 `p1` rows that differ. Doing the same to `atan` gives 2 of 24.
- Main holds both. The files of f28813d match the container digit for digit. 18db433 exported again on a Mac and kept the old digits for handicaps 0 to 20 in the two CSV files only.
- Python 3.11 moves more digits, `fit.csv` included, because `sum()` rounds in another way from 3.12 on.
- No printed number changes. `check.mjs` now runs the export and compares within 1e-9 (`scripts/org/drift.mjs`), so nobody needs to keep old digits by hand for it.
