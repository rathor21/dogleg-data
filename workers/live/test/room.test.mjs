// The rules of the room, with no server.
//
//   node --test workers/live/test/room.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";

import { newCode } from "../../../site/nine-greens/groups.js";
import { MOST_SEED } from "../../../site/nine-greens/sudden.js";
import { pack } from "../../../site/nine-greens/theirs.js";
import { LAST_HOLE, MOST_SEED as OURS, Room, readFrame } from "../src/room.mjs";

const NOON = Date.UTC(2027, 0, 2, 12);
const DAY = "20270102";
const PUTT = "VKhG2a";
const keyOf = (n) => String(n).padStart(16, "k");

/** A room with a clock. Each player has a seat, as the Worker would remember it. */
function open() {
  const t = { room: new Room(undefined, () => 0.5), now: NOON };
  t.raw = (seat, text) => t.room.receive(seat, text, t.now);
  t.send = (seat, frame) => t.raw(seat, JSON.stringify(frame));
  t.hi = (n, more = {}) => t.send(null, { t: "hi", v: 1, day: DAY, key: keyOf(n), ...more });
  t.view = (seat = 0) => t.room.view(seat);
  t.player = (seat) => t.view().players.find((p) => p.seat === seat);
  t.strike = (seat, h, p = PUTT, m = t.view().m) => t.send(seat, { t: "strike", m, h, p });
  t.skip = (seat, h, other) => t.send(seat, { t: "skip", m: t.view().m, h, seat: other });
  t.again = (seat, m = t.view().m) => t.send(seat, { t: "again", m });
  return t;
}

/** The same with `n` players and the match on, past the countdown. */
function playing(n = 2) {
  const t = open();
  for (let i = 0; i < n; i++) t.hi(i);
  t.send(0, { t: "start" });
  t.now += 3000;
  return t;
}

const took = (result) => result.all.length > 0;
const turnedDown = (result) => result.all.length === 0 && result.me[0] === "room" && !result.no;

test("join: seats go in order, the day is the first one's, and no key gets out", () => {
  const t = open();
  assert.equal(t.hi(0).seat, 0);
  assert.equal(t.hi(1, { day: "20270103" }).seat, 1);
  assert.deepEqual(t.view(1), {
    t: "room", v: 1, seat: 1, day: DAY, m: 0, seed: null, state: "wait",
    players: [0, 1].map((seat) => ({ seat, here: true, in: false, again: false })),
    strikes: [],
  });
  assert.doesNotMatch(JSON.stringify(t.view()), /kkkk/);
});

test("join: a day far from the clock, another version and a made-up date are refused", () => {
  const t = open();
  for (const day of ["20270104", "20261231"]) assert.equal(open().hi(0, { day }).no, undefined, day);
  for (const day of ["20270105", "20261230", "20270230", "2027-1-2", ""]) assert.equal(t.hi(0, { day }).no, "day", day);
  assert.equal(t.send(null, { t: "hi", v: 2 }).no, "old");
  assert.equal(t.view().players.length, 0);
});

test("full room: the ninth is refused, and gets the seat of one who left before the match", () => {
  const t = open();
  for (let i = 0; i < 8; i++) assert.equal(t.hi(i).seat, i);
  assert.equal(t.hi(8).no, "full");
  t.room.drop(5, t.now);
  t.now += 10;
  t.room.drop(3, t.now);
  assert.equal(t.hi(8).seat, 5, "the one gone longest");
  assert.equal(t.hi(3).seat, 3, "the other still has theirs");
});

test("full room: a seat in the match is never given away", () => {
  const t = playing(8);
  t.room.drop(7, t.now);
  assert.equal(t.hi(8).no, "full");
  assert.equal(t.hi(7).seat, 7);
});

test("the key gives the seat back, with the putts that were struck", () => {
  const t = playing();
  t.strike(1, 0);
  t.room.drop(1, t.now);
  assert.equal(t.player(1).here, false);
  assert.equal(t.hi(1).seat, 1);
  assert.deepEqual(t.player(1), { seat: 1, here: true, in: true, again: false });
  assert.deepEqual(t.view(1).strikes, [[1, 0, PUTT]]);
});

