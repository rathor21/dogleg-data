// What the browser remembers, and what it sends.
//
//   node --test site/nine-greens/tests/memory.test.mjs
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

import { KEY, RUN_PUTTS, freshRound, openMemory, readMemory } from "../memory.js";
import { missFeet, stats } from "../record.js";
import { extraOf, forgetScores, sendRound } from "../service.js";

let box, broken;
beforeEach(() => {
  box = new Map();
  broken = "";
  globalThis.localStorage = {
    getItem: (k) => { if (broken === "blocked") throw new Error("SecurityError"); return box.get(k) ?? null; },
    setItem: (k, v) => { if (broken) throw new Error("QuotaExceededError"); box.set(k, String(v)); },
  };
});
const store = (m) => box.set(KEY, typeof m === "string" ? m : JSON.stringify(m));
const stored = () => JSON.parse(box.get(KEY));

const S = [1, 2, 1, 2, 2, 1, 2, 4, 1]; // 16 putts
const sum = (s) => s.reduce((a, b) => a + b, 0);
const entry = (d, s = S, m = "regular", h = 8) => ({ d, m, s, h });
const hole = (n) => (n === 1 ? { holed: true, x: 0, y: 0, n } : { holed: false, x: 0.3, y: 0.4, n });
/** A round as the first release wrote it. */
const oldRound = (s, more = {}) => ({ holes: s.map(hole), strokes: 0, ball: null, first: null, lineUsed: false, again: false, rank: null, ...more });
const answerWith = (history, yours) => ({ history, yours, rank: { rounds: 60, totals: { 18: 60 }, one_putts: [1, 1, 1, 1, 1, 1, 1, 1, 1] } });
const oldMemory = (more) => ({ rounds: {}, done: {}, average: { regular: { rounds: 0, putts: 0, best: 31 }, major: { rounds: 0, putts: 0, best: 31 } }, streak: { last: null, days: 0, best: 0 }, colors: true, grid: true, practiced: false, leaveOut: false, tint: "white", ...more });

test("the first round of a day counts, and it is there after a reload", () => {
  const m = openMemory();
  assert.equal(m.finish(entry("20270105"), true), true);
  assert.equal(m.finish(entry("20270105", [1, 1, 1, 1, 1, 1, 1, 1, 1]), true), false);
  const again = openMemory();
  assert.deepEqual(again.list, [entry("20270105")]);
  assert.equal(again.done("20270105", "regular"), 16);
  assert.equal(again.stats("20270105").streak, 1);
});

test("each game counts once a day on its own", () => {
  const m = openMemory();
  assert.equal(m.finish(entry("20270105"), true), true);
  assert.equal(m.finish(entry("20270105", S, "major"), true), true);
  assert.equal(m.finish(entry("20270105", [3], "famous", null), true), true);
  assert.equal(openMemory().list.length, 3);
});

test("another day's nine opens its Major and stays out of the record", () => {
  const m = openMemory();
  assert.equal(m.finish(entry("20270102"), false), false);
  assert.equal(openMemory().done("20270102", "regular"), 16);
  assert.deepEqual(openMemory().list, []);
});

test("a level better than scratch survives a reload", () => {
  const m = openMemory();
  m.finish(entry("20270105", [1, 1, 2, 2, 1, 1, 2, 2, 1], "regular", -7), true);
  assert.equal(openMemory().stats("20270105").best, -7);
  assert.equal(openMemory().stats("20270105").average, 13);
});

test("a first-release player keeps the rounds, the average, the streak and the colors", () => {
  const nine = { "20261230": [1, 2, 2, 2, 2, 1, 2, 2, 2], "20261231": S, "20270101": [2, 2, 2, 2, 2, 2, 2, 3, 2] };
  store(oldMemory({
    rounds: Object.fromEntries(Object.entries(nine).map(([d, s]) => [`${d}:regular`, oldRound(s)])),
    done: Object.fromEntries(Object.entries(nine).map(([d, s]) => [`${d}:regular`, sum(s)])),
    average: { regular: { rounds: 3, putts: 51, best: 11 }, major: { rounds: 0, putts: 0, best: 31 } },
    streak: { last: "20270101", days: 3, best: 3 }, tint: "yellow",
  }));
  const m = openMemory(), s = m.stats("20270101");
  assert.deepEqual([s.rounds, s.average, s.streak, s.longest], [3, 17, 3, 3]);
  assert.deepEqual(m.list.map((e) => e.s), Object.values(nine));
  assert.equal(m.tint().key, "yellow");
  assert.equal(m.done("20270101", "regular"), 19);
  assert.equal(openMemory().stats("20270102").streak, 3);
});

