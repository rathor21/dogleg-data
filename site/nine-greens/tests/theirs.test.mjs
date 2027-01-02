// A friend's putts in a link: packed, unpacked and rolled again. Run with: node --test site/nine-greens/tests/theirs.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { FT, decodeNine, dotSpeed, gameRules, roll, rulesFor, solve, stateFromUrl } from "../greens.js";
import { extraOf } from "../service.js";
import { dareLink, readDare } from "../sudden.js";
import { pack, pullAt, pullsOf, readPulls, theirLine, theirPutt, unpack } from "../theirs.js";
import { duelIntro } from "../versus.js";

const json = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), "utf8"));
const DAY = "20270106", entry = json("days").days.find((d) => d.date === DAY);
const games = await Promise.all(["regular", "major"].map(async (mode) => ({ mode, rules: gameRules(rulesFor(DAY), mode), holes: (await decodeNine(json(entry[mode]))).holes.map((hole) => ({ hole, ball: hole.putts[mode].ball, cup: hole.putts[mode].hole })) })));
const line = ({ ball, cup }) => ({ to: Math.atan2(cup[1] - ball[1], cup[0] - ball[0]), L: Math.hypot(cup[0] - ball[0], cup[1] - ball[1]) });
const rolled = ({ hole, ball, cup }, { a, m }, rules) => { const v = dotSpeed(m / FT, rules.stimp); return roll(hole, ball, [v * Math.cos(a), v * Math.sin(a)], cup, rules.stimp, rules.cup); };

test("a putt goes into six signs and comes back to within a third of a millimeter", () => {
  for (const { holes } of games) for (const spot of holes) for (const turn of [-3, -0.4, -0.01, 0, 0.0123, 0.9, 3]) for (const far of [0.1, 1, 2.7]) {
    const { to, L } = line(spot), six = pack({ a: to + turn, m: far * L }, spot.ball, spot.cup), got = unpack(six, spot.ball, spot.cup);
    assert.match(six, /^[0-9A-Za-z]{6}$/);
    assert.ok(Math.abs(got.a - to - turn) * L < 0.0003 && Math.abs(got.m - far * L) <= 0.00051, `${turn} ${far}`);
    assert.equal(pack(got, spot.ball, spot.cup), six, "what was rolled packs to the same signs");
  }
});

test("the friend sees the ball where the sender's stopped, or sees it drop", () => {
  let holed = 0, all = 0;
  for (const { rules, holes } of games) for (const spot of holes) {
    const { to, L } = line(spot), v = solve(spot.hole, spot.ball, spot.cup, rules.stimp, rules.cup);
    const hands = [-0.06, -0.01, 0.02, 0.05].map((t, i) => ({ a: to + t, m: L * (0.8 + i * 0.2) }));
    if (v) hands.push({ a: Math.atan2(v[1], v[0]), m: ((Math.hypot(...v) / dotSpeed(0, rules.stimp)) ** 2 - 1) * FT });
    for (const hand of hands) {
      const six = pack(hand, spot.ball, spot.cup), mine = rolled(spot, unpack(six, spot.ball, spot.cup), rules), got = theirPutt(six, { ...spot, rules, holed: mine.holed });
      assert.deepEqual(got.at, mine.end);
      assert.equal(theirPutt(six, { ...spot, rules, holed: !mine.holed }), null, "a putt that does not fit the card shows nothing");
      all++;
      holed += mine.holed;
    }
  }
  assert.ok(holed > 10 && all - holed > 40, `${holed} of ${all}`);
});

test("a link takes the putts of a round, with a gap where the browser kept none", () => {
  assert.equal(pullsOf([{ n: 2 }, { n: 1 }]), "");
  assert.equal(pullsOf([{ n: 2 }, { n: 1, p: "abc123" }]), "&p=000000abc123");
  assert.equal(pullsOf([{ n: 2, p: "&x=<b>" }, { n: 1, p: "abc123" }]), "&p=000000abc123");
  const { ball, cup } = games[0].holes[0];
  assert.equal(unpack("000000", ball, cup), null);
  const p = "abc123".repeat(9), q = `?d=${DAY}&c=212121212&p=${p}`;
  assert.equal(readPulls(q, 9), p);
  assert.equal(pullAt(p, 8), "abc123");
  assert.equal(stateFromUrl(q, "20261230", DAY).c, "212121212", "the card reads as before");
});

test("what is no putt reads as none, and an old link has none", () => {
  for (const q of ["", "?c=212121212", "?p=abc12", `?p=${"abc123".repeat(8)}`, `?p=${"abc12-".repeat(9)}`, `?p=${"<b>abc".repeat(9)}`]) assert.equal(readPulls(q, 9), "", q);
  assert.equal(readPulls("?p=", 0), "");
  const { ball, cup } = games[0].holes[0];
  for (const six of ["", undefined, "abc12", "abc12!", "UUUzzz"]) assert.equal(unpack(six, ball, cup), null, String(six));
});

test("Sudden Death: the link takes the putt that missed", () => {
  const run = { d: DAY, seed: 42, made: 3, pull: "Vabc12" }, search = (r) => new URL(dareLink(r)).search;
  assert.deepEqual(readDare(search(run), "20261230", DAY), run);
  assert.deepEqual(readDare(search({ ...run, pull: "" }), "20261230", DAY), { d: DAY, seed: 42, made: 3 });
  assert.ok(!search({ ...run, made: 0 }).includes("p="));
});

test("the score service never gets the putts", () => {
  const holes = Array.from({ length: 9 }, () => ({ holed: false, x: 0.2, y: 0.4, n: 2, ft: 8, pace: 1, aim: 2, p: "Qabc12" }));
  assert.ok(!JSON.stringify(extraOf({ d: DAY, s: holes.map((h) => h.n), h: 15 }, { rules: 3, secs: 90, holes })).includes("Qabc12"));
});

test("the line is never longer than the one it replaces", () => {
  const most = Math.min(...["222222222", "2"].map((c) => duelIntro(c).length));
  for (const left of [0.02, 0.6, 3.9, 12]) assert.ok(theirLine({ holed: false, left }).length <= most, theirLine({ holed: false, left }));
  assert.ok(theirLine({ holed: true }).length <= most);
});
