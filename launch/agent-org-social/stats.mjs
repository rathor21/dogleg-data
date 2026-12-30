// Counts every number in the agent-org carousel from this repo's public GitHub record.
//   node launch/agent-org-social/stats.mjs [--until 2026-12-30T04:00:00Z]
// Writes stats.json. Needs the gh CLI and the full git history of main (git fetch --unshallow).
// Figures from elsewhere, such as the planted bugs, sit in measured.json with their sources.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";

const REPO = "repos/rathor21/dogleg-data", OWNER = "rathor21";
const arg = process.argv.indexOf("--until");
const until = arg > 0 ? process.argv[arg + 1] : "2026-12-30T04:00:00Z";
const LEDGER = 69, FIRST_ORG_PR = 71;

function pages(path) {
  const all = [];
  for (let page = 1; ; page++) {
    const rows = JSON.parse(execFileSync("gh", ["api", `${REPO}/${path}&per_page=100&page=${page}`], { maxBuffer: 1 << 28 }));
    all.push(...rows);
    if (rows.length < 100) return all;
  }
}

// Everything merged to main from the agent org's first commit on, without vendored skills.
const FIRST_COMMIT = "66fdefa", CODE = ["*.py", "*.js", "*.mjs", "*.html", "*.css", ":!docs/agents/pstack", ":!.claude"];
const git = (...a) => execFileSync("git", a, { cwd: new URL("../..", import.meta.url), encoding: "utf8" }).trim();
const head = git("rev-list", "-1", `--before=${until}`, "origin/main"), span = `${FIRST_COMMIT}^..${head}`;

const hours = (a, b) => (Date.parse(b) - Date.parse(a)) / 3_600_000;
const round = (x) => Math.round(x * 10) / 10;
const median = (xs) => { const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

const issues = pages("issues?state=all").filter((i) => i.created_at <= until);
const prs = new Map(issues.filter((i) => i.pull_request).map((i) => [i.number, { title: i.title, opened: i.created_at, merged: i.pull_request.merged_at }]));
const comments = pages("issues/comments?sort=created&direction=asc")
  .filter((c) => c.user.login === OWNER && c.created_at <= until)
  .map((c) => ({ on: Number(c.issue_url.split("/").pop()), at: c.created_at, body: c.body }));

// A tool goes live when its "Promote <NNN>" PR merges. The clock starts when its spec PR opens.
const live = [], started = new Map();
for (const p of prs.values()) {
  const spec = p.title.match(/^(\d{3}) spec/), promote = p.title.match(/^Promote (\d{3})/);
  if (spec) started.set(spec[1], p.opened);
  if (promote && p.merged) live.push({ tool: promote[1], at: p.merged });
}
live.sort((a, b) => a.at.localeCompare(b.at));
const cycles = live.filter((l) => started.has(l.tool)).map((l) => ({ tool: l.tool, hours: round(hours(started.get(l.tool), l.at)) }));
const firstSpec = [...started.values()].sort()[0];

// A verdict is an evaluator comment on a PR whose first line says "gate" and then "pass" or "fail".
const verdicts = comments.filter((c) => c.on >= FIRST_ORG_PR && prs.has(c.on)).flatMap((c) => {
  const first = c.body.split("\n").find((l) => l.trim()) ?? "";
  const m = first.match(/\bgate\b.*?\b(pass|fail)\b/i);
  return m && !/^\W*(gate fix|fixes for|both gate faults)/i.test(first) ? [{ pr: c.on, at: c.at, verdict: m[1].toLowerCase() }] : [];
});
const failedPrs = [...new Set(verdicts.filter((v) => v.verdict === "fail").map((v) => v.pr))].sort((a, b) => a - b);

// The ledger holds one comment per run. "idle", "skipped" and "stood aside" runs found nothing to do.
const runs = comments.filter((c) => c.on === LEDGER).map((c) => {
  const [, start, end] = c.body.match(/\*\* (\S+Z) to (\S+Z)/);
  return { start, minutes: hours(start, end) * 60, did: c.body.match(/Did: ([\s\S]*)/)?.[1] ?? "" };
});
const isIdle = (r) => /^\W*(idle|skipped|stood aside)/i.test(r.did);
const idle = runs.filter(isIdle).length;
// Runs that started in each clock hour, from the first run to the last. A zero would be a gap.
const byHour = [];
const starts = runs.map((r) => Date.parse(r.start)).sort((a, b) => a - b), HOUR = 3_600_000;
for (let h = Math.floor(starts[0] / HOUR); h <= Math.floor(starts.at(-1) / HOUR); h++) byHour.push(starts.filter((s) => Math.floor(s / HOUR) === h).length);
const weekly = comments.filter((c) => c.on === LEDGER).flatMap((c) => [...c.body.matchAll(/7d (\d(?:\.\d+)?)\b/g)].map((m) => Number(m[1])));

const merges = [...prs].filter(([number, p]) => number >= FIRST_ORG_PR && p.merged && p.merged <= until).map(([, p]) => p.merged).sort();

const stats = {
  until,
  tools_live: live.length,
  first_spec: firstSpec,
  last_live: live.at(-1).at,
  hours_first_spec_to_last_live: round(hours(firstSpec, live.at(-1).at)),
  live,
  cycle_hours: { tools: cycles.length, median: round(median(cycles.map((c) => c.hours))), min: Math.min(...cycles.map((c) => c.hours)), max: Math.max(...cycles.map((c) => c.hours)), each: cycles },
  gate: { prs_judged: new Set(verdicts.map((v) => v.pr)).size, prs_sent_back: failedPrs.length, fail_verdicts: verdicts.filter((v) => v.verdict === "fail").length, sent_back: failedPrs, sent_back_then_merged: failedPrs.filter((n) => prs.get(n).merged).length },
  reverts: [...prs.values()].filter((p) => /^revert/i.test(p.title)).length,
  commits: Number(git("rev-list", "--count", "--no-merges", span)),
  lines_of_code_added: Number(git("diff", "--shortstat", `${FIRST_COMMIT}^`, head, "--", ...CODE).match(/(\d+) insertion/)[1]),
  prs_merged: merges.length,
  merges,
  runs: {
    total: runs.length, idle, worked: runs.length - idle, hours_of_work: round(runs.filter((r) => !isIdle(r)).reduce((sum, r) => sum + r.minutes, 0) / 60),
    first_hour: new Date(Math.floor(starts[0] / HOUR) * HOUR).toISOString(), hours_in_a_row: byHour.length, hours_with_no_run: byHour.filter((k) => !k).length, by_hour: byHour,
  },
  peak_weekly_usage: Math.max(...weekly),
};
writeFileSync(new URL("stats.json", import.meta.url), JSON.stringify(stats, null, 2) + "\n");
console.log(JSON.stringify({ ...stats, merges: undefined, runs: { ...stats.runs, by_hour: undefined }, live: `${live.length} rows`, cycle_hours: { ...stats.cycle_hours, each: undefined } }, null, 2));