test("first-release rounds from before a missed day, and from The Major, join the record hole by hole", () => {
  store(oldMemory({
    rounds: { "20270103:regular": oldRound(S), "20270105:regular": oldRound(S), "20270105:major": oldRound(S) }, done: { "20270103:regular": 16, "20270105:regular": 16, "20270105:major": 16 },
    average: { regular: { rounds: 2, putts: 32, best: 11 }, major: { rounds: 1, putts: 16, best: 3 } }, streak: { last: "20270105", days: 1, best: 1 },
  }));
  const m = openMemory();
  assert.deepEqual(m.list.map((e) => [e.d, e.m]).sort(), [["20270103", "regular"], ["20270105", "major"], ["20270105", "regular"]]);
  assert.deepEqual([m.stats("20270105").rounds, m.stats("20270105").average, m.stats("20270105").majors], [2, 16, 1]);
});

test("days the first release kept as sums stay in the average, the streak and the longest streak", () => {
  store(oldMemory({
    rounds: { "20270110:regular": oldRound(S) }, done: { "20270110:regular": 16 },
    average: { regular: { rounds: 12, putts: 204, best: -1 }, major: { rounds: 4, putts: 76, best: 20 } },
    streak: { last: "20270110", days: 5, best: 8 },
  }));
  const m = openMemory(), s = m.stats("20270110");
  assert.deepEqual([s.rounds, s.average, s.streak, s.longest, s.majors, s.majorAverage], [12, 17, 5, 8, 4, 19]);
  assert.equal(m.list.length, 1);
  assert.equal(m.opened().length, 3); // eight days once opened yellow and blue
  m.finish(entry("20270111"), true);
  const next = openMemory().stats("20270111");
  assert.deepEqual([next.rounds, next.streak, next.longest], [13, 6, 8]);
  assert.ok(next.best < 0, "12 putts or fewer reads as a plus handicap now");
});

test("a first-release round that was replayed still counts once, as putts", () => {
  store(oldMemory({
    rounds: { "20270105:regular": oldRound([1, 1, 1, 1, 1, 1, 1, 1, 1], { again: true }) }, done: { "20270105:regular": 17 },
    average: { regular: { rounds: 1, putts: 17, best: 18 }, major: { rounds: 0, putts: 0, best: 31 } }, streak: { last: "20270105", days: 1, best: 1 },
  }));
  const m = openMemory();
  assert.equal(m.done("20270105", "regular"), 17);
  assert.equal(m.round("20270105", "regular"), null);
  assert.equal(m.round("20270105", "regular", true).holes.length, 9);
  assert.equal(m.finish(entry("20270105"), true), false);
  assert.deepEqual([m.stats("20270105").rounds, m.stats("20270105").average, m.stats("20270105").streak], [1, 17, 1]);
});

test("a first-release nine from another day never joins the record", () => {
  store(oldMemory({
    rounds: { "20270103:regular": oldRound(S), "20270105:regular": oldRound(S) }, done: { "20270103:regular": 16, "20270105:regular": 16 },
    average: { regular: { rounds: 1, putts: 16, best: 11 }, major: { rounds: 0, putts: 0, best: 31 } }, streak: { last: "20270105", days: 1, best: 1 },
  }));
  assert.deepEqual(openMemory().list.map((e) => e.d), ["20270105"]);
});

test("a first-release round left on the 9th hole stays on the hole it was putted on", () => {
  const lie = { strokes: 1, ball: [1, 2], first: { holed: false, x: 1, y: 1 } };
  store(oldMemory({ rounds: { "20270105:regular": oldRound(S.slice(0, 8), lie), "20270105:major": oldRound(S.slice(0, 3), lie), "20270104:regular": oldRound(S.slice(0, 8)) } }));
  const m = openMemory();
  assert.deepEqual(m.round("20270105", "regular").shot, { id: null, ft: 6 });
  assert.deepEqual(m.round("20270105", "regular").ball, [1, 2]);
  assert.equal(m.round("20270105", "major").holes.length, 3);
  assert.equal(m.round("20270104", "regular").shot, null); // the 9th was not begun, so it may be the famous putt
});

test("a round under way comes back, a famous putt with the green it was on", () => {
  const m = openMemory(), r = { ...freshRound(), holes: S.slice(0, 8).map(hole), strokes: 1, ball: [3, 4], first: { holed: false, x: 1, y: 2 }, shot: { id: "spaun-2025", ft: 64 } };
  m.keepRound("20270105", "regular", r);
  m.keepRound("20270105", "famous", { ...freshRound(), strokes: 2, ball: [0, 1], first: { holed: false, x: 1, y: 2 }, shot: { id: "pak-1998", ft: 18 } });
  const back = openMemory();
  assert.deepEqual(back.round("20270105", "regular"), r);
  assert.equal(back.round("20270105", "famous").strokes, 2);
});

