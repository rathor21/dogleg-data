// A match: the putts, who wins a hole and a match, whose turn it is, and the words. Run with: node --test site/nine-greens/tests/match.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { labels } from "../balls.js";
import { hides } from "../beside.js";
import { STEEPER, behindBall, canSee } from "../camera.js";
import { FT, decodeNine, dotSpeed, gameRules, height, onGreen, rulesFor, solve } from "../greens.js";
import { HOLES, LENGTHS, MOST_HOLES, PLAYERS, closeness, consolation, createMatch, dealMatch, endLine, holeCall, puttCall, rolled, shareText, toBeat, winners } from "../match.js";
import { ninesOf } from "../sudden.js";
import { pack } from "../theirs.js";

const json = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), "utf8"));
const { days } = json("days"), nines = {};
const holesOf = async (entry) => (await Promise.all(ninesOf(entry).map(async (name) => (nines[name] ??= (await decodeNine(json(name))).holes)))).flat();
const IN = FT / 12, near = (inches) => ({ holed: false, left: inches * IN, at: [0, 0] }), HOLED = { holed: true, left: 0, at: [0, 0] };
/** Plays a hole: what each seat did, in the order of the seats. */
const play = (match, h, ...putts) => putts.forEach((putt, seat) => assert.ok(match.take(seat, h, putt)));

test("five putts of 6, 10, 15, 20 and 30 feet, then 20 feet each time, the same for a seed in every browser", async () => {
  assert.deepEqual(LENGTHS.slice(0, 7), [6, 10, 15, 20, 30, 20, 20]);
  for (const entry of days.slice(0, 7)) for (const seed of [1, 4217, 999999]) {
    const holes = await holesOf(entry), spots = dealMatch(holes, seed);
    assert.equal(spots.length, MOST_HOLES);
    spots.forEach(({ hole, ball, cup }, h) => {
      assert.ok(Math.abs(Math.hypot(ball[0] - cup[0], ball[1] - cup[1]) / FT - LENGTHS[h]) < 1e-6);
      assert.ok(onGreen(hole, ...ball), `${entry.date}, seed ${seed}, hole ${h + 1} starts off the green`);
      if (h) assert.notEqual(hole, spots[h - 1].hole);
    });
    assert.deepEqual(dealMatch(holes, seed).map((s) => s.ball), spots.map((s) => s.ball));
  }
});

test("the same six signs roll the same putt on any phone, and the one that goes in is holed", async () => {
  const rules = { ...gameRules(rulesFor("20270102"), "regular"), gimmeFt: 0 };
  for (const spot of dealMatch(await holesOf(days[3]), 7).slice(0, 5)) {
    const { hole, ball, cup } = spot, v = solve(hole, ball, cup, rules.stimp, rules.cup), m = ((Math.hypot(...v) / dotSpeed(0, rules.stimp)) ** 2 - 1) * FT;
    const six = pack({ a: Math.atan2(v[1], v[0]), m }, ball, cup), got = rolled(six, spot, rules);
    assert.equal(got.holed, true);
    assert.equal(got.left, 0);
    assert.deepEqual(rolled(six, spot, rules).at, got.at);
    const wide = rolled(pack({ a: Math.atan2(v[1], v[0]) + 0.3, m }, ball, cup), spot, rules);
    assert.ok(!wide.holed && wide.left > 0);
    for (const bad of ["000000", "zzzzzz", "<b>", "", undefined]) assert.equal(rolled(bad, spot, rules), null);
  }
});

test("holed beats not holed, then the nearest, and level players share the hole", () => {
  const won = (...putts) => winners(new Map(putts.map((p, seat) => [seat, p])));
  assert.deepEqual(won(near(3), HOLED), [1]);
  assert.deepEqual(won(near(3), near(14)), [0]);
  assert.deepEqual(won(HOLED, HOLED, near(1)), [0, 1]);
  assert.deepEqual(won(near(7.1), near(6.9), near(30)), [0, 1], "two balls that both read 7 inches");
  assert.deepEqual(won(null, near(400)), [1], "a seat that was skipped wins nothing");
  assert.deepEqual(won(null, null), []);
});

