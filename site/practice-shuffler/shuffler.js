/*
 * Tool 022, range session shuffler: browser port of analysis/022-practice-shuffler/shuffler.py. The seeded shot list
 * (mulberry32, whole-number draws), its runs, the scorecard, the next-shot headline and the URL state.
 * tests/parity.mjs replays export.py's fixture against this file, list for list. Change one, change both.
 */

const list = (...xs) => Object.freeze(xs);

export const BALLS = list(10, 200);
export const BALL_STEP = 5;
export const BALL_PRESETS = list(25, 50, 100); // S21
export const CLUBS = list(
  list("driver", "Driver"), list("3w", "3-wood"), list("5w", "5-wood"), list("hy", "Hybrid"),
  list("3i", "3-iron"), list("4i", "4-iron"), list("5i", "5-iron"), list("6i", "6-iron"), list("7i", "7-iron"), list("8i", "8-iron"),
  list("9i", "9-iron"), list("pw", "PW"), list("gw", "Gap wedge"), list("sw", "Sand wedge"), list("lw", "Lob wedge"),
  list("chip", "Chip"), list("pitch", "50 yd pitch"), list("putt1", "Putt 1 m"), list("putt2", "Putt 2 m"), list("putt3", "Putt 3 m"),
);
export const CLUB_KEYS = Object.freeze(CLUBS.map(([k]) => k));
export const CLUB_LABEL = Object.freeze(Object.fromEntries(CLUBS));
export const MAX_CLUBS = 8;
export const TARGETS = Object.freeze({ 1: list("centre"), 2: list("left", "right"), 3: list("left", "centre", "right") });
export const TARGET_LABEL = Object.freeze({ left: "left flag", centre: "centre flag", right: "right flag" });
export const LEVELS = list("high", "mid", "low");
export const ORDERS = list("blocked", "mixed", "shuffled");
export const DEFAULT_BALLS = 50;
export const DEFAULT_CLUBS = list("driver", "7i", "pw", "pitch");
export const DEFAULT_TARGETS = 2;
export const DEFAULT_LEVEL = "mid";
export const SEED_RANGE = list(1, 4294967295);
export const GOOD_SHOT_PCT = 70; // S18
export const START_DIVISOR = 5; // the mixed order's blocked start is a fifth of the balls: a design choice after S8
const MAX_RUN = Object.freeze({ high: 5, mid: 3, low: 3 }); // S18
const DEFAULT_ORDER = Object.freeze({ high: "mixed", mid: "mixed", low: "shuffled" }); // design choice; S15 not read, S16, S17

export const RESEARCH = Object.freeze({
  all: Object.freeze({ smd: 0.63, low: 0.33, high: 0.93, studies: 54, people: 2068, source: "S1" }),
  applied: Object.freeze({ smd: 0.23, low: -0.16, high: 0.62, studies: 24, people: 858, source: "S2" }),
  lab: Object.freeze({ smd: 0.92, low: 0.48, high: 1.36, studies: 30, people: 1210, source: "S2" }),
  transfer_applied: Object.freeze({ smd: 0.37, low: -0.02, high: 0.69, source: "S5" }),
  golf_trials: Object.freeze({ trials: 5, task: "putting", source: "S6" }),
  putting_72h: Object.freeze({ random_cm: 34.72, blocked_cm: 45.85, d: 1.18, source: "S11" }),
});

export class ValueError extends Error {
  constructor(msg) {
    super(msg);
    this.name = "ValueError";
  }
}

// ------------------------------------------------------------------ checks

