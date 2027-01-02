// What the browser remembers: one list of the rounds that counted, the rounds under way, the player's id and the settings.
// record.js and medals.js work out the streak, the average, the medals and the ball colors from the list, so none of them is stored.
// Storage may be blocked, full or damaged. Then the game plays on and forgets.
// Two tabs share the storage, and the back button shows a page as it was, so each change reads first and then writes.
import { LENGTHS, RULES, dayNumber, level } from "./greens.js";
import { HOLES, TINTS, mergeHistory, missFeet, openTints, readList, stats } from "./record.js";

export const KEY = "dd-nine-greens";
const DAYS_KEPT = 3; // of rounds hole by hole. The list keeps every day
export const MOST = 9; // putts on one hole
const PAST_30 = 31; // how the list writes a level past 30
export const RUN_PUTTS = 28; // in a run of Sudden Death, the length of LADDER in sudden.js. The home page loads this file and has no use for that one

const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const isPoint = (p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);
const whole = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const digits = (scores) => scores.join("");
const scoresOf = (round) => round.holes.map((h) => h.n);

/** `shot` is the famous putt in the round, { id, ft }, from its first stroke on. The id is null when the nine's own 9th hole was played.
 *  `again` marks a round that cannot count. `rules` is the key of the row in RULES it is played by, from its first stroke on.
 *  `began` is the time of that stroke, in ms since 1970. `secs` is how long the round took, once it is over. */
export const freshRound = (again = false) => ({ holes: [], strokes: 0, ball: null, first: null, lineUsed: false, again, rank: null, shot: null, rules: null, began: null, secs: null });

/** The level of a round as the list keeps it. `rules` is the row it was played by. */
export const rankOf = (mode, putts, missFt, shift = 0, rules = RULES[0]) => level(mode, putts, missFt, shift, rules).number ?? PAST_30;

// ---------------------------------------------------------------- reading what is stored

/** The code of a group, as its link has it. */
export const goodCode = (code) => typeof code === "string" && /^[a-z0-9]{12}$/.test(code);

/** Last week's winner in each group, as { code: { week, who } }. groups.js writes and reads what `who` holds. */
const goodCrowns = (crowns) => Object.fromEntries(Object.entries(isObject(crowns) ? crowns : {}).filter(([code, c]) => goodCode(code) && isObject(c) && dayNumber(String(c.week)) !== null && Array.isArray(c.who) && c.who.every((w) => typeof w === "string"))
  .map(([code, { week, who }]) => [code, { week, who }]));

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
  // A round of the first release has no key.
  const rules = RULES.some((row) => row.key === r.rules) ? r.rules : !("rules" in r) && (r.holes.length || r.strokes) ? 1 : null;
  return { ...freshRound(r.again === true), rules, holes: r.holes, strokes: r.strokes, ball: r.ball, first: r.strokes ? r.first : null, lineUsed: r.lineUsed === true, rank: goodTotals(r.rank, holes), shot, began: Number.isFinite(r.began) ? r.began : null, secs: Number.isFinite(r.secs) ? r.secs : null };
}

const SLOT = /^\d{8}:(regular|major|famous)(:again)?$/;
const slots = (o, good) => Object.fromEntries(Object.entries(isObject(o) ? o : {}).filter(([k]) => SLOT.test(k)).map(([k, v]) => [k, good(v, k.split(":")[1])]).filter(([, v]) => v !== null));

/** The golfers met, as [{ id, d }], one for each golfer and day. Null for no list at all. */
function goodMet(met) {
  if (!Array.isArray(met)) return null;
  const good = met.filter((g) => isObject(g) && typeof g.id === "string" && /^[a-z0-9-]{1,60}$/.test(g.id) && typeof g.d === "string" && dayNumber(g.d) !== null);
  return [...new Map(good.map(({ id, d }) => [`${d} ${id}`, { id, d }])).values()];
}

/** Today's run of Sudden Death, or null: the first run of the latest day it was played, { d, made, out, before }. `d` is the day it began, `made` the putts holed,
 *  `out` is true once it is over, and `before` is the longest run ahead of it, so a run taken up again still knows a new best. */
