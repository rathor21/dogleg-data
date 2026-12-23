// Parity check for tool 020: the page's JS (relief.js, view.js) against the Python (analysis/020-drop-options/relief.py,
// export.py).
//
//   node site/drop-options/tests/parity.mjs
//
// Replays tests/parity_fixture.json: every number to 1e-9 absolute (CONTRACT.md "JS port and parity"); every text,
// flag and key equal. Also checks that bad inputs throw ValueError, that no call changes a constant, that the share
// link survives a round trip, that results/tour_table.csv and tier_scale.csv hold the JS tables, and that view.js
// prints exactly the texts in results/published.json for the default screen and every browser scenario.
// Exit 0 when everything passes, 1 otherwise.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as M from "../relief.js";
import { pageView } from "../view.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, "..", "..", "..");
const RESULTS = join(REPO, "analysis", "020-drop-options", "results");
const readJson = (p) => JSON.parse(readFileSync(p, "utf8"));
const fx = readJson(join(HERE, "parity_fixture.json"));
const pub = readJson(join(RESULTS, "published.json"));

const ABS = 1e-9;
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
    if (!(dev <= ABS)) failures.push(`[${cat}] ${where}: got ${got}, expected ${want}, deviation ${dev}`);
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
const call = (cat, where, fn, want) => {
  const g = attempt(cat, where, fn);
  if (g !== undefined) deepNear(cat, where, g, want);
};

// the model
for (const r of fx.tour_strokes) {
  const { yd, lie } = r.args;
  call("tour_strokes", `tour_strokes(${yd}, ${lie})`, () => M.tourStrokes(yd, lie), r.result);
  call("tour_strokes", `tee_fallback(${yd}, ${lie})`, () => M.teeFallback(yd, lie), r.tee_fallback);
}
for (const r of [...fx.strokes, ...fx.strokes_by_handicap]) {
  const { yd, lie, baseline } = r.args;
  call("strokes", `strokes(${yd}, ${lie}, ${baseline})`, () => M.strokes(yd, lie, baseline), r.result);
}
const rankArgs = (a) => [a.situation, a.e5, a.baseline, a.ref_yd, a.spots];
const pick = (rows) => rows.map((x) => ({ id: x.id, strokes_text: x.strokes_text, total_text: x.total_text, tied: x.tied, tee_fallback: x.tee_fallback, strokes: x.strokes, total: x.total }));
fx.rank.forEach((r, i) => call("rank", `rank #${i} ${JSON.stringify(r.args)}`, () => pick(M.rank(...rankArgs(r.args))), r.result));
fx.headline.forEach((r, i) => call("headline", `headline #${i} ${JSON.stringify(r.args)}`, () => M.headline(M.rank(...rankArgs(r.args))), r.result));
const unit = { yd_to_m: M.ydToM, m_to_yd: M.mToYd };
for (const r of fx.metres) call("metres", `${r.fn}(${r.args[0]})`, () => unit[r.fn](...r.args), r.result);
for (const r of fx.url) call("url", `state_from_url(${JSON.stringify(r.args.qs)})`, () => M.stateFromUrl(r.args.qs), r.result);
for (const r of fx.links) call("url", `share link of ${JSON.stringify(r.args.qs)}`, () => M.urlFromState(M.stateFromUrl(r.args.qs)), r.result);

// bad inputs
const errFn = { tour_strokes: M.tourStrokes, strokes: M.strokes, options: M.options, yd_to_m: M.ydToM, m_to_yd: M.mToYd, rank: M.rank, round_half_up: M.roundHalfUp };
const bad = [...fx.errors];
for (const x of [NaN, Infinity, -Infinity, true, "150", null, undefined, 150.5]) {
  bad.push({ fn: "tour_strokes", args: [x, "fairway"] }, { fn: "yd_to_m", args: [x] }, { fn: "m_to_yd", args: [x] }, { fn: "strokes", args: [150, "rough", x] });
}
for (const e of bad) {
  let threw = null;
  try {
    errFn[e.fn](...e.args);
  } catch (err) {
    threw = err;
  }
  stat("errors", 0);
  if (!threw || threw.name !== "ValueError") failures.push(`[errors] ${e.fn}(${JSON.stringify(e.args)}): expected ValueError, got ${threw ? threw.name : "no error"}`);
}

