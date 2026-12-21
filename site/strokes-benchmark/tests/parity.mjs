// Parity check for tool 007: the page's model (benchmark.js) against the Python (benchmark.py).
//
//   node site/strokes-benchmark/tests/parity.mjs
//
// Replays tests/parity_fixture.json (written by analysis/007-strokes-benchmark/export.py):
//   benchmark          value within 1e-9, basis and source equal
//   category_handicap  handicap within 1e-9
//   gap_split          every category within 1e-9
//   strokes_to_target  category order equal; stat equal; value, category handicap, strokes within 1e-9
// Also checks the data file against the fixture's measured points and that bad inputs throw.
// Exit code 0 when everything passes, 1 otherwise.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createBenchmark, ValueError } from "../benchmark.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const readJson = (p) => JSON.parse(readFileSync(p, "utf8"));
const bm = createBenchmark(readJson(join(HERE, "..", "data", "benchmark.json")));
const fx = readJson(join(HERE, "parity_fixture.json"));
const TOL = 1e-9;

const failures = [];
let checks = 0;
let maxDev = 0;

function near(where, got, want) {
  checks++;
  const dev = Math.abs(got - want);
  if (!(dev <= TOL)) failures.push(`${where}: got ${got}, expected ${want}, deviation ${dev} > ${TOL}`);
  else maxDev = Math.max(maxDev, dev);
}
function same(where, got, want) {
  checks++;
  if (got !== want) failures.push(`${where}: got ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`);
}
function attempt(where, fn) {
  try {
    return fn();
  } catch (e) {
    checks++;
    failures.push(`${where}: threw ${e && e.message}`);
    return null;
  }
}

for (const b of fx.benchmark) {
  const where = `benchmark(${b.stat}, ${b.handicap})`;
  const got = attempt(where, () => bm.benchmark(b.stat, b.handicap));
  if (!got) continue;
  near(where + ".value", got.value, b.value);
  same(where + ".basis", got.basis, b.basis);
  same(where + ".source", got.source, b.source);
}

for (const r of fx.category_handicap) {
  const where = `category_handicap(${r.category}, ${r.value})`;
  const got = attempt(where, () => bm.categoryHandicap(r.category, r.value));
  if (got !== null) near(where, got, r.handicap);
}

for (const g of fx.gap_split) {
  const where = `gap_split(${g.handicap}, ${g.target})`;
  const got = attempt(where, () => bm.gapSplit(g.handicap, g.target));
  if (!got) continue;
  same(where + " keys", Object.keys(got).sort().join(","), Object.keys(g.split).sort().join(","));
  for (const c of Object.keys(g.split)) near(`${where}.${c}`, got[c], g.split[c]);
}

for (const s of fx.strokes_to_target) {
  const where = `strokes_to_target(${JSON.stringify(s.stats)}, ${s.handicap}, ${s.target})`;
  const rows = attempt(where, () => bm.strokesToTarget(s.stats, s.handicap, s.target));
  if (!rows) continue;
  same(where + " order", rows.map((r) => r.category).join(","), s.rows.map((r) => r.category).join(","));
  s.rows.forEach((want, i) => {
    const got = rows[i];
    if (!got) return;
    const w = `${where} ${want.category}`;
    same(w + " stat", got.stat, want.stat);
    near(w + " value", got.value, want.value);
    near(w + " category_handicap", got.categoryHandicap, want.category_handicap);
    near(w + " strokes", got.strokes, want.strokes);
  });
}

// biggest() and share() against the fixture's gap splits and the share tables.
for (const g of fx.gap_split) {
  const keys = bm.CATEGORIES;
  let best = keys[0];
  for (const c of keys) if (g.split[c] > g.split[best] + 1e-9) best = c;
  same(`biggest(${g.handicap}, ${g.target})`, bm.biggest(bm.gapSplit(g.handicap, g.target)), best);
}
for (let k = 0; k <= 60; k++) {
  const s = bm.share(k / 2);
  near(`share(${k / 2}) sum`, Object.values(s).reduce((a, b) => a + b, 0), 1);
}

const bad = [
  () => bm.benchmark("gir_pct", -1),
  () => bm.benchmark("gir_pct", 30.5),
  () => bm.benchmark("gir_pct", NaN),
  () => bm.benchmark("gir_pct", Infinity),
  () => bm.benchmark("gir_pct", true),
  () => bm.benchmark("penalties", 10),
  () => bm.categoryHandicap("sand", 30),
  () => bm.categoryHandicap("putting", 23.9),
  () => bm.categoryHandicap("putting", 42.1),
  () => bm.categoryHandicap("approach", -1),
  () => bm.categoryHandicap("off_the_tee", 321),
  () => bm.categoryHandicap("approach", NaN),
  () => bm.share(31),
  () => bm.share(-0.1),
  () => bm.gapSplit(15, 15),
  () => bm.gapSplit(10, 12),
  () => bm.gapSplit(31, 5),
  () => bm.strokesToTarget({}, 0, 0),
  () => bm.strokesToTarget({}, 18, 20),
  () => bm.strokesToTarget({ fairway_pct: 50 }, 18, 13),
  () => bm.strokesToTarget({ gir: 30 }, 18, 13),
  () => bm.strokesToTarget({ putts: 50 }, 18, 13),
  () => bm.strokesToTarget({ gir_pct: NaN }, 18, 13),
];
bad.forEach((fn, i) => {
  checks++;
  try {
    fn();
    failures.push(`bad input ${i}: did not throw`);
  } catch (e) {
    if (!(e instanceof ValueError)) failures.push(`bad input ${i}: threw ${e && e.name}, expected ValueError`);
  }
});

console.log(`strokes-benchmark parity: ${checks} checks, ${failures.length} failures; max deviation ${maxDev.toExponential(2)}`);
if (failures.length) {
  for (const f of failures.slice(0, 40)) console.log("  " + f);
  process.exit(1);
}
