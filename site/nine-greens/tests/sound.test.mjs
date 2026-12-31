// Silent until asked. CONTRACT.md, "Sound".
//
//   node --test site/nine-greens/tests/sound.test.mjs
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

let made, nodes, fetched, touch;
/** A stand-in for Web Audio: every part answers, and the page's ears are the counts. */
function part(kind) {
  const value = { value: 0 };
  return new Proxy(function () {}, {
    get: (_, key) => {
      if (key === Symbol.toPrimitive) return () => 0;
      if (key === "then") return undefined;
      if (key === "sampleRate") return 44100;
      if (key === "currentTime") return 0;
      if (key === "state") return "running";
      if (key === "value") return value.value;
      if (key === "getChannelData") return () => new Float32Array(64);
      if (key === "createBuffer") return (channels, length) => ({ length, sampleRate: 44100, duration: length / 44100, numberOfChannels: channels, getChannelData: () => new Float32Array(length), copyToChannel() {} });
      if (["resume", "suspend", "close"].includes(key)) return async () => {};
      if (typeof key === "string" && key.startsWith("create")) return () => { nodes++; return part(key); };
      return part(`${kind}.${String(key)}`);
    },
    set: () => true,
    apply: () => part(kind),
  });
}
globalThis.AudioContext = globalThis.webkitAudioContext = function () { made++; return part("context"); }; // before sound.js looks for it
beforeEach(() => {
  made = nodes = fetched = 0;
  touch = new EventTarget();
  globalThis.fetch = () => { fetched++; return Promise.reject(new Error("no")); };
  for (const name of ["addEventListener", "removeEventListener", "dispatchEvent"]) globalThis[name] = touch[name].bind(touch);
  globalThis.document ??= touch;
  globalThis.window ??= globalThis;
});
const { createSound } = await import("../sound.js").catch(() => ({ createSound: () => assert.fail("there is no sound.js") }));
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
/** A whole putt, as the page plays it. */
function putt(sound, frames = 300) {
  sound.tap(2);
  for (let n = 0; n <= frames; n++) sound.roll(2 * (1 - n / frames));
  sound.drop();
  sound.onePutt();
  sound.stop();
}

test("a new player hears nothing, and no audio is set up", async () => {
  const sound = createSound({ on: false });
  putt(sound);
  for (const type of ["pointerdown", "pointerup", "click", "keydown"]) touch.dispatchEvent(new Event(type));
  await wait(50);
  assert.equal(sound.on, false);
  assert.deepEqual([made, nodes, fetched], [0, 0, 0]);
});

test("the tap that turns it on sets it up once, and every part of a putt sounds", async () => {
  const sound = createSound({ on: false });
  sound.set(true);
  await wait(50);
  assert.equal(sound.on, true);
  assert.equal(made, 1);
  for (const [name, act] of [["tap", () => sound.tap(2)], ["drop", () => sound.drop()], ["onePutt", () => sound.onePutt()]]) {
    const before = nodes;
    act();
    await wait(20);
    assert.ok(nodes > before, `${name}() makes no sound`);
  }
  putt(sound);
  assert.equal(made, 1);
  assert.equal(fetched, 0, "a sound was downloaded");
});

test("a sound left on waits for the first touch of a new visit", async () => {
  const sound = createSound({ on: true });
  assert.equal(sound.on, true);
  await wait(50);
  assert.equal(made, 0, "audio is set up before the reader touched the page");
  sound.set(true);
  await wait(20);
  assert.equal(made, 1);
});

test("the roll builds nothing on each frame", async () => {
  const sound = createSound({ on: false });
  sound.set(true);
  await wait(20);
  for (let n = 0; n < 5; n++) sound.roll(1.5);
  const before = nodes;
  for (let n = 0; n < 2000; n++) sound.roll(1.5 - n / 2000);
  assert.ok(nodes - before <= 2, `${nodes - before} audio nodes in 2,000 frames`);
});

test("turned off, a putt is silent again", async () => {
  const sound = createSound({ on: false });
  sound.set(true);
  await wait(20);
  putt(sound);
  sound.set(false);
  await wait(20);
  const before = nodes;
  putt(sound);
  await wait(20);
  assert.equal(sound.on, false);
  assert.equal(nodes, before);
});
