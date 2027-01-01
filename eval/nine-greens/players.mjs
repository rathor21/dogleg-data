// The evaluator's simulated players. Written apart from the builders' tune.mjs, so the two can disagree.
//
//   node eval/nine-greens/players.mjs [--root <checkout>] [--day YYYYMMDD] [--json <file>] [--each <rounds a card>]
//
// --root plays another checkout's greens.js and pull.js. --day picks the row of RULES, the newest by default. A checkout with no rulesFor() plays
// the rules it has. One run takes about a minute on two threads. Fixed seeds, so the same code prints the same numbers.
// --swap '{"stimp":{"regular":8}}' plays the row with other values in it. --mode regular and --who "First,Good" run a part.
//
// These are guesses about people. No real thumb was measured. Each player:
//   reads a share of the break that solve() needs, and a share of the rise into the pace, and has an error in pace;
//   finds the thumb travel that pullAim() turns into that aim, on a view 398 CSS px tall, and lets go with a wobble on each axis.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";

const PLAYERS = {
  "First-timer": { read: 0.5, readSd: 0.25, rise: 0.5, pace: 0.08, wobble: 3 },
  Regular: { read: 0.75, readSd: 0.2, rise: 0.8, pace: 0.06, wobble: 2 },
  "Good reader": { read: 0.95, readSd: 0.1, rise: 1, pace: 0.04, wobble: 1.5 },
  "Perfect read, shaky thumb": { read: 1, readSd: 0, rise: 1, pace: 0, wobble: 2 },
};
const MODES = ["regular", "major", "famous"];
const VIEW = 398, MOST = 9;
const LENGTHS = [4, 5, 6, 8, 10, 12, 14, 25, 35];

const flag = (name, or) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? or : process.argv[i + 1]; };

// ---------------------------------------------------------------- the checkout under test

async function game(root, day, swap) {
  const at = (path) => pathToFileURL(resolve(root, "site/nine-greens", path)).href;
  const G = await import(at("greens.js")), P = await import(at("pull.js"));
  const row = G.rulesFor?.(day) ?? { key: 1, stimp: { regular: 10, major: 12 }, gimmeFt: { regular: 2, major: 0 }, cup: 1 }, rules = { ...row };
  for (const [name, v] of Object.entries(swap)) rules[name] = v !== null && typeof v === "object" && !Array.isArray(v) ? { ...row[name], ...v } : v;
  /** A value of the row, kept by mode or one for all. The famous putts play by the regular nine's. */
  const value = (name, mode) => {
    const m = mode === "major" ? "major" : "regular", v = rules[name] ?? rules[m]?.[name];
    return v !== null && typeof v === "object" ? v[m] ?? 0 : v ?? 0;
  };
  // The formula of the first release, for a checkout with no pullAim().
  const first = ({ right, back, height, L }) => {
    const px = Math.hypot(right, back);
    return back <= 5 || px < 10 ? null : { a: -Math.atan2(right, back) * 0.6, m: Math.min(2.8 * L + 1, px / (height * 0.22) * L) };
  };
  const pullAim = P.pullAim ?? first;
  const dir = resolve(root, "site/nine-greens/data"), read = (name) => JSON.parse(readFileSync(resolve(dir, `${name}.json`), "utf8")), nines = {};
  const nine = async (name) => (nines[name] ??= await G.decodeNine(read(name)));
  const { days } = read("days"), famous = new Map(read("famous").putts.map((p) => [p.id, p]));
  const all = readdirSync(dir).filter((f) => /-(front|back)\.json$/.test(f)).map((f) => f.slice(0, -5));
  const spot = (h, mode) => ({ h, ball: h.putts[mode].ball, cup: h.putts[mode].hole });

  /** Rounds to play: the first putts of each, the shift of the level, and how often the calendar deals it. */
  async function cards(mode) {
    if (mode === "famous") return Promise.all([...famous.values()].map(async (p) => ({ name: p.id, shift: 0, weight: 1, holes: [spot((await nine(`famous-${p.id}`)).holes[0], "regular")] })));
    const seen = new Map(), key = (d) => (mode === "major" ? d.major : `${d.regular} ${d.ninth}`);
    for (const d of days) seen.set(key(d), { nine: d[mode], ninth: mode === "regular" ? d.ninth : null, weight: (seen.get(key(d))?.weight ?? 0) + 1 });
    for (const name of all) if (![...seen.values()].some((c) => c.nine === name)) seen.set(name, { nine: name, ninth: null, weight: 1 });
    return Promise.all([...seen.values()].map(async (c) => {
      const holes = (await nine(c.nine)).holes.map((h) => spot(h, mode)), last = famous.get(c.ninth);
      if (last) holes[8] = spot((await nine(`famous-${last.id}`)).holes[0], "regular");
      return { name: `${c.nine} ${c.ninth ?? ""}`, weight: c.weight, holes, shift: last ? G.famousShift(last.ft) : 0 };
    }));
  }
  return { G, rules, value, pullAim, cards, nine, all, spot, scheme: P.pullAim ? "pullAim" : "the first release's formula" };
}