test("two starts at once make one match", () => {
  const t = open();
  t.hi(0);
  assert.ok(turnedDown(t.send(0, { t: "start" })), "nobody starts alone");
  t.hi(1);
  const go = t.send(0, { t: "start" });
  assert.deepEqual(go.all, [{ t: "go", m: t.view().m, seed: 500_000, in: 3000 }, "room"]);
  const before = t.view();
  assert.deepEqual(t.send(1, { t: "start" }), { all: [], me: [] });
  assert.deepEqual(t.view(), before);
});

test("the seed is one the game can deal from", () => {
  assert.equal(OURS, MOST_SEED);
  for (const [random, seed] of [[0, 1], [0.9999999999, MOST_SEED]]) {
    const room = new Room(undefined, () => random);
    for (const n of [0, 1]) room.receive(null, JSON.stringify({ t: "hi", v: 1, day: DAY, key: keyOf(n) }), NOON);
    room.receive(0, '{"t":"start"}', NOON);
    assert.equal(room.view(0).seed, seed);
  }
});

test("the first strike stands, and everybody hears it", () => {
  const t = playing();
  const first = t.strike(0, 0);
  assert.deepEqual(first.all, [{ t: "strike", m: t.view().m, h: 0, seat: 0, p: PUTT }]);
  assert.ok(turnedDown(t.strike(0, 0, "AAAAAA")));
  t.strike(1, 0);
  assert.ok(turnedDown(t.strike(0, 0, "AAAAAA")), "and after the hole as well");
  assert.deepEqual(t.view().strikes, [[0, 0, PUTT], [1, 0, PUTT]]);
});

test("a hole opens when the one before is done", () => {
  const t = playing();
  assert.ok(turnedDown(t.strike(0, 1)));
  t.strike(0, 0);
  assert.ok(turnedDown(t.strike(0, 1)), "seat 1 is still on the first");
  t.strike(1, 0);
  assert.ok(took(t.strike(0, 1)));
});

test("a strike before the match is not taken", () => {
  const t = open();
  t.hi(0);
  assert.ok(turnedDown(t.strike(0, 0)));
});

test("the last hole is the last", () => {
  const t = playing();
  for (let h = 0; h <= LAST_HOLE; h++) for (const seat of [0, 1]) assert.ok(took(t.strike(seat, h)), `hole ${h}`);
  assert.equal(t.strike(0, LAST_HOLE + 1).no, "bad");
});

test("a putt as the game packs it is taken", () => {
  const t = playing();
  const p = pack({ a: 0.4, m: 7.3 }, [0, 0], [6, 2]);
  assert.ok(took(t.strike(0, 0, p)));
});

test("bad frames send the sender away and change nothing", () => {
  const t = playing(), m = t.view().m, before = JSON.stringify(t.view());
  const bad = [
    "", "nonsense", "null", "7", "[]", "{}", new ArrayBuffer(8),
    ...[
      { t: "toString" }, { t: "room" },
      { t: "strike", m, h: 0 }, { t: "strike", m, h: 0, p: "000000" }, { t: "strike", m, h: 0, p: "<b>aaa" }, { t: "strike", m, h: 0, p: "VKhG2aa" },
      { t: "strike", m, h: 0, p: [PUTT] }, { t: "strike", m, h: -1, p: PUTT }, { t: "strike", m, h: 0.5, p: PUTT }, { t: "strike", m, h: 31, p: PUTT }, { t: "strike", h: 0, p: PUTT },
      { t: "skip", m, h: 0 }, { t: "skip", m, h: 0, seat: 8 }, { t: "skip", m, h: 0, seat: "1" }, { t: "again" },
      { t: "hi", day: DAY, key: keyOf(1) }, { t: "hi", v: 1, day: DAY, key: "short" }, { t: "hi", v: 1, day: DAY }, { t: "hi", v: 1, day: 20270102, key: keyOf(1) },
      { t: "strike", m, h: 0, p: PUTT, pad: "x".repeat(512) },
    ].map((f) => JSON.stringify(f)),
  ];
  for (const text of bad) assert.equal(t.raw(0, text).no, "bad", String(text));
  assert.equal(JSON.stringify(t.view()), before);
  assert.equal(open().send(null, { t: "start" }).no, "bad", "hi comes first");
  assert.equal(t.hi(1).seat, 1);
  assert.equal(t.send(0, { t: "hi", v: 1, day: DAY, key: keyOf(1) }).no, "bad", "one socket, one key");
});

