// The ground of the 3D view as triangles and masks: it follows the survey, has no gaps, and puts each kind of ground where the map has it.
//
//   node --test site/nine-greens/tests/gl-ground.test.mjs
import assert from "node:assert/strict";
import { readFileSync, statSync, readdirSync } from "node:fs";
import { test } from "node:test";

import { STEEPER } from "../camera.js";
import { inside, loadGame } from "../course.js";
import { BUDGET } from "../gl/budget.js";
import { FLOATS, MASK, farMask, landMesh, nearMask, surveyMesh } from "../gl/ground.js";
import { height } from "../greens.js";

globalThis.fetch = async (url) => ({ ok: true, json: async () => JSON.parse(readFileSync(new URL(url), "utf8")) });
const DATA = new URL("../data/", import.meta.url), names = readdirSync(DATA).filter((f) => /-(front|back)\.json$/.test(f)).map((f) => f.slice(0, -5));
const { putts } = JSON.parse(readFileSync(new URL("famous.json", DATA), "utf8")), rows = new Map(putts.map((p) => [p.id, p])), holes = [];
for (const regular of names) for (const h of (await loadGame("regular", { regular }, rows)).holes) holes.push([`${regular} ${h.number}`, h]);
for (const { id } of putts) holes.push([id, (await loadGame("famous", { famous: id }, rows)).holes[0]]);
for (const h of (await loadGame("practice", {}, rows)).holes) holes.push([`practice ${h.number}`, h]);

const point = ({ points }, i) => points.subarray(i * FLOATS, i * FLOATS + 3);

test("every hole becomes triangles within the budget, and each point of a triangle exists", () => {
  assert.ok(holes.length > 270, `${holes.length} holes`);
  for (const [name, hole] of holes) {
    const survey = surveyMesh(hole), land = landMesh(hole);
    assert.ok((survey.index.length + land.index.length) / 3 < BUDGET.triangles - 3000, name);
    for (const mesh of [survey, land]) {
      assert.ok(mesh.points.length / FLOATS < 65536, name);
      assert.ok(mesh.index.every((i) => i < mesh.points.length / FLOATS), name);
      for (let i = 0; i < mesh.points.length; i++) if (i % FLOATS !== 3) assert.ok(Number.isFinite(mesh.points[i]), name);
    }
  }
});

test("the surface is the one the ball rolls on, to a centimeter as drawn", () => {
  for (const [name, hole] of holes) {
    const mesh = surveyMesh(hole);
    for (let t = 0; t < mesh.index.length; t += 3 * 17) {
      const [a, b, c] = [0, 1, 2].map((k) => point(mesh, mesh.index[t + k])), at = [0, 1, 2].map((i) => (a[i] + b[i] + c[i]) / 3);
      const off = Math.abs(at[2] - height(hole, at[0], at[1]) * STEEPER), green = inside(hole.green, at[0], at[1]);
      assert.ok(off < (green ? 0.012 : 0.05), `${name}: ${(off * 100).toFixed(1)} cm at ${at[0].toFixed(1)}, ${at[1].toFixed(1)}`);
    }
  }
});

test("the survey is covered once, with no gap and no overlap", () => {
  for (const [name, hole] of holes) {
    const { points, index } = surveyMesh(hole);
    let area = 0;
    for (let t = 0; t < index.length; t += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => index[t + k] * FLOATS), size = ((points[b] - points[a]) * (points[c + 1] - points[a + 1]) - (points[c] - points[a]) * (points[b + 1] - points[a + 1])) / 2;
      assert.ok(size > 0, `${name}: a triangle is inside out`);
      area += size;
    }
    assert.ok(Math.abs(area - (hole.nx - 1) * (hole.ny - 1) * hole.step ** 2) < 0.01, `${name}: ${area}`);
  }
});

test("the land starts on the edge of the survey, point for point", () => {
  for (const [name, hole] of holes) {
    const survey = surveyMesh(hole), land = landMesh(hole), key = (p) => `${p[0].toFixed(4)},${p[1].toFixed(4)}`, edge = new Map();
    for (let j = 0; j < hole.ny; j++) for (let i = 0; i < hole.nx; i++) if (!i || !j || i === hole.nx - 1 || j === hole.ny - 1) { const p = point(survey, j * hole.nx + i); edge.set(key(p), p[2]); }
    for (let k = 0; k < edge.size; k++) { const p = point(land, k); assert.equal(edge.get(key(p)), p[2], name); }
    const sides = new Map(); // each side of a triangle is shared by two, but for the rim and the horizon
    for (let t = 0; t < land.index.length; t += 3) for (let k = 0; k < 3; k++) {
      const s = [land.index[t + k], land.index[t + (k + 1) % 3]].sort((a, b) => a - b).join();
      sides.set(s, (sides.get(s) ?? 0) + 1);
    }
    const last = land.points.length / FLOATS - Math.ceil(edge.size / 6);
    for (const [s, n] of sides) {
      const [a, b] = s.split(",").map(Number);
      assert.equal(n, (a < edge.size && b < edge.size) || (a >= last && b >= last) ? 1 : 2, `${name}: side ${s}`);
    }
  }
});

test("the masks say what the map says", () => {
  const LAYERS = [["putting"], ["bunker"], ["fairway", "tee", "green"], ["water"]];
  for (const [name, hole] of holes.filter((_, k) => k % 5 === 0)) for (const [mask, shapes] of [[nearMask(hole), hole.cover.layers], [farMask(hole), hole.shapes]]) {
    const [x0, y0, x1, y1] = mask.box, wide = (x1 - x0) / MASK;
    for (let n = 0; n < 400; n++) {
      const i = (n * 7919) % MASK, j = (n * 104729) % MASK, x = x0 + (i + 0.5) * wide, y = y0 + (j + 0.5) * wide;
      LAYERS.forEach((kinds, k) => {
        const v = mask.data[(j * MASK + i) * 4 + k];
        if (Math.abs(v - 127.5) < 4) return; // on the edge
        assert.equal(v > 127, shapes.some((s) => kinds.includes(s.kind) && inside(s.outline, x, y)), `${name}: ${kinds} at ${x.toFixed(1)}, ${y.toFixed(1)}`);
      });
    }
  }
});

test("the files of the 3D view stay small", () => {
  const dir = new URL("../gl/", import.meta.url), bytes = readdirSync(dir).filter((f) => f.endsWith(".js")).reduce((s, f) => s + statSync(new URL(f, dir)).size, 0);
  assert.ok(bytes < BUDGET.moduleBytes, `${bytes} bytes`);
});
