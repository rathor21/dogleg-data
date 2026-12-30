# LinkedIn draft: the agent org's own story

Trigger 4 in `docs/agents/org/publisher.md`: the agent org itself. Goal, from Sunny on 2026-12-30: show the scale and rigor of the setup and his AI expertise. No follower or view counts. Sunny posts by hand. Attach `carousel.pdf` as a document. Suggested document title: "An analytics factory run by AI agents"

---

I designed an analytics factory run by AI agents. It shipped 18 golf tools in 66 hours.

The typical tool went from spec to live in 6 hours, and 4 of those are a safety wait I built in.

One agent writes the spec and runs the build with five specialists. It can't merge its own work.

A second agent writes the tests before the build starts and keeps some of them hidden. It has judged 75 changes and stopped 11 before they reached the site. We haven't had to revert one.

Every tool gets built twice, in Python and in JavaScript, and both have to give the same numbers. The 18 tools carry 1,200 tests and 312 logged sources.

Then I tested the tests. I had Claude plant 296 bugs, one at a time. The checks caught 268, and the misses show us which tests to write next.

An agent checks for work every hour, day and night. My weekly Claude usage peaked at 31% of my plan.

My job is the system: the goals, the rules and the bar for quality. When we catch a mistake, we turn it into a script that runs every time.

The last slide has the four things I'd set up first. What would you run through a factory like this?

---

First comment:

> The tools: https://doglegdata.com
> The rules the agents work under: https://github.com/rathor21/dogleg-data/tree/main/docs/agents/org
> The slide format comes from Lauren's post about their own agent setup: https://x.com/poteto/status/2137749795133354178

## Where the numbers come from

| Number | Source |
|---|---|
| 18 tools, 66 hours, 6-hour median, 111 PRs, 75 judged, 11 stopped, 0 reverts | `stats.json`, counted by `stats.mjs` from this repo's public issues and PRs up to 2026-12-30 04:00 UTC. The median covers the 16 tools that had a separate spec PR |
| 238 hours in a row, 613 runs, 26 hours of work | `stats.json`, from the usage ledger. 187 runs did work and 426 found nothing to do. The 26 hours count only the 187 |
| 31% of the weekly plan | `stats.json`, the highest 7-day reading in the ledger. It includes Sunny's own use |
| 1,200 tests, 312 sources, 18 of 18 match | `measured.json`, tools 005 to 022 |
| 296 planted, 268 caught, 28 missed | `python3 scripts/org/planted-bugs.py --each 8`. Two smaller runs with other seeds are in the [lessons note](../../docs/plans/2026-12-30-planted-bugs-and-gate-lessons.md) |
| 45 controls, then 12 at most | `measured.json` and [ADR 0005](../../docs/adr/0005-scoreboard-design.md) |

To rebuild the slides: `CHROME_PATH=/path/to/chrome node launch/agent-org-social/build.mjs`. It takes the slide figures from the two JSON files.