test("a frame is at most 512 characters", () => {
  const pad = (n) => JSON.stringify({ t: "start", x: "x".repeat(n) });
  const size = 512 - pad(0).length;
  assert.ok(readFrame(pad(size)));
  assert.equal(readFrame(pad(size + 1)), null);
});

test("skip: only after 20 s of silence, and the late putt does not count", () => {
  const t = playing();
  t.strike(0, 0);
  t.now += 19_000;
  assert.ok(turnedDown(t.skip(0, 0, 1)));
  t.now += 1000;
  assert.deepEqual(t.skip(0, 0, 1), { all: ["room"], me: [] });
  assert.ok(turnedDown(t.strike(1, 0)));
  assert.deepEqual(t.view().strikes, [[0, 0, PUTT], [1, 0, null]]);
  assert.ok(turnedDown(t.skip(0, 1, 1)), "the wait starts again on the next hole");
  assert.ok(took(t.strike(1, 1)), "and the one who was skipped plays on");
});

test("skip: the countdown is not silence", () => {
  const t = open();
  t.hi(0); t.hi(1);
  t.send(0, { t: "start" });
  t.now += 20_000;
  assert.ok(turnedDown(t.skip(0, 0, 1)));
  t.now += 3000;
  assert.ok(took(t.skip(0, 0, 1)));
});

test("skip: not oneself, not a seat that struck, not an empty seat, not by somebody watching", () => {
  const t = playing(3);
  t.strike(1, 0);
  t.hi(3);
  t.now += 60_000;
  for (const [by, seat] of [[0, 0], [0, 1], [0, 3], [0, 7], [3, 2]]) assert.ok(turnedDown(t.skip(by, 0, seat)), `${by} skips ${seat}`);
  assert.ok(took(t.skip(0, 0, 2)));
});

test("skip: somebody gone for 20 s costs no new wait on the next hole", () => {
  const t = playing();
  t.room.drop(1, t.now);
  t.now += 20_000;
  t.strike(0, 0);
  assert.ok(took(t.skip(0, 0, 1)));
  t.now += 5000;
  t.strike(0, 1);
  assert.ok(took(t.skip(0, 1, 1)));
});

test("skip: a phone that drops and comes back does not start the wait again", () => {
  const t = playing();
  t.now += 15_000;
  t.room.drop(1, t.now);
  t.now += 1000;
  t.hi(1);
  t.now += 4000;
  assert.ok(took(t.skip(0, 0, 1)));
});

test("rematch: two who want it start the next match, and everybody here plays", () => {
  const t = playing(3), first = t.view().m;
  t.strike(0, 0);
  assert.deepEqual(t.again(0), { all: ["room"], me: [] });
  assert.equal(t.player(0).again, true);
  assert.ok(took(t.again(0)), "twice from one is still one");
  assert.equal(t.view().m, first);
  const go = t.again(2);
  assert.equal(go.all[0].t, "go");
  assert.ok(t.view().m > first);
  assert.deepEqual(t.view().strikes, []);
  assert.deepEqual(t.view().players, [0, 1, 2].map((seat) => ({ seat, here: true, in: true, again: false })));
  assert.ok(turnedDown(t.again(1, first)), "the third tap, sent before the match began");
  assert.equal(t.player(1).again, false);
});

