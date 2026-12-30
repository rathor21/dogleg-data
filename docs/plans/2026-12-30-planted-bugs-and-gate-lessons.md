# What to copy from Lauren's agent setup

Date: 2026-12-30 · Status: proposal for Sunny. Nothing here changes the gate yet.

Source: [Lauren's post of 2026-12-29](https://x.com/poteto/status/2137749795133354178) and its ten slides. Their figures are self-reported: 4,654 commits and 67,223 agents in 7 days, with 1 revert. The post says the setup is "very light on skills and unstructured text" and has "a ton of mechanical enforcement". Judgment goes in short skill files. Anything a script can check goes in code.

## Where we stand

| Their practice | Ours | Verdict |
|---|---|---|
| Builders and reviewers are separate and blinded | The conductor builds. The evaluator writes the contract first, keeps a hidden test set and merges | Have it |
| One writer to `main` | Only the evaluator merges, one tool in flight | Have it |
| Planted bugs must be caught or the commit blocks | Nothing until today | Copy, first as a measurement |
| Mechanical rules live in code | Some do. The playbook holds 44 lessons as text | Copy |
| Every skill edit passes a blinded A/B test | Gate edits need before-and-after scores. Edits to `voice.md` and the crew briefs do not | Later |
| Two builders per task, no PRs, thousands of agents | One builder. PRs wake the evaluator and are our public record | Skip. It costs more usage and fixes no fault we have seen |

## Test: would our checks notice a planted bug?

`scripts/org/planted-bugs.py` changes one number or operator in a tool's model, runs that tool's checks, and lists what got through. It covers the 19 tools built since the agent org started.

| Run | Planted | Caught by tests or parity | Caught by `export.py` alone | Missed |
|---|---|---|---|---|
| `--each 8 --seed 20261230` | 296 | 261 | 7 | 28 |
| `--each 4 --seed 1` | 148 | 129 | 1 | 18 |
| `--each 4 --seed 2` | 148 | 128 | 4 | 16 |

The three runs caught 88% to 91%. Limits on that number:

- A missed bug is not always a fault. Some change a rounding guard or an error message and no answer moves.
- Browser bugs met the parity test only. The page checks, the judge and the hidden tests did not run, and they might have caught more.
- Nine Greens got browser bugs only, since its pytest suite takes about 20 seconds a run.

## Proposals, in order

1. **Run `export.py` in `check.mjs` and fail when `results/` changes.** The evaluator does this by hand in many gate comments, but neither its charter nor `check.mjs` asks for it. It was the only check that caught 12 of the 592 planted bugs. `export.py` for make-putt already writes different files in a cloud container than the ones on main, so compare with a tolerance.
2. **Test `missSide` in Nine Greens on putts that run in every direction.** The parity test only rolls putts along one axis. A planted bug in `site/nine-greens/view.js` line 104 passed parity and gave the wrong low or high call on 136 of 288 simulated misses. The live code is right today. The test would not notice if it broke.
3. **Add 1024 x 768, 1280 x 720 and 1366 x 768 to the check.** PR 210 and PR 211 failed on the same missing slope arrows at these sizes. The playbook says to look by hand. Our own rule says a lesson that happens twice becomes a check. A script also needs a rule for "the arrows are drawn", since the page showed no error.
4. **Run the planted-bug script once a month** and read the misses. Do not block merges on it until someone has sorted harmless misses from real ones.

Items 1 and 3 are gate edits, so each needs its own PR with before-and-after evidence.

## The limit of all this

Every tool scored 0.79 or higher against a bar of 0.70, and Sunny still rejected the look on 2026-12-22 ([ADR 0005](../adr/0005-scoreboard-design.md)). The rubric had asked for every input on one screen, and the agents delivered it. A stricter gate would have enforced the wrong rule harder. Someone has to look at the pages and correct the rubric.