test("a replay has a place of its own, so the round that counts stays", () => {
  const m = openMemory();
  m.keepRound("20270105", "regular", { ...freshRound(), holes: S.map(hole), shot: { id: null, ft: 6 } });
  m.finish(entry("20270105"), true);
  m.keepRound("20270105", "regular", { ...freshRound(true), holes: [hole(1)] });
  const back = openMemory();
  assert.equal(back.round("20270105", "regular").holes.length, 9);
  assert.equal(back.round("20270105", "regular", true).holes.length, 1);
});

test("three days stay hole by hole, the day being played too, and the list keeps them all", () => {
  const m = openMemory();
  for (const d of ["20270103", "20270104", "20270105", "20270106"]) {
    m.keepRound(d, "regular", { ...freshRound(), holes: S.map(hole), shot: { id: null, ft: 6 } });
    m.finish(entry(d), true);
  }
  assert.equal(m.round("20270103", "regular"), null);
  assert.equal(openMemory().list.length, 4);
  m.keepRound("20270102", "regular", { ...freshRound(), holes: [hole(2)] }); // a friend's link to an older day
  assert.equal(openMemory().round("20270102", "regular").holes.length, 1);
});

for (const [name, raw] of Object.entries({
  "not JSON": "{\"list\":[{", "a word": "\"hello\"", "a number": "7", null: "null", "a list": "[1,2]",
  "wrong shapes": JSON.stringify({ list: "x", before: 3, rounds: { "20270105:regular": { holes: [{ n: 99 }] }, bad: 1 }, done: { "20270105:regular": "16", "20270105:famous": 99 }, average: 4, streak: { last: "20270230", days: -1 }, player: "short", tint: "gold" }),
  "a half-good list": JSON.stringify({ list: [entry("20270105"), null, { d: "20270106", m: "regular", s: [1] }, { d: 5 }] }),
})) test(`damaged storage: ${name}`, () => {
  store(raw);
  const m = openMemory();
  assert.ok(m.list.length <= 1);
  assert.equal(m.round("20270105", "regular"), null);
  assert.equal(m.tint().key, "white");
  assert.equal(m.finish(entry("20270107"), true), true);
  assert.equal(openMemory().done("20270107", "regular"), 16);
});

for (const how of ["blocked", "full"]) test(`the game goes on when storage is ${how}`, () => {
  broken = how;
  const m = openMemory();
  m.keepRound("20270105", "regular", { ...freshRound(), holes: [hole(2)] });
  assert.equal(m.round("20270105", "regular").holes.length, 1);
  assert.equal(m.finish(entry("20270105"), true), true);
  assert.equal(m.finish(entry("20270105"), true), false);
  assert.match(m.player(), /^[\w-]{16,64}$/);
  assert.equal(openMemory().list.length, 0);
});

test("a round finished in a second tab stands", () => {
  const [one, two] = [openMemory(), openMemory()];
  assert.equal(one.finish(entry("20270105", S), true), true);
  assert.equal(two.finish(entry("20270105", [1, 1, 1, 1, 1, 1, 1, 1, 1]), true), false);
  assert.deepEqual(openMemory().list, [entry("20270105", S)]);
});

test("the server's rounds join the list, and its score stands where the two differ", () => {
  const m = openMemory();
  m.finish(entry("20270105"), true);
  m.finish(entry("20270106"), true);
  m.keepRound("20270106", "regular", { ...freshRound(), holes: S.map(hole), shot: { id: null, ft: 6 } });
  m.merge(answerWith([["20270106", "regular", "222222222"], ["20270105", "regular", S.join("")], ["20270101", "major", "222222222"], ["bad", 1]], [2, 2, 2, 2, 2, 2, 2, 2, 2]), entry("20270106"));
  const back = openMemory();
  assert.deepEqual(back.list.map((e) => [e.d, e.m, sum(e.s), e.h]), [["20270101", "major", 18, null], ["20270105", "regular", 16, 8], ["20270106", "regular", 18, null]]);
  assert.equal(back.done("20270106", "regular"), 18);
  assert.equal(back.round("20270106", "regular"), null); // the round that lost is a replay now, whatever is on screen
  assert.equal(back.round("20270106", "regular", true).again, true);
});

// ---------------------------------------------------------------- two tabs, and the back button's old copy of a page