function whole(x, name, lo, hi) {
  if (typeof x !== "number" || !Number.isInteger(x)) throw new ValueError(`${name} must be a whole number, got ${String(x)}`);
  if (!(lo <= x && x <= hi)) throw new ValueError(`${name} ${x} is outside ${lo} to ${hi}`);
  return x;
}
function choice(v, allowed, name) {
  if (typeof v !== "string" || !allowed.includes(v)) throw new ValueError(`unknown ${name} ${String(v)}`);
  return v;
}
function ballCount(n) {
  whole(n, "balls", BALLS[0], BALLS[1]);
  if (n % BALL_STEP) throw new ValueError(`balls must be a multiple of ${BALL_STEP}, got ${n}`);
  return n;
}
/** The chosen clubs in CLUBS order. */
function clubList(clubs) {
  if (!Array.isArray(clubs)) throw new ValueError(`clubs must be a list of club keys, got ${String(clubs)}`);
  for (const c of clubs) choice(c, CLUB_KEYS, "club");
  if (clubs.length < 1 || clubs.length > MAX_CLUBS) throw new ValueError(`choose 1 to ${MAX_CLUBS} clubs, got ${clubs.length}`);
  if (new Set(clubs).size !== clubs.length) throw new ValueError("a club is listed twice");
  return CLUB_KEYS.filter((k) => clubs.includes(k));
}
function checkResults(results, n) {
  if (typeof results !== "string" || /[^hm]/.test(results)) throw new ValueError("results must be a string of h and m");
  if (results.length > n) throw new ValueError(`${results.length} results for ${n} balls`);
  return results;
}

// ------------------------------------------------------------------ settings

/** Most balls in a row by handicap level (S18). */
export const maxRun = (level) => MAX_RUN[choice(level, LEVELS, "level")];
export const defaultOrder = (level) => DEFAULT_ORDER[choice(level, LEVELS, "level")];
export const defaultSeed = (year, month, day) => year * 10000 + month * 100 + day;

const split = (n, k) => Array.from({ length: k }, (_, i) => Math.floor(n / k) + (i < n % k ? 1 : 0));

/** [[[club, target], count]]: for each target, each club; an equal split, the remainder to the first shots. */
export function shotCounts(balls, clubs, targets) {
  const n = ballCount(balls);
  const cl = clubList(clubs);
  const shots = TARGETS[whole(targets, "targets", 1, 3)].flatMap((t) => cl.map((c) => [c, t]));
  const counts = split(n, shots.length);
  return shots.map((s, i) => [s, counts[i]]);
}

// ------------------------------------------------------------------ the generator

/** mulberry32's 32-bit outputs as whole numbers. */
function mulberry32(seed) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  };
}
/** An index drawn in proportion to whole-number weights (their sum is above 0). The product stays under 2^53. */
function pick(next, weights) {
  let d = Math.floor((next() * weights.reduce((a, b) => a + b, 0)) / 4294967296);
  for (let i = 0; i < weights.length; i++) {
    if (d < weights[i]) return i;
    d -= weights[i];
  }
  throw new Error("a draw passed its weights");
}
/** Can the groups' balls left be ordered with no group twice in a row, when `last` was the group just played? */
function canFinish(left, last) {
  const n = left.reduce((a, b) => a + b, 0);
  return left.every((c, g) => 2 * c <= (g === last ? n : n + 1));
}

/** The numbered shot list as [club, target] pairs. CONTRACT.md, "Session rules". */
export function session(balls, clubs, targets, level, order = null, seed = 1) {
  const counts = shotCounts(balls, clubs, targets);
  const cap = maxRun(level);
  const ord = order === null ? defaultOrder(level) : choice(order, ORDERS, "order");
  whole(seed, "seed", SEED_RANGE[0], SEED_RANGE[1]);
  const cl = clubList(clubs);
  const tg = TARGETS[targets];
  const nOf = new Map(counts.map(([s, n]) => [s.join(), n]));
  // a group is a club, or with one club a target; each group holds its shots and the balls left for each
  const groups = cl.length > 1 ? cl.map((c) => tg.map((t) => [c, t])) : tg.map((t) => [[cl[0], t]]);
  const left = groups.map((g) => g.map((s) => nOf.get(s.join())));
  const out = [];
  const add = (g, t) => {
    left[g][t]--;
    out.push([...groups[g][t]]);
  };
  if (ord === "blocked" || groups.length === 1) {
    groups.forEach((g, i) => g.forEach((_, t) => {
      while (left[i][t]) add(i, t);
    }));
    return out;
  }

  let last = -1;
  if (ord === "mixed") {
    const share = split(balls / START_DIVISOR, groups.length);
    // each round of runs moves on to the next flag; a run stays at one flag while it has balls left
    for (let aim = 0; share.some((n) => n > 0); aim++) {
      for (let g = 0; g < groups.length; g++) {
        if (!share[g]) continue;
        const run = Math.min(cap, share[g]);
        share[g] -= run;
        let t = aim % groups[g].length;
        for (let i = 0; i < run; i++) {
          while (!left[g][t]) t = (t + 1) % groups[g].length;
          add(g, t);
        }
        last = g;
      }
    }
  }

  const next = mulberry32(seed);
  const totals = left.map((ns) => ns.reduce((a, b) => a + b, 0));
  while (out.length < balls) {
    const weights = totals.map((c, g) => {
      if (!c || g === last) return 0;
      totals[g]--;
      const ok = canFinish(totals, g);
      totals[g]++;
      return ok ? c : 0;
    });
    const g = pick(next, weights);
    const t = pick(next, left[g]);
    totals[g]--;
    add(g, t);
    last = g;
  }
  return out;
}

