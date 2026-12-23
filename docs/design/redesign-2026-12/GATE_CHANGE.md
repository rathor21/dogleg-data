# Gate change for the redesign, for Sunny to approve

The evaluator's charter says a gate edit needs before-and-after judge scores and a comment on the Gate changelog issue. Nobody has posted this comment. Sunny approves it with the launch merge, and the evaluator posts it then.

The judge has scored every redesigned tool that has a suite, one run each on the same judge model. The first three were also scored live on their old rubrics. The other old pages were not, so their left column is blank. Small layout fixes followed the last run on most tools. Augusta 12, tee shot distance and fairway vs. rough have no suite, and the main session reviewed them by eye.

## Comment to post

**Gate edit: judge claims, one hard check and the evaluator's charter now match the new design (ADR 0005)**

Why: the old rubrics failed a screen when a number, input or source tag was missing from it. Agents answered by putting everything on one screen. Tools reached 61 controls, and 45% to 91% of their laptop text was under 14 px.

What changed:

1. The wording all 19 rubrics shared moved to `eval/shared/design-claims.md`. Each `rubric.md` keeps what is specific to its tool. Claim ids c1 to c8 and the output format did not change, so `eval/lab/merge.mjs` reads both.
2. A screen passes when it shows the answer with its unit, one plain source line and the inputs that matter. A number, input or note marked "one tap away" in a case's focus cannot fail a claim by being off the screen.
3. "Modeled" became "estimate or modeled". S-numbers count in the sources fold only.
4. c6 now fails a screen that controls, notes or source tags crowd. c8 now fails a cream page, clay orange, monospaced text, wide-spaced all-caps labels and a second red item that competes with the answer.
5. Focus text changed in 147 of the cases. No scenario, URL state, viewport, id or action changed.
6. `scrollTo` in `eval/lab/run.mjs` opens the fold that holds its target, so a case about the sources still shows them. It changes nothing on a page without folds.
7. New hard checks: `node scripts/design/measure.mjs site <out> <page> --gate` exits 0, handicaps 0, 15 and 30 each print a number or a plain sentence, and the evaluator opens each fold to confirm the numbers marked "one tap away" are there.

8. After reviewing the pilots, Sunny asked for the supporting numbers to stand out and for carry to be red beside the curve in the ball flight lab. So up to three white tiles may sit under the answer (c6), and a rubric may name two red answer tiles (c6 and c8). The three pilots are scored again on this wording.

9. Two tools lead with a different number. Putting speed leads with the length of a flat putt to hit it like, and putt start line opens on a miss. Their rubrics and the first-screen focus lines changed to match. The scenario and address of each case did not.

What got easier: c2, c3, c4 and c7, for anything kept in a fold. c6 and c8, for a second red tile a rubric names. What got harder: c1, c6, c8 and the new hard checks. The threshold stays above 0.70.

Scores from before and after are on different claims, so a difference between them is not a gain or a loss. One judge run each:

| Tool | Old page, old rubric | New page, new rubric |
|---|---|---|
| Strokes benchmark | 0.823 | 0.969 with the white tiles (0.906, then 0.948 before them) |
| Ball flight lab | 0.571 | 0.896 with carry in red and four sliders (0.633, a fail, then 0.888 before them) |
| Make-putt odds | 0.906 | 0.952 with the white tiles (0.894, then 0.952 before them) |
| Putting speed | | 0.813 |
| Putt start line | | 0.813 |
| Aim sandbox | | 0.875 (first try 0.750) |
| Club gapping | | 0.909 |
| Uphill yardage | | 0.938 |
| Range ball | | 0.854 |
| Hole-in-one | | 0.875 |
| Drop options | | 0.948 |
| Practice shuffler | | 0.971 |
| Swing tempo | | 0.823 |
| Swing speed | | 0.948 |
| Smash factor | | 0.948 |
| Tee height | | 0.854 |
| Weather carry | | 0.920 |
| Shots received | | 0.875 |
| Tee picker | | 0.906 |

Holdout: the private scenarios were written against the old pages. The evaluator checks them against the new claims before the first gate run.
