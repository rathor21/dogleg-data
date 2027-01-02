// Bakes each sound of the crowd (site/nine-greens/crowd.js) to a WAV, and prints what an ear would be asked about: how long, how loud, and where the sound lies.
//   node analysis/023-nine-greens/crowd-wav.mjs <folder outside the repo> [times]
// The bands are octaves in dB under the whole sound. Real applause peaks in 1000 to 2000 Hz and is 13 dB down or more by 4000. Rain and static do not fall off.

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { CROWD } from "../../site/nine-greens/crowd.js";

const RATE = 44100, BANDS = [125, 250, 500, 1000, 2000, 4000], [, , folder, times = "1"] = process.argv;
if (!folder) throw new Error("which folder?");
mkdirSync(folder, { recursive: true });

function wav(x, rate) {
  const b = Buffer.alloc(44 + 2 * x.length);
  b.write("RIFF", 0); b.writeUInt32LE(36 + 2 * x.length, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(2 * rate, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(2 * x.length, 40);
  x.forEach((v, i) => b.writeInt16LE(Math.round(32767 * v), 44 + 2 * i));
  return b;
}

const db = (power) => 10 * Math.log10(power + 1e-12), SIZE = 2048;
/** The share of the power in each octave from BANDS, by a plain transform of windows along the sound. */
function bands(x, rate) {
  const got = BANDS.map(() => 0);
  let all = 0;
  for (let from = 0; from + SIZE <= x.length; from += 4 * SIZE) for (let bin = 1; bin < SIZE / 2; bin++) {
    let re = 0, im = 0;
    for (let i = 0; i < SIZE; i++) {
      const v = x[from + i] * (1 - Math.cos(2 * Math.PI * i / SIZE)), turn = 2 * Math.PI * bin * i / SIZE;
      re += v * Math.cos(turn);
      im += v * Math.sin(turn);
    }
    const power = re * re + im * im, band = BANDS.findLastIndex((hz) => bin * rate / SIZE >= hz);
    all += power;
    if (band >= 0 && bin * rate / SIZE < 2 * BANDS[band]) got[band] += power;
  }
  return got.map((power) => db(power / all));
}

console.log(`sound    seconds  peak  loudness  bake ms  ${BANDS.map((hz) => String(hz).padStart(5)).join("")} Hz`);
let total = 0;
for (let n = 0; n < Number(times); n++) for (const [name, { seconds, peak, rate = RATE, fill }] of Object.entries(CROWD)) {
  const x = new Float32Array(Math.round(seconds * rate)), began = performance.now();
  for (const _ of fill(x, rate));
  const ms = performance.now() - began, top = x.reduce((most, v) => Math.max(most, Math.abs(v)), 0);
  total += ms;
  for (let i = 0; i < x.length; i++) x[i] *= peak / top;
  writeFileSync(join(folder, `${name}-${n}.wav`), wav(x, rate));
  if (!n) console.log(`${name.padEnd(8)} ${seconds.toFixed(2).padStart(7)} ${peak.toFixed(2).padStart(5)} ${db(x.reduce((sum, v) => sum + v * v, 0) / x.length).toFixed(1).padStart(6)} dB ${ms.toFixed(1).padStart(8)}  ${bands(x, rate).map((v) => v.toFixed(0).padStart(5)).join("")}`);
}
console.log(`baking all of them: ${(total / times).toFixed(1)} ms, the mean of ${times}`);
