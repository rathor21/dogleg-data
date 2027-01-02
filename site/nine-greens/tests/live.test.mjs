// A live match: what goes out again after a dropped line, and who has a part in it. Run with: node --test site/nine-greens/tests/live.test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { openHole, owed, seatsOf } from "../live.js";
import { liveLine } from "../match.js";

const room = (strikes, { again = false, blue = true } = {}) => ({ m: 9, strikes, players: [{ seat: 0, here: true, in: true, again }, { seat: 1, here: true, in: blue, again: false }] });
const sent = (h, m = 9) => ({ m, h, p: "VKhG2a" }), strike = (h) => ({ t: "strike", m: 9, h, p: "VKhG2a" });

test("a strike the server never got goes out again, once it waits for it", () => {
  assert.deepEqual(owed(room([]), 0, { sent: sent(0) }), [strike(0)]);
  assert.deepEqual(owed(room([[1, 0, "a"]]), 0, { sent: sent(0) }), [strike(0)]);
  assert.deepEqual(owed(room([[0, 0, "VKhG2a"]]), 0, { sent: sent(0) }), [], "the server has it");
  assert.deepEqual(owed(room([[0, 0, null]]), 0, { sent: sent(0) }), [], "the others went on without us");
  assert.deepEqual(owed(room([[0, 0, "a"], [1, 0, "b"]]), 0, { sent: sent(1) }), [strike(1)]);
  assert.deepEqual(owed(room([[0, 0, "a"]]), 0, { sent: sent(1) }), [], "the server still waits for Blue on the hole before");
  assert.deepEqual(owed(room([], { blue: false }), 1, { sent: sent(0) }), [], "a seat with no part in the match");
  assert.deepEqual(owed(room([]), 0, { sent: sent(0, 8) }), [], "a strike of the match before");
  assert.deepEqual(owed(room([]), 0, { sent: null }), []);
});

test("a rematch asked for with the line down is asked for again", () => {
  assert.deepEqual(owed(room([]), 0, { sent: null, asked: true }), [{ t: "again", m: 9 }]);
  assert.deepEqual(owed(room([], { again: true }), 0, { sent: null, asked: true }), []);
  assert.deepEqual(owed(room([]), 0, { sent: null, asked: false }), []);
});

test("the seats of a match are who began it, and who left after a putt", () => {
  assert.deepEqual(seatsOf(room([])), [0, 1]);
  assert.deepEqual(seatsOf(room([[2, 0, "a"]], { blue: false })), [0, 2]);
});

test("the line of help says who has putted and who is still to, and never how it went", () => {
  assert.equal(liveLine({ struck: [], waits: [1], mine: false }), "Closest wins.");
  assert.equal(liveLine({ struck: [1], waits: [], mine: false }), "Blue has putted.");
  assert.equal(liveLine({ struck: [], waits: [1, 2], mine: true }), "Blue and Yellow are lining up.");
  assert.equal(liveLine({ struck: [1], waits: [], mine: true }), "");
});

test("the open hole is the first one somebody in the match has no strike on, and a skip counts as one", () => {
  assert.equal(openHole(room([])), 0);
  assert.equal(openHole(room([[0, 0, "a"]])), 0);
  assert.equal(openHole(room([[0, 0, "a"], [1, 0, null]])), 1);
  assert.equal(openHole(room([[0, 0, "a"], [1, 0, "b"], [1, 1, "c"]])), 1, "one of them is a hole ahead");
  assert.equal(openHole(room([[0, 0, "a"]], { blue: false })), 1, "nobody waits for a player with no part in it");
});
