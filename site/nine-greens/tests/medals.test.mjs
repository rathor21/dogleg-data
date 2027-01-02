// What a player can win, and which prize is closest.
//
//   node --test site/nine-greens/tests/medals.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { metIn } from "../album.js";
import { PEOPLE } from "../people.js";
import { medalArt, medals, nextPrize, stateBefore, wonBy } from "../medals.js";
import { nextTint, stats } from "../record.js";

const data = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), "utf8"));
const calendar = data("days"), famous = data("famous");
const TWOS = [2, 2, 2, 2, 2, 2, 2, 2, 2];
const nine = (d, s = TWOS, h = 25, m = "regular") => ({ d, m, s, h });
const dayAfter = (d, n) => new Date(Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6) + n)).toISOString().slice(0, 10).replaceAll("-", "");
const run = (from, n, s) => Array.from({ length: n }, (_, i) => nine(dayAfter(from, i), s));
const all = (list, more = {}) => medals({ list, before: null, calendar, famous, met: [], sudden: 0, today: list.at(-1)?.d ?? "20270104", ...more });
const won = (list, more) => all(list, more).filter((m) => m.earned).map((m) => m.id).sort();
const one = (id, list, more) => all(list, more).find((m) => m.id === id);
const MONDAY = "20270104";

test("the nine medals of the first shelf keep their ids and names", () => {
  const names = Object.fromEntries(all([]).map((m) => [m.id, m.name]));
  const old = { "first-tee": "First Tee Jitters", "hat-trick": "Hat Trick", regular: "The Regular", "season-ticket": "Season Ticket", fixture: "Part of the Furniture", "road-trip": "Road Trip", "well-traveled": "Well Traveled", "snake-charmer": "Snake Charmer", "clean-card": "Clean Card" };
  for (const [id, name] of Object.entries(old)) assert.equal(names[id], name);
});

test("nobody has a medal before the first round, and every medal can be drawn both ways", () => {
  const shelf = all([]);
  assert.ok(shelf.every((m) => !m.earned && m.have === 0 && m.need > 0));
  assert.equal(new Set(shelf.map((m) => m.id)).size, shelf.length);
  for (const { id } of shelf) for (const earned of [true, false]) assert.match(medalArt(id, { earned }), /^<svg [^>]*aria-hidden="true"[^]*<\/svg>$/);
  assert.notEqual(medalArt("lifer", { earned: true }), medalArt("lifer", { earned: false }));
});

test("no medal's words run long or carry a dash", () => {
  for (const { name, how } of all([])) {
    for (const line of how.split(/(?<=[.?!])\s/)) assert.ok(line.split(" ").length <= 12, line);
    assert.doesNotMatch(name + how, /[\u2013\u2014]/);
  }
});

test("a plain first round wins two, and a good one more", () => {
  assert.deepEqual(won([nine(MONDAY)]), ["clean-card", "first-tee"]);
  assert.deepEqual(won([nine(MONDAY, [1, 2, 1, 2, 1, 3, 2, 2, 2])]), ["first-tee", "warm-up"]);
});

test("one-putts count in a round and in a row, from either nine", () => {
  const ones = [1, 1, 1, 2, 1, 1, 2, 2, 2];
  assert.ok(won([nine(MONDAY, ones)]).includes("heater"));
  assert.ok(won([nine(MONDAY, ones, 5, "major")]).includes("high-five"));
  assert.equal(one("heater", [nine(MONDAY, [1, 1, 2, 1, 1, 2, 1, 1, 2])]).have, 2);
  assert.equal(one("nine-for-nine", [nine(MONDAY, ones)]).have, 5);
  assert.ok(won([nine(MONDAY, Array(9).fill(1), -10)]).includes("nine-for-nine"));
});

test("scratch has to be beaten, and a Tour pro matched", () => {
  const at = (h, m) => won([nine(MONDAY, TWOS, h, m)]).filter((id) => /scratch|job|champion/.test(id));
  assert.deepEqual([at(0), at(-1), at(-3), at(-4)], [[], ["scratch-that"], ["scratch-that"], ["day-job", "scratch-that"]]);
  assert.deepEqual(at(-1, "major"), ["major-champion", "scratch-that"]);
  assert.deepEqual(at(31), []);
  assert.deepEqual(at(null), []);
});

test("the long one and the famous 9th each take one putt", () => {
  assert.ok(won([nine(MONDAY, [2, 2, 2, 2, 2, 2, 2, 1, 2])]).includes("snake-charmer"));
  assert.ok(won([nine(MONDAY, [2, 2, 2, 2, 2, 2, 2, 2, 1])]).includes("ninth"));
  assert.ok(!won([nine(MONDAY, [2, 2, 2, 2, 2, 2, 2, 1, 1], 5, "major")]).some((id) => /snake|ninth/.test(id)));
});

test("Sudden Death pays at 5, 10 and 15", () => {
  const at = (sudden) => won([], { sudden }).length;
  assert.deepEqual([at(4), at(5), at(9), at(10), at(15)], [0, 1, 1, 2, 3]);
  assert.equal(one("still-breathing", [], { sudden: 4 }).have, 4);
});

