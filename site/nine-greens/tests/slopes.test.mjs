// How steep a putt is said to be, and what the walk to the hole shows.
//
//   node --test site/nine-greens/tests/slopes.test.mjs
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";

import { behindBall, canSee, onGround, onTheWay } from "../camera.js";
import { FT, IN, decodeNine, height } from "../greens.js";
import { createFiller } from "../passing.js";
import { createFlat, squareArrows } from "../scene.js";
import { ARROW, GROUND, MOST_ARROWS, climb, stepOf } from "../slopes.js";
import { STEEP, puttWords, sideWords } from "../view.js";
import { WALK_FROM } from "../walk.js";

const DATA = new URL("../data/", import.meta.url);
const files = readdirSync(DATA).filter((f) => !["days.json", "famous.json"].includes(f));
const nines = await Promise.all(files.map((f) => decodeNine(JSON.parse(readFileSync(new URL(f, DATA), "utf8")))));
const putts = nines.flatMap(({ holes }, n) => holes.flatMap((hole) => Object.entries(hole.putts).map(([mode, { ball, hole: cup }]) => (
  { name: `${files[n]} ${hole.number} ${mode}`, hole, ball, cup, L: Math.hypot(cup[0] - ball[0], cup[1] - ball[1]) }))));
/** A plane that climbs `pct` percent to the north. */
const plane = (pct) => ({ nx: 41, ny: 41, x0: -10, y0: -10, step: 0.5, z_mm: Array.from({ length: 41 * 41 }, (_, k) => Math.floor(k / 41) * 5 * pct + 5000) });

test("each step has a color on the green, a color on the map and a word", () => {
  for (const list of [ARROW, GROUND, STEEP]) assert.equal(list.length, MOST_ARROWS + 1);
  assert.equal(new Set(ARROW.slice(1)).size, MOST_ARROWS);
  assert.equal(new Set(GROUND).size, MOST_ARROWS + 1);
  const css = readFileSync(new URL("../nine.css", import.meta.url), "utf8");
  for (const color of GROUND) assert.match(css, new RegExp(`\\.key i[^}]*background: ${color}`), `${color} is not in the key of the map`);
});

test("the gauge goes by steepness, not by inches", () => {
  const at = (pct, ft) => climb(plane(pct), [0, 0], [0, ft * FT]);
  assert.deepEqual([1, 2, 3, 4, 6].map((pct) => at(pct, 10).step), [1, 2, 3, 4, 4]);
  assert.equal(at(-3, 10).step, 3);
  assert.ok(at(-3, 10).up < 0 && at(3, 10).up > 0);
  assert.equal(at(2, 5).step, at(2, 25).step); // the same hill, and five times the inches
  assert.equal(at(0, 20).step, 0);
});

test("on every putt the gauge shows when the tile names a rise, and only then", () => {
  const steps = new Set();
  for (const { name, hole, ball, cup } of putts) {
    const { up, step } = climb(hole, ball, cup), { rise } = puttWords({ mode: "regular", ground: hole, ball, cup, ft: null });
    steps.add(step);
    assert.equal(step > 0, /[▲▼]/.test(rise), `${name}: ${rise}, step ${step}`);
    if (step) assert.equal(up > 0, rise.startsWith("▲"), name);
    assert.ok(sideWords(up).includes(step ? `${rise.match(/\d+/)[0]} in ${up > 0 ? "above" : "below"} the ball` : "level with the ball"), `${name}: ${sideWords(up)}`);
  }
  assert.equal(steps.size, MOST_ARROWS + 1, "the calendar has putts of every step");
});

test("the walk starts at the aiming view and ends a step before the hole", () => {
  for (const [W, H] of [[350, 260], [280, 180], [833, 516]]) for (const { name, hole, ball, cup, L } of putts.filter((p) => p.L >= WALK_FROM)) {
    const home = behindBall(hole, ball, cup, W, H), first = onTheWay(hole, ball, cup, 0, W, H), last = onTheWay(hole, ball, cup, 1, W, H);
    for (const key of ["eye", "f", "r", "u"]) home[key].forEach((v, i) => assert.ok(Math.abs(v - first[key][i]) < 1e-9, `${name}: the walk starts with a jump`));
    assert.equal(first.L, L);
    const far = onGround(home, ...cup), near = onGround(last, ...cup);
    assert.ok(near[2] < 5.2 && near[2] > 3.6, `${name}: the walk ends ${near[2].toFixed(1)} m from the hole`);
    if (L > 7) assert.ok(last.k / near[2] > 2 * home.k / far[2], `${name}: the last arrows are not twice as large`);
    for (let s = 0.1; s <= 1; s += 0.1) {
      const cam = onTheWay(hole, ball, cup, s, W, H), at = onGround(cam, ...cup);
      assert.ok(at && at[0] > 0 && at[0] < W && at[1] > 0 && at[1] < H, `${name}: the hole leaves the picture at ${s.toFixed(1)}`);
      assert.ok(canSee(cam, ...cup), `${name}: a hump hides the hole at ${s.toFixed(1)}`);
      assert.ok(cam.eye[2] - height(hole, cam.eye[0], cam.eye[1]) * 2.5 > 1, `${name}: the eye is in the ground at ${s.toFixed(1)}`);
    }
  }
});

