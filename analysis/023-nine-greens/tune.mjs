// The runs behind the arrow rule and the scale of levels. Nothing on the page reads this; NOTES.md quotes it.
//
//   node analysis/023-nine-greens/tune.mjs count     rules for the count, on random putts and on the daily first putts
//   node analysis/023-nine-greens/tune.mjs levels    totals for six simulated players, by rule and mode
//
// Every putt is at the pace Practice teaches: the dot reads the length plus the rise, a foot for each inch.
// The rule was picked on the five courses in PICKED_ON. The other four are the test. Fixed seeds. About a minute each.
import { readFileSync } from "node:fs";
import { FT, GIMME_FT, IN, STIMP, breakIn, countRead, decodeNine, dotSpeed, height, onGreen, playsLikeFt, roll, slope, solve } from "../../site/nine-greens/greens.js";

const read = (name) => JSON.parse(readFileSync(new URL(`../../site/nine-greens/data/${name}.json`, import.meta.url), "utf8"));
const { days } = read("days"), nines = {};
const nine = async (name) => (nines[name] ??= await decodeNine(read(name)));
const names = (mode) => [...new Set(days.map((d) => d[mode]))].sort();
const PICKED_ON = ["bethpage-black", "harding-park", "quarry", "torrey-pines-south", "whistling-straits"];
const RULES = {
  "1.5 in (before)": () => 1.5,
  "1, 1.5, 2.5 (shipped)": (ft) => (ft < 7.95 ? 1 : ft < 14.5 ? 1.5 : 2.5),
  "1, 1.5, 2": (ft) => (ft < 7.95 ? 1 : ft < 14.5 ? 1.5 : 2),
  "1, 2, 3": (ft) => (ft < 7.95 ? 1 : ft < 14.5 ? 2 : 3),
  "shipped, +0.5 downhill": (ft, rise) => (ft < 7.95 ? 1 : ft < 14.5 ? 1.5 : 2.5) + (rise <= -2 ? 0.5 : 0),
};

