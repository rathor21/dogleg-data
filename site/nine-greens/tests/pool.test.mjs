// The pool of greens tournaments deal from: the files are as they were published, every putt is fair and goes in, and the roll is as it was.
//
//   node --test site/nine-greens/tests/pool.test.mjs
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { availableParallelism } from "node:os";
import { test } from "node:test";
import { Worker } from "node:worker_threads";

import { FT, decodeNine, gameRules, onGreen, roll, rulesFor, slope } from "../greens.js";

const read = (path) => readFileSync(new URL(path, import.meta.url)), json = (path) => JSON.parse(read(path));
const files = readdirSync(new URL("../pool/", import.meta.url)).sort(), names = files.filter((f) => f !== "index.json").map((f) => f.slice(0, -5));
const index = json("../pool/index.json"), pool = new Map();
for (const name of names) pool.set(name, await decodeNine(json(`../pool/${name}.json`)));
const greens = [...pool].filter(([, d]) => !d.famous), famous = [...pool].filter(([, d]) => d.famous);
const { stimp, cup: wide } = gameRules(rulesFor("", 3), "regular"); // tournaments play by row 3 of RULES

test("a published green never changes", () => {
  const hashes = json("pool-hashes.json"), sha = (f) => createHash("sha256").update(read(`../pool/${f}`)).digest("hex");
  const changed = Object.keys(hashes).filter((f) => !files.includes(f) || sha(f) !== hashes[f]);
  assert.deepEqual(changed, [], "A published green never changes. Give the new one a new name.");
  assert.deepEqual(files.filter((f) => f !== "index.json" && !hashes[f]), [], "A new green needs its hash. Run analysis/023-nine-greens/greens/pins.py.");
});

test("every putt of every green goes in, and its start line turns less than 18 degrees", async () => {
  const many = availableParallelism(), share = (k) => names.filter((_, i) => i % many === k);
  const putts = (await Promise.all(Array.from({ length: many }, (_, k) => new Promise((done, fail) => {
    new Worker(new URL("pool-solve.mjs", import.meta.url), { workerData: share(k) }).on("message", done).on("error", fail);
  })))).flat();
  assert.equal(putts.length, 162 * 54 + 19);
  assert.deepEqual(putts.filter((p) => !p.drops).map((p) => p.putt), []);
  assert.deepEqual(putts.filter((p) => p.turnDeg >= 18 && !p.putt.startsWith("fp")).map((p) => p.putt), []);
});

/** Meters from a spot to the edge of the green. */
function toEdge({ green }, x, y) {
  let best = Infinity, [x1, y1] = green.at(-1);
  for (const [x2, y2] of green) {
    const dx = x2 - x1, dy = y2 - y1, q = dx * dx + dy * dy, t = q ? Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / q)) : 0;
    best = Math.min(best, Math.hypot(x - x1 - t * dx, y - y1 - t * dy));
    [x1, y1] = [x2, y2];
  }
  return best;
}
const steep = (hole, x, y) => 100 * Math.hypot(...slope(hole, x, y));

test("each green has six fair putts of each length, no two from one spot to one hole", () => {
  assert.equal(greens.length, 162);
  const wrong = [];
  for (const [name, { pins, holes: [hole] }] of greens) {
    assert.deepEqual(pins.map((p) => p[4]), [4, 5, 6, 8, 10, 12, 14, 25, 35].flatMap((ft) => Array(6).fill(ft)), name);
    pins.forEach(([bx, by, hx, hy, ft], k) => {
      const long = Math.hypot(hx - bx, hy - by), n = Math.max(4, Math.ceil(long / 0.25)), say = (what) => wrong.push(`${name} ${k}, ${ft} ft: ${what}`);
      if (Math.abs(long - ft * FT) > 0.002) say(`${long / FT} ft long`);
      if (!onGreen(hole, bx, by) || !onGreen(hole, hx, hy)) say("off the green");
      if (toEdge(hole, hx, hy) < 3.505) say("the hole is too near the edge");
      if (toEdge(hole, bx, by) < 1.505) say("the ball is too near the edge");
      const around = [[hx, hy], ...[0.3, 0.6, 0.9].flatMap((r) => Array.from({ length: 16 }, (_, a) => [hx + r * Math.cos(a * Math.PI / 8), hy + r * Math.sin(a * Math.PI / 8)]))];
      if (around.some((p) => steep(hole, ...p) >= 3.1)) say("too steep at the hole");
      for (let i = 0; i <= n; i++) if (steep(hole, bx + (hx - bx) * i / n, by + (hy - by) * i / n) >= 6) { say("too steep on the line"); break; }
      for (const [cx, cy, jx, jy, other] of pins.slice(0, k)) if (other === ft && Math.hypot(bx - cx, by - cy) < 1.5 && Math.hypot(hx - jx, hy - jy) < 1.5) say("the same putt again");
    });
  }
  assert.deepEqual(wrong, []);
});

