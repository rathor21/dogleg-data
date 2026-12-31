// How the 3D view picks its level. The machine has no clock, so every device can be played here.
//
//   node --test site/nine-greens/tests/gl-quality.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";

import { BUDGET, over } from "../gl/budget.js";
import { wishes } from "../gl/front.js";
import { LEVELS, LIMITS, START, TOP, TRIAL, createQuality, readLevel, writeLevel } from "../gl/quality.js";

const same = (ms, n = TRIAL) => Array(n).fill(ms);
/** Runs the trials of a device whose frames cost `cost(level)`. Returns the level it ends on and the levels it tried. */
function warm(q, cost) {
  const tried = [];
  for (let k = 0; k < 10; k++) {
    tried.push(q.level);
    if (q.trial(same(cost(q.level)))) return { level: q.level, tried };
  }
  assert.fail("the trials never end");
}
const roll = (q, ms, n = 200) => { for (let k = 0; k < n; k++) q.frame(ms); return q.rest(); };

test("a new device starts at a modest level and goes up only with room to spare", () => {
  assert.equal(createQuality().level, START);
  assert.ok(START < TOP);
  assert.deepEqual(warm(createQuality(), () => 3), { level: TOP, tried: [2, 3, 4] });
  assert.deepEqual(warm(createQuality(), () => LIMITS.roomMs + 1), { level: START, tried: [2] });
});

test("a level that costs too much is left, and not tried again", () => {
  const q = createQuality();
  assert.deepEqual(warm(q, (level) => (level > 2 ? 20 : 5)), { level: 2, tried: [2, 3] });
  assert.equal(q.trial(same(1)), true);
  assert.equal(q.level, 2);
});

test("a device too slow for the plainest level ends in 2D", () => {
  assert.deepEqual(warm(createQuality(), () => 90), { level: 0, tried: [2, 1] });
  assert.deepEqual(warm(createQuality({ start: 4 }), () => 90), { level: 0, tried: [4, 3, 2, 1] });
});

test("a view that was asked for gets to show, and its putts decide", () => {
  const q = createQuality({ asked: true });
  assert.deepEqual(warm(q, () => 90), { level: 1, tried: [2, 1] });
  assert.equal(roll(q, 60), 0);
});

test("the first two frames of a trial do not count", () => {
  const q = createQuality();
  assert.equal(q.trial([400, 300, ...same(9, TRIAL - 2)]), true);
  assert.equal(q.level, START);
});

test("a slow putt makes the next one plainer, one level at a time, down to 2D", () => {
  const q = createQuality({ start: 4 }), levels = [];
  for (let k = 0; k < 5; k++) levels.push(roll(q, 33));
  assert.deepEqual(levels, [3, 2, 1, 0, 0]);
});

test("nothing changes in the middle of a putt that is only slow", () => {
  const q = createQuality({ start: 3 });
  for (let k = 0; k < 300; k++) assert.equal(q.frame(LIMITS.failMs - 1), 3);
  assert.equal(q.rest(), 2);
});

test("failing frames change the level at once", () => {
  const q = createQuality({ start: 3 }), seen = [];
  for (let k = 0; k < LIMITS.failRun * 3; k++) seen.push(q.frame(LIMITS.failMs + 1));
  assert.deepEqual([seen[LIMITS.failRun - 2], seen[LIMITS.failRun - 1], seen.at(-1)], [3, 2, 0]);
});

test("one long frame, a hidden tab and a short putt say nothing", () => {
  const q = createQuality({ start: 3 });
  for (let k = 0; k < 100; k++) q.frame(k % 20 ? 16 : 200);
  assert.equal(q.rest(), 3);
  for (let k = 0; k < 50; k++) q.frame(LIMITS.gapMs + 1);
  assert.equal(q.rest(), 3);
  assert.equal(roll(q, 60, LIMITS.least - 1), 3);
});

test("it never goes back up on the same visit", () => {
  const q = createQuality({ start: 4 });
  roll(q, 40);
  for (let k = 0; k < 20; k++) assert.equal(roll(q, 8), 3);
});

test("a phone that saves its battery at 30 frames a second is not a slow phone", () => {
  const q = createQuality({ start: 3, pace: 1000 / 30 });
  assert.equal(roll(q, 1000 / 30), 3);
  assert.equal(roll(q, 50), 2);
});

test("a pinned level holds", () => {
  const q = createQuality({ pinned: 3 });
  assert.equal(q.trial(same(500)), true);
  for (let k = 0; k < 50; k++) q.frame(500);
  assert.equal(q.rest(), 3);
});

test("each level costs no less than the one under it", () => {
  LEVELS.slice(1).forEach((l, k) => { for (const key of ["dpr", "blades", "shadows"]) assert.ok(l[key] >= LEVELS[k][key], `${key} at level ${k + 1}`); });
});

test("the level that worked comes back, and a fall to 2D is forgiven after a week", () => {
  assert.equal(readLevel(writeLevel(3, 100), 400), 3);
  assert.equal(readLevel(writeLevel(0, 100), 106), 0);
  assert.equal(readLevel(writeLevel(0, 100), 107), null);
  for (const bad of [null, "", "7", "{}", '{"level":9,"day":1}', '{"level":2,"day":900}', '{"level":"2","day":1}']) assert.equal(readLevel(bad, 200), null, String(bad));
});

test("what the address asks for", () => {
  const ask = (search) => wishes(search);
  assert.deepEqual(ask(""), { off: false, any: false, pinned: null, fps: false });
  assert.deepEqual(ask("?view=2d"), { off: true, any: false, pinned: null, fps: false });
  assert.deepEqual(ask("?view=3d&fps=1"), { off: false, any: true, pinned: null, fps: true });
  assert.deepEqual(ask("?q=3"), { off: false, any: true, pinned: 3, fps: false });
  assert.deepEqual(ask("?q=0"), { off: true, any: false, pinned: null, fps: false });
  assert.deepEqual(ask("?q=9"), { off: false, any: false, pinned: null, fps: false });
});

test("the budget names what is over", () => {
  assert.deepEqual(over({ draws: 1, triangles: 1 }), []);
  assert.deepEqual(over({ draws: BUDGET.draws + 1, textureBytes: BUDGET.textureBytes + 1 }), ["draws", "textureBytes"]);
});