/** One mode of the checkout, with the arguments each function takes. */
function table({ G, rules, value, pullAim }, mode) {
  const stimp = value("stimp", mode), cup = value("cup", mode) || 1, gimme = value("gimmeFt", mode);
  const extra = cup === 1 ? [] : [cup]; // row 1 is the default, so an old checkout gets the arguments it knows
  const aimOf = (right, back, L) => pullAim({ right, back, height: VIEW, L, rules });
  return {
    gimme, stimp, cup, aimOf, mostMiss: rules.key > 2 ? 6 : Infinity,
    roll: (s, a, dotFt) => { const v = G.dotSpeed(dotFt, stimp); return G.roll(s.h, s.ball, [v * Math.cos(a), v * Math.sin(a)], s.cup, stimp, ...extra); },
    solve: (s) => G.solve(s.h, s.ball, s.cup, stimp, ...extra),
    level: (putts, missFt, shift) => G.level(mode, putts, missFt, shift, ...(G.rulesFor ? [rules] : [])),
    /** The thumb travel that gives this aim, found from the outside: pace first, then line, until both hold. */
    travel(a, m, L) {
      let right = 0, back = VIEW * 0.22;
      for (let n = 0; n < 8; n++) {
        let lo = 5, hi = VIEW * 2;
        for (let k = 0; k < 30; k++) { const mid = (lo + hi) / 2, got = aimOf(right, mid, L); if (got && got.m >= m) hi = mid; else lo = mid; }
        back = hi;
        const at = (x) => (aimOf(x, back, L)?.a ?? NaN) - a, step = 2, slope = (at(right + step) - at(right - step)) / (2 * step);
        if (!Number.isFinite(slope) || slope === 0) break;
        const move = at(right) / slope;
        right -= Math.max(-60, Math.min(60, move));
        if (Math.abs(move) < 1e-3) break;
      }
      return [right, back];
    },
  };
}

