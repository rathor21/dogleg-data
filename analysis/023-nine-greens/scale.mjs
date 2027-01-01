// The runs behind row 3's level: putts plus feet of average miss. Writes tuning/scale.csv and tuning/scale_land.csv.
//
//   node analysis/023-nine-greens/scale.mjs [regular | major]   both games when none is named. A few minutes on four threads
//
// 300 simulated players with skills spread from worse than the first-timer to the good reader play 60 rounds each on the calendar's nines.
// A player's skill is the average of their other rounds, so a round never grades itself. The players are guesses about people.
import { writeFileSync } from "node:fs";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";

import { RULES, averageMiss, level } from "../../site/nine-greens/greens.js";
import { calendarNines, mean, normal, playRound, random, seed } from "./sim.mjs";

const THREADS = 4, PLAYERS = 75, ROUNDS = 60, [, ROW2, ROW3] = RULES;
const within = (x) => Math.max(0, Math.min(1.1, x));

/** Skill from 0 to 1. The read, the pace and the thumb each wander from it. */
function someone() {
  const skill = random(), [read, pace, thumb] = [0, 0, 0].map(() => within(skill + 0.15 * normal()));
  return { skill, breaks: [Math.min(1, 0.35 + 0.6 * read), 0.3 - 0.2 * Math.min(1, read)], rise: Math.min(1, 0.35 + 0.65 * pace), pace: Math.max(0.02, 0.1 - 0.06 * pace), wobble: Math.max(1, 3.4 - 1.9 * thumb) };
}

async function rounds({ mode, thread }) {
  seed(1000 + thread * 7919);
  const cards = await calendarNines(mode), out = [];
  for (let k = 0; k < PLAYERS; k++) {
    const p = someone();
    for (let n = 0; n < ROUNDS; n++) {
      const nine = Math.floor(random() * cards.length), { putts, left } = playRound(cards[nine].holes, mode, p, ROW3);
      out.push({ who: `${thread}-${k}`, skill: p.skill, nine, shift: cards[nine].shift, putts, left });
    }
  }
  return out;
}

const plain = (r) => averageMiss(r.left) ?? 0, capped = (r) => averageMiss(r.left, ROW3) ?? 0;
const SCORES = {
  "putts alone": (r) => r.putts - r.shift,
  "row 2": (r, mode) => level(mode, r.putts, averageMiss(r.left), r.shift, ROW2).number ?? 31,
  "putts + half the miss": (r) => r.putts + capped(r) / 2,
  "putts + the miss": (r) => r.putts + plain(r),
  "putts + the miss to 6 ft: row 3": (r) => r.putts + capped(r),
  "putts + twice the miss": (r) => r.putts + 2 * capped(r),
};

function corr(a, b) {
  const [x, y] = [mean(a), mean(b)], sd = (v, m) => Math.sqrt(mean(v.map((n) => (n - m) ** 2)));
  return mean(a.map((v, i) => (v - x) * (b[i] - y))) / sd(a, x) / sd(b, y);
}

/** Two rounds on the same nine by players half a putt or more apart. */
function pairsOf(all) {
  const nines = Map.groupBy(all, (r) => r.nine), out = [];
  for (const v of nines.values()) v.forEach((a, i) => [1, 7, 13, 29, 53].forEach((n) => { const b = v[i + n]; if (b && a.who !== b.who && Math.abs(a.usual - b.usual) > 0.5) out.push([a, b]); }));
  return out;
}

const at = (v, p) => v.toSorted((a, b) => a - b)[Math.floor(p * (v.length - 1))];
const SKILLS = [["beginner", 0, 0.1], ["below the middle", 0.25, 0.35], ["middle", 0.5, 0.6], ["expert", 0.9, 1]];

if (!isMainThread) parentPort.postMessage(await rounds(workerData));
else {
  const scale = [], land = [], modes = process.argv[2] ? [process.argv[2]] : ["regular", "major"];
  for (const mode of modes) {
    const all = (await Promise.all(Array.from({ length: THREADS }, (_, thread) => new Promise((done, fail) => new Worker(new URL(import.meta.url), { workerData: { mode, thread } }).once("message", done).once("error", fail))))).flat();
    for (const mine of Map.groupBy(all, (r) => r.who).values()) {
      const sum = mine.reduce((n, r) => n + r.putts - r.shift, 0);
      for (const r of mine) r.usual = (sum - r.putts + r.shift) / (mine.length - 1);
    }
    const pairs = pairsOf(all);
    for (const [name, score] of Object.entries(SCORES)) {
      const right = pairs.map(([a, b]) => Math.sign(score(a, mode) - score(b, mode)) * Math.sign(a.usual - b.usual)).map((s) => (s > 0 ? 1 : s ? 0 : 0.5));
      scale.push([mode, name, corr(all.map((r) => score(r, mode)), all.map((r) => r.usual)).toFixed(3), (100 * mean(right)).toFixed(1)]);
    }
    const number = (r, row) => level(mode, r.putts, averageMiss(r.left, row), r.shift, row).number ?? 31;
    for (const [who, lo, hi] of SKILLS) {
      const mine = all.filter((r) => r.skill >= lo && r.skill < hi);
      for (const row of [ROW2, ROW3]) {
        const v = mine.map((r) => number(r, row));
        land.push([mode, who, row.key, mine.length, mean(mine.map((r) => r.putts)).toFixed(1), mean(mine.map(capped)).toFixed(1), at(v, 0.1), at(v, 0.5), at(v, 0.9), (100 * mean(v.map((n) => +(n > 30)))).toFixed(0)]);
      }
    }
    const uneven = pairs.filter(([a, b]) => a.putts !== b.putts), flipped = uneven.filter(([a, b]) => Math.sign(number(a, ROW3) - number(b, ROW3)) === -Math.sign(a.putts - b.putts));
    console.log(`${mode}: ${all.length} rounds. More putts read better in ${(100 * flipped.length / uneven.length).toFixed(1)}% of pairs with different putts`);
  }
  const write = (name, head, rows) => {
    console.log([head, ...rows].map((r) => r.join("\t")).join("\n"));
    writeFileSync(new URL(`tuning/${name}`, import.meta.url), `${[head, ...rows].map((r) => r.join(",")).join("\n")}\n`);
  };
  write("scale.csv", ["mode", "score", "match_with_usual_putts", "better_player_wins_pct"], scale);
  write("scale_land.csv", ["mode", "skill", "rules", "rounds", "putts", "miss_ft", "p10", "median", "p90", "past_30_pct"], land);
}
