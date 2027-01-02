# ADR 0007: Games have their own rules

Date: 2027-01-02 · Status: accepted · Decider: Sunny

## Context

`.impeccable.md` says it is the source of truth for every page. It was written for tools: one question, one answer, white tiles of numbers, a source near the answer, "estimate" beside a modeled number, folds and tables under it. It also said that a game follows the page of a tool.

Agents followed it, and each release of Nine Greens put more of that on the game. By 2027-01-02 the page after a round was 10,117 px tall on a phone. It printed the sum behind the score, the average miss in feet, a scatter plot, a calendar, and tables of expected putts with sources.

Sunny's words that day, tidied from dictation: "The analyses and tools should have the analytical rigor. The game does not need to adhere to those. It is a game made for golf fans and for people to have fun." And: "We need separate rules and standards for games versus tools and analyses."

Sunny also asked for obscure names to come off the list of golfers a player can putt like. A player who gets Josh Allen tells friends. A player who gets a hockey player from another country closes the page.

## Decision

1. `docs/design/game-rules.md` is the source of truth for games. `.impeccable.md` stays the source of truth for tools, analyses and every other page. On a game page the game rules win.
2. A game never shows its math, its sources or its caveats while someone plays or looks at a score. They live on a page of their own, one link away.
3. The result of a round is short and in a fixed order: handicap, putts, the famous golfer, share, what is next.
4. A famous golfer has to be famous to a typical American golf fan. The Internet Invitational field stays.
5. A script checks what a script can (`scripts/design/game-rules-check.mjs`), and the judge's rubric for a game follows the game rules.
6. What makes the game fair keeps its full rigor: the physics, the level, the parity of the two models, one counted round a day, sources for a real person's handicap, and privacy.

## Consequences

- SPEC_5.md in `analysis/023-nine-greens/` replaces the page outline of the earlier specs and of the contract. Their reference values and tests stand.
- Judge scores from before and after the new rubric do not compare.
- The search text and the tables move to `/nine-greens/how/`. The game page may lose some search traffic to that page.
- The next game starts from `game-rules.md` and not from a tool's page.
