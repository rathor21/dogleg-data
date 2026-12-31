// The finish: what counts as a new best round, and the parts of the shows that need no screen.
//
//   node --test site/nine-greens/tests/finish.test.mjs
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { test } from "node:test";

import { OPENING_MS, linedGround } from "../finish/opening.js";
import { LIFE, RISE, SHELLS, SHOW_MS, glow, palette } from "../finish/sparks.js";
import { GROUND_F, GROUND_V } from "../gl/shaders.js";
import { TINTS, newBest } from "../record.js";

const nine = (total) => Array.from({ length: 9 }, (_, k) => Math.floor(total / 9) + (k < total % 9 ? 1 : 0));
const round = (d, total, m = "regular") => ({ d, m, s: nine(total) });
const byDay = (e) => (e.d < "20261231" ? 1 : 2);
const best = (list, total, { m = "regular", rules = 2, rulesOf = byDay, before = null } = {}) => newBest([...list, round("20270110", total, m)], round("20270110", total, m), rules, rulesOf, before);

test("fewer putts than every round before it is a best round, a tie and a first round are none", () => {
  const list = [round("20270108", 18), round("20270109", 16)];
  assert.equal(best(list, 15), true);
  assert.equal(best(list, 16), false);
  assert.equal(best(list, 17), false);
  assert.equal(best([], 9), false);
});

test("each game has its own best", () => {
  assert.equal(best([round("20270109", 20, "major")], 12), false);
  assert.equal(best([round("20270109", 12), round("20270109", 20, "major")], 18, { m: "major" }), true);
});

test("the first round of the easier game does not beat the harder one, and a harder round stays in the way", () => {
  assert.equal(best([round("20261230", 20)], 12), false);
  assert.equal(best([round("20261230", 20), round("20270109", 16)], 15), true);
  assert.equal(best([round("20261230", 14), round("20270109", 16)], 15), false);
});

test("a round begun under the old rules on the first day of the new ones is an old one", () => {
  const list = [round("20261231", 18)];
  assert.equal(best(list, 13), true);
  assert.equal(best(list, 13, { rulesOf: () => 1 }), false);
});

test("sums from the first release count by their best level", () => {
  const list = [round("20270109", 16)], before = (level) => ({ regular: { rounds: 3, putts: 48, best: level } });
  assert.equal(best(list, 15, { before: before(-10) }), false);
  assert.equal(best(list, 15, { before: before(31) }), true);
  assert.equal(best(list, 15, { before: before(null) }), true);
});

test("the fireworks end in time, after their last spark", () => {
  const last = Math.max(...SHELLS.map((s) => s.t)) + LIFE;
  assert.ok(last * 1000 <= SHOW_MS && SHOW_MS <= 3000, `${last} s and ${SHOW_MS} ms`);
  assert.ok(Math.min(...SHELLS.map((s) => s.t)) >= RISE, "a shell climbs before the show begins");
  assert.ok(glow(-0.1) === 0 && glow(LIFE) < 1e-9 && glow(0) > glow(0.5));
  for (const { t } of SHELLS) assert.ok(SHELLS.filter((s) => s.t >= t && s.t < t + 1).length <= 3, `more than three flashes in the second from ${t}`);
  assert.ok(OPENING_MS >= 900 && OPENING_MS <= 1500);
});

test("each flag lights the sky in its own color, with three others", () => {
  for (const { key, flag } of TINTS) {
    const colors = palette(flag);
    assert.equal(colors.length, 4, key);
    assert.ok(colors.every((c) => c.every((v) => v >= 0 && v <= 1) && Math.max(...c) > 0.7), key);
    assert.equal(new Set(colors.map(String)).size, 4, key);
    if (key !== "black") assert.deepEqual(colors[0].map((v) => Math.round(v * 255)), [1, 3, 5].map((i) => parseInt(flag.slice(i, i + 2), 16)));
  }
});

test("the opening finds its places in the shaders of the ground", () => {
  const [vertex, fragment] = linedGround();
  assert.ok(vertex.includes("vP.z = mix(") && vertex.includes("place(vP)") && !vertex.includes("place(aP)"));
  assert.ok(fragment.includes("vec3 chart") && fragment.length > GROUND_F.length && vertex.length > GROUND_V.length);
});

test("the files of the shows are small, and the page asks for them late", () => {
  const folder = new URL("../finish/", import.meta.url), size = readdirSync(folder).reduce((n, f) => n + statSync(new URL(f, folder)).size, 0);
  assert.ok(size < 24 * 1024, `${size} bytes`);
  assert.ok(!/^import .*finish\//m.test(readFileSync(new URL("../finish.js", import.meta.url), "utf8")));
});

test("a player in 2D loads nothing of the 3D view", async () => {
  const words = {}, media = { matches: false };
  Object.assign(globalThis, { matchMedia: () => media, localStorage: { getItem: () => null, setItem: (k, v) => { words[k] = v; } }, document: { hidden: false, getElementById: () => ({ dataset: {} }), addEventListener() {} } });
  const { createFinish } = await import("../finish.js"), scene = { deep: null }, finish = createFinish({ scene, sound: {}, view: {}, quiet: () => true });
  finish.open("20270110", () => true);
  finish.tee();
  assert.deepEqual(words, {});
  // The file comes with the 3D view, and not before: the steps wait for it, and then build.
  let built = 0, waits = 0;
  const steps = scene.extra({ kit: { program: () => { built++; return { ready: () => true, finish() {} }; } }, slot: {} });
  for (let step = steps.next(); !step.done && waits < 200; step = steps.next()) { waits++; await new Promise((done) => setTimeout(done, 5)); }
  assert.ok(waits > 0 && built === 1, `${waits} waits, ${built} programs`);
});
