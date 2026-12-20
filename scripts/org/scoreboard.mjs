#!/usr/bin/env node
// Weekly scoreboard reading for the publisher.
//
//   node scripts/org/scoreboard.mjs [--end YYYY-MM-DD]
//
// Sums real-browser visits from Cloudflare Web Analytics over the 28 full UTC
// days that end the day before --end (default: today), bots excluded. Prints
// one JSON object: total visits, visits per page, top referrers.
//
// In the publisher's cloud environment the proxy attaches the read-only
// Cloudflare token to every request for api.cloudflare.com, so the script
// sends a placeholder. Elsewhere, set CLOUDFLARE_API_TOKEN.
//
// Field names verified against the GraphQL API on 2026-12-20.

import { fileURLToPath } from "node:url";

export const ACCOUNT_ID = "c6af44fbe71f53c76d346b2a9a6d0204";
export const SITE_TAG = "d97eb73bd45b41629a1ecdc29790eca8";
const ENDPOINT = "https://api.cloudflare.com/client/v4/graphql";

const QUERY = `query($account: String!, $site: String!, $start: Date!, $end: Date!) {
  viewer { accounts(filter: { accountTag: $account }) {
    total: rumPageloadEventsAdaptiveGroups(limit: 1, filter: { siteTag: $site, date_geq: $start, date_leq: $end, bot: 0 }) { sum { visits } }
    byPath: rumPageloadEventsAdaptiveGroups(limit: 25, orderBy: [sum_visits_DESC], filter: { siteTag: $site, date_geq: $start, date_leq: $end, bot: 0 }) { sum { visits } dimensions { requestPath } }
    byReferrer: rumPageloadEventsAdaptiveGroups(limit: 10, orderBy: [sum_visits_DESC], filter: { siteTag: $site, date_geq: $start, date_leq: $end, bot: 0 }) { sum { visits } dimensions { refererHost } }
  } }
}`;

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
  if (!account) throw new Error("no account in the response; check the token's Account Analytics Read grant");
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
  const response = await fetch(ENDPOINT, {
    method: "POST",
    headers: {
      authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN || "proxy-attaches-the-token"}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({ query: QUERY, variables: { account: ACCOUNT_ID, site: SITE_TAG, ...range } }),
  });
  if (!response.ok) throw new Error(`Cloudflare answered ${response.status}: ${(await response.text()).slice(0, 300)}`);
  console.log(JSON.stringify(summarize(await response.json(), range), null, 2));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exit(2);
  });
}