function dice(seed) {
  const random = () => {
    seed = (seed + 0x6D2B79F5) >>> 0;
    let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return () => Math.sqrt(-2 * Math.log(random() + 1e-12)) * Math.cos(2 * Math.PI * random());
}

function facts(G, s) {
  const dx = s.cup[0] - s.ball[0], dy = s.cup[1] - s.ball[1], L = Math.hypot(dx, dy);
  return { L, ft: L / G.FT, line: Math.atan2(dy, dx), rise: (G.height(s.h, ...s.cup) - G.height(s.h, ...s.ball)) / G.IN };
}

const solved = new Map(); // the first putts, by hole and mode
function needed(G, t, s, mode, first) {
  const key = first && `${mode} ${s.ball} ${s.cup}`;
  if (first && solved.has(key)) return solved.get(key);
  const v = t.solve(s), breakIn = v ? G.breakIn(s.ball, s.cup, v) : 0;
  if (first) solved.set(key, breakIn);
  return breakIn;
}

// ---------------------------------------------------------------- the rounds

/** One stroke: the read, the pull that means it, the wobble, the roll. */
function stroke({ G }, t, mode, s, who, normal, first) {
  const f = facts(G, s), aim = needed(G, t, s, mode, first) * (who.read + who.readSd * normal());
  const dot = Math.max(1, G.playsLikeFt(f.ft, f.rise * who.rise, t.stimp)) * (1 + who.pace * normal());
  const [x, y] = t.travel(Math.atan(aim * G.IN / f.L), dot * G.FT, f.L);
  let hit = null;
  for (let k = 0; !hit; k++) hit = t.aimOf(x + who.wobble * normal(), y + k + who.wobble * normal(), f.L); // too short a pull does nothing, so the player pulls again, farther
  return t.roll(s, f.line + hit.a, hit.m / G.FT);
}

function playHole(g, t, mode, start, who, normal) {
  let s = start, left = null;
  const feet = (p) => Math.hypot(p[0] - s.cup[0], p[1] - s.cup[1]) / g.G.FT;
  for (let n = 1; ; n++) {
    const r = stroke(g, t, mode, s, who, normal, n === 1);
    if (n === 1 && !r.holed) left = feet(r.end);
    if (r.holed || n === MOST) return { putts: n, left };
    if (feet(r.lie) <= t.gimme) return { putts: n + 1, left };
    s = { ...s, ball: r.lie };
  }
}

async function rounds(g, mode, name, each) {
  const who = PLAYERS[name], t = table(g, mode), cards = await g.cards(mode), normal = dice(1000 * (1 + Object.keys(PLAYERS).indexOf(name)) + MODES.indexOf(mode));
  const sum = (v) => v.reduce((a, b) => a + b, 0), all = { weight: 0, putts: 0, spread: 0, threes: 0, ones: 0, perfect: 0, holes: 0, byHole: [], misses: 0, missed: 0, without: 0 }, levels = {}, totals = {};
  for (const card of cards) {
    const w = card.weight, plays = card.holes.map((s) => Array.from({ length: each }, () => playHole(g, t, mode, s, who, normal)));
    const sums = Array.from({ length: each }, (_, i) => sum(plays.map((p) => p[i].putts))), mean = sum(sums) / each;
    const share = (test) => plays.map((p) => p.filter(test).length / each), one = share((h) => h.putts === 1);
    all.weight += w;
    all.putts += w * mean;
    all.spread += w * w * sum(sums.map((v) => (v - mean) ** 2)) / (each - 1) / each;
    all.threes += w * sum(share((h) => h.putts >= 3));
    share((h) => h.putts >= 3).forEach((x, k) => { all.byHole[k] = (all.byHole[k] ?? 0) + w * x; });
    all.ones += w * sum(one);
    all.holes += w * plays.length;
    all.perfect += w * one.reduce((a, b) => a * b, 1); // the holes are played apart, so their odds multiply
    for (let i = 0; i < each; i++) {
      const left = plays.map((p) => p[i].left).filter((v) => v !== null), missFt = left.length ? sum(left.map((ft) => Math.min(t.mostMiss, ft))) / left.length : null;
      totals[sums[i]] = (totals[sums[i]] ?? 0) + w / each;
      if (missFt !== null) { all.misses += w * missFt; all.missed += w; }
      if (plays.every((p) => p[i].putts < 3)) all.without += w / each;
      if (mode !== "famous") { const { name: lv } = t.level(sums[i], missFt, card.shift); levels[lv] = (levels[lv] ?? 0) + w / each; }
    }
  }
  const part = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, +(v / all.weight).toFixed(4)]));
  return { player: name, mode, cards: cards.length, rounds: cards.length * each, putts: all.putts / all.weight, error: Math.sqrt(all.spread) / all.weight, ones: all.ones / all.holes, threesAHole: all.threes / all.holes,
    threesByHole: all.byHole.map((x) => x / all.weight), threesARound: all.threes / all.weight, roundsWithThree: 1 - all.without / all.weight, perfect: all.perfect / all.weight, missFt: all.misses / all.missed, totals: part(totals), levels: part(levels) };
}

