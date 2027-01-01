// The runs behind the rules, the arrow rule and the scale of levels. NOTES.md quotes them, and the page quotes the results files.
//
//   node analysis/023-nine-greens/tune.mjs count [9 | 10]   rules for the count at that green speed, on random putts and on the daily first putts
//   node analysis/023-nine-greens/tune.mjs steps            one change at a time, from the first release to the rules of today: tuning/rules.csv
//   node analysis/023-nine-greens/tune.mjs players          four simulated players, the first release and today, with their levels: tuning/players.csv
//   node analysis/023-nine-greens/tune.mjs golfers [1 | 2]  where single rounds of real golfers would land, from their one-putt and three-putt rates
//
// The count: every putt is at the pace Practice teaches, the dot at the length plus the rise. The first rule was picked on the five courses in
// PICKED_ON. The other four are the test. Fixed seeds. About a minute each.
import { writeFileSync } from "node:fs";
import { FT, IN, LENGTHS, LEVELS, RULES, countRead, dotSpeed, height, level, onGreen, onePuttPct, playsLikeFt, roll, slope, threePuttPct } from "../../site/nine-greens/greens.js";
import { PLAYERS, calendarNines, mean, nine, playRound, random, read, seed } from "./sim.mjs";

const { days } = read("days");
const names = (mode) => [...new Set(days.map((d) => d[mode]))].sort();
const PICKED_ON = ["bethpage-black", "harding-park", "quarry", "torrey-pines-south", "whistling-straits"];
const steps = (short, middle, long) => (ft) => (ft < 7.95 ? short : ft < 14.5 ? middle : long);
const COUNTS = { "1.5 in each": () => 1.5, "1, 1.5, 2.5 (row 1)": steps(1, 1.5, 2.5), "1, 1.5, 2 (row 2)": steps(1, 1.5, 2), "1, 1.25, 2": steps(1, 1.25, 2), "1, 1, 2": steps(1, 1, 2) };