const goodDaily = (r) => (isObject(r) && typeof r.d === "string" && dayNumber(r.d) !== null && whole(r.made, 0, RUN_PUTTS) && typeof r.out === "boolean" && (r.out || r.made < RUN_PUTTS) && whole(r.before, 0, 99)
  ? { d: r.d, made: r.made, out: r.out, before: r.before } : null);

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

/** A replay has a place of its own. So has a finished round when another one stands for its day, from a second tab or another browser.
 *  A replay that is there already stays, since it may be under way. */
function setAside(m) {
  const lost = ([d, mode], r) => {
    const stands = m.list.find((e) => e.d === d && e.m === mode);
    return stands && r.holes.length === HOLES[mode] && digits(scoresOf(r)) !== digits(stands.s);
  };
  for (const [k, r] of Object.entries(m.rounds)) if (!k.endsWith(":again") && (r.again || lost(k.split(":"), r))) {
    m.rounds[`${k}:again`] ??= { ...r, again: true };
    delete m.rounds[k];
  }
  return m;
}

/** Memory from what was stored, which may be anything. Also reads the first release's. today.js uses it too. */
export function readMemory(raw) {
  const m = isObject(raw) ? raw : {}, rounds = slots(m.rounds, goodRound), done = slots(m.done, (v, mode) => (whole(v, HOLES[mode], HOLES[mode] * MOST) ? v : null));
  const daily = goodDaily(m.daily);
  const kept = "list" in m ? { list: readList(m.list), before: goodBefore(m.before) } : carryOver(m, rounds, done);
  return setAside({
    ...kept, rounds, done, player: /^[\w-]{16,64}$/.test(m.player) ? m.player : null, forget: m.forget === true,
    colors: m.colors !== false, grid: m.grid !== false, practiced: m.practiced === true, leaveOut: m.leaveOut === true,
    aimUnit: m.aimUnit === "inches" ? "inches" : "cups", sound: m.sound === true, // `unit` and `aimIn` of older releases are left unread: a tap on a row that said "cups" stored inches there
    tint: TINTS.some((t) => t.key === m.tint) ? m.tint : "white",
    sudden: Math.max(whole(m.sudden, 0, 99) ? m.sudden : 0, daily?.made ?? 0), // the longest run of Sudden Death. It stays in this browser. A page closed in mid-roll wrote down the putt and not yet the best
    daily, // today's run of Sudden Death. It stays in this browser too
    met: goodMet(m.met), // the golfers putted like. Null until the game has read them off the list. They stay in this browser
    groups: Array.isArray(m.groups) ? m.groups.filter(goodCode) : null, // the codes of the player's groups. Null until the service says that it keeps groups
    crowns: goodCrowns(m.crowns), // they stay in this browser
  });
}

/** What the storage holds: null for nothing or damage, undefined when it is blocked. */
function stored() {
  let text;
  try { text = localStorage.getItem(KEY); } catch { return undefined; }
  try { return JSON.parse(text); } catch { return null; }
}

const newId = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18)))).replaceAll("+", "-").replaceAll("/", "_");

// ---------------------------------------------------------------- the open memory

