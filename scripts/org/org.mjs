#!/usr/bin/env node
// Start-of-run and end-of-run steps every Dogleg Data agent runs.
//
//   node scripts/org/org.mjs preflight <agent> [--lane work|design|protect]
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
//   node scripts/org/org.mjs prs
//       Lists the open PRs to main, oldest first, in two groups: "ours" may go
//       through the gate, "outside" waits for Sunny.
//
//   node scripts/org/org.mjs postlog <entry id | reply | riff | game | comment | quote | repost> <X post id>
//   node scripts/org/org.mjs postlog <entry id> skipped "<reason>"
//       Writes one comment on "Post log" and reads it back. Safe to rerun: an
//       X post or a skipped entry already on the log is left alone.
//
//   node scripts/org/org.mjs queue
//       Counts the X posts on main that are neither sent nor skipped, and says
//       whether the queue has drained (DRAINED_AT or fewer). Exit 2: unread.
//
// The repo is public, so anyone can comment or open a PR. Every command here
// reads only comments by OWNER, the account the agents write as.
//
// Agents: conductor, evaluator, publisher, director, studio. The director's lane is
// design unless it names another.

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const OWNER = "rathor21";
export const REPO = `${OWNER}/dogleg-data`;
export const CONTROL_ISSUE = 63;
export const LEDGER_ISSUE = 69;
export const POST_LOG_ISSUE = 70;
export const PAUSE_LABEL = "org:paused";
const AGENTS = new Set(["conductor", "evaluator", "publisher", "director", "studio"]);

// The conductor has two triggers (hourly, and each merge to main), so two runs
// can overlap. The first to claim works; the other stands aside. A claim is a
// ledger comment: GitHub hands out rising ids, so every run agrees who was first.
const CLAIMING = new Set(["conductor"]);
export const CLAIM_MINUTES = 90; // a crashed run frees its claim after this; the longest run so far took 56
export const STUCK_HOURS = 2;
export const DRAINED_AT = 9; // Sunny's number, 2026-12-22. A day and a half of posts at 6 a day

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { encoding: "utf8", timeout: 180_000, ...options });
  return { code: result.status, out: (result.stdout ?? "").trim(), err: (result.stderr ?? "").trim() };
}

export function isPaused(labels) {
  return labels.some((label) => (label.name ?? label) === PAUSE_LABEL);
}

export function fromOwner(comments) {
  return comments.filter((c) => c.login === OWNER);
}

// Only a branch of this repo, in a PR the owner's account opened. A fork's
// branch can change after the gate reads it, and a deleted fork has no repo.
export function isOurPr({ login, headRepo }) {
  return login === OWNER && headRepo === REPO;
}

// Every page of a list. `gh api --paginate` can stop after the first page in a cloud session.
function readAll(route, jq) {
  const all = [];
  for (let page = 1; ; page++) {
    const r = run("gh", ["api", `repos/${REPO}/${route}${route.includes("?") ? "&" : "?"}per_page=100&page=${page}`, "--jq", `[.[] | ${jq}]`]);
    if (r.code !== 0) throw new Error(r.err || r.out);
    const items = JSON.parse(r.out);
    all.push(...items);
    if (items.length < 100) return all;
  }
}

export function readComments(issue, since) {
  const route = `issues/${issue}/comments${since ? `?since=${since}` : ""}`;
  return fromOwner(readAll(route, "{id, body, created_at, html_url, login: .user.login}"));
}

// Adds one line to a log issue. Throws unless GitHub's own copy starts with it.
export function addComment(issue, line) {
  const post = run("gh", ["api", "-X", "POST", `repos/${REPO}/issues/${issue}/comments`, "-f", `body=${line}`, "--jq", ".body"]);
  if (post.code !== 0 || !post.out.startsWith(line)) throw new Error(`could not write to issue ${issue}: ${post.err || post.out}`);
}

export const stamp = () => `${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC`;

function readOpenPrs() {
  return readAll("pulls?state=open&base=main&sort=created&direction=asc", "{number, title, headRef: .head.ref, sha: .head.sha, login: .user.login, headRepo: .head.repo.full_name}");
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
  try {
    return { holder: claimHolder(readComments(LEDGER_ISSUE, since), agent) };
  } catch (error) {
    return { error: error.message };
  }
}

