// The player's miss: what the list keeps of each first putt, and what the trophy room says of it.
//
//   node --test site/nine-greens/tests/miss.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { beforeEach, test } from "node:test";

import { FT, IN, RULES, breakIn, decodeNine, gameRules, roll, solve } from "../greens.js";
import { KEY, freshRound, openMemory, readMemory } from "../memory.js";
import { closerThanLastWeek, firstPutts, lowSide, missLineOf, missPanel, newMissLine } from "../miss.js";
import { mergeHistory, readList, stats } from "../record.js";
import { extraOf, sendRound } from "../service.js";

let box;
beforeEach(() => {
  box = new Map();
  globalThis.localStorage = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, String(v)) };
});

const day = (n) => new Date(Date.UTC(2027, 0, n)).toISOString().slice(0, 10).replaceAll("-", "");
/** A round on day n of January 2027 whose first putts finished there. */
const round = (n, f, more = {}) => ({ d: day(n), m: "regular", s: f.map((p) => (p ? 2 : 1)), h: 9, f, ...more });
const all = (p) => Array(9).fill(p);
const rounds = (f, n = 3, from = 1) => Array.from({ length: n }, (_, i) => round(from + i, f));
const SHORT = all([2, -20]), LONG = all([2, 50]), LOW = all([14, 17]), HIGH = all([-6, 17]), MIXED = [0, [5, 17], [-4, 20], 0, [9, 25], [3, -4], 0, [5, 40], [6, 12]];

// ---------------------------------------------------------------- the line, on real greens with the game's own roll

const file = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), "utf8"));
const names = [...new Set(file("days").days.map((d) => d.regular))].slice(0, 3);
const nines = await Promise.all(names.map((name) => decodeNine(file(name))));
const { stimp, cup: wide } = gameRules(RULES.at(-1), "regular");

/** The `f` of a nine for a player who rolls each first putt `pace` times as far as the one that goes in, and aims at `breaks` of its break. */
const plays = ({ holes }, { pace = () => 1, breaks = 1, turn = () => 0 }) => firstPutts(holes.map((h) => {
  const { ball, hole: cup } = h.putts.regular, v = solve(h, ball, cup, stimp, wide), [dx, dy] = [cup[0] - ball[0], cup[1] - ball[1]], L = Math.hypot(dx, dy);
  const speed = Math.hypot(...v) * Math.sqrt(pace()), to = Math.atan2(dy, dx) + Math.atan(breaks * breakIn(ball, cup, v) * IN / L) + turn();
  const { holed, end: [x, y] } = roll(h, ball, [speed * Math.cos(to), speed * Math.sin(to)], cup, stimp, wide), [ex, ey] = [x - cup[0], y - cup[1]];
  return { holed, x: (ex * dy - ey * dx) / L, y: (ex * dx + ey * dy) / L, low: lowSide(ball, cup, v) };
}));
const lineOf = (how) => missLineOf(nines.map((nine, i) => round(1 + i, plays(nine, how))));

test("a player who is always short, one who always misses low and one with no habit each get their own line", () => {
  let n = 0;
  const chance = (size) => () => size * Math.sin(++n * 12.9898); // the same each time, on both sides of nothing
  const wild = { pace: () => 1 + chance(0.15)(), turn: chance(0.035) };
  assert.equal(lineOf({ pace: () => 0.85 }), "You leave it short.");
  assert.equal(lineOf({ breaks: 0.5 }), "You miss low.");
  assert.equal(lineOf(wild), "No pattern. Nice.");
  assert.equal(lineOf({ pace: () => 1.25, turn: chance(0.035) }), "You hammer it.");
  assert.equal(lineOf({ breaks: 1.5 }), "You miss high.");
});

test("the low side is the one the ground falls to, whichever way the putt breaks", () => {
  const ball = [0, 0], cup = [0, 3], right = [0.3, 3], left = [-0.3, 3]; // starts right of the hole, so it breaks left
  assert.deepEqual([lowSide(ball, cup, right), lowSide(ball, cup, left), lowSide(ball, cup, [0, 3]), lowSide(ball, cup, null)], [-1, 1, 0, 0]);
  const stop = (x, low) => ({ holed: false, x: x * IN, y: 17.4 * IN, low });
  assert.deepEqual(firstPutts([stop(10, 1), stop(10, -1), stop(-10, -1), stop(10, 0), { holed: true, x: 0, y: 0, low: 0 }]), [[10, 17], [-10, 17], [10, 17], [0, 17], 0]);
  assert.deepEqual(firstPutts([{ holed: false, x: 40 * FT, y: -90 * FT, low: -1 }]), [[-240, -240]], "a putt that ran off the green");
});

test("no line comes from thin evidence", () => {
  assert.equal(missLineOf(rounds(SHORT, 2)), "");
  assert.equal(missLineOf([]), "");
  assert.equal(missLineOf(rounds([0, 0, 0, 0, 0, 0, 0, 0, [2, -20]], 5)), "No pattern. Nice.", "five misses, all of them short");
  assert.equal(missLineOf(rounds(all(0))), "No pattern. Nice.");
  assert.equal(missLineOf(rounds(all([0, 17]), 5)), "No pattern. Nice.", "straight putts have no low side");
});

