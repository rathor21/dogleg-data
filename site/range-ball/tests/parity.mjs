// Parity check for tool 014: the page's JS (rangeball.js, view.js, on site/ball-flight/flight.js) against the
// Python (analysis/014-range-ball/rangeball.py, export.py).
//
//   node site/range-ball/tests/parity.mjs
//
// Replays tests/parity_fixture.json with the tolerances in CONTRACT.md decision 6: 1e-9 absolute on ratios,
// bands and offsets; 0.01 yd on flown carries (and 1e-4 on the percent and ratio built from them).
// Booleans, strings and nulls match exactly. Also checks the constants, that bad inputs throw ValueError,
// and that view.js prints exactly the texts in analysis/014-range-ball/results/published.json for the
// default screen and every browser scenario. Exit code 0 when everything passes, 1 otherwise.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createModel } from "../../ball-flight/flight.js";
import * as R from "../rangeball.js";
import { parseQuery, pageView, toQuery } from "../view.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, "..", "..");
const REPO = join(SITE, "..");
const readJson = (p) => JSON.parse(readFileSync(p, "utf8"));
const json = {};
for (const n of ["model", "presets", "ideals", "windows", "camera"]) json[n] = readJson(join(SITE, "ball-flight", "data", n + ".json"));
const model = createModel(json);
const fx = readJson(join(HERE, "parity_fixture.json"));
const pub = readJson(join(REPO, "analysis", "014-range-ball", "results", "published.json"));

const TOL = 1e-9;
const FLY_YD = 0.01;
const FLY_REL = 1e-4;
const FLOWN = new Set(["modeled_yd", "diff_yd", "base_yd", "slow_yd", "loss_yd"]);
const FROM_FLOWN = new Set(["diff_pct", "ratio"]);

const failures = [];
const stats = {};
function stat(cat, dev) {
  const s = (stats[cat] ||= { checks: 0, maxDev: 0 });
  s.checks++;
  if (dev > s.maxDev) s.maxDev = dev;
}
function deepNear(cat, where, got, want, tolOf = () => TOL, field = "") {
  if (Array.isArray(want)) {
    if (!Array.isArray(got) || got.length !== want.length) {
      stat(cat, 0);
      failures.push(`[${cat}] ${where}: length ${got && got.length}, expected ${want.length}`);
      return;
    }
    want.forEach((w, i) => deepNear(cat, `${where}[${i}]`, got[i], w, tolOf, field));
    return;
  }
  if (want !== null && typeof want === "object") {
    const gk = JSON.stringify(Object.keys(got || {}).sort()), wk = JSON.stringify(Object.keys(want).sort());
    stat(cat, 0);
    if (gk !== wk) failures.push(`[${cat}] ${where} keys: got ${gk}, expected ${wk}`);
    for (const [k, v] of Object.entries(want)) deepNear(cat, `${where}.${k}`, got && got[k], v, tolOf, k);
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
    if (!(dev <= tolOf(field))) failures.push(`[${cat}] ${where}: got ${got}, expected ${want}, deviation ${dev}`);
    return;
  }
  stat(cat, 0);
  if (got !== want) failures.push(`[${cat}] ${where}: got ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`);
}
const flownTol = (k) => (FLOWN.has(k) ? FLY_YD : FROM_FLOWN.has(k) ? FLY_REL : TOL);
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
  TESTS: plain(R.TESTS), OFFSETS: plain(R.OFFSETS), LAUNCH: plain(R.LAUNCH), GROUPS: [...R.GROUPS], BALLS: [...R.BALLS],
  CONVERTS: [...R.CONVERTS], CARRY_INPUT: [...R.CARRY_INPUT], DEFAULT_CARRY_YD: R.DEFAULT_CARRY_YD,
  DEFAULT_GROUP: R.DEFAULT_GROUP, SPEED_DROP: R.SPEED_DROP, FLAG_PCT: R.FLAG_PCT,
};
deepNear("constants", "constants", mine, fx.constants);

for (const r of fx.convert) {
  const a = r.args;
  const w = `convert(${JSON.stringify(a)})`;
  const g = attempt("convert", w, () => R.convert(a.group, a.carry, a.ball, a.converts));
  if (g !== undefined) deepNear("convert", w, g, r.result);
}
for (const r of fx.ratios) {
  const w = `ratios(${r.args.group})`;
  const g = attempt("ratios", w, () => R.ratios(r.args.group));
  if (g !== undefined) deepNear("ratios", w, g, r.result);
}
const fc = attempt("flight", "flightCheck", () => R.flightCheck(model));
if (fc !== undefined) deepNear("flight", "flightCheck", fc, fx.flight, flownTol);
for (const r of fx.speed) {
  const w = `speed_alone(${r.args.group})`;
  const g = attempt("speed", w, () => R.speedAlone(model, r.args.group));
  if (g !== undefined) deepNear("speed", w, g, r.result, flownTol);
}

const call = { band: R.band, convert: R.convert, ratios: R.ratios, speed_alone: (g) => R.speedAlone(model, g) };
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
for (const bad of [true, NaN, Infinity, -Infinity, "165", null, undefined]) {
  stat("errors", 0);
  try {
    R.band("mid", bad);
    failures.push(`[errors] band(mid, ${String(bad)}): expected ValueError`);
  } catch (err) {
    if (err.name !== "ValueError") failures.push(`[errors] band(mid, ${String(bad)}): threw ${err.name}`);
  }
}

// constants stay put after a caller edits a result
const before = JSON.stringify([R.TESTS, R.OFFSETS, R.LAUNCH]);
for (const g of R.GROUPS) {
  const x = R.convert(g, 150, "standard", "yes");
  x.band.points[0].carry_yd = NaN;
  R.ratios(g)[0].ratio = 0;
}
stat("constants", 0);
if (JSON.stringify([R.TESTS, R.OFFSETS, R.LAUNCH]) !== before) failures.push("[constants] changed after a call");

// page texts: view.js against published.json
const views = [["default", pub.default], ...Object.entries(pub.scenarios)];
for (const [id, entry] of views) {
  const g = attempt("published", id, () => pageView(parseQuery(entry.url), model));
  if (g !== undefined) deepNear("published", id, g, entry.view);
}

// URL states never print NaN, Infinity, undefined or a blank headline, and survive a round trip
const odd = ["c=abc&g=wood", "c=29.9", "c=320.1&m=1", "c=30&g=wedge&b=limited&s=yes", "c=320&g=driver&s=no&b=standard",
  "c=Infinity&b=floater&s=maybe", "c=150.25&m=1", "g=wedge&b=limited", "c=&g=&b=&s=&m=", "c=1e2"];
for (const q of odd) {
  const g = attempt("url states", q, () => pageView(parseQuery(q), model));
  stat("url states", 0);
  if (g === undefined) continue;
  const text = JSON.stringify(g);
  if (/NaN|Infinity|undefined/.test(text)) failures.push(`[url states] ${q}: prints a code value`);
  if (!g.headline) failures.push(`[url states] ${q}: blank headline`);
  const again = attempt("url states", `${q} round trip`, () => pageView(parseQuery(toQuery(parseQuery(q))), model));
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
