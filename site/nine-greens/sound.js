// The sounds of a putt, made in the browser: a tap, the roll, the cup, a few notes for a one-putt and the crowd of crowd.js. No files.
// The recipes are cut down from launch/023-social/nye-story/soundkit.py.
// Browsers keep a page silent until the reader touches it, so the first touch wakes a sound that was left on.

import { CROWD } from "./crowd.js";

const TAP = 0.45, CUP = 0.5, ONE = 0.24, POP = 0.16; // loudest sample of each, of 1
const ROLL = 0.24; // how loud the grass is under a fast ball
const FAST = 4.5; // m/s, a very long putt
const WAKE = ["pointerdown", "pointerup", "touchend", "keydown", "click"]; // which of them counts as a touch differs by browser
const SLICE_MS = 4; // the crowd is baked this long at a time, so no frame waits for it
const HUSH = 0.08; // what is left of the murmur as a ball comes to the cup
const WAIT_MS = 500; // a sound asked for this soon after the wake waits for it. A later one is dropped, so none pile up

// ---------------------------------------------------------------- baking

/** Adds a struck body to `out` from second `at`: each mode is [hz, loudness, seconds to fade to a third]. */
function strike(out, rate, at, level, modes) {
  const start = Math.round(at * rate);
  for (const [hz, loud, fade] of modes) {
    const r = Math.exp(-1 / (fade * rate)), w = 2 * Math.PI * hz / rate, k = 2 * r * Math.cos(w), rr = r * r;
    let a = 0, b = level * loud * r * Math.sin(w);
    for (let i = start; i < out.length; i++) {
      out[i] += a;
      [a, b] = [b, k * b - rr * a];
    }
  }
}

/** The click of a hard contact: noise that is gone in a few milliseconds. */
function click(out, rate, at, level, fade) {
  const start = Math.round(at * rate), end = Math.min(out.length, start + Math.round(8 * fade * rate));
  let last = 0;
  for (let i = start; i < end; i++) {
    const x = Math.random() * 2 - 1;
    out[i] += (x - last) * 0.5 * level * Math.exp((start - i) / (fade * rate));
    last = x;
  }
}

/** `peak` becomes the loudest sample. */
function level(out, peak) {
  let top = 0;
  for (const x of out) top = Math.max(top, Math.abs(x));
  for (let i = 0; i < out.length; i++) out[i] *= peak / top;
}

/** Starts and ends at zero, with `peak` as its loudest sample. */
function finish(out, rate, peak) {
  const lead = Math.max(2, Math.round(0.0005 * rate)), tail = Math.round(out.length / 4);
  for (let i = 0; i < lead; i++) out[i] *= i / lead;
  for (let i = 0; i < tail; i++) out[out.length - 1 - i] *= i / tail;
  level(out, peak);
}

const TAP_MODES = [[1240, 1, 0.01], [2310, 0.55, 0.008], [3720, 0.25, 0.012], [5350, 0.09, 0.014], [520, 0.75, 0.016], [235, 0.5, 0.02]];
function bakeTap(out, rate) {
  strike(out, rate, 0, 1, TAP_MODES);
  click(out, rate, 0, 0.8, 0.0012);
}

const BOUNCES = [[0, 1], [0.104, 0.86], [0.182, 0.7], [0.239, 0.54], [0.279, 0.38], [0.306, 0.24]]; // seconds, loudness
function bakeCup(out, rate) {
  strike(out, rate, 0, 1.1, [[172, 1, 0.07], [118, 0.6, 0.09], [344, 0.25, 0.03]]); // the thump of the cup itself
  BOUNCES.forEach(([at, level], i) => {
    const air = 698.5 * (1 + 0.022 * (i % 2)), off = 1 + 0.02 * Math.sin(i * 2.4); // the hollow of the cup, and a new spot on its wall each time
    strike(out, rate, at, level, [[air, 1, 0.034], [air / 2, 0.55, 0.03], [1175 * off, 0.5, 0.02], [1790 / off, 0.42, 0.014], [2640 * off, 0.3, 0.01], [3900 / off, 0.13, 0.007]]);
    click(out, rate, at, 0.6 * level, 0.0011);
  });
}

const NOTES = [[0, 698.46, 0.14], [0.09, 880, 0.14], [0.18, 1046.5, 0.3]]; // F5, A5, C6, and the last one rings
function bakeOne(out, rate) {
  for (const [at, hz, fade] of NOTES) strike(out, rate, at, 1, [[hz, 1, fade], [hz / 2, 0.3, fade], [2 * hz, 0.1, fade / 2], [3.98 * hz, 0.25, 0.035]]);
}
const STEPS = [0, 2, 4, 5, 7, 9, 11, 12]; // half tones: each one-putt of a run starts a note higher up the scale