test("the last 5 rounds of today's nine speak, and no others", () => {
  assert.equal(missLineOf([...rounds(SHORT, 5), ...rounds(LOW, 5, 6)]), "You miss low.");
  const others = [4, 5, 6].map((n) => ({ ...round(n, LONG), m: "major" }));
  assert.equal(missLineOf([...rounds(SHORT, 2), ...others]), "");
});

test("the result has a line on the day it changes, and on no other", () => {
  const list = rounds(SHORT, 3);
  assert.equal(newMissLine(list.slice(0, 2), day(2)), "");
  assert.equal(newMissLine(list, day(3)), "You leave it short.", "the third round brings the first line");
  assert.equal(newMissLine([...list, round(4, SHORT)], day(4)), "");
  assert.equal(newMissLine([...list, round(4, LOW)], day(4)), "", "one round does not turn it");
  assert.equal(newMissLine([...list, ...rounds(LOW, 3, 4)], day(6)), "You miss low.");
  assert.equal(newMissLine([...list, ...rounds(LOW, 4, 4)], day(7)), "");
  assert.equal(newMissLine(list, day(4)), "", "today's round is not in yet");
});

// ---------------------------------------------------------------- closer than last week

test("closer than last week asks for a tenth, and for three rounds in each week", () => {
  const weeks = (before, now, [a, b] = [7, 7]) => [...rounds(before, a, 1), ...rounds(now, b, 8)], today = day(14), at = (inches) => all([0, inches]);
  assert.equal(closerThanLastWeek(weeks(at(40), at(36)), today), true);
  assert.equal(closerThanLastWeek(weeks(at(40), at(37)), today), false);
  assert.equal(closerThanLastWeek(weeks(at(36), at(40)), today), false);
  assert.equal(closerThanLastWeek(weeks(at(40), [0, ...at(40).slice(1)]), today), true, "one more in the hole is nothing away");
  assert.equal(closerThanLastWeek(weeks(at(40), at(10), [2, 7]), today), false);
  assert.equal(closerThanLastWeek(weeks(at(40), at(10), [7, 2]), today), false);
  assert.equal(closerThanLastWeek(rounds(at(40), 7), day(7)), false, "the first week");
  assert.equal(closerThanLastWeek(weeks(at(40), at(10)), day(22)), false, "both weeks are over");
});

test("the panel says so, and says nothing when the week was worse", () => {
  const better = [...rounds(all([5, 40]), 4, 1), ...rounds(all([5, 17]), 4, 8)], worse = [...rounds(all([5, 17]), 4, 1), ...rounds(all([5, 40]), 4, 8)];
  assert.match(missPanel(better, day(14)), /Closer than last week\./);
  assert.doesNotMatch(missPanel(worse, day(14)), /week|farther/i);
});

// ---------------------------------------------------------------- the panel

const spots = (html) => [...html.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="24"/g)].map(([, x, y]) => [+x, +y]);

test("the panel is one line and one picture, with no number in sight", () => {
  for (const [f, line, said] of [[SHORT, "You leave it short.", /stop short/], [LONG, "You hammer it.", /well past/], [LOW, "You miss low.", /downhill side/], [HIGH, "You miss high.", /uphill side/], [MIXED, "No pattern. Nice.", /no side/]]) {
    const html = missPanel(rounds(f), day(3)), seen = html.replace(/<[^>]*>/g, "|").split("|").filter((t) => t.trim());
    assert.deepEqual(seen, [line, "Downhill"]);
    assert.match(html.match(/aria-label="([^"]*)"/)[1], said);
    assert.equal(spots(html).length, 3 * f.filter(Boolean).length, "a putt that went in leaves no mark");
  }
});

test("short is under the hole, and low is on the side of the arrow", () => {
  const [hx, hy] = missPanel([], day(1)).match(/d="M[\d. ]+L([\d.]+) ([\d.]+)"/).slice(1).map(Number), at = (f) => spots(missPanel(rounds(f), day(3)))[0];
  assert.ok(at(SHORT)[1] > hy + 15 && at(LONG)[1] < hy - 15);
  assert.ok(at(LOW)[0] > hx + 15 && at(HIGH)[0] < hx - 15);
  for (const far of [[240, -240], [-240, -240], [240, 240]]) { // the worst putts there are stay on the picture and off its word
    const [x, y] = at(all(far));
    assert.ok(x - 24 > 0 && x + 24 < 280 && y - 24 > 0 && y + 24 < 212, `${far} is drawn at ${x}, ${y}`);
  }
});

