# LinkedIn draft: the agent org's own story

Trigger 4 in `docs/agents/org/publisher.md`: the agent org itself. Sunny posts by hand. Attach `carousel.pdf` as a document. Suggested document title: "Analytics Factory"

Sunny's brief, 2026-12-30: show how the build works and his AI expertise. The tools and the site stay in the background. Brand colors, flowcharts of the agents, no golf pictures, no follower or view counts. This brief replaces the scoreboard look and the golf fonts for this deck only.

---

I designed an analytics factory run by AI agents: three agents, nine subagents and one gate.

In its first 10 days it launched more than 700 agents, merged 111 pull requests and added 64,000 lines of code, with no reverts. The first 18 products went live in 66 hours.

How it works:

The conductor plans and builds. It runs five subagents: a researcher, a builder, a writer, an artist and a search specialist. It isn't allowed to merge its own work.

The evaluator writes the tests before the build starts and hides some of them from the builder. It has judged 75 changes and sent 11 back.

The publisher measures what shipped and ranks what to build next.

They hand work off through GitHub issues and wake up on a schedule. Every run asks four questions first. Did I pause it? Is my usage over 60%? Is the same agent already running? Is there anything to do?

Every model gets built twice. Python is better for building and testing it, and the browser needs JavaScript to run it. If the two ever disagree, one of them has a bug.

Then I had Claude plant 296 bugs to test the tests. The checks caught 268.

My job is the system: the goals, the rules and the bar for quality. When we catch a mistake, we turn it into a script that runs every time.

The last slide shows how to set this up for your own team. What would you run through it?

---

First comment:

> The rules the agents work under: https://github.com/rathor21/dogleg-data/tree/main/docs/agents/org
> What they built: https://doglegdata.com
> The slide format comes from Lauren's post about their own agent setup: https://x.com/poteto/status/2137749795133354178

## Where the numbers come from

| Number | Source |
|---|---|
| 18 tools, 66 hours, 6-hour median, 111 PRs, 75 judged, 64 passed on the first try, 11 sent back, 0 reverts | `stats.json`, counted by `stats.mjs` from this repo's public issues and PRs up to 2026-12-30 04:00 UTC. The median covers the 16 tools that had a separate spec PR |
| 700+ agents launched | 613 scheduled runs, each a fresh agent, plus at least 108 subagents: five crew and one judge for each of 18 tools. `measured.json` says what that leaves out |
| 325 commits, 64,000 lines of code | `stats.json`, from git on main since the first agent-org commit. Python, JavaScript, HTML and CSS, tests included, vendored skills and data files left out. Work from Claude sessions Sunny started counts too |
| 3 agents, 9 subagents | The charters and the models table in `docs/agents/org/README.md`: five for the conductor, one for the evaluator, three for the publisher |
| 238 hours in a row, 613 runs, 187 did work | `stats.json`, from the usage ledger. The other 426 stopped at one of the four questions |
| 31% of the weekly plan | `stats.json`, the highest 7-day reading in the ledger. It includes Sunny's own use |
| 1,200 tests, 312 sources, 18 of 18 match | `measured.json`, tools 005 to 022 |
| 296 planted, 268 caught, 28 missed | `python3 scripts/org/planted-bugs.py --each 8`. Two smaller runs with other seeds are in the [lessons note](../../docs/plans/2026-12-30-planted-bugs-and-gate-lessons.md) |
| 45 controls, then 12 at most | `measured.json` and [ADR 0005](../../docs/adr/0005-scoreboard-design.md) |

To rebuild the slides: `CHROME_PATH=/path/to/chrome node launch/agent-org-social/build.mjs`. It takes the slide figures from the two JSON files.
