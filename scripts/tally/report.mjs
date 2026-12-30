#!/usr/bin/env node
// Traffic, tools and the game, from our own counter and the score service.
//
//   node scripts/tally/report.mjs [--days 28] [--end YYYY-MM-DD] [--json]
//
// Covers the full UTC days that end the day before --end (default: today), as
// scripts/org/scoreboard.mjs does, and prints Markdown. --json prints the rows
// it was made from. A rate on fewer than 30 cases prints no percent.
//
// It reads both databases through Cloudflare's D1 query API. The token needs D1
// Read. Set CLOUDFLARE_API_TOKEN, or let the publisher's proxy attach it.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { ACCOUNT_ID, window28 } from "../org/scoreboard.mjs";

const FEW = 30;
const GAME = "/nine-greens/";
const LAST_HOLE = { regular: 9, major: 9, famous: 1, practice: 3, past: 9, again: 9 };
const HOLES = [1, 2, 3, 4, 5, 6, 7, 8, 9];

const shift = (day, n) => new Date(Date.parse(day) + n * 86_400_000).toISOString().slice(0, 10);

/** The days to report on, the same number of days before them, and the last three calendar months. */
export function windows(end = new Date(), days = 28) {
  const last = window28(end).end;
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

// ---------------------------------------------------------------- the page

const percent = (n, of) => `${Math.round((100 * n) / of)}%`;
const rate = (n, of) => (of < FEW ? `too few to read (${n} of ${of})` : `${percent(n, of)} (${n} of ${of})`);
const table = (head, rows) => (rows.length
  ? [head, head.map((_, i) => (i ? "---:" : "---")), ...rows].map((cells) => `| ${cells.join(" | ")} |`).join("\n")
  : "Nothing counted.");

export function format({ range, visits: [now], visitsBefore: [then], months, sources, pages, game, gameFrom, hosts, devices, countries, players }) {
  const { start, end, before } = range;
  const month = (name) => {
    const row = months.find((m) => m.month === name) ?? { browsers: 0, days: 0 };
    const open = end.startsWith(name) && shift(end, 1).startsWith(name);
    return [open ? `${name} so far` : name, row.browsers, row.days];
  };

  const rounds = Object.fromEntries(game.map((row) => [row.detail, row.rounds]));
  const funnel = Object.entries(LAST_HOLE).flatMap(([kind, last]) => {
    const starts = rounds[`${kind} start`] ?? 0, at = (hole) => rounds[`${kind} ${hole}`] ?? 0;
    if (!starts && !HOLES.some(at)) return [];
    const holes = HOLES.map((hole) => (hole > last ? "" : starts < FEW ? at(hole) : `${at(hole)} (${percent(at(hole), starts)})`));
    return [[kind, starts, ...holes, rate(at(last), starts)]];
  });

  const retention = players.error ? `Player retention: not read. ${players.error}` : table(["All rounds up to the end date", "Players"], [
    ["Players", players.players],
    ["Played again the next day", rate(players.back_next_day, players.a_day_old)],
    ["Played again within 7 days", rate(players.back_in_week, players.a_week_old)],
  ]);

  return `# Dogleg Data, ${start} to ${end}

${range.days} full days, UTC. The counter keeps daily totals and no reader, so a visit is a browser tab and not a person.

## Visits

${table(["", `${start} to ${end}`, `${before.start} to ${before.end}`], [
    ["Visits", now.visits ?? 0, then.visits ?? 0],
    ["Returning visits", rate(now.returning_visits ?? 0, now.visits ?? 0), rate(then.returning_visits ?? 0, then.visits ?? 0)],
    ["Days with counts", now.days, then.days],
  ])}

${table(["Month", "Unique browsers", "Days with counts"], range.months.map(month))}

## Where visits come from

${table(["Source", "Visits", "Uses", "Rounds started"], sources.map((s) => [s.source, s.visits, s.uses, s.starts]))}

## Pages

${table(["Page", "Views", "Uses", "Uses per 100 views", "Shares"], pages.map((p) => [p.page, p.views, p.uses, p.views < FEW ? "too few to read" : Math.round((100 * p.uses) / p.views), p.shares]))}

## Where rounds stop

Rounds that finished each hole. Percents are of the rounds started.

${table(["Kind", "Start", ...HOLES, "Finished"], funnel)}

## What sends readers to the game

${table(["Page before the game", "Views of the game"], gameFrom.map((p) => [p.page || "from outside the site", p.views]))}

## Clicks to other sites

${table(["Site", "Clicks"], hosts.map((h) => [h.name, h.clicks]))}

${table(["Device", "Visits", "Clicks to other sites"], devices.map((d) => [d.name, d.visits, d.clicks]))}

${table(["Country", "Visits", "Clicks to other sites"], countries.map((c) => [c.name, c.visits, c.clicks]))}

## Players who come back

${retention}
`;
}

// ---------------------------------------------------------------- Cloudflare

const DATABASES = {
  tally: readFileSync(new URL("../../workers/tally/wrangler.jsonc", import.meta.url), "utf8").match(/"database_id":\s*"([^"]+)"/)[1],
  scores: "acfe9fa1-b7ab-4480-9baf-ff6cc27bf613",
};

async function askCloudflare(database, question) {
  const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${ACCOUNT_ID}/d1/database/${DATABASES[database]}/query`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN || "proxy-attaches-the-token"}`,
      "content-type": "application/json",
    },
    body: JSON.stringify(question),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`Cloudflare answered ${response.status} for the ${database} database: ${text.slice(0, 300)}`);
  return JSON.parse(text).result[0].results;
}

async function main(args) {
  const { values } = parseArgs({ args, options: { days: { type: "string", default: "28" }, end: { type: "string" }, json: { type: "boolean", default: false } } });
  const days = Number(values.days), end = values.end ? new Date(`${values.end}T00:00:00Z`) : new Date();
  if (!Number.isInteger(days) || days < 1) throw new Error("--days takes a whole number of days");
  if (Number.isNaN(end.getTime())) throw new Error("--end takes a date as YYYY-MM-DD");
  const data = await gather(askCloudflare, windows(end, days));
  console.log(values.json ? JSON.stringify(data, null, 2) : format(data));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exit(2);
  });
}