test("a tab that opened first never writes over what a second one finished", () => {
  const first = openMemory(), second = openMemory();
  second.finish(entry("20270105"), true);
  const id = second.player();
  first.set({ grid: false });
  const back = openMemory();
  assert.deepEqual(back.list, [entry("20270105")]);
  assert.deepEqual([back.player(), back.settings.grid], [id, false]);
  first.keepRound("20270105", "major", { ...freshRound(), holes: [hole(2)] });
  assert.equal(openMemory().list.length, 1);
  assert.equal(first.player(), id);
});

test("scores deleted in one tab stay deleted when the other one saves", () => {
  store({ ...oldMemory(), list: [entry("20270104"), entry("20270105")], player: "a-random-id-of-24-chars_" });
  const first = openMemory(), second = openMemory();
  second.clear();
  second.forgotten();
  first.set({ tint: "white" });
  assert.deepEqual([openMemory().list, openMemory().settings.player], [[], null]);
});

test("the settings object stays the same one when the memory is read again", () => {
  const first = openMemory(), settings = first.settings;
  openMemory().set({ colors: false });
  first.refresh();
  assert.equal(settings.colors, false);
  assert.equal(first.settings, settings);
});

test("a round finished in two tabs: the first stands, hole by hole too", () => {
  const [one, two] = [openMemory(), openMemory()], other = [2, 2, 2, 2, 2, 2, 2, 2, 2], round = (s, again) => ({ ...freshRound(again), holes: s.map(hole), shot: { id: null, ft: 6 } });
  assert.equal(one.finish(entry("20270105"), true), true);
  one.keepRound("20270105", "regular", round(S));
  assert.equal(two.finish(entry("20270105", other), true), false);
  two.keepRound("20270105", "regular", round(other, true));
  const back = openMemory();
  assert.deepEqual([back.round("20270105", "regular"), back.round("20270105", "regular", true)].map((r) => sum(r.holes.map((h) => h.n))), [16, 18]);
});

test("storage that fills up in mid-round loses nothing the page holds, and shares again once there is room", () => {
  const m = openMemory();
  m.finish(entry("20270104"), true);
  broken = "full";
  m.finish(entry("20270105"), true);
  m.set({ grid: false });
  assert.equal(m.list.length, 2);
  broken = "";
  m.set({ grid: true });
  assert.equal(openMemory().list.length, 2);
});

test("an old nine under way outlives a change of settings", () => {
  const m = openMemory();
  for (const d of ["20270103", "20270104", "20270105"]) m.finish(entry(d), true);
  m.keepRound("20270102", "regular", { ...freshRound(), holes: [hole(2)] });
  m.set({ grid: false });
  const back = openMemory();
  back.openDay("20270102");
  back.set({ colors: false });
  assert.equal(openMemory().round("20270102", "regular").holes.length, 1);
});

test("an answer that comes after the scores were deleted brings nothing back", () => {
  const m = openMemory(), rows = [["20270105", "regular", S.join("")], ["20270104", "regular", S.join("")]];
  m.finish(entry("20270105"), true);
  m.clear();
  m.merge(answerWith(rows, S), entry("20270105"));
  assert.deepEqual(openMemory().list, []);
  m.forgotten();
  m.merge(answerWith(rows, S), entry("20270105"));
  assert.deepEqual(openMemory().list, []);
});

test("a round waits to be sent until the service has answered for it", () => {
  const m = openMemory();
  m.finish(entry("20270104"), true);
  m.finish(entry("20270105"), true);
  assert.deepEqual(m.unsent(["20270104", "20270105"]).map((e) => e.d), ["20270104", "20270105"]);
  m.merge(answerWith([["20270105", "regular", S.join("")]], S), entry("20270105"));
  assert.deepEqual(openMemory().unsent(["20270104", "20270105"]).map((e) => e.d), ["20270104"]);
  assert.deepEqual(openMemory().unsent(["20270103"]), []);
});

test("the player's id is made once and kept", () => {
  const id = openMemory().player();
  assert.match(id, /^[\w-]{16,64}$/);
  assert.equal(openMemory().player(), id);
});

test("deleting clears every score, keeps the settings, and keeps the id until the server has answered", () => {
  store({ ...oldMemory({ leaveOut: true, grid: false, tint: "yellow" }), list: [entry("20270104"), entry("20270105")], before: { regular: { rounds: 3, putts: 50, best: 4 }, streak: { last: "20270103", days: 3, best: 3 } } });
  const m = openMemory(), id = m.player();
  m.keepRound("20270105", "regular", { ...freshRound(), holes: [hole(1)] });
  m.clear();
  let back = openMemory();
  assert.deepEqual([back.list.length, back.before, back.round("20270105", "regular"), back.done("20270105", "regular"), back.tint().key], [0, null, null, null, "white"]);
  assert.deepEqual([back.settings.leaveOut, back.settings.grid, back.settings.forget, back.player()], [true, false, true, id]);
  back.finish(entry("20270106"), true);
  back.forgotten();
  back = openMemory();
  assert.equal(back.list.length, 1); // played after the deletion, so it stays
  assert.equal(back.settings.forget, false);
  assert.notEqual(back.player(), id);
});

