// Parity check for tool 015: the page's JS (makeputt.js, view.js) against the Python
// (analysis/015-make-putt/makeputt.py, export.py).
//
//   node site/make-putt/tests/parity.mjs
//
// Replays tests/parity_fixture.json with the tolerances in CONTRACT.md decision 7: 1e-9 absolute on p1 (a
// fraction) and on fitted sa; 1e-7 on percents; 1e-6 ft on half_ft. Booleans, strings and nulls match exactly.
// Also checks the constants, that bad inputs throw ValueError, that no call changes a constant, and that view.js
// prints exactly the texts in analysis/015-make-putt/results/published.json for the default screen and every
// browser scenario, plus the fixture's extra states. Exit code 0 when everything passes, 1 otherwise.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as M from "../makeputt.js";
import { parseQuery, pageView, toQuery } from "../view.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, "..", "..", "..");
const readJson = (p) => JSON.parse(readFileSync(p, "utf8"));
const fx = readJson(join(HERE, "parity_fixture.json"));
const pub = readJson(join(REPO, "analysis", "015-make-putt", "results", "published.json"));

const TOL_FRAC = 1e-9; // p1, sa
const TOL_PCT = 1e-7; // percents and points
const TOL_FT = 1e-6; // half_ft
const PCT_KEYS = new Set(["tour_pct", "hcp_pct", "modeled_pct", "rms_pts"]);
const tolOf = (cat) => (field) => (cat === "half" ? TOL_FT : cat === "gap" || PCT_KEYS.has(field) ? TOL_PCT : TOL_FRAC);