test("the strikes alone make the state, in whatever order they come, and the first of a seat stands", () => {
  const match = createMatch({ seats: [0, 1] });
  assert.ok(match.take(1, 1, near(5)), "the other phone may be a hole ahead");
  assert.equal(match.state().h, 0);
  play(match, 0, near(9), near(4));
  assert.equal(match.take(0, 0, HOLED), false);
  assert.equal(match.take(5, 0, HOLED), false, "no such seat");
  const { h, missing, points, rows } = match.state();
  assert.deepEqual([h, missing, [...points.values()], rows.length], [1, [0], [0, 1], 1]);
});

test("a match is over after five, or after the first hole somebody wins from level", () => {
  const match = createMatch({ seats: [0, 1] });
  for (let h = 0; h < 4; h++) play(match, h, h % 2 ? near(1) : near(9), near(5));
  play(match, 4, near(5), near(5));
  assert.deepEqual([match.state().over, match.state().h, [...match.state().points.values()]], [false, 5, [3, 3]]);
  play(match, 5, HOLED, HOLED);
  assert.equal(match.state().over, false);
  play(match, 6, near(20), HOLED);
  const state = match.state();
  assert.deepEqual([state.over, state.top, endLine(state, [0, 1])], [true, [1], "Blue wins 5-4"]);
  assert.equal(endLine(state, [0, 1], 1), "You beat Red 5-4");
  assert.equal(endLine(state, [0, 1], 0), "Blue beat you 5-4");
  assert.match(shareText(state, [0, 1]), /^Blue beat Red 5-4 on Nine Greens\..*\nhttps:\/\/doglegdata\.com\/nine-greens\/\?m=match$/);
});

test("extra holes are for the players in front", () => {
  const match = createMatch({ seats: [0, 1, 2] });
  for (let h = 0; h < HOLES; h++) play(match, h, near(2), near(2), near(50));
  assert.deepEqual(match.state().playing, [0, 1]);
  play(match, 5, near(1), near(2));
  assert.deepEqual([match.state().over, match.state().top], [true, [0]]);
  assert.equal(endLine(match.state(), [0, 1, 2]), "Red wins 6-5-0");
});

test("thirty level holes end level, and that is quick to work out", () => {
  const match = createMatch({ seats: [0, 1, 2, 3, 4, 5, 6, 7] });
  for (let h = 0; h < MOST_HOLES; h++) play(match, h, ...Array(8).fill(HOLED));
  const from = performance.now(), state = match.state();
  assert.ok(performance.now() - from < 50);
  assert.deepEqual([state.over, state.h, state.top.length], [true, 29, 8]);
  assert.match(endLine(state, match.seats), /^All level, 30-30/);
  assert.equal(match.take(0, MOST_HOLES, HOLED), false);
});

test("with one phone each player putts once a hole, and who goes first moves on each hole and each match", () => {
  for (const n of [2, 3, 4]) {
    const firsts = [0, 1].map((no) => {
      const match = createMatch({ seats: Array.from({ length: n }, (_, i) => i), no }), first = [];
      for (let h = 0; h < HOLES; h++) {
        const order = [];
        for (let i = 0; i < n; i++) { order.push(match.turn()); match.take(order[i], h, near(10 + order[i] * (h + 1))); }
        assert.equal(new Set(order).size, n);
        first.push(order[0]);
      }
      return first;
    });
    assert.deepEqual(firsts, [0, 1].map((no) => Array.from({ length: HOLES }, (_, h) => (h + no) % n)));
  }
});

test("the next player hears how close, never which side or whether it was long", () => {
  assert.equal(toBeat([undefined, undefined]), "Closest wins.");
  assert.equal(toBeat([near(14), undefined]), "Beat 14 inches.");
  assert.equal(toBeat([near(30), near(26.2), undefined]), "Beat 2 ft 2 in.");
  assert.equal(toBeat([near(2), HOLED]), "Hole it to tie.");
  for (const putt of [near(14), HOLED]) assert.doesNotMatch(JSON.stringify([toBeat([putt]), puttCall(putt, null)]), /left|right|short|long|past|low|high|wins/i);
});

