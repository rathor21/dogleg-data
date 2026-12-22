// Parity check for tool 021: the page's JS (speed.js, table.js, view.js) against the Python
// (analysis/021-swing-speed/speed.py, export.py).
//
//   node site/swing-speed/tests/parity.mjs
//
// Replays tests/parity_fixture.json: every number to 1e-9 absolute (CONTRACT.md "JS port and parity"); every text,
// flag and key equal. Also checks that bad inputs throw ValueError, that no call changes a constant, that the share
// link survives a round trip, that results/speed_table.csv, ladder.csv and strokes.csv hold the JS tables, and that
// view.js prints exactly the texts in results/published.json for the default screen and every browser scenario.
// Exit 0 when everything passes, 1 otherwise.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as M from "../speed.js";
import { TABLE } from "../table.js";
import { pageView } from "../view.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, "..", "..", "..");
const RESULTS = join(REPO, "analysis", "021-swing-speed", "results");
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

// the model, the answer, the conversions and the URL
for (const r of fx.model) call("model", `model(${r.args.club_mph})`, () => M.model(r.args.club_mph), r.result);
for (const r of fx.answer) {
  const { speed, gain, smash, kind, units } = r.args;
  call("answer", `answer(${speed}, ${gain}, ${smash}, ${kind}, ${units})`, () => M.answer(speed, gain, smash, kind, units), r.result);
}
const conv = { ball_from_club: M.ballFromClub, club_from_ball: M.clubFromBall };
for (const r of fx.convert) call("convert", `${r.fn}(${r.args.join(", ")})`, () => conv[r.fn](...r.args), r.result);
for (const r of fx.url) call("url", `state_from_url(${JSON.stringify(r.args.qs)})`, () => M.stateFromUrl(r.args.qs), r.result);
for (const r of fx.links) call("url", `share link of ${JSON.stringify(r.args.qs)}`, () => M.urlFromState(M.stateFromUrl(r.args.qs)), r.result);
for (const r of fx.views) call("views", `page view of ${JSON.stringify(r.args.qs)}`, () => pageView(M.stateFromUrl(r.args.qs)), r.result);

// bad inputs
const errFn = { model: M.model, ball_from_club: M.ballFromClub, club_from_ball: M.clubFromBall, answer: M.answer, round_half_up: M.roundHalfUp };
const bad = [...fx.errors];
for (const x of [NaN, Infinity, -Infinity, true, "94", null, undefined, 94.5]) {
  bad.push({ fn: "model", args: [x] }, { fn: "answer", args: [x, 5] }, { fn: "answer", args: [94, x] }, { fn: "club_from_ball", args: [x, 1.44] });
  if (x !== undefined) bad.push({ fn: "answer", args: [94, 5, x] }); // undefined takes the default smash, as Python's omitted argument does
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
const snap = () => JSON.stringify([M.LADDER, M.STROKES_PER_YD_HOLE, M.GAIN_PRESETS, TABLE, M.SPEED_MPH, M.SMASH_RANGE]);
const before = snap();
for (const q of ["", "k=ball&v=133", "v=112&u=m"]) {
  const st = M.stateFromUrl(q);
  const v = pageView(st);
  v.ladder[0].club = 0;
  v.strip.now[0] = "x";
  M.model(100).carry_yd = 0;
  M.answer(94, 5).total_now = 0;
}
stat("constants", 0);
if (snap() !== before) failures.push("[constants] changed after a call");
deepNear("constants", "model(100) after an edit", M.model(100).carry_yd > 200, true);

// results/: the JS tables match the CSV rows
function csvRows(name) {
  const lines = readFileSync(join(RESULTS, name), "utf8").trim().split(/\r?\n/);
  const split = (l) => [...l.matchAll(/("([^"]*)"|[^,]*)(,|$)/g)].slice(0, -1).map((m) => (m[2] !== undefined ? m[2] : m[1]));
  const head = split(lines[0]);
  return lines.slice(1).map((l) => Object.fromEntries(split(l).map((c, i) => [head[i], c])));
}
const tbl = csvRows("speed_table.csv");
deepNear("results", "speed_table rows", tbl.length, TABLE.length);
for (const r of tbl) deepNear("results", `speed_table ${r.club_mph}`, M.model(Number(r.club_mph)), { carry_yd: Number(r.carry_yd), total_yd: Number(r.total_yd) });
deepNear("results", "ladder.csv", csvRows("ladder.csv").map((r) => [r.key, r.label, Number(r.club_mph), Number(r.ball_mph), r.source]), M.LADDER.map((r) => [...r]));
for (const r of csvRows("strokes.csv")) {
  deepNear("results", `strokes ${r.kind}`, [M.STROKES_PER_YD_HOLE[r.kind], M.DRIVES_PER_ROUND, M.STROKES_PER_YD_HOLE[r.kind] * M.DRIVES_PER_ROUND], [Number(r.per_yd_hole), Number(r.drives), Number(r.per_yd_round)]);
}

// page texts: view.js against published.json
for (const [id, entry] of [["default", pub.default], ...Object.entries(pub.scenarios)]) {
  call("published", id, () => pageView(M.stateFromUrl(entry.url)), entry.view);
}

// odd URL states never print NaN, Infinity, undefined or a blank, and survive the share link
const odd = ["k=ball&v=181&s=1.52&g=15&u=m", "k=ball&v=98&s=1.30", "v=125&g=15&u=m", "v=75&g=1", "k=ball&v=107", "v=&g=&s=&u=&k="];
for (const q of odd) {
  const st = attempt("url states", q, () => M.stateFromUrl(q));
  if (st === undefined) continue;
  const g = attempt("url states", q, () => pageView(st));
  stat("url states", 0);
  if (g === undefined) continue;
  const text = JSON.stringify(g);
  if (/NaN|Infinity|undefined|null/.test(text)) failures.push(`[url states] ${q}: prints a code value`);
  if (!g.headline || g.strip.now.some((x) => !x) || g.strip.after.some((x) => !x)) failures.push(`[url states] ${q}: blank text`);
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