test("what is saved reads back the same", () => {
  store(oldMemory({ done: { "20270110:regular": 16 }, rounds: { "20270110:regular": oldRound(S) }, average: { regular: { rounds: 9, putts: 150, best: 3 }, major: { rounds: 0, putts: 0, best: 31 } }, streak: { last: "20270110", days: 4, best: 6 } }));
  const m = openMemory();
  m.set({});
  const once = stored();
  openMemory().set({});
  assert.deepEqual(stored(), once);
  assert.deepEqual(readMemory(once).before, m.before);
  assert.equal(stats(readMemory(once).list, "20270110", readMemory(once).before).rounds, 9);
});

// ---------------------------------------------------------------- the score service, never the real one

const answer = { rounds: 60, totals: { 16: 4, 18: 56 }, one_putts: [9, 8, 7, 6, 5, 4, 3, 2, 1], counted: true, yours: S, history: [["20270105", "regular", S.join("")]] };
function network(reply, hostname = "doglegdata.com") {
  const calls = [];
  globalThis.location = { hostname };
  globalThis.fetch = async (url, init) => {
    calls.push({ url, ...init, body: JSON.parse(init.body) });
    return reply(init);
  };
  return calls;
}
const ok = (body) => () => ({ ok: true, json: async () => body });
const ID = "a-random-id-of-24-chars_";

test("a round goes out once, with the day, the game, the scores and the id", async () => {
  const calls = network(ok(answer)), got = await sendRound(entry("20270105"), ID);
  assert.equal(calls.length, 1);
  assert.deepEqual([calls[0].url, calls[0].credentials, calls[0].body], ["https://scores.doglegdata.com/round", "include", { day: "20270105", mode: "regular", scores: S, player: ID }]);
  assert.equal(got.rank.rounds, 61); // the service adds this round within a minute, so the page adds it now
  assert.equal(got.rank.totals[16], 5);
  assert.deepEqual(got.rank.one_putts, [10, 8, 8, 6, 5, 5, 3, 2, 2]);
});

const FT = 0.3048;
/** A hole as the page writes it: a first putt of 14 ft that stopped 3 ft short and 4 ft right, or one holed. */
const putted = (n) => (n === 1 ? { holed: true, x: 0, y: 0, side: null, ft: 8, pace: null, aim: null, n } : { holed: false, x: 4 * FT, y: -3 * FT, side: "low", ft: 14, pace: -3.14159, aim: 4.5678, n });
const putRound = (s, more = {}) => ({ ...freshRound(), holes: s.map(putted), rules: 2, began: 1000, secs: 212, ...more });
const MADE = [8, 0, 0, 1, null, null], MISSED = [14, -3, 4, 0, -3.14, 4.57];

test("beside the scores go the rules, the level, the miss, the time and each first putt", async () => {
  const round = putRound(S), extra = extraOf(entry("20270105"), round);
  assert.deepEqual(extra, { rules: 2, level: 8, miss_ft: Math.round(missFeet(round.holes) * 100) / 100, secs: 212, detail: S.map((n) => (n === 1 ? MADE : MISSED)) });
  const calls = network(ok(answer));
  await sendRound(entry("20270105"), ID, extra);
  assert.deepEqual(calls[0].body, { day: "20270105", mode: "regular", scores: S, player: ID, extra });
});

test("the miss goes out as the round's own rules count it", () => {
  const far = (rules) => { const round = putRound(S, { rules }); Object.assign(round.holes[1], { x: 0, y: 30 * FT }); return extraOf(entry("20270105"), round); };
  assert.ok(far(2).miss_ft > far(3).miss_ft, "row 3 counts no miss past 6 feet");
  assert.equal(far(3).detail[1][1], 30, "the putt itself is kept as it was");
});

