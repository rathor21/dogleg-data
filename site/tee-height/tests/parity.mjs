// Parity check for tool 010: the page's JS (tee.js, view.js, on site/ball-flight/flight.js) against
// the Python (analysis/010-tee-height/tee.py, export.py).
//
//   node site/tee-height/tests/parity.mjs
//
// Replays tests/parity_fixture.json with the tolerances in CONTRACT.md "JS port and parity":
//   shift and rule_of_thumb      1e-9 absolute
//   tee_shot, compare, per inch  1e-7 relative on flight outputs (1e-9 absolute on the tee arithmetic)
// Also checks the sensitivity sets, that bad inputs throw ValueError, and that view.js prints exactly
// the texts in analysis/010-tee-height/results/published.json for the default screen and every
// browser scenario. Exit code 0 when everything passes, 1 otherwise.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createModel } from "../../ball-flight/flight.js";
import * as T from "../tee.js";
import { parseQuery, pageView } from "../view.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, "..", "..");
const REPO = join(SITE, "..");
const readJson = (p) => JSON.parse(readFileSync(p, "utf8"));
const json = {};
for (const n of ["model", "presets", "ideals", "windows", "camera"]) json[n] = readJson(join(SITE, "ball-flight", "data", n + ".json"));
const tee = T.createTee(createModel(json), readJson(join(HERE, "..", "data", "tee.json")));
const fx = readJson(join(HERE, "parity_fixture.json"));
const pub = readJson(join(REPO, "analysis", "010-tee-height", "results", "published.json"));

const failures = [];
const stats = {};
function stat(cat, dev) {
  const s = (stats[cat] ||= { checks: 0, maxDev: 0 });
  s.checks++;
  if (dev > s.maxDev) s.maxDev = dev;
}
function near(cat, where, got, want, tol, rel = false) {
  const dev = Math.abs(got - want);
  const scaled = rel ? dev / Math.max(1e-12, Math.abs(want)) : dev;
  stat(cat, rel && Math.abs(want) < 1e-9 ? dev : scaled);
  const ok = rel ? dev <= tol * Math.abs(want) || dev <= 1e-9 : dev <= tol;
  if (!ok) failures.push(`[${cat}] ${where}: got ${got}, expected ${want}, deviation ${dev}`);
}
function same(cat, where, got, want) {
  stat(cat, 0);
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g !== w) failures.push(`[${cat}] ${where}: got ${g}, expected ${w}`);
}
function attempt(cat, where, fn) {
  try {
    return fn();
  } catch (e) {
    stat(cat, 0);
    failures.push(`[${cat}] ${where}: threw ${e && e.message}`);
    return null;
  }
}

// Tee arithmetic fields compare absolute; flight fields relative.
const ABS_FIELDS = new Set(["attack_deg", "strike_mm"]);
function shotNear(cat, where, got, want) {
  for (const [k, v] of Object.entries(want)) {
    if (ABS_FIELDS.has(k)) near(cat, `${where} ${k}`, got[k], v, 1e-9);
    else near(cat, `${where} ${k}`, got[k], v, 1e-7, true);
  }
}

// sets
for (const [k, s] of Object.entries(fx.sets)) {
  for (const [f, v] of Object.entries(s)) {
    if (typeof v === "number") near("sets", `${k}.${f}`, T.SETS[k][f], v, 1e-12);
    else same("sets", `${k}.${f}`, T.SETS[k][f], v);
  }
}
same("sets", "keys", Object.keys(T.SETS).sort(), Object.keys(fx.sets).sort());

for (const r of fx.shift) {
  const w = `shift(${r.usual_in}, ${r.new_in}, ${r.set})`;
  const g = attempt("shift", w, () => T.shift(r.usual_in, r.new_in, r.set));
  if (g) for (const [k, v] of Object.entries(r.result)) near("shift", `${w} ${k}`, g[k], v, 1e-9);
}

