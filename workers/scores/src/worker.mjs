// Score service for Nine Greens, the "You vs. everyone" line.
//
//   POST /round   { day, mode, scores, code } -> { rounds, totals, one_putts }
//   each minute   add new rounds to the summary rows
//
// The caller's address is the rate limiter's key and goes nowhere else. Never
// log a request or an error here.

const ORIGINS = ["https://doglegdata.com", "https://www.doglegdata.com"];
const MODES = ["regular", "major"];
const HOLES = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const MAX_BODY_BYTES = 1024; // a round with the longest code takes under 200
const DAY_MS = 24 * 60 * 60 * 1000;

const INSERT_ROUND = `
  INSERT INTO rounds (day, mode, scores, code) VALUES (?, ?, ?, ?)
  ON CONFLICT (day, mode, code) DO NOTHING`;

const READ_SUMMARY = "SELECT rounds, totals, one_putts FROM summary WHERE day = ? AND mode = ?";

// Adds each round past folded.last_id to its day and mode. The inner query
// groups by the round's putts, which gives the outer one the totals.
// makes SQLite start at the mark by id. Without it the planner picks the UNIQUE
// index and reads every stored round each minute.
const FOLD = `
  INSERT INTO summary (day, mode, rounds, totals, one_putts)
  SELECT day, mode, sum(n), json_group_object(putts, n), json_array(${HOLES.map((h) => `sum(h${h})`)})
  FROM (
    SELECT day, mode, count(*) AS n,
      CAST(${HOLES.map((h) => `substr(scores, ${h}, 1)`).join(" + ")} AS TEXT) AS putts,
      ${HOLES.map((h) => `sum(substr(scores, ${h}, 1) = '1') AS h${h}`)}
    FROM rounds NOT INDEXED
    WHERE id > (SELECT last_id FROM folded)
    GROUP BY day, mode, putts
  )
  WHERE true
  GROUP BY day, mode
  ON CONFLICT (day, mode) DO UPDATE SET
    rounds = rounds + excluded.rounds,
    totals = (
      SELECT json_group_object(key, n) FROM (
        SELECT key, sum(value) AS n FROM (
          SELECT key, value FROM json_each(summary.totals)
          UNION ALL
          SELECT key, value FROM json_each(excluded.totals)
        ) GROUP BY key
      )
    ),
    one_putts = json_array(${HOLES.map(
      (h) => `json_extract(one_putts, '$[${h - 1}]') + json_extract(excluded.one_putts, '$[${h - 1}]')`,
    )})`;

const MOVE_MARK = `
  UPDATE folded SET last_id = (SELECT max(id) FROM rounds)
  WHERE last_id < (SELECT max(id) FROM rounds)`;

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== "/round") return answer(404, { error: "not found" });
    const origin = request.headers.get("origin");
    if (!ORIGINS.includes(origin)) return answer(403, { error: "not allowed" });

    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          ...cors,
          "access-control-allow-methods": "POST",
          "access-control-allow-headers": "content-type",
          "access-control-max-age": "86400",
        },
      });
    }
    if (request.method !== "POST") {
      return answer(405, { error: "use POST" }, { ...cors, allow: "POST, OPTIONS" });
    }
    try {
      const [status, body] = await postRound(request, env);
      return answer(status, body, cors);
    } catch {
      return answer(503, { error: "try again later" }, cors);
    }
  },

  // D1 runs a batch as one transaction, and one transaction at a time. The mark
  // moves with the summaries or not at all, so a job that dies halfway leaves
  // nothing behind, and an overlapping job starts from the moved mark.
  async scheduled(_event, env) {
    await env.DB.batch([env.DB.prepare(FOLD), env.DB.prepare(MOVE_MARK)]);
  },
};

async function postRound(request, env) {
  if (!(await underLimit(request, env))) return [429, { error: "too many calls" }];
  if (!/^application\/json\s*(;|$)/i.test(request.headers.get("content-type") ?? "")) {
    return [400, { error: "send JSON" }];
  }
  const text = await readBody(request);
  if (text === null) return [413, { error: "too long" }];
  const round = parseRound(text);
  if (!round) return [400, { error: "not a round" }];

  const { day, mode, scores, code } = round;
  const [, { results }] = await env.DB.batch([
    env.DB.prepare(INSERT_ROUND).bind(day, mode, scores.join(""), code),
    env.DB.prepare(READ_SUMMARY).bind(day, mode),
  ]);
  const row = results[0];
  if (!row) return [200, { rounds: 0, totals: {}, one_putts: HOLES.map(() => 0) }];
  return [200, { rounds: row.rounds, totals: JSON.parse(row.totals), one_putts: JSON.parse(row.one_putts) }];
}

// No limiter, or one that fails, lets the call through. The game's rank matters
// more than the limit, and the free plan stops a flood at its daily allowance.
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

function parseRound(text) {
  let round;
  try {
    round = JSON.parse(text);
  } catch {
    return null;
  }
  const { day, mode, scores, code } = round ?? {};
  const ok =
    openDays().includes(day) &&
    MODES.includes(mode) &&
    Array.isArray(scores) &&
    scores.length === HOLES.length &&
    scores.every((putts) => Number.isInteger(putts) && putts >= 1 && putts <= 9) &&
    typeof code === "string" &&
    /^[A-Za-z0-9_-]{16,64}$/.test(code);
  return ok ? { day, mode, scores, code } : null;
}

/** Yesterday, today and tomorrow in UTC, as YYYYMMDD. A player's local date is always one of them. */
function openDays() {
  return [-1, 0, 1].map((n) => new Date(Date.now() + n * DAY_MS).toISOString().slice(0, 10).replaceAll("-", ""));
}

function answer(status, body, headers = {}) {
  return Response.json(body, { status, headers: { "cache-control": "no-store", ...headers } });
}
