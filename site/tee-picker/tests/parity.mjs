// Parity check for tool 013: the page's JS (tees.js, view.js) against the Python
// (analysis/013-tee-picker/tees.py, export.py).
//
//   node site/tee-picker/tests/parity.mjs
//
// Replays tests/parity_fixture.json at 1e-9 absolute on every number (CONTRACT.md decision 6).
// Booleans, strings and nulls match exactly. Also checks the constants, that bad inputs throw
// ValueError, and that view.js prints exactly the texts in analysis/013-tee-picker/results/published.json
// for the default screen and every browser scenario. Exit code 0 when everything passes, 1 otherwise.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as T from "../tees.js";
import { parseQuery, pageView, toQuery } from "../view.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, "..", "..", "..");
const readJson = (p) => JSON.parse(readFileSync(p, "utf8"));
const fx = readJson(join(HERE, "parity_fixture.json"));
const pub = readJson(join(REPO, "analysis", "013-tee-picker", "results", "published.json"));
const TOL = 1e-9;

const failures = [];
const stats = {};
function stat(cat, dev) {
  const s = (stats[cat] ||= { checks: 0, maxDev: 0 });
  s.checks++;
  if (dev > s.maxDev) s.maxDev = dev;
}
function deepNear(cat, where, got, want) {
  if (Array.isArray(want)) {
    if (!Array.isArray(got) || got.length !== want.length) {
      stat(cat, 0);
      failures.push(`[${cat}] ${where}: length ${got && got.length}, expected ${want.length}`);
      return;
    }
    want.forEach((w, i) => deepNear(cat, `${where}[${i}]`, got[i], w));
    return;
  }
  if (want !== null && typeof want === "object") {
    const gk = JSON.stringify(Object.keys(got || {}).sort()), wk = JSON.stringify(Object.keys(want).sort());
    stat(cat, 0);
    if (gk !== wk) failures.push(`[${cat}] ${where} keys: got ${gk}, expected ${wk}`);
    for (const [k, v] of Object.entries(want)) deepNear(cat, `${where}.${k}`, got && got[k], v);
    return;
  }
  if (typeof want === "number") {
    if (typeof got !== "number") {
      stat(cat, 0);
      failures.push(`[${cat}] ${where}: got ${got}, expected ${want}`);
      return;
    }
    const dev = Math.abs(got - want);
    stat(cat, dev);
    if (!(dev <= TOL)) failures.push(`[${cat}] ${where}: got ${got}, expected ${want}, deviation ${dev}`);
    return;
  }
  stat(cat, 0);
  if (got !== want) failures.push(`[${cat}] ${where}: got ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`);
}
function attempt(cat, where, fn) {
  try {
    return fn();
  } catch (e) {
    stat(cat, 0);
    failures.push(`[${cat}] ${where}: threw ${e && e.message}`);
    return undefined;
  }
}
const plain = (x) => JSON.parse(JSON.stringify(x));

// constants
const mine = {
  CHART: plain(T.CHART), ROLL: plain(T.ROLL), CLUBS: plain(T.CLUBS), RA_DRIVE_YD: plain(T.RA_DRIVE_YD),
  DEFAULT_SETS: plain(T.DEFAULT_SETS), DEFAULT_DRIVE_YD: T.DEFAULT_DRIVE_YD, DRIVE_INPUT: [...T.DRIVE_INPUT],
  SET_YARDS: [...T.SET_YARDS], PAR4_INPUT: [...T.PAR4_INPUT], MAX_SETS: T.MAX_SETS, PAR4_SCALE: T.PAR4_SCALE,
};
deepNear("constants", "constants", mine, fx.constants);

for (const r of fx.plan) {
  const w = `plan(${JSON.stringify(r.args)})`;
  const g = attempt("plan", w, () => T.plan(r.args.drive, r.args.sets));
  if (g !== undefined) deepNear("plan", w, g, r.result);
}
for (const r of fx.carry) {
  const w = `carry_from_total(${r.args.total})`;
  const g = attempt("carry", w, () => T.carryFromTotal(r.args.total));
  if (g !== undefined) deepNear("carry", w, g, r.result);
}
for (const r of fx.compare) {
  const w = `compare_sets(${JSON.stringify(r.args)})`;
  const g = attempt("compare", w, () => T.compareSets(r.args.index, r.args.a, r.args.b));
  if (g !== undefined) deepNear("compare", w, g, r.result);
}