test("the squares keep their arrows on the way", () => {
  for (const { hole, ball, cup, L } of putts.slice(0, 120)) {
    const home = behindBall(hole, ball, cup, 350, 260), way = onTheWay(hole, ball, cup, 0.7, 350, 260);
    for (const along of [L, L - 0.9144]) {
      const [a, b] = [home, way].map((cam) => squareArrows(hole, ball, { ...cam, L }, along, 0));
      assert.equal(a?.n, b?.n);
      if (a) a.mid.forEach((v, i) => assert.ok(Math.abs(v - b.mid[i]) < 1e-9));
    }
  }
});

test("a hump hides the same spots as a walk over the whole line of sight", () => {
  let hidden = 0, all = 0;
  for (const { hole, ball, cup } of putts.slice(0, 200)) for (const s of [0, 0.5, 1]) {
    const cam = onTheWay(hole, ball, cup, s, 350, 260), { eye } = cam;
    for (let k = 0; k < 40; k++) {
      const x = cup[0] + 9 * Math.cos(k), y = cup[1] + 9 * Math.sin(k), z = height(hole, x, y) * 2.5 + 0.05, steps = Math.min(60, Math.ceil(Math.hypot(x - eye[0], y - eye[1]) / 0.4));
      let clear = true;
      for (let n = 1; n < steps && clear; n++) { const t = n / steps; clear = height(hole, x + (eye[0] - x) * t, y + (eye[1] - y) * t) * 2.5 <= z + (eye[2] - z) * t; }
      assert.equal(canSee(cam, x, y), clear);
      all++;
      if (!clear) hidden++;
    }
  }
  assert.ok(hidden > all / 100, "nothing was hidden, so nothing was tested");
});

test("the filler covers each pixel of a strip of shapes once, and stays in the picture", () => {
  const { pixels, xs, ys, shape, oval } = createFiller(40, 30), put = (spots, color) => { spots.forEach(([x, y], k) => { xs[k] = x; ys[k] = y; }); shape(spots.length, color); };
  put([[3.2, 4.1], [20.7, 6.3], [18.4, 21.9], [5.1, 19.2]], 1);
  put([[20.7, 6.3], [36.9, 3.3], [33.3, 25.8], [18.4, 21.9]], 2); // shares a side with the first
  const at = (x, y) => pixels[y * 40 + x];
  for (let y = 9; y < 18; y++) { const row = Array.from({ length: 24 }, (_, k) => at(k + 7, y)); assert.ok(!row.includes(0), `a gap in row ${y}: ${row}`); }
  assert.deepEqual([at(1, 10), at(10, 10), at(28, 10), at(39, 10)], [0, 1, 2, 0]);
  put([[-50, -50], [90, -50], [90, 90], [-50, 90]], 3);
  assert.ok(pixels.every((p) => p === 3));
  pixels.fill(0);
  oval(20, 15, 8, 5, 4);
  const n = pixels.filter((p) => p === 4).length;
  assert.ok(Math.abs(n - Math.PI * 40) < 8, `${n} pixels`);
  oval(0, 0, 90, 90, 5);
});

test("steps are the arrows a player counts", () => assert.deepEqual([0, 0.49, 0.5, 1.49, 1.5, 2.5, 3.5, 9].map(stepOf), [0, 0, 1, 1, 2, 3, 4, 4]));

test("the 3D view draws every step of the walk, also where the ball passes the eye", () => {
  const ink = new Proxy({}, { get: (own, key) => own[key] ?? (key === "getTransform" ? () => ({ a: 1, d: 1, e: 0, f: 0 }) : key === "measureText" ? () => ({ width: 10 }) : () => {}), set: (own, key, value) => { own[key] = value; return true; } });
  globalThis.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} arc() {} addPath() {} };
  const canvas = { getContext: () => ink }, tag = { hidden: true };
  for (const hole of nines[0].holes) {
    const { ball, hole: cup } = hole.putts.regular, scene = createFlat(canvas, tag, () => [357, 380, 2]);
    scene.over(true);
    scene.show({ hole, ball, cup, major: true, plain: false, tint: { ball: "#fff", flag: "#f6b3c6" }, heat: 0, unit: "cups", rules: { gimmeFt: 2 }, toward: null });
    for (let n = 0; n <= 4000; n++) scene.draw({ phase: "aim", at: ball, aim: null, grid: false, beat: null, walk: scene.stand(n / 4000, true) });
  }
});
