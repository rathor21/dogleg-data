// The crowd around the green, made in the browser: applause in four sizes, an "ohhh" and a murmur. No files and no real person's voice.
// A clap is noise in the hollow of two hands. A voice is a buzz through a vowel. Each sound is dozens of people, no two the same.
// Each recipe is a generator that stops after every person or word, so sound.js can bake them between frames.
// What the knobs were set by: analysis/023-nine-greens/crowd-wav.mjs and the table in NOTES.md.

const TAU = 2 * Math.PI;
const between = (a, b) => a + (b - a) * Math.random();
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

// ---------------------------------------------------------------- hands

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

// ---------------------------------------------------------------- voices

const TURN = 2048, BUZZ = new Float32Array(TURN); // one turn of the vocal cords. Its 20 overtones stay under half of the rate the voices are baked at
for (let h = 1; h <= 20; h++) for (let i = 0; i < TURN; i++) BUZZ[i] += Math.sin(TAU * h * i / TURN + h * h) / h;

/** The three rings of a throat for each vowel: [hz, width, loudness]. */
const VOWELS = { ah: [[780, 120, 1], [1220, 140, 1], [2700, 220, 0.6]], aw: [[590, 100, 1], [900, 110, 0.9], [2600, 200, 0.35]], oh: [[490, 90, 1], [900, 110, 0.9], [2500, 200, 0.35]], ay: [[540, 100, 1], [1850, 160, 0.9], [2550, 220, 0.6]], er: [[500, 90, 1], [1350, 140, 0.7], [1750, 180, 0.5]] };
const KINDS = Object.keys(VOWELS);
const AIR = Float32Array.from({ length: 1 << 15 }, () => 0.2 * Math.random() - 0.1); // breath, read from a new spot by each voice: a third less work than new noise
const STRIDE = 32; // pitch and loudness move slowly, so they are worked out this many samples at a time

/** A man or a woman: how high they talk, and how high their throat rings. */
const person = () => (Math.random() < 0.6 ? { hz: between(95, 155), size: between(0.94, 1.06) } : { hz: between(175, 250), size: between(1.1, 1.22) });

/** One voice from second `at` for `long` seconds: `pitch(u)` in hertz and `loud(u)`, with u from 0 to 1. What runs over the end goes on at the start. */
function voice(out, rate, { at, long, vowel, size, pitch, loud }) {
  const n = Math.round(long * rate), sway = between(4.5, 7), from = TAU * Math.random();
  const ring = ([hz, wide, level]) => { const r = Math.exp(-Math.PI * wide / rate); return [2 * r * Math.cos(TAU * hz * size / rate), r * r, level * (1 - r)]; };
  const puff = (AIR.length * Math.random()) | 0, last = AIR.length - 1;
  const [[k1, r1, l1], [k2, r2, l2], [k3, r3, l3]] = VOWELS[vowel].map(ring);
  let turn = TURN * Math.random(), step = 0, level = 0, x1 = 0, x2 = 0, a1 = 0, b1 = 0, a2 = 0, b2 = 0, a3 = 0, b3 = 0;
  for (let i = 0, j = Math.round(at * rate) % out.length; i < n; i++) {
    if (i % STRIDE === 0) {
      step = TURN * pitch(i / n) * (1 + 0.012 * Math.sin(from + TAU * sway * i / rate) + 0.01 * (Math.random() - 0.5)) / rate;
      level = loud(i / n);
    }
    turn += step;
    if (turn >= TURN) turn -= TURN;
    const x = level * (BUZZ[turn | 0] + AIR[(puff + i) & last]), d = x - x2, y1 = d + k1 * a1 - r1 * b1, y2 = d + k2 * a2 - r2 * b2, y3 = d + k3 * a3 - r3 * b3;
    x2 = x1; x1 = x; b1 = a1; a1 = y1; b2 = a2; a2 = y2; b3 = a3; a3 = y3;
    out[j] += l1 * y1 + l2 * y2 + l3 * y3;
    if (++j === out.length) j = 0;
  }
}

/** A near miss: everyone goes "ohhh", a little apart, and down. */
function* groan(out, rate) {
  for (let n = 0; n < 24; n++) {
    const { hz, size } = person(), near = between(0.3, 1), top = hz * between(1, 1.7), down = between(0, 0.4), peak = between(0.1, 0.35);
    voice(out, rate, { at: 0.25 * Math.random(), long: between(0.5, 0.69), vowel: n % 2 ? "ah" : "aw", size, pitch: (u) => top * (u < peak ? 0.85 + 0.15 * u / peak : 1 - down * (u - peak) / (1 - peak)), loud: (u) => near * smooth(u / 0.1) * smooth((1 - u) / 0.5) });
    yield;
  }
}

/** People who talk low, each in syllables of their own. It loops, and has no seam since every voice goes round the end. */
function* murmur(out, rate) {
  const end = out.length / rate;
  for (let n = 0; n < 20; n++) {
    const { hz, size } = person(), near = between(0.3, 1);
    for (let t = 0.3 * Math.random(); t < end;) {
      const long = between(0.08, 0.24), top = hz * between(1, 1.6), stress = near * between(0.3, 1);
      voice(out, rate, { at: t, long, vowel: KINDS[(KINDS.length * Math.random()) | 0], size, pitch: (u) => top * (1 - 0.15 * u), loud: (u) => stress * smooth(u / 0.25) * smooth((1 - u) / 0.4) });
      t += long * between(0.8, 1.1) + (Math.random() < 0.2 ? between(0.2, 0.7) : 0);
      yield;
    }
  }
}

// ---------------------------------------------------------------- what to bake

const VOICE_RATE = 22050; // voices have nothing above 5 kHz, so half the samples do
const claps = (seconds, peak, people, leave) => ({ seconds, peak, fill: (out, rate) => applause(out, rate, people, leave) });

/** Seconds, the loudest sample of 1, and the recipe. `rate` where it is not the rate of the speakers. `loops` has no ends to fade. */
export const CROWD = {
  murmur: { seconds: 4, peak: 0.16, rate: VOICE_RATE, loops: true, fill: murmur },
  groan: { seconds: 0.95, peak: 0.32, rate: VOICE_RATE, fill: groan },
  claps1: claps(1.1, 0.16, 16, 0.6),
  claps2: claps(1.3, 0.23, 36, 0.6),
  claps3: claps(1.6, 0.31, 90, 0.7),
  claps4: claps(2.2, 0.4, 240, 0.9),
};

/** Whether people watch a putt of `ft` feet: a long first one, or a shorter one when much hangs on it. Short putts stay quiet, so the crowd means something. */
export const watched = ({ ft, first, big }) => ft >= (big ? 8 : first ? 15 : Infinity);
