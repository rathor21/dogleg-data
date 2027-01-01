#!/usr/bin/env node
// How people putt in Nine Greens, and whether its scale of levels fits them.
//
//   node scripts/scores/report.mjs [--file stats.json]
//
// Reads https://scores.doglegdata.com/stats, or the same JSON from a file, and
// prints Markdown. Exit 2 means it could not read. It draws no conclusion from
// fewer than 100 rounds or 30 players. A player counts once for each round.
// /stats keeps every round ever played, so only rounds under the newest row of RULES
// get a verdict on the scale or a fact for a post. Older rows keep their tables.
//
// It goes through curl, as scripts/org/traffic.mjs does: node's fetch skips the proxy.

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { LEVELS, RULES } from "../../site/nine-greens/greens.js";

const STATS = "https://scores.doglegdata.com/stats";
const ENOUGH = { rounds: 100, players: 30 };
const MIDDLE = 15; // where the median level should sit
const NEAR = 5; // levels. A putt is worth 3, so a gap under two putts says little
const MOST_PAST_30 = 0.1, MOST_AT_BEST = 0.05; // shares of rounds
const PAST_30 = 31, BEST = -10;
const NEWEST = RULES.at(-1).key; // from the game: /stats leaves a new row out until it has 20 rounds
const GAMES = { regular: "Today's nine", major: "The Major", famous: "Famous putt" };

const percent = (share) => `${Math.round(100 * share)}%`;
const count = (n, word) => `${n.toLocaleString("en-US")} ${word}${n === 1 ? "" : "s"}`;
const table = (head, rows) => [head, head.map((_, i) => (i ? "---:" : "---")), ...rows].map((cells) => `| ${cells.join(" | ")} |`).join("\n");
const missesEnough = (l) => l.leave_ft !== null && l.misses >= ENOUGH.rounds;
const enough = (g) => g.rounds >= ENOUGH.rounds && g.players >= ENOUGH.players;
const levelName = (n) => (n >= PAST_30 ? "past 30" : n < 0 ? `+${-n}` : n === 0 ? "scratch" : String(n));
const sample = (g) => `${count(g.rounds, "round")}, ${count(g.players, "player")}`;

/** A spread as [value, rounds] rows, lowest value first. */
const rowsOf = (spread) => Object.entries(spread).map(([at, n]) => [Number(at), n]).sort((a, b) => a[0] - b[0]);
const total = (rows) => rows.reduce((sum, [, n]) => sum + n, 0);
/** The lower middle value, so it is always one that somebody had. */
function median(rows) {
  let left = total(rows) / 2;
  return rows.find(([, n]) => (left -= n) <= 0)[0];
}
const share = (rows, test) => total(rows.filter(([at]) => test(at))) / total(rows);

function levels(g, newest) {
  const rows = rowsOf(g.levels), n = total(rows);
  if (!n) return g.mode === "famous" ? "A famous putt has no level." : "No round here came with its level.";
  const bands = LEVELS.map(([best, worst, , name]) => {
    const [lo, hi] = best === null ? [PAST_30, PAST_30] : [best, worst], had = total(rows.filter(([at]) => at >= lo && at <= hi));
    return [`${levelName(lo)}${lo === hi ? "" : ` to ${levelName(hi)}`}, ${name}`, had, percent(had / n)];
  });
  return `${table(["Level", "Rounds", "Share"], bands)}\n\n${g.rules === newest ? scale(rows, { rounds: n, players: g.players }) : `**Old rules, not judged:** the game now has rules ${newest}.`}`;
}

function scale(rows, g) {
  if (!enough(g)) return `**Too little data to judge the scale:** ${sample(g)}. It takes ${ENOUGH.rounds} rounds and ${ENOUGH.players} players.`;
  const middle = median(rows), past = share(rows, (at) => at === PAST_30), best = share(rows, (at) => at === BEST);
  const faults = [
    Math.abs(middle - MIDDLE) > NEAR && `the median is ${middle > MIDDLE ? "worse" : "better"} than ${MIDDLE} by more than ${NEAR}`,
    past > MOST_PAST_30 && `more than ${percent(MOST_PAST_30)} land past 30`,
    best > MOST_AT_BEST && `more than ${percent(MOST_AT_BEST)} land on +10`,
  ].filter(Boolean);
  return `**${faults.length ? `The scale is off:** ${faults.join(", and ")}.` : "The scale fits:** no sign that it is off."} Median level ${levelName(middle)} against ${MIDDLE}. Past 30: ${percent(past)}. At +10: ${percent(best)}. From ${sample(g)}.`;
}

