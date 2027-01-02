// Score service for Nine Greens: one counted round a day for each player and
// mode, that player's rounds over time, the "You vs. everyone" totals, and the
// groups in which friends see each other's rounds.
//
//   POST /round   { day, mode, scores, player, extra? } -> { rounds, totals, one_putts, counted, yours, history, groups }
//   POST /groups  { day, player?, code? }     -> { groups }, the caller's and the one in code
//   POST /join    { day, player, code, name } -> the same, once the caller is in
//   POST /leave   { day, player, code }       -> the same, once the caller is out
//   POST /forget  { player } -> { forgotten }
//   GET  /stats   -> { made, groups, left_out }, over many players at once
//   each minute   add new rounds to the summary rows
//   once an hour  work out /stats
//
// A player id is all it takes to read or delete that player's rounds, and to act
// for them in their groups. It leaves here in the caller's own cookie and nowhere
// else: no body, no error, no log.
// The caller's address is the rate limiter's key and goes nowhere else. Never
// log a request or an error here.

const ORIGINS = ["https://doglegdata.com", "https://www.doglegdata.com"];
const HOLES_IN = { regular: 9, major: 9, famous: 1 };
const HOLES = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const HISTORY = 400;
const MAX_BODY_BYTES = 1024; // the page keeps a round under 1,000
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const PLAYER_ID = /^[A-Za-z0-9_-]{16,64}$/;