const call = {
  band: T.band, verdict: T.verdict, roll_at: T.rollAt, carry_from_total: T.carryFromTotal, default_par4: T.defaultPar4,
  approach: T.approach, plan: T.plan, drive_for_band: T.driveForBand, compare_sets: T.compareSets,
};
for (const r of fx.scalars) {
  const w = `${r.fn}(${JSON.stringify(r.args)})`;
  const g = attempt("scalars", w, () => call[r.fn](...r.args));
  if (g !== undefined) deepNear("scalars", w, g, r.result);
}

for (const e of fx.errors) {
  const w = `${e.fn}(${JSON.stringify(e.args)})`;
  let threw = null;
  try {
    call[e.fn](...e.args);
  } catch (err) {
    threw = err;
  }
  stat("errors", 0);
  if (!threw || threw.name !== "ValueError") failures.push(`[errors] ${w}: expected ValueError, got ${threw ? threw.name : "no error"}`);
}
for (const bad of [true, NaN, Infinity, "225", null, undefined]) {
  stat("errors", 0);
  try {
    T.band(bad);
    failures.push(`[errors] band(${String(bad)}): expected ValueError`);
  } catch (err) {
    if (err.name !== "ValueError") failures.push(`[errors] band(${String(bad)}): threw ${err.name}`);
  }
}

// constants stay put after a caller edits a result
const before = JSON.stringify([T.CHART, T.ROLL, T.CLUBS, T.RA_DRIVE_YD, T.DEFAULT_SETS]);
const r0 = T.plan(225, T.DEFAULT_SETS.map(([name, yards]) => ({ name, yards })));
r0.sets[0].yards = 1;
r0.band.lo_yd = 0;
stat("constants", 0);
if (JSON.stringify([T.CHART, T.ROLL, T.CLUBS, T.RA_DRIVE_YD, T.DEFAULT_SETS]) !== before) failures.push("[constants] changed after a call");

// page texts: view.js against published.json
const views = [["default", pub.default], ...Object.entries(pub.scenarios)];
for (const [id, entry] of views) {
  const g = attempt("published", id, () => pageView(parseQuery(entry.url)));
  if (g !== undefined) deepNear("published", id, g, entry.view);
}

// URL states never print NaN, Infinity, undefined or a blank headline, and survive a round trip
const odd = ["d=abc&y=&n=,,&p4=NaN", "d=99&hb=29%2B", "d=300.1&g=women&hb=29%2B", "g=women&hb=u6&m=1",
  "y=1500,8000,1500,8000,1500,8000&p4=150,600,,,,", "y=1,2,3", "y=6000,6000,6000,6000,6000,6000,6000",
  "d=100&y=8000&p4=600", "d=300&y=1500", "hi=-10&cr=50,85&sl=55,155&par=54,80&y=6000,5000",
  "hi=54.1&cr=,71.8&sl=,131.5&par=,72", "d=Infinity&hi=Infinity", "d=212&n=%3Cb%3E,A%2CB"];
for (const q of odd) {
  const g = attempt("url states", q, () => pageView(parseQuery(q)));
  stat("url states", 0);
  if (g === undefined) continue;
  const text = JSON.stringify(g);
  if (/NaN|Infinity|undefined/.test(text)) failures.push(`[url states] ${q}: prints a code value`);
  if (!g.headline) failures.push(`[url states] ${q}: blank headline`);
  const again = attempt("url states", `${q} round trip`, () => pageView(parseQuery(toQuery(parseQuery(q)))));
  if (again !== undefined && JSON.stringify(again) !== text) failures.push(`[url states] ${q}: changes after a round trip through the URL`);
}

let maxAll = 0;
for (const [cat, s] of Object.entries(stats)) {
  if (s.maxDev > maxAll) maxAll = s.maxDev;
  console.log(`${cat.padEnd(16)} ${String(s.checks).padStart(6)} checks  max deviation ${s.maxDev.toExponential(2)}`);
}
if (failures.length) {
  console.log(`\nFAIL: ${failures.length} mismatches`);
  for (const f of failures.slice(0, 40)) console.log("  " + f);
  process.exit(1);
}
console.log(`\nparity OK (max deviation ${maxAll.toExponential(2)})`);