function lengths(g) {
  const known = g.lengths.filter(enough).sort((a, b) => b.average_putts - a.average_putts);
  if (!known.length) return `**Too little data on putts by length.** It takes ${ENOUGH.rounds} rounds and ${ENOUGH.players} players from one length.`;
  return `${table(["First putt", "Putts to hole out", "One-putts", "Three-putts or worse", "Average leave", "Misses that stop short", "Rounds"], known.map((l) => [
    `${l.ft} ft`, l.average_putts.toFixed(2), percent(l.one_putt_rate), percent(l.three_putt_rate),
    missesEnough(l) ? `${l.leave_ft.toFixed(1)} ft` : "too few misses", missesEnough(l) ? percent(l.short_rate) : "too few misses", l.rounds,
  ]))}\n\nCostliest first. ${known.length < g.lengths.length ? "Lengths with too few rounds are not in the table." : ""}`.trim();
}

/** Lines that could carry a post or a page, each with its sample. */
function facts(g) {
  if (!enough(g)) return [];
  const game = GAMES[g.mode], putts = rowsOf(g.putts), known = g.lengths.filter(enough), missed = known.filter(missesEnough);
  const top = (list, by) => list.reduce((a, b) => (by(b) > by(a) ? b : a)), from = (l) => `(${sample(l)})`;
  const [usual, had] = top(putts, ([, n]) => n), lines = [`${game}: the most common score is ${count(usual, "putt")}, in ${percent(had / g.rounds)} of rounds (${sample(g)}).`];
  if (known.length) {
    const even = top(known, (l) => -Math.abs(l.one_putt_rate - 0.5)), three = top(known, (l) => l.three_putt_rate);
    lines.push(`${game}: from ${even.ft} ft, ${percent(even.one_putt_rate)} of first putts drop, the nearest to a coin flip ${from(even)}.`);
    lines.push(`${game}: most three-putts come from ${three.ft} ft, on ${percent(three.three_putt_rate)} of tries ${from(three)}.`);
  }
  if (missed.length) {
    const lean = top(missed, (l) => Math.abs(l.short_rate - 0.5)), short = lean.short_rate >= 0.5;
    lines.push(`${game}: from ${lean.ft} ft, ${percent(short ? lean.short_rate : 1 - lean.short_rate)} of misses stop ${short ? "short of" : "past"} the hole (${lean.misses.toLocaleString("en-US")} misses in ${sample(lean)}).`);
  }
  return lines;
}

export function format({ made, groups, left_out }, newest = NEWEST) {
  if (!made) return "# How people putt in Nine Greens\n\nThe service has not worked out its numbers yet. No conclusion.\n";
  const order = Object.keys(GAMES), sorted = [...groups].sort((a, b) => order.indexOf(a.mode) - order.indexOf(b.mode) || (b.rules ?? 0) - (a.rules ?? 0)), posts = sorted.filter((g) => g.rules === newest).flatMap(facts);
  const left = left_out.groups || left_out.lengths ? `The service left out ${count(left_out.groups, "group")} (${count(left_out.rounds, "round")}) and ${count(left_out.lengths, "putt length")} under 20 rounds or 10 players.` : "The service left nothing out.";
  return `# How people putt in Nine Greens

Worked out ${made.slice(0, 16).replace("T", " ")} UTC. ${left} This is a game, so none of it says how people putt on real greens.
${sorted.map((g) => `
## ${GAMES[g.mode]}, ${g.rules === null ? "rounds stored without their rules" : `rules ${g.rules}`}

${sample(g)}. One-putts on ${percent(g.one_putt_rate)} of holes, three-putts or worse on ${percent(g.three_putt_rate)}.${g.average_miss_ft === null ? "" : ` First putts that miss stop ${g.average_miss_ft.toFixed(1)} ft away on average.`}

${levels(g, newest)}

${lengths(g)}
`).join("")}
## Worth a post or a page

${posts.length ? posts.map((line) => `- ${line}`).join("\n") : `Too little data. It takes ${ENOUGH.rounds} rounds and ${ENOUGH.players} players in one game under rules ${newest}, the newest.`}
`;
}

function main(args) {
  const { values } = parseArgs({ args, options: { file: { type: "string" } } });
  const text = values.file ? readFileSync(values.file, "utf8") : execFileSync("curl", ["-sSf", "-m", "30", STATS], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  console.log(format(JSON.parse(text)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exit(2);
  }
}