export function openMemory() {
  const m = readMemory(stored());
  let shared = true; // false while the storage takes nothing, so what the page holds is all there is
  let open = null; // the day being played
  const key = (day, mode, again = false) => `${day}:${mode}${again ? ":again" : ""}`;
  /** Takes in what another tab wrote. `settings` stays the same object. */
  const refresh = () => {
    const now = shared ? stored() : undefined;
    if (now !== undefined) Object.assign(m, readMemory(now));
  };
  /** Every write goes through here. The last days stay hole by hole, and so does the day being played. */
  const change = (fn) => {
    refresh();
    const got = fn();
    const days = [...new Set([...Object.keys(m.rounds), ...Object.keys(m.done)].map((k) => k.slice(0, 8)))].sort(), old = days.slice(0, -DAYS_KEPT).filter((d) => d !== open);
    for (const box of [m.rounds, m.done]) for (const k of Object.keys(box)) if (old.includes(k.slice(0, 8))) delete box[k];
    try {
      localStorage.setItem(KEY, JSON.stringify(m));
      shared = true;
    } catch { shared = false; } // blocked or full: the game goes on
    return got;
  };
  /** The round that counts for a day, or null. */
  const standing = (day, mode) => m.list.find((e) => e.d === day && e.m === mode) ?? null;
  /** Putts of the round that stands for that day and mode, or of the first one finished on another day's nine. Null before that. */
  const done = (day, mode) => (standing(day, mode) ? sum(standing(day, mode).s) : m.done[key(day, mode)] ?? null);
  /** Whether today's run of day `d` goes on with `made` putts in. */
  const atDaily = (d, made) => (m.daily && m.daily.d >= d ? m.daily.d === d && !m.daily.out && m.daily.made === made : made === 0);
  const opened = () => openTints(stats(m.list, "", m.before));
  return {
    settings: m, standing, done, refresh,
    get list() { return m.list; },
    get before() { return m.before; },
    get met() { return m.met; },
    stats: (today) => stats(m.list, today, m.before),
    /** The day on the page, whose rounds are kept however old it is. */
    openDay(day) { open = day; },
    set: (settings) => change(() => { Object.assign(m, settings); }),
    round: (day, mode, again = false) => m.rounds[key(day, mode, again)] ?? null,
    keepRound(day, mode, round) {
      open = day;
      change(() => { m.rounds[key(day, mode, round.again)] = round; });
    },
    /** Writes down a finished round. True when it is the one that counts. `counts` is false for a nine from another day. */
    finish(entry, counts) {
      open = entry.d;
      return change(() => {
        if (done(entry.d, entry.m) !== null) return false; // a second tab finished first
        m.done[key(entry.d, entry.m)] = sum(entry.s);
        if (!counts) return false;
        m.list = readList([...m.list, entry]);
        if (!m.leaveOut) m.player ??= newId(); // in the same write as the round, or a second tab that sees the round makes an id of its own
        return true;
      });
    },
    atDaily,
    /** Writes down a putt of the run that everybody gets on day `d`, with `made` in before it. False when the kept run stands elsewhere, and then nothing changes:
     *  a second tab is ahead or out, or the scores were deleted, or a later day is kept. The first try stands. */
    puttDaily: (d, made, holed) => change(() => {
      if (!atDaily(d, made)) return false;
      const { before } = made ? m.daily : { before: m.sudden }, now = made + (holed ? 1 : 0);
      m.daily = { d, made: now, out: !holed || now === RUN_PUTTS, before };
      return true;
    }),
    /** Keeps golfers the player has putted like, each { id, d }. Keeping one again changes nothing. */
    meet: (...people) => change(() => { m.met = goodMet([...(m.met ?? []), ...people]); }),
    /** The rounds of these days that the service has not answered for. */
    unsent: (days) => m.list.filter((e) => !e.sent && days.includes(e.d)),
    /** Takes in the service's answer to `entry`: this player's rounds, whose scores stand where the two differ, and the day's totals.
     *  Does nothing once the player has deleted the entry. */
    merge({ history, yours, rank }, entry) {
      change(() => {
        if (m.forget || !standing(entry.d, entry.m)) return;
        m.list = mergeHistory(m.list, [[entry.d, entry.m, digits(yours)], ...history]);
        setAside(m);
        const round = m.rounds[key(entry.d, entry.m)];
        if (round) round.rank = rank;
      });
    },
    /** The random id that joins this player's days. Made with the first round that goes out. */
    player: () => m.player ?? change(() => (m.player ??= newId())),
    /** Drops every score from this browser. The settings stay, and so does the id until the server has deleted its rounds too. */
    clear: () => change(() => { Object.assign(m, { list: [], before: null, rounds: {}, done: {}, met: [], sudden: 0, daily: null, groups: m.groups && [], crowns: {}, forget: true }); }),
    forgotten: () => change(() => { Object.assign(m, { player: null, forget: false }); }),
    opened,
    tint: () => opened().find((t) => t.key === m.tint) ?? TINTS[0],
  };
}
