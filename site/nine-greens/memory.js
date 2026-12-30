// What the browser remembers: one list of the rounds that counted, the rounds under way, the player's id and the settings.
// record.js works out the streak, the average, the badges and the ball colors from the list, so none of them is stored.
// Storage may be blocked, full or damaged. Then the game plays on and forgets.
import { LENGTHS, dayNumber, level } from "./greens.js";
import { HOLES, TINTS, mergeHistory, missFeet, readList, stats } from "./record.js";

export const KEY = "dd-nine-greens";
const DAYS_KEPT = 3; // of rounds hole by hole. The list keeps every day
export const MOST = 9; // putts on one hole
const PAST_30 = 31; // how the list writes a level past 30

const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const isPoint = (p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);
const whole = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const scoresOf = (round) => round.holes.map((h) => h.n);

/** `shot` is the famous putt in the round, { id, ft }, from its first stroke on. The id is null when the nine's own 9th hole was played.
 *  `again` marks a round that cannot count. */
export const freshRound = (again = false) => ({ holes: [], strokes: 0, ball: null, first: null, lineUsed: false, again, rank: null, shot: null });

/** The level of a round as the list keeps it. */
export const rankOf = (mode, putts, missFt, shift = 0) => level(mode, putts, missFt, shift).number ?? PAST_30;

// ---------------------------------------------------------------- reading what is stored

/** The day's totals from the score service, or null when they make no sense. */
export function goodTotals(d, holes) {
  const n = (v) => Number.isInteger(v) && v >= 0;
  const good = isObject(d) && n(d.rounds) && isObject(d.totals) && Object.entries(d.totals).every(([k, v]) => /^\d{1,2}$/.test(k) && n(v)) &&
    Array.isArray(d.one_putts) && d.one_putts.length === holes && d.one_putts.every(n);
  return good ? { rounds: d.rounds, totals: d.totals, one_putts: d.one_putts } : null;
}

/** A stored round that makes sense, or null. */
function goodRound(r, mode) {
  const holes = HOLES[mode];
  if (!isObject(r) || !Array.isArray(r.holes) || r.holes.length > holes || !whole(r.strokes, 0, MOST - 1)) return null;
  const stop = (s) => isObject(s) && typeof s.holed === "boolean" && Number.isFinite(s.x) && Number.isFinite(s.y);
  if (!r.holes.every((h) => stop(h) && whole(h.n, 1, MOST))) return null;
  if (r.strokes ? !isPoint(r.ball) || !stop(r.first) : r.ball !== null) return null;
  let shot = isObject(r.shot) && Number.isFinite(r.shot.ft) && (r.shot.id === null || typeof r.shot.id === "string") ? { id: r.shot.id, ft: r.shot.ft } : null;
  // A 9th hole begun before the famous putts came in is the nine's own.
  if (mode === "regular" && !shot && (r.holes.length === 9 || (r.holes.length === 8 && r.strokes))) shot = { id: null, ft: LENGTHS.regular[8] };
  return { ...freshRound(r.again === true), holes: r.holes, strokes: r.strokes, ball: r.ball, first: r.strokes ? r.first : null, lineUsed: r.lineUsed === true, rank: goodTotals(r.rank, holes), shot };
}

const SLOT = /^\d{8}:(regular|major|famous)(:again)?$/;
const slots = (o, good) => Object.fromEntries(Object.entries(isObject(o) ? o : {}).filter(([k]) => SLOT.test(k)).map(([k, v]) => [k, good(v, k.split(":")[1])]).filter(([, v]) => v !== null));

const goodRun = (s) => (isObject(s) && dayNumber(String(s.last)) !== null && whole(s.days, 1, 1e4) ? { last: String(s.last), days: s.days, best: whole(s.best, s.days, 1e4) ? s.best : s.days } : null);
const goodSum = (a) => (isObject(a) && whole(a.rounds, 1, 1e6) && Number.isFinite(a.putts) && a.putts > 0 ? { rounds: a.rounds, putts: a.putts, best: whole(a.best, -10, PAST_30) ? a.best : null } : null);
const goodBefore = (b) => {
  const [regular, major, streak] = [goodSum(b?.regular), goodSum(b?.major), goodRun(b?.streak)];
  return regular || major || streak ? { regular, major, streak } : null;
};

/** The first release's levels were one for each putt: 12 or fewer a Tour pro, 13 scratch, then five handicaps a putt. This gives that round today's number. */
function levelNow(mode, best) {
  if (best === null) return null;
  const putts = (best < 0 ? 12 : best === PAST_30 ? 20 : 13 + Math.ceil(best / 5)) + (mode === "major" ? 2 : 0);
  return rankOf(mode, putts, null);
}

/**
 * The first release kept sums, a streak and three days hole by hole. A round that is known to have counted, and is still there hole by
 * hole, joins the list. The rest stays in `before` as sums, since nobody can tell which days they were.
 */