export function defaultLane(agent) {
  return agent === "director" ? "design" : "work";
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
    const found = readOpenPrs()
      .filter(isOurPr)
      .map(({ number, title, headRef, sha }) => ({ number, title, headRef, sha }))
      .map((pr) => ({
        ...pr,
        verdict: lastVerdict(readComments(pr.number)),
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

function prs() {
  try {
    const open = readOpenPrs();
    console.log(JSON.stringify({ ours: open.filter(isOurPr), outside: open.filter((pr) => !isOurPr(pr)) }));
    return 0;
  } catch (error) {
    console.error(`could not read the open PRs: ${error.message}`);
    return 2;
  }
}

const UNQUEUED = { reply: "Reply", riff: "Riff", game: "Game", comment: "Comment", quote: "Quote", repost: "Repost" }; // posts with no queue entry, so nothing to skip

// The Post log line for one entry, or null when the arguments cannot make one.
export function postLogLine(entry, xId, reason, at) {
  if (!/^\d{3}-\d{2}$/.test(entry ?? "") && !Object.hasOwn(UNQUEUED, entry ?? "")) return null;
  if (xId === "skipped") return !UNQUEUED[entry] && reason ? `Entry ${entry} · skipped · ${reason} · ${at}` : null;
  if (!/^\d{15,20}$/.test(xId ?? "")) return null;
  return `${UNQUEUED[entry] ?? `Entry ${entry}`} · X post ${xId} · https://x.com/doglegdata/status/${xId} · ${at}`;
}

export function alreadyLogged(bodies, entry, xId) {
  const mark = xId === "skipped" ? `Entry ${entry} · skipped · ` : ` · X post ${xId} · `;
  return bodies.some((body) => body.includes(mark));
}

// Queue entries with no sent or skipped line on Post log.
export function waitingEntries(ids, bodies) {
  const done = new Set(bodies.flatMap((body) => [...body.matchAll(/Entry (\d{3}-\d{2}) · (?:X post|skipped) /g)].map((m) => m[1])));
  return ids.filter((id) => !done.has(id));
}

function readPostLog() {
  try {
    return { bodies: readComments(POST_LOG_ISSUE).map((c) => c.body) };
  } catch (error) {
    return { error: error.message };
  }
}

function queue() {
  const file = run("gh", ["api", "-H", "Accept: application/vnd.github.raw", `repos/${REPO}/contents/docs/agents/post-queue.jsonl?ref=main`]);
  const log = readPostLog();
  if (file.code !== 0 || log.error) {
    console.error(`could not read the post queue: ${log.error ?? (file.err || file.out)}`);
    return 2;
  }
  const ids = file.out.split("\n").filter(Boolean).map((l) => JSON.parse(l).id);
  const waiting = waitingEntries(ids, log.bodies).length;
  console.log(JSON.stringify({ waiting, queued: ids.length, drained: waiting <= DRAINED_AT }));
  return 0;
}

function postlog(entry, xId, reason) {
  const line = postLogLine(entry, xId, reason, stamp());
  if (!line) {
    console.error('usage: postlog <NNN-NN | reply | riff | game | comment | quote | repost> <X post id>, or postlog <NNN-NN> skipped "<reason>"');
    return 2;
  }
  const log = readPostLog();
  if (log.error) {
    console.error(`could not read Post log: ${log.error}`);
    return 2;
  }
  if (alreadyLogged(log.bodies, entry, xId)) {
    console.log("already on Post log");
    return 0;
  }
  try {
    addComment(POST_LOG_ISSUE, line);
  } catch (error) {
    console.error(`Post log write failed: ${error.message}`);
    return 2;
  }
  console.log(line);
  return 0;
}

function main([command, agent, ...rest]) {
  if (command === "stuck") return stuck();
  if (command === "prs") return prs();
  if (command === "queue") return queue();
  if (command === "postlog") return postlog(agent, rest[0], rest.slice(1).join(" ").trim());
  if (!AGENTS.has(agent)) {
    console.error(`agent must be one of ${[...AGENTS].join(", ")}`);
    return 2;
  }
  if (command === "preflight") {
    const lane = rest.includes("--lane") ? rest[rest.indexOf("--lane") + 1] : defaultLane(agent);
    return preflight(agent, lane);
  }
  if (command === "ledger") return ledger(agent, rest.join(" ").trim() || "no summary given");
  console.error("command must be preflight, ledger, postlog, prs, queue or stuck");
  return 2;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(main(process.argv.slice(2)));
