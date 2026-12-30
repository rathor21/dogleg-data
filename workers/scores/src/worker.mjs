// Score service for Nine Greens: one counted round a day for each player and
// mode, that player's rounds over time, and the "You vs. everyone" totals.
//
//   POST /round   { day, mode, scores, player } -> { rounds, totals, one_putts, counted, yours, history }
//   POST /forget  { player } -> { forgotten }
//   each minute   add new rounds to the summary rows
//
// A player id is all it takes to read or delete that player's rounds. It leaves
// here in the caller's own cookie and nowhere else: no body, no error, no log.
// The caller's address is the rate limiter's key and goes nowhere else. Never
// log a request or an error here.

const ORIGINS = ["https://doglegdata.com", "https://www.doglegdata.com"];
const HOLES_IN = { regular: 9, major: 9, famous: 1 };
const HOLES = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const HISTORY = 400;
const MAX_BODY_BYTES = 1024; // a round with the longest id takes under 200
const DAY_MS = 24 * 60 * 60 * 1000;
const PLAYER_ID = /^[A-Za-z0-9_-]{16,64}$/;

// __Host- makes the browser refuse the cookie unless it is Secure, for the whole
// path and for this host alone. Browsers keep a cookie 400 days at most.
const COOKIE = "__Host-player";
const COOKIE_RULES = "Path=/; Secure; HttpOnly; SameSite=Lax";
const COOKIE_SECONDS = 400 * 24 * 60 * 60;

// Runs before STORE in one transaction, so a round waits for the job only if it
// is the one STORE keeps.
const QUEUE = `
  INSERT INTO pending (day, mode, scores)
  SELECT ?2, ?3, ?4
  WHERE NOT EXISTS (SELECT 1 FROM rounds WHERE player = ?1 AND day = ?2 AND mode = ?3)`;

const STORE = `
  INSERT INTO rounds (player, day, mode, scores) VALUES (?1, ?2, ?3, ?4)
  ON CONFLICT (player, day, mode) DO NOTHING
  RETURNING 1`;

const READ_SUMMARY = "SELECT rounds, totals, one_putts FROM summary WHERE day = ? AND mode = ?";

// The key read backward, so there is nothing to sort.
const READ_HISTORY = `
  SELECT day, mode, scores FROM rounds WHERE player = ?
  ORDER BY day DESC, mode DESC LIMIT ${HISTORY}`;

const FORGET = "DELETE FROM rounds WHERE player = ? RETURNING 1";