test("what the page does not know it leaves out, and never guesses", () => {
  const e = entry("20270105"), of = (round) => extraOf(e, round);
  assert.equal(of(null), undefined, "the round is gone from this browser");
  assert.equal(of(putRound([2, 2, 2, 2, 2, 2, 2, 2, 2])), undefined, "another round stands");
  assert.equal(of(putRound(S, { rules: null })), undefined);
  const old = putRound(S, { began: null, secs: null });
  for (const key of ["ft", "pace", "aim"]) delete old.holes[1][key]; // begun before the page kept them
  assert.deepEqual([of(old).detail, of(old).secs, of(old).level], [null, null, 8]);
  assert.deepEqual([of(putRound(S, { secs: -5 })).secs, of(putRound(S, { secs: 1e6 })).secs], [null, null]); // a clock that was set, a tab left open for days
  const wild = putRound(S);
  wild.holes[1].aim = null;
  assert.deepEqual(of(wild).detail[1], [14, -3, 4, 0, -3.14, null]);
  assert.equal(extraOf(entry("20270105", [2], "famous", null), putRound([2])).level, null);
});

test("a reload keeps how long the round has taken", () => {
  store({ list: [], rounds: { "20270105:regular": putRound(S), "20270104:regular": putRound(S, { began: "x", secs: {} }), "20270103:regular": oldRound(S) } });
  const m = openMemory(), times = (d) => [m.round(d, "regular").began, m.round(d, "regular").secs];
  assert.deepEqual([times("20270105"), times("20270104"), times("20270103")], [[1000, 212], [null, null], [null, null]]);
});

test("a round the service already has is not added twice", async () => {
  network(ok({ ...answer, counted: false }));
  assert.equal((await sendRound(entry("20270105"), ID)).rank.rounds, 60);
});

test("a famous putt is one score long", async () => {
  network(ok({ ...answer, one_putts: [9], yours: [2] }));
  assert.equal((await sendRound(entry("20270105", [2], "famous", null), ID)).rank.one_putts.length, 1);
});

test("only doglegdata.com calls the service", async () => {
  for (const host of ["localhost", "127.0.0.1", "doglegdata.com.example.org", "preview.doglegdata.com"]) {
    const calls = network(ok(answer), host);
    assert.equal(await sendRound(entry("20270105"), ID), null);
    assert.equal(await forgetScores(ID), null);
    assert.equal(calls.length, 0);
  }
});

const { yours, ...noYours } = answer;
for (const [name, reply] of Object.entries({
  "a 500": () => ({ ok: false, json: async () => answer }), "no network": () => { throw new TypeError("failed"); }, "text, not JSON": () => ({ ok: true, json: async () => JSON.parse("<html>") }),
  "null": ok(null), "a wrong shape": ok({ ...answer, totals: [1] }), "one_putts of the wrong length": ok({ ...answer, one_putts: [1] }), "no yours": ok(noYours), "no history": ok({ ...answer, history: 4 }), "a wrong card": ok({ ...answer, yours: [0] }),
})) test(`the answer is nothing on ${name}`, async () => {
  network(reply);
  assert.equal(await sendRound(entry("20270105"), ID), null);
});

test("a service that never answers is given up on", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  network(({ signal }) => new Promise((_, no) => signal.addEventListener("abort", () => no(new Error("aborted")))));
  const got = sendRound(entry("20270105"), ID);
  t.mock.timers.tick(3000);
  assert.equal(await got, null);
});

test("deleting says how many rounds went, or null", async () => {
  const calls = network(ok({ forgotten: 12 }));
  assert.equal(await forgetScores(ID), 12);
  assert.deepEqual([calls[0].url, calls[0].body], ["https://scores.doglegdata.com/forget", { player: ID }]);
  network(ok({}));
  assert.equal(await forgetScores(ID), null);
});

test("deleting waits for a round on its way, which would land after it and stay", async () => {
  let land;
  const calls = network(() => new Promise((done) => { land = () => done({ ok: true, json: async () => ({ ...answer, forgotten: 1 }) }); }));
  const sent = sendRound(entry("20270105"), ID), gone = forgetScores(ID);
  await new Promise((go) => setTimeout(go, 5));
  assert.deepEqual(calls.map((c) => new URL(c.url).pathname), ["/round"]);
  land();
  await sent;
  await new Promise((go) => setTimeout(go, 5));
  assert.deepEqual(calls.map((c) => new URL(c.url).pathname), ["/round", "/forget"]);
  land();
  assert.equal(await gone, 1);
});

// ---------------------------------------------------------------- PR 1: the settings, and the rules a round began with

test("cups and no sound for a new player, and what they pick is remembered", () => {
  const m = openMemory();
  assert.deepEqual([m.settings.aimUnit, m.settings.sound], ["cups", false]);
  m.set({ aimUnit: "inches", sound: true });
  const again = openMemory();
  assert.deepEqual([again.settings.aimUnit, again.settings.sound], ["inches", true]);
});

