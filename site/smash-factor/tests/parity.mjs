// Parity check for tool 011: the page's JS (smash.js, view.js, on site/ball-flight/flight.js) against
// the Python (analysis/011-smash-factor/smash.py, export.py).
//
//   node site/smash-factor/tests/parity.mjs
//
// Replays tests/parity_fixture.json with the tolerances in CONTRACT.md decision 6:
//   smash, ball speed, ball speed gain, strike percents   1e-9 absolute
//   carry, total, spin, launch, descent, lab smash        1e-7 relative
// Also checks the constants and ladders, that bad inputs throw ValueError, and that view.js prints
// exactly the texts in analysis/011-smash-factor/results/published.json for the default screen and
// every browser scenario. Exit code 0 when everything passes, 1 otherwise.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createModel } from "../../ball-flight/flight.js";
import * as S from "../smash.js";
import { parseQuery, pageView } from "../view.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, "..", "..");
const REPO = join(SITE, "..");
const readJson = (p) => JSON.parse(readFileSync(p, "utf8"));
const json = {};
for (const n of ["model", "presets", "ideals", "windows", "camera"]) json[n] = readJson(join(SITE, "ball-flight", "data", n + ".json"));
const sm = S.createSmash(createModel(json), readJson(join(HERE, "..", "data", "smash.json")));
const fx = readJson(join(HERE, "parity_fixture.json"));
const pub = readJson(join(REPO, "analysis", "011-smash-factor", "results", "published.json"));

const failures = [];
const stats = {};
function stat(cat, dev) {
  const s = (stats[cat] ||= { checks: 0, maxDev: 0 });
  s.checks++;
  if (dev > s.maxDev) s.maxDev = dev;
}
function near(cat, where, got, want, tol, rel = false) {
  if (typeof got !== "number") {
    stat(cat, 0);
    failures.push(`[${cat}] ${where}: got ${got}, expected ${want}`);
    return;
  }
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

// Arithmetic fields compare absolute at 1e-9; flight fields relative at 1e-7.
const ABS_FIELDS = new Set(["smash", "ball_speed_mph", "ball_gain_mph", "lost_pct", "lab_pct", "lost_mph", "offset_mm"]);
function deepNear(cat, where, got, want) {
  if (Array.isArray(want)) {
    if (!Array.isArray(got) || got.length !== want.length) {
      same(cat, `${where} length`, got && got.length, want.length);
      return;
    }
    want.forEach((w, i) => deepNear(cat, `${where}[${i}]`, got[i], w));
    return;
  }
  if (want !== null && typeof want === "object") {
    same(cat, `${where} keys`, Object.keys(got || {}).sort(), Object.keys(want).sort());
    for (const [k, v] of Object.entries(want)) {
      if (typeof v === "number") {
        // carry_gain_yd: a difference of two ~200 yd carries, so 1e-7 of the carry, absolute
        if (k === "carry_gain_yd") near(cat, `${where}.${k}`, got[k], v, 1e-7 * 400);
        else if (ABS_FIELDS.has(k)) near(cat, `${where}.${k}`, got[k], v, 1e-9);
        else near(cat, `${where}.${k}`, got[k], v, 1e-7, true);
      } else deepNear(cat, `${where}.${k}`, got && got[k], v);
    }
    return;
  }
  same(cat, where, got, want);
}

// constants
const C = fx.constants;
same("constants", "clubs", [...S.CLUBS], C.clubs);
same("constants", "groups", [...S.GROUPS], C.groups);
deepNear("constants", "rungs", S.RUNGS, C.rungs);
deepNear("constants", "tour_smash", S.TOUR_SMASH, C.tour_smash);
same("constants", "limits", [S.CLUB_SPEED_MPH, S.SMASH_INPUT, S.SMASH_WARN_ABOVE, S.ROBOT_CENTER_MPH, S.ROBOT_CLUB_SPEED_MPH,
  S.CT_LIMIT_US, S.CT_TOLERANCE_US, S.COR_LIMIT, S.COR_TOLERANCE, S.MPH_TO_MS],
[C.club_speed_mph, C.smash_input, C.smash_warn_above, C.robot_center_mph, C.robot_club_speed_mph, C.ct_limit_us,
  C.ct_tolerance_us, C.cor_limit, C.cor_tolerance, C.mph_to_ms]);
for (const [k, want] of Object.entries(fx.ladders)) {
  const [club, g] = k.split("|");
  deepNear("ladder", `ladder(${club}, ${g})`, attempt("ladder", k, () => S.ladder(club, g)), want);
}

for (const r of fx.price) {
  const a = r.args;
  const w = `price(${JSON.stringify(a)})`;
  const g = attempt("price", w, () => sm.price(a.club, a.club_speed, a.ball_speed, a.group));
  if (g) deepNear("price", w, g, r.result);
}

for (const r of fx.shot) {
  const a = r.args;
  const w = `shot(${JSON.stringify(a)})`;
  const g = attempt("shot", w, () => sm.shot(a.club, a.club_speed, a.smash));
  if (g) deepNear("shot", w, g, r.result);
}

deepNear("strike_losses", "strike_losses()", sm.strikeLosses(), fx.strike_losses);

const call = { smash_factor: S.smashFactor, ball_speed: S.ballSpeed, ladder: S.ladder, shot: sm.shot, price: sm.price };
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
for (const bad of [true, NaN, Infinity, "94", null]) {
  stat("errors", 0);
  try {
    S.smashFactor(bad, 133);
    failures.push(`[errors] smashFactor(${String(bad)}, 133): expected ValueError`);
  } catch (err) {
    if (err.name !== "ValueError") failures.push(`[errors] smashFactor(${String(bad)}, 133): threw ${err.name}`);
  }
}

// page texts: view.js against published.json
const views = [["default", pub.default], ...Object.entries(pub.scenarios)];
for (const [id, entry] of views) {
  const g = attempt("published", id, () => pageView(sm, parseQuery(entry.url)));
  if (!g) continue;
  for (const k of Object.keys(entry.view)) {
    const want = entry.view[k];
    if (typeof want === "number" && !Number.isInteger(want)) near("published", `${id} ${k}`, g[k], want, 1e-7, true);
    else if (want && typeof want === "object") deepNear("published", `${id} ${k}`, g[k], want);
    else same("published", `${id} ${k}`, g[k], want);
  }
  same("published", `${id} keys`, Object.keys(g).sort(), Object.keys(entry.view).sort());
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