/** A firework a long way off: a low thump, then a crackle that thins out. */
function bakePop(out, rate) {
  strike(out, rate, 0, 1, [[62, 1, 0.09], [118, 0.5, 0.05]]);
  let low = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / rate, x = Math.random() * 2 - 1;
    low += 0.12 * (x - low); // the rush of air
    out[i] += 1.6 * low * Math.exp(-t / 0.09) + (Math.random() < 70 / rate ? 0.5 * x * Math.exp(-t / 0.3) * Math.min(1, t / 0.08) : 0);
  }
}

/** Brushed grass, two seconds that loop: soft hiss with grains in it, and a flutter that comes round whole. */
function bakeGrass(out, rate) {
  const n = out.length, seam = Math.round(0.05 * rate), raw = new Float32Array(n + seam), soft = 1 - Math.exp(-2 * Math.PI * 1500 / rate);
  let a = 0, b = 0, power = 0;
  for (let i = 0; i < raw.length; i++) {
    a += soft * ((Math.random() - 0.5) * (Math.random() < 420 / rate ? 5 : 1) - a);
    b += soft * (a - b);
    raw[i] = b * (0.8 + 0.2 * Math.sin(2 * Math.PI * 14 * i / n));
  }
  for (let i = 0; i < n; i++) {
    const w = Math.min(1, i / seam); // the end runs on into the start
    out[i] = raw[i] * Math.sqrt(w) + (w < 1 ? raw[n + i] * Math.sqrt(1 - w) : 0);
    power += out[i] * out[i] / n;
  }
  for (let i = 0; i < n; i++) out[i] *= 0.25 / Math.sqrt(power);
}

// ---------------------------------------------------------------- playing

const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext;