test("inches stored by an older release are dropped once, and a later pick stays", () => {
  store({ list: [], unit: "inches", aimIn: "inches" });
  const m = openMemory();
  assert.equal(m.settings.aimUnit, "cups");
  m.set({ aimUnit: "inches" });
  assert.equal(openMemory().settings.aimUnit, "inches");
});

test("a damaged setting falls back to cups and no sound", () => {
  for (const bad of [{ aimUnit: "feet", sound: "yes" }, { aimUnit: null, sound: 1 }, { aimUnit: 7, sound: {} }]) {
    const m = readMemory(bad);
    assert.deepEqual([m.aimUnit, m.sound], ["cups", false]);
  }
});

const under = (key) => (r) => r.rules === key;
test("a round half played on the old page began under the first rules", () => {
  const half = { ...oldRound([1, 2, 3]), shot: null }, lie = { ...oldRound([2]), strokes: 1, ball: [1, 2], first: { holed: false, x: 0.4, y: 1 } };
  const m = readMemory({ rounds: { "20261231:regular": half, "20261231:major": lie }, list: [] });
  assert.ok(under(1)(m.rounds["20261231:regular"]), "three holes in");
  assert.ok(under(1)(m.rounds["20261231:major"]), "one stroke in");
});

test("a round keeps the rules it began with through a reload and a day", () => {
  store({ list: [] });
  const m = openMemory();
  m.keepRound("20270105", "regular", { ...freshRound(), rules: 2, holes: [hole(2)] });
  m.keepRound("20270104", "regular", { ...freshRound(), rules: 1, holes: [hole(2)] });
  const again = openMemory();
  assert.ok(under(2)(again.round("20270105", "regular")));
  assert.ok(under(1)(again.round("20270104", "regular")));
});

test("rounds that are over keep their level", () => {
  const list = [entry("20261230", S, "regular", 8), entry("20261231", [2, 2, 2, 2, 2, 2, 2, 2, 2], "regular", 23), entry("20261231", S, "major", -2)];
  store({ list, aimUnit: "cups" });
  const m = openMemory();
  assert.deepEqual(m.list, list);
  m.finish(entry("20270105", S, "regular", 3), true);
  assert.deepEqual(openMemory().list, [...list, entry("20270105", S, "regular", 3)]);
});

test("golfers met are there after a reload, once for a day however often they are kept", () => {
  const m = openMemory(), rory = { id: "rory-mcilroy", d: "20270105" };
  assert.equal(m.met, null);
  m.meet(rory);
  m.meet(rory, { id: "rory-mcilroy", d: "20270106" });
  assert.deepEqual(openMemory().met, [rory, { ...rory, d: "20270106" }]);
});

test("two tabs keep each other's golfers", () => {
  const first = openMemory(), second = openMemory();
  first.meet({ id: "taco", d: "20270105" });
  second.meet({ id: "riggs", d: "20270106" });
  first.refresh();
  assert.deepEqual(first.met.map((g) => g.id), ["taco", "riggs"]);
});

test("damaged golfers are dropped, and a list that is no list reads as none kept", () => {
  const met = (v) => readMemory({ met: v }).met;
  assert.deepEqual(met([null, 7, "x", {}, { id: "taco" }, { id: "taco", d: "20271301" }, { id: "<b>", d: "20270105" }, { id: 5, d: "20270105" }, { id: "taco", d: "20270105", more: 1 }]), [{ id: "taco", d: "20270105" }]);
  for (const bad of [undefined, null, {}, "taco", 5]) assert.equal(met(bad), null);
});

test("golfers met are kept with the storage blocked, and go with Delete my scores", () => {
  broken = "blocked";
  const m = openMemory();
  m.meet({ id: "taco", d: "20270105" });
  assert.equal(m.met.length, 1);
  broken = "";
  m.meet({ id: "riggs", d: "20270106" });
  m.clear();
  assert.deepEqual([m.met, stored().met, openMemory().met], [[], [], []]);
});