const optsOf = (a) => ({ attack: a.attack, strikeUp: a.strike_up, set: a.set, levers: a.levers });
for (const r of fx.tee_shot) {
  const a = r.args;
  const w = `tee_shot(${JSON.stringify(a)})`;
  const g = attempt("tee_shot", w, () => tee.teeShot(a.club_speed, a.usual_in, a.new_in, optsOf(a)));
  if (g) shotNear("tee_shot", w, g, r.result);
}

for (const r of fx.compare) {
  const a = r.args;
  const w = `compare(${JSON.stringify(a)})`;
  const g = attempt("compare", w, () => tee.compare(a.club_speed, a.usual_in, a.new_in, { attack: a.attack ?? undefined, strikeUp: a.strike_up, set: a.set }));
  if (!g) continue;
  for (const part of ["usual", "new", "strike_only", "attack_only"]) shotNear("compare", `${w} ${part}`, g[part], r.result[part]);
  for (const k of ["carry_change_yd", "strike_part_yd", "attack_part_yd", "interaction_yd", "total_change_yd"]) {
    // differences of ~200 yd carries: 1e-7 of the carry, absolute
    near("compare", `${w} ${k}`, g[k], r.result[k], 1e-7 * Math.max(1, Math.abs(r.result.usual.carry_yd)));
  }
}

for (const r of fx.per_inch) {
  const w = `modeled_carry_per_inch(${r.club_speed}, ${r.usual_in}, ${r.set})`;
  const g = attempt("per_inch", w, () => tee.modeledCarryPerInch(r.club_speed, r.usual_in, { set: r.set }));
  if (g !== null) near("per_inch", w, g, r.result, 1e-7 * 300);
}

for (const r of fx.rule_of_thumb) {
  const w = `rule_of_thumb_in(${r.face_height_mm})`;
  const g = attempt("rule_of_thumb", w, () => T.ruleOfThumbIn(r.face_height_mm));
  if (g !== null) near("rule_of_thumb", w, g, r.result, 1e-9);
}

for (const e of fx.errors) {
  const a = e.args;
  const w = `${e.fn}(${JSON.stringify(a)})`;
  let threw = null;
  try {
    if (e.fn === "tee_shot") tee.teeShot(a.club_speed, a.usual_in, a.new_in, optsOf(a));
    else if (e.fn === "rule_of_thumb") T.ruleOfThumbIn(a.face_height_mm);
    else T.shift(a.usual_in, a.new_in);
  } catch (err) {
    threw = err;
  }
  stat("errors", 0);
  if (!threw || threw.name !== "ValueError") failures.push(`[errors] ${w}: expected ValueError, got ${threw ? threw.name : "no error"}`);
}
for (const bad of [true, NaN, Infinity, "1.3", null]) {
  stat("errors", 0);
  try {
    T.shift(bad, 1.3);
    failures.push(`[errors] shift(${String(bad)}, 1.3): expected ValueError`);
  } catch (err) {
    if (err.name !== "ValueError") failures.push(`[errors] shift(${String(bad)}, 1.3): threw ${err.name}`);
  }
}

// page texts: view.js against published.json
const views = [["default", pub.default], ...Object.entries(pub.scenarios)];
for (const [id, entry] of views) {
  const g = attempt("published", id, () => pageView(tee, parseQuery(entry.url)));
  if (!g) continue;
  same("published", `${id} keys`, Object.keys(g).sort(), Object.keys(entry.view).sort());
  for (const [k, v] of Object.entries(entry.view)) {
    if (typeof v === "number" && !Number.isInteger(v)) near("published", `${id} ${k}`, g[k], v, 1e-7, true);
    else same("published", `${id} ${k}`, g[k], v);
  }
}

for (const [cat, s] of Object.entries(stats)) {
  console.log(`${cat.padEnd(14)} ${String(s.checks).padStart(6)} checks  max deviation ${s.maxDev.toExponential(2)}`);
}
if (failures.length) {
  console.log(`\nFAIL: ${failures.length} mismatches`);
  for (const f of failures.slice(0, 40)) console.log("  " + f);
  process.exit(1);
}
console.log("\nparity OK");
