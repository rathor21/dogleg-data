// Parity check for tool 008: the page's model (aim.js) against the Python (aim.py).
//
//   node site/aim-sandbox/tests/parity.mjs
//
// Replays tests/parity_fixture.json (written by analysis/008-aim-sandbox/export.py), with the
// tolerances in CONTRACT.md "JS port and parity":
//   dispersion, up_and_down, expected_putts   within 1e-9 (labels equal)
//   region_at                                 equal
//   evaluate                                  within 1e-6 at the same n_grid
//   best_aim                                  aim within 0.5 yd, strokes within 0.005, same verdict
// Also checks that bad inputs throw ValueError. Exit code 0 when everything passes, 1 otherwise.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createAim, ValueError } from "../aim.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const readJson = (p) => JSON.parse(readFileSync(p, "utf8"));
const m = createAim(readJson(join(HERE, "..", "data", "aim.json")));
const fx = readJson(join(HERE, "parity_fixture.json"));

const failures = [];
let checks = 0;
const maxDev = { table: 0, evaluate: 0, best_yd: 0, best_strokes: 0 };

function near(where, got, want, tol, bucket) {
  checks++;
  const dev = Math.abs(got - want);
  if (!(dev <= tol)) failures.push(`${where}: got ${got}, expected ${want}, deviation ${dev} > ${tol}`);
  else maxDev[bucket] = Math.max(maxDev[bucket], dev);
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
const holeOf = (r) => (r.preset ? m.preset(r.preset) : r.hole);
const opts = (r) => ({ ratio: r.ratio, override: r.override || null, water_extra: r.water_extra || 0, n_grid: r.n_grid });

for (const r of fx.dispersion) {
  const w = `dispersion(${r.handicap}, ${r.distance_yd}, ${r.ratio})`;
  const g = attempt(w, () => m.dispersion(r.handicap, r.distance_yd, r.ratio));
  if (!g) continue;
  for (const k of ["sigma_iso_yd", "sigma_depth_yd", "sigma_lateral_yd", "p_mishit", "mishit_short_yd"]) near(`${w} ${k}`, g[k], r[k], 1e-9, "table");
  same(`${w} radial_basis`, g.radial_basis, r.radial_basis);
}

for (const r of fx.up_and_down) {
  const w = `up_and_down(${r.handicap})`;
  const g = attempt(w, () => m.upAndDown(r.handicap));
  if (!g) continue;
  near(`${w} rough`, g.rough, r.rough, 1e-9, "table");
  near(`${w} bunker`, g.bunker, r.bunker, 1e-9, "table");
  same(`${w} basis`, g.basis, r.basis);
}

for (const r of fx.expected_putts) {
  const w = `expected_putts(${r.handicap}, ${r.distance_ft})`;
  const g = attempt(w, () => m.expectedPutts(r.handicap, r.distance_ft));
  if (g !== null) near(w, g, r.putts, 1e-9, "table");
}

for (const r of fx.region_at) {
  const w = `region_at(${r.preset || "custom"}, ${r.x}, ${r.y})`;
  const g = attempt(w, () => m.regionAt(holeOf(r), r.x, r.y));
  if (g !== null) same(w, g, r.region);
}

for (const r of fx.evaluate) {
  const w = `evaluate(${r.preset || "custom"}, h${r.handicap}, ${r.distance_yd} yd, aim ${r.aim}, n${r.n_grid})`;
  const g = attempt(w, () => m.evaluate(holeOf(r), r.handicap, r.distance_yd, r.aim, opts(r)));
  if (!g) continue;
  for (const k of ["expected", "p_green", "p_rough", "p_bunker", "p_water"]) near(`${w} ${k}`, g[k], r.result[k], 1e-6, "evaluate");
}

const t0 = Date.now();
for (const r of fx.best_aim) {
  const w = `best_aim(${r.preset || "custom"}, h${r.handicap}, ${r.distance_yd} yd${r.override ? " override" : ""}${r.water_extra ? " water+" + r.water_extra : ""})`;
  const g = attempt(w, () => m.bestAim(holeOf(r), r.handicap, r.distance_yd, opts(r)));
  if (!g) continue;
  const want = r.result;
  near(`${w} aim x`, g.aim[0], want.aim[0], 0.5, "best_yd");
  near(`${w} aim y`, g.aim[1], want.aim[1], 0.5, "best_yd");
  for (const k of ["expected", "flag_expected", "center_expected", "gain"]) near(`${w} ${k}`, g[k], want[k], 0.005, "best_strokes");
  same(`${w} verdict`, g.verdict, want.verdict);
  same(`${w} at_edge`, g.at_edge, want.at_edge);
}
const bestMs = Date.now() - t0;

const open = m.preset("open-green");
const bad = [
  () => m.dispersion(-1, 150),
  () => m.dispersion(31, 150),
  () => m.dispersion(true, 150),
  () => m.dispersion(NaN, 150),
  () => m.dispersion(10, 59),
  () => m.dispersion(10, 221),
  () => m.dispersion(10, 150, 1.9),
  () => m.dispersion(10, 150, 3.6),
  () => m.upAndDown(30.5),
  () => m.broadieLateral(10, 230),
  () => m.makeHole(14, 28, [0, 0]),
  () => m.makeHole(30, 46, [0, 0]),
  () => m.makeHole(30, 28, [15, 14]),
  () => m.makeHole(30, 28, [0, 0], Array(4).fill({ kind: "water", side: "right", gap_yd: 3, width_yd: 40, length_yd: null })),
  () => m.makeHole(30, 28, [0, 0], [{ kind: "water", side: "north", gap_yd: 3, width_yd: 40, length_yd: null }]),
  () => m.makeHole(30, 28, [0, 0], [{ kind: "lava", side: "left", gap_yd: 3, width_yd: 4, length_yd: null }]),
  () => m.makeHole(30, 28, [0, 0], [{ kind: "water", side: "left", gap_yd: 16, width_yd: 40, length_yd: null }]),
  () => m.makeHole(30, 28, [0, 0], [{ kind: "water", side: "left", gap_yd: 3, width_yd: 1, length_yd: null }]),
  () => m.makeHole(30, 28, [0, 0], [{ kind: "bunker", side: "left", gap_yd: 3, width_yd: 4, length_yd: 4 }]),
  () => m.evaluate(open, 10, 150, [0, 0], { override: [0.5, 10] }),
  () => m.evaluate(open, 10, 150, [0, 0], { override: [10, 41] }),
  () => m.evaluate(open, 10, 150, [0, 0], { water_extra: -0.1 }),
  () => m.evaluate(open, 10, 150, [0, 0], { water_extra: 2.1 }),
  () => m.evaluate(open, 10, 150, [0, 0], { n_grid: 5 }),
  () => m.evaluate(open, 10, 150, [0, 0], { n_grid: 40.5 }),
  () => m.evaluate(open, 10, 150, [Infinity, 0]),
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

console.log(
  `aim-sandbox parity: ${checks} checks, ${failures.length} failures; max deviation tables ${maxDev.table.toExponential(2)}, ` +
    `evaluate ${maxDev.evaluate.toExponential(2)}, best aim ${maxDev.best_yd.toFixed(3)} yd / ${maxDev.best_strokes.toExponential(2)} strokes; ` +
    `${fx.best_aim.length} best_aim searches in ${bestMs} ms`
);
if (failures.length) {
  for (const f of failures.slice(0, 40)) console.log("  " + f);
  process.exit(1);
}