/** `make` is for the tests, which hand in a context that renders to a buffer. */
export function createSound({ on = false, make = Context && (() => new Context()) } = {}) {
  let ctx = null, bus = null, sounds = null, grass = null, woke = -Infinity, people = null; // people: the murmur under the roll
  const crowd = {}, stands = new Set(); // what is baked of the crowd, and what of it is playing
  const playing = new Set(), page = globalThis.document;

  function build() {
    try {
      if (navigator.audioSession) navigator.audioSession.type = "ambient"; // the player's own music goes on
      ctx = make();
    } catch {
      make = null; // no sound here, and the game goes on
      return;
    }
    const bake = (seconds, fill, peak) => {
      const buffer = ctx.createBuffer(1, Math.round(seconds * ctx.sampleRate), ctx.sampleRate), out = buffer.getChannelData(0);
      fill(out, ctx.sampleRate);
      if (peak) finish(out, ctx.sampleRate, peak);
      return buffer;
    };
    sounds = { tap: bake(0.2, bakeTap, TAP), cup: bake(0.6, bakeCup, CUP), one: bake(1, bakeOne, ONE), pop: bake(0.9, bakePop, POP), grass: bake(2, bakeGrass) };
    const work = bakeCrowd();
    setTimeout(function slice() {
      const until = performance.now() + SLICE_MS;
      while (!work.next().done) if (performance.now() > until) return void setTimeout(slice);
    });
  }

  function* bakeCrowd() {
    for (const [name, { seconds, peak, rate = ctx.sampleRate, loops, fill }] of Object.entries(CROWD)) {
      const buffer = ctx.createBuffer(1, Math.round(seconds * rate), rate), out = buffer.getChannelData(0);
      yield* fill(out, rate);
      if (loops) level(out, peak);
      else finish(out, rate, peak);
      crowd[name] = buffer;
    }
  }

  /** Runs inside a touch or a key press, the one place a browser lets sound start. */
  function wake() {
    if (!on || !make || navigator.userActivation?.isActive === false) return;
    if (!ctx) build();
    if (!ctx || ctx.state === "running") return;
    woke = performance.now();
    ctx.resume().catch(() => {});
  }

  const ready = () => on && ctx !== null && !page?.hidden && (ctx.state === "running" || performance.now() - woke < WAIT_MS);

  /** A source that plays through `chain` into the bus, which stop() can fade as one. */
  function start(buffer, chain, after = 0, rate = 1) {
    if (!bus) {
      bus = ctx.createGain();
      bus.connect(ctx.destination);
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    if (rate !== 1) source.playbackRate.value = rate;
    [...chain, bus].reduce((from, to) => { from.connect(to); return to; }, source);
    source.onended = () => { playing.delete(source); chain.at(-1)?.disconnect(); };
    playing.add(source);
    source.start(ctx.currentTime + after);
    return source;
  }

  /** One sound of the crowd, on a gain of its own that hush() can fade. Nothing waits for one that is not baked yet. */
  function raise(name, after = 0) {
    if (!ready() || !crowd[name]) return null;
    const gain = ctx.createGain(), source = start(crowd[name], [gain], after), one = { source, gain: gain.gain };
    stands.add(one);
    source.addEventListener?.("ended", () => stands.delete(one));
    return one;
  }

  function hush() {
    people = null;
    for (const { source, gain } of stands) {
      gain.setTargetAtTime(0, ctx.currentTime, 0.04); // gone in 150 ms
      source.stop(ctx.currentTime + 0.2);
    }
    stands.clear();
  }

  function stop() {
    grass = people = null;
    stands.clear();
    if (!bus) return;
    bus.gain.setTargetAtTime(0, ctx.currentTime, 0.008);
    for (const source of playing) source.stop(ctx.currentTime + 0.06);
    playing.clear();
    bus = null;
  }

  /** Lets the fade of stop() run out first. */
  const rest = () => setTimeout(() => { if (!on || page?.hidden) ctx?.suspend().catch(() => {}); }, 100);

  for (const type of WAKE) globalThis.addEventListener?.(type, wake, { capture: true, passive: true });
  page?.addEventListener("visibilitychange", () => {
    if (!ctx) return;
    if (page.hidden) {
      stop();
      rest();
    } else if (on) ctx.resume().catch(() => {});
  });

  return {
    get on() { return on; },
    /** False where the browser makes no sound. */
    get able() { return Boolean(make); },
    set(next) {
      on = next;
      if (on) return wake();
      stop();
      rest();
    },
    /** The putter on the ball: louder and brighter for a faster putt. */
    tap(speed) {
      if (!ready()) return;
      const hard = Math.min(1, speed / FAST), gain = ctx.createGain(), tone = ctx.createBiquadFilter();
      gain.gain.value = 0.3 + 0.7 * Math.sqrt(hard);
      tone.type = "lowpass";
      tone.frequency.value = 2200 + 7000 * hard;
      start(sounds.tap, [tone, gain]);
    },
    /** The ball on the grass, each frame, in m/s. 0 ends it. `near` from the moment it comes to the cup, in or out: the people hold their breath. */
    roll(speed, near = false) {
      if (people && !(speed > 0)) hush();
      else if (people && near && !people.held) {
        people.held = true;
        people.gain.setTargetAtTime(HUSH, ctx.currentTime, 0.1);
      }
      if (!grass) {
        if (!(speed > 0) || !ready()) return;
        const tone = ctx.createBiquadFilter(), gain = ctx.createGain();
        tone.type = "bandpass";
        tone.Q.value = 0.6;
        tone.frequency.value = 400 + 240 * speed;
        gain.gain.value = 0;
        const source = start(sounds.grass, [tone, gain]);
        source.loop = true;
        grass = { source, tone: tone.frequency, gain: gain.gain };
      }
      const now = ctx.currentTime, hard = Math.min(1, speed / FAST);
      grass.gain.setTargetAtTime(ROLL * Math.sqrt(hard) * Math.min(1, speed / 0.3), now, 0.04);
      if (speed > 0) return void grass.tone.setTargetAtTime(400 + 240 * speed, now, 0.04);
      grass.source.stop(now + 0.3);
      grass = null;
    },
    /** The ball in the cup, `after` seconds from now. */
    drop(after = 0) { if (ready()) start(sounds.cup, [], after); },
    /** The notes of a one-putt. `run` is how many in a row it makes, and lifts them. */
    onePutt(after = 0, run = 1) { if (ready()) start(sounds.one, [], after, 2 ** (STEPS[Math.min(run, STEPS.length) - 1] / 12)); },
    /** One shell of the fireworks, `after` seconds from now. */
    pop(after = 0) { if (ready()) start(sounds.pop, [], after); },
    /** People talk low under a putt they watch, until the ball stops or drops. */
    murmur() {
      people = raise("murmur");
      if (!people) return;
      people.source.loop = true;
      people.gain.value = 0;
      people.gain.setTargetAtTime(1, ctx.currentTime, 0.15);
    },
    /** What the crowd makes of a putt that is over: claps by the `tier` of its call, an "ohhh" for a `close` one that stayed out, and nothing for the rest. */
    crowd({ tier, close, after = 0 }) {
      if (tier) raise(`claps${Math.min(4, tier)}`, after);
      else if (close) raise("groan", after);
    },
    /** The next putt is up: the crowd goes quiet. */
    hush,
    stop,
  };
}
