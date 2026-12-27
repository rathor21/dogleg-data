# Brief: "How Dogleg Data runs itself" write-up

Status: parked until mid-January 2027. Nothing ships before the go/no-go check below passes.
Owner: Sunny. This is a human-led piece, not an org backlog item. Agents should not start it.

## What it is

One story told in three places:

1. **A page on doglegdata.com** (working path `/how-it-works/`): the long version. It replaces Substack; the site is the home for it.
2. **A LinkedIn post** in Sunny's first person, with a carousel PDF built the `launch/004-social/export.mjs` way. Optional: a LinkedIn article that links to the page.
3. **An X thread** from @doglegdata pointing at the page, sent through the normal post queue once the page is live.

## The angle

Lead with the AI engineering. The golf tools are the proof; the platform is the subject. Sunny designed and runs a small AI platform: three scheduled agents and five subagents that research, build, test, ship, post and measure, with no standing human time.

The reader should leave knowing Sunny can:

- design a multi-agent system with clear roles, separation of duties and least privilege;
- build an evaluation gate that an AI can't game (contract written before the build, hidden holdout, judge bar, canary day, automatic revert);
- run agents on a budget with a kill switch and a circuit breaker;
- treat a repo as the platform's state store and audit log;
- close the loop from a business metric (28-day visits) back to what gets built.

Frame it for two audiences at once: hiring managers and peers in AI engineering, and data people who will recognize the pipeline patterns (the concept map in the dashboard guide, chapter 12, is the seed).

## Assets to build (in January)

| Asset | Starting point | What changes for outside readers |
|---|---|---|
| External flow map | `org-dashboard/index.html` flow map (`N` and `E` arrays) | Simpler: agents, gate, site, X, scoreboard. No issue numbers, task ids, environment names, relay URL or network rules. Animated trace kept. |
| Numbers panel | `org-dashboard/snapshots/` + ledger + PR gate comments | Only the metrics in the table below, each with a date. |
| Tool timeline | Chapter 5 of the dashboard guide (tool 005) | One or two tools end to end, idea to live, with real times. |
| A failure story | Gate comments, reverts, hillclimbs | One case where the gate caught something. This sells the eval design more than any success. |
| Page prose | Dashboard guide chapters 1, 3, 6, 7, 12 | Shorter, outward voice, stop-slop rules. |
| Carousel | `launch/004-social/` | 6 to 8 cards: problem, roles, flow map, gate, budget, numbers, what it built, link. |

## Numbers to report (collect, don't invent)

Each one needs a source the evaluator could check.

| Metric | Source |
|---|---|
| Days since switch-on, human touches (target zero) | Org control, Pause log |
| Tools shipped live, and idea-to-live time per tool | Tool issues, handoff timestamps |
| PRs opened, merged by the evaluator, sent back | GitHub PRs and gate comments |
| Judge scores per tool, hillclimb attempts used | Gate comments, tool status comments |
| Reverts and pauses | Pause log, revert PRs |
| Runs logged, idle vs work, median run length | Usage ledger (#69) |
| Plan usage per tool shipped | Usage ledger |
| Posts sent, link clicks, impressions | Post log (#70), relay `/metrics` |
| 28-day real-browser visits, start vs now | Monday scoreboard issues |

Dated snapshots: `python3 org-dashboard/refresh.py` now also writes `org-dashboard/snapshots/<date>.json`. Run it every few days so the January piece has a time series and not only an end state. The first snapshot is switch-on day, 2026-12-20.

## Go/no-go check (mid-January, around 2027-01-15)

Write it when most of these hold:

- The 21-day proof passed (first tool live with zero touches by 2027-01-10).
- At least two tools live.
- At least one gate failure, hillclimb or revert to show the gate working.
- At least three Monday scoreboard readings.
- No open pause and no unresolved security finding.

If the proof misses, the piece can still run with the miss and what Sunny changed. Agents failing in public, honestly reported, still reads as engineering.

## Redaction rules for the outside version

- No secrets, ids or internals an attacker could use: trigger ids, environment ids, relay URL, network allowlists, proxy behavior, holdout contents.
- Security controls described as patterns ("agents never hold keys"), not as exploit notes.
- Nothing about Sunny's employer or day job. The job test in `docs/agents/org/publisher.md` applies.
- Justin Kraft's first-user role stays private. Benoit's data stays out.
- Every number traces to a source in the table above.

## Open decision

The publisher's charter lists "the agent org's own story" as a LinkedIn draft trigger. It could draft an org-story post on its own before January. Decide whether to hold that trigger until this piece ships (a gated charter PR), or let the publisher's draft become the first cut of this one.
