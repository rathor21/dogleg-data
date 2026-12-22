// Parity check for tool 018: the page's JS (elevation.js, view.js) against the Python
// (analysis/018-uphill-yardage/elevation.py, export.py).
//
//   node site/uphill-yardage/tests/parity.mjs
//
// Replays tests/parity_fixture.json with the tolerance in CONTRACT.md decision 4: 1e-9 relative (1e-9 yd absolute
// near zero) on every carry, change, margin, plays-like and peak value; clubs, flags and texts equal. Also checks
// that carryTo(h = 0) matches flight.js's own carry, that bad inputs throw ValueError, that no call changes a
// constant, and that view.js prints exactly the texts in analysis/018-uphill-yardage/results/published.json for the
// default screen and every browser scenario, plus the fixture's extra states. Exit 0 when everything passes, 1 otherwise.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createModel } from "../../ball-flight/flight.js";
import * as M from "../elevation.js";
import { parseQuery, pageView, toQuery, THUMBS } from "../view.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, "..", "..");
const REPO = join(SITE, "..");
const readJson = (p) => JSON.parse(readFileSync(p, "utf8"));
const fx = readJson(join(HERE, "parity_fixture.json"));
const pub = readJson(join(REPO, "analysis", "018-uphill-yardage", "results", "published.json"));
const json = {};
for (const n of ["model", "presets", "ideals", "windows", "camera"]) json[n] = readJson(join(SITE, "ball-flight", "data", `${n}.json`));
const model = createModel(json);
const E = M.createElevation(model, readJson(join(SITE, "uphill-yardage", "data", "launch.json")));

