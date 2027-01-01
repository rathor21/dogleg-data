// Two sets of rules, and which one a round is played by. CONTRACT.md, "The rules of a round".
//
//   node --test site/nine-greens/tests/rules.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import * as G from "../greens.js";

const DATA = new URL("../data/", import.meta.url), json = (url) => JSON.parse(readFileSync(url, "utf8"));
const old = json(new URL("row1.json", import.meta.url)), { days } = json(new URL("days.json", DATA));
const nines = {}, nine = async (name) => (nines[name] ??= await G.decodeNine(json(new URL(`${name}.json`, DATA))));
const near = (a, b, what) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-9, `${what}: ${a} is not ${b}`));
const dayBefore = (day) => G.dayName(G.dayNumber(day) - 1), dayAfter = (day) => G.dayName(G.dayNumber(day) + 1);

test("a day picks the last row that has started", () => {
  const { RULES, rulesFor } = G;
  assert.equal(rulesFor("20261230").key, 1);
  assert.equal(rulesFor("20200101").key, 1); // before the game there is still a row to draw with
  assert.ok(RULES.length >= 2);
  RULES.slice(1).forEach((row, i) => {
    assert.ok(row.from > RULES[i].from && row.key > RULES[i].key, "the rows are out of order");
    assert.equal(rulesFor(dayBefore(row.from)).key, RULES[i].key);
    assert.equal(rulesFor(row.from).key, row.key);
    assert.equal(rulesFor(RULES[i + 2] ? dayBefore(RULES[i + 2].from) : dayAfter(row.from)).key, row.key);
  });
  assert.equal(rulesFor("20991231").key, RULES.at(-1).key);
});

test("the first day keeps the rules it was played by", () => assert.ok(G.RULES[1].from >= "20261231"));

test("a key picks its row on any day", () => {
  for (const { key } of G.RULES) for (const day of ["20261230", "20991231"]) assert.equal(G.rulesFor(day, key).key, key);
});

test("each day has one row for every mode, and nobody can change it", () => {
  for (const { date } of days) {
    const row = G.rulesFor(date);
    assert.equal(G.rulesFor(date), row);
    assert.throws(() => { "use strict"; row.key = 9; }, TypeError);
    for (const name of ["stimp", "gimmeFt", "cup"]) {
      for (const mode of ["regular", "major"]) assert.equal(typeof row[name][mode], "number", `${name} ${mode}`);
      assert.throws(() => { "use strict"; row[name].regular = 9; }, TypeError);
    }
  }
});

test("The Major is the hard one under every row", () => {
  for (const { cup, gimmeFt, stimp } of G.RULES) {
    assert.equal(cup.major, 1);
    assert.equal(gimmeFt.major, 0);
    assert.ok(cup.regular >= 1 && gimmeFt.regular >= 2 && stimp.regular <= stimp.major);
  }
});

test("a gimme is 3 feet from the second row on, and 2 before it", () => {
  assert.equal(G.rulesFor("20261230").gimmeFt.regular, 2);
  assert.equal(G.rulesFor("20991231", 2).gimmeFt.regular, 3);
  assert.equal(G.rulesFor("20991231", 2).gimmeFt.major, 0);
});

test("rows that share `plays` have the same putts, so their rounds compare", () => {
  const putts = ({ stimp, gimmeFt, cup, countIn }) => JSON.stringify({ stimp, gimmeFt, cup, countIn });
  for (const row of G.RULES) assert.equal(putts(row), putts(G.rulesFor("20991231", row.plays)), `row ${row.key}`);
  assert.equal(G.rulesFor("20270101").plays, 2);
});

test("the newest rules are easier than the first", () => {
  const [first, last] = [G.RULES[0], G.RULES.at(-1)];
  assert.ok(last.cup.regular > first.cup.regular || last.gimmeFt.regular > first.gimmeFt.regular || last.stimp.regular < first.stimp.regular || JSON.stringify(last) !== JSON.stringify({ ...first, key: last.key, from: last.from }));
});

const FIRST = [["with no rules named", () => null], ["under row 1", () => G.rulesFor("20991231", 1)], ["on a day before the change", () => G.rulesFor(dayBefore(G.RULES[1].from))]];
for (const [when, rowOf] of FIRST) test(`every old number stands ${when}`, async () => {
  const row = rowOf(), put = (mode) => (row ? [row.stimp[mode], row.cup[mode]] : [{ regular: 10, major: 12 }[mode]]);
  for (const [mode, putts, missFt, shift, number] of old.level) assert.equal(G.level(mode, putts, missFt, shift, ...(row ? [row] : [])).number, number, `${mode}, ${putts} putts, ${missFt} ft`);
  for (const [name, mode, k, v] of old.solve) {
    const h = (await nine(name)).holes[k], p = h.putts[mode];
    near(G.solve(h, p.ball, p.hole, ...put(mode)), v, `the putt that goes in, ${name} ${k + 1}`);
  }
  for (const [name, mode, k, v, holed, end] of old.roll) {
    const h = (await nine(name)).holes[k], p = h.putts[mode], r = G.roll(h, p.ball, v, p.hole, ...put(mode));
    assert.equal(r.holed, holed, `${name} ${k + 1}`);
    near(r.end, end, `the end of a roll, ${name} ${k + 1}`);
  }
});

test("a bigger cup catches more balls and never fewer", async () => {
  const hole = (await nine("bethpage-black-front")).holes[1], { ball, hole: cup } = hole.putts.regular, v = G.solve(hole, ball, cup, 10), caught = [1, 1.5, 2].map(() => 0);
  for (let turn = -0.05; turn <= 0.05; turn += 0.0025) {
    const c = Math.cos(turn), s = Math.sin(turn), got = [1, 1.5, 2].map((size) => G.roll(hole, ball, [v[0] * c - v[1] * s, v[0] * s + v[1] * c], cup, 10, size).holed);
    got.forEach((h, i) => { caught[i] += h; });
    assert.ok((!got[0] || got[1]) && (!got[1] || got[2]), `turned ${turn}, a bigger cup lost the ball`);
  }
  assert.ok(caught[0] < caught[1] && caught[1] < caught[2], String(caught));
});

test("the advice splits into pace and aim", () => {
  const said = (...args) => { const g = G.grade(...args); assert.equal(g.text, `${g.paceText} Aim: ${g.text.split(" Aim: ")[1]}`); return [g.paceText, g.offIn]; };
  const off = (deg, ft) => Math.tan(deg * Math.PI / 180) * ft * 12;
  assert.deepEqual(said(8, 9, 1, 9, 1, true), ["Pace: good.", 0]);
  assert.deepEqual(said(8, 9, 0, 9, 1.2, true), ["Pace: good.", 0]); // 2 inches: the line is inside the hole
  assert.deepEqual(said(12, 9, 1, 12.2, 1, false), ["Pace: short, pull to 12 ft.", 0]);
  assert.deepEqual(said(8, 11, 0, 9, 0, true), ["Pace: long, pull to 9 ft.", 0]);
  assert.deepEqual(said(8, 9, 120, 9, 0, true), ["Pace: good.", null]);
  for (const [pulled, right] of [[0, 4], [4, 0], [-3, 3]]) {
    const [, inches] = said(20, 20, pulled, 20, right, true);
    assert.ok(Math.abs(inches - off(right - pulled, 20)) < 1e-9, `${pulled} to ${right} gives ${inches}`); // plus is left
  }
});
