# Engineering skills: which one at which moment

[writing-skills.md](writing-skills.md) covers prose. This page covers building, judging and learning. The skills are [pstack](pstack/README.md)'s, vendored in `docs/agents/pstack/skills/`. Read `docs/agents/pstack/skills/<name>/SKILL.md` when its moment arrives, and not before: each one costs context.

| Moment | Who | Read | What it changes here |
|---|---|---|---|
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

## Rules that override every skill

1. A skill never widens a charter. Crew limits, the budget, the gate and "only the evaluator merges" stand.
2. No fan-out. The crew runs one subagent at a time. Skip any step that spawns parallel agents (`blast-radius` step 6).
3. Never wait for approval. Nobody is there to give it. Where `reflect` waits for a yes, open a PR: the evaluator is the reviewer.
4. A step that names a skill we did not vendor (`arena`, `how`, `why`, `unslop`, `poteto-mode`) is skipped. Our prose rules replace `unslop`.
5. Cursor tool names map through [claude-code.md](pstack/docs/harness/claude-code.md).

## What we left out

| pstack skill | Why |
|---|---|
| `poteto-mode`, `figure-it-out`, `swarm`, `arena`, `interrogate` | They spawn many agents at once. The charters run one at a time under a usage cap, and the evaluator with its holdout set is already the adversary. |
| `show-me-your-work` | `NOTES.md`, the handoffs and the ledger hold that trail. |
| `unslop`, `technical-writing` | [writing-skills.md](writing-skills.md) routes prose. |
| `create-verification-skill`, `maintain-verification-skill` | Used once, to design `scripts/org/check.mjs`. Each tool's `eval/<slug>/cases.json` is the feature map. |
| Formal verification, TypeScript, Cursor setup and the rest | Nothing here uses them. |