test("golfers count once each", () => {
  const met = PEOPLE.slice(0, 15).map((p, i) => ({ id: p.id, d: dayAfter("20260101", i) }));
  assert.deepEqual(won([], { met }), ["name-dropper", "pro-am"]);
  assert.equal(one("pro-am", [], { met: [met[0], { ...met[0], d: MONDAY }] }).have, 1);
});

test("The Major counts when it is finished, and three games in a day make the hat trick", () => {
  const day = [nine(MONDAY), nine(MONDAY, TWOS, 20, "major"), { d: MONDAY, m: "famous", s: [2], h: null }];
  assert.ok(won(day).includes("made-the-cut") && won(day).includes("hat-trick"));
  assert.equal(one("hat-trick", [...day.slice(0, 2), { ...day[2], d: "20270105" }]).have, 2);
});

test("rounds count through any gap, and a streak medal stays won after the streak is over", () => {
  const apart = Array.from({ length: 10 }, (_, i) => nine(dayAfter(MONDAY, 5 * i)));
  assert.ok(one("regular", apart).earned);
  assert.ok(!one("full-week", apart).earned);
  assert.ok(one("full-week", run(MONDAY, 7), { today: "20270601" }).earned);
});

test("rounds from the first release count", () => {
  const before = { regular: { rounds: 60, putts: 1000, best: -5 }, major: { rounds: 2, putts: 30, best: -2 }, streak: null };
  assert.deepEqual(won([], { before }), ["day-job", "first-tee", "made-the-cut", "major-champion", "regular", "scratch-that", "season-ticket"]);
});

test("the shelf shows the won medals first, the rarest in front", () => {
  const shelf = all([nine(MONDAY, [1, 1, 1, 2, 1, 1, 2, 2, 2], -5)]), last = shelf.findLastIndex((m) => m.earned);
  assert.ok(shelf.slice(0, last).every((m) => m.earned));
  assert.equal(shelf[0].id, "day-job");
  assert.deepEqual(shelf.slice(last + 1).map((m) => m.tier), shelf.slice(last + 1).map((m) => m.tier).sort());
});

test("medals stand without a calendar, famous putts or good data", () => {
  for (const state of [{ list: [nine(MONDAY)] }, { list: null, calendar: {}, famous: {}, met: null }, { list: [null, 5] }]) assert.ok(medals(state).every((m) => m.need > 0 && Number.isInteger(m.have)));
});

test("a round wins its medals once", () => {
  const list = run(MONDAY, 10), state = { list, before: null, calendar, famous, met: null, sudden: 0, today: list.at(-1).d };
  const gained = wonBy(medals(stateBefore(state, { d: list[9].d, m: "regular" })), medals(state)).map((m) => m.id);
  assert.ok(gained.includes("regular"));
  assert.ok(!gained.includes("first-tee"));
  assert.deepEqual(wonBy(medals(state), medals(state)), []);
});

test("the fifth golfer is the round's own prize", () => {
  const list = [nine("20270108", TWOS, 12)], state = { list, before: null, calendar, famous, sudden: 0, today: "20270108", met: [] };
  const [{ id }] = metIn(list), met = [...PEOPLE.filter((p) => p.id !== id).slice(0, 4).map((p, i) => ({ id: p.id, d: dayAfter("20270101", i) })), { id, d: "20270108" }];
  const full = { ...state, met };
  assert.ok(wonBy(medals(stateBefore(full, { d: "20270108", m: "regular" })), medals(full)).some((m) => m.id === "pro-am"));
});

test("the next prize is a round or two away on the first day, and has a start already", () => {
  const list = [nine(MONDAY)], s = stats(list, MONDAY), prize = nextPrize({ medals: all(list), streak: s.streak, tint: nextTint(s) });
  assert.deepEqual(prize, { kind: "color", id: "yellow", name: "Yellow ball", line: "2 more rounds.", have: 1, need: 3 });
});

test("through a hundred days there is always a prize, and it is near", () => {
  for (let n = 1; n <= 100; n++) {
    const list = run(MONDAY, n), today = list.at(-1).d, s = stats(list, today), prize = nextPrize({ medals: all(list), streak: s.streak, tint: nextTint(s) });
    assert.ok(prize, `day ${n}`);
    assert.ok(prize.have < prize.need && prize.line, `day ${n}`);
    if (n < 10) assert.ok(prize.have > 0, `day ${n}: ${prize.name} starts empty`);
  }
});

test("a prize that hangs on skill waits until no other is near", () => {
  const close = { id: "regular", earned: false, have: 8, need: 10 }, far = { ...close, have: 2, need: 50, id: "season-ticket" }, skill = { id: "heater", how: "x", earned: false, have: 2, need: 3 };
  assert.equal(nextPrize({ medals: [skill, close] }).id, "regular");
  assert.equal(nextPrize({ medals: [skill, far] }).id, "heater");
});

test("a streak medal comes up only on the player's best run, and nothing left is null", () => {
  const week = { id: "full-week", earned: false, have: 5, need: 7 }, regular = { id: "regular", earned: false, have: 5, need: 10 };
  assert.equal(nextPrize({ medals: [week, regular], streak: 5 }).line, "2 more days in a row.");
  assert.equal(nextPrize({ medals: [week, regular], streak: 1 }).id, "regular");
  assert.equal(nextPrize({ medals: [{ ...week, earned: true }], streak: 7 }), null);
});
