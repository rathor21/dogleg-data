// The questions the reports ask, each with its SQL. Pure: the Worker runs them, and the tests run them on SQLite.

const GAME = "/nine-greens/";

/** A YYYY-MM-DD day, n days later. */
export const shift = (day, n) => new Date(Date.parse(day) + n * 86_400_000).toISOString().slice(0, 10);

/** The days to report on, the same number of days before them, and the last three calendar months. */
export function windows(end = new Date(), days = 28) {
  const last = shift(end.toISOString().slice(0, 10), -1);
  const start = shift(last, 1 - days);
  const month = (back) => new Date(Date.UTC(Number(last.slice(0, 4)), Number(last.slice(5, 7)) - 1 - back, 1)).toISOString().slice(0, 7);
  return { days, start, end: last, before: { start: shift(start, -days), end: shift(start, -1) }, months: [month(2), month(1), month(0)] };
}

// ---------------------------------------------------------------- the questions

const IN_WINDOW = "FROM counts WHERE day BETWEEN ? AND ?";
const sumOf = (test) => `sum(CASE WHEN ${test} THEN n ELSE 0 END)`;

/** Every question for the counter's database, as { sql, params }. */
export function questions({ start, end, before, months }) {
  const visits = (range) => ({
    sql: `SELECT ${sumOf("event = 'visit'")} AS visits, ${sumOf("event = 'visit' AND detail <> 'first'")} AS returning_visits, count(DISTINCT day) AS days ${IN_WINDOW}`,
    params: [range.start, range.end],
  });
  const audience = (column) => ({
    sql: `SELECT ${column} AS name, ${sumOf("event = 'visit'")} AS visits, ${sumOf("event = 'out'")} AS clicks ${IN_WINDOW}
      GROUP BY name HAVING visits + clicks > 0 ORDER BY visits DESC, clicks DESC, name LIMIT 10`,
    params: [start, end],
  });
  return {
    visits: visits({ start, end }),
    visitsBefore: visits(before),
    months: {
      sql: `SELECT substr(day, 1, 7) AS month, ${sumOf("event = 'month'")} AS browsers, count(DISTINCT day) AS days ${IN_WINDOW} GROUP BY 1 ORDER BY 1`,
      params: [`${months[0]}-01`, end],
    },
    sources: {
      sql: `SELECT source, ${sumOf("event = 'visit'")} AS visits, ${sumOf("event = 'use'")} AS uses, ${sumOf("event = 'game' AND detail LIKE '% start'")} AS starts ${IN_WINDOW}
        GROUP BY source ORDER BY visits DESC, uses DESC, source LIMIT 15`,
      params: [start, end],
    },
    pages: {
      sql: `SELECT page, ${sumOf("event = 'view'")} AS views, ${sumOf("event = 'use'")} AS uses, ${sumOf("event = 'share'")} AS shares ${IN_WINDOW}
        GROUP BY page ORDER BY views DESC, page`,
      params: [start, end],
    },
    game: { sql: `SELECT detail, sum(n) AS rounds ${IN_WINDOW} AND event = 'game' GROUP BY detail`, params: [start, end] },
    gameFrom: {
      sql: `SELECT detail AS page, sum(n) AS views ${IN_WINDOW} AND event = 'view' AND page = '${GAME}' GROUP BY detail ORDER BY views DESC, detail`,
      params: [start, end],
    },
    hosts: { sql: `SELECT detail AS name, sum(n) AS clicks ${IN_WINDOW} AND event = 'out' GROUP BY detail ORDER BY clicks DESC, detail LIMIT 10`, params: [start, end] },
    devices: audience("device"),
    countries: audience("country"),
  };
}

/** For the score service's database: who came back, over every round up to the end. rounds.day is the player's own date, YYYYMMDD. */
export function playersQuestion({ end }) {
  return {
    sql: `
      WITH played AS (
        SELECT DISTINCT player, julianday(substr(day, 1, 4) || '-' || substr(day, 5, 2) || '-' || substr(day, 7, 2)) AS day FROM rounds WHERE day <= ?
      ), began AS (
        SELECT player, min(day) AS day FROM played GROUP BY player
      ), back AS (
        SELECT julianday(?) - began.day AS age, max(played.day = began.day + 1) AS next_day, max(played.day BETWEEN began.day + 1 AND began.day + 7) AS week
        FROM began JOIN played USING (player) GROUP BY player
      )
      SELECT count(*) AS players,
        count(CASE WHEN age >= 1 THEN 1 END) AS a_day_old, count(CASE WHEN age >= 1 AND next_day THEN 1 END) AS back_next_day,
        count(CASE WHEN age >= 7 THEN 1 END) AS a_week_old, count(CASE WHEN age >= 7 AND week THEN 1 END) AS back_in_week
      FROM back`,
    params: [end.replaceAll("-", ""), end],
  };
}

/** Asks everything. ask(database, question) returns the rows, with database "tally" or "scores". */
export async function gather(ask, range) {
  const answers = await Promise.all(Object.entries(questions(range)).map(async ([name, question]) => [name, await ask("tally", question)]));
  // The score service has its own database and may be down or not deployed. The rest of the report does not need it.
  const players = await ask("scores", playersQuestion(range)).then(([row]) => row, (error) => ({ error: error.message }));
  return { range, ...Object.fromEntries(answers), players };
}

// ---------------------------------------------------------------- Cloudflare's own count

// Field names checked against the GraphQL API on 2026-12-20.
const ACCOUNT_ID = "c6af44fbe71f53c76d346b2a9a6d0204";
const SITE_TAG = "d97eb73bd45b41629a1ecdc29790eca8";
const QUERY = `query($account: String!, $site: String!, $start: Date!, $end: Date!) {
  viewer { accounts(filter: { accountTag: $account }) {
    total: rumPageloadEventsAdaptiveGroups(limit: 1, filter: { siteTag: $site, date_geq: $start, date_leq: $end, bot: 0 }) { sum { visits } }
    byPath: rumPageloadEventsAdaptiveGroups(limit: 25, orderBy: [sum_visits_DESC], filter: { siteTag: $site, date_geq: $start, date_leq: $end, bot: 0 }) { sum { visits } dimensions { requestPath } }
    byReferrer: rumPageloadEventsAdaptiveGroups(limit: 10, orderBy: [sum_visits_DESC], filter: { siteTag: $site, date_geq: $start, date_leq: $end, bot: 0 }) { sum { visits } dimensions { refererHost } }
  } }
}`;

/** The GraphQL call for real-browser visits from Cloudflare Web Analytics, bots left out. Both days count. */
export const visitsQuestion = ({ start, end }) => ({ query: QUERY, variables: { account: ACCOUNT_ID, site: SITE_TAG, start, end } });