const MOST_MEMBERS = 100; // in a group
const MOST_GROUPS = 10; // for a player
const CARD_DAYS = 8; // the day asked for and the 7 before it
// A member's row keeps two days more: callers' dates are up to two days apart.
const KEPT_DAYS = CARD_DAYS + 2;
const GROUP_CODE = /^[a-z0-9]{12}$/;
// Default_Ignorable_Code_Point is the characters that print nothing. Some of them
// count as letters or marks, such as the Hangul filler.
const NAME = /^(?:(?!\p{Default_Ignorable_Code_Point})[\p{L}\p{M}\p{Nd} .'’-]){1,16}$/u;
const LETTER_OR_DIGIT = /[\p{L}\p{Nd}]/u;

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
  INSERT INTO rounds (player, day, mode, scores, rules, level, miss_ft, secs, detail)
  VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
  ON CONFLICT (player, day, mode) DO NOTHING
  RETURNING 1`;

// The page sends today's round again each time its card opens. A round stored
// without its extras takes them then, once.
const FILL = `
  UPDATE rounds SET rules = ?5, level = ?6, miss_ft = ?7, secs = ?8, detail = ?9
  WHERE player = ?1 AND day = ?2 AND mode = ?3 AND scores = ?4 AND rules IS NULL`;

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

// ---------------------------------------------------------------- groups

const READ_CODES = "SELECT code FROM members WHERE player = ? ORDER BY code";

// RENAME and JOIN run in one transaction. A member gets the new name, in a full
// group too, and JOIN then changes nothing for them.
const RENAME = "UPDATE members SET name = ?3 WHERE code = ?1 AND player = ?2 AND name <> ?3";

// The caps are part of the insert, so two joins at once cannot both take the last place.
// A new member brings the round they have already played that day.
const JOIN = `
  INSERT INTO members (code, player, name, since, place, cards)
  SELECT ?1, ?2, ?3, ?4, last + 1,
    (SELECT json_group_object(day, scores) FROM rounds WHERE player = ?2 AND day >= ?4 AND mode = 'regular')
  FROM (SELECT count(*) AS n, coalesce(max(place), 0) AS last FROM members WHERE code = ?1)
  WHERE n < ${MOST_MEMBERS} AND (SELECT count(*) FROM members WHERE player = ?2) < ${MOST_GROUPS}
  ON CONFLICT (code, player) DO NOTHING`;

const LEAVE = "DELETE FROM members WHERE code = ? AND player = ?";
const LEAVE_ALL = "DELETE FROM members WHERE player = ?";

// Puts a round on the player's row in each of their groups. Like QUEUE, it runs before
// STORE in one transaction, so the cards change only with the round STORE keeps. ?4 is
// the oldest day worth keeping.
const DEAL = `
  UPDATE members SET cards = (
    SELECT json_group_object(key, value) FROM (
      SELECT key, value FROM json_each(members.cards) WHERE key >= ?4
      UNION ALL SELECT ?2, ?3
    )
  )
  WHERE player = ?1 AND since <= ?2
    AND NOT EXISTS (SELECT 1 FROM rounds WHERE player = ?1 AND day = ?2 AND mode = 'regular')`;

// The members of the caller's groups and of the one in ?2, one row read for each. Either
// may be null, which matches nothing. An ORDER BY would read every row a second time.
const READ_GROUPS = `
  SELECT m.code, m.name, m.place, m.cards, m.player = ?1 AS you
  FROM (SELECT code FROM members WHERE player = ?1 UNION SELECT ?2) AS mine
  CROSS JOIN members AS m ON m.code = mine.code`;

// ---------------------------------------------------------------- /stats

const LEAST_ROUNDS = 20; // a smaller group stays out of /stats
const LEAST_PLAYERS = 10;
// Working it out reads every round, near 26 rows each in D1's count. Past about 2,700
// rounds it runs less often than once an hour, and so stays under 2 million reads a day.
const READS_A_ROUND = 30;
const READS_AN_HOUR = 80_000;
const STATS_SECONDS = 15 * 60; // that a browser may keep the answer

// Takes the turn to work out /stats, or changes nothing. A job that dies has
// taken its turn all the same, so a fault costs one try an hour and not sixty.
const CLAIM = `
  INSERT INTO stats (id, due) VALUES (1, ?2)
  ON CONFLICT (id) DO UPDATE SET due = ?2 WHERE due <= ?1
  RETURNING 1`;

const eachHole = (test) => HOLES.map((h) => `(substr(scores, ${h}, 1) ${test})`).join(" + ");

const GROUPS = `
  SELECT mode, rules, count(*) AS rounds, count(DISTINCT player) AS players,
    avg(miss_ft) AS miss_ft, count(miss_ft) AS missed, count(DISTINCT CASE WHEN miss_ft IS NOT NULL THEN player END) AS missers,
    sum(length(scores)) AS holes,
    sum(${eachHole("= '1'")}) AS ones, sum(${eachHole(">= '3'")}) AS threes
  FROM rounds GROUP BY mode, rules`;

// How many rounds had each number of putts, each level and each average miss, in steps of half a foot.
const SPREADS = `
  WITH cells AS MATERIALIZED (
    SELECT mode, rules, ${eachHole("+ 0")} AS putts, level, floor(miss_ft * 2) / 2 AS miss, count(*) AS n
    FROM rounds GROUP BY mode, rules, putts, level, miss
  )
  ${["putts", "level", "miss"].map((of) => `
    SELECT mode, rules, '${of}' AS spread, ${of} AS at, sum(n) AS n FROM cells
    WHERE ${of} IS NOT NULL GROUP BY mode, rules, ${of}`).join(" UNION ALL ")}`;

const LENGTHS = `
  WITH firsts AS (
    SELECT mode, rules, player, day, CAST(round(value ->> 0) AS INTEGER) AS ft,
      value ->> 1 AS past, value ->> 2 AS wide, value ->> 3 AS holed, substr(scores, key + 1, 1) + 0 AS putts
    FROM rounds, json_each(detail)
    WHERE detail IS NOT NULL
  )
  SELECT mode, rules, ft, count(DISTINCT player || day) AS rounds, count(DISTINCT player) AS players,
    count(*) AS holes, sum(putts) AS putts, sum(putts = 1) AS ones, sum(putts >= 3) AS threes, sum(NOT holed) AS misses,
    count(DISTINCT CASE WHEN NOT holed THEN player END) AS missers,
    avg(CASE WHEN NOT holed THEN sqrt(past * past + wide * wide) END) AS leave_ft, sum(NOT holed AND past < 0) AS short
  FROM firsts GROUP BY mode, rules, ft ORDER BY ft`;

const KEEP_STATS = "UPDATE stats SET body = ?, due = ? WHERE id = 1";
const READ_STATS = "SELECT body FROM stats WHERE id = 1";

// What runs for each path, and the binding that limits it. Somebody who only opened
// a group's link has no id yet, so /groups does without one. A browser asks permission
// before it sends application/json to another host, and never for text/plain. So the
// group paths take their JSON as text too, which saves a call and a round trip each
// time. Another site still gets a 403: the check of the origin is what keeps it out.
const PATHS = {
  "/round": { handle: postRound, limiter: "LIMITER" },
  "/forget": { handle: postForget, limiter: "LIMITER" },
  "/groups": { handle: postGroups, limiter: "GROUP_LIMITER", asText: true, playerOptional: true },
  "/join": { handle: postJoin, limiter: "GROUP_LIMITER", asText: true },
  "/leave": { handle: postLeave, limiter: "GROUP_LIMITER", asText: true },
};

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === "/stats") return getStats(request, env);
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
    await makeStats(env.DB, Date.now());
  },
};

/** The checks every POST path shares. The cookie's id wins over the body's. */
async function post(request, env, { handle, limiter, asText, playerOptional }) {
  if (!(await underLimit(request, env[limiter]))) return [429, { error: "too many calls" }];
  if (!(asText ? /^(application\/json|text\/plain)\s*(;|$)/i : /^application\/json\s*(;|$)/i).test(request.headers.get("content-type") ?? "")) {
    return [400, { error: "send JSON" }];
  }
  const text = await readBody(request);
  if (text === null) return [413, { error: "too long" }];
  const body = parseObject(text);
  if (!body) return [400, { error: "send a JSON object" }];
  const player = cookiePlayer(request) ?? goodPlayer(body.player);
  if (!player && !(playerOptional && missing(body.player))) return [400, { error: "no player" }];
  return handle(env.DB, player, body);
}

async function postRound(db, player, body) {
  if (!isRound(body)) return [400, { error: "not a round" }];
  const { day, mode } = body;
  const row = [player, day, mode, body.scores.join("")];
  const extra = goodExtra(body);
  const full = [...row, ...(extra ?? [null, null, null, null, null])];
  const deal = mode === "regular" ? [db.prepare(DEAL).bind(player, day, row[3], daysBefore(day, KEPT_DAYS - 1))] : [];
  const [stored, summary, history, codes] = (await db.batch([
    ...deal,
    db.prepare(QUEUE).bind(...row),
    db.prepare(STORE).bind(...full),
    db.prepare(READ_SUMMARY).bind(day, mode),
    db.prepare(READ_HISTORY).bind(player),
    db.prepare(READ_CODES).bind(player),
    ...(extra ? [db.prepare(FILL).bind(...full)] : []),
  ])).slice(deal.length + 1);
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
      groups: codes.results.map((r) => r.code),
    },
    keepPlayer(player),
  ];
}

// A round still in the queue stays there and counts. The day's totals come out
// the same whether the job ran before the player asked or after.
async function postForget(db, player) {
  const [{ results }] = await db.batch([db.prepare(FORGET).bind(player), db.prepare(LEAVE_ALL).bind(player)]);
  return [200, { forgotten: results.length }, { "set-cookie": `${COOKIE}=; Max-Age=0; ${COOKIE_RULES}` }];
}

async function postGroups(db, player, { day, code }) {
  if (!openDays().includes(day) || !(missing(code) || isCode(code))) return [400, { error: "not a group" }];
  return [200, await groupsAfter(db, [], player, day, code ?? null)];
}

async function postJoin(db, player, { day, code, name: typed }) {
  if (!openDays().includes(day) || !isCode(code)) return [400, { error: "not a group" }];
  const name = goodName(typed);
  if (!name) return [400, { error: "not a name" }];
  const join = [db.prepare(RENAME).bind(code, player, name), db.prepare(JOIN).bind(code, player, name, day)];
  return [200, await groupsAfter(db, join, player, day, code), keepPlayer(player)];
}

async function postLeave(db, player, { day, code }) {
  if (!openDays().includes(day) || !isCode(code)) return [400, { error: "not a group" }];
  return [200, await groupsAfter(db, [db.prepare(LEAVE).bind(code, player)], player, day, code)];
}

/** The answer of the three group paths, read in one transaction with the changes before it. The caller's
 *  groups come in the order of their codes, then the one in `code` if they are not in it. */
async function groupsAfter(db, changes, player, day, code) {
  const read = db.prepare(READ_GROUPS).bind(player, code);
  const { results } = (await db.batch([...changes, read])).at(-1);
  const first = daysBefore(day, CARD_DAYS - 1);
  const shown = (cards) => Object.fromEntries(Object.entries(JSON.parse(cards)).filter(([d]) => d >= first && d <= day));
  results.sort((a, b) => (a.code < b.code ? -1 : a.code > b.code ? 1 : a.place - b.place));
  const groups = [...Map.groupBy(results, (row) => row.code)].map(([of, rows]) => ({
    code: of,
    joined: rows.some((row) => row.you === 1),
    members: rows.map((row) => ({ name: row.name, you: row.you === 1, cards: shown(row.cards) })),
  }));
  if (code && !groups.some((g) => g.code === code)) groups.push({ code, joined: false, members: [] }); // nobody is in it
  return { groups: [...groups.filter((g) => g.joined), ...groups.filter((g) => !g.joined)] };
}

// No limiter, or one that fails, lets the call through. The game matters more
// than the limit, and the free plan stops a flood at its daily allowance.
async function underLimit(request, limiter) {
  if (!limiter) return true;
  try {
    const { success } = await limiter.limit({ key: request.headers.get("cf-connecting-ip") ?? "none" });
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

const missing = (v) => v === undefined || v === null;

const goodPlayer = (id) => (typeof id === "string" && PLAYER_ID.test(id) ? id : null);

/** The id in the caller's cookie, or null. A damaged one counts as none. */
function cookiePlayer(request) {
  const pairs = (request.headers.get("cookie") ?? "").split(";").map((pair) => pair.trim());
  return goodPlayer(pairs.find((pair) => pair.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1));
}

const keepPlayer = (player) => ({ "set-cookie": `${COOKIE}=${player}; Max-Age=${COOKIE_SECONDS}; ${COOKIE_RULES}` });

const isCode = (code) => typeof code === "string" && GROUP_CODE.test(code);

/** The name as the row keeps it, with no space at the ends and one at a time between words. Null when it breaks a rule. */
function goodName(typed) {
  if (typeof typed !== "string") return null;
  const name = typed.normalize("NFC").replace(/ +/g, " ").replace(/^ | $/g, "");
  return NAME.test(name) && LETTER_OR_DIGIT.test(name) ? name : null;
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

const within = (v, lo, hi) => typeof v === "number" && v >= lo && v <= hi;
const whole = (v, lo, hi) => Number.isInteger(v) && within(v, lo, hi);

/** The extras as the row keeps them: rules, level, miss_ft, secs, detail. Null when they are missing or any one breaks a rule. */
function goodExtra({ mode, scores, extra }) {
  if (extra === null || typeof extra !== "object") return null;
  const { rules, level = null, miss_ft = null, secs = null, detail = null } = extra;
  const good =
    whole(rules, 1, 99) &&
    (level === null || (mode !== "famous" && whole(level, -10, 31))) &&
    (miss_ft === null || within(miss_ft, 0, 999)) &&
    (secs === null || whole(secs, 0, DAY_MS / 1000)) &&
    (detail === null || (Array.isArray(detail) && detail.length === scores.length && detail.every((hole, i) => isFirstPutt(hole, scores[i]))));
  return good ? [rules, level, miss_ft, secs, detail && JSON.stringify(detail)] : null;
}

/** One entry of detail: see migrations/0002_details.sql. A first putt is holed when the hole took one putt, and only then. */
function isFirstPutt(hole, putts) {
  if (!Array.isArray(hole) || hole.length !== 6) return false;
  const [ft, past, wide, holed, pace, aim] = hole;
  if (!within(ft, 1, 200) || holed !== (putts === 1 ? 1 : 0)) return false;
  if (holed) return past === 0 && wide === 0 && pace === null && aim === null;
  return within(past, -999, 999) && within(wide, -999, 999) && [pace, aim].every((v) => v === null || within(v, -999, 999));
}

const ymd = (ms) => new Date(ms).toISOString().slice(0, 10).replaceAll("-", "");

/** Yesterday, today and tomorrow in UTC, as YYYYMMDD. A player's local date is always one of them. */
const openDays = () => [-1, 0, 1].map((n) => ymd(Date.now() + n * DAY_MS));

const daysBefore = (day, n) => ymd(Date.parse(day.replace(/(....)(..)(..)/, "$1-$2-$3")) - n * DAY_MS);

function answer(status, body, headers = {}) {
  return Response.json(body, { status, headers: { "cache-control": "no-store", ...headers } });
}

// ---------------------------------------------------------------- /stats

/** Public, and the same for everyone. One row read a call, so it needs no limiter. */
async function getStats(request, env) {
  const open = { "access-control-allow-origin": "*" };
  if (request.method !== "GET") return answer(405, { error: "use GET" }, { ...open, allow: "GET" });
  try {
    const [{ results }] = await env.DB.batch([env.DB.prepare(READ_STATS)]);
    const body = results[0]?.body ? JSON.parse(results[0].body) : statsFrom([], [], []);
    return answer(200, body, { ...open, "cache-control": `public, max-age=${STATS_SECONDS}` });
  } catch {
    return answer(503, { error: "try again later" }, open);
  }
}

/** Works out /stats when it is due. */
async function makeStats(db, now) {
  const [claimed] = await db.batch([db.prepare(CLAIM).bind(now, now + HOUR_MS)]);
  if (!claimed.results.length) return;
  const [groups, spreads, lengths] = await db.batch([GROUPS, SPREADS, LENGTHS].map((sql) => db.prepare(sql)));
  const rounds = groups.results.reduce((n, g) => n + g.rounds, 0);
  const wait = HOUR_MS * Math.max(1, (rounds * READS_A_ROUND) / READS_AN_HOUR);
  const body = { ...statsFrom(groups.results, spreads.results, lengths.results), made: new Date(now).toISOString() };
  await db.batch([db.prepare(KEEP_STATS).bind(JSON.stringify(body), Math.round(now + wait))]);
}

const to3 = (x) => (x === null ? null : Math.round(x * 1000) / 1000);
const bigEnough = ({ rounds, players }) => rounds >= LEAST_ROUNDS && players >= LEAST_PLAYERS;

/** The answer to /stats from the rows of GROUPS, SPREADS and LENGTHS. */
function statsFrom(groups, spreads, lengths) {
  const [kept, small] = [groups.filter(bigEnough), groups.filter((g) => !bigEnough(g))];
  const isIn = (g) => (row) => row.mode === g.mode && row.rules === g.rules;
  const group = (g) => {
    const mine = spreads.filter(isIn(g)), spread = (of) => Object.fromEntries(mine.filter((s) => s.spread === of).map((s) => [s.at, s.n]));
    const missed = bigEnough({ rounds: g.missed, players: g.missers });
    return {
      mode: g.mode, rules: g.rules, rounds: g.rounds, players: g.players,
      putts: spread("putts"), levels: spread("level"), miss_ft: missed ? spread("miss") : {}, average_miss_ft: missed ? to3(g.miss_ft) : null,
      one_putt_rate: to3(g.ones / g.holes), three_putt_rate: to3(g.threes / g.holes),
      lengths: lengths.filter(isIn(g)).filter(bigEnough).map(length),
    };
  };
  const length = (l) => {
    const missed = bigEnough({ rounds: l.misses, players: l.missers });
    return {
      ft: l.ft, rounds: l.rounds, players: l.players, misses: l.misses,
      average_putts: to3(l.putts / l.holes), one_putt_rate: to3(l.ones / l.holes), three_putt_rate: to3(l.threes / l.holes),
      leave_ft: missed ? to3(l.leave_ft) : null, short_rate: missed ? to3(l.short / l.misses) : null,
    };
  };
  return {
    made: null,
    groups: kept.map(group),
    left_out: {
      groups: small.length, rounds: small.reduce((n, g) => n + g.rounds, 0),
      lengths: lengths.filter((l) => !bigEnough(l) && kept.some((g) => isIn(g)(l))).length,
    },
  };
}