// ---------------------------------------------------------------- the thumb's room

/** For the hole of each length on every regular nine: how far the thumb may stray to the sides on a perfect read, and how often each player holes it. */
async function room(g, ft, tries) {
  const { G } = g, t = table(g, "regular"), hole = G.LENGTHS.regular.indexOf(ft), normal = dice(77 + ft), widths = [], back = [];
  const holed = Object.fromEntries(Object.keys(PLAYERS).map((p) => [p, 0]));
  let steady = 0;
  for (const name of g.all) {
    const s = g.spot((await g.nine(name)).holes[hole], "regular"), v = t.solve(s);
    if (!v) continue;
    const f = facts(G, s), dot = (Math.hypot(...v) / G.dotSpeed(0, t.stimp)) ** 2 - 1, [x, y] = t.travel(Math.atan(G.breakIn(s.ball, s.cup, v) * G.IN / f.L), dot * G.FT, f.L);
    const drops = (dx, dy = 0) => { const hit = t.aimOf(x + dx, y + dy, f.L); return hit !== null && t.roll(s, f.line + hit.a, hit.m / G.FT).holed; };
    const edge = (way) => { let d = 0; while (d < 60 && drops(way * (d + 0.1))) d += 0.1; return d; };
    widths.push(edge(1) + edge(-1));
    back.push(y);
    for (let i = 0; i < tries; i++) steady += drops(2 * normal(), 2 * normal());
    for (const [p, who] of Object.entries(PLAYERS)) for (let i = 0; i < tries; i++) holed[p] += stroke(g, t, "regular", s, who, normal, true).holed;
  }
  const n = widths.length, mean = (v) => v.reduce((a, b) => a + b, 0) / n, sorted = widths.toSorted((a, b) => a - b);
  return { ft, putts: n, room: mean(widths), median: sorted[n >> 1], least: sorted[0], pullPx: mean(back), perfect: steady / n / tries, holed: Object.fromEntries(Object.entries(holed).map(([k, v]) => [k, v / n / tries])) };
}

// ---------------------------------------------------------------- the run

const ORDER = ["The Cheat Code", "Tour Pro", "The Ringer", "Scratch", "The Stick", "The Sandbagger", "The Weekend Warrior", "The Bogey Machine", "The Hack", "The Certified Hack", "The Lawn Mower"];