function carryOver(old, rounds, done) {
  const run = goodRun(old.streak), list = [], before = { streak: run };
  const inRun = (d) => run !== null && dayNumber(d) <= dayNumber(run.last) && dayNumber(d) > dayNumber(run.last) - run.days;
  for (const mode of ["regular", "major"]) {
    const all = goodSum(old.average?.[mode]);
    if (!all) continue;
    const played = Object.keys(done).filter((k) => k.endsWith(`:${mode}`)).map((k) => ({ d: k.slice(0, 8), putts: done[k], round: rounds[k] }));
    const every = played.length === all.rounds && sum(played.map((p) => p.putts)) === all.putts; // another day's nine is in `done` too, and never counted
    const told = played.filter(({ d, putts, round }) => (every || (mode === "regular" && inRun(d))) && round?.holes.length === 9 && !round.again && sum(scoresOf(round)) === putts);
    for (const { d, putts, round } of told) list.push({ d, m: mode, s: scoresOf(round), h: rankOf(mode, putts, missFeet(round.holes)) });
    const left = all.rounds - told.length;
    if (left > 0) before[mode] = { rounds: left, putts: all.putts - sum(told.map((p) => p.putts)), best: levelNow(mode, all.best) };
  }
  return { list: readList(list), before: goodBefore(before) };
}

/** Memory from what was stored, which may be anything. Also reads the first release's. today.js uses it too. */
export function readMemory(raw) {
  const m = isObject(raw) ? raw : {}, rounds = slots(m.rounds, goodRound), done = slots(m.done, (v, mode) => (whole(v, HOLES[mode], HOLES[mode] * MOST) ? v : null));
  const kept = "list" in m ? { list: readList(m.list), before: goodBefore(m.before) } : carryOver(m, rounds, done);
  // A replay used to take the place of the round that counted. It has a place of its own now.
  for (const [k, r] of Object.entries(rounds)) if (r.again && !k.endsWith(":again")) {
    rounds[`${k}:again`] ??= r;
    delete rounds[k];
  }
  return {
    ...kept, rounds, done, player: /^[\w-]{16,64}$/.test(m.player) ? m.player : null, forget: m.forget === true,
    colors: m.colors !== false, grid: m.grid !== false, practiced: m.practiced === true, leaveOut: m.leaveOut === true,
    tint: TINTS.some((t) => t.key === m.tint) ? m.tint : "white",
  };
}

function stored() {
  try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } // blocked or damaged
}

const newId = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18)))).replaceAll("+", "-").replaceAll("/", "_");

// ---------------------------------------------------------------- the open memory

export function openMemory() {
  const m = readMemory(stored());
  const key = (day, mode, again = false) => `${day}:${mode}${again ? ":again" : ""}`;
  /** Writes it all down. The last days stay hole by hole, and so does the day being played. */
  const save = (day = null) => {
    const days = [...new Set([...Object.keys(m.rounds), ...Object.keys(m.done)].map((k) => k.slice(0, 8)))].sort(), old = days.slice(0, -DAYS_KEPT).filter((d) => d !== day);
    for (const box of [m.rounds, m.done]) for (const k of Object.keys(box)) if (old.includes(k.slice(0, 8))) delete box[k];
    try { localStorage.setItem(KEY, JSON.stringify(m)); } catch { /* blocked or full: the game goes on */ }
  };
  /** The round that counts for a day, or null. */
  const standing = (day, mode) => m.list.find((e) => e.d === day && e.m === mode) ?? null;
  const longest = () => stats(m.list, "", m.before).longest;
  return {
    settings: m, save, standing,
    get list() { return m.list; },
    get before() { return m.before; },
    stats: (today) => stats(m.list, today, m.before),
    round: (day, mode, again = false) => m.rounds[key(day, mode, again)] ?? null,
    keepRound(day, mode, round) {
      m.rounds[key(day, mode, round.again)] = round;
      save(day);
    },
    /** Another round stands for the day, so this one goes to the replay's place. */
    move(day, mode, round) {
      delete m.rounds[key(day, mode)];
      round.again = true;
      this.keepRound(day, mode, round);
    },
    /** Putts of the round that stands for that day and mode, or of the first one finished on another day's nine. Null before that. */
    done: (day, mode) => (standing(day, mode) ? sum(standing(day, mode).s) : m.done[key(day, mode)] ?? null),
    /** Writes down a finished round. True when it is the one that counts. `counts` is false for a nine from another day. */
    finish(entry, counts) {
      m.list = readList([...readMemory(stored()).list, ...m.list]); // a second tab may have finished first
      if (this.done(entry.d, entry.m) !== null) return save(entry.d), false;
      m.done[key(entry.d, entry.m)] = sum(entry.s);
      if (counts) m.list = readList([...m.list, entry]);
      save(entry.d);
      return counts;
    },
    /** Takes in the server's rounds. Its score stands where the two differ. */
    merge(history) {
      m.list = mergeHistory(m.list, history);
      save();
    },
    /** The random id that joins this player's days. Made when the first round is sent. */
    player() {
      if (!m.player) {
        m.player = newId();
        save();
      }
      return m.player;
    },
    /** Drops every score from this browser. The settings stay, and so does the id until the server has deleted its rounds too. */
    clear() {
      Object.assign(m, { list: [], before: null, rounds: {}, done: {}, forget: true });
      save();
    },
    forgotten() {
      Object.assign(m, { player: null, forget: false });
      save();
    },
    opened: () => TINTS.filter((t) => t.days <= longest()),
    tint: () => TINTS.find((t) => t.key === m.tint && t.days <= longest()) ?? TINTS[0],
  };
}
