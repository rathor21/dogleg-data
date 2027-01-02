// The camera of the 3D view on every kind of putt: it starts where the player aimed, stays over the ground, keeps the ball in the
// picture, never jumps, and comes back to the aiming view.
//
//   node --test site/nine-greens/tests/gl-camera.test.mjs
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";

import { behindBall, project } from "../camera.js";
import { surfaceOf } from "../gl/ground.js";
import { follow, freshCam, glide, planGlide, planRoll, poleGap } from "../gl/camera.js";
import { nearing, watch } from "../rolling.js";
import { DT, FT, STIMP, decodeNine, roll, solve } from "../greens.js";

const DATA = new URL("../data/", import.meta.url), EVERY = 4; // one putt in four, sixty frames a second
const files = readdirSync(DATA).filter((f) => !["days.json", "famous.json"].includes(f));
const nines = await Promise.all(files.map((f) => decodeNine(JSON.parse(readFileSync(new URL(f, DATA), "utf8")))));
const every = nines.flatMap(({ holes }, n) => holes.flatMap((hole) => Object.entries(hole.putts).map(([mode, { ball, hole: cup }]) => (
  { name: `${files[n]} ${hole.number} ${mode}`, hole, ball, cup, stimp: STIMP[mode] ?? 10, ft: Math.hypot(cup[0] - ball[0], cup[1] - ball[1]) / FT }))));
const putts = every.filter((p, k) => k % EVERY === 0 || p.ft < 4.3 || p.ft > 44);
// How hard and how far off, beside the putt that goes in.
const KINDS = { holed: [1, 0], short: [0.72, 0], long: [1.35, 0], wide: [1.05, 5], "by the edge": [1.06, 1.1], tapped: [0.3, 2], "too hard": [1.68, 6], wild: [1.4, 40] };
const [W, H] = [358, 398];

const rolls = Object.fromEntries(Object.entries(KINDS).map(([kind, [pace, deg]]) => [kind, putts.flatMap((p) => {
  const v = (p.answer ??= solve(p.hole, p.ball, p.cup, p.stimp));
  if (!v) return [];
  const a = Math.atan2(v[1], v[0]) + deg * Math.PI / 180, s = Math.hypot(...v) * pace, r = roll(p.hole, p.ball, [s * Math.cos(a), s * Math.sin(a)], p.cup, p.stimp);
  const path = r.path.map((q) => [q[1], q[2]]), from = behindBall(p.hole, p.ball, p.cup, W, H);
  const ground = surfaceOf(p.hole);
  return [{ ...p, r, path, from, ground, plan: planRoll({ ground, cup: p.cup, path, holed: r.holed, lip: nearing(path, p.cup)?.lip, from }) }];
})]));
/** The step of the path in each frame, at the speed the page shows it: a close putt plays its last stretch slower. */
function stepsOf({ path, r, cup }) {
  const steps = [];
  let now = 0, next = null, over = false;
  watch({
    scene: { glides: true, draw: (f) => { if (f.phase === "roll") steps.push(f.step); } }, path, holed: r.holed, cup, look() {}, alive: () => true, next: (fn) => { next = fn; },
    over: () => { over = true; }, clock: { now: () => now, wait: (fn) => fn(), buzz() {} },
  });
  for (; !over; now += 1000 / 60) next(now);
  return steps;
}
function* frames(p) {
  const cam = freshCam();
  for (const q of (p.steps ??= stepsOf(p))) yield [follow(p.plan, q, 0, cam), p.path[Math.floor(q)], q];
}
const angle = (a, b) => Math.acos(Math.min(1, a.reduce((s, v, i) => s + v * b[i], 0))) * 180 / Math.PI;

