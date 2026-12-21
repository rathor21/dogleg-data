// Parity check for tool 009: the page's model (shots.js) against the Python (shots.py).
//
//   node site/shots-received/tests/parity.mjs
//
// Replays tests/parity_fixture.json (written by analysis/009-shots-received/export.py), with the
// tolerances in CONTRACT.md "JS port and parity": integers and labels equal, floats within 1e-9.
// Also checks that bad inputs throw ValueError, and that the allowances table prerendered in
// index.html prints exactly the rows in analysis/009-shots-received/results/published.json.
// Exit code 0 when everything passes, 1 otherwise.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as m from "../shots.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, "..", "..", "..");
const readJson = (p) => JSON.parse(readFileSync(p, "utf8"));
const fx = readJson(join(HERE, "parity_fixture.json"));
const pub = readJson(join(REPO, "analysis", "009-shots-received", "results", "published.json"));
const html = readFileSync(join(HERE, "..", "index.html"), "utf8");

const failures = [];
let checks = 0;
let maxDev = 0;
const TOL = 1e-9;

function near(where, got, want) {
  checks++;
  const dev = Math.abs(got - want);
  if (!(dev <= TOL)) failures.push(`${where}: got ${got}, expected ${want}, deviation ${dev}`);
  else maxDev = Math.max(maxDev, dev);
}
function same(where, got, want) {
  checks++;
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g !== w) failures.push(`${where}: got ${g}, expected ${w}`);
}
function attempt(where, fn) {
  try {
    return fn();
  } catch (e) {
    checks++;
    failures.push(`${where}: threw ${e && e.message}`);
    return null;
  }
}

for (const r of fx.course_handicap) {
  const w = `course_handicap(${r.index}, ${r.rating}, ${r.slope}, ${r.par}, ${r.holes})`;
  const ch = attempt(w, () => m.courseHandicap(r.index, r.rating, r.slope, r.par, r.holes));
  if (ch !== null) near(w, ch, r.course_handicap);
  const b = attempt(w + " breakdown", () => m.breakdown(r.index, r.rating, r.slope, r.par, r.holes));
  if (b) for (const k of ["base", "slope_part", "rating_part", "course_handicap"]) near(`${w} ${k}`, b[k], r.breakdown[k]);
}

for (const r of fx.playing_handicap) {
  const w = `playing_handicap(${r.course_handicap}, ${r.allowance})`;
  const g = attempt(w, () => m.playingHandicap(r.course_handicap, r.allowance));
  if (g !== null) same(w, g, r.playing_handicap);
}

for (const r of fx.allocate) {
  const w = `allocate(${r.playing_handicap}, [${r.stroke_indexes}])`;
  const si = [...r.stroke_indexes];
  const g = attempt(w, () => m.allocate(r.playing_handicap, si));
  if (g !== null) same(w, g, r.strokes);
  same(`${w} input unchanged`, si, r.stroke_indexes);
}

for (const r of fx.match_strokes) {
  const w = `match_strokes(${r.ph_a}, ${r.ph_b})`;
  const g = attempt(w, () => m.matchStrokes(r.ph_a, r.ph_b));
  if (g !== null) same(w, g, { a: r.a, b: r.b });
}

for (const r of fx.net_scores) {
  const w = `net_scores(${r.course_handicap}, ${r.pars.length} holes)`;
  const g = attempt(w, () => m.netScores(r.course_handicap, r.pars, r.stroke_indexes));
  if (g !== null) same(w, g.map((x) => ({ net_double_bogey: x.net_double_bogey, net_par: x.net_par, par: x.par, strokes: x.strokes })), r.rows.map((x) => ({ net_double_bogey: x.net_double_bogey, net_par: x.net_par, par: x.par, strokes: x.strokes })));
}

