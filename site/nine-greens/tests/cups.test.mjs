// The aim in a golfer's words, and the help that never gives it away. CONTRACT.md, "The aim in words".
//
//   node --test site/nine-greens/tests/cups.test.mjs
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";

import { aimWords } from "../cups.js";
import { LENGTHS, decodeNine, grade } from "../greens.js";
import * as V from "../view.js";

const CUP = 4.25, EDGE = CUP / 2;
const mirror = (s) => s.replace(/left/i, (w) => (w === "Left" ? "Right" : "right"));

test("cups are counted from the edge of the hole", () => {
  const says = [[0, "Center"], [EDGE / 2, "Inside left"], [EDGE, "Left edge"], [EDGE + CUP / 2, "½ cup left"], [EDGE + CUP, "1 cup left"], [EDGE + 1.5 * CUP, "1½ cups left"], [EDGE + 2 * CUP, "2 cups left"], [EDGE + 3 * CUP, "3 cups left"], [EDGE + 12 * CUP, "12 cups left"]];
  for (const [inches, words] of says) {
    assert.equal(aimWords(inches, "cups"), words);
    if (inches) assert.equal(aimWords(-inches, "cups"), mirror(words));
  }
  assert.equal(aimWords(-0, "cups"), "Center");
});

test("the words hold on both sides of the edge", () => {
  for (const d of [-0.01, 0, 0.01]) {
    assert.equal(aimWords(EDGE + d, "cups"), "Left edge");
    assert.equal(aimWords(-EDGE - d, "cups"), "Right edge");
  }
});

/** Cups outside the edge that the words name, -0.5 for "Inside" and -1 for "Center". */
const size = (s) => (s === "Center" ? -1 : /^Inside/.test(s) ? -0.5 : /edge$/.test(s) ? 0 : Number(s.match(/^(\d*)/)[1] || 0) + (s.includes("½") ? 0.5 : 0));
test("the words follow the line, a hundredth of an inch at a time", () => {
  let last = -1;
  for (let inches = 0; inches <= 140; inches += 0.01) {
    const words = aimWords(inches, "cups"), n = size(words), true_ = (inches - EDGE) / CUP;
    assert.match(words, /^(Center|Inside left|Left edge|½ cup left|1 cup left|\d+½? cups left)$/);
    assert.ok(n >= last, `${inches.toFixed(2)} in reads "${words}" after a wider aim`);
    if (n >= 0) assert.ok(Math.abs(n - Math.max(0, true_)) <= (true_ > 3 ? 0.501 : 0.2501), `${inches.toFixed(2)} in is ${true_.toFixed(2)} cups out and reads "${words}"`);
    else assert.ok(inches < EDGE, `${inches.toFixed(2)} in is outside and reads "${words}"`);
    if (inches > 0.001) assert.equal(aimWords(-inches, "cups"), mirror(words));
    last = n;
  }
});

test("inches count from the middle", () => {
  for (const [inches, words] of [[0, "Center"], [0.4, "Center"], [1, "1 in left"], [EDGE, "2 in left"], [9, "9 in left"], [-9, "9 in right"], [36, "3 ft left"]]) assert.equal(aimWords(inches, "inches"), words);
});

test("a line that points away from the hole says so", () => {
  for (const unit of ["cups", "inches"]) {
    assert.match(aimWords(null, unit), /^away$/i);
    for (const far of [1e3, -1e6]) assert.doesNotMatch(aimWords(far, unit), /NaN|Infinity|undefined|null/);
  }
});

test("any miss says how to fix it, the right way round and with no number", () => {
  for (let pulled = -180; pulled <= 180; pulled += 7.3) for (const ft of [4, 14, 35]) for (const times of [0.5, 0.95, 1, 1.05, 1.3, 2]) {
    const g = grade(ft, ft * times, pulled, ft, 2, times >= 1), words = V.fix(g, times);
    assert.doesNotMatch(words, /\d|NaN|undefined|null|cup|pace|aim/i, words);
    assert.equal(/to the left\.$/.test(words), g.aim === "left", `${pulled} degrees: ${words}`);
    assert.equal(/to the right\.$/.test(words), g.aim === "right", `${pulled} degrees: ${words}`);
    assert.equal(/harder/.test(words), g.pace === "short", words);
    assert.equal(/softer/.test(words), g.pace === "long", words);
    assert.ok(words.split(" ").length <= 12 && V.lastPutt(words).split(/(?<=\.) /).every((s) => s.split(" ").length <= 12), words);
  }
});

