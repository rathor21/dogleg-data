// The crowd: who gets one, what each ending sounds like, and that no sound of it tells an ending early.
//
//   node --test site/nine-greens/tests/crowd.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";

import { CROWD, watched } from "../crowd.js";
import { DT } from "../greens.js";
import { nearCup, watch } from "../rolling.js";
import { createSound } from "../sound.js";

const RATE = 44100;
function baked(name) {
  const { seconds, rate = RATE, fill } = CROWD[name], out = new Float32Array(Math.round(seconds * rate));
  for (const _ of fill(out, rate));
  return out;
}
const loud = (x) => Math.sqrt(x.reduce((sum, v) => sum + v * v, 0) / x.length), top = (x) => x.reduce((most, v) => Math.max(most, Math.abs(v)), 0);

/** Web Audio that plays nothing and writes down what it was asked to play, when it stops and where each gain goes. */
function studio() {
  const played = [];
  const param = () => ({ value: 1, goes: [], setTargetAtTime(to, at, tau) { this.goes.push({ to, at, tau }); } });
  const node = (more) => ({ connect(to) { this.to = to; }, disconnect() {}, ...more });
  const ctx = {
    sampleRate: RATE, state: "running", currentTime: 0, destination: node(), resume: async () => {}, suspend: async () => {},
    createBuffer: (_, length, rate) => { const data = new Float32Array(length); return { length, rate, getChannelData: () => data }; },
    createGain: () => node({ gain: param() }),
    createBiquadFilter: () => node({ frequency: param(), Q: param() }),
    createBufferSource: () => node({ playbackRate: param(), start(at) { played.push(this); this.at = at; }, stop(at) { this.ends = at; } }),
  };
  return { ctx, played };
}
const nameOf = ({ buffer }) => Object.keys(CROWD).find((name) => { const { seconds, rate = RATE } = CROWD[name]; return buffer.rate === rate && buffer.length === Math.round(seconds * rate); }) ?? "putt";
/** A sound that is on, with its crowd baked. */
async function open() {
  const { ctx, played } = studio(), sound = createSound({ make: () => ctx });
  sound.set(true);
  for (let n = 0; n < 400; n++) {
    sound.crowd({ tier: 4 });
    if (played.length) break;
    await new Promise((done) => setTimeout(done, 5));
  }
  assert.equal(nameOf(played[0]), "claps4", "the crowd was never baked");
  sound.hush();
  played.length = 0;
  return { sound, ctx, played, crowd: () => played.map(nameOf).filter((name) => name !== "putt") };
}

test("a long first putt draws a crowd, a short one does not, and 8 feet do when much hangs on it", () => {
  for (const [ft, first, big, want] of [[15, true, false, true], [14.9, true, false, false], [30, false, false, false], [8, true, true, true], [8, false, true, true], [7.9, true, true, false]]) assert.equal(watched({ ft, first, big }), want, `${ft} ft, first ${first}, big ${big}`);
});

test("applause grows with the tier, the ohhh is under a second, and a roar lasts about two", () => {
  const sizes = [1, 2, 3, 4].map((tier) => { const x = baked(`claps${tier}`); return loud(x) * CROWD[`claps${tier}`].peak / top(x); });
  for (let i = 1; i < 4; i++) assert.ok(sizes[i] > 1.2 * sizes[i - 1], `size ${i + 1} is no louder than size ${i}: ${sizes}`);
  assert.ok(CROWD.groan.seconds < 1);
  assert.ok(Math.abs(CROWD.claps4.seconds - 2) <= 0.3);
});

test("the murmur comes round with no click", () => {
  const x = baked("murmur"), step = (i) => Math.abs(x[(i + 1) % x.length] - x[i]);
  let most = 0;
  for (let i = 0; i < x.length - 1; i++) most = Math.max(most, step(i));
  assert.ok(step(x.length - 1) <= most, "the seam jumps further than the sound ever does");
  assert.ok(loud(x.subarray(0, 4000)) > 0.2 * loud(x), "it starts from silence each time round");
});

