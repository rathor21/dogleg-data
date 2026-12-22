// Parity check for tool 012: the page's JS (putt.js, view.js) against the Python
// (analysis/012-putting-speed/putt.py, export.py).
//
//   node site/putting-speed/tests/parity.mjs
//
// Replays tests/parity_fixture.json at 1e-9 absolute on every number (CONTRACT.md decision 6).
// Booleans, status strings and nulls match exactly. Also checks the constants, that bad inputs
// throw ValueError, and that view.js prints exactly the texts in
// analysis/012-putting-speed/results/published.json for the default screen and every browser
// scenario. Exit code 0 when everything passes, 1 otherwise.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as P from "../putt.js";
import { parseQuery, pageView } from "../view.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, "..", "..", "..");
const readJson = (p) => JSON.parse(readFileSync(p, "utf8"));
const fx = readJson(join(HERE, "parity_fixture.json"));
const pub = readJson(join(REPO, "analysis", "012-putting-speed", "results", "published.json"));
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

// constants
const C = fx.constants;
const mine = {
  VS: P.VS, G: P.G, FT: P.FT, IN: P.IN, VC0: P.VC0, RH: P.RH, BALL_D_M: P.BALL_D_M, HOLE_D_M: P.HOLE_D_M,
  STIMP: [...P.STIMP], LENGTH_M: [...P.LENGTH_M], SLOPE_PCT: [...P.SLOPE_PCT], ROLL_M: [...P.ROLL_M],
  DEFAULTS: { ...P.DEFAULTS }, LADDER_IN: [...P.LADDER_IN], STROKE_STIMPS: [...P.STROKE_STIMPS],
  SLOPE_PANEL_PCT: [...P.SLOPE_PANEL_PCT], HOLE_GRADE_GUIDE_PCT: P.HOLE_GRADE_GUIDE_PCT,
  CLAIMS: P.CLAIMS.map((c) => ({ ...c })), MPS_TO_MPH: P.MPS_TO_MPH,
};
deepNear("constants", "constants", mine, C);

for (const r of fx.plan) {
  const a = r.args;
  const w = `plan(${JSON.stringify(a)})`;
  const g = attempt("plan", w, () => P.plan(a.stimp, a.length_m, a.roll_m, a.slope_pct, a.offset_m));
  if (g !== undefined) deepNear("plan", w, g, r.result);
}
for (const r of fx.effective_width) {
  const w = `effective_width(${r.args.v})`;
  const g = attempt("effective_width", w, () => P.effectiveWidth(r.args.v));
  if (g !== undefined) deepNear("effective_width", w, g, r.result);
}
for (const r of fx.roll_past) {
  const a = r.args;
  const w = `roll_past(${JSON.stringify(a)})`;
  const g = attempt("roll_past", w, () => P.rollPast(a.stimp, a.length_m, a.v0, a.slope_pct));
  if (g !== undefined) deepNear("roll_past", w, g, r.result);
}

const call = {
  decel_level: P.decelLevel, rho_g: P.rhoG, decel: P.decel, stops: P.stops, no_stop_grade_pct: P.noStopGradePct,
  no_stop_slope_deg: P.noStopSlopeDeg, launch_speed: P.launchSpeed, hole_speed: P.holeSpeed,
  capture_speed: P.captureSpeed, effective_width: P.effectiveWidth, max_roll_past: P.maxRollPast,
  roll_past: P.rollPast, plan: P.plan,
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
for (const bad of [true, NaN, Infinity, "10", null, undefined]) {
  stat("errors", 0);
  try {
    P.decelLevel(bad);
    failures.push(`[errors] decelLevel(${String(bad)}): expected ValueError`);
  } catch (err) {
    if (err.name !== "ValueError") failures.push(`[errors] decelLevel(${String(bad)}): threw ${err.name}`);
  }
}

// constants stay put after a caller edits a result
const before = JSON.stringify([P.DEFAULTS, P.LADDER_IN, P.STROKE_STIMPS, P.SLOPE_PANEL_PCT, P.CLAIMS]);
const r0 = P.plan(10, 3.048, 0.4318);
r0.ladder[0].roll_in = 99;
r0.same_stroke.length = 0;
stat("constants", 0);
if (JSON.stringify([P.DEFAULTS, P.LADDER_IN, P.STROKE_STIMPS, P.SLOPE_PANEL_PCT, P.CLAIMS]) !== before) failures.push("[constants] changed after a call");

// page texts: view.js against published.json
const views = [["default", pub.default], ...Object.entries(pub.scenarios)];
for (const [id, entry] of views) {
  const g = attempt("published", id, () => pageView(parseQuery(entry.url)));
  if (g !== undefined) deepNear("published", id, g, entry.view);
}

// URL states never print NaN, Infinity, undefined or a blank headline
const odd = ["s=abc&d=&p=NaN&r=-5&o=99", "s=1e9&d=0&p=-99&r=999", "s=5.99&d=60.01&p=10&r=96&o=54", "s=14&d=60&p=-10&r=0",
  "s=6&d=1&p=10&r=96&o=54&m=1&mph=1", "p=-0&o=-0", "s=12&p=-6.6&m=1", "d=Infinity&s=-Infinity"];
for (const q of odd) {
  const g = attempt("url states", q, () => pageView(parseQuery(q)));
  stat("url states", 0);
  if (g === undefined) continue;
  const text = JSON.stringify(g);
  if (/NaN|Infinity|undefined/.test(text)) failures.push(`[url states] ${q}: prints a code value`);
  if (!g.headline) failures.push(`[url states] ${q}: blank headline`);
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