// constants: unchanged after the calls above and after a caller edits a result
const snap = () => JSON.stringify([M.PRESETS, M.TOUR_TABLE, M.TIER_SCALE, M.NAMES, M.SITUATIONS, M.LIES, M.BASELINES]);
const before = snap();
for (const s of M.SITUATIONS) {
  const st = M.stateFromUrl(`s=${s}`);
  st.spots.sd[0] = 9;
  const rows = M.rank(s, true, 15, M.PRESETS[s].ref, M.presetSpots(s));
  rows.forEach((r) => (r.id = "x"));
  M.options(s, true)[0].penalty = 99;
  M.presetSpots(s).sd[0] = 1;
}
stat("constants", 0);
if (snap() !== before) failures.push("[constants] changed after a call");
deepNear("constants", "red options", M.options("red").map((o) => o.penalty), [1, 1, 1]);

// results/: the JS tables match the CSV rows
function csvRows(name) {
  const lines = readFileSync(join(RESULTS, name), "utf8").trim().split(/\r?\n/);
  const split = (l) => [...l.matchAll(/("([^"]*)"|[^,]*)(,|$)/g)].slice(0, -1).map((m) => (m[2] !== undefined ? m[2] : m[1]));
  const head = split(lines[0]);
  return lines.slice(1).map((l) => Object.fromEntries(split(l).map((c, i) => [head[i], c])));
}
for (const r of csvRows("tour_table.csv")) {
  for (const lie of M.LIES) {
    if (r[lie] === "") continue;
    deepNear("results", `tour_table ${r.yd} ${lie}`, M.tourStrokes(Number(r.yd), lie), Number(r[lie]));
  }
}
for (const r of csvRows("tier_scale.csv")) {
  deepNear("results", `tier_scale ${r.baseline}`, [M.TIER_SCALE[Number(r.baseline)], M.TOUR_TO_SCRATCH], [Number(r.scale), Number(r.offset)]);
}
for (const r of csvRows("scale_by_handicap.csv")) {
  const h = Number(r.handicap);
  deepNear("results", `scale_by_handicap ${h}`, [M.tierScale(h), M.baselineBasis(h)], [Number(r.scale), r.basis]);
}
deepNear("results", "options.csv", csvRows("options.csv").map((r) => [r.situation, r.id, r.rule, Number(r.penalty)]),
  M.SITUATIONS.flatMap((s) => M.options(s, true).map((o) => [s, o.id, o.rule, o.penalty])));

// page texts: view.js against published.json
for (const [id, entry] of [["default", pub.default], ...Object.entries(pub.scenarios)]) {
  call("published", id, () => pageView(M.stateFromUrl(entry.url)), entry.view);
}

// odd URL states never print NaN, Infinity, undefined or a blank, and survive the share link
const odd = ["s=lost&e=1&r=600&e5=10-sand", "s=bunker&r=600", "s=bunker&sd=10-tee", "r=600&h=25&u=m", "r=10&sd=10-tee&u=m", "s=unplayable&r=599&line=600-recovery", "s=&h=&u=&r=&sd=&line=&lateral="];
for (const q of odd) {
  const st = attempt("url states", q, () => M.stateFromUrl(q));
  if (st === undefined) continue;
  const g = attempt("url states", q, () => pageView(st));
  stat("url states", 0);
  if (g === undefined) continue;
  const text = JSON.stringify(g);
  if (/NaN|Infinity|undefined|null/.test(text)) failures.push(`[url states] ${q}: prints a code value`);
  if (!g.headline || !g.gap || g.rows.some((r) => !r.total_text || !r.dist_text)) failures.push(`[url states] ${q}: blank text`);
  const again = attempt("url states", `${q} round trip`, () => pageView(M.stateFromUrl(M.urlFromState(st))));
  if (again !== undefined && JSON.stringify(again) !== text) failures.push(`[url states] ${q}: changes after a round trip through the share link`);
}

let maxAll = 0;
for (const [cat, s] of Object.entries(stats)) {
  if (s.maxDev > maxAll) maxAll = s.maxDev;
  console.log(`${cat.padEnd(12)} ${String(s.checks).padStart(6)} checks  max deviation ${s.maxDev.toExponential(2)}`);
}
if (failures.length) {
  console.log(`\nFAIL: ${failures.length} mismatches`);
  for (const x of failures.slice(0, 40)) console.log("  " + x);
  process.exit(1);
}
console.log(`\nparity OK (max deviation ${maxAll.toExponential(2)})`);