// Adds the waiting rounds to their day and mode. The inner query groups by the
// round's putts, which gives the outer one the totals. A digit past the end of
// scores reads as empty and adds 0, so one hole and nine take the same path.
const FOLD = `
  INSERT INTO summary (day, mode, rounds, totals, one_putts)
  SELECT day, mode, sum(n), json_group_object(putts, n), json_array(${HOLES.map((h) => `sum(h${h})`)})
  FROM (
    SELECT day, mode, count(*) AS n,
      CAST(${HOLES.map((h) => `substr(scores, ${h}, 1)`).join(" + ")} AS TEXT) AS putts,
      ${HOLES.map((h) => `sum(substr(scores, ${h}, 1) = '1') AS h${h}`)}
    FROM pending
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

const EMPTY_QUEUE = "DELETE FROM pending";

const PATHS = { "/round": postRound, "/forget": postForget };

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (!Object.hasOwn(PATHS, pathname)) return answer(404, { error: "not found" });
    const origin = request.headers.get("origin");
    if (!ORIGINS.includes(origin)) return answer(403, { error: "not allowed" });

    const cors = {
      "access-control-allow-origin": origin,
      "access-control-allow-credentials": "true",
      vary: "Origin",
    };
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
      const [status, body, headers] = await post(request, env, PATHS[pathname]);
      return answer(status, body, { ...cors, ...headers });
    } catch {
      return answer(503, { error: "try again later" }, cors);
    }
  },

  // D1 runs a batch as one transaction, and one transaction at a time. Rounds
  // leave the queue as they join the summary or not at all, so a job that dies
  // halfway leaves nothing behind, and an overlapping job finds the queue empty.
  async scheduled(_event, env) {
    await env.DB.batch([env.DB.prepare(FOLD), env.DB.prepare(EMPTY_QUEUE)]);
  },
};

/** The checks both paths share. The cookie's id wins over the body's. */
async function post(request, env, handle) {
  if (!(await underLimit(request, env))) return [429, { error: "too many calls" }];
  if (!/^application\/json\s*(;|$)/i.test(request.headers.get("content-type") ?? "")) {
    return [400, { error: "send JSON" }];
  }
  const text = await readBody(request);
  if (text === null) return [413, { error: "too long" }];
  const body = parseObject(text);
  if (!body) return [400, { error: "send a JSON object" }];
  const player = cookiePlayer(request) ?? goodPlayer(body.player);
  if (!player) return [400, { error: "no player" }];
  return handle(env.DB, player, body);
}

async function postRound(db, player, body) {
  if (!isRound(body)) return [400, { error: "not a round" }];
  const { day, mode } = body;
  const row = [player, day, mode, body.scores.join("")];
  const [, stored, summary, history] = await db.batch([
    db.prepare(QUEUE).bind(...row),
    db.prepare(STORE).bind(...row),
    db.prepare(READ_SUMMARY).bind(day, mode),
    db.prepare(READ_HISTORY).bind(player),
  ]);
  const totals = summary.results[0] ?? { rounds: 0, totals: "{}", one_putts: JSON.stringify(HOLES.map(() => 0)) };
  // Open days are the newest a history can hold, so the round that stands is always in it.
  const standing = history.results.find((r) => r.day === day && r.mode === mode);
  return [
    200,
    {
      rounds: totals.rounds,
      totals: JSON.parse(totals.totals),
      one_putts: JSON.parse(totals.one_putts).slice(0, HOLES_IN[mode]),
      counted: stored.results.length === 1,
      yours: [...standing.scores].map(Number),
      history: history.results.map((r) => [r.day, r.mode, r.scores]),
    },
    { "set-cookie": `${COOKIE}=${player}; Max-Age=${COOKIE_SECONDS}; ${COOKIE_RULES}` },
  ];
}

// A round still in the queue stays there and counts. The day's totals come out
// the same whether the job ran before the player asked or after.
async function postForget(db, player) {
  const [{ results }] = await db.batch([db.prepare(FORGET).bind(player)]);
  return [200, { forgotten: results.length }, { "set-cookie": `${COOKIE}=; Max-Age=0; ${COOKIE_RULES}` }];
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

function parseObject(text) {
  try {
    const body = JSON.parse(text);
    return body !== null && typeof body === "object" ? body : null;
  } catch {
    return null;
  }
}

const goodPlayer = (id) => (typeof id === "string" && PLAYER_ID.test(id) ? id : null);

/** The id in the caller's cookie, or null. A damaged one counts as none. */
function cookiePlayer(request) {
  const pairs = (request.headers.get("cookie") ?? "").split(";").map((pair) => pair.trim());
  return goodPlayer(pairs.find((pair) => pair.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1));
}

function isRound({ day, mode, scores }) {
  return (
    openDays().includes(day) &&
    typeof mode === "string" &&
    Object.hasOwn(HOLES_IN, mode) &&
    Array.isArray(scores) &&
    scores.length === HOLES_IN[mode] &&
    scores.every((putts) => Number.isInteger(putts) && putts >= 1 && putts <= 9)
  );
}

/** Yesterday, today and tomorrow in UTC, as YYYYMMDD. A player's local date is always one of them. */
function openDays() {
  return [-1, 0, 1].map((n) => new Date(Date.now() + n * DAY_MS).toISOString().slice(0, 10).replaceAll("-", ""));
}

function answer(status, body, headers = {}) {
  return Response.json(body, { status, headers: { "cache-control": "no-store", ...headers } });
}
