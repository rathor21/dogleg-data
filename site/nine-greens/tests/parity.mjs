// Parity check for game 023: greens.js and view.js against analysis/023-nine-greens (greens.py, export.py).
//
//   node site/nine-greens/tests/parity.mjs
//
// Replays parity_fixture.json at 1e-9, on the course files the page loads, and checks that view.js prints the texts
// in results/published.json for every browser scenario. Exits 1 on any difference.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as G from "../greens.js";
import { byHandicap, byLength, countTable, levelTable, missLine, missSide, screen, tip } from "../view.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const json = (...p) => JSON.parse(readFileSync(join(HERE, ...p), "utf8"));
const TOLERANCE = 1e-9;
const FUNCTIONS = {
  expected_putts: G.expectedPutts, level: (mode, putts, missFt, shift, key) => G.level(mode, putts, missFt, shift, G.rulesFor("", key ?? 1)), result_line: G.resultLine, share_text: G.shareText, rank_line: G.rankLine, arrows: G.arrows,
  average_miss: G.averageMiss, sum_line: G.sumLine, famous_shift: G.famousShift, band_putts: G.bandPutts, tile: G.tile, golfer: G.golfer, famous_line: G.famousLine, share_link: G.shareLink, top_share: G.topShare,
  count_in: G.countIn, break_in: G.breakIn, side_word: G.sideWord,
  side_value: G.sideValue, plays_like_ft: G.playsLikeFt, dot_speed: G.dotSpeed, rules_for: G.rulesFor, game_rules: G.gameRules,
  grade: (...args) => { const { paceText, offIn, ...more } = G.grade(...args); return { ...more, pace_text: paceText, off_in: offIn }; }, state_from_url: G.stateFromUrl, day_entry: G.dayEntry,
};
const fixture = json("parity_fixture.json"), published = json("..", "..", "..", "analysis", "023-nine-greens", "results", "published.json");

let checks = 0, worst = 0;
const wrong = [];
function same(where, got, want) {
  if (want !== null && typeof want === "object") {
    const [a, b] = [got, want].map((v) => JSON.stringify(Object.keys(v ?? {}).sort()));
    if (a !== b) return wrong.push(`${where}: keys ${a}, expected ${b}`);
    for (const k of Object.keys(want)) same(`${where}.${k}`, got[k], want[k]);
    return;
  }
  checks++;
  if (typeof want === "number" && typeof got === "number") {
    const off = Math.abs(got - want);
    worst = Math.max(worst, off);
    if (off <= TOLERANCE) return;
  } else if (got === want) return;
  wrong.push(`${where}: got ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`);
}

for (const [name, fn] of Object.entries(FUNCTIONS)) fixture[name].forEach((r, i) => same(`${name}[${i}]`, fn(...r.args), r.result));

const nines = new Map();
async function nine(name) {
  if (!nines.has(name)) nines.set(name, await G.decodeNine(json("..", "data", `${name}.json`)));
  return nines.get(name);
}
for (const r of [...fixture.roll, ...fixture.wide, ...fixture.read]) {
  const h = (await nine(r.nine)).holes[r.hole], { ball, hole } = h.putts[r.mode], rules = G.rulesFor("", r.rules ?? 1);
  const where = `${r.nine} ${r.mode} ${r.hole + 1}, row ${rules.key}`, stimp = rules.stimp[r.mode], cup = r.cup ?? rules.cup[r.mode];
  if (r.v) {
    const { holed, end, off_green, lie } = G.roll(h, ball, r.v, hole, stimp, cup);
    same(`roll ${where}`, { holed, end, off_green, lie }, r.result);
  } else {
    same(`solve ${where}`, G.solve(h, ball, hole, stimp, cup), r.solve);
    same(`count ${where}`, G.countRead(h, ball, hole, rules), r.count_read);
  }
}

