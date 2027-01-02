// node --test site/nine-greens/tests/heat.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { DT } from "../greens.js";
import { FIRE, TRAILS, flameOf, heatOf, hotTint } from "../heat.js";

const upTo = (n, mode) => Array.from({ length: n + 1 }, (_, run) => heatOf(run, mode));

test("two one-putts in a row make it gold, three red, four fire, in today's nine and The Major", () => {
  for (const mode of ["regular", "major"]) assert.deepEqual(upTo(9, mode), [0, 0, 1, 2, 3, 3, 3, 3, 3, 3]);
});

test("Sudden Death starts at 5, then 8, then 11", () => {
  assert.deepEqual(upTo(12, "sudden"), [0, 0, 0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 3]);
});

test("the lessons, the famous putt and a match stay cold: in a match the color says whose ball it is", () => {
  for (const mode of ["practice", "famous", "match"]) assert.equal(heatOf(9, mode), 0);
});

test("a cold ball keeps the player's own color, and a hot one leaves the flag and the player's choice alone", () => {
  const mine = Object.freeze({ key: "pink", ball: "#f6b3c6", flag: "#123456" });
  assert.equal(hotTint(mine, 0), mine);
  const hot = [1, 2, FIRE].map((heat) => hotTint(mine, heat));
  assert.equal(new Set([mine.ball, ...hot.map((t) => t.ball)]).size, 4);
  for (const t of hot) assert.equal(t.flag, mine.flag);
});

test("each trail is at least as wide as the one before, and a dark or red line goes under the gold", () => {
  const wide = TRAILS.map((lines) => Math.max(...lines.map((l) => l.least)));
  assert.deepEqual(wide, wide.toSorted((a, b) => a - b));
  const light = ({ rgba: [r, g, b] }) => 0.2126 * r ** 2.2 + 0.7152 * g ** 2.2 + 0.0722 * b ** 2.2, contrast = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  const slopes = [[1, 0.82, 0.27], [0.72, 0.85, 0.30], [0.50, 0.82, 0.42]].map((rgba) => light({ rgba })); // ramp() in gl/shaders.js
  for (const [under, over] of TRAILS.slice(1)) {
    assert.ok(under.least > over.least + 1 && under.half > over.half);
    for (const ground of slopes) assert.ok(contrast(light(under), ground) > 3, `${under.css} on a slope`);
  }
});

const path = (v, n = 50) => Array.from({ length: n }, (_, k) => [k * v * DT, 0]);
test("only a ball on fire has a flame, and only while it rolls or drops", () => {
  const f = { phase: "roll", trail: path(1.5), step: 10 };
  for (const heat of [0, 1, 2]) assert.equal(flameOf(heat, f), 0);
  assert.ok(flameOf(FIRE, f) > 0.3);
  assert.equal(flameOf(FIRE, { phase: "aim", at: [0, 0] }), 0);
  assert.equal(flameOf(FIRE, { ...f, phase: "rest" }), 0);
});

test("the flame shrinks as the ball slows, and is out when the ball is down", () => {
  const long = [3, 1, 0.3, 0].map((v) => flameOf(FIRE, { phase: "roll", trail: path(v), step: 20 }));
  assert.deepEqual(long, long.toSorted((a, b) => b - a));
  assert.equal(long.at(-1), 0);
  const end = { phase: "cup", trail: path(1.5), step: 49 };
  assert.ok(flameOf(FIRE, { ...end, drop: 0.5 }) < flameOf(FIRE, { ...end, drop: null }));
  assert.equal(flameOf(FIRE, { ...end, drop: 1 }), 0);
});

test("the heat is set at the aim and not while a ball rolls, so it never gives a putt away", () => {
  const play = readFileSync(new URL("../play.js", import.meta.url), "utf8"), set = [...play.matchAll(/^.*\bheat = .*$/gm)].map((m) => m[0]);
  const aim = play.slice(play.indexOf("function address()"), play.indexOf("const maps ="));
  assert.equal(set.length, 2); // where it starts cold, and at the aim
  assert.ok(aim.includes(set[1]));
});