const REL = 1e-9;
const ABS = 1e-9;
const failures = [];
const stats = {};
function stat(cat, dev) {
  const s = (stats[cat] ||= { checks: 0, maxDev: 0 });
  s.checks++;
  if (dev > s.maxDev) s.maxDev = dev;
}
function deepNear(cat, where, got, want, exact = false) {
  if (Array.isArray(want)) {
    if (!Array.isArray(got) || got.length !== want.length) {
      stat(cat, 0);
      failures.push(`[${cat}] ${where}: length ${got && got.length}, expected ${want.length}`);
      return;
    }
    want.forEach((w, i) => deepNear(cat, `${where}[${i}]`, got[i], w, exact));
    return;
  }
  if (want !== null && typeof want === "object") {
    const gk = JSON.stringify(Object.keys(got || {}).sort()), wk = JSON.stringify(Object.keys(want).sort());
    stat(cat, 0);
    if (gk !== wk) failures.push(`[${cat}] ${where} keys: got ${gk}, expected ${wk}`);
    for (const [k, v] of Object.entries(want)) deepNear(cat, `${where}.${k}`, got && got[k], v, exact);
    return;
  }
  if (typeof want === "number") {
    if (typeof got !== "number") {
      stat(cat, 0);
      failures.push(`[${cat}] ${where}: got ${got}, expected ${want}`);
      return;
    }
    const absDev = Math.abs(got - want);
    const dev = exact ? absDev : Math.abs(want) < 1 ? absDev : absDev / Math.abs(want);
    stat(cat, dev);
    const ok = exact ? got === want : absDev <= ABS || dev <= REL;
    if (!ok) failures.push(`[${cat}] ${where}: got ${got}, expected ${want}, deviation ${dev}`);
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

// the model
for (const r of fx.carry) {
  const a = r.args;
  const w = `carry_to(${a.club}, ${a.player}, ${a.h_yd})`;
  const g = attempt("carry", w, () => E.carryTo(a.club, a.player, a.h_yd));
  if (g !== undefined) deepNear("carry", w, g, r.result);
}
for (const r of fx.peak) {
  const w = `peak_yd(${r.args.club}, ${r.args.player})`;
  const g = attempt("peak", w, () => E.peakYd(r.args.club, r.args.player));
  if (g !== undefined) deepNear("peak", w, g, r.result);
}
for (const r of fx.shot) {
  const a = r.args;
  const w = `shot(${a.d_yd}, ${a.h_yd}, ${a.player})`;
  const g = attempt("shot", w, () => E.shot(a.d_yd, a.h_yd, a.player));
  if (g !== undefined) deepNear("shot", w, g, r.result);
}
for (const r of fx.table) {
  const w = `table(${r.args.player})`;
  const g = attempt("table", w, () => E.table(r.args.player));
  if (g !== undefined) deepNear("table", w, g, r.result);
}
// R2 on the JS side: the ported step lands where flight.js's own simulate() does
for (const p of M.PLAYERS) {
  for (const c of M.clubs(p)) {
    const l = readJson(join(SITE, "uphill-yardage", "data", "launch.json")).launch[p][c];
    const f = model.simulate(l.ball_speed_mph, l.launch_deg, l.launch_dir_deg, l.spin_rpm, l.spin_axis_deg);
    deepNear("flight.js carry", `${c} ${p}`, E.carryTo(c, p, 0), f.carry);
  }
}

const textFn = { dist_text: M.distText, change_text: M.changeText, height_text: M.heightText, round_half_up: M.roundHalfUp };
for (const r of [...fx.text, ...fx.round]) {
  const w = `${r.fn}(${r.args.join(", ")})`;
  const g = attempt("text", w, () => textFn[r.fn](...r.args));
  if (g !== undefined) deepNear("text", w, g, r.result, true);
}

const call = { shot: E.shot, carry_to: E.carryTo, change_yd: E.changeYd, peak_yd: E.peakYd, table: E.table, clubs: M.clubs, ...textFn };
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
  for (const args of [[bad, 0, "pga"], [150, bad, "pga"]]) {
    stat("errors", 0);
    try {
      E.shot(...args);
      failures.push(`[errors] shot(${args.map(String).join(", ")}): expected ValueError`);
    } catch (err) {
      if (err.name !== "ValueError") failures.push(`[errors] shot(${args.map(String).join(", ")}): threw ${err.name}`);
    }
  }
}

// constants: the contract's values, and unchanged after a caller edits a result
deepNear("constants", "constants", {
  PLAYERS: [...M.PLAYERS], D_YD: [...M.D_YD], H_FT: [...M.H_FT], D_M: [...M.D_M], H_M: [...M.H_M],
  TABLE_H_YD: [...M.TABLE_H_YD], TABLE_H_M: [...M.TABLE_H_M],
}, {
  PLAYERS: ["pga", "lpga", "amateur"], D_YD: pub.constants.D_YD, H_FT: pub.constants.H_FT, D_M: pub.constants.D_M,
  H_M: pub.constants.H_M, TABLE_H_YD: pub.constants.TABLE_H_YD, TABLE_H_M: pub.constants.TABLE_H_M,
}, true);
const thumbs = readFileSync(join(REPO, "analysis", "018-uphill-yardage", "results", "thumbs.csv"), "utf8").trim().split("\n").slice(1);
thumbs.forEach((line, i) => {
  const per = line.slice(line.lastIndexOf(",") + 1);
  deepNear("constants", `thumbs row ${i}`, THUMBS[i].per_yd, per === "" ? null : Number(per));
});
const snap = () => JSON.stringify([M.PLAYERS, M.D_BOX_YD, M.H_BOX_YD, M.TABLE_H_YD, M.TABLE_H_M, M.CLUB_NAMES, THUMBS, model.data.model.flight]);
const before = snap();
for (const p of M.PLAYERS) {
  const r = E.shot(150, 10, p);
  for (const k of Object.keys(r)) delete r[k];
  const t = E.table(p);
  t.forEach((row) => row.changes.fill(0));
}
stat("constants", 0);
if (snap() !== before) failures.push("[constants] changed after a call");
deepNear("constants", "carry after edits", E.carryTo("7i", "pga", 0), fx.carry.find((r) => r.args.club === "7i" && r.args.player === "pga" && r.args.h_yd === 0).result);

// page texts: view.js against published.json and the fixture's extra states
const views = [["default", pub.default], ...Object.entries(pub.scenarios), ...fx.views.map((x) => [`extra ?${x.url}`, x])];
for (const [id, entry] of views) {
  const g = attempt("published", id, () => pageView(E, parseQuery(entry.url)));
  if (g !== undefined) deepNear("published", id, g, entry.view, true);
}

// URL states never print NaN, Infinity, undefined or a blank label; the share link survives a round trip
const odd = ["d=abc&h=wood", "d=49.4", "d=300.6", "m=1&d=275.4", "m=1&d=44.5&h=-30.4", "d=Infinity&h=NaN&p=1e1", "d=&h=&p=&m=",
  "h=-0.4", "h=100&p=lpga", "d=300&h=-100&p=pga", "m=1&d=275&h=30&p=amateur", "d=1e2&h=+30", "p=lpga&p=pga"];
for (const q of odd) {
  const st = attempt("url states", q, () => parseQuery(q));
  if (st === undefined) continue;
  const g = attempt("url states", q, () => pageView(E, st));
  stat("url states", 0);
  if (g === undefined) continue;
  const text = JSON.stringify(g);
  if (/NaN|Infinity|undefined|null yd|null m/.test(text.replace(/"(club|ref_club)":null/g, ""))) failures.push(`[url states] ${q}: prints a code value`);
  if (!g.ans_label || !g.big || !g.change_line || !g.club_line) failures.push(`[url states] ${q}: blank label`);
  const again = attempt("url states", `${q} round trip`, () => pageView(E, parseQuery(toQuery(st))));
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