test("the famous putts are those of the game, and six name the green of the pool they lie on", () => {
  const rows = new Map(json("../data/famous.json").putts.map((p) => [p.id, p]));
  assert.deepEqual(famous.map(([name]) => name), Array.from({ length: 19 }, (_, k) => `fp${String(k + 1).padStart(2, "0")}`));
  assert.equal(new Set(famous.map(([, d]) => d.famous)).size, 19);
  for (const [name, d] of famous) {
    const { ball, hole } = json(`../data/famous-${d.famous}.json`).holes[0].putts.regular;
    assert.deepEqual(d.pins, [[...ball, ...hole, rows.get(d.famous).ft]], `${name}, ${d.famous}`);
  }
  const on = famous.filter(([, d]) => d.on);
  assert.deepEqual(Object.fromEntries(on.map(([, d]) => [d.famous, d.on])), { "woods-2008": "ts18", "rahm-2021": "ts17", "morikawa-2020": "hp16", "lowry-2025": "bb18", "scheffler-2022": "sc18", "kaymer-2010": "ws18" });
  for (const [name, d] of on) {
    const [a, b] = [d.holes[0], pool.get(d.on).holes[0]];
    assert.deepEqual([a.course, a.number, a.green, a.x0, a.y0, a.z_mm], [b.course, b.number, b.green, b.x0, b.y0, b.z_mm], `${name} and ${d.on} are one green`);
  }
});

test("the index says what is in the files", () => {
  const { lengths, courses, greens: counts, famous: on } = index;
  assert.deepEqual(Object.keys(counts), greens.map(([name]) => name));
  assert.equal(Object.keys(courses).length, 9);
  for (const [name, { course, license, surveys, pins, holes }] of greens) {
    assert.match(name, /^(?!fp)[a-z]{2}[0-9]{2}$/);
    assert.deepEqual([courses[name.slice(0, 2)], +name.slice(2), license, surveys.map((s) => s.course), holes.length], [course, holes[0].number, "ODbL-1.0", [course], 1], name);
    assert.ok(surveys[0].dataset && surveys[0].flown, name);
    assert.deepEqual(pins.map((p) => p[4]), lengths.flatMap((ft, k) => Array(counts[name][k]).fill(ft)), name);
    assert.ok(pins.length <= 62, `${name}: a putt is one sign of 0-9A-Za-z`);
  }
  assert.deepEqual(on, Object.fromEntries(famous.map(([name, d]) => [name, { id: d.famous, ...(d.on && { on: d.on }) }])));
});

test("200 strokes end where they did on the day the pool was made", () => {
  const strokes = json("pool-strokes.json"), near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) <= 1e-9;
  assert.equal(strokes.length, 200);
  for (const s of strokes) {
    const { pins, holes: [hole] } = pool.get(s.green), [bx, by, hx, hy] = pins[s.pin], r = roll(hole, [bx, by], s.v, [hx, hy], stimp, wide);
    assert.ok(r.holed === s.holed && near(r.end, s.end) && near(r.lie, s.lie), `${s.green} ${s.pin}: the roll has changed. A tournament under way would give other balls than it did.`);
  }
});

test("a round's greens load as fast as today's nine", () => {
  const sizes = names.map((name) => read(`../pool/${name}.json`).length).sort((a, b) => a - b), middle = sizes[sizes.length >> 1];
  assert.ok(middle <= 12288, `the middle file is ${middle} bytes`);
  assert.ok(sizes.at(-1) <= 21504, `the largest file is ${sizes.at(-1)} bytes`);
  assert.ok(read("../pool/index.json").length <= 8192, `index.json is ${read("../pool/index.json").length} bytes`);
});