for (const [kind, all] of Object.entries(rolls)) {
  test(`${kind}: starts at the aiming view`, () => {
    assert.ok(all.length > 100);
    for (const { name, plan, from } of all) {
      const cam = follow(plan, 0, 0, freshCam());
      for (const part of ["eye", "f", "r", "u"]) assert.ok(cam[part].every((v, i) => Math.abs(v - from[part][i]) < 1e-9), `${name}: ${part}`);
      assert.ok(Math.abs(cam.k - from.k) < 1e-9);
    }
  });
  test(`${kind}: over the ground, with the ball in sight, clear of the pole and the trees`, () => {
    let out = 0, seen = 0;
    for (const p of all) for (const [cam, ball] of frames(p)) {
      const [x, y, z] = cam.eye, bz = p.ground(...ball) + 0.03;
      assert.ok(z - p.ground(x, y) > 0.25, `${p.name}: the eye is ${(z - p.ground(x, y)).toFixed(2)} m over the ground`);
      for (let t = 0.1; t < 0.95; t += 0.1) {
        const over = z + (bz - z) * t - p.ground(x + (ball[0] - x) * t, y + (ball[1] - y) * t);
        assert.ok(over > -0.01, `${p.name}: a hump hides the ball`);
      }
      assert.ok(poleGap(cam, p.cup) > 0.3, `${p.name}: the eye is ${poleGap(cam, p.cup).toFixed(2)} m from the pole`);
      const [px, py] = project({ ...cam, W, H }, ...ball, bz, 0.05);
      seen++;
      if (px < 0 || px > W || py < 0 || py > H) out++;
    }
    assert.ok(out <= seen * (kind === "holed" || kind === "short" ? 0 : 0.01), `the ball is out of the picture in ${out} of ${seen} frames`);
  });
  test(`${kind}: moves without a jump`, () => {
    for (const p of all) {
      let eye = null, way = null, speed = null;
      for (const [cam] of frames(p)) {
        if (eye) {
          const now = cam.eye.map((v, i) => (v - eye[i]) * 60);
          assert.ok(Math.hypot(...now) < 18, `${p.name}: ${Math.hypot(...now).toFixed(1)} m a second`);
          assert.ok(angle(cam.f, way) * 60 < 200, `${p.name}: turns ${(angle(cam.f, way) * 60).toFixed(0)} degrees a second`);
          if (speed) assert.ok(Math.hypot(...now.map((v, i) => v - speed[i])) < 1.8, `${p.name}: a jerk of ${Math.hypot(...now.map((v, i) => v - speed[i])).toFixed(2)} m a second in one frame`);
          speed = now;
        }
        [eye, way] = [[...cam.eye], [...cam.f]];
      }
    }
  });
}

test("the end of a miss shows the ball and the cup", () => {
  let some = 0;
  for (const kind of ["short", "long", "wide", "by the edge", "tapped"]) for (const { name, r, path, plan, cup, ground } of rolls[kind]) {
    if (r.holed || Math.hypot(r.end[0] - cup[0], r.end[1] - cup[1]) > 3.5 || path.length * DT < 1.5) continue;
    some++;
    const cam = { ...follow(plan, path.length - 1, 0, freshCam()), W, H };
    for (const spot of [r.end, cup]) {
      const [x, y] = project(cam, ...spot, ground(...spot), 0.05);
      assert.ok(x > 0 && x < W && y > 0 && y < H, `${name}, ${kind}: at ${x.toFixed(0)}, ${y.toFixed(0)}`);
    }
  }
  assert.ok(some > 100, `only ${some}`);
});

test("the ball is never giant", () => {
  for (const all of Object.values(rolls)) for (const p of all) for (const [cam, ball] of frames(p)) {
    const deep = project({ ...cam, W, H }, ...ball, p.ground(...ball), 0.05)[2];
    assert.ok(0.0213 * cam.k / deep < 0.08 * H, `${p.name}: ${(0.0213 * cam.k / deep).toFixed(0)} px`);
  }
});

test("after a miss it turns back to the aiming view, over the ground, and ends on it to the last digit", () => {
  for (const all of Object.values(rolls)) for (const { name, r, path, plan, hole, cup, ground } of all) {
    if (r.holed || Math.hypot(r.lie[0] - cup[0], r.lie[1] - cup[1]) < 0.3) continue;
    const from = follow(plan, path.length - 1, 0, freshCam()), to = behindBall(hole, r.lie, cup, W, H), way = planGlide({ ground, ball: r.lie, from, to }), first = glide(way, 0, freshCam());
    assert.ok(way.ms < 1200);
    assert.ok(Math.hypot(...first.eye.map((v, i) => v - from.eye[i])) < 0.35, `${name}: jumps at the start`);
    for (let t = 0; t < 1; t += 0.05) {
      const { eye } = glide(way, t, freshCam());
      assert.ok(eye[2] - ground(eye[0], eye[1]) > 0.25, name);
    }
    const near = glide(way, 0.9999, freshCam()), last = glide(way, 1, freshCam());
    assert.ok(Math.hypot(...near.eye.map((v, i) => v - to.eye[i])) < 0.02, `${name}: jumps at the end`);
    for (const part of ["eye", "f", "r", "u"]) assert.deepEqual(last[part], to[part]);
  }
});
