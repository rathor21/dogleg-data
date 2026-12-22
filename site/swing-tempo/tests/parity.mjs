// Parity check for tool 019: the page's JS (tempo.js, view.js) against the Python (analysis/019-swing-tempo/tempo.py,
// export.py).
//
//   node site/swing-tempo/tests/parity.mjs
//
// Replays tests/parity_fixture.json: every time to 1e-9 s absolute (CONTRACT.md "JS port and parity"); every text,
// flag, kind and key equal. Also checks that bad inputs throw ValueError, that no call changes a constant, that the
// share link survives a round trip, that data/reference.json holds the rows of results/points.csv and ratios.csv, and
// that view.js prints exactly the texts in results/published.json for the default screen and every browser scenario.
// Exit 0 when everything passes, 1 otherwise.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as M from "../tempo.js";
import { pageView } from "../view.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, "..", "..");
const REPO = join(SITE, "..");
const RESULTS = join(REPO, "analysis", "019-swing-tempo", "results");
const readJson = (p) => JSON.parse(readFileSync(p, "utf8"));
const fx = readJson(join(HERE, "parity_fixture.json"));
const pub = readJson(join(RESULTS, "published.json"));
const ref = readJson(join(SITE, "swing-tempo", "data", "reference.json"));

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
    const dev = Math.abs(got - want);
    stat(cat, dev);
    if (exact ? got !== want : !(dev <= ABS)) failures.push(`[${cat}] ${where}: got ${got}, expected ${want}, deviation ${dev}`);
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
const call = (cat, where, fn, want, exact) => {
  const g = attempt(cat, where, fn);
  if (g !== undefined) deepNear(cat, where, g, want, exact);
};

// the model
for (const r of fx.schedule) {
  const a = r.args;
  call("schedule", `schedule(${a.back_s}, ${a.down_s}, ${a.pause_s}, ${a.reps})`, () => M.schedule(a.back_s, a.down_s, a.pause_s, a.reps), r.result);
}
for (const r of fx.beat) call("beat", `beat(${r.args.down_s})`, () => M.beat(r.args.down_s), r.result);
for (const r of fx.beat_schedule) call("beat", `beat_schedule(${r.args.down_s}, ${r.args.n})`, () => M.beatSchedule(r.args.down_s, r.args.n), r.result);
for (const r of fx.locked_edit) {
  const a = r.args;
  // whole ms: the two results are exact, not near
  call("locked_edit", `locked_edit(${a.which}, ${a.value_s}, ${a.back_s}, ${a.down_s})`, () => M.lockedEdit(a.which, a.value_s, a.back_s, a.down_s), r.result, true);
}
const textFn = { time_text: M.timeText, ratio_text: M.ratioText, count_text: M.countText, round_half_up: M.roundHalfUp };
for (const r of [...fx.text, ...fx.round]) call("text", `${r.fn}(${r.args.join(", ")})`, () => textFn[r.fn](...r.args), r.result, true);
for (const r of fx.url) call("url", `state_from_url(${JSON.stringify(r.args.qs)})`, () => M.stateFromUrl(r.args.qs), r.result, true);
for (const r of fx.links) call("url", `share link of ${JSON.stringify(r.args.qs)}`, () => M.urlFromState(M.stateFromUrl(r.args.qs)), r.result, true);

// bad inputs
const errFn = {
  ratio: M.ratio, schedule: M.schedule, beat: M.beat, beat_schedule: M.beatSchedule, preset_times: M.presetTimes,
  locked_edit: M.lockedEdit, frames_to_s: M.framesToS, time_text: M.timeText, count_text: M.countText,
  round_half_up: M.roundHalfUp, period_s: M.periodS,
};
const bad = [...fx.errors];
for (const x of [NaN, Infinity, -Infinity, true, "0.8", null, undefined]) {
  bad.push({ fn: "ratio", args: [x, 0.3] }, { fn: "count_text", args: [0.8, x] }, { fn: "frames_to_s", args: [x] }, { fn: "locked_edit", args: ["back", x, 0.8, 0.3] });
}
for (const e of bad) {
  let threw = null;
  try {
    errFn[e.fn](...e.args);
  } catch (err) {
    threw = err;
  }
  stat("errors", 0);
  if (!threw || threw.name !== "ValueError") failures.push(`[errors] ${e.fn}(${e.args.map(String).join(", ")}): expected ValueError, got ${threw ? threw.name : "no error"}`);
}

