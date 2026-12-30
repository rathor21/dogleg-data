// How long a putt looks. The player judges it by eye, so the picture has to grow with the feet.
//
//   node --test site/nine-greens/tests/camera.test.mjs
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";

import { behindBall, canSee, onGround } from "../camera.js";
import { FT, RH, decodeNine } from "../greens.js";
import { arrowShapes, netRows, squareArrows } from "../scene.js";

const DATA = new URL("../data/", import.meta.url);
const VIEWS = [[350, 398], [280, 224], [434, 330], [833, 516]]; // a phone, the smallest phone, a phone held sideways, a laptop
const files = readdirSync(DATA).filter((f) => !["days.json", "famous.json"].includes(f));
const nines = await Promise.all(files.map((f) => decodeNine(JSON.parse(readFileSync(new URL(f, DATA), "utf8")))));
const putts = nines.flatMap(({ holes }, n) => holes.flatMap((hole) => Object.entries(hole.putts).map(([mode, { ball, hole: cup }]) => (
  { name: `${files[n]} ${hole.number} ${mode}`, hole, ball, cup, ft: Math.hypot(cup[0] - ball[0], cup[1] - ball[1]) / FT }))));

/** Each putt of the game as one view shows it, shortest first: pixels from ball to cup, and pixels to a meter at the cup. */
function seen(W, H) {
  return putts.map((p) => {
    const cam = behindBall(p.hole, p.ball, p.cup, W, H), from = onGround(cam, ...p.ball), to = onGround(cam, ...p.cup);
    return { ...p, cam, from, to, gap: Math.hypot(to[0] - from[0], to[1] - from[1]), size: cam.k / to[2] };
  }).sort((a, b) => a.ft - b.ft);
}

for (const [W, H] of VIEWS) test(`a longer putt looks longer, ${W} x ${H}`, () => {
  assert.ok(putts.length > 500);
  const all = seen(W, H);
  all.slice(1).forEach((p, k) => {
    const last = all[k];
    if (p.ft - last.ft < 0.5) return;
    assert.ok(p.gap > last.gap, `${p.name}, ${p.ft.toFixed(1)} ft, looks shorter than ${last.name}, ${last.ft.toFixed(1)} ft`);
    assert.ok(p.size < last.size, `the hole of ${p.name} looks nearer than the one of ${last.name}`);
  });
  const near = (ft) => all.find((p) => Math.abs(p.ft - ft) < 0.3);
  assert.ok(near(20).gap > 1.3 * near(10).gap, "20 feet looks much like 10");
  assert.ok(near(10).gap > 1.7 * near(4).gap, "10 feet looks much like 4");
});

for (const [W, H] of VIEWS) test(`the ball, the hole and the flag are in the picture, ${W} x ${H}`, () => {
  for (const { name, cam, cup, from, to, size } of seen(W, H)) {
    assert.ok(from[1] < H - 8, `${name}: the ball is cut off`);
    assert.ok(to[1] - 2.1 * size > 0, `${name}: the flag is cut off`);
    assert.ok(canSee(cam, ...cup), `${name}: a hump hides the hole`);
  }
});

test("the arrows of the cup's own square stay off the hole", () => {
  let some = 0;
  for (const { name, hole, ball, cup, cam } of seen(350, 398)) {
    const mark = squareArrows(hole, ball, cam, netRows(cam.L)[1], 0);
    if (!mark) continue;
    some++;
    for (const p of [0, 0.5, 1]) for (const [l, tip, r] of arrowShapes(mark, p)) for (const end of [l, r]) for (let t = 0; t <= 1; t += 0.1) {
      const [x, y] = [0, 1].map((i) => end[i] + (tip[i] - end[i]) * t - cup[i]), along = x * cam.ux + y * cam.uy, right = x * cam.uy - y * cam.ux;
      assert.ok(Math.hypot(x, y) > 2 * RH, `${name}: an arrow is on the hole`);
      assert.ok(along < 0 || Math.abs(right) > RH, `${name}: an arrow is behind the flagpole`);
    }
  }
  assert.ok(some > 300, `only ${some} putts have an arrow there`);
});
