// The score service: sends a round that counts, asks about groups, and deletes a player's rounds. Null for any fault, any other host or a slow answer,
// so the page never waits on it and never shows an error for it.
import { FT, rulesFor } from "./greens.js";
import { HOLES, missFeet } from "./record.js";
import { readGroups } from "./groups.js";
import { goodCode, goodTotals } from "./memory.js";

const SITE = "https://scores.doglegdata.com";
const LIVE_HOSTS = ["doglegdata.com", "www.doglegdata.com"];
const WAIT_MS = 3000;

export const reachable = () => LIVE_HOSTS.includes(location.hostname);

/** `type` is text/plain for the group paths: a browser asks permission before it sends application/json to another host, one more round trip. */
async function post(path, body, type = "application/json") {
  if (!reachable()) return null;
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), WAIT_MS);
  try {
    const res = await fetch(SITE + path, {
      method: "POST", credentials: "include", keepalive: true, signal: stop.signal, headers: { "content-type": type }, body: JSON.stringify(body),
    });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

const flying = new Set(); // what stores something and has no answer yet
/** A call that "Delete my scores" waits for, or it would store the round or the name again. */
async function storing(call) {
  flying.add(call);
  const got = await call;
  flying.delete(call);
  return got;
}

const known = (v) => Number.isFinite(v) && Math.abs(v) < 999; // the service takes no more, and the body has to stay under 1,000 bytes
const two = (v) => (known(v) ? Math.round(v * 100) / 100 : null);

/** What goes out beside the scores of `entry`, from the same round hole by hole: see workers/scores/migrations/0002_details.sql.
 *  Undefined when this browser no longer has that round. `detail` is null for a round begun before the page kept each first putt. */
export function extraOf(entry, round) {
  if (!round?.rules || round.holes.map((h) => h.n).join("") !== entry.s.join("")) return undefined;
  const { secs } = round;
  const detail = round.holes.map((h) => (h.holed ? [two(h.ft), 0, 0, 1, null, null] : [two(h.ft), two(h.y / FT), two(h.x / FT), 0, two(h.pace), two(h.aim)]));
  return {
    rules: round.rules, level: entry.h ?? null, miss_ft: two(missFeet(round.holes, rulesFor(entry.d, round.rules))), secs: Number.isInteger(secs) && secs >= 0 && secs <= 86400 ? secs : null,
    detail: detail.every((hole) => hole.slice(0, 3).every((v) => v !== null)) ? detail : null,
  };
}

/** Sends a round. `extra` is what extraOf gave. `rank` holds the day's totals, this round among them. `yours` is the round that stands: an earlier one wins over this one.
 *  `groups` holds the codes of the player's groups, or null from a service that has none yet. */
export async function sendRound({ d, m, s }, player, extra) {
  const got = await storing(post("/round", { day: d, mode: m, scores: s, player, extra })), rank = goodTotals(got, HOLES[m]);
  const card = (c) => Array.isArray(c) && c.length === HOLES[m] && c.every((n) => Number.isInteger(n) && n >= 1 && n <= 9);
  if (!rank || typeof got.counted !== "boolean" || !card(got.yours) || !Array.isArray(got.history)) return null;
  if (got.counted) { // the service adds a new round to its totals within a minute, so this answer lacks it
    const putts = s.reduce((a, b) => a + b, 0);
    rank.rounds++;
    rank.totals = { ...rank.totals, [putts]: (rank.totals[putts] ?? 0) + 1 };
    rank.one_putts = rank.one_putts.map((n, i) => n + (s[i] === 1 ? 1 : 0));
  }
  return { rank, yours: got.yours, history: got.history, groups: Array.isArray(got.groups) ? got.groups.filter(goodCode) : null };
}

/** The player's groups, and the one in `code`. `path` is /groups to read, /join with a `name`, or /leave. Null without a good answer. */
export const askGroups = async (path, body) => readGroups(await storing(post(path, body, "text/plain")));

/** How many rounds the service deleted, or null when it did not answer. It waits for what is on its way: a round or a name that lands after it would stay. */
export async function forgetScores(player) {
  await Promise.all(flying);
  const got = await post("/forget", { player });
  return Number.isInteger(got?.forgotten) && got.forgotten >= 0 ? got.forgotten : null;
}
