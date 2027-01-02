# Dogleg Data

Golf numbers for handicaps 0 to 30 (github.com/rathor21/dogleg-data): numbered data-driven analyses (`analysis/<NNN>-<topic>/`) turned into a static site (`site/`), plus brand and launch material (`brand/`, `launch/`).

## How we work (Sunny, 2027-01-02)

This binds you and every agent you dispatch. Paste the two paragraphs below into each agent's brief, because some agent types do not load this file.

> Do the hard, right thing. Reject workarounds, embrace the pain, and fix root causes. Caching, timeouts, limits, caps are a crutch until the code is fast.
>
> Push to the limits of physics. On hot paths and scale, never accept the first working result. Compute hardware limits in bandwidth, cycles, cores, or frame time, iterate hard until near them, and keep only measured gains. Leave cold bugfixes simple.

"Limits, caps" means limits in code. The gate and the charters in `docs/agents/org/` still stand. There is no usage budget: Sunny took it off on 2027-01-02, and agents may run as many helpers as the work splits into. See [Swarms](docs/agents/engineering-skills.md#swarms).

## Two sets of rules: games, and everything else

Sunny split them on 2027-01-02. Know which one you are building before you start.

- **A game** (Nine Greens, `site/nine-greens/`, and the parts of the home and games pages that lead to it) is for the average golf fan who wants fun. Read `docs/design/game-rules.md`. Few words, no formulas, no sources or caveats on screen, big moments for good putts, a reason to come back tomorrow. Judge a change by whether someone wants another go.
- **A tool or an analysis** is for a golfer who wants a number they can trust. Read `.impeccable.md`. Sources, estimates labeled, handicaps 0 to 30.

Never carry the tool rules into a game. What keeps a game fair (the physics, the scoring, one counted round a day, tests) stays strict underneath and off the screen.

## Existing reference docs

- **Design rules**: `.impeccable.md` is the source of truth for color, type, page parts and limits. Read it before any change to `site/`. On a game, `docs/design/game-rules.md` comes first. The approved mockup is `docs/design/redesign-2026-12/combo.html`, and [ADR 0005](docs/adr/0005-scoreboard-design.md) says why the look changed.
- **Shared parts**: `site/assets/css/dd.css`, `site/assets/js/dd.js` and `site/assets/js/pictures/`. `docs/design/parts.html` shows every part with the markup to copy.
- **Handicaps**: every tool gives handicaps 0 to 30 a number or a plain sentence saying we have no data. The default is 15.
- **Gemini is for making images only** (Sunny, 2026-12-29). Use Claude for everything else: tests, experiments, research, writing, reading video. The Gemini key runs on prepaid credit, and one text test emptied it.
- **Every feature is counted** (Sunny, 2027-01-02). A new feature ships with its data point, in the same PR. A button or a fold needs only a name: a fixed id, or `data-feature`. Anything else calls `tally("feature", "its-name")`. Say in the PR what number would show that it works, and read it in "What readers use" in `node scripts/tally/report.mjs`. `npm run test:org` fails on a game button without a name. What we store about a reader does not grow: names of features only, never a value. See [workers/tally/README.md](workers/tally/README.md#add-a-feature).
- **Brand spec**: `Dogleg_Data_Brand_Spec.md`, before any post, ad, film or merch. The crowd is guys in their 30s; talk trash, bring receipts (Sunny, 2027-01-02). It also has the logo, social image and sponsor rules. `Gemini_Image_Prompts.md` for generated art.
- **Marketing** (Sunny, 2027-01-02): `docs/agents/org/publisher.md` is the marketing director, `docs/agents/org/studio.md` does outreach and material, and the `marketing-director` agent plays the role in a working session. The open issue `Nine Greens: the campaign` is the plan.
- **Launch strategy**: `Dogleg_Data_Launch_Strategy.md`, `launch/Launch_Day_Kit.md`, `launch/Launch_Plan_Monday_Jul6.md`.
- **Per-analysis plans and peer review**: `docs/plans/`, `docs/sources/`.

## Agent skills

### Issue tracker

Issues live as GitHub issues in this repo (rathor21/dogleg-data); skills use the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default label vocabulary: needs-triage, needs-info, ready-for-agent, ready-for-human, wontfix. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context layout — one `CONTEXT.md` (the binding glossary) + `docs/adr/` at the repo root. Skills that ask for `GLOSSARY.md` mean `CONTEXT.md`. See `docs/agents/domain.md`.

### Engineering skills

**Always code in poteto mode** (Sunny, 2027-01-02): before the first edit to code, tests, scripts or a page, read "Coding in poteto mode" in `docs/agents/engineering-skills.md`. Agents may run a swarm by the rules on that page.

38 pstack skills live in `docs/agents/pstack/`. `docs/agents/engineering-skills.md` says which one to read and when. Before any PR that touches `site/`, `analysis/` or the post queue, run `node scripts/org/check.mjs` (usage at the top of the file). For a game, also run `node scripts/design/game-rules-check.mjs` and play a round. For a page, also run `node scripts/design/measure.mjs site /tmp/measure.json <page> --gate`.
