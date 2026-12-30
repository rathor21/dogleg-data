# LinkedIn draft: the agent org's own story

Trigger 4 in `docs/agents/org/publisher.md`: the agent org itself. Sunny posts by hand. Attach `carousel.pdf` as a document. Suggested document title: "Is this a factory?"

The follower count and X views were read on 2026-12-28 and 2026-12-29. Reread them on the day you post.

---

Three AI agents built 18 golf tools for my site in 66 hours.

They also run its X account. It has one follower.

One agent builds. A second one writes the tests before the build starts, hides some of them, and is the only one allowed to merge. A third writes the posts. I wrote the rules they work under.

The second agent judged 75 changes and sent 11 back. One had the right number under the wrong label.

Every tool passed. Then I opened the site. The tee picker showed 45 buttons and fields at once.

That one was on me. My scoring sheet asked for every input on one screen, so the agents put every input on one screen. I rewrote the sheet. The same page now shows 7.

After that I wanted to know how good the tests were, so I had Claude plant 296 bugs, one at a time. The checks caught 268. One they missed made my putting game call a high miss a low one.

If you build one of these, spend your first day on the scoring sheet. The agents will give you what it says.

What have you had an agent build that passed every check and was still wrong?

---

First comment:

> The tools: https://doglegdata.com
> The rules the agents work under: https://github.com/rathor21/dogleg-data/tree/main/docs/agents/org
> The slide format comes from Lauren's post about their own agent setup: https://x.com/poteto/status/2137749795133354178

## Where the numbers come from

| Number | Source |
|---|---|
| 18 tools, 66 hours, 6-hour median, 75 judged, 11 sent back | `stats.json`, counted by `stats.mjs` from this repo's public issues and PRs up to 2026-12-30 04:00 UTC |
| 45 to 7, 42 to 14, 40 to 10 | `measured.json`, one measure on the old and new pages. [ADR 0005](../../docs/adr/0005-scoreboard-design.md) gives the reason |
| 0.79 lowest score, 0.70 bar | `measured.json`, one judge run per tool |
| 296 planted, 268 caught, 28 missed | `python3 scripts/org/planted-bugs.py --each 8`. Two smaller runs with other seeds are in the [lessons note](../../docs/plans/2026-12-30-planted-bugs-and-gate-lessons.md) |
| 1 follower, 25 posts, median 2 views, 16 comments, median 7, best 3,365 | `measured.json`, with a link to each reading |

To rebuild the slides: `CHROME_PATH=<chrome> node launch/agent-org-social/build.mjs`. It takes the slide figures from the two JSON files.