test("rematch: one who wanted it and left does not count, and is out of the next match", () => {
  const t = playing(3);
  t.again(0);
  t.room.drop(0, t.now);
  t.again(1);
  assert.equal(t.player(0).in, true, "no match yet");
  t.again(2);
  assert.deepEqual(t.player(0), { seat: 0, here: false, in: false, again: false });
  assert.equal(t.hi(0).seat, 0);
  assert.equal(t.player(0).in, false);
});

test("late joiner: sees the match, strikes nothing, plays the next one", () => {
  const t = playing();
  t.strike(0, 0);
  assert.equal(t.hi(2).seat, 2);
  assert.deepEqual(t.player(2), { seat: 2, here: true, in: false, again: true });
  assert.equal(t.view(2).strikes.length, 1);
  assert.ok(turnedDown(t.strike(2, 0)));
  t.strike(1, 0);
  assert.ok(took(t.strike(0, 1)), "nobody waits for them");
  t.again(0);
  assert.equal(t.player(2).in, true);
});

test("late joiners cannot cut the match short, and can start one when its players have gone", () => {
  const t = playing(), m = t.view().m;
  t.hi(2); t.hi(3);
  t.again(2); t.again(3);
  assert.equal(t.view().m, m);
  t.room.drop(0, t.now);
  t.room.drop(1, t.now);
  t.again(2);
  assert.ok(t.view().m > m);
});

test("bye: nobody waits for that seat, and its putts stay", () => {
  const t = playing(3);
  t.strike(2, 0);
  t.strike(0, 0);
  t.strike(1, 0);
  t.strike(0, 1);
  t.strike(1, 1);
  assert.equal(t.send(2, { t: "bye" }).left, true);
  assert.deepEqual(t.player(2), { seat: 2, here: false, in: false, again: false });
  assert.ok(took(t.strike(0, 2)), "the hole they left open is done");
  assert.equal(t.hi(2).seat, 3, "the same browser comes back as somebody new");
  t.again(0);
  assert.deepEqual(t.view().players.map((p) => p.seat), [0, 1, 3]);
});

test("everyone gone: back within a minute finds the match, and later a new room", () => {
  const t = playing(), m = t.view().m;
  t.strike(0, 0);
  t.room.drop(0, t.now);
  t.room.drop(1, t.now);
  t.now += 60_000;
  t.hi(1);
  assert.equal(t.view(1).strikes.length, 1);
  t.room.drop(1, t.now);
  t.now += 60_001;
  assert.equal(t.hi(1).seat, 0);
  assert.deepEqual([t.view().state, t.view().seed, t.view().m], ["wait", null, m]);
});

test("a frame from an old match changes nothing, even when a restart lost the room", () => {
  const t = playing(), old = t.view().m;
  t.again(0); t.again(1);
  t.now += 3000;
  assert.ok(turnedDown(t.strike(0, 0, PUTT, old)));
  assert.ok(turnedDown(t.send(0, { t: "skip", m: old, h: 0, seat: 1 })));
  assert.deepEqual(t.view().strikes, []);

  const lost = t.view().m;
  t.room = new Room();
  t.now += 2000;
  t.hi(0); t.hi(1);
  t.send(0, { t: "start" });
  assert.ok(t.view().m > lost);
  assert.ok(turnedDown(t.strike(0, 0, PUTT, lost)));
});

test("a room survives a trip through text, and eight players on every hole fit a socket's 16,384 bytes", () => {
  let t = playing(8);
  for (let h = 0; h <= LAST_HOLE; h++) {
    for (let seat = 0; seat < 8; seat++) t.strike(seat, h);
    t.room = new Room(JSON.parse(JSON.stringify(t.room.s)));
  }
  assert.equal(t.view().strikes.length, 8 * (LAST_HOLE + 1));
  assert.ok(Buffer.byteLength(JSON.stringify(t.room.s)) < 8192);
});

test("the game's codes are ours", () => {
  assert.match(newCode(), /^[a-z0-9]{12}$/);
});
