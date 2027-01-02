// The close look at the hole: a ball that will drop and one that slides by get the same picture at the same speed until the ball is at the rim.
//
//   node --test site/nine-greens/tests/rolling.test.mjs
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";

import { behindBall } from "../camera.js";
import { surfaceOf } from "../gl/ground.js";
import { follow, freshCam, planRoll } from "../gl/camera.js";
import { DT, RH, RULES, decodeNine, gameRules, roll, solve } from "../greens.js";
import { nearing, watch } from "../rolling.js";
import { call } from "../view.js";

const DATA = new URL("../data/", import.meta.url), MS = 1000 / 60, CUP = 2 * RH;
const files = readdirSync(DATA).filter((f) => !["days.json", "famous.json"].includes(f)).slice(0, 4);
const nines = await Promise.all(files.map((f) => decodeNine(JSON.parse(readFileSync(new URL(f, DATA), "utf8")))));

/** Every putt, hit at the line that goes in and a little beside, softer and harder. */
const putts = nines.flatMap(({ holes }) => holes.flatMap((hole) => Object.entries(hole.putts).flatMap(([mode, { ball, hole: cup }]) => {
  const rules = gameRules(RULES.at(-1), mode), v = solve(hole, ball, cup, rules.stimp, rules.cup);
  if (!v) return [];
  const a = Math.atan2(v[1], v[0]), s = Math.hypot(...v), L = Math.hypot(cup[0] - ball[0], cup[1] - ball[1]);
  return [0.93, 0.97, 1, 1.08, 1.25].flatMap((pace) => [-0.2, -0.13, -0.08, -0.04, 0, 0.04, 0.08, 0.13, 0.2].map((off) => {
    const r = roll(hole, ball, [s * pace * Math.cos(a + off / L), s * pace * Math.sin(a + off / L)], cup, rules.stimp, rules.cup), path = r.path.map((p) => [p[1], p[2]]);
    return { hole, ball, cup, r, path, least: Math.min(...path.map(([x, y]) => Math.hypot(x - cup[0], y - cup[1]))) };
  }));
})));

/** Plays a path on a clock of its own. Every frame, the looks it asked for, and how long it took. */
function play({ path, cup }, holed, { glides, at2d = Infinity }) {
  const shots = [], scene = { glides, draw: (f) => shots.push({ ...f, ms: now }) };
  let now = 0, step = null, ended = null;
  watch({
    scene, path, holed, cup, alive: () => true, next: (fn) => { step = fn; }, over: () => { ended = now; },
    look: (toward) => shots.push({ look: toward ?? "back", ms: now }), heard: { roll() {}, drop() {} },
    clock: { now: () => now, wait: (fn, ms) => { now += ms; fn(); }, buzz() {} },
  });
  while (ended === null) {
    const draw = step;
    step = null;
    if (now >= at2d) scene.glides = false;
    draw(now);
    if (ended === null) now += MS;
    assert.ok(now < 60000, "the putt never ends");
  }
  return { shots, ms: ended };
}
const close = putts.filter((p) => nearing(p.path, p.cup)), missed = close.filter((p) => !p.r.holed), wide = putts.filter((p) => !nearing(p.path, p.cup));

test("there are enough of each kind to say something", () => {
  assert.ok(missed.length > 300 && wide.length > 300 && close.length - missed.length > 300, [missed.length, wide.length, close.length].join());
});

test("a ball that passes within a cup of the edge is close, a wider one is not, and every ball that drops is", () => {
  for (const { r, least, path, cup } of putts) {
    assert.equal(Boolean(nearing(path, cup)), least <= RH + CUP, `${least}`);
    if (r.holed) assert.ok(nearing(path, cup).lip < path.length, "no ball drops before the rim");
  }
});

test("a ball that is hit away from the hole is not close, wherever it began", () => {
  assert.equal(nearing([[0.1, 0], [0.2, 0], [0.3, 0]], [0, 0]), null);
});

for (const glides of [true, false]) {
  test(`until the ball is at the rim, in and out look the same and run at the same speed (${glides ? "3D" : "2D"})`, () => {
    for (const p of close) {
      const { lip } = nearing(p.path, p.cup), [a, b] = [true, false].map((holed) => play(p, holed, { glides }).shots);
      const until = (shots) => shots.filter((f) => f.look || f.step <= lip).map(({ falls, trail, ...rest }) => JSON.stringify(rest)); // `falls` is for what comes after, and the path is the same one
      const [x, y] = [until(a), until(b).filter((f, k, all) => k < all.length - (all.at(-1).includes("back") ? 1 : 0))];
      assert.ok(x.length > 5);
      assert.deepEqual(x, y);
    }
  });
}

test("until the ball is at the rim, the 3D camera stands in the same place for in and out", () => {
  for (const { hole, ball, cup, path } of close.filter((_, k) => k % 7 === 0)) {
    const { lip } = nearing(path, cup), from = behindBall(hole, ball, cup, 358, 398), ground = surfaceOf(hole);
    const [a, b] = [true, false].map((holed) => planRoll({ ground, cup, path, holed, lip, from }));
    for (let q = 0; q <= lip; q += 3) assert.deepEqual(follow(a, q, 0, freshCam()), follow(b, q, 0, freshCam()));
  }
});

test("a miss wider than a cup plays in real time, with one frame for each", () => {
  for (const p of wide) for (const glides of [true, false]) {
    const { shots, ms } = play(p, false, { glides }), n = p.path.length - 1;
    assert.ok(shots.every((f) => f.phase === "roll" && Math.abs(f.step - Math.min(n, f.ms / 1000 / DT)) < 1e-9));
    assert.ok(ms <= n * DT * 1000 + MS + 450 + 1e-6);
  }
});

test("a close miss takes at most 0.7 seconds longer, and is back at full speed when it stops far from the hole", () => {
  let most = 0;
  for (const p of missed) for (const glides of [true, false]) {
    const n = p.path.length - 1, { shots, ms } = play(p, false, { glides });
    most = Math.max(most, ms - n * DT * 1000 - 450);
    const last = shots.filter((f) => f.phase === "roll" && f.step < n).slice(-2);
    if (n - nearing(p.path, p.cup).gone > 120) assert.ok(Math.abs((last[1].step - last[0].step) * DT * 1000 - MS) < 0.01);
  }
  assert.ok(most <= 700 + MS, `${most.toFixed(0)} ms`);
});

test("the 2D view goes to the cup once, and is back behind the ball when a miss is over", () => {
  for (const p of missed) for (const how of [{ glides: false }, { glides: true, at2d: p.path.length * DT * 900 }]) {
    const looks = play(p, false, how).shots.filter((f) => f.look).map((f) => (f.look === "back" ? "back" : "cup"));
    assert.ok(looks.length === 0 || looks.join() === "cup,back", looks.join());
    if (!how.glides) assert.equal(looks.length, 2);
  }
});

test("the word for a close one is So close, whatever else is true of it", () => {
  const miss = { holed: false, first: true, short: false, left: 0.4, ft: 10, side: "low" };
  assert.equal(call({ ...miss, close: {}, gimme: 3 }), "So close");
  assert.equal(call({ ...miss, close: null, gimme: 3 }), "Gimme");
  assert.equal(call({ ...miss, close: {}, gimme: 0, holed: true }), "In the hole");
});
