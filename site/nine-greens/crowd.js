// The applause around the green, made in the browser: a clap is noise in the hollow of two hands, and each size is that many people at a pace of their own. No files.
// Each recipe is a generator that stops after every person, so sound.js can bake them between frames.
// How the knobs were set, and why nobody talks or groans yet: "The crowd" in analysis/023-nine-greens/NOTES.md.

const TAU = 2 * Math.PI;
const between = (a, b) => a + (b - a) * Math.random();

const HANDS = 24, CLAP_S = 0.03; // different claps, and how long one rings

/** One clap. Cupped hands ring low, flat ones high. */
function oneClap(rate) {
  const out = new Float32Array(Math.round(CLAP_S * rate)), fade = between(0.004, 0.009) * rate, r = Math.exp(-Math.PI * between(250, 700) / rate), k = 2 * r * Math.cos(TAU * between(800, 2400) / rate), rr = r * r;
  let a = 0, b = 0, x1 = 0, x2 = 0;
  for (let i = 0; i < out.length; i++) {
    const x = (Math.random() * 2 - 1) * Math.exp(-i / fade), y = x - x2 + k * a - rr * b;
    out[i] = y * (1 - r);
    [b, a, x2, x1] = [a, y, x1, x];
  }
  return out;
}

/** `people` clap, each at their own pace. They join within 0.3 seconds and stop one by one from second `leave` on. */
function* applause(out, rate, people, leave) {
  const claps = [], end = out.length / rate;
  while (claps.length < HANDS) {
    claps.push(oneClap(rate));
    yield;
  }
  for (let n = 0; n < people; n++) {
    const beat = between(0.16, 0.28), near = between(0.25, 1), stops = between(leave, end);
    for (let t = 0.3 * Math.random() ** 1.5; t < stops; t += beat * between(0.88, 1.12)) {
      const clap = claps[(HANDS * Math.random()) | 0], at = Math.round(t * rate), level = near * between(0.7, 1) * Math.min(1, (stops - t) / 0.4 + 0.3);
      for (let i = 0, m = Math.min(clap.length, out.length - at); i < m; i++) out[at + i] += level * clap[i];
    }
    yield;
  }
}

/** As loud as `loud` (root mean square, of 1), with the peaks bent to stay under `peak`. Scaled by its peak alone, one stray clap would make a big crowd a quiet one. */
function level(out, loud, peak) {
  let power = 0;
  for (const x of out) power += x * x;
  const gain = loud / Math.sqrt(power / out.length) / peak;
  for (let i = 0; i < out.length; i++) out[i] = peak * Math.tanh(gain * out[i]);
}

/** One for each tier of a call, from a few people to a roar: seconds, loudness, the most any sample may be, how many clap and the second the first one stops. */
export const APPLAUSE = [[1.2, 0.017, 0.16, 28, 0.7], [1.4, 0.025, 0.23, 50, 0.7], [1.7, 0.039, 0.31, 110, 0.8], [2.2, 0.061, 0.4, 240, 0.9]].map(([seconds, loud, peak, people, leave]) => ({
  seconds,
  *fill(out, rate) {
    yield* applause(out, rate, people, leave);
    level(out, loud, peak);
  },
}));
