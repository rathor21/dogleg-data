// Reads new ledger lines and merges from GitHub while the page is open.
//
// No sign-in, so GitHub allows 60 requests an hour for each address. The two
// polls below use 38. When GitHub cannot be reached the page is told once and
// the next tries come further and further apart.
import { CLAIM_LIFE_SECONDS, parseClaim, parseLedger, parseMerge } from "./ledger.js";

const LIVE_API = "https://api.github.com/repos/rathor21/dogleg-data";
const LIVE_OWNER = "rathor21"; // anyone can comment on a public repo
const LIVE_LEDGER_MS = 2 * 60_000;
const LIVE_MERGE_EVERY = 4; // one merge read for every 4 ledger reads
const LIVE_MAX_WAIT_MS = 30 * 60_000;

// onRun(run), onMerge(merge): the tuples of data.json. onClaim({ agentIndex, start }).
// onStatus({ state: "live" | "offline", at }), sent when the state changes.
// lastRunStart: start of the newest run on the page, in epoch seconds.
// lastMergeAt (optional): epoch seconds of its newest merge. Without it, only
// merges made after this call are sent.
// Returns a function that stops the polling.
export function startLive({ onRun, onClaim, onMerge, onStatus, lastRunStart, lastMergeAt }) {
  const now = () => Math.floor(Date.now() / 1000);
  const seenRuns = new Set();
  const seenClaims = new Set();
  const seenMerges = new Set();
  const mergesAfter = lastMergeAt ?? now();
  let since = new Date((lastRunStart || now()) * 1000).toISOString();
  let firstRead = true;
  let polls = 0;
  let failures = 0;
  let state = null;
  let stopped = false;
  let timer = null;
  let aborter = null;

  // A fault in the page's own handler must not stop the polling.
  const tell = (handler, value) => {
    try { handler?.(value); } catch { /* the page's fault, not the feed's */ }
  };

  const setState = (next) => {
    if (next === state) return;
    state = next;
    tell(onStatus, { state, at: now() });
  };

  async function get(route) {
    const timeout = setTimeout(() => aborter?.abort(), 20_000);
    try {
      const response = await fetch(`${LIVE_API}/${route}`, { headers: { Accept: "application/vnd.github+json" }, signal: aborter.signal });
      if (!response.ok) {
        const reset = response.headers.get("x-ratelimit-remaining") === "0" ? Number(response.headers.get("x-ratelimit-reset")) : 0;
        throw Object.assign(new Error(`GitHub answered ${response.status}`), { reset });
      }
      return await response.json();
    } finally {
      clearTimeout(timeout);
    }
  }

  async function readLedger() {
    const comments = [];
    for (let page = 1; page <= 5; page++) {
      const batch = await get(`issues/69/comments?since=${since}&per_page=100&page=${page}`);
      comments.push(...batch);
      if (batch.length < 100) break;
    }
    if (stopped) return;
    for (const comment of comments) {
      // `since` goes by GitHub's own edit times, so a wrong clock here loses nothing.
      if (comment.updated_at > since) since = comment.updated_at;
      if (comment.user?.login !== LIVE_OWNER || seenRuns.has(comment.id)) continue;
      let run = null;
      try { run = parseLedger(comment); } catch { continue; } // one odd line must not stop the feed
      if (run) {
        seenRuns.add(comment.id);
        if (!firstRead || run[0] > lastRunStart || !lastRunStart) tell(onRun, run);
        continue;
      }
      const claim = parseClaim(comment);
      if (claim && !seenClaims.has(comment.id) && now() - claim.start < CLAIM_LIFE_SECONDS) {
        seenClaims.add(comment.id);
        tell(onClaim, claim);
      }
    }
    firstRead = false;
  }

  async function readMerges() {
    const pulls = await get("pulls?state=closed&base=main&sort=updated&direction=desc&per_page=30");
    if (stopped) return;
    const merges = pulls.map(parseMerge).filter((m) => m && m[0] > mergesAfter && !seenMerges.has(m[1]));
    for (const merge of merges.sort((a, b) => a[0] - b[0])) {
      seenMerges.add(merge[1]);
      tell(onMerge, merge);
    }
  }

  async function poll() {
    aborter = new AbortController();
    let wait = LIVE_LEDGER_MS;
    try {
      await readLedger();
      if (!stopped && polls % LIVE_MERGE_EVERY === 0) await readMerges();
      polls++;
      failures = 0;
      if (!stopped) setState("live");
    } catch (error) {
      failures++;
      wait = Math.min(LIVE_LEDGER_MS * 2 ** failures, LIVE_MAX_WAIT_MS);
      if (error?.reset) wait = Math.max(wait, Math.min(error.reset * 1000 - Date.now() + 5_000, 65 * 60_000));
      if (!stopped) setState("offline");
    }
    if (!stopped) timer = setTimeout(poll, wait);
  }

  poll();
  return function stop() {
    stopped = true;
    clearTimeout(timer);
    aborter?.abort();
  };
}
