// Parity check for tool 017: the page's JS (startline.js, view.js) against the Python
// (analysis/017-putt-start-line/startline.py, export.py).
//
//   node site/putt-start-line/tests/parity.mjs
//
// Replays tests/parity_fixture.json with the tolerances in CONTRACT.md decision 6: 1e-9 relative on start, tol, p,
// offset_m and w_m (and every other number); 1e-12 m absolute on miss_m. Texts, booleans and nulls match exactly.
// Also checks the constants, that bad inputs throw ValueError, that no call changes a constant, and that view.js
// prints exactly the texts in analysis/017-putt-start-line/results/published.json for the default screen and every
// browser scenario, plus the fixture's extra states. Exit code 0 when everything passes, 1 otherwise.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as M from "../startline.js";
import { parseQuery, pageView, toQuery } from "../view.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, "..", "..", "..");
const readJson = (p) => JSON.parse(readFileSync(p, "utf8"));
const fx = readJson(join(HERE, "parity_fixture.json"));
const pub = readJson(join(REPO, "analysis", "017-putt-start-line", "results", "published.json"));

const REL = 1e-9;
const ABS_MISS = 1e-12;
const tolOf = (field) => (field === "miss_m" ? ["abs", ABS_MISS] : ["rel", REL]);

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
  WF: M.WF, WF_RANGE: [...M.WF_RANGE], IMPACT_DEG_PER_MM: M.IMPACT_DEG_PER_MM, RH: M.RH, VC: M.VC, VS: M.VS, FT: M.FT,
  IN: M.IN, SPEEDS: plain(M.SPEEDS), PRESETS: plain(M.PRESETS), LEN_M: [...M.LEN_M], URL_M: [...M.URL_M],
  LEN_FT: [...M.LEN_FT], FACE: [...M.FACE], PATH: [...M.PATH], SD: [...M.SD], DEFAULT_FT: M.DEFAULT_FT,
  DEFAULT_M: M.DEFAULT_M, DEFAULT_PRESET: M.DEFAULT_PRESET, DEFAULT_SPEED: M.DEFAULT_SPEED,
  LADDER_M: [...M.LADDER_M], LADDER_FT: [...M.LADDER_FT], S3_TOL: plain(M.S3_TOL),
};
deepNear("constants", "constants", mine, fx.constants, () => ["abs", 0]);

for (const r of fx.make) {
  const a = r.args;
  const w = `make(${a.d}, ${a.face}, ${a.path}, ${a.sd}, ${a.speed})`;
  const g = attempt("make", w, () => M.make(a.d, a.face, a.path, a.sd, a.speed));
  if (g !== undefined) deepNear("make", w, g, r.result, tolOf);
}
for (const r of fx.tol) {
  const w = `tol_deg(${r.args.d}, ${r.args.speed})`;
  const g = attempt("tol", w, () => M.tolDeg(r.args.d, r.args.speed));
  if (g !== undefined) deepNear("tol", w, g, r.result, tolOf);
}
const textFn = { deg_text: M.degText, pct_text: M.pctText, miss_text: M.missText, round_half_up: M.roundHalfUp };
for (const r of fx.text) {
  const w = `${r.fn}(${r.args.join(", ")})`;
  const g = attempt("text", w, () => textFn[r.fn](...r.args));
  if (g !== undefined) deepNear("text", w, g, r.result, () => ["abs", 0]);
}

const call = { make: M.make, tol_deg: M.tolDeg, half_width_m: M.halfWidthM, p_make: M.pMake, start_deg: M.startDeg, ...textFn };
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
for (const bad of [NaN, Infinity, -Infinity, true, "3", null, undefined]) {
  for (const args of [[bad, 0, 0, 0.87], [3, bad, 0, 0.87], [3, 0, bad, 0.87], [3, 0, 0, bad]]) {
    stat("errors", 0);
    try {
      M.make(...args);
      failures.push(`[errors] make(${args.map(String).join(", ")}): expected ValueError`);
    } catch (err) {
      if (err.name !== "ValueError") failures.push(`[errors] make(${args.map(String).join(", ")}): threw ${err.name}`);
    }
  }
}

// constants stay put after a caller edits a result
const snap = () => JSON.stringify([M.WF_RANGE, M.SPEEDS, M.PRESETS, M.LEN_M, M.URL_M, M.LEN_FT, M.FACE, M.PATH, M.SD, M.LADDER_M, M.LADDER_FT, M.S3_TOL]);
const before = snap();
for (const d of [0.5, 3, 6.1]) {
  for (const s of ["dying", "firm"]) {
    const r = M.make(d, 1, -2, 0.87, s);
    for (const k of Object.keys(r)) delete r[k];
  }
}
stat("constants", 0);
if (snap() !== before) failures.push("[constants] changed after a call");

// page texts: view.js against published.json and the fixture's extra states
const views = [["default", pub.default], ...Object.entries(pub.scenarios), ...fx.views.map((x) => [`extra ?${x.url}`, x])];
for (const [id, entry] of views) {
  const g = attempt("published", id, () => pageView(parseQuery(entry.url)));
  if (g !== undefined) deepNear("published", id, g, entry.view, tolOf);
}

// URL states never print NaN, Infinity, undefined or a blank label; the share link survives a round trip
const odd = ["d=abc&f=wood", "d=1.9", "d=20.4", "d=6.05&m=1", "m=1&d=0.45", "d=Infinity&f=NaN&p=1e1", "d=&f=&p=&c=&sd=&v=&m=",
  "f=-0.04&p=0.04", "f=3&p=5&sd=0.2&d=20", "f=-3&p=-5&sd=2&d=2&v=dying", "c=hcp10&sd=0.195", "m=1&d=5.95&f=2.95&p=-4.95",
  "d=7&f=0.2&p=-1&c=elite&v=dying&m=1"];
for (const q of odd) {
  const st = attempt("url states", q, () => parseQuery(q));
  if (st === undefined) continue;
  const g = attempt("url states", q, () => pageView(st));
  stat("url states", 0);
  if (g === undefined) continue;
  const text = JSON.stringify(g);
  if (/NaN|Infinity|undefined/.test(text)) failures.push(`[url states] ${q}: prints a code value`);
  if (!g.ans_label || !g.start_text || !g.chance_text) failures.push(`[url states] ${q}: blank label`);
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
