# ADR 0005: The site moves to a green scoreboard and yardage-book maps

Date: 2026-12-22 · Status: accepted · Decider: Sunny

## Context

The first design used cream paper, clay orange, Fraunces headlines, monospaced numbers and a retro poster on every tool. The brand spec banned green and yellow everywhere. Sunny lifted the green ban once, for release 004's ball flight lab.

Sunny reviewed the site on 2026-12-22 and rejected the look on three counts:

- It looked machine-made: cream, terracotta and a soft serif, the look of a page an AI tool would make.
- It was hard to read. Between 45% and 91% of the text on a tool page was under 14 px at laptop width (`docs/design/redesign-2026-12/baseline.json`).
- The tools were too dense. One screen held up to 61 controls. The judge rubrics had asked for every input, number and source tag on one screen, so agents kept adding them.

Sunny compared several mockups and picked one that joins a scoreboard home page to a tool drawn on a map of a hole (`docs/design/redesign-2026-12/combo.html`).

## Decision

1. The scoreboard carries the numbers and the yardage book carries the pictures. `.impeccable.md` holds the rules and the tokens.
2. Every page puts one question, one answer and one picture on its first screen, with at most 12 controls and no text under 14 px. The rest sits in labeled folds.
3. The audience is handicaps 0 to 30, with a default of 15. Each handicap gets a number or a plain sentence saying we have no data.
4. Green is the main color. The brand-wide ban on green and yellow ends. The exception for release 004 is no longer an exception.
5. A tool's picture comes from its own numbers. Generated art is for real places, the mascot and banners.
6. Pages are built from `dd.css`, `dd.js` and the shared pictures. `scripts/design/measure.mjs --gate` checks the limits, and the judge rubrics ask for the answer, one source line and the few inputs that matter.

## What this replaces

- The aesthetic direction, color, type and chart sections of the brand spec dated 2026-07-01.
- The palette and prompts in `Gemini_Image_Prompts.md`, and the poster art on 18 tools.
- The line in `docs/plans/dogleg-data-website-plan.md` that calls the old design system law.
- Rubric claims that failed a screen for a number, input or source tag kept in a fold.

ADR 0001 stands: release 003 names Augusta National, and no club-owned photograph or broadcast frame appears.

## Consequences

- All 31 pages change in one merge, so a visitor never sees both designs.
- Judge scores from before and after the rubric change do not compare. The evaluator rescores shipped tools to set a new baseline.
- Eleven article charts, the Percentages Card, queued post images and the X and LinkedIn profiles carry the old look until someone remakes them. `ROLLOUT.md` lists them.
- Specs and contracts merged before this date keep their reference values and tests. Where their page notes ask for hero art or a tag on every number, `.impeccable.md` wins.
- Dated plans, notes and the Augusta art scripts keep their old colors as history. No new work copies from them.
- A page that needs more than 12 controls has to choose which ones matter. The cost is one extra tap for a coach who used the full panel.
