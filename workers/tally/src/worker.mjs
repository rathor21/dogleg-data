// Counter for doglegdata.com. site/assets/js/tally.js sends the events.
//
//   POST /tally   { page, source, device, events: [[event, detail], ...] } -> 204
//
// Each event adds 1 to a daily count. The caller's address is the rate
// limiter's key and goes nowhere else. Never log a request or an error here.

const ORIGINS = ["https://doglegdata.com", "https://www.doglegdata.com"];
const DEVICES = ["phone", "tablet", "computer"];
const MAX_BODY_BYTES = 4096;
const MAX_EVENTS = 40;
const BOT = /bot|crawl|spider|headless|lighthouse|preview/i;
const PAGE = /^\/[a-z0-9/-]{0,79}$/;
const SOURCE = /^[a-z0-9._/-]{1,60}$/;

// Every event we count, and what its detail may say.
const EVENTS = new Map([
  ["visit", /^(first|same-day|1-day|2-7-days|8-30-days|31-days-up)$/], // since this browser's last visit
  ["month", /^$/], // this browser's first visit of a calendar month
  ["view", /^(\/[a-z0-9/-]{0,79})?$/], // the page before it on our site, "" from outside
  ["use", /^$/],
  ["game", /^(regular|major|famous|practice|past|again) (start|[1-9])$/], // a round started, or this hole finished
  ["share", /^[a-z][a-z0-9-]{0,39}$/], // link, cite, text or the button's id
  ["out", /^(?=.{4,80}$)[a-z0-9-]+(\.[a-z0-9-]+)+$/], // the other site's hostname
]);

const ADD = `
  INSERT INTO counts (day, event, page, detail, source, device, country, n) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT (day, event, page, detail, source, device, country) DO UPDATE SET n = n + excluded.n`;

export default {
  async fetch(request, env) {
    if (request.method !== "POST") return answer(405, { allow: "POST" });
    if (!ORIGINS.includes(request.headers.get("origin"))) return answer(403);
    if (BOT.test(request.headers.get("user-agent") ?? "")) return answer(204);
    try {
      return answer(await count(request, env));
    } catch {
      return answer(503);
    }
  },
};

async function count(request, env) {
  if (!(await underLimit(request, env))) return 429;
  const text = await readBody(request);
  if (text === null) return 413;
  const tally = parseTally(text);
  if (!tally) return 400;

  const { page, source, device, events } = tally;
  const day = new Date().toISOString().slice(0, 10);
  const country = /^[A-Z]{2}$/.test(request.cf?.country) ? request.cf.country : "XX";
  // The same event twice in one body is one row to write. D1's free plan counts writes.
  const times = new Map();
  for (const event of events) {
    const key = JSON.stringify(event);
    times.set(key, (times.get(key) ?? 0) + 1);
  }
  const add = env.DB.prepare(ADD);
  await env.DB.batch([...times].map(([key, n]) => {
    const [event, detail] = JSON.parse(key);
    return add.bind(day, event, page, detail, source, device, country, n);
  }));
  return 204;
}

// No limiter, or one that fails, lets the call through.
async function underLimit(request, env) {
  if (!env.LIMITER) return true;
  try {
    const { success } = await env.LIMITER.limit({ key: request.headers.get("cf-connecting-ip") ?? "none" });
    return success;
  } catch {
    return true;
  }
}

/** The body as text, or null once it passes the limit. Counts bytes, since a caller can leave out content-length. */
async function readBody(request) {
  const decoder = new TextDecoder();
  let text = "";
  let size = 0;
  for await (const chunk of request.body ?? []) {
    size += chunk.byteLength;
    if (size > MAX_BODY_BYTES) return null; // leaving the loop cancels the stream
    text += decoder.decode(chunk, { stream: true });
  }
  return text + decoder.decode();
}

/** The body as { page, source, device, events }, or null. Drops an event it does not know, so a newer page still counts. */
function parseTally(text) {
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    return null;
  }
  const { page, source, device, events } = body ?? {};
  const ok = isText(page, PAGE) && isText(source, SOURCE) && DEVICES.includes(device) && Array.isArray(events) && events.length <= MAX_EVENTS;
  if (!ok) return null;
  const known = events.filter((e) => Array.isArray(e) && e.length === 2 && isText(e[1], EVENTS.get(e[0])));
  return known.length ? { page, source, device, events: known } : null;
}

const isText = (value, pattern) => typeof value === "string" && pattern !== undefined && pattern.test(value);

function answer(status, headers = {}) {
  return new Response(null, { status, headers: { "cache-control": "no-store", ...headers } });
}