const failures = [];
const stats = {};
function stat(cat, dev) {
  const s = (stats[cat] ||= { checks: 0, maxDev: 0 });
  s.checks++;
  if (dev > s.maxDev) s.maxDev = dev;
}
function deepNear(cat, where, got, want, tol, field = "") {
  if (Array.isArray(want)) {
    if (!Array.isArray(got) || got.length !== want.length) {
      stat(cat, 0);
      failures.push(`[${cat}] ${where}: length ${got && got.length}, expected ${want.length}`);
      return;
    }
    want.forEach((w, i) => deepNear(cat, `${where}[${i}]`, got[i], w, tol, field));
    return;
  }
  if (want !== null && typeof want === "object") {
    const gk = JSON.stringify(Object.keys(got || {}).sort()), wk = JSON.stringify(Object.keys(want).sort());
    stat(cat, 0);
    if (gk !== wk) failures.push(`[${cat}] ${where} keys: got ${gk}, expected ${wk}`);
    for (const [k, v] of Object.entries(want)) deepNear(cat, `${where}.${k}`, got && got[k], v, tol, k);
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
    if (!(dev <= tol(field))) failures.push(`[${cat}] ${where}: got ${got}, expected ${want}, deviation ${dev}`);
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
  R_IN: M.R_IN, T_YD: M.T_YD, H_YD: M.H_YD, SD: M.SD, SA_TOUR: M.SA_TOUR, HCPS: [...M.HCPS], S6_BANDS: plain(M.S6_BANDS),
  S6: plain(M.S6), S2: plain(M.S2), S3: plain(M.S3), S11: plain(M.S11), BAND_STEPS: M.BAND_STEPS,
  LENGTH_FT: [...M.LENGTH_FT], HCP_INPUT: [...M.HCP_INPUT], HCP_MODEL: [...M.HCP_MODEL], SS_BAND: [...M.SS_BAND], SS_PAST_20: plain(M.SS_PAST_20), AMATEUR_FT: [...M.AMATEUR_FT],
  SA_BOUNDS: [...M.SA_BOUNDS], DEFAULT_FT: M.DEFAULT_FT, DEFAULT_HCP: M.DEFAULT_HCP,
};
deepNear("constants", "constants", mine, fx.constants, () => 0);

for (const r of fx.p1) {
  const a = r.args;
  const w = `p1(${a.ft}, ${a.sa_deg}, ${a.sd})`;
  const g = attempt("p1", w, () => M.p1(a.ft, a.sa_deg, a.sd));
  if (g !== undefined) deepNear("p1", w, g, r.result, tolOf("p1"));
}
for (const r of fx.make) {
  const w = `make(${r.args.ft}, ${r.args.hcp})`;
  const g = attempt("make", w, () => M.make(r.args.ft, r.args.hcp));
  if (g !== undefined) deepNear("make", w, g, r.result, tolOf("make"));
}
const f = attempt("fit", "fit()", () => M.fit());
if (f !== undefined) deepNear("fit", "fit()", f, fx.fit, tolOf("fit"));
for (const r of fx.half) {
  const w = `half_ft(${r.args.hcp})`;
  const g = attempt("half", w, () => M.halfFt(r.args.hcp));
  if (g !== undefined) deepNear("half", w, g, r.result, tolOf("half"));
}
for (const r of fx.gap) {
  const a = r.args;
  const w = `guess_gap(${a.guess}, ${a.ft}, ${a.hcp})`;
  const g = attempt("gap", w, () => M.guessGap(a.guess, a.ft, a.hcp));
  if (g !== undefined) deepNear("gap", w, g, r.result, tolOf("gap"));
}
// sa_for on every handicap the fixture covers, against make()'s sa_deg
for (const r of fx.make) {
  if (r.result.sa_deg === null) continue;
  const g = attempt("sa_for", `sa_for(${r.args.hcp})`, () => M.saFor(r.args.hcp));
  if (g !== undefined) deepNear("sa_for", `sa_for(${r.args.hcp})`, g, r.result.sa_deg, () => TOL_FRAC);
}

const call = { make: M.make, sa_for: M.saFor, half_ft: M.halfFt, guess_gap: M.guessGap, p1: M.p1, band_mean: M.bandMean };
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
for (const bad of [NaN, Infinity, -Infinity, true, "8", null, undefined]) {
  stat("errors", 0);
  try {
    M.make(bad, 15);
    failures.push(`[errors] make(${String(bad)}, 15): expected ValueError`);
  } catch (err) {
    if (err.name !== "ValueError") failures.push(`[errors] make(${String(bad)}, 15): threw ${err.name}`);
  }
}

// constants stay put after a caller edits a result
const before = JSON.stringify([M.S2, M.S3, M.S6, M.S11, M.S6_BANDS, M.HCPS]);
const ff = M.fit();
ff[0].sa_deg = 99;
ff[0].bands[0].s6_pct = 0;
const mm = M.make(8, 12);
mm.s6[0].values[0][1] = 0;
mm.s2[0].pct = 0;
stat("constants", 0);
if (JSON.stringify([M.S2, M.S3, M.S6, M.S11, M.S6_BANDS, M.HCPS]) !== before) failures.push("[constants] changed after a call");
if (M.fit()[0].bands[0].s6_pct !== 69 || M.make(8, 12).s6[0].values[0][1] !== 32) failures.push("[constants] a result edit leaked");

// page texts: view.js against published.json and the fixture's extra states
const views = [["default", pub.default], ...Object.entries(pub.scenarios), ...fx.views.map((x) => [`extra ?${x.url}`, x])];
for (const [id, entry] of views) {
  const g = attempt("published", id, () => pageView(parseQuery(entry.url)));
  if (g !== undefined) deepNear("published", id, g, entry.view, tolOf("published"));
}

// URL states never print NaN, Infinity, undefined or a blank label; the share link drops g and survives a round trip
const odd = ["d=abc&h=wood", "d=1.99", "d=40.01&m=1", "d=2&h=0&g=100", "d=40&h=36&v=1", "d=Infinity&h=NaN&g=1e2",
  "d=5.5&h=21&g=50", "d=&h=&m=&v=&g=", "d=7.25&h=20&m=1&g=12.5", "h=8&v=1", "h=11&g=0"];
for (const q of odd) {
  const st = attempt("url states", q, () => parseQuery(q));
  if (st === undefined) continue;
  const g = attempt("url states", q, () => pageView(st));
  stat("url states", 0);
  if (g === undefined) continue;
  const text = JSON.stringify(g);
  if (/NaN|Infinity|undefined/.test(text)) failures.push(`[url states] ${q}: prints a code value`);
  if (!g.ans_label || !g.readout) failures.push(`[url states] ${q}: blank label`);
  const share = toQuery(st);
  if (/(^|&)g=/.test(share)) failures.push(`[url states] ${q}: share link writes the guess`);
  const again = attempt("url states", `${q} round trip`, () => pageView(parseQuery(share)));
  if (again !== undefined) {
    const strip = (v) => JSON.stringify({ ...v, guess_text: "", drill: v.drill.filter(([k]) => k !== "The gap") });
    if (strip(again) !== strip(g)) failures.push(`[url states] ${q}: changes after a round trip through the share link`);
  }
}

let maxAll = 0;
for (const [cat, s] of Object.entries(stats)) {
  if (s.maxDev > maxAll) maxAll = s.maxDev;
  console.log(`${cat.padEnd(16)} ${String(s.checks).padStart(6)} checks  max deviation ${s.maxDev.toExponential(2)}`);
}
if (failures.length) {
  console.log(`\nFAIL: ${failures.length} mismatches`);
  for (const x of failures.slice(0, 40)) console.log("  " + x);
  process.exit(1);
}
console.log(`\nparity OK (max deviation ${maxAll.toExponential(2)})`);