function print({ root, day, rules, scheme, thumb, rounds: played, seconds }) {
  const pct = (v, d = 0) => `${(100 * v).toFixed(d)}%`, names = Object.keys(PLAYERS), of = (mode, p) => played.find((r) => r.mode === mode && r.player === p);
  const row = (cells, widths) => console.log(cells.map((c, i) => (i ? String(c).padStart(widths[i]) : String(c).padEnd(widths[i]))).join("  "));
  console.log(`${root}, day ${day}, row ${rules.key} of the rules, thumb through ${scheme}\n\nThumb room on a perfect read, view ${VIEW} px tall, ${thumb[0].putts} putts of each length. Holed by: a perfect read at the right pace with 2 px of wobble, then the four players`);
  const A = [5, 8, 8, 8, 8, 9, 12, 8, 12, 12];
  row(["ft", "room px", "median", "least", "pull px", "perfect", ...names.map((n) => n.split(",")[0].split(" ").slice(0, 2).join(" "))], A);
  for (const r of thumb) row([r.ft, r.room.toFixed(1), r.median.toFixed(1), r.least.toFixed(1), r.pullPx.toFixed(0), pct(r.perfect), ...names.map((p) => pct(r.holed[p]))], A);
  const B = [36, 6, 6, 8, 11, 10, 14, 8, 8, 7];
  console.log("");
  row(["", "putts", "se", "1-putts", "3+ a hole", "3+ a round", "rounds with 3+", "perfect", "miss ft", "rounds"], B);
  for (const mode of MODES) for (const p of names) { const r = of(mode, p); row([`${mode}, ${p}`, r.putts.toFixed(2), r.error.toFixed(3), pct(r.ones), pct(r.threesAHole, 1), r.threesARound.toFixed(2), pct(r.roundsWithThree), pct(r.perfect, 2), r.missFt.toFixed(1), r.rounds], B); }
  console.log("\nLevel names, rounds of 100");
  for (const mode of ["regular", "major"]) for (const p of names) console.log(`${mode}, ${p}: ${ORDER.filter((n) => of(mode, p).levels[n]).map((n) => `${n} ${(100 * of(mode, p).levels[n]).toFixed(0)}`).join(", ")}`);
  console.log(`\n${seconds} s. The players are guesses about people: no real thumb was measured.`);
}

if (!isMainThread) {
  const { root, day, swap, each, tries } = workerData, g = await game(root, day, swap);
  parentPort.on("message", async (job) => {
    if (!job) return process.exit(0);
    parentPort.postMessage({ got: job.ft ? await room(g, job.ft, tries) : await rounds(g, job.mode, job.name, job.mode === "famous" ? each * 8 : each) });
  });
  parentPort.postMessage({ ready: { rules: g.rules, scheme: g.scheme } });
} else {
  const root = resolve(flag("root", fileURLToPath(new URL("../..", import.meta.url)))), day = flag("day", "20270110"), started = Date.now(), names = Object.keys(PLAYERS);
  const part = flag("mode") || flag("who"), who = names.filter((n) => flag("who", "").split(",").some((w) => n.startsWith(w)));
  const jobs = [...MODES.filter((m) => !flag("mode") || m === flag("mode")).flatMap((mode) => who.map((name) => ({ mode, name }))), ...(part ? [] : LENGTHS.map((ft) => ({ ft })))], got = [];
  let ready;
  await Promise.all([0, 1].map(() => new Promise((done, failed) => {
    const w = new Worker(fileURLToPath(import.meta.url), { argv: process.argv.slice(2), workerData: { root, day, swap: JSON.parse(flag("swap", "{}")), each: Number(flag("each", 16)), tries: 40 } });
    w.on("message", (m) => { if (m.ready) ready = m.ready; else got.push(m.got); w.postMessage(jobs.shift() ?? null); });
    w.on("error", failed);
    w.on("exit", done);
  })));
  const by = (r) => MODES.indexOf(r.mode) * 10 + names.indexOf(r.player);
  const out = { root, day, ...ready, view: VIEW, thumb: got.filter((r) => r.ft).sort((a, b) => a.ft - b.ft), rounds: got.filter((r) => r.mode).sort((a, b) => by(a) - by(b)), seconds: Math.round((Date.now() - started) / 1000) };
  if (part) for (const r of out.rounds) console.log(`${r.mode}, ${r.player}: ${r.putts.toFixed(2)} putts (${r.error.toFixed(3)}), three or more on ${(100 * r.threesAHole).toFixed(1)}% of holes, by hole ${r.threesByHole.map((x) => Math.round(100 * x)).join(" ")}, perfect ${(100 * r.perfect).toFixed(2)}%`);
  else print(out);
  const { root: _, seconds: __, ...kept } = out;
  if (flag("json")) writeFileSync(flag("json"), `${JSON.stringify(kept, (k, v) => (typeof v === "number" ? +v.toFixed(4) : v), 1)}\n`);
}
