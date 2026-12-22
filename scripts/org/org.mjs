#!/usr/bin/env node
// Start-of-run and end-of-run steps every Dogleg Data agent runs.
//
//   node scripts/org/org.mjs preflight <agent> [--lane work|protect]
//       Reads the kill switch on "Org control" and the usage gate. Prints one
//       JSON line and saves it for the ledger. Exit 0: go. Exit 3: stop
//       (paused or over the cap). Exit 2: a read failed, so stop. Exit 4:
//       another run of the same agent is working, so end the run and write
//       nothing (this command has already recorded it on the ledger).
//
//   node scripts/org/org.mjs ledger <agent> "<what the run did>"
//       Takes a second usage reading and posts one comment on "Usage ledger"
//       with the start and end readings. A run that holds a claim turns its
//       claim comment into that ledger line, so a run leaves one comment.
//
//   node scripts/org/org.mjs stuck
//       Lists open PRs to main whose last gate verdict is FAIL and whose
//       branch has had no commit for STUCK_HOURS. Tool PRs are left out.
//
// Agents: conductor, evaluator, publisher.

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const REPO = "rathor21/dogleg-data";
export const CONTROL_ISSUE = 63;
export const LEDGER_ISSUE = 69;
export const PAUSE_LABEL = "org:paused";
const AGENTS = new Set(["conductor", "evaluator", "publisher"]);

// The conductor has two triggers (hourly, and each merge to main), so two runs
// can overlap. The first to claim works; the other stands aside. A claim is a
// ledger comment: GitHub hands out rising ids, so every run agrees who was first.
const CLAIMING = new Set(["conductor"]);
export const CLAIM_MINUTES = 90; // a crashed run frees its claim after this; the longest run so far took 56
export const STUCK_HOURS = 2;

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { encoding: "utf8", timeout: 180_000, ...options });
  return { code: result.status, out: (result.stdout ?? "").trim(), err: (result.stderr ?? "").trim() };
}

export function isPaused(labels) {
  return labels.some((label) => (label.name ?? label) === PAUSE_LABEL);
}

function readPause() {
  // REST only: cloud sessions refuse GitHub GraphQL, which `gh issue` uses.
  const view = run("gh", ["api", `repos/${REPO}/issues/${CONTROL_ISSUE}`, "--jq", "[.labels[].name]"]);
  if (view.code !== 0) return { error: `could not read Org control: ${view.err || view.out}` };
  return { paused: isPaused(JSON.parse(view.out)) };
}

function readUsage(lane) {
  const gate = run("node", [path.join(HERE, "usage.mjs"), "--lane", lane]);
  try {
    return JSON.parse(gate.out.split("\n").pop());
  } catch {
    return { ok: false, code: 2, reason: `usage read failed: ${gate.err || gate.out}` };
  }
}

function startFile(agent) {
  return path.join(tmpdir(), `dogleg-org-${agent}-start.json`);
}

export function formatReading(reading) {
  if (!reading || reading.five_hour === undefined) return "no reading";
  return `5h ${reading.five_hour}, 7d ${reading.seven_day}`;
}

export function ledgerComment(agent, start, end, did) {
  return [
    `**${agent}** ${start?.at ?? "?"} to ${end?.at ?? "?"}`,
    "",
    `- Start: ${formatReading(start)}`,
    `- End: ${formatReading(end)}`,
    `- Did: ${did}`,
  ].join("\n");
}

export function claimComment(agent, at) {
  return `**${agent}** running since ${at}`;
}

// The oldest live claim by this agent, or null. A finished run's comment no
// longer starts with the claim text, so it never counts.
export function claimHolder(comments, agent, now = Date.now()) {
  const live = comments.filter(
    (c) => c.body.startsWith(`**${agent}** running since `) && now - Date.parse(c.created_at) < CLAIM_MINUTES * 60_000,
  );
  return live.sort((a, b) => a.id - b.id)[0] ?? null;
}

function editComment(id, body) {
  return run("gh", ["api", "-X", "PATCH", `repos/${REPO}/issues/comments/${id}`, "-f", `body=${body}`, "--jq", ".html_url"]);
}

function readClaims(agent) {
  const since = new Date(Date.now() - CLAIM_MINUTES * 60_000).toISOString();
  const list = run("gh", ["api", `repos/${REPO}/issues/${LEDGER_ISSUE}/comments?since=${since}&per_page=100`, "--jq", "[.[] | {id, body, created_at, html_url}]"]);
  if (list.code !== 0) return { error: list.err || list.out };
  return { holder: claimHolder(JSON.parse(list.out), agent) };
}

