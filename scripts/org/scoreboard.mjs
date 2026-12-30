#!/usr/bin/env node
// Weekly scoreboard reading for the publisher.
//
//   node scripts/org/scoreboard.mjs [--end YYYY-MM-DD]
//
// Sums real-browser visits from Cloudflare Web Analytics over the 28 full UTC
// days that end the day before --end (default: today), bots excluded. Prints
// one JSON object: total visits, visits per page, top referrers.
//
// The numbers come through the X relay. traffic.mjs says why.

import { fileURLToPath } from "node:url";

import { traffic } from "./traffic.mjs";

// The 28 full UTC days before `end`.
export function window28(end = new Date()) {
  const last = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()) - 86_400_000);
  const first = new Date(last.getTime() - 27 * 86_400_000);
  const day = (date) => date.toISOString().slice(0, 10);
  return { start: day(first), end: day(last) };
}

export function summarize(response, range) {
  if (response.errors?.length) throw new Error(response.errors.map((e) => e.message).join("; "));
  const account = response.data?.viewer?.accounts?.[0];
  if (!account) throw new Error("no account in the response; check the Account Analytics Read grant on dogleg-tally's token");
  const visits = (rows) => rows.filter((row) => row.sum.visits > 0);
  return {
    range,
    visits_28d: account.total?.[0]?.sum?.visits ?? 0,
    pages: visits(account.byPath ?? []).map((row) => ({ path: row.dimensions.requestPath, visits: row.sum.visits })),
    referrers: visits(account.byReferrer ?? []).map((row) => ({ host: row.dimensions.refererHost || "(direct)", visits: row.sum.visits })),
    note: "Web Analytics visits, bots excluded. Counts arrive in steps of 10.",
  };
}

async function main(argv) {
  const endArg = argv.includes("--end") ? new Date(`${argv[argv.indexOf("--end") + 1]}T00:00:00Z`) : new Date();
  const range = window28(endArg);
  const answer = await traffic("visits", range);
  console.log(JSON.stringify(summarize(answer, range), null, 2));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exit(2);
  });
}
