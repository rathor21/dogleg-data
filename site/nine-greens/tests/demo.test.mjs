// The ghost thumb and the words on the row of games. Run with: node --test site/nine-greens/tests/demo.test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { nextGame } from "../../assets/js/today.js";
import { START, demoAt } from "../demo.js";
import { RULES } from "../greens.js";
import { dayLine, gameState, moreGames, pastNine } from "../view.js";

const view = { height: 230, L: 2.44, rules: RULES.at(-1) }, loop = Array.from({ length: 320 }, (_, i) => demoAt(i * 10, view));

test("the thumb pulls straight back, past the hole and inside the view", () => {
  assert.ok(loop.every(({ aim }) => aim === null || Math.abs(aim.a) < 1e-9));
  const far = Math.max(...loop.map(({ aim }) => aim?.m ?? 0));
  assert.ok(far > view.L && far < 1.3 * view.L, `it reaches ${far} m of ${view.L}`);
  assert.ok(loop.every(({ down }) => START[1] * view.height + down < 0.92 * view.height));
});

test("the thumb fades in and out, and a loop starts over", () => {
  assert.ok(loop.every(({ show }) => show >= 0 && show <= 1));
  assert.equal(loop[0].show, 0);
  assert.deepEqual(demoAt(3200 * 4 + 900, view), demoAt(900, view));
  assert.equal(loop.at(-1).aim, null);
});

test("each game says what a tap does or how it went", () => {
  const words = (o) => Object.values(gameState({ mode: "regular", on: false, ...o })).join(" ");
  assert.equal(words({}), "play Play");
  assert.equal(words({ on: true }), "on Playing");
  assert.equal(words({ holes: 3 }), "play Hole 4");
  assert.equal(words({ strokes: 1 }), "play Go on");
  assert.equal(words({ on: true, putts: 16 }), "done 16 putts");
  assert.equal(words({ putts: 1 }), "done 1 putt");
  assert.equal(words({ locked: true }), "locked Locked");
  assert.equal(words({ on: true, example: true }), "on Example");
  assert.equal(words({ mode: "practice" }), "play Learn");
});

test("the line over the next games counts the day", () => {
  assert.equal(dayLine({ left: 2, of: 3, opened: true }), "<b>1 of 3 played.</b> You opened The Major.");
  assert.equal(dayLine({ left: 2, of: 3 }), "<b>1 of 3 played.</b>");
  assert.equal(dayLine({ left: 2, of: 3, locked: true }), "<b>1 of 3 played.</b> Today's nine opens The Major.");
  assert.equal(dayLine({ left: 1, of: 3 }), "<b>2 of 3 played.</b>");
  assert.deepEqual([2, 1].map(moreGames), ["2 more games today", "1 more game today"]);
  assert.equal(dayLine({ left: 0, of: 3, putts: 38 }), "<b>All 3 played today:</b> 38 putts.");
  assert.equal(pastNine("20270101", "20270102"), "Yesterday's nine");
  assert.equal(pastNine("20261231", "20270102"), "Thursday's nine");
});

test("the button on the home page goes to the next game with no score", () => {
  assert.deepEqual(nextGame({}), {});
  assert.equal(nextGame({ putts: 16 }).go, "?m=famous");
  assert.equal(nextGame({ putts: 16, famous: true }).go, "?m=major");
  assert.equal(nextGame({ putts: 16 }, false).go, "?m=major");
  assert.deepEqual(nextGame({ putts: 16, famous: true, major: true }), { next: "Play Sudden Death", go: "?m=sudden" });
  assert.equal(nextGame({ under: { regular: 4 } }).next, "Finish your nine");
});
