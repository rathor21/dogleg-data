// Parity check for tool 022: the page's JS (shuffler.js, view.js) against the Python
// (analysis/022-practice-shuffler/shuffler.py, export.py).
//
//   node site/practice-shuffler/tests/parity.mjs
//
// Replays tests/parity_fixture.json: every list, number, text and key equal. Also checks that bad inputs throw
// ValueError, that no call changes a constant, that the share link survives a round trip, that the CSV files in
// results/ hold the JS values, and that view.js prints the texts in results/published.json for the default screen and
// every browser scenario. Exit 0 when everything passes, 1 otherwise.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as M from "../shuffler.js";
import { pageView } from "../view.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const RESULTS = join(HERE, "..", "..", "..", "analysis", "022-practice-shuffler", "results");
const readJson = (p) => JSON.parse(readFileSync(p, "utf8"));
const fx = readJson(join(HERE, "parity_fixture.json"));
const pub = readJson(join(RESULTS, "published.json"));

const failures = [];
const stats = {};
// JSON text with object keys sorted, so two values match only when every list, number, text and key does
const canon = (v) => JSON.stringify(v, (_, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
function same(cat, where, fn, want) {
  stats[cat] = (stats[cat] || 0) + 1;
  let got;
  try {
    got = canon(fn());
  } catch (e) {
    failures.push(`[${cat}] ${where}: threw ${e.message}`);
    return;
  }
  const w = canon(want);
  if (got === w) return;
  let i = 0;
  while (got !== undefined && got[i] === w[i]) i++;
  failures.push(`[${cat}] ${where}: got ...${String(got).slice(Math.max(0, i - 40), i + 40)}, expected ...${w.slice(Math.max(0, i - 40), i + 40)}`);
}
const sess = (a) => M.session(a.balls, a.clubs, a.targets, a.level, a.order, a.seed);

const constants = () => canon([M.CLUBS, M.TARGETS, M.TARGET_LABEL, M.DEFAULT_CLUBS, M.RESEARCH, M.BALL_PRESETS, M.LEVELS, M.ORDERS]);
const before = constants();

for (const r of fx.session) same("session", JSON.stringify(r.args), () => sess(r.args), r.result);
for (const r of fx.scorecard) same("scorecard", JSON.stringify(r.args), () => M.scorecard(sess(r.args.session), r.args.results), r.result);
for (const r of fx.next_shot) same("next_shot", JSON.stringify(r.args), () => M.nextShot(sess(r.args.session), r.args.results), r.result);
for (const r of fx.runs) same("runs", JSON.stringify(r.args), () => M.runs(sess(r.args.session)), r.result);
for (const r of fx.url) same("url", JSON.stringify(r.args.qs).slice(0, 80), () => M.stateFromUrl(r.args.qs), r.result);
for (const r of fx.links) {
  same("links", JSON.stringify(r.args.qs).slice(0, 80), () => M.urlFromState(M.stateFromUrl(r.args.qs)), r.result);
  same("links", `round trip of ${r.result.slice(0, 80)}`, () => M.stateFromUrl(r.result), M.stateFromUrl(r.args.qs));
}
for (const r of fx.views) same("views", r.args.qs.slice(0, 80), () => pageView(M.stateFromUrl(r.args.qs)), r.result);
for (const [id, e] of [["default", pub.default], ...Object.entries(pub.scenarios)]) same("published", id, () => pageView(M.stateFromUrl(e.url)), e.view);

function throws(where, fn) {
  stats.errors = (stats.errors || 0) + 1;
  try {
    fn();
  } catch (e) {
    if (e.name !== "ValueError") failures.push(`[errors] ${where}: threw ${e.name}, expected ValueError`);
    return;
  }
  failures.push(`[errors] ${where}: no error`);
}
for (const a of fx.errors) throws(JSON.stringify(a), () => sess(a));
for (const x of [NaN, Infinity, undefined, null, [], {}]) throws(`balls ${x}`, () => M.session(x, ["driver"], 1, "mid", "mixed", 1));
const ten = M.session(10, ["driver", "7i"], 1, "mid", "blocked", 1);
for (const r of ["x", "H", "hm m", "h".repeat(11), null, 3]) {
  throws(`scorecard ${r}`, () => M.scorecard(ten, r));
  throws(`nextShot ${r}`, () => M.nextShot(ten, r));
}
for (const fn of [M.maxRun, M.defaultOrder]) throws("level pro", () => fn("pro"));

const edited = M.stateFromUrl("");
edited.clubs.push("x");
M.session(50, [...M.DEFAULT_CLUBS], 2, "mid", "mixed", 3)[0][0] = "x";
same("constants", "after every call", () => JSON.parse(constants()), JSON.parse(before));
same("constants", "default clubs after an edit", () => M.stateFromUrl("").clubs, ["driver", "7i", "pw", "pitch"]);

const csv = (name) => {
  const [head, ...rows] = readFileSync(join(RESULTS, name), "utf8").trim().split("\n").map((l) => l.replace(/"([^"]*)"/g, (_, s) => s.replace(/,/g, ";")).split(","));
  return rows.map((r) => Object.fromEntries(r.map((c, i) => [head[i], c])));
};
for (const r of csv("research.csv")) {
  const v = M.RESEARCH[r.key];
  same("results", `research ${r.key}`, () => [v.smd, v.low, v.high, v.source], [Number(r.smd), Number(r.low), Number(r.high), r.source]);
}
same("results", "rules", () => M.LEVELS.map((l) => [l, String(M.maxRun(l)), M.defaultOrder(l), String(M.GOOD_SHOT_PCT)]), csv("rules.csv").map((r) => [r.level, r.max_run, r.default_order, r.good_shot_pct]));
same("results", "presets", () => M.BALL_PRESETS.map(String), csv("presets.csv").map((r) => r.balls));

// the figures typed into index.html are the ones in results/
const html = readFileSync(join(HERE, "..", "index.html"), "utf8").replace(/<!-- prerender:start -->[\s\S]*<!-- prerender:end -->/, "");
const has = (what, text) => same("static", what, () => html.includes(text), true);
for (const r of csv("research.csv")) {
  has(`research ${r.key}`, `<span class="res-n">${r.smd}</span> <span class="srcs">(<a class="sref" href="#${r.source.toLowerCase()}">${r.source}</a>)</span><span class="res-r">${r.low} to ${r.high}</span>`);
  if (r.studies) has(`people ${r.key}`, r.key === "applied" ? `${r.studies} of those studies` : `${r.studies} studies, ${Number(r.people).toLocaleString("en-US")} people`);
}
const golf = Object.fromEntries(csv("golf.csv").map((r) => [r.key, r.value]));
has("golf trials", `<span class="res-n">${golf.golf_trials}</span> trials`);
has("random putting", `random at <span class="nw">${golf.putting_72h_random} cm</span>`);
has("blocked putting", `blocked at <span class="nw">${golf.putting_72h_blocked} cm</span>`);
for (const r of csv("rules.csv")) has(`rule ${r.level}`, `<tr data-level="${r.level}"><th scope="row">${r.level[0].toUpperCase()}${r.level.slice(1)}</th><td class="num">${r.max_run}</td><td>${r.default_order[0].toUpperCase()}${r.default_order.slice(1)}</td>`);
has("good shots", `${csv("rules.csv")[0].good_shot_pct}% good shots`);
for (const r of csv("presets.csv")) has(`preset ${r.balls}`, `data-b="${r.balls}"`);

for (const [cat, n] of Object.entries(stats)) console.log(`${cat.padEnd(10)} ${String(n).padStart(5)} checks`);
if (failures.length) {
  console.log(`\nFAIL: ${failures.length} mismatches`);
  for (const f of failures.slice(0, 30)) console.log("  " + f);
  process.exit(1);
}
console.log("\nparity OK (every list, number, text and key equal)");
