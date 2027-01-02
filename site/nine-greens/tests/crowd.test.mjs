// The applause: how big each size is, when it plays and how it goes.
//
//   node --test site/nine-greens/tests/crowd.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";

import { APPLAUSE } from "../crowd.js";
import { createSound } from "../sound.js";

const RATE = 44100;
const loud = (x) => Math.sqrt(x.reduce((sum, v) => sum + v * v, 0) / x.length), top = (x) => x.reduce((most, v) => Math.max(most, Math.abs(v)), 0);

/** Web Audio that plays nothing and writes down what it was asked to play, when it stops and where each gain goes. */
function studio() {
  const played = [];
  const param = () => ({ value: 1, goes: [], setTargetAtTime(to, at, tau) { this.goes.push({ to, at, tau }); } });
  const node = (more) => ({ connect(to) { this.to = to; }, disconnect() {}, ...more });
  const ctx = {
    sampleRate: RATE, state: "running", currentTime: 0, destination: node(), resume: async () => {}, suspend: async () => {},
    createBuffer: (_, length) => { const data = new Float32Array(length); return { length, duration: length / RATE, getChannelData: () => data }; },
    createGain: () => node({ gain: param() }),
    createBiquadFilter: () => node({ frequency: param(), Q: param() }),
    createBufferSource: () => node({ playbackRate: param(), start(at) { played.push(this); this.at = at; }, stop(at) { this.ends = at; } }),
  };
  return { ctx, played };
}
/** A sound that is on, with its applause baked. */
async function open() {
  const { ctx, played } = studio(), sound = createSound({ make: () => ctx });
  sound.set(true);
  for (let n = 0; n < 400 && !played.length; n++) {
    await new Promise((done) => setTimeout(done, 5));
    sound.clap(4);
  }
  assert.ok(played.length, "the applause was never baked");
  sound.hush();
  played.length = 0;
  return { sound, played };
}
const samples = ({ buffer }) => buffer.getChannelData(0);

test("the applause grows with the tier, and the roar lasts about two seconds", async () => {
  const { sound, played } = await open();
  for (const tier of [1, 2, 3, 4, 5]) sound.clap(tier);
  const sizes = played.map((s) => loud(samples(s)));
  for (let i = 1; i < 4; i++) {
    assert.ok(sizes[i] > 1.15 * sizes[i - 1], `tier ${i + 1} is no louder than tier ${i}: ${sizes}`);
    assert.ok(played[i].buffer.duration > played[i - 1].buffer.duration);
  }
  assert.ok(Math.abs(played[3].buffer.duration - 2) <= 0.3);
  assert.equal(played[4].buffer, played[3].buffer, "the famous putt gets the roar");
});

test("a putt with no show gets no applause", async () => {
  const { sound, played } = await open();
  sound.clap(0);
  assert.equal(played.length, 0);
});

test("no applause is as loud as the cup, and none starts or ends with a click", async () => {
  const { sound, played } = await open();
  sound.drop();
  for (const n of APPLAUSE.keys()) sound.clap(n + 1);
  const [cup, ...claps] = played.map(samples);
  for (const x of claps) {
    assert.ok(top(x) > 0.05 && top(x) < top(cup), `applause peaks at ${top(x)}, the cup at ${top(cup)}`);
    assert.ok(Math.abs(x[0]) < 1e-3 && Math.abs(x.at(-1)) < 1e-3);
  }
});

test("the next putt fades it in 150 ms, and the putt's own sounds play on", async () => {
  const { sound, played } = await open();
  sound.clap(4);
  sound.tap(2);
  sound.hush();
  sound.hush();
  const [claps, tap] = played, { to, tau } = claps.to.gain.goes.at(-1);
  assert.equal(to, 0);
  assert.ok(Math.exp(-0.15 / tau) < 0.05, "more than a twentieth is left after 150 ms");
  assert.ok(claps.ends <= 0.25);
  assert.equal(tap.ends, undefined);
});

test("with the sound off there is no applause and no audio", () => {
  let made = 0;
  const sound = createSound({ make: () => { made++; return studio().ctx; } });
  sound.clap(4);
  sound.hush();
  assert.equal(made, 0);
});