test("the loser gets one true thing they did better, or nothing", () => {
  const end = (...holes) => { const m = createMatch({ seats: [0, 1] }); holes.forEach((putts, h) => play(m, h, ...putts)); return m.state(); };
  const four = [[near(4), near(9)], [near(4), near(9)], [near(4), near(9)]];
  assert.equal(consolation(end(...four, [near(30), HOLED], [near(4), near(9)]), [0, 1]), "Blue holed the longest one, 20 feet.");
  assert.equal(consolation(end(...four, [near(30), HOLED], [near(4), near(9)]), [0, 1], 1), "You holed the longest one, 20 feet.");
  assert.equal(consolation(end(...four, [near(30), HOLED], [near(4), near(9)]), [0, 1], 0), "", "the winner needs none");
  assert.equal(consolation(end(...four, [near(4), near(2)], [near(4), near(9)]), [0, 1]), "Blue had the closest putt.");
  assert.equal(consolation(end(...four, [near(4), near(4)], [near(4), near(9)]), [0, 1]), "");
  assert.equal(consolation(end(...four, [near(30), near(20)], [HOLED, near(9)]), [0, 1]), "Blue won hole 4.");
});

test("the winner's moment and the tiles", () => {
  const hole = (...putts) => { const m = createMatch({ seats: putts.map((_, i) => i) }); play(m, 0, ...putts); return m.state().rows[0]; };
  assert.deepEqual(holeCall(hole(near(14), HOLED)), { text: "Blue wins it", sub: "In the hole.", tier: 3 });
  assert.deepEqual(holeCall(hole(near(14), near(9))), { text: "Blue wins it", sub: "9 inches away.", tier: 2 });
  assert.equal(holeCall(hole(HOLED, HOLED)).text, "Level");
  assert.equal(holeCall(hole(HOLED, HOLED, near(4))).text, "Red and Blue win");
  assert.equal(holeCall(hole(near(14), near(9)), 1).text, "Your hole!");
  assert.equal(holeCall(hole(near(14), near(9)), 0).tier, 0, "no party for the other player's hole");
  assert.deepEqual([near(7), near(30), HOLED, null].map(closeness), ['7"', "3'", "In", "–"]);
});

test("a player has a color, a name and a letter of their own", () => {
  for (const key of ["name", "letter", "ball"]) assert.equal(new Set(PLAYERS.map((p) => p[key])).size, 8, key);
});

test("the names of four balls in one spot do not lie on each other", () => {
  const at = (x, y) => ({ x, y, r: 6, wide: 60 });
  for (const spots of [[at(180, 200), at(182, 201), at(179, 203), at(185, 199)], [at(8, 8), at(10, 9), at(6, 10), at(9, 12)], [at(385, 470), at(380, 474)]]) {
    const boxes = labels(spots, 390, 480);
    boxes.forEach(([x, y, w, h], i) => {
      assert.ok(x >= 0 && y >= 0 && x + w <= 390 && y + h <= 480);
      for (const [a, b, c, d] of boxes.slice(0, i)) assert.ok(x >= a + c || a >= x + w || y >= b + d || b >= y + h, "two names overlap");
    });
  }
});

test("a friend's ball is hidden by the same rises as the arrows", async () => {
  let all = 0, off = 0, hid = 0;
  for (const spot of dealMatch(await holesOf(days[0]), 3)) {
    const { hole, ball, cup } = spot, high = behindBall(hole, ball, cup, 358, 398), L = Math.hypot(cup[0] - ball[0], cup[1] - ball[1]);
    for (const drop of [0, 1.2, 1.9]) for (let n = 0; n < 60; n++) { // from the aiming view and from nearer the grass, as on the way to the cup
      const cam = { ...high, eye: [high.eye[0], high.eye[1], high.eye[2] - drop] }, a = n * 0.7, r = L * (0.2 + n / 50), x = cup[0] + r * Math.cos(a), y = cup[1] + r * Math.sin(a), sees = canSee(cam, x, y);
      if (height(hole, ...cam.eye) * STEEPER > cam.eye[2]) continue; // under the ground
      all++;
      hid += !sees;
      off += sees === hides(hole, cam.eye, x, y);
    }
  }
  assert.ok(all > 3000 && hid > 100, `${hid} of ${all} hidden`);
  assert.ok(off / all < 0.01, `${off} of ${all} differ`);
});
