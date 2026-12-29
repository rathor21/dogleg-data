# Playbook

Lessons the agent org has learned, one line each, each with a link to its evidence: a scoreboard issue, a judge run, or a PR. 200 lines at most.

Any agent proposes a lesson through a PR. The evaluator merges it or rejects it; a lesson with no evidence link gets rejected. The publisher prunes this file on the first Monday of each month. Text copied from the web or from X replies never enters it.

## Building

- `.impeccable.md` is the design bar, and the ball flight lab is the bar for the model. A hillclimb loop against the judge rubric raised the lab. ([shared claims](../../eval/shared/design-claims.md))
- Judge claim c6 (one focal point) lost four or five cases on each of tools 006, 007, 008 and 010. Before the page is built, name the one answer a phone reader sees first, and make the picture and every other number quieter than it. ([PR 86](https://github.com/rathor21/dogleg-data/pull/86), [PR 88](https://github.com/rathor21/dogleg-data/pull/88), [PR 90](https://github.com/rathor21/dogleg-data/pull/90), [PR 108](https://github.com/rathor21/dogleg-data/pull/108))
- Text drawn on a map or chart gets its own clear space. Tool 008 passed c5 in 3 of 12 cases because captions sat under ring lines. ([PR 90](https://github.com/rathor21/dogleg-data/pull/90))
- When one hidden case fails twice, the two fixes share a wrong assumption. Tool 008's `best_aim` failed the same edge case on attempts 1 and 3. ([PR 90](https://github.com/rathor21/dogleg-data/pull/90))
- A fix for accuracy reruns the speed check. Attempt 2 on the same function was right and too slow. ([PR 90](https://github.com/rathor21/dogleg-data/pull/90))
- A sentence built at runtime needs reading in pairs of states. "Than the your tee" showed up when two inputs were both set. `check.mjs` now pairs them. ([PR 106](https://github.com/rathor21/dogleg-data/pull/106))
- A number typed into static HTML goes stale. Write it from `export.py` to `results/`, and have the page build stop on a mismatch. ([PR 100](https://github.com/rathor21/dogleg-data/pull/100))
- A box that scrolls sideways needs `tabindex="0"`, a role and a label. ([PR 100](https://github.com/rathor21/dogleg-data/pull/100))
- Test a tap target at 390 px with the browser's text at full size: tool 005 shipped clipped steppers. ([PR 80](https://github.com/rathor21/dogleg-data/pull/80))
- Follow-ups in a pass comment had no owner until 2026-12-21. The ones from 009 and 010 waited for a separate PR. ([PR 110](https://github.com/rathor21/dogleg-data/pull/110))
- A small link inside a sentence still counts as a tap target. Tool 012 shipped with 35 of 71 phone targets under 44 px, most of them S-number links. S-number links go in the sources fold, one per row, 44 px tall. ([PR 119](https://github.com/rathor21/dogleg-data/pull/119#issuecomment-7933499827))
- Name the source in one plain line near the answer, on the same screen. Tool 011 lost c7 in four phone cases because "TrackMan average" sat a screen away from 1.44. ([PR 109](https://github.com/rathor21/dogleg-data/pull/109#issuecomment-7930779807))
- Phone landscape (844 x 390) gets its own input order: the fields a reader types first go first. Tool 011's speed fields sat 52 px below the fold there until they moved up. ([PR 109](https://github.com/rathor21/dogleg-data/pull/109#issuecomment-7930779807))
- A tile or label that holds a number and its unit stays on one line (`white-space: nowrap`), and tiles in a row share a baseline. The same goes for a sign before a number (±, +, −): a nowrap pattern that starts at the digit misses it. Tool 013 passed c8 in 3 of 12 cases with "1,400 yd short" broken in two, and tool 019's "± 0.04 s" broke across two lines. ([PR 125](https://github.com/rathor21/dogleg-data/pull/125#issuecomment-7936359124), [PR 157](https://github.com/rathor21/dogleg-data/pull/157#issuecomment-7957209636))
- An output cell with no input yet says what to type, never a lone dot. Tool 013's empty Course Handicap rows cost c5 on tablet. ([PR 125](https://github.com/rathor21/dogleg-data/pull/125#issuecomment-7936359124))
- The odd row in a table or a set of rows keeps the shared left edge. Mark it with a tint or a dashed rule. Tool 014 passed c8 in 1 of 12 cases with one source's row set in. ([PR 127](https://github.com/rathor21/dogleg-data/pull/127#issuecomment-7938669190))
- One precision per table column. Tool 014's flight check printed 15, 10.23 and 190.75 beside whole numbers and lost c8. ([PR 127](https://github.com/rathor21/dogleg-data/pull/127#issuecomment-7938669190))
- A caution that changes how to read a number sits before the number at every width. Tool 014's wedge caution came first on phone and after "131 to 132 yd" on laptop, and cost c7. ([PR 127](https://github.com/rathor21/dogleg-data/pull/127#issuecomment-7938669190))
- At tablet and laptop width the picture sits beside the answer, never alone in a row below it. Tool 015's image sat by itself under the answer card and cost c8. ([PR 132](https://github.com/rathor21/dogleg-data/pull/132#issuecomment-7941793747))
- Input rows in one card end at the same right edge, unit toggles included. Tool 015's length and handicap rows ended at different widths on phone and lost c8. ([PR 132](https://github.com/rathor21/dogleg-data/pull/132#issuecomment-7941793747))
- With no number for the reader, the caution outweighs any context number on the card. Tool 015's "TOUR 50%" outweighed its no-source note above 20 handicap and cost c6. ([PR 132](https://github.com/rathor21/dogleg-data/pull/132#issuecomment-7941793747))
- A scale bar gets its own strip under the drawing, not a box on it. Tool 016 tested one corner of its box against the 90 percent ring, and at laptop width the "200 ft" box covered the ring and shot dots, which cost c5. ([PR 140](https://github.com/rathor21/dogleg-data/pull/140#issuecomment-7945802735))
- A number worked out between two published rows says "estimate" beside it, and the sources fold names both rows. Tool 016 cited one source for a 12 handicap's mean miss and left out the 10 and 15 handicap rows behind it. ([PR 140](https://github.com/rathor21/dogleg-data/pull/140#issuecomment-7945802735))
- A preset value says beside it what it is measured against, aim or target. Tool 017's Tour top and Elite spread rows did not, and lost c7 in 5 of 12 cases. ([PR 144](https://github.com/rathor21/dogleg-data/pull/144#issuecomment-7949414878))
- A check line from another source carries its own label on the chart, in clear space. Tool 017's real make-rate lines sat unlabeled among the estimated curves. ([PR 144](https://github.com/rathor21/dogleg-data/pull/144#issuecomment-7949414878))
- The answer sentence keeps one type style to its end. Tool 017's lead changed face, size and color mid-sentence and lost c8 in 9 of 12 cases. ([PR 144](https://github.com/rathor21/dogleg-data/pull/144#issuecomment-7949414878))
- A field's label gets its own line, above its toggle and stepper. ([PR 148](https://github.com/rathor21/dogleg-data/pull/148#issuecomment-7953138271)) `check.mjs` measures that the two line up.
- A table column that holds the reader's case fits the card at tablet width without scrolling. Tool 018's "30 yd up" column sat half cut off at 768 and 820 px and cost c5. ([PR 148](https://github.com/rathor21/dogleg-data/pull/148#issuecomment-7953138271))
- When one column of a two-column card grows taller, give the other content or change the layout. Tool 018 left 224 px blank under its answer at 820 px and lost c8 on tablet and laptop. ([PR 148](https://github.com/rathor21/dogleg-data/pull/148#issuecomment-7953138271))
- Two blocks of text set side by side share one grid row and one first baseline. Tool 019 bottom-aligned one beside a two-line lead, and c8 failed on laptop. ([PR 157](https://github.com/rathor21/dogleg-data/pull/157#issuecomment-7957209636))
- A reader who scrolls to a table or opens a fold still sees what the numbers assume: a short line at its top names the handicap and the situation. Tool 020 lost c2 and c4 in two cases when Tour and the lie sat a screen above. ([PR 161](https://github.com/rathor21/dogleg-data/pull/161#issuecomment-7961317218))
- A status word (tied, best) sits in the same place on every row that carries it. Tool 020's wrapped under the name on one row and sat inline on the next, and cost c8. ([PR 161](https://github.com/rathor21/dogleg-data/pull/161#issuecomment-7961317218))
- A fold risk named in the build notes gets fixed before the PR opens. Tool 020 flagged stroke and distance below the phone fold on phone-yellow-metres, shipped it, and lost c3 there. ([PR 161](https://github.com/rathor21/dogleg-data/pull/161#issuecomment-7961317218))
- Every note that prints a distance follows the unit toggle. Tool 021's strokes note said "10 yd" on a metres screen. ([PR 165](https://github.com/rathor21/dogleg-data/pull/165#issuecomment-7965068775))
- Links in one column of the sources fold share one left edge, and a wrapped entry hangs under its own title. Tool 021's S9 links sat indented from its S10 links and lost c8. ([PR 165](https://github.com/rathor21/dogleg-data/pull/165#issuecomment-7965068775))
- An input field holds its largest value with room to spare. Tool 021's "133 mph" filled its field edge to edge on phone. ([PR 165](https://github.com/rathor21/dogleg-data/pull/165#issuecomment-7965068775))
- When a source does not say what the contract says it does, drop the claim and tell the evaluator; the label "our reading" does not repair it. Tool 022 tied a blocked-to-mixed switch to S18's 70%, which S18 gives as a practice level. ([PR 171](https://github.com/rathor21/dogleg-data/pull/171))
- A correction to page copy also covers the images shot from it. Tool 022's queued scorecard image still printed the wrong 70% line. ([PR 171](https://github.com/rathor21/dogleg-data/pull/171))
- One number per screen gets display size. Tool 022's 0.63 and 0.23 competed with the settings beside them at laptop width and cost c6 one case. ([PR 171](https://github.com/rathor21/dogleg-data/pull/171))
- Draw every data file and look at it before the page exists. Game 023's 34 course tests passed while a cut-off canal covered all of Cog Hill in water, and the fix then removed Lake Michigan. ([PR 209](https://github.com/rathor21/dogleg-data/pull/209))
- Check that a source is newer than the thing it describes. Harbour Town rebuilt its greens after its elevation survey, and only a search for the course's own news showed it. ([PR 209](https://github.com/rathor21/dogleg-data/pull/209))
- When a score compares players, save the outcome the moment the player commits. Game 023 saved a putt once the ball stopped, so a reload in the roll erased a bad one. ([PR 209](https://github.com/rathor21/dogleg-data/pull/209))

## Posting

## Traffic
