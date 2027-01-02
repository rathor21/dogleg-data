# Dogleg Data

Golf numbers for handicaps 0 to 30 (github.com/rathor21/dogleg-data): numbered data-driven analyses (`analysis/<NNN>-<topic>/`) turned into a static site (`site/`), plus brand and launch material (`brand/`, `launch/`).

## How we work (Sunny, 2027-01-02)

This binds you and every agent you dispatch. Paste the two paragraphs below into each agent's brief, because some agent types do not load this file.

> Do the hard, right thing. Reject workarounds, embrace the pain, and fix root causes. Caching, timeouts, limits, caps are a crutch until the code is fast.
>
> Push to the limits of physics. On hot paths and scale, never accept the first working result. Compute hardware limits in bandwidth, cycles, cores, or frame time, iterate hard until near them, and keep only measured gains. Leave cold bugfixes simple.

"Limits, caps" means limits in code. The crew's usage budget, the gate and the charters in `docs/agents/org/` still stand.

## Existing reference docs

- **Design rules**: `.impeccable.md` is the source of truth for color, type, page parts and limits. Read it before any change to `site/`. The approved mockup is `docs/design/redesign-2026-12/combo.html`, and [ADR 0005](docs/adr/0005-scoreboard-design.md) says why the look changed.
- **Shared parts**: `site/assets/css/dd.css`, `site/assets/js/dd.js` and `site/assets/js/pictures/`. `docs/design/parts.html` shows every part with the markup to copy.
- **Handicaps**: every tool gives handicaps 0 to 30 a number or a plain sentence saying we have no data. The default is 15.
- **Gemini is for making images only** (Sunny, 2026-12-29). Use Claude for everything else: tests, experiments, research, writing, reading video. The Gemini key runs on prepaid credit, and one text test emptied it.
- **Brand spec**: `Dogleg_Data_Brand_Spec.md` for the logo, voice, social images and sponsor rules. `Gemini_Image_Prompts.md` for generated art.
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

Eleven pstack skills live in `docs/agents/pstack/`. `docs/agents/engineering-skills.md` says which one to read and when. Before any PR that touches `site/`, `analysis/` or the post queue, run `node scripts/org/check.mjs` (usage at the top of the file). For a page, also run `node scripts/design/measure.mjs site /tmp/measure.json <page> --gate`.
