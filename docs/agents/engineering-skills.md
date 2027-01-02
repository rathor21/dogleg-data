# Engineering skills: which one at which moment

[writing-skills.md](writing-skills.md) covers prose. This page covers building, judging and learning. The skills are [pstack](pstack/README.md)'s, vendored in `docs/agents/pstack/skills/`. Read `docs/agents/pstack/skills/<name>/SKILL.md` when its moment arrives, and not before: each one costs context.

| Moment | Who | Read | What it changes here |
|---|---|---|---|
| Any coding | everyone | `poteto-mode` | See [Coding in poteto mode](#coding-in-poteto-mode). |
| Work that splits, or a hard part worth several attempts | everyone | `swarm` | See [Swarms](#swarms). |
| Before any PR goes to the gate | conductor | `principle-prove-it-works` | Run `node scripts/org/check.mjs <slug> --queue` and paste its output in `NOTES.md`. A check that did not run is not a pass. |
| A bug, a failed test, a failed gate check | builder | `principle-fix-root-causes` | Name the first wrong step in `NOTES.md`, then fix that step in every place that has it. |
| The same gate check fails twice on one tool | conductor, builder | `principle-attack-the-premise` | Write the premise both fixes shared, and the test that could prove it false, before attempt three. |
| A change to a file another page or tool loads (`site/ball-flight/flight.js`, `site/assets/`, a model another package imports) | builder | `blast-radius` | Name the one fact that makes it safe. Prove it with `node scripts/org/check.mjs --models` and one page of each tool that loads the file. |
| Writing a contract or its tests | evaluator | `principle-test-behavior-not-implementation` | Every test must fail when the behavior breaks and survive a rewrite of the internals. |
| Reporting a speed, a judge score or a visit count | evaluator, publisher | `principle-explain-the-number`; for a speed, `benchmark-checklist` | Give the run count and the spread. One judge run is one run: say so, and claim no gain from a change smaller than 0.05. |
| Changing `scripts/org/` or `relay/` | whoever changes it | `principle-make-operations-idempotent` | Two runs at once, or a crash at any step, must leave the same end state. |
| A tool passes its gate | conductor | `reflect` | At most three lessons go to the [playbook](playbook.md), each with an evidence link, in the next PR. |
| A playbook lesson happens a second time | conductor | `principle-encode-lessons-in-structure`, `correct` | Turn the lesson into a check in `scripts/org/`, show that it fails on the past mistake, and delete the lesson. |

**Before any change to a game**, whoever makes it reads [game-rules.md](../design/game-rules.md). It decides what is on the screen.

## Coding in poteto mode

Sunny's order, 2027-01-02. Every change to code, tests, scripts, or a page's markup and styles is made in poteto mode, by every agent, by its crew, and in any other session on this repo. A change to words, data files, posts or docs alone does not need it, and neither does running the gate.

1. Before the first edit, read [the adapter](pstack/docs/harness/claude-code.md) and [poteto-mode](pstack/skills/poteto-mode/SKILL.md). Read them by path: the Skill tool refuses both `poteto-mode` and `swarm`.
2. Open the playbook that fits in `pstack/skills/poteto-mode/playbooks/`: Feature, Bug fix, Refactoring, Perf issue, Visual parity or another. Put its steps on your list.
3. Read a principle's file before you apply it, and name in `NOTES.md` or the PR which one shaped a decision.
4. Start every agent that codes as `general-purpose` with a first line of `Read <absolute path>/docs/agents/pstack/skills/poteto-mode/worker.md before anything else.` Then `SKILL.md` beside it, the two paragraphs in `CLAUDE.md` under "How we work", its crew brief, the goal, the task, and every check it has to pass. `worker.md` holds an agent to the checks in its brief and no others, so a check you leave out does not run.

Where poteto mode and this repo differ, this repo wins:

| poteto mode says | Here |
|---|---|
| Act without asking, use any tool | Inside your charter. It opens no new right to merge, post, deploy or message anyone |
| Delegate the code | The conductor leads and the builder writes. A builder writes its own diff and starts no agent |
| One feature goes to one owner, who fans out (Feature) | The conductor is that owner and launches the swarm itself |
| Keep a kickoff to the goal and the task | Add every check the agent has to pass |
| Unattended work goes to `figure-it-out` | Every run here is unattended. Use it only when no playbook fits |
| The failing test lands before the fix (Bug fix) | The builder adds a new test for the bug. It never edits the contract's own tests |
| Rebase into small commits | Before the first push only. Never force-push |
| Its PR title and headings | Use them where the charter names none |
| `gh pr create`, `gh pr view` | `gh api`, as in [the org rules](org/README.md#rules-for-every-agent) |
| Its models | The [Models](org/README.md#models) table names the model. Effort is `xhigh` for an agent that writes code and `high` for the rest. A Gemini seat runs on the session's model, since Gemini is for images only |
| `control-ui` | `.claude/skills/verify-dogleg-data/` and the page's own checks |
| `/deslop`, `no-comments` | Read your own diff once for dead code and needless lines. Comments follow the file you are in: the header of a script is its manual |
| `unslop`, `technical-writing` | [writing-skills.md](writing-skills.md) |
| `show-me-your-work` | `NOTES.md` |

## Swarms

All four agents may run [swarm](pstack/skills/swarm/SKILL.md) (Sunny, 2027-01-02). `arena` and `interrogate` start agents the same way, so these rules cover all three. Sunny took the limits on usage and on the number of helpers off the same day: this game is the top priority, so run at full speed and waste nothing.

1. **When.** The work splits into slices that share no file, or a hard part deserves several attempts side by side. For a small fix one builder is faster.
2. **Size.** As many workers as there are slices that stand alone. There is no cap. Each worker has a question or a piece of work whose result changes what you do next, and nobody does a slice twice unless you are racing attempts on purpose. Workers start no agents of their own, so one agent knows who does what and joins it.
3. **Usage.** No budget. Run `node scripts/org/usage.mjs` before each launch. It stops only at the plan's own limit or on paid overage, and then you launch nothing. Commit and push finished slices as you go, since the plan's limit can end a run without warning.
4. **Time.** A conductor's claim on the run lasts 90 minutes, and then a second conductor may start. Launch no swarm after minute 45. At minute 75 stop the workers, push the joined work that passes, and hand off. Leave time to join: the full Nine Greens checks alone take about 30 minutes.
5. **Room.** A worker that writes gets its own worktree and its own local branch, and runs `npm ci` there. Name in its brief the files it owns and the functions and data that pass between slices. It commits to its branch and does not push. If it needs a file outside its slice, it reports that and stops.
6. **Joining.** The agent that launched the swarm merges the branches, reads the whole diff, runs the generators (`export.py`, `game-files.mjs`, `prerender.mjs`) and then every check on the joined branch. A worker's own pass does not count as the pass.
7. **What a worker may not do.** Merge a PR, post, deploy, or read or ask for a repo its brief does not name. Holdout content never goes into a brief outside the evaluator's own session.
8. **The gate stays as it is.** The evaluator may split checks across workers. The judge is still one judge and one run, so scores compare with the old ones.
9. **Record** in the ledger line how many workers ran, and in `NOTES.md` how long it took and what had to be done again. The publisher weighs that in "What should we stop?".

## Rules that override every skill

1. A skill never widens a charter. The gate and "only the evaluator merges" stand.
2. Fan out by the rules in [Swarms](#swarms). A few helpers on separate slices need no swarm: run them side by side.
3. Never wait for approval. Nobody is there to give it. Where `reflect` waits for a yes, open a PR: the evaluator is the reviewer.
4. A step that names a skill we did not vendor is skipped, or done as the table above says.
5. Cursor tool names map through [claude-code.md](pstack/docs/harness/claude-code.md).

## What we left out

| pstack skill | Why |
|---|---|
| `no-comments` | It waits for a person's yes, and it would delete the headers that explain our scripts. |
| Shipping, Babysit and the Autopilot playbooks of `poteto-mode` | They land and watch PRs. The evaluator does that. |
| `show-me-your-work` | `NOTES.md`, the handoffs and the ledger hold that trail. |
| `unslop`, `technical-writing` | [writing-skills.md](writing-skills.md) routes prose. |
| `create-verification-skill`, `maintain-verification-skill` | Used once, to design `scripts/org/check.mjs`. Each tool's `eval/<slug>/cases.json` is the feature map. |
| Formal verification, TypeScript, Cursor setup and the rest | Nothing here uses them. |