test("a fix is sized: a touch, plain, a lot", () => {
  const short = { pace: "short", aim: "good", offIn: 0 }, left = (offIn) => ({ pace: "good", aim: "left", offIn });
  for (const [g, times, words] of [[short, 0.93, "Hit it a touch harder."], [short, 0.75, "Hit it harder."], [short, 0.5, "Hit it a lot harder."], [{ ...short, pace: "long" }, 1.6, "Hit it a lot softer."],
    [left(4), 1, "A touch more to the left."], [left(10), 1, "More to the left."], [left(30), 1, "A lot more to the left."], [left(null), 1, "A lot more to the left."], [{ pace: "good", aim: "good", offIn: 0 }, 1, "Good putt. It just slid by."]]) assert.equal(V.fix(g, times), words);
  assert.match(V.fix(left(10), 1, true), /^The slope took it\. The arrows point downhill\.$/);
  assert.match(V.lastPutt("Hit it a touch harder. More to the left."), /^Last putt: a touch harder\. More to the left\.$/);
});

test("the call grows with the putt", () => {
  const made = (more) => V.call({ holed: true, down: true, putts: 1, ft: 8, run: 1, left: 0, close: null, ...more });
  assert.deepEqual([made({}).text, made({}).tier], ["One putt!", 1]);
  assert.deepEqual([made({ ft: 14 }).tier, made({ ft: 25 }).text, made({ ft: 25 }).tier], [2, "Bomb!", 4]);
  assert.deepEqual([2, 3, 4, 7].map((run) => made({ run }).text), ["Two in a row", "Heating up", "On fire", "On fire"]);
  assert.deepEqual([1, 2, 3, 4].map((run) => made({ run }).tier), [1, 2, 3, 4]);
  assert.match(made({ ft: 25, run: 3 }).sub, /25 feet.*Heating up/);
  for (const more of [{ putts: 2, holed: true, left: 0.5 }, { putts: 2, holed: false, gimme: 3, left: 0.5 }, { putts: 3 }, { down: false, holed: false, short: true }]) assert.equal(made(more).tier, 0, "only a one-putt gets a show");
});

test("a miss gets three words at most, and a near one is never made up", () => {
  for (const short of [true, false]) for (const left of [0.2, 1, 3]) for (const close of [null, "near", "lip"]) assert.ok(V.call({ holed: false, down: false, putts: 1, ft: 20, short, left, close }).text.split(" ").length <= 3);
  const IN = 0.0254, EDGE = 2.125 * IN;
  for (const [off, left, want] of [[EDGE + 0.5 * IN, 0.5, "lip"], [EDGE + 1.8 * IN, 2, "near"], [EDGE + 2.2 * IN, 2, null], [0.5, 0.29, "near"], [0.5, 0.32, null], [0.01, 3, "near"]]) assert.equal(V.closeCall(off, left), want, `${off} and ${left} m`);
});

test("no joke comes twice in a round, each is short, and none is about the player", () => {
  for (let day = 20270104; day < 20270120; day++) {
    const all = Array.from({ length: 9 }, (_, k) => V.joke(String(day), k));
    assert.equal(new Set(all).size, 9);
    assert.equal(V.joke(String(day), 3), all[3], "the same putt tells another joke");
    for (const text of all) { assert.ok(text.split(" ").length <= 8, text); assert.doesNotMatch(text, /\byou('re| are| suck| can't)\b/i); }
  }
});

// ---------------------------------------------------------------- the player's job

const SIDE = /\b(left|right|straight|edge|inside|outside)\b|\baim (at|for|to)\b|[\d½] ?cups?\b/i;
test("no help over a putt says which way it breaks or where to aim", async () => {
  const dir = new URL("../data/", import.meta.url), { putts } = JSON.parse(readFileSync(new URL("famous.json", dir), "utf8"));
  const said = [];
  for (const mode of ["regular", "major", "famous"]) for (const k of [0, 1, 8]) for (const keys of [true, false]) for (const fresh of [true, false]) for (const famous of [null, ...putts]) said.push(V.tip({ mode, k, keys, fresh, famous }).replace(/left and right arrow keys?/gi, ""));
  for (const file of readdirSync(dir).filter((f) => /-(front|back)\.json$|^famous-/.test(f))) for (const [k, hole] of (await decodeNine(JSON.parse(readFileSync(new URL(file, dir), "utf8")))).holes.entries()) for (const [mode, { ball, hole: cup }] of Object.entries(hole.putts)) {
    const w = V.puttWords({ ground: hole, ball, cup, ft: LENGTHS[mode]?.[k] ?? null });
    said.push(w.rise, w.said, w.length, V.tip({ mode, k, ft: parseFloat(w.length), riseIn: (/▼/.test(w.rise) ? -1 : 1) * (Number(w.rise.match(/\d+/)?.[0]) || 0) }));
  }
  assert.ok(said.length > 1000);
  for (const words of said) assert.doesNotMatch(words, SIDE);
  assert.match("Level, breaks left", SIDE); // the words of an older page, which this would catch
  assert.match("This one is straight. Aim at the cup.", SIDE);
});
