// A putt on its way: every ball that comes to the cup is shown slowly, in or out, and the ball on screen keeps to the path the model gave.
//
//   node --test site/nine-greens/tests/rolling.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { DT, FT, IN, RH, decodeNine, roll, rulesFor, solve } from "../greens.js";
import { closest, nearCup, watch } from "../rolling.js";

const { holes } = await decodeNine(JSON.parse(readFileSync(new URL("../data/torrey-pines-north-front.json", import.meta.url), "utf8")));
const { stimp, cup: wide } = { stimp: rulesFor("20270106").stimp.regular, cup: rulesFor("20270106").cup.regular };
/** A putt on hole `k`, `turn` radians off the one that goes in and `pace` times as fast. */
function putt(k, turn = 0, pace = 1) {
  const { ball, hole: cup } = holes[k].putts.regular, v = solve(holes[k], ball, cup, stimp, wide), c = Math.cos(turn) * pace, s = Math.sin(turn) * pace;
  const r = roll(holes[k], ball, [v[0] * c - v[1] * s, v[0] * s + v[1] * c], cup, stimp, wide);
  return { cup, holed: r.holed, path: r.path.map((p) => [p[1], p[2]]) };
}
/** Plays it on a clock of 60 frames a second. Gives each frame, and the turns of the view. */
async function play({ path, cup, holed }, glides = false) {
  const frames = [], looks = [], calls = [];
  let fn = null, over = false, dropped = 0;
  watch({ scene: { glides, draw: (f) => frames.push(f) }, path, holed, cup, look: (way) => looks.push(way), alive: () => true, next: (f) => { fn = f; }, over: () => { over = true; }, heard: { roll: (v) => calls.push(v), drop: () => { dropped++; } } });
  for (let t = 0; fn && t < 60000; t += 1000 / 60) { const go = fn; fn = null; go(t); }
  for (let n = 0; n < 60 && !over; n++) await new Promise((done) => setTimeout(done, 20));
  return { frames, looks, calls, over, dropped };
}
const MISSES = holes.flatMap((_, k) => [[0.03, 1.02], [-0.03, 1.02], [0.02, 1.15], [0, 0.97], [0.05, 1], [0, 1.1]].map(([turn, pace]) => putt(k, turn, pace))).filter((p) => !p.holed);

test("a miss that comes to the cup slows down there as a holed putt does", async () => {
  const near = MISSES.filter((p) => nearCup(p.path, p.cup, false)), frames = (p) => play(p, true).then((r) => r.frames);
  assert.ok(near.length > 8, `only ${near.length} near misses`);
  for (const p of [...near.slice(0, 6), putt(0), putt(4)]) {
    const all = await frames(p), { from, past } = nearCup(p.path, p.cup, p.holed), steps = all.filter((f) => f.phase === "roll").map((f) => f.step), fast = steps.slice(1).map((q, i) => [q, (q - steps[i]) * DT * 60]);
    for (const [q, pace] of fast) assert.ok(pace <= 1.0001, `faster than real time at ${q}`);
    const late = fast.filter(([q]) => q > from && q < past).at(-1);
    if (late && (past - from) * DT > 0.35) assert.ok(late[1] < 0.55, `${p.holed ? "a holed putt" : "a miss"} plays at ${late[1].toFixed(2)} of real time by the cup`);
  }
});

test("whether a ball counts as near is settled as it comes near, so a twin that goes in and one that stays out look alike", () => {
  let twins = 0;
  for (const p of [0, 1, 2, 4, 6, 7].map((k) => putt(k))) {
    assert.ok(p.holed);
    const own = nearCup(p.path, p.cup, true), [a, b] = [p.path.at(-3), p.path.at(-2)], on = [...p.path.slice(0, -1), ...Array.from({ length: 40 }, (_, i) => [b[0] + (b[0] - a[0]) * (i + 1), b[1] + (b[1] - a[1]) * (i + 1)])];
    const other = nearCup(on, p.cup, false); // the same ball, had the cup not been there
    assert.equal(other?.from, own.from);
    twins++;
  }
  assert.equal(twins, 6);
});

test("the ball on screen is the ball of the model, and the view comes back from the cup", async () => {
  for (const p of [...MISSES.slice(0, 12), putt(0), putt(3)]) for (const glides of [false, true]) {
    const { frames, looks, over, dropped } = await play(p, glides);
    assert.ok(over);
    assert.equal(dropped, p.holed ? 1 : 0);
    for (const f of frames) {
      const j = Math.min(p.path.length - 2, Math.floor(f.step)), w = f.step - j, at = [0, 1].map((i) => p.path[j][i] + (p.path[j + 1][i] - p.path[j][i]) * w);
      assert.ok(Math.hypot(f.at[0] - at[0], f.at[1] - at[1]) < (f.drop == null ? 1e-9 : 0.15));
    }
    if (glides) assert.equal(looks.length, 0);
    else if (!p.holed) assert.ok(looks.length % 2 === 0 && (looks.at(-1) ?? null) === null, "a miss leaves the view over the cup");
  }
});

test("closest() is the nearest the ball comes, between the steps too", () => {
  assert.ok(Math.abs(closest([[-1, 0.1], [1, 0.1]], [0, 0]) - 0.1) < 1e-12);
  assert.equal(closest([[0, 0], [1, 0]], [3, 0]), 2);
  for (const p of MISSES) assert.ok(closest(p.path, p.cup) <= Math.min(...p.path.map(([x, y]) => Math.hypot(x - p.cup[0], y - p.cup[1]))) + 1e-12);
  assert.ok(RH > 2 * IN && FT > 0);
});
