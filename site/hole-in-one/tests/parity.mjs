// Parity check for tool 016: the page's JS (ace.js, view.js) against the Python
// (analysis/016-hole-in-one/ace.py, export.py).
//
//   node site/hole-in-one/tests/parity.mjs
//
// Replays tests/parity_fixture.json with the tolerances in CONTRACT.md decision 9: 1e-9 relative on p and n,
// 1e-9 ft absolute on proximity, 1e-12 m2 on the area. Other numbers (rings, rounding, years) match to 1e-9
// relative. Booleans, strings and nulls match exactly. Also checks the constants, that bad inputs throw
// ValueError, that no call changes a constant, and that view.js prints exactly the texts in
// analysis/016-hole-in-one/results/published.json for the default screen and every browser scenario, plus the
// fixture's extra states. Exit code 0 when everything passes, 1 otherwise.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as M from "../ace.js";
import { parseQuery, pageView, toQuery } from "../view.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, "..", "..", "..");
const readJson = (p) => JSON.parse(readFileSync(p, "utf8"));
const fx = readJson(join(HERE, "parity_fixture.json"));
const pub = readJson(join(REPO, "analysis", "016-hole-in-one", "results", "published.json"));

const REL = 1e-9; // p, n and every other ratio-type number, relative
const ABS_FT = 1e-9; // proximity, ft
const ABS_AREA = 1e-12; // area, m2
const FT_KEYS = new Set(["tour_ft", "hcp_ft", "ft", "hcp", "tour", "pattern_ft"]);
// [kind, tol]: "abs" or "rel"
const tolOf = (cat) => (field) => {
  if (cat === "area") return ["abs", ABS_AREA];
  if (FT_KEYS.has(field)) return ["abs", ABS_FT];
  if (field === "area_ft2") return ["abs", ABS_AREA / (M.FT * M.FT)];
  return ["rel", REL];
};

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
    const [kind, t] = tol(field);
    const dev = kind === "rel" ? (want === 0 ? Math.abs(got) : Math.abs(got / want - 1)) : Math.abs(got - want);
    stat(cat, dev);
    if (!(dev <= t)) failures.push(`[${cat}] ${where}: got ${got}, expected ${want}, deviation ${dev}`);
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
  VS: M.VS, VC: M.VC, RH: M.RH, FT: M.FT, S10: plain(M.S10), S10_HCPS: [...M.S10_HCPS], S10_BANDS: plain(M.S10_BANDS),
  S10_MID_YD: [...M.S10_MID_YD], S7: plain(M.S7), S7_MID_YD: [...M.S7_MID_YD], CLAIMS: plain(M.CLAIMS), COUNTS: plain(M.COUNTS),
  YD_INPUT: [...M.YD_INPUT], YD_MODEL: [...M.YD_MODEL], HCP_INPUT: [...M.HCP_INPUT], HCP_MODEL: [...M.HCP_MODEL],
  STIMP: [...M.STIMP], PAR3S: [...M.PAR3S], DEFAULT_YD: M.DEFAULT_YD, DEFAULT_HCP: M.DEFAULT_HCP,
  DEFAULT_STIMP: M.DEFAULT_STIMP, LADDER_YD: [...M.LADDER_YD],
};
deepNear("constants", "constants", mine, fx.constants, () => ["abs", 0]);