// ------------------------------------------------------------------ reading a session

/** Each run of consecutive balls with one club: {club, first, last}, balls from 1. */
export function runs(sess) {
  const out = [];
  sess.forEach(([club], i) => {
    const r = out[out.length - 1];
    if (r && r.club === club) r.last = i + 1;
    else out.push({ club, first: i + 1, last: i + 1 });
  });
  return out;
}

// whole percent, half up, in whole numbers
const tally = (hits, attempts) => ({ hits, attempts, pct: attempts ? Math.floor((200 * hits + attempts) / (2 * attempts)) : null });

export function scorecard(sess, results = "") {
  checkResults(results, sess.length);
  const by = new Map();
  for (const [c] of sess) by.set(c, [0, 0]);
  [...results].forEach((r, i) => {
    const t = by.get(sess[i][0]);
    t[1]++;
    if (r === "h") t[0]++;
  });
  const rows = CLUB_KEYS.filter((k) => by.has(k)).map((k) => ({ club: k, ...tally(...by.get(k)) }));
  return { rows, ...tally([...results].filter((r) => r === "h").length, results.length) };
}

export function nextShot(sess, results = "") {
  const n = sess.length;
  const k = checkResults(results, n).length;
  if (k === n) return `Done: ${[...results].filter((r) => r === "h").length} of ${n} hits`;
  return `Ball ${k + 1} of ${n}: ${CLUB_LABEL[sess[k][0]]}, ${TARGET_LABEL[sess[k][1]]}`;
}

// ------------------------------------------------------------------ URL state

/** First value of each key, decoded by URLSearchParams: "+" is a space, percent escapes decode as UTF-8. */
function query(qs) {
  const out = new Map();
  for (const [k, v] of new URLSearchParams(typeof qs === "string" ? qs : "")) if (!out.has(k)) out.set(k, v);
  return out;
}
/** A whole number lo to hi from ASCII digits (leading zeros allowed), else null. */
function int(v, lo, hi) {
  if (v === undefined || !/^[0-9]+$/.test(v)) return null;
  const n = Number(v);
  return lo <= n && n <= hi ? n : null;
}
function orElse(fn, fallback) {
  try {
    return fn();
  } catch (e) {
    if (e instanceof ValueError) return fallback;
    throw e;
  }
}

export function stateFromUrl(qs) {
  const q = query(qs);
  const b = int(q.get("b"), BALLS[0], BALLS[1]);
  const balls = b !== null && b % BALL_STEP === 0 ? b : DEFAULT_BALLS;
  const level = LEVELS.includes(q.get("l")) ? q.get("l") : DEFAULT_LEVEL;
  const order = ORDERS.includes(q.get("o")) ? q.get("o") : defaultOrder(level);
  return {
    balls,
    clubs: orElse(() => clubList((q.get("c") ?? "").split(",")), [...DEFAULT_CLUBS]),
    targets: int(q.get("t"), 1, 3) ?? DEFAULT_TARGETS,
    level,
    order,
    seed: int(q.get("s"), SEED_RANGE[0], SEED_RANGE[1]),
    results: orElse(() => checkResults(q.get("r") ?? "", balls), ""),
  };
}

/** The share link's query string: every input, the seed and the results, in a fixed key order. */
export function urlFromState(st) {
  let q = `b=${st.balls}&c=${st.clubs.join(",")}&t=${st.targets}&l=${st.level}&o=${st.order}`;
  if (st.seed !== null) q += `&s=${st.seed}`;
  return q + (st.results ? `&r=${st.results}` : "");
}
