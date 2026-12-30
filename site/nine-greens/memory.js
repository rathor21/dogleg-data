// What the browser remembers: rounds in progress, the round that counted, the average, the streak and the settings.
// Storage may be blocked. Then the game plays on and forgets. Also the one call to the score service.
import { dayNumber } from "./greens.js";
import { TINTS } from "./view.js";

const KEY = "dd-nine-greens";
const DAYS_KEPT = 3;
const SCORES_URL = "https://scores.doglegdata.com/round";
const LIVE_HOSTS = ["doglegdata.com", "www.doglegdata.com"];
const SENDING = false; // off until this page and the live service agree on the fields (issue 220). Turn it on with the "You vs. everyone" text in index.html
const WAIT_MS = 3000;
export const MOST = 9; // putts on one hole

const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const isPoint = (p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);
const whole = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

export const freshRound = () => ({ holes: [], strokes: 0, ball: null, first: null, lineUsed: false, again: false, rank: null });

/** A stored round that makes sense, or null. */
function goodRound(r) {
  if (!isObject(r) || !Array.isArray(r.holes) || r.holes.length > 9 || !whole(r.strokes, 0, MOST - 1)) return null;
  const stop = (s) => isObject(s) && typeof s.holed === "boolean" && Number.isFinite(s.x) && Number.isFinite(s.y);
  if (!r.holes.every((h) => stop(h) && whole(h.n, 1, MOST))) return null;
  if (r.strokes ? !isPoint(r.ball) || !stop(r.first) : r.ball !== null) return null;
  return { ...freshRound(), ...r, rank: goodTotals(r.rank) };
}

function read() {
  let m = null;
  try { m = JSON.parse(localStorage.getItem(KEY)); } catch { /* blocked or damaged */ }
  if (!isObject(m)) m = {};
  const average = (a) => (isObject(a) && whole(a.rounds, 0, 1e6) && Number.isFinite(a.putts) && whole(a.best, -1, 31) ? a : { rounds: 0, putts: 0, best: 31 });
  const streak = isObject(m.streak) && dayNumber(String(m.streak.last)) !== null && whole(m.streak.days, 1, 1e5) ? m.streak : { last: null, days: 0, best: 0 };
  const entries = (o, good) => Object.fromEntries(Object.entries(isObject(o) ? o : {}).map(([k, v]) => [k, good(v)]).filter(([, v]) => v !== null));
  return {
    rounds: entries(m.rounds, goodRound), done: entries(m.done, (v) => (whole(v, 9, 81) ? v : null)),
    average: { regular: average(m.average?.regular), major: average(m.average?.major) },
    streak: { ...streak, best: whole(streak.best, 0, 1e5) ? streak.best : streak.days },
    colors: m.colors !== false, grid: m.grid !== false, practiced: m.practiced === true, leaveOut: m.leaveOut === true,
    tint: TINTS.some((t) => t.key === m.tint) ? m.tint : "white",
  };
}

export function openMemory() {
  const m = read();
  const key = (day, mode) => `${day}:${mode}`;
  const save = () => {
    for (const box of [m.rounds, m.done]) {
      const days = [...new Set(Object.keys(box).map((k) => k.slice(0, 8)))].sort().slice(0, -DAYS_KEPT);
      for (const k of Object.keys(box)) if (days.includes(k.slice(0, 8))) delete box[k];
    }
    try { localStorage.setItem(KEY, JSON.stringify(m)); } catch { /* blocked or full: the game goes on */ }
  };
  return {
    settings: m,
    save,
    round: (day, mode) => m.rounds[key(day, mode)] ?? null,
    keepRound(day, mode, round) {
      m.rounds[key(day, mode)] = round;
      save();
    },
    /** Putts of the first round finished for that day and mode, or null. */
    done: (day, mode) => m.done[key(day, mode)] ?? null,
    /** Marks a finished round. `level` is its rank in view.js, lower is better. `live` is today's nine: its first round joins the average, and a regular one the streak. */
    finish(day, mode, putts, level, live) {
      if (this.done(day, mode) !== null) return { counted: false, opened: null };
      m.done[key(day, mode)] = putts;
      let opened = null;
      if (live) {
        m.average[mode].rounds++;
        m.average[mode].putts += putts;
        m.average[mode].best = Math.min(m.average[mode].best, level);
        if (mode === "regular" && m.streak.last !== day) {
          const days = m.streak.last && dayNumber(day) - dayNumber(m.streak.last) === 1 ? m.streak.days + 1 : 1;
          opened = TINTS.find((t) => t.days > m.streak.best && t.days <= days) ?? null;
          m.streak = { last: day, days, best: Math.max(days, m.streak.best) };
        }
      }
      save();
      return { counted: live, opened };
    },
    /** Days in a row, or 0 once a day was missed. */
    streak: (today) => (m.streak.last && dayNumber(today) - dayNumber(m.streak.last) <= 1 ? m.streak.days : 0),
    opened: () => TINTS.filter((t) => t.days <= m.streak.best),
    tint: () => TINTS.find((t) => t.key === m.tint && t.days <= m.streak.best) ?? TINTS[0],
  };
}

// ---------------------------------------------------------------- you vs. everyone

function goodTotals(d) {
  const n = (v) => Number.isInteger(v) && v >= 0;
  const good = isObject(d) && n(d.rounds) && isObject(d.totals) && Object.entries(d.totals).every(([k, v]) => /^\d{1,2}$/.test(k) && n(v)) &&
    Array.isArray(d.one_putts) && d.one_putts.length === 9 && d.one_putts.every(n);
  return good ? { rounds: d.rounds, totals: d.totals, one_putts: d.one_putts } : null;
}

const randomCode = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18)))).replaceAll("+", "-").replaceAll("/", "_");

/** Sends a round once and returns the day's totals. Null while SENDING is off, for any fault, any other host, or after 3 seconds. */
export async function sendRound(day, mode, scores) {
  if (!SENDING || !LIVE_HOSTS.includes(location.hostname)) return null;
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), WAIT_MS);
  try {
    const res = await fetch(SCORES_URL, {
      method: "POST", credentials: "omit", keepalive: true, signal: stop.signal, headers: { "content-type": "application/json" },
      body: JSON.stringify({ day, mode, scores, code: randomCode() }),
    });
    return res.ok ? goodTotals(await res.json()) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