function takeClaim(agent, usage) {
  // A second preflight in the same run keeps the claim it already holds.
  const held = existsSync(startFile(agent)) ? JSON.parse(readFileSync(startFile(agent), "utf8")).claim : null;
  if (held) {
    const { holder } = readClaims(agent);
    if (holder?.id === held) return { claim: held };
  }
  const post = run("gh", ["api", "-X", "POST", `repos/${REPO}/issues/${LEDGER_ISSUE}/comments`, "-f", `body=${claimComment(agent, new Date().toISOString())}`, "--jq", ".id"]);
  if (post.code !== 0) return { code: 2, reason: `could not claim the run: ${post.err || post.out}` };
  const claim = Number(post.out);
  const { holder, error } = readClaims(agent);
  if (error || !holder) {
    editComment(claim, ledgerComment(agent, usage, usage, "stopped: could not read the run claims"));
    return { code: 2, reason: `could not read the run claims: ${error ?? "own claim missing"}` };
  }
  if (holder.id === claim) return { claim };
  editComment(claim, ledgerComment(agent, usage, usage, `stood aside: another ${agent} run holds the claim (${holder.html_url})`));
  return { code: 4, reason: `another ${agent} run is working: ${holder.html_url}` };
}

function preflight(agent, lane) {
  const pause = readPause();
  if (pause.error) {
    console.log(JSON.stringify({ go: false, code: 2, reason: pause.error }));
    return 2;
  }
  if (pause.paused) {
    console.log(JSON.stringify({ go: false, code: 3, reason: "org:paused is on Org control" }));
    return 3;
  }
  const usage = readUsage(lane);
  if (usage.ok === true && CLAIMING.has(agent)) {
    const claimed = takeClaim(agent, usage);
    if (claimed.code) {
      console.log(JSON.stringify({ go: false, agent, code: claimed.code, reason: claimed.reason }));
      return claimed.code;
    }
    usage.claim = claimed.claim;
  }
  const result = { go: usage.ok === true, agent, ...usage };
  writeFileSync(startFile(agent), JSON.stringify(usage));
  console.log(JSON.stringify(result));
  return usage.ok === true ? 0 : usage.code ?? 2;
}

function ledger(agent, did) {
  const start = existsSync(startFile(agent)) ? JSON.parse(readFileSync(startFile(agent), "utf8")) : null;
  const end = readUsage("protect");
  const body = ledgerComment(agent, start, end, did);
  const post = start?.claim
    ? editComment(start.claim, body)
    : run("gh", ["api", "-X", "POST", `repos/${REPO}/issues/${LEDGER_ISSUE}/comments`, "-f", `body=${body}`, "--jq", ".html_url"]);
  console.log(post.code === 0 ? post.out : `ledger post failed: ${post.err}`);
  return post.code === 0 ? 0 : 2;
}

// The last gate verdict in a PR's comments: "fail", "pass" or null.
export function lastVerdict(comments) {
  let verdict = null;
  for (const { body } of comments) {
    const m = body.match(/^\W*(?:evaluator )?gate\W*(fail|pass)\b/i);
    if (m) verdict = m[1].toLowerCase();
  }
  return verdict;
}

export function isStuck({ headRef, verdict, lastCommitAt }, now = Date.now()) {
  if (headRef.startsWith("tool/")) return false; // the tool's own issue tracks it
  return verdict === "fail" && now - Date.parse(lastCommitAt) >= STUCK_HOURS * 3_600_000;
}

function stuck() {
  const read = (route, jq) => {
    const r = run("gh", ["api", `repos/${REPO}/${route}`, "--jq", jq]);
    if (r.code !== 0) throw new Error(r.err || r.out);
    return JSON.parse(r.out);
  };
  try {
    const found = read("pulls?state=open&base=main&per_page=100", "[.[] | {number, title, headRef: .head.ref, sha: .head.sha}]")
      .map((pr) => ({
        ...pr,
        verdict: lastVerdict(read(`issues/${pr.number}/comments?per_page=100`, "[.[] | {body}]")),
        lastCommitAt: read(`commits/${pr.sha}`, "{at: .commit.committer.date}").at,
      }))
      .filter((pr) => isStuck(pr));
    console.log(JSON.stringify(found));
    return 0;
  } catch (error) {
    console.error(`could not read the open PRs: ${error.message}`);
    return 2;
  }
}

function main([command, agent, ...rest]) {
  if (command === "stuck") return stuck();
  if (!AGENTS.has(agent)) {
    console.error(`agent must be one of ${[...AGENTS].join(", ")}`);
    return 2;
  }
  if (command === "preflight") {
    const lane = rest.includes("--lane") ? rest[rest.indexOf("--lane") + 1] : "work";
    return preflight(agent, lane);
  }
  if (command === "ledger") return ledger(agent, rest.join(" ").trim() || "no summary given");
  console.error("command must be preflight, ledger or stuck");
  return 2;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(main(process.argv.slice(2)));