test("each ending gets its own sound, and a plain miss gets none", async () => {
  const { sound, played, crowd } = await open();
  for (const [ending, want] of [[{ tier: 1, close: null }, ["claps1"]], [{ tier: 3, close: null }, ["claps3"]], [{ tier: 5, close: null }, ["claps4"]], [{ tier: 0, close: "lip" }, ["groan"]], [{ tier: 0, close: "near" }, ["groan"]], [{ tier: 0, close: null }, []]]) {
    played.length = 0;
    sound.crowd(ending);
    assert.deepEqual(crowd(), want, JSON.stringify(ending));
  }
});

test("nothing of the crowd is as loud as the cup", async () => {
  const { sound, played } = await open();
  sound.drop();
  const cup = top(played[0].buffer.getChannelData(0));
  for (const [tier, close] of [[1], [2], [3], [4], [0, "lip"]]) {
    played.length = 0;
    sound.crowd({ tier, close });
    const most = top(played[0].buffer.getChannelData(0));
    assert.ok(most > 0.05 && most < cup, `${nameOf(played[0])} peaks at ${most}, the cup at ${cup}`);
  }
});

test("the next putt fades all of it in 150 ms, and the putt's own sounds play on", async () => {
  const { sound, played } = await open();
  sound.murmur();
  sound.crowd({ tier: 4 });
  sound.tap(2);
  sound.hush();
  const [murmur, claps, tap] = played;
  for (const s of [murmur, claps]) {
    const { to, tau } = s.to.gain.goes.at(-1);
    assert.equal(to, 0);
    assert.ok(Math.exp(-0.15 / tau) < 0.05, "more than a twentieth is left after 150 ms");
    assert.ok(s.ends <= 0.25);
  }
  assert.equal(tap.ends, undefined);
});

/** A ball that rolls straight at a cup at 0, 0 from 5 m off, and goes by `off` to the side or drops. */
function ball({ off, holed }) {
  const path = [];
  for (let x = -5, v = 2.2; holed ? x < 0 : v > 0.01; x += v * DT, v -= 0.38 * DT) path.push([x, off]);
  return { path, holed, cup: [0, 0] };
}
/** Plays it frame by frame. What the crowd was asked for on each frame, up to the moment the putt is over. */
async function play(putt) {
  const { sound, ctx, played, crowd } = await open(), log = [];
  let step = null, over = false, now = 0;
  sound.murmur();
  const murmur = played[0], hushes = () => murmur.to.gain.goes.length;
  watch({ scene: { glides: true, draw() {} }, ...putt, look() {}, alive: () => true, next: (fn) => { step = fn; }, over: () => { over = true; }, clock: { wait: (fn) => fn() }, heard: { roll: sound.roll, drop() { sound.drop(); } } });
  for (let n = 0; n < 5000 && !over; n++) {
    step(now += 1000 / 60);
    ctx.currentTime = now / 1000;
    log.push(hushes());
  }
  assert.ok(over);
  assert.deepEqual(crowd(), ["murmur"], "a sound of the ending came before the ending");
  assert.ok(murmur.ends > 0, "people talk on after the ball has stopped");
  return { log, murmur };
}

test("the hush by the cup is the same for a ball that drops and one that slides by", async () => {
  const miss = ball({ off: 0.07, holed: false }), make = ball({ off: 0, holed: true });
  assert.ok(nearCup(miss.path, miss.cup, false) && nearCup(make.path, make.cup, true), "the test needs two balls that come to the cup");
  const [a, b] = [await play(miss), await play(make)], first = (log) => log.findIndex((n) => n > log[0]);
  assert.ok(Math.abs(first(a.log) - first(b.log)) <= 1, `hushed on frame ${first(a.log)} for the miss and ${first(b.log)} for the make`);
  for (const { murmur } of [a, b]) assert.ok(murmur.to.gain.goes[1].to < 0.15, "almost nothing is left of it");
});

test("with the sound off there is no crowd and no audio", () => {
  let made = 0;
  const sound = createSound({ make: () => { made++; return studio().ctx; } });
  sound.murmur();
  sound.crowd({ tier: 4 });
  sound.hush();
  assert.equal(made, 0);
});
