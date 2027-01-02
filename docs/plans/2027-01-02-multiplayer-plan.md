# Tournaments in Nine Greens: the steps

**Asked by:** Sunny, 2027-01-02. **Status:** proposed, nothing is built. Revised the same day after four reviews. **Design:** [SPEC_7.md](../../analysis/023-nine-greens/SPEC_7.md). **Evidence:** [MULTIPLAYER_RESEARCH.md](../../analysis/023-nine-greens/MULTIPLAYER_RESEARCH.md). **What we store:** [ADR 0008](../adr/0008-tournaments-keep-every-putt-for-30-days.md).

Nine PRs and one deploy by hand. Players see nothing until T6. Each step does no harm if the next one never lands.

| | PR | Waits for | A player notices | If the next never lands |
|---|---|---|---|---|
| T1 [#347](https://github.com/rathor21/dogleg-data/issues/347) | A file for each green, with new putts | nothing | Nothing | Sudden Death and the matches can use the greens |
| T2 [#348](https://github.com/rathor21/dogleg-data/issues/348) | The service: tables, paths, rules | nothing | Nothing | Five paths nobody calls |
| **S** [#349](https://github.com/rathor21/dogleg-data/issues/349) | **Sunny deploys T2** | T2 | Nothing | The same |
| T3 [#350](https://github.com/rathor21/dogleg-data/issues/350) | The phone's half with no screen: the string, the line to the server, the deal | T1, T2 | Nothing | Files no page loads |
| T4 [#351](https://github.com/rathor21/dogleg-data/issues/351) | One owner in `play.js` for what keeps a round | [Train 3, #346](https://github.com/rathor21/dogleg-data/pull/346), or its wait is up | Nothing | `play.js` is easier to change |
| T5 [#352](https://github.com/rathor21/dogleg-data/issues/352) | Play a tournament from its link, up to a board that says who won. The privacy words and the chat card | T3, T4 | Nothing, since no link exists | A link made by hand works |
| T6 [#353](https://github.com/rathor21/dogleg-data/issues/353) | Start one, send it, find it again | T5, **S** | **Tournaments are here** | The board says who won, with no show |
| T7 [#354](https://github.com/rathor21/dogleg-data/issues/354) | The trophy, "Rematch", "That's everyone" | T6 | The moment | |
| T8 [#355](https://github.com/rathor21/dogleg-data/issues/355) | A friend's ball beside yours | T7 | "Mike left it 2 feet away" | |
| T9 [#356](https://github.com/rathor21/dogleg-data/issues/356) | A shelf for the cups you won, and a medal | T7 | A reason to win another | |

```mermaid
graph LR
  T1 --> T3
  T2 --> T3
  T2 --> S[Sunny deploys]
  A["#346 Train 3"] --> T4
  T3 --> T5
  T4 --> T5
  T5 --> T6
  S --> T6
  T6 --> T7
  T7 --> T8
  T7 --> T9
```

T1 and T2 share no file and can be built side by side today. T4 needs neither, so it can run beside T3. From T5 on, one at a time: every change to a script changes the list of hashes in `index.html`, and two open PRs would undo each other's.

## What goes first: Train 3, then `play.js`

Checked 2027-01-02, 16:35 UTC. [#332](https://github.com/rathor21/dogleg-data/pull/332) has merged since the first version of this plan. [Train 3, #346](https://github.com/rathor21/dogleg-data/pull/346), joins the live match (#333), one Sudden Death a day (#336), the usual miss in the trophy room (#343, for #320) and a fix of the checks (#342). It merges clean and waits for the gate.

**Train 3 goes first. Then T4.**

- **Train 3 is finished work.** It changes 39 files, and our steps cannot go around it: `play.js`, `match-page.js`, `balls.js`, `index.html` and `how/index.html` are in T4 to T8 as well. `memory.js`, `view.js` and `yours.js` come with the others.
- **T4 is the change that has to see every game.** It gives `play.js` one owner for what keeps a round. Written before Train 3 it would know two games fewer, and both would have to be fitted in afterwards, by people who did not write them.
- **Waiting costs nothing for now.** T1, T2 and T3 share no file with Train 3, but for a line in `NOTES.md` and `CONTRACT.md`, and they come first anyway.
- **It does not wait for ever.** When T3 has merged, T4 starts, with whatever is on main that day. A PR that is still open then joins main after T4.
- Merging Train 3 does not need the live match's server. Without it the page shows no live play. Nothing in T1 to T9 needs that server.

| Also open | Shares | So |
|---|---|---|
| [#326](https://github.com/rathor21/dogleg-data/pull/326) the answer to a dare | `share.js`, `index.html` | No wait. It is for Sunny |
| [#334](https://github.com/rathor21/dogleg-data/issues/334) a match ends early | `match.js`, and `index.html` through its hashes | After Train 3 by its own words. Not beside T4 |

`gl/` is 6 bytes under its budget of 92,160. No step here needs to touch it. T8 draws with `balls.js`, as the matches do.

## Every PR

- Poteto mode, the Feature playbook, and the principles named below in `NOTES.md`.
- `node scripts/org/check.mjs nine-greens --queue`, `npm run test:org`, `node scripts/design/game-rules-check.mjs`, `node eval/nine-greens/play.mjs`, and for a page `node scripts/design/measure.mjs site /tmp/measure.json nine-greens --gate`.
- **A test that guards something runs in CI.** `.github/workflows/test.yml` names the game's test files one by one, so T1, T3 and T5 each add theirs. T2's are picked up by the pattern that is there.
- After any edit to a script of the game: `node scripts/seo/game-files.mjs`, which writes `index.html`. So `index.html` is on the list of each step from T4 on.
- New lines for `CONTRACT.md` in the same PR, for the evaluator to accept or change.
- The name it counts, and the number that would show it works.
- No call to the live service.

## T1. A file for each green, with new putts

- [ ] **Files:** new `site/nine-greens/pool/`, new `analysis/023-nine-greens/greens/pins.py`, `analysis/023-nine-greens/greens/build.py` (the rule for a fair putt comes out of `place()`), tests, `.github/workflows/test.yml`. **Nothing in `data/`.**
- [ ] **Builds:** 162 greens with six putts for each of nine lengths, 19 famous greens that say which pool green they lie on, and `index.json`.
- [ ] **Unit:** in JS every putt goes in and keeps the rules. In Python a sample of 200, since all 8,748 take five minutes. A file that changes fails the hash test, in CI.
- [ ] **Live:** no page loads it. Draw 12 greens with their putts as pictures and look at them.
- [ ] **Perf:** the middle file is 12,288 bytes or less and the largest 21,504. `index.json` is 8,192 or less.

## T2. The service

- [ ] **Files:** `workers/scores/migrations/0004_tournaments.sql`, `workers/scores/src/tour.mjs`, `workers/scores/src/worker.mjs`, `workers/scores/wrangler.jsonc`, `workers/scores/test/tour*.mjs`, `workers/scores/README.md`, `scripts/scores/rows.mjs`.
- [ ] **Builds:** the two tables, the five paths, `/forget`, the clean-up, the check Sunny runs after the deploy, and "Turn it off" in the README.
- [ ] **Unit:** Sunny's case, a test for each row of the edges and of who wins, the random test against a model, and the plants it has to find.
- [ ] **Live:** Cloudflare's local runtime through Wrangler, with the races of SPEC_7.md, section 10. Its file is not named `*.test.mjs`.
- [ ] **Perf:** rows for each call. Fails if a hole writes more than 1 row or reads more than the players plus 7, or if `/round` costs one row more than today.
- **Principles:** model-the-domain, make-operations-idempotent, separate-before-serializing-shared-state.

## S. Sunny deploys

About five minutes, on a Mac, once. The words are in the issue. The migration first, then the Worker, then a check that plays three programs against it and deletes them. No page shows a tournament before T6, so nothing breaks while it waits. T6 cannot go live before it.

**To undo:** SPEC_7.md, section 12. Until T6 is live no seat of a player exists, and a plain rollback is safe. After that the Worker stays and the buttons go.

## T3. The phone's half, with no screen

- [ ] **Files:** new `site/nine-greens/tour.js` (the string, the deal, the line over the board, the words, the switch), `tour-memory.js` (the phone's copy, and the one rule for an answer), `tour-service.js` (the line), their tests, `.github/workflows/test.yml`.
- [ ] **Unit:** the deal on all 63 days. The line for every order of three players. A hole built from its string puts the ball where the page had it.
- [ ] **Live:** in Node, whole phones against the real Worker on SQLite, over a line that loses, doubles and reorders, with the plants it has to find.
- [ ] **Perf:** in Chromium slowed four times, a hole with three strokes is built in 25 ms and one with nine in 70, both before the first frame. Middle of 20 loads.
- **Principles:** make-operations-idempotent, boundary-discipline.

## T4. One owner for what keeps a round

- [ ] **Files:** `play.js`, a new `keepers.js`, `index.html`, its test.
- [ ] **Builds:** no change a player can see. Each game names its keeper once, when it opens: what a round starts from, whether this stroke counts, where it is written, what the end does. `book()` works the outcome out first, asks the keeper, and changes the round only on a yes.
- [ ] **Unit:** the keepers of the games that are there.
- [ ] **Live:** `play.mjs` in full, in 2D and 3D, and every `nine-greens-*-check.mjs`, before and after, with the same results.
- [ ] **Perf:** from release to the first frame of the roll, before and after, 20 putts each. No slower.
- **Principles:** redesign-from-first-principles, migrate-callers-then-delete-legacy-apis. Playbook: Refactoring.

## T5. Play a tournament from its link

- [ ] **Files:** `play.js`, `keepers.js`, `course.js`, `view.js`, `standing.js`, `yours.js`, `index.html`, `how/index.html`, new `tour-page.js` and `tour.css`, new `site/nine-greens/t/`, `scripts/seo/beat-pages.mjs`, `scripts/design/nine-greens-tour-check.mjs`, `scripts/design/game-rules-check.mjs`, `docs/design/game-rules.md` (the one exception), `eval/nine-greens/CHECKS.md`.
- [ ] **Builds:** `?t=<code>`: the first green, the name after the first hole, the flag, the board, the next round, the final board in words. The privacy words, and "Delete my scores" for tournaments. The card page `t/`, so that a link in a chat never leads nowhere, whatever happens to T6.
- [ ] **Live:** the check of SPEC_7.md, section 10, item 7. Four rounds by hand on a phone screen.
- [ ] **Perf:** from the link to a green that takes a putt, next to today's nine measured first on the same machine. Fails at more than 300 ms over it with a server that answers in 100 ms.

## T6. Start one, send it, find it again

- [ ] **Files:** `match-page.js`, `tour-page.js`, `tour.css`, `index.html`, `view.js`, `share.js`, the checks, `CONTEXT.md` (the words tournament, round, seat).
- [ ] **Builds:** the Friends button and box, "How many rounds?", the link, the list, the lines for the chat.
- [ ] **Live:** start, send and join with three browsers. An old Worker shows no tournaments. With `OPEN` set to false nothing can be started and an open tournament plays on.
- [ ] **Perf:** opening the page costs no new call for a player with no tournament.
- **Gate:** S is done. Ask `/tour` with no code and no id, and expect `{"v":1,"tours":[]}`.

## T7. The trophy

- [ ] **Files:** `tour-page.js`, `tour.css`, a new `cup-art.js`, `finish.js`, `sound.js`, `index.html`, the checks.
- [ ] **Builds:** section 4 of the spec, "Rematch" and "That's everyone".
- [ ] **Live:** the winner, a loser, two who share it, one alone, a win on the last hole that differs, a second visit, reduced motion. A film, frame by frame. Four browsers tap "Rematch".
- [ ] **Perf:** 55 frames a second or more in Chromium slowed four times. Three seconds at most, and a tap ends it in under 100 ms.

## T8. A friend's ball beside yours

- [ ] **Files:** `play.js` at `theirs()`, `theirs.js`, `balls.js`, `tour-page.js`, `index.html`, the check.
- [ ] **Builds:** when you finish a hole, the first putt of the friend the line names.
- [ ] **Live:** a friend's ball never shows before you have finished the hole. A made-up stroke shows no ball.
- [ ] **Perf:** the time to the next putt does not grow past what a friend's link has today.

## T9. The cups you won

- [ ] **Files:** `shelf.js`, `medals.js`, `emblems.js`, `yours.js`, `tour-memory.js`, `trophy.css`, `index.html`.
- [ ] **Builds:** a shelf with each cup, its day and how many it beat. One medal for the first.

## The judge

`eval/nine-greens/cases.json` gets no `?t=` case. `check.mjs` has no stand-in for the service, and the page would call the live one. The evaluator judges tournaments from the pictures that `nine-greens-tour-check.mjs` takes: the first hole, the board with four and with twelve, the cup. T5 writes that into `CHECKS.md`.

## What only Sunny can do

1. **Now:** read the choices in the issue for Sunny and change any of them. They cost nothing to change before T5.
2. **After T2 merges:** deploy, five minutes.
3. **After T6 is live:** start one in a real group chat and play it. Nobody here can test a thumb, a real iMessage, or a friend who forgets.

## What stays unproven until people play

Whether friends join, whether they finish, and whether a daily player comes back for it. T6 is the smallest step that can tell.