const calendar = json("..", "data", "days.json"), { launch } = published, rows = new Map(json("..", "data", "famous.json").putts.map((p) => [p.id, p]));
/** What loadGame in course.js gives: the last green of a regular nine is the day's famous putt. */
async function played(file, today, query) {
  const s = G.stateFromUrl(query, launch, today), holes = [...(await nine(file)).holes], ninth = rows.get(G.dayEntry(calendar, s.d).ninth);
  const famous = async (row) => ({ ...(await nine(`famous-${row.id}`)).holes[0], famous: row });
  if (s.m === "famous") return { holes: [await famous(rows.get(file.slice(7)))] };
  if (s.m === "regular") holes[8] = { ...(await famous(ninth)), card: holes[8].number };
  return { holes };
}
for (const [id, { query, today, screen: want }] of [...Object.entries(published.scenarios), ...published.extra.map((x) => [`?${x.query}`, x])]) {
  same(`screen ${id}`, screen({ query, launch, today, calendar, rows, nine: await played(want.file, today, query) }), want);
}
checks++;
const count = readFileSync(join(HERE, "..", "..", "..", "analysis", "023-nine-greens", "results", "count.csv"), "utf8").trim().split("\n").map((l) => l.split(","));
const countRows = count.slice(1).map((r) => Object.fromEntries(count[0].map((k, i) => [k, r[i]])));
for (const [name, table] of Object.entries({ byHandicap, byLength, levelTable, countTable: () => countTable(countRows) })) {
  try {
    if (/NaN|undefined|Infinity|null/.test(table())) wrong.push(`${name}: a code value`);
  } catch (e) {
    wrong.push(`${name}: ${e.message}`);
  }
}

// The words on a miss. The ball rolls 8 ft along x, so y is left of the line, and a putt that has to start left breaks right.
const by = (y) => [[0, 0], [1.2, y / 2], [2.5, y]], CUP = [8 * G.FT, 0], side = (y, aimIn) => missSide(by(y), [0, 0], CUP, aimIn);
same("low: past on the right, breaks right", side(-0.2, 9), "low");
same("high: past on the left, breaks right", side(0.2, 9), "high");
same("low: past on the left, breaks left", side(0.2, -9), "low");
same("no side: a straight putt", side(0.2, 1), null);
same("no side: over the hole", side(0.02, 9), null);
same("no side: short", missSide([[0, 0], [2, 0.2]], [0, 0], CUP, 9), null);
// The same misses on putts that run in every direction, from a ball away from the middle of the green. Real putts run every way.
for (let deg = 5; deg < 360; deg += 10) {
  const c = Math.cos((deg * Math.PI) / 180), s = Math.sin((deg * Math.PI) / 180), turn = ([x, y]) => [4 + x * c - y * s, -7 + x * s + y * c];
  const calls = [[-0.2, 9, "low"], [0.2, 9, "high"], [0.2, -9, "low"], [-0.2, -9, "high"], [0.02, 9, null], [0.2, 1, null]];
  for (const [y, aimIn, want] of calls) same(`turned ${deg} degrees, ${y} m left, aim ${aimIn} in`, missSide(by(y).map(turn), turn([0, 0]), turn(CUP), aimIn), want);
  same(`turned ${deg} degrees, short`, missSide([[0, 0], [2, 0.2]].map(turn), turn([0, 0]), turn(CUP), 9), null);
}
const stops = (...sides) => sides.map((s) => ({ holed: false, x: 0.5, y: s === "short" ? -0.5 : 0.5, side: s })), line = (...sides) => missLine(stops(...sides)).split(" <a")[0];
same("line: low", line("low", "low", "low", "high", "short"), "3 of your 5 missed first putts missed low. They broke more than you aimed for, so aim farther to the high side.");
same("line: high", line("high", "high", "high", null), "3 of your 4 missed first putts missed high. They broke less than you aimed for, so aim closer to the hole.");
same("line: no side leads", line("low", null, null, null, "high"), "5 of your 5 missed first putts went past or wide.");
same("line: short", line("short", "short", "short", "low"), "3 of your 4 missed first putts came up short.");
same("line: too few", line("low", "low", "low"), "");

// Sunny, 2026-12-30: working out where to aim is the game, so no help over a putt names a side or an aim.
const helps = ["regular", "major", "famous", "sudden"].flatMap((mode) => [0, 1].flatMap((k) => [true, false].flatMap((fresh) => [3, 12, 40].flatMap((ft) => [-9, 0, 9].map((riseIn) => tip({ mode, k, ft, riseIn, keys: false, fresh, famous: mode === "famous" ? [...rows.values()][0] : null }))))));
for (const text of helps) same(`no aim in "${text}"`, /\b(left|right|straight|aim|inch(es)?)\b/i.test(text), false);

console.log(`${checks} checks, largest difference ${worst.toExponential(2)}`);
if (wrong.length) {
  console.log(`FAIL: ${wrong.length} differences\n  ${wrong.slice(0, 30).join("\n  ")}`);
  process.exit(1);
}
console.log("parity OK");
