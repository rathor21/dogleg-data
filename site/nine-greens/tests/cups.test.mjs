// The aim in a golfer's words, and the help that never gives it away. CONTRACT.md, "The aim in words".
//
//   node --test site/nine-greens/tests/cups.test.mjs
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";

import { aimWords, moveWords } from "../cups.js";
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

test("how far to move the aim counts from where it was", () => {
  for (const [inches, words] of [[0, "good"], [CUP, "1 cup more left"], [-CUP, "1 cup more right"], [CUP / 2, "½ cup more left"], [-2 * CUP, "2 cups more right"], [1.5 * CUP, "1½ cups more left"]]) assert.equal(moveWords(inches, "cups"), words);
  for (const [inches, words] of [[0, "good"], [3.35, "3 in more left"], [-8.2, "8 in more right"]]) assert.equal(moveWords(inches, "inches"), words);
  for (const unit of ["cups", "inches"]) assert.doesNotMatch(String(moveWords(null, unit)), /good|NaN|null/); // far off, side unknown
});

test("any miss reads in both units with no broken number", () => {
  for (let pulled = -180; pulled <= 180; pulled += 7.3) for (const ft of [4, 14, 35]) {
    const g = grade(ft, ft, pulled, ft, 2, true);
    for (const unit of ["cups", "inches"]) {
      const words = V.gradeWords ? V.gradeWords(g, unit) : g.text;
      assert.match(words, /^Pace: .+\. Aim: (good|.+ more (left|right))\.$/);
      assert.equal(/more left/.test(words), g.aim === "left", `${pulled} degrees: ${words}`);
      assert.equal(/Aim: good/.test(words), g.aim === "good");
      if (unit === "cups") assert.doesNotMatch(words, /\d in more/);
    }
  }
});

// ---------------------------------------------------------------- the player's job

const SIDE = /\b(left|right|straight|edge|inside|outside)\b|\baim (at|for|to)\b|[\d½] ?cups?\b/i;
test("no help over a putt says which way it breaks or where to aim", async () => {
  const dir = new URL("../data/", import.meta.url), { putts } = JSON.parse(readFileSync(new URL("famous.json", dir), "utf8"));
  const said = [];
  for (const mode of ["regular", "major", "famous"]) for (const k of [0, 1, 8]) for (const keys of [true, false]) for (const fresh of [true, false]) for (const famous of [null, ...putts]) said.push(V.tip({ mode, k, keys, fresh, famous }).replace(/left and right arrow keys?/gi, ""));
  for (const file of readdirSync(dir).filter((f) => /-(front|back)\.json$|^famous-/.test(f))) for (const [k, hole] of (await decodeNine(JSON.parse(readFileSync(new URL(file, dir), "utf8")))).holes.entries()) for (const [mode, { ball, hole: cup }] of Object.entries(hole.putts)) {
    const w = V.puttWords({ mode, ground: hole, ball, cup, ft: LENGTHS[mode]?.[k] ?? null });
    said.push(w.rise.replace("Level with the cup", ""), w.length, w.speed);
  }
  assert.ok(said.length > 1000);
  for (const words of said) assert.doesNotMatch(words, SIDE);
  assert.match("Level, breaks left", SIDE); // the words of an older page, which this would catch
  assert.match("This one is straight. Aim at the cup.", SIDE);
});