test("a memory from before this change opens, keeps its rounds and asks for 3 more", () => {
  const S = [1, 2, 1, 2, 2, 1, 2, 4, 1], hole = (n) => (n === 1 ? { holed: true, x: 0, y: 0, side: null, n } : { holed: false, x: 0.3, y: 0.4, side: "low", n });
  const list = [1, 2, 3, 4, 5].map((n) => ({ d: day(n), m: "regular", s: S, h: 8 }));
  box.set(KEY, JSON.stringify({ list, rounds: { [`${day(5)}:regular`]: { ...freshRound(), holes: S.map(hole) } } }));
  const m = openMemory(), html = missPanel(m.list, day(5));
  assert.deepEqual(m.list, list);
  assert.match(html, /Play 3 rounds and we'll tell you your miss\./);
  assert.equal(spots(html).length, 0);
  assert.equal(newMissLine(m.list, day(5)), "");
  const under = m.round(day(5), "regular").holes; // and a round that was begun there and ends here
  assert.equal(firstPutts([...under.slice(0, 8), { holed: false, x: 1, y: 1, low: 1 }]), null);
  assert.equal(m.finish({ d: day(6), m: "regular", s: S, h: 8, f: firstPutts(under) }, true), true, "it counts all the same");
  assert.equal("f" in openMemory().list.at(-1), false);
});

// ---------------------------------------------------------------- what is kept, and what never leaves

test("a damaged f goes, and its round stays", () => {
  const good = round(1, MIXED), broken = { "null": null, "text": "MIXED", "eight holes": MIXED.slice(1), "ten": [...MIXED, 0], "half an inch": [0, [5.5, 17], ...MIXED.slice(2)], "a hole short of a number": [0, [5], ...MIXED.slice(2)], "three numbers": [0, [5, 1, 1], ...MIXED.slice(2)],
    "text for a number": [0, ["5", 17], ...MIXED.slice(2)], "no number": [0, [NaN, 17], ...MIXED.slice(2)], "past the limit": [0, [5, 241], ...MIXED.slice(2)], "an object": { ...MIXED }, "holed in two": [0, 0, ...MIXED.slice(2)], "one putt that missed": [[1, 1], ...MIXED.slice(1)], "a null hole": [null, ...MIXED.slice(1)] };
  assert.deepEqual(readList([good]), [good]);
  for (const [name, f] of Object.entries(broken)) assert.deepEqual(readList(JSON.parse(JSON.stringify([{ ...good, f }]))), [{ d: good.d, m: good.m, s: good.s, h: good.h }], name);
  assert.equal("f" in readList([{ ...good, m: "major" }])[0], false, "today's nine alone keeps it");
  assert.equal(stats(readList([{ ...good, f: "x" }]), day(1)).rounds, 1);
});

test("the server's answer keeps f when the scores agree, and drops it when they do not", () => {
  const mine = round(1, MIXED), row = (s) => [[mine.d, "regular", s.join("")]];
  assert.deepEqual(mergeHistory([mine], row(mine.s)), [{ ...mine, sent: true }]);
  const other = mine.s.with(0, 3);
  assert.deepEqual(mergeHistory([mine], row(other)), [{ d: mine.d, m: "regular", s: other, h: null, sent: true }]);
  assert.deepEqual(mergeHistory([mine], []), [mine]);
});

test("nothing of it goes to the score service", async () => {
  const entry = round(1, MIXED), holes = entry.s.map((n) => (n === 1 ? { holed: true, x: 0, y: 0, ft: 8, pace: null, aim: null, n } : { holed: false, x: 0.3, y: 0.4, ft: 14, pace: 1, aim: 2, n }));
  const before = { ...freshRound(), rules: 3, secs: 90, holes }, now = { ...before, holes: holes.map((h) => ({ ...h, low: h.holed ? 0 : -1 })) };
  const extra = extraOf(entry, now), { f, ...old } = entry, sent = [];
  assert.deepEqual(extra, extraOf(old, before));
  globalThis.location = { hostname: "doglegdata.com" };
  globalThis.fetch = async (_, { body }) => { sent.push(body); return { ok: false }; };
  await sendRound(entry, "a-random-id-of-24-chars_", extra);
  await sendRound(old, "a-random-id-of-24-chars_", extraOf(old, before));
  assert.equal(sent[0], sent[1]);
  assert.deepEqual(Object.keys(JSON.parse(sent[0])), ["day", "mode", "scores", "player", "extra"]);
});

test("deleting the scores takes the miss with them", () => {
  const m = openMemory();
  for (const e of rounds(SHORT, 4)) m.finish(e, true);
  m.keepRound(day(4), "regular", { ...freshRound(), holes: SHORT.map(() => ({ holed: false, x: 1, y: 1, low: -1, n: 2 })) });
  assert.equal(missLineOf(openMemory().list), "You leave it short.");
  m.clear();
  assert.doesNotMatch(box.get(KEY), /"f"|"low"/);
  assert.match(missPanel(openMemory().list, day(4)), /Play 3 rounds/);
});

test("90 days of it stay under 20 KB", (t) => {
  const size = (f) => JSON.stringify(readMemory({ list: rounds(f, 90).map((e) => ({ ...e, h: 12, sent: true })) }).list).length, bare = JSON.stringify(rounds(MIXED, 90).map(({ f, ...e }) => ({ ...e, h: 12, sent: true }))).length;
  const [usual, most] = [size(MIXED), size(all([-240, -240]))];
  t.diagnostic(`90 rounds of today's nine: ${usual} bytes, ${usual - bare} of them for the first putts. ${most} at most`);
  assert.ok(most < 20000, `${most} bytes`);
});