test("the golfers met never go to the server", async () => {
  const m = openMemory();
  m.finish(entry("20270105"), true);
  m.meet({ id: "taco", d: "20270105" });
  const was = globalThis.fetch, was2 = globalThis.location;
  let sent = "";
  globalThis.fetch = async (_, { body }) => { sent += body; return { ok: false }; };
  globalThis.location = { hostname: "doglegdata.com" };
  try {
    await sendRound(m.list[0], m.player(), extraOf(m.list[0], null)).catch(() => {});
    assert.match(sent, /"scores":\[1,2,1/);
    assert.doesNotMatch(sent, /taco/);
  } finally {
    globalThis.fetch = was;
    if (was2 === undefined) delete globalThis.location; else globalThis.location = was2;
  }
});

// ---------------------------------------------------------------- today's run of Sudden Death

const NOW = "20270105";
/** Holes `n` putts of the run of a day. */
const holes = (m, n, d = NOW) => { for (let made = 0; made < n; made++) assert.equal(m.puttDaily(d, made, true), true); };

test("today's run is there after a reload, at the putt it was at, and then over", () => {
  store({ sudden: 2 });
  holes(openMemory(), 3);
  assert.deepEqual(openMemory().settings.daily, { d: NOW, made: 3, out: false, before: 2 });
  assert.equal(openMemory().puttDaily(NOW, 3, false), true);
  assert.deepEqual(openMemory().settings.daily, { d: NOW, made: 3, out: true, before: 2 });
});

test("the first try at today's run stands", () => {
  const m = openMemory();
  holes(m, 1);
  m.puttDaily(NOW, 1, false);
  const first = stored();
  for (const [made, holed] of [[0, true], [0, false], [1, true], [1, false], [2, true]]) assert.equal(openMemory().puttDaily(NOW, made, holed), false);
  assert.deepEqual(stored().daily, first.daily);
});

test("a second tab that is behind writes nothing, and one that is level goes on", () => {
  const a = openMemory(), b = openMemory();
  holes(a, 2);
  assert.equal(b.puttDaily(NOW, 0, false), false); // its first putt, with the run on its third
  assert.equal(b.puttDaily(NOW, 1, true), false);
  assert.deepEqual(stored().daily, { d: NOW, made: 2, out: false, before: 0 });
  assert.deepEqual([0, 1, 2, 3].map((n) => b.atDaily(NOW, n)), [false, false, true, false]);
  assert.equal(b.puttDaily(NOW, 2, false), true);
  assert.equal(b.atDaily(NOW, 2), false);
  assert.equal(a.puttDaily(NOW, 2, true), false); // out in the other tab
  assert.equal(stored().daily.out, true);
});

test("a new day takes the place of an old one, and never the other way around", () => {
  const m = openMemory();
  holes(m, 2, "20270104");
  assert.equal(m.puttDaily(NOW, 2, true), false); // a run of today starts at its first putt
  assert.equal(m.puttDaily(NOW, 0, true), true);
  assert.equal(m.puttDaily("20270104", 2, false), false); // the clock went back
  assert.deepEqual(stored().daily, { d: NOW, made: 1, out: false, before: 2 });
});

test("holing the last putt ends today's run", () => {
  holes(openMemory(), RUN_PUTTS);
  assert.deepEqual(openMemory().settings.daily, { d: NOW, made: RUN_PUTTS, out: true, before: 0 });
});

test("a page closed in mid-roll still has its best run", () => {
  holes(openMemory(), 4); // the page writes the best when the ball has stopped
  assert.equal(openMemory().settings.sudden, 4);
  assert.equal(openMemory().puttDaily("20270106", 0, false), true);
  assert.deepEqual([openMemory().settings.sudden, openMemory().settings.daily.before], [4, 4]);
});

test("a damaged run reads as none", () => {
  const good = { d: NOW, made: 3, out: false, before: 2 };
  assert.deepEqual(readMemory({ daily: good }).daily, good);
  assert.deepEqual(readMemory({ daily: { ...good, more: "<b>" } }).daily, good);
  for (const daily of [undefined, null, 7, "x", [], {}, { ...good, d: "20270231" }, { ...good, d: 20270105 }, { ...good, made: -1 }, { ...good, made: 2.5 }, { ...good, made: "3" }, { ...good, made: RUN_PUTTS + 1 }, { ...good, made: RUN_PUTTS }, { ...good, out: 1 }, { ...good, before: undefined }]) assert.equal(readMemory({ daily }).daily, null, JSON.stringify(daily));
});

test("Delete my scores takes today's run, and a run under way in another tab does not bring it back", () => {
  const m = openMemory(), other = openMemory();
  holes(m, 3);
  m.clear();
  assert.equal(openMemory().settings.daily, null);
  assert.equal(openMemory().settings.sudden, 0);
  assert.equal(other.puttDaily(NOW, 3, true), false);
  assert.equal(openMemory().settings.daily, null);
});

test("today's run is kept with the storage blocked", () => {
  broken = "blocked";
  const m = openMemory();
  holes(m, 2);
  assert.equal(m.puttDaily(NOW, 2, false), true);
  assert.deepEqual(m.settings.daily, { d: NOW, made: 2, out: true, before: 0 });
});