// Constants the page prints.
const sorted = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)));
same("FORMATS", sorted(m.FORMATS), sorted(pub.constants.formats));
same("STANDARD_SLOPE", m.STANDARD_SLOPE, pub.constants.standard_slope);
same("SMALL_FIELD_ALLOWANCE", m.SMALL_FIELD_ALLOWANCE, pub.constants.small_field_allowance);
same("INDEX_RANGE", m.INDEX_RANGE, pub.constants.index_range);
same("SLOPE_RANGE", m.SLOPE_RANGE, pub.constants.slope_input_range);

// The prerendered allowances table equals published.json.
const block = html.match(/<!-- allowances:start[\s\S]*?<!-- allowances:end -->/);
checks++;
if (!block) failures.push("index.html: no allowances block");
else {
  const rows = [...block[0].matchAll(/<tr data-f="([a-z_]+)"><th scope="row">([^<]+)<\/th><td class="num">([^<]+)<\/td><\/tr>/g)].map((x) => ({ format: x[1], label: x[2], pct: x[3] }));
  const want = pub.constants.allowance_rows.map((r) => ({ format: r.format, label: r.label.charAt(0).toUpperCase() + r.label.slice(1), pct: r.pct + "%" }));
  same("allowances table rows", rows, want);
}

const bad = [
  () => m.courseHandicap(54.1, 73.1, 132, 72),
  () => m.courseHandicap(-10.1, 73.1, 132, 72),
  () => m.courseHandicap(NaN, 73.1, 132, 72),
  () => m.courseHandicap(true, 73.1, 132, 72),
  () => m.courseHandicap(15.0, 73.1, 132, 72, 12),
  () => m.courseHandicap(15.0, 73.1, 54, 72),
  () => m.courseHandicap(15.0, 73.1, 156, 72),
  () => m.courseHandicap(15.0, 73.1, 132.5, 72),
  () => m.courseHandicap(15.0, 85.1, 132, 72),
  () => m.courseHandicap(15.0, 49.9, 132, 72),
  () => m.courseHandicap(15.0, 36.0, 132, 72, 9),
  () => m.courseHandicap(15.0, 73.1, 132, 53),
  () => m.courseHandicap(15.0, 73.1, 132, 81),
  () => m.courseHandicap(15.0, 36.0, 132, 41, 9),
  () => m.breakdown(15.0, 73.1, 200, 72),
  () => m.allowance("foursomes"),
  () => m.playingHandicap(18.6, 0.0),
  () => m.playingHandicap(18.6, 1.01),
  () => m.playingHandicap(18.6, Infinity),
  () => m.playingHandicap(18.6, true),
  () => m.allocate(5, Array.from({ length: 17 }, (_, k) => k + 1)),
  () => m.allocate(5, Array(18).fill(1)),
  () => m.allocate(5, Array.from({ length: 18 }, (_, k) => k)),
  () => m.allocate(5, Array.from({ length: 18 }, (_, k) => k + 2)),
  () => m.allocate(5, [1, 2, 3, 4, 5, 6, 7, 8, 19]),
  () => m.netScores(10.0, Array(17).fill(4), Array.from({ length: 18 }, (_, k) => k + 1)),
  () => m.netScores(10.0, [7, ...Array(17).fill(4)], Array.from({ length: 18 }, (_, k) => k + 1)),
  () => m.netScores(10.0, [2, ...Array(17).fill(4)], Array.from({ length: 18 }, (_, k) => k + 1)),
];
bad.forEach((fn, i) => {
  checks++;
  try {
    fn();
    failures.push(`bad input ${i}: did not throw`);
  } catch (e) {
    if (!(e instanceof m.ValueError)) failures.push(`bad input ${i}: threw ${e && e.name}, expected ValueError`);
  }
});

console.log(`shots-received parity: ${checks} checks, ${failures.length} failures; max float deviation ${maxDev.toExponential(2)}`);
if (failures.length) {
  for (const f of failures.slice(0, 40)) console.log("  " + f);
  process.exit(1);
}
