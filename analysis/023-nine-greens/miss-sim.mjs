// Does the line on a player's miss tell the truth? Made-up players putt on the calendar's nines with the game's own solve() and roll(), and miss.js
// reads their rounds, as the trophy room does. NOTES.md, "Your miss", quotes the table. Its limits in miss.js were picked with this script.
//
//   node analysis/023-nine-greens/miss-sim.mjs [--players 200] [--seed 320]      about 50 seconds on 4 cores
//
// Each player plays 5 rounds on days drawn from the calendar. The first 3 are read, then all 5. The pace of a putt is off by a share of its whole roll,
// its line by an angle. `short -.15` hits each putt 15% short, `breaks .5` aims for half the break. The center is the putt of solve(), 18 inches past the
// hole, or with `dot` a player who puts the dot on the hole, which rolls 12 past. Exit 1: an honest player gets a line more than 5 times in 100,
// or a crooked one misses theirs more than 10 times.
import { availableParallelism } from "node:os";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { FT, IN, RULES, dotSpeed, gameRules } from "../../site/nine-greens/greens.js";
import { firstPutts, lowSide, missLineOf } from "../../site/nine-greens/miss.js";
import { calendarNines, facts, hit, normal, random, seed } from "./sim.mjs";

const NO = "No pattern. Nice.", LINES = ["You leave it short.", "You hammer it.", "You miss low.", "You miss high.", NO];
const ERRORS = { small: [0.04, 0.6], medium: [0.08, 1.2], large: [0.14, 2.2], wild: [0.2, 3.5] }; // of the pace, and degrees of the line, one standard deviation
const bias = { "15% short": [LINES[0], { pace: -0.15 }], "15% hard": [LINES[1], { pace: 0.15 }], "half the break": [LINES[2], { breaks: 0.5 }], "half too much break": [LINES[3], { breaks: 1.5 }] };
const PLAYERS = [
  ...Object.keys(ERRORS).map((size) => ({ name: `no lean, ${size} error`, line: NO, size })),
  ...["medium", "large"].map((size) => ({ name: `dot on the hole, ${size} error`, line: NO, size, dot: true })),
  ...Object.entries(bias).flatMap(([name, [line, how]]) => ["small", "medium"].map((size) => ({ name: `${name}, ${size} error`, line, size, ...how }))),
];
const flag = (name, or) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? or : Number(process.argv[i + 1]); };
const rules = gameRules(RULES.at(-1), "regular");

/** One first putt as play.js keeps it. */
function stop(h, { size, pace = 0, breaks = 1, dot = false }) {
  const { ball, hole: cup } = h.putts.regular, f = (h.facts ??= facts(h, ball, cup, rules)), [paceOff, lineOff] = ERRORS[size];
  const right = dot ? f.like * FT : (Math.hypot(...f.best) / dotSpeed(0, rules.stimp)) ** 2 * FT - FT;
  const r = hit(h, ball, cup, rules, f.line, { a: Math.atan(breaks * f.breaks * IN / f.L) + lineOff * normal() * Math.PI / 180, m: Math.max(0, (right + FT) * (1 + pace + paceOff * normal()) - FT) });
  const [ux, uy] = [(cup[0] - ball[0]) / f.L, (cup[1] - ball[1]) / f.L], [dx, dy] = [r.end[0] - cup[0], r.end[1] - cup[1]];
  return { holed: r.holed, x: dx * uy - dy * ux, y: dx * ux + dy * uy, low: lowSide(ball, cup, f.best) };
}

if (isMainThread) {
  const players = flag("players", 200), waiting = PLAYERS.map((_, i) => i), got = [];
  await Promise.all(Array.from({ length: Math.min(8, availableParallelism()) }, () => new Promise((done, fail) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { players, from: flag("seed", 320) } });
    w.on("error", fail).on("message", (m) => {
      if (m) got[m.i] = m;
      if (waiting.length) w.postMessage(waiting.shift());
      else w.terminate().then(done);
    });
  })));
  const kinds = " short hard  low high none";
  console.log(`${`${players} players a row, lines of 100`.padEnd(55)} one-putts  middle miss, in  ${[3, 5].map((n) => `${n} rounds: right ${kinds}`).join("  ")}`);
  let bad = 0;
  for (const [i, { name, line }] of PLAYERS.entries()) {
    const parts = got[i].said.map((n) => {
      const pct = n.map((v) => 100 * v / players), right = pct[LINES.indexOf(line)], low = right < (line === NO ? 95 : 90);
      bad += low;
      return `${right.toFixed(1).padStart(16)}${low ? "!" : " "}${pct.map((v) => v.toFixed(0).padStart(5)).join("")}`;
    });
    const [low, past] = got[i].middle;
    console.log(`${name.padEnd(34)} ${line.padEnd(20)} ${got[i].ones.toFixed(0).padStart(8)}%  ${`${low} low, ${past} past`.padStart(15)}  ${parts.join("  ")}`);
  }
  if (bad) console.log(`${bad} below the bar, marked !`);
  process.exit(bad ? 1 : 0);
} else {
  const days = await calendarNines("regular"), { players, from } = workerData;
  parentPort.on("message", (i) => {
    seed(from + i);
    const said = [3, 5].map(() => LINES.map(() => 0));
    const misses = [];
    for (let n = 0; n < players; n++) {
      const list = Array.from({ length: 5 }, (_, d) => {
        const f = firstPutts(days[Math.floor(random() * days.length)].holes.map((h) => stop(h, PLAYERS[i])));
        misses.push(...f.filter(Boolean));
        return { d: `2027010${d + 1}`, m: "regular", s: f.map((p) => (p ? 2 : 1)), h: null, f };
      });
      [3, 5].forEach((rounds, r) => { said[r][LINES.indexOf(missLineOf(list.slice(0, rounds)))]++; });
    }
    const middle = (k) => misses.map((p) => p[k]).sort((a, b) => a - b)[misses.length >> 1];
    parentPort.postMessage({ i, said, ones: 100 - 100 * misses.length / (45 * players), middle: [middle(0), middle(1)] });
  });
  parentPort.postMessage(null);
}