for (const r of fx.make) {
  const a = r.args;
  const w = `make(${a.yd}, ${a.hcp}, ${a.stimp})`;
  const g = attempt("make", w, () => M.make(a.yd, a.hcp, a.stimp));
  if (g !== undefined) deepNear("make", w, g, r.result, tolOf("make"));
}
for (const r of fx.area) {
  const w = `catch_area_m2(${r.args.stimp})`;
  const g = attempt("area", w, () => M.catchAreaM2(r.args.stimp));
  if (g !== undefined) deepNear("area", w, g, r.result, tolOf("area"));
}
for (const r of fx.ring) {
  const w = `ring_ft(${r.args.mean_ft}, ${r.args.q})`;
  const g = attempt("ring", w, () => M.ringFt(r.args.mean_ft, r.args.q));
  if (g !== undefined) deepNear("ring", w, g, r.result, () => ["rel", REL]);
}
for (const r of fx.round3) {
  const w = `round3(${r.args.n})`;
  const g = attempt("round3", w, () => M.round3(r.args.n));
  if (g !== undefined) deepNear("round3", w, g, r.result, () => ["abs", 1e-9]);
}
for (const r of fx.odds_text) {
  const w = `odds_text(${r.args.n})`;
  const g = attempt("odds_text", w, () => M.oddsText(r.args.n));
  if (g !== undefined) deepNear("odds_text", w, g, r.result, () => ["abs", 0]);
}
for (const r of fx.years) {
  const w = `years(${r.args.n}, ${r.args.par3s})`;
  const g = attempt("years", w, () => M.years(r.args.n, r.args.par3s));
  if (g !== undefined) deepNear("years", w, g, r.result, () => ["rel", REL]);
}
for (const r of fx.prox) {
  const w = `prox(${r.args.yd}, ${r.args.hcp})`;
  const g = attempt("prox", w, () => ({ hcp: M.proxHcp(r.args.yd, r.args.hcp), tour: M.proxTour(r.args.yd) }));
  if (g !== undefined) deepNear("prox", w, g, r.result, tolOf("prox"));
}

const call = { make: M.make, prox_hcp: M.proxHcp, prox_tour: M.proxTour, p_ace: M.pAce, sigma_ft: M.sigmaFt, ring_ft: M.ringFt,
  years: M.years, round3: M.round3, rmax_m: M.rmaxM, catch_area_m2: M.catchAreaM2 };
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
for (const bad of [NaN, Infinity, -Infinity, true, "150", null, undefined]) {
  stat("errors", 0);
  try {
    M.make(bad, 15);
    failures.push(`[errors] make(${String(bad)}, 15): expected ValueError`);
  } catch (err) {
    if (err.name !== "ValueError") failures.push(`[errors] make(${String(bad)}, 15): threw ${err.name}`);
  }
}

// constants stay put after a caller edits a result
const before = JSON.stringify([M.S7, M.S10, M.S10_BANDS, M.S10_HCPS, M.CLAIMS, M.COUNTS, M.LADDER_YD]);
for (const [y, h] of [[150, 15], [200, 3], [240, 30]]) {
  const r = M.make(y, h);
  for (const b of [...r.s7, ...r.s10]) {
    if (b.values) b.values.forEach((p) => { p[1] = 0; });
    for (const k of Object.keys(b)) delete b[k];
  }
}
stat("constants", 0);
if (JSON.stringify([M.S7, M.S10, M.S10_BANDS, M.S10_HCPS, M.CLAIMS, M.COUNTS, M.LADDER_YD]) !== before) failures.push("[constants] changed after a call");
if (M.make(150, 15).s10[0].values[0][1] !== 57) failures.push("[constants] a result edit leaked");

// page texts: view.js against published.json and the fixture's extra states
const views = [["default", pub.default], ...Object.entries(pub.scenarios), ...fx.views.map((x) => [`extra ?${x.url}`, x])];
for (const [id, entry] of views) {
  const g = attempt("published", id, () => pageView(parseQuery(entry.url)));
  if (g !== undefined) deepNear("published", id, g, entry.view, tolOf("published"));
}

// URL states never print NaN, Infinity, undefined or a blank label; the share link survives a round trip
const odd = ["y=abc&h=wood", "y=49.9", "y=300.1&m=1", "y=50&h=0&s=8&n=1", "y=300&h=36&s=13&n=500", "y=Infinity&h=NaN&s=1e1",
  "y=&h=&s=&n=&m=", "y=165&h=10&m=1", "y=225.5&h=25&n=60", "h=8&n=7", "h=11&s=12.5&n=2.5", "y=100&h=26&m=1"];
for (const q of odd) {
  const st = attempt("url states", q, () => parseQuery(q));
  if (st === undefined) continue;
  const g = attempt("url states", q, () => pageView(st));
  stat("url states", 0);
  if (g === undefined) continue;
  const text = JSON.stringify(g);
  if (/NaN|Infinity|undefined/.test(text)) failures.push(`[url states] ${q}: prints a code value`);
  if (!g.ans_label || !g.chart_readout || !g.tighter) failures.push(`[url states] ${q}: blank label`);
  const again = attempt("url states", `${q} round trip`, () => pageView(parseQuery(toQuery(st))));
  if (again !== undefined && JSON.stringify(again) !== text) failures.push(`[url states] ${q}: changes after a round trip through the share link`);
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