// constants: the contract's values, and unchanged after the calls above and after a caller edits a result
deepNear("constants", "constants", {
  FPS: M.FPS, MODES: [...M.MODES], DEFAULT_MODE: M.DEFAULT_MODE, PRESET_KEYS: { full: [...M.PRESET_KEYS.full], putt: [...M.PRESET_KEYS.putt] },
  DEFAULT_PRESET: { ...M.DEFAULT_PRESET }, BACK_MS: [...M.BACK_MS], DOWN_MS: [...M.DOWN_MS], PAUSE_S: [...M.PAUSE_S], DEFAULT_PAUSE_S: M.DEFAULT_PAUSE_S,
}, {
  FPS: 30, MODES: ["full", "putt"], DEFAULT_MODE: "full", PRESET_KEYS: { full: ["18-6", "21-7", "24-8", "27-9", "30-10"], putt: ["sam"] },
  DEFAULT_PRESET: { full: "24-8", putt: "sam" }, BACK_MS: [400, 2000], DOWN_MS: [150, 800], PAUSE_S: [2, 10], DEFAULT_PAUSE_S: 4,
}, true);
const snap = () => JSON.stringify([M.PRESET_KEYS, M.DEFAULT_PRESET, M.BACK_MS, M.DOWN_MS, M.PAUSE_S, M.SAM_MS]);
const before = snap();
for (const k of [...M.PRESET_KEYS.full, ...M.PRESET_KEYS.putt]) {
  const t = M.presetTimes(k);
  t[0] = 9;
  const st = M.stateFromUrl(`t=${k}`);
  st.back_s = 9;
  M.schedule(...M.presetTimes(k), 4, 3).forEach((e) => (e.t = -1));
}
stat("constants", 0);
if (snap() !== before) failures.push("[constants] changed after a call");
deepNear("constants", "24-8 after edits", M.presetTimes("24-8"), [0.8, 8 / 30]);

// data/reference.json holds the CSV rows exactly
function csvRows(name) {
  const lines = readFileSync(join(RESULTS, name), "utf8").trim().split(/\r?\n/);
  const split = (l) => [...l.matchAll(/("([^"]*)"|[^,]*)(,|$)/g)].slice(0, -1).map((m) => (m[2] !== undefined ? m[2] : m[1]));
  const head = split(lines[0]);
  return lines.slice(1).map((l) => Object.fromEntries(split(l).map((c, i) => [head[i], c])));
}
const asCsv = (row, cols) => Object.fromEntries(cols.map((c) => [c, row[c] === null ? "" : typeof row[c] === "number" ? row[c] : String(row[c])]));
const fromCsv = (row, nums) => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, nums.includes(k) && v !== "" ? Number(v) : v]));
const pCols = ["id", "source", "label", "kind", "n", "back_s", "down_s", "down_lo_s", "down_hi_s", "ratio", "ratio_basis"];
deepNear("reference", "points", ref.points.map((r) => asCsv(r, pCols)), csvRows("points.csv").map((r) => fromCsv(r, ["n", "back_s", "down_s", "down_lo_s", "down_hi_s", "ratio"])), true);
const rCols = ["source", "label", "ratio", "lo", "hi", "verified"];
deepNear("reference", "ratios", ref.ratios.map((r) => asCsv(r, rCols)), csvRows("ratios.csv").map((r) => fromCsv(r, ["ratio", "lo", "hi"])), true);
for (const r of csvRows("presets.csv")) {
  const [b, d] = M.presetTimes(r.key);
  deepNear("reference", `presets.csv ${r.key}`, [b, d, M.ratio(b, d), M.beat(d).bpm], [Number(r.back_s), Number(r.down_s), Number(r.ratio), Number(r.bpm)]);
}

// page texts: view.js against published.json
for (const [id, entry] of [["default", pub.default], ...Object.entries(pub.scenarios)]) {
  call("published", id, () => pageView(M.stateFromUrl(entry.url), ref), entry.view);
}

// odd URL states never print NaN, Infinity, undefined or a blank, and survive the share link
const odd = ["b=2000&d=150", "b=400&d=800", "b=2000&d=800&p=10", "b=400&d=150&p=2&s=beat", "m=putt&b=1999&d=151", "t=30-10&l=0", "b=abc&d=-1&p=x&m=&t="];
for (const q of odd) {
  const st = attempt("url states", q, () => M.stateFromUrl(q));
  if (st === undefined) continue;
  const g = attempt("url states", q, () => pageView(st, ref));
  stat("url states", 0);
  if (g === undefined) continue;
  const text = JSON.stringify(g);
  if (/NaN|Infinity|undefined/.test(text)) failures.push(`[url states] ${q}: prints a code value`);
  if (!g.count || !g.preset_label || !g.beat_line || !g.where_line) failures.push(`[url states] ${q}: blank text`);
  const again = attempt("url states", `${q} round trip`, () => pageView(M.stateFromUrl(M.urlFromState(st)), ref));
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
