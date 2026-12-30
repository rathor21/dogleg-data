// The score service: sends a round that counts, and deletes a player's rounds. Null for any fault, any other host or a slow answer,
// so the page never waits on it and never shows an error for it.
import { HOLES } from "./record.js";
import { goodTotals } from "./memory.js";

const SITE = "https://scores.doglegdata.com";
const LIVE_HOSTS = ["doglegdata.com", "www.doglegdata.com"];
const WAIT_MS = 3000;

export const reachable = () => LIVE_HOSTS.includes(location.hostname);

async function post(path, body) {
  if (!reachable()) return null;
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), WAIT_MS);
  try {
    const res = await fetch(SITE + path, {
      method: "POST", credentials: "include", keepalive: true, signal: stop.signal, headers: { "content-type": "application/json" }, body: JSON.stringify(body),
    });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

const flying = new Set(); // rounds on their way

/** Sends a round. `rank` holds the day's totals, this round among them. `yours` is the round that stands: an earlier one wins over this one. */
export async function sendRound({ d, m, s }, player) {
  const call = post("/round", { day: d, mode: m, scores: s, player });
  flying.add(call);
  const got = await call, rank = goodTotals(got, HOLES[m]);
  flying.delete(call);
  const card = (c) => Array.isArray(c) && c.length === HOLES[m] && c.every((n) => Number.isInteger(n) && n >= 1 && n <= 9);
  if (!rank || typeof got.counted !== "boolean" || !card(got.yours) || !Array.isArray(got.history)) return null;
  if (got.counted) { // the service adds a new round to its totals within a minute, so this answer lacks it
    const putts = s.reduce((a, b) => a + b, 0);
    rank.rounds++;
    rank.totals = { ...rank.totals, [putts]: (rank.totals[putts] ?? 0) + 1 };
    rank.one_putts = rank.one_putts.map((n, i) => n + (s[i] === 1 ? 1 : 0));
  }
  return { rank, yours: got.yours, history: got.history };
}

/** How many rounds the service deleted, or null when it did not answer. It waits for the rounds on their way: one that lands after it would stay. */
export async function forgetScores(player) {
  await Promise.all(flying);
  const got = await post("/forget", { player });
  return Number.isInteger(got?.forgotten) && got.forgotten >= 0 ? got.forgotten : null;
}