function facts(h, ball, cup, stimp) {
  const dx = cup[0] - ball[0], dy = cup[1] - ball[1], d = Math.hypot(dx, dy), rise = (height(h, ...cup) - height(h, ...ball)) / IN;
  return { d, ft: d / FT, line: Math.atan2(dy, dx), dot: Math.max(1, playsLikeFt(d / FT, rise, stimp)), count: countRead(h, ball, cup).count };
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

function holedBy(h, ball, cup, stimp) {
  const f = facts(h, ball, cup, stimp);
  return Object.values(COUNTS).map((rule) => Number(hit(h, ball, cup, stimp, f.line + Math.atan(f.count * rule(f.ft) * IN / f.d), f.dot).holed));
}
const add = (a, b) => b.map((v, i) => v + (a[i] ?? 0));

async function count(speed = 10, each = 500) {
  const stimp = Number(speed);
  const BANDS = [[3, 7.95], [7.95, 14.5], [14.5, 24], [24, 37]], courses = names("regular").filter((n) => !n.startsWith("mix")), table = {};
  for (const [set, mine] of [["picked on", true], ["test", false]]) {
    const pool = courses.filter((n) => PICKED_ON.includes(n.replace(/-(front|back)$/, "")) === mine);
    for (const [lo, hi] of BANDS) {
      let holed = [];
      for (let n = 0; n < each;) {
        const h = (await nine(pool[Math.floor(random() * pool.length)])).holes[Math.floor(random() * 9)], spot = randomPutt(h, lo, hi);
        if (!spot) continue;
        holed = add(holed, holedBy(h, ...spot, stimp));
        n++;
      }
      Object.keys(COUNTS).forEach((r, i) => { (table[r] ??= {})[`${set}, ${Math.round(lo)} to ${Math.round(hi)} ft`] = Math.round(100 * holed[i] / each); });
    }
  }
  let daily = [], tries = 0;
  for (const name of names("regular")) for (const h of (await nine(name)).holes.slice(0, 8)) { daily = add(daily, holedBy(h, h.putts.regular.ball, h.putts.regular.hole, stimp)); tries++; }
  Object.keys(COUNTS).forEach((r, i) => { table[r][`daily, of ${tries}`] = daily[i]; });
  console.log(`Stimp ${stimp}: holed of 100, ${each} random putts a cell, then the daily first putts`);
  for (const [rule, row] of Object.entries(table)) console.log(`${rule.padEnd(24)} ${Object.entries(row).map(([k, v]) => `${k}: ${v}`).join(" | ")}`);
}

// ---------------------------------------------------------------- the rules and the levels

const share = (v, test) => 100 * v.filter(test).length / v.length;

/** One player on every nine of the calendar, as often as the calendar deals it. The odds of a perfect round multiply the odds of each hole. */
function play(cards, mode, p, rules, rounds) {
  seed(7 + PLAYERS.indexOf(p));
  const all = [], each = Math.ceil(rounds / cards.length);
  let perfect = 0, weight = 0;
  for (const { holes, shift, days: often } of cards) {
    const mine = Array.from({ length: each }, () => playRound(holes, mode, p, rules));
    perfect += often * holes.reduce((odds, _, k) => odds * share(mine, (r) => r.card[k] === 1) / 100, 1);
    weight += often;
    for (const r of mine) for (let n = 0; n < often; n++) all.push({ ...r, ...level(mode, r.putts, r.missFt, shift, rules) });
  }
  const holes = all.flatMap((r) => r.card), missed = all.map((r) => r.missFt).filter((v) => v !== null);
  return { putts: mean(all.map((r) => r.putts)), ones: share(holes, (n) => n === 1), threes: share(holes, (n) => n > 2), perfect: 100 * perfect / weight, miss: mean(missed), rounds: all };
}

const both = (regular, major = 0) => ({ regular, major });
const [FIRST, TODAY] = RULES; // the two rows with their own putts. Row 3 putts as row 2 does
const PULL = { ...FIRST, key: 2 }; // the new pull and the first release's putts
const with_ = (more) => ({ ...PULL, ...more });
const cup = (wide, everywhere = false) => ({ cup: both(wide, 1), everywhere }), gimme = (near) => ({ gimmeFt: both(near) }), speed = (stimp) => ({ stimp: both(stimp, 12) });
const STEPS = [
  ["The first release", FIRST], ["The new pull", PULL],
  ["Cup 1.15 at every length", with_(cup(1.15, true))], ["Cup 1.3 at every length", with_(cup(1.3, true))], ["Cup 1.3 on short putts", with_(cup(1.3))],
  ["Gimme 3 ft", with_(gimme(3))], ["Gimme 4 ft", with_(gimme(4))], ["Stimp 9", with_(speed(9))], ["Stimp 8", with_(speed(8))],
  ["Stimp 9, gimme 3 ft", with_({ ...speed(9), ...gimme(3) })], ["Stimp 8, gimme 3 ft", with_({ ...speed(8), ...gimme(3) })],
  ["Stimp 9, gimme 4 ft, cup 1.15 at every length", with_({ ...speed(9), ...gimme(4), ...cup(1.15, true) })], ["Stimp 9, gimme 3 ft, cup 1.25 at every length", with_({ ...speed(9), ...gimme(3), ...cup(1.25, true) })],
  ["Stimp 9, gimme 3 ft, cup 1.3 on short putts: row 2", TODAY],
];
const write = (name, head, rows) => writeFileSync(new URL(`tuning/${name}`, import.meta.url), `${[head, ...rows].map((r) => r.join(",")).join("\n")}\n`);
const quoted = (text) => (text.includes(",") ? `"${text}"` : text);

/** Putts, three-putts and perfect rounds of the first-timer and the good reader after each change. */
async function stepsRun(rounds = 400) {
  const cards = await calendarNines("regular"), out = [];
  for (const [name, rules] of STEPS) for (const p of [PLAYERS[0], PLAYERS[2]]) {
    const r = play(cards, "regular", p, rules, rounds);
    out.push([quoted(name), p.name, r.putts.toFixed(2), r.ones.toFixed(1), r.threes.toFixed(1), r.perfect.toFixed(2)]);
    console.log(`${name.padEnd(52)} ${p.name.padEnd(12)} ${r.putts.toFixed(2)} putts, one-putts ${r.ones.toFixed(0)}%, three or more ${r.threes.toFixed(1)}% of holes, perfect rounds ${r.perfect.toFixed(2)}%`);
  }
  write("rules.csv", ["rules", "player", "putts", "one_putt_pct", "three_putt_pct", "perfect_pct"], out);
}

const heads = LEVELS.map(([lo, hi]) => (lo === null ? "30+" : [...new Set([lo, hi])].map((n) => (n < 0 ? `+${-n}` : n)).join("-")).padStart(6)).join("");
const shares = (weight) => LEVELS.map(([, , key]) => String(Math.round(100 * (weight[key] ?? 0))).padStart(6)).join("");

async function players(rounds = 450) {
  const out = [];
  for (const mode of ["regular", "major"]) {
    const cards = await calendarNines(mode);
    for (const rules of RULES) {
      console.log(`\n${`${mode}, row ${rules.key}: rounds of 100 in each group`.padEnd(76)}${heads}`);
      for (const p of PLAYERS) {
        const r = play(cards, mode, p, rules, rounds), land = Object.fromEntries(LEVELS.map(([, , key]) => [key, share(r.rounds, (x) => x.key === key) / 100]));
        console.log(`${p.name.padEnd(26)} ${r.putts.toFixed(1)} putts, three+ ${r.threes.toFixed(1).padStart(4)}%, perfect ${r.perfect.toFixed(2).padStart(5)}%, miss ${r.miss.toFixed(1)} ft${shares(land)}`);
        out.push([mode, rules.key, quoted(p.name), r.putts.toFixed(2), r.ones.toFixed(1), r.threes.toFixed(1), r.perfect.toFixed(2), r.miss.toFixed(2), ...LEVELS.map(([, , key]) => (100 * land[key]).toFixed(0))]);
      }
    }
  }
  write("players.csv", ["mode", "rules", "player", "putts", "one_putt_pct", "three_putt_pct", "perfect_pct", "miss_ft", ...LEVELS.map(([, , key]) => key)], out);
}

// ---------------------------------------------------------------- real golfers

/** Every nine-hole total a golfer can take from the regular distances, by its odds. Misses unknown, so each total sits in the middle. */
function golfers(key = 2) {
  const rules = RULES.find((r) => r.key === Number(key));
  console.log(`row ${rules.key}: single rounds of 100 in each group`.padEnd(56) + heads);
  for (const who of ["tour", 0, 5, 10, 15, 20, 30]) {
    let odds = new Map([[0, 1]]);
    for (const ft of LENGTHS.regular) {
      const one = onePuttPct(ft, who) / 100, three = threePuttPct(ft, who) / 100, next = new Map();
      for (const [n, p] of odds) for (const [putts, q] of [[1, one], [2, 1 - one - three], [3, three]]) next.set(n + putts, (next.get(n + putts) ?? 0) + p * q);
      odds = next;
    }
    const land = {};
    let mean = 0;
    for (const [n, p] of odds) {
      const { key } = level("regular", n, null, 0, rules);
      land[key] = (land[key] ?? 0) + p;
      mean += n * p;
    }
    console.log((who === "tour" ? "Tour pro" : `${who} handicap`).padEnd(30) + `${mean.toFixed(1)} putts`.padEnd(26) + shares(land));
  }
}

const run = { count, steps: stepsRun, players, golfers }[process.argv[2]];
if (!run) {
  console.error("name one: count, steps, players or golfers");
  process.exit(2);
}
await run(...process.argv.slice(3));