let seed = 1;
function random() {
  seed = (seed + 0x6D2B79F5) >>> 0;
  let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const normal = () => Math.sqrt(-2 * Math.log(random() + 1e-12)) * Math.cos(2 * Math.PI * random());

function facts(h, ball, cup, stimp) {
  const dx = cup[0] - ball[0], dy = cup[1] - ball[1], d = Math.hypot(dx, dy), rise = (height(h, ...cup) - height(h, ...ball)) / IN;
  return { d, ft: d / FT, rise, line: Math.atan2(dy, dx), dot: Math.max(1, playsLikeFt(d / FT, rise, stimp)), count: countRead(h, ball, cup).count };
}
const hit = (h, ball, cup, stimp, angle, dot) => roll(h, ball, [dotSpeed(dot, stimp) * Math.cos(angle), dotSpeed(dot, stimp) * Math.sin(angle)], cup, stimp);

// ---------------------------------------------------------------- the count

function edge(green, x, y) {
  let best = Infinity;
  green.forEach(([x1, y1], i) => {
    const [x2, y2] = green[(i + 1) % green.length], dx = x2 - x1, dy = y2 - y1, q = dx * dx + dy * dy;
    const t = q ? Math.min(Math.max(((x - x1) * dx + (y - y1) * dy) / q, 0), 1) : 0;
    best = Math.min(best, Math.hypot(x - x1 - t * dx, y - y1 - t * dy));
  });
  return best;
}
const steepest = (h, points) => Math.max(...points.map((p) => 100 * Math.hypot(...slope(h, ...p))));

/** A ball and a cup by the spec's rules for a first putt, or null. */
function randomPutt(h, lo, hi) {
  const span = (i) => { const v = h.green.map((p) => p[i]), a = Math.min(...v); return a + random() * (Math.max(...v) - a); };
  const cup = [span(0), span(1)];
  if (!onGreen(h, ...cup) || edge(h.green, ...cup) < 3.5) return null;
  const ring = [0.3, 0.6, 0.9].flatMap((r) => Array.from({ length: 16 }, (_, k) => [cup[0] + r * Math.cos(k * Math.PI / 8), cup[1] + r * Math.sin(k * Math.PI / 8)]));
  if (steepest(h, [cup, ...ring]) > 3.1) return null;
  const d = (lo + random() * (hi - lo)) * FT, a = random() * 2 * Math.PI, ball = [cup[0] + d * Math.cos(a), cup[1] + d * Math.sin(a)];
  if (!onGreen(h, ...ball) || edge(h.green, ...ball) < 1.5) return null;
  const n = Math.ceil(d / 0.25), line = Array.from({ length: n + 1 }, (_, i) => [ball[0] + (cup[0] - ball[0]) * i / n, ball[1] + (cup[1] - ball[1]) * i / n]);
  return steepest(h, line) > 6 ? null : [ball, cup];
}

function holedBy(h, ball, cup) {
  const f = facts(h, ball, cup, 10);
  return Object.values(RULES).map((rule) => Number(hit(h, ball, cup, 10, f.line + Math.atan(f.count * rule(f.ft, f.rise) * IN / f.d), f.dot).holed));
}
const add = (a, b) => b.map((v, i) => v + (a[i] ?? 0));

async function count(each = 500) {
  const BANDS = [[3, 7.95], [7.95, 14.5], [14.5, 24], [24, 37]], courses = names("regular").filter((n) => !n.startsWith("mix")), table = {};
  for (const [set, mine] of [["picked on", true], ["test", false]]) {
    const pool = courses.filter((n) => PICKED_ON.includes(n.replace(/-(front|back)$/, "")) === mine);
    for (const [lo, hi] of BANDS) {
      let holed = [];
      for (let n = 0; n < each;) {
        const h = (await nine(pool[Math.floor(random() * pool.length)])).holes[Math.floor(random() * 9)], spot = randomPutt(h, lo, hi);
        if (!spot) continue;
        holed = add(holed, holedBy(h, ...spot));
        n++;
      }
      Object.keys(RULES).forEach((r, i) => { (table[r] ??= {})[`${set}, ${Math.round(lo)} to ${Math.round(hi)} ft`] = Math.round(100 * holed[i] / each); });
    }
  }
  let daily = [], tries = 0;
  for (const name of names("regular")) for (const h of (await nine(name)).holes) { daily = add(daily, holedBy(h, h.putts.regular.ball, h.putts.regular.hole)); tries++; }
  Object.keys(RULES).forEach((r, i) => { table[r][`daily, of ${tries}`] = daily[i]; });
  console.log(`Holed of 100, ${each} random putts a cell, then the daily first putts`);
  for (const [rule, row] of Object.entries(table)) console.log(`${rule.padEnd(24)} ${Object.entries(row).map(([k, v]) => `${k}: ${v}`).join(" | ")}`);
}

// ---------------------------------------------------------------- the levels

// The read, and how far the thumb strays at release, in CSS pixels. Our guesses: no real thumb was measured.
const PLAYERS = [["ignores break", 3], ["counts", 6], ["counts", 3], ["counts", 1.5], ["reads 80% of the break", 3], ["reads 80% of the break", 1.5]];
const PULL_PX = 77, TURN = 0.6; // a phone's pull to the cup's distance, and pull.js TURN

function round(h9, mode, player, jitter, rule) {
  const stimp = STIMP[mode];
  let putts = 0;
  for (const h of h9) {
    const cup = h.putts[mode].hole;
    let ball = h.putts[mode].ball;
    for (let n = 1; ; n++) {
      const f = facts(h, ball, cup, stimp);
      let aim = 0;
      if (player === "counts") aim = f.count * rule(f.ft, f.rise);
      if (player.startsWith("reads")) { const v = solve(h, ball, cup, stimp); aim = v ? 0.8 * breakIn(ball, cup, v) : 0; }
      const x = normal() * jitter, y = f.dot / f.ft * PULL_PX + normal() * jitter;
      const r = hit(h, ball, cup, stimp, f.line + Math.atan(aim * IN / f.d) - Math.atan2(x, Math.max(5, y)) * TURN, Math.max(0.3, Math.hypot(x, y) / PULL_PX * f.ft));
      const gimme = !r.holed && mode === "regular" && Math.hypot(r.lie[0] - cup[0], r.lie[1] - cup[1]) <= GIMME_FT * FT;
      if (r.holed || gimme || n === 9) { putts += n + (gimme ? 1 : 0); break; }
      ball = r.lie;
    }
  }
  return putts;
}

async function levels() {
  for (const mode of ["regular", "major"]) for (const name of Object.keys(RULES).slice(0, 2)) for (const [player, jitter] of PLAYERS) {
    seed = 7;
    const totals = [], times = player.startsWith("reads") ? 3 : 10;
    for (const n of names(mode)) for (let i = 0; i < times; i++) totals.push(round((await nine(n)).holes, mode, player, jitter, RULES[name]));
    totals.sort((a, b) => a - b);
    const at = (q) => totals[Math.floor(q * totals.length)];
    console.log(`${mode.padEnd(8)} ${name.padEnd(22)} ${`${player}, ${jitter} px`.padEnd(32)} mean ${(totals.reduce((a, b) => a + b) / totals.length).toFixed(1)}, middle 80% ${at(0.1)} to ${at(0.9)}, ${totals.length} rounds`);
  }
}

const run = { count, levels }[process.argv[2]];
if (!run) {
  console.error("name one: count or levels");
  process.exit(2);
}
await run();
