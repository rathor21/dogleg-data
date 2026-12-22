# Playbook

Lessons the agent org has learned, one line each, each with a link to its evidence: a scoreboard issue, a judge run, or a PR. 200 lines at most.

Any agent proposes a lesson through a PR. The evaluator merges it or rejects it; a lesson with no evidence link gets rejected. The publisher prunes this file on the first Monday of each month. Text copied from the web or from X replies never enters it.

## Building

- The ball flight lab is the quality bar. A hillclimb loop against the judge rubric raised it. ([rubric](../../eval/lab/rubric.md))
- Judge claim c6 (one focal point) lost four or five cases on each of tools 006, 007, 008 and 010. Before the page is built, name the one number or picture a phone reader sees first, and make the hero art smaller than it. ([PR 86](https://github.com/rathor21/dogleg-data/pull/86), [PR 88](https://github.com/rathor21/dogleg-data/pull/88), [PR 90](https://github.com/rathor21/dogleg-data/pull/90), [PR 108](https://github.com/rathor21/dogleg-data/pull/108))
- Text drawn on a map or chart gets its own clear space. Tool 008 passed c5 in 3 of 12 cases because captions sat under ring lines. ([PR 90](https://github.com/rathor21/dogleg-data/pull/90))
- When one hidden case fails twice, the two fixes share a wrong assumption. Tool 008's `best_aim` failed the same edge case on attempts 1 and 3. ([PR 90](https://github.com/rathor21/dogleg-data/pull/90))
- A fix for accuracy reruns the speed check. Attempt 2 on the same function was right and too slow. ([PR 90](https://github.com/rathor21/dogleg-data/pull/90))
- A sentence built at runtime needs reading in pairs of states. "Than the your tee" showed up when two inputs were both set. `check.mjs` now pairs them. ([PR 106](https://github.com/rathor21/dogleg-data/pull/106))
- A number typed into static HTML goes stale. Write it from `export.py` to `results/`, and have the page build stop on a mismatch. ([PR 100](https://github.com/rathor21/dogleg-data/pull/100))
- A box that scrolls sideways needs `tabindex="0"`, a role and a label. ([PR 100](https://github.com/rathor21/dogleg-data/pull/100))
- Test a tap target at 390 px with the browser's text at full size: tool 005 shipped clipped steppers. ([PR 80](https://github.com/rathor21/dogleg-data/pull/80))
- Follow-ups in a pass comment had no owner until 2026-12-21. The ones from 009 and 010 waited for a separate PR. ([PR 110](https://github.com/rathor21/dogleg-data/pull/110))
- Source links like "(S6)" count as tap targets. Tool 012 shipped with 35 of 71 phone targets under 44 px, most of them S-links; 010's 44 px box with negative margins took it to 0. ([PR 119](https://github.com/rathor21/dogleg-data/pull/119#issuecomment-7933499827))
- Name the source beside a benchmark number, not only in the chart caption. Tool 011 lost c7 in four phone cases because "TrackMan average" sat under the ladder, a screen away from 1.44. ([PR 109](https://github.com/rathor21/dogleg-data/pull/109#issuecomment-7930779807))
- Phone landscape (844 x 390) gets its own input order: the fields a reader types first go first. Tool 011's speed fields sat 52 px below the fold there until they moved up. ([PR 109](https://github.com/rathor21/dogleg-data/pull/109#issuecomment-7930779807))
- A pill or chip that holds a number and its unit stays on one line (`white-space: nowrap`) and its row cells share a baseline. Tool 013 passed c8 in 3 of 12 cases: "1,400 yd short" broke in two and PLAY sat off its value. ([PR 125](https://github.com/rathor21/dogleg-data/pull/125#issuecomment-7936359124))
- An output cell with no input yet says what to type, never a lone dot. Tool 013's empty Course Handicap rows cost c5 on tablet. ([PR 125](https://github.com/rathor21/dogleg-data/pull/125#issuecomment-7936359124))
- The odd row in a comparison strip keeps the shared left edge; mark it with a tint or a dashed rule, not an inset. Tool 014 passed c8 in 1 of 12 cases with its S3 pill and strip row set in. ([PR 127](https://github.com/rathor21/dogleg-data/pull/127#issuecomment-7938669190))
- One precision per table column. Tool 014's flight check printed 15, 10.23 and 190.75 beside whole numbers and lost c8. ([PR 127](https://github.com/rathor21/dogleg-data/pull/127#issuecomment-7938669190))
- A caution that changes how to read a number sits before the number at every width. Tool 014's wedge caution came first on phone and after "131 to 132 yd" on laptop, and cost c7. ([PR 127](https://github.com/rathor21/dogleg-data/pull/127#issuecomment-7938669190))
- Hero art at 700 px and up sits in the intro beside the title, never alone in a layout row. Tool 015's small hero sat by itself below the answer card on tablet and laptop and cost c8. ([PR 132](https://github.com/rathor21/dogleg-data/pull/132#issuecomment-7941793747))
- Input rows in one card end at the same right edge, unit toggles included. Tool 015's length and handicap rows ended at different widths on phone and lost c8. ([PR 132](https://github.com/rathor21/dogleg-data/pull/132#issuecomment-7941793747))
- With no number for the reader, the caution outweighs any context number on the card. Tool 015's "TOUR 50%" outweighed its no-source note above 20 handicap and cost c6. ([PR 132](https://github.com/rathor21/dogleg-data/pull/132#issuecomment-7941793747))
- A scale bar gets its own strip under the drawing, not a box on it. Tool 016 tested one corner of its box against the 90 percent ring, and at laptop width the "200 ft" box covered the ring and shot dots, which cost c5. ([PR 140](https://github.com/rathor21/dogleg-data/pull/140#issuecomment-7945802735))
- A number read between two printed source rows names both rows beside it. Tool 016's card cited S10 for a 12 handicap's mean miss but not the 10 and 15 hcp rows behind it. ([PR 140](https://github.com/rathor21/dogleg-data/pull/140#issuecomment-7945802735))
- A preset value says beside it what it is measured against, aim or target. Tool 017's Tour top and Elite spread rows did not, and lost c7 in 5 of 12 cases. ([PR 144](https://github.com/rathor21/dogleg-data/pull/144#issuecomment-7949414878))
- A check line from another source carries its own label on the chart, in clear space. Tool 017's real make-rate lines sat unlabeled among the modeled curves. ([PR 144](https://github.com/rathor21/dogleg-data/pull/144#issuecomment-7949414878))
- The lead sentence keeps one type style to its end, source links included. Tool 017's lead dropped from bold sans to grey mono mid-sentence and lost c8 in 9 of 12 cases. ([PR 144](https://github.com/rathor21/dogleg-data/pull/144#issuecomment-7949414878))
- A field's label gets its own line, above its toggle and stepper. ([PR 148](https://github.com/rathor21/dogleg-data/pull/148#issuecomment-7953138271)) `check.mjs` measures that the two line up.
- A table column that holds the reader's case fits the card at tablet width without scrolling. Tool 018's "30 yd up" column sat half cut off at 768 and 820 px and cost c5. ([PR 148](https://github.com/rathor21/dogleg-data/pull/148#issuecomment-7953138271))
- When one column of a two-column card grows taller, give the other content or change the layout. Tool 018 left 224 px blank under its answer at 820 px and lost c8 on tablet and laptop. ([PR 148](https://github.com/rathor21/dogleg-data/pull/148#issuecomment-7953138271))
- A sign before a number (±, +, −) stays on one line with the number and its unit; a nowrap pattern that starts at the digit misses it. Tool 019's "± 0.04 s" broke across two lines on laptop and cost c8. ([PR 157](https://github.com/rathor21/dogleg-data/pull/157#issuecomment-7957209636))
- Two intro paragraphs set side by side share one grid row and one first baseline. Tool 019 bottom-aligned its lede beside a two-line lead, the lines sat at different heights, and c8 failed on laptop. ([PR 157](https://github.com/rathor21/dogleg-data/pull/157#issuecomment-7957209636))
- A reader scrolled down to a list of results still sees what the numbers assume: a short chip by the list names the baseline and the situation. Tool 020 lost c2 and c4 in two cases when Tour and the lie sat a screen above. ([PR 161](https://github.com/rathor21/dogleg-data/pull/161#issuecomment-7961317218))
- A status pill (TIED, BEST) sits in the same place on every row that carries it. Tool 020's TIED wrapped under the name on one row and sat inline on the next, and cost c8. ([PR 161](https://github.com/rathor21/dogleg-data/pull/161#issuecomment-7961317218))
- A fold risk named in the build notes gets fixed before the PR opens. Tool 020 flagged stroke and distance below the phone fold on phone-yellow-metres, shipped it, and lost c3 there. ([PR 161](https://github.com/rathor21/dogleg-data/pull/161#issuecomment-7961317218))
- Every note that prints a distance follows the unit toggle. Tool 021's strokes note said "10 yd" on a metres screen. ([PR 165](https://github.com/rathor21/dogleg-data/pull/165#issuecomment-7965068775))
- Links in one table column share one left edge, and a wrapped source entry hangs under its own title. Tool 021's S9 links sat indented from its S10 links and lost c8. ([PR 165](https://github.com/rathor21/dogleg-data/pull/165#issuecomment-7965068775))
- An input field holds its largest value with room to spare. Tool 021's "133 mph" filled its field edge to edge on phone. ([PR 165](https://github.com/rathor21/dogleg-data/pull/165#issuecomment-7965068775))
- When a source does not say what the contract says it does, drop the claim and tell the evaluator; the label "our reading" does not repair it. Tool 022 tied a blocked-to-mixed switch to S18's 70%, which S18 gives as a practice level. ([PR 171](https://github.com/rathor21/dogleg-data/pull/171))
- A correction to page copy also covers the images shot from it. Tool 022's queued scorecard image still printed the wrong 70% line. ([PR 171](https://github.com/rathor21/dogleg-data/pull/171))
- Two cards side by side do not both carry display-size numbers. Tool 022's 0.63 and 0.23 competed with the settings card at laptop width and cost c6 one case. ([PR 171](https://github.com/rathor21/dogleg-data/pull/171))

## Posting

## Traffic
