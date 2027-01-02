#!/usr/bin/env node
// Traffic, tools and the game, from our own counter and the score service.
//
//   node scripts/tally/report.mjs [--days 28] [--end YYYY-MM-DD] [--json]
//
// Covers the full UTC days that end the day before --end (default: today), as
// scripts/org/scoreboard.mjs does, and prints Markdown. --json prints the rows
// it was made from. A rate on fewer than 30 cases prints no percent.
//
// The numbers come from the counter's Worker, through the X relay. scripts/org/traffic.mjs says why.

import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { shift } from "../../workers/tally/src/questions.mjs";
import { traffic } from "../org/traffic.mjs";
import { gameFeatures } from "./features.mjs";

const FEW = 30;
const LAST_HOLE = { regular: 9, major: 9, famous: 1, practice: 3, past: 9, again: 9, sudden: 9, match: 5 };
const HOLES = [1, 2, 3, 4, 5, 6, 7, 8, 9];

// ---------------------------------------------------------------- the page

const percent = (n, of) => `${Math.round((100 * n) / of)}%`;
const rate = (n, of) => (of < FEW ? `too few to read (${n} of ${of})` : `${percent(n, of)} (${n} of ${of})`);
const table = (head, rows) => (rows.length
  ? [head, head.map((_, i) => (i ? "---:" : "---")), ...rows].map((cells) => `| ${cells.join(" | ")} |`).join("\n")
  : "Nothing counted.");

const GAME = "/nine-greens/", MOST_ELSEWHERE = 20;

/** How many page loads used each feature, out of the views since its first use. `known` are the names the game's files have, so the ones nobody uses show too. */
function featuresPart({ features, viewDays }, range, known) {
  if (!features) return "Not read. The counter on Cloudflare is older than this report: deploy `workers/tally/`.";
  if (!features.length) return "Nothing counted.";
  const views = (page, from, to) => viewDays.reduce((t, v) => t + (v.page === page && v.day >= from && v.day <= to ? v.views : 0), 0);
  const later = (a, b) => (a > b ? a : b), { start, end, before } = range;
  const cells = (f) => [rate(f.used, Math.max(f.used, views(f.page, later(f.since, start), end))), f.since > before.end ? "" : rate(f.used_before, Math.max(f.used_before, views(f.page, later(f.since, before.start), before.end))), f.since];
  const heads = ["Used in, of page loads", "The days before", "First used"];
  const game = features.filter((f) => f.page === GAME), rest = features.filter((f) => f.page !== GAME && f.used).slice(0, MOST_ELSEWHERE);
  const used = new Set(features.filter((f) => f.used && /^\/(nine-greens|games)\//.test(f.page)).map((f) => f.name)), unused = known.filter((name) => !used.has(name)); // on any page of the games
  return `The game, by feature. A page load counts a feature once, however often it is used.

${table(["Feature", ...heads], game.map((f) => [f.name, ...cells(f)]))}

Not used once in these days: ${unused.join(", ") || "none"}.

Other pages, the ${MOST_ELSEWHERE} most used:

${table(["Page", "Feature", ...heads], rest.map((f) => [f.page, f.name, ...cells(f)]))}`;
}

export function format({ range, features, viewDays, visits: [now], visitsBefore: [then], months, sources, pages, game, gameFrom, hosts, devices, countries, players, habits }, known = gameFeatures()) {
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
    return [[kind, starts, ...holes, kind === "sudden" ? "" : rate(at(last), starts)]]; // a run of Sudden Death ends on a miss, so nobody finishes it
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

Rounds that finished each hole. Percents are of the rounds started. For sudden, each column is a putt holed in a row.

${table(["Kind", "Start", ...HOLES, "Finished"], funnel)}

## What readers use

${featuresPart({ features, viewDays }, range, known)}

## What sends readers to the game

${table(["Page before the game", "Views of the game"], gameFrom.map((p) => [p.page || "from outside the site", p.views]))}

## Clicks to other sites

${table(["Site", "Clicks"], hosts.map((h) => [h.name, h.clicks]))}

${table(["Device", "Visits", "Clicks to other sites"], devices.map((d) => [d.name, d.visits, d.clicks]))}

${table(["Country", "Visits", "Clicks to other sites"], countries.map((c) => [c.name, c.visits, c.clicks]))}

## Players who come back

${retention}

## Other games, and coming back

${habitsPart(habits, range)}
`;
}

/** Who goes on to another game after today's nine and who comes back, before and since the last change meant to move both. */
function habitsPart(habits, { start, end }) {
  if (!habits) return "Not read. The counter on Cloudflare is older than this report: deploy `workers/tally/`.";
  if (habits.error) return `Not read. ${habits.error}`;
  const { change, nines, firsts } = habits;
  const sides = [false, true].map((since) => {
    const n = nines.find((row) => Boolean(row.since) === since) ?? { nines: 0, players: 0, famous: 0, major: 0, other: 0 };
    const all = firsts.filter((f) => f.day >= change.day === since), sum = (key, days = 0) => all.filter((f) => shift(f.day, days) <= end).reduce((t, f) => t + f[key], 0);
    const also = (key) => (n.players < FEW ? `too few to read (${n[key]} of ${n.nines})` : rate(n[key], n.nines)); // one player's nines are not separate proof, so the players decide
    return { fewest: Math.min(n.players, sum("players")), cells: [n.nines, n.players, also("famous"), also("major"), also("other"), sum("players"), rate(sum("back_next_day", 1), sum("players", 1)), rate(sum("back_in_week", 7), sum("players", 7))] };
  });
  const names = ["Finished nines", "Players who finished one", "Also a famous putt that day", "Also The Major that day", "Also either one", "New players", "Played again the next day", "Played again within 7 days"];
  const [before, since] = sides.map((s) => s.fewest), last = shift(change.day, -1);
  const verdict = before >= FEW && since >= FEW
    ? "Both sides have enough players to compare. Other changes went live in the same weeks, so a gap is a hint and not proof."
    : `**No conclusion.** A comparison takes ${FEW} players on each side, and there are ${before} before and ${since} since.${before < FEW ? " The days before are over, so that side stays too small. Read the days since on their own once they have enough." : ""}`;
  const share = (row, key, days) => (shift(row.day, days) <= end ? `${row[key]} of ${row.players}` : "too early");
  return `${table(["", `Before ${change.what}, to ${last}`, `Since, from ${change.day}`], names.map((name, i) => [name, ...sides.map((s) => s.cells[i])]))}

${verdict}

Rounds the score service has, from players who send their scores. Sudden Death is not among them.

New players by the day they first played, ${start} to ${end}:

${table(["First day", "New players", "Played again the next day", "Within 7 days"], firsts.filter((f) => f.day >= start).map((f) => [f.day, f.players, share(f, "back_next_day", 1), share(f, "back_in_week", 7)]))}`;
}

async function main(args) {
  const { values } = parseArgs({ args, options: { days: { type: "string", default: "28" }, end: { type: "string" }, json: { type: "boolean", default: false } } });
  const days = Number(values.days), end = values.end ? new Date(`${values.end}T00:00:00Z`) : new Date();
  if (!Number.isInteger(days) || days < 1) throw new Error("--days takes a whole number of days");
  if (Number.isNaN(end.getTime())) throw new Error("--end takes a date as YYYY-MM-DD");
  const data = await traffic("report", { days, end: end.toISOString().slice(0, 10) });
  console.log(values.json ? JSON.stringify(data, null, 2) : format(data));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exit(2);
  });
}
