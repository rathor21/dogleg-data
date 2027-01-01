#!/usr/bin/env node
// Reads the org's records from GitHub and writes src/data.json (shape: README.md).
// Read only. Needs `gh` signed in.
//
//   node scripts/org/helios/snapshot.mjs

import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { OWNER, REPO, LEDGER_ISSUE, POST_LOG_ISSUE } from "../org.mjs";
import { AGENT_NAMES, parseLedger, parseMerge, parsePost, parseUsage } from "./src/ledger.js";

const OUT = new URL("./src/data.json", import.meta.url);
const TOOLS_PAGE = new URL("../../../site/tools/index.html", import.meta.url);
const MAX_BYTES = 110 * 1024;
const KEEP_TEXT = 300; // the newest runs always keep their text

function gh(args) {
  const r = spawnSync("gh", ["api", ...args], { encoding: "utf8", timeout: 180_000, maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`gh api ${args[0]}: ${(r.stderr || r.stdout || r.error?.message || "").trim()}`);
  return r.stdout;
}

// Pages one at a time: `gh api --paginate` can stop after the first page in a cloud session.
function readAll(route, jq) {
  const all = [];
  for (let page = 1; ; page++) {
    const items = JSON.parse(gh([`repos/${REPO}/${route}${route.includes("?") ? "&" : "?"}per_page=100&page=${page}`, "--jq", `[.[] | ${jq}]`]));
    all.push(...items);
    if (items.length < 100) return all;
  }
}

const readComments = (issue) =>
  readAll(`issues/${issue}/comments`, "{id, body, created_at, updated_at, login: .user.login}").filter((c) => c.login === OWNER);

// A full clone counts its own commits. A shallow one cannot, so GitHub's last page number is the count.
function countCommits() {
  const git = (...args) => spawnSync("git", ["-C", new URL(".", import.meta.url).pathname, ...args], { encoding: "utf8" });
  if (git("rev-parse", "--is-shallow-repository").stdout.trim() === "false") {
    const count = Number(git("rev-list", "--count", "origin/main").stdout);
    if (count > 0) return { count, from: "git" };
  }
  const last = gh(["-i", `repos/${REPO}/commits?sha=main&per_page=1`]).match(/[?&]page=(\d+)>; rel="last"/);
  if (!last) throw new Error("could not count the commits on main");
  return { count: Number(last[1]), from: "the GitHub API (shallow clone)" };
}

function readTools() {
  const html = readFileSync(TOOLS_PAGE, "utf8");
  const tools = [...html.matchAll(/<li><a href="\.\.\/([\w-]+)\/[^"]*">.*?<span class="name">([^<]+)<\/span>/g)]
    .map(([, slug, name]) => ({ name: name.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&"), slug }));
  if (html.includes('href="../nine-greens/"')) tools.push({ name: "Nine Greens", slug: "nine-greens" });
  if (tools.length < 20) throw new Error(`found only ${tools.length} tools on the tools page`);
  return tools;
}

const ledger = readComments(LEDGER_ISSUE);
const runs = ledger.map(parseLedger).filter(Boolean).sort((a, b) => a[0] - b[0]);
const merges = readAll("pulls?state=closed&base=main", "{number, title, merged_at, base: .base.ref}").map(parseMerge).filter(Boolean).sort((a, b) => a[0] - b[0]);
const posts = readComments(POST_LOG_ISSUE).map(parsePost).filter(Boolean).sort((a, b) => a[0] - b[0]);
const tools = readTools();
const commits = countCommits();
const minutes = (list) => Math.round(list.reduce((sum, run) => sum + run[1], 0) / 60);
const latest = [...ledger].sort((a, b) => a.updated_at.localeCompare(b.updated_at)).map(parseUsage).filter(Boolean).at(-1);

const data = {
  generatedAt: new Date().toISOString(),
  since: runs[0][0],
  totals: { runs: runs.length, minutes: minutes(runs), merges: merges.length, tools: tools.length, posts: posts.length, commits: commits.count },
  agents: Object.fromEntries(AGENT_NAMES.map((name, i) => {
    const own = runs.filter((run) => run[2] === i);
    return [name, { runs: own.length, minutes: minutes(own), last: Math.max(...own.map((run) => run[0] + run[1])) }];
  })),
  usage: latest ?? { h5: 0, d7: 0 },
  runs,
  merges,
  posts,
  tools,
};

let json = JSON.stringify(data);
let dropped = 0;
for (let i = 0; Buffer.byteLength(json) > MAX_BYTES && i < runs.length - KEEP_TEXT; i++) {
  if (runs[i][3] !== "watch" || !runs[i][4]) continue;
  runs[i][4] = "";
  dropped++;
  if (dropped % 20 === 0) json = JSON.stringify(data);
}
json = JSON.stringify(data);
if (Buffer.byteLength(json) > MAX_BYTES) throw new Error(`data.json would be ${Buffer.byteLength(json)} bytes`);

writeFileSync(OUT, json);
console.log(JSON.stringify({ bytes: Buffer.byteLength(json), textDropped: dropped, commitsFrom: commits.from, totals: data.totals }));
