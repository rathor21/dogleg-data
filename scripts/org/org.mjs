#!/usr/bin/env node
// Start-of-run and end-of-run steps every Dogleg Data agent runs.
//
//   node scripts/org/org.mjs preflight <agent> [--lane work|protect]
//       Reads the kill switch on "Org control" and the usage gate. Prints one
//       JSON line and saves it for the ledger. Exit 0: go. Exit 3: stop
//       (paused or over the cap). Exit 2: a read failed, so stop.
//
//   node scripts/org/org.mjs ledger <agent> "<what the run did>"
//       Takes a second usage reading and posts one comment on "Usage ledger"
//       with the start and end readings.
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
  const result = { go: usage.ok === true, agent, ...usage };
  writeFileSync(startFile(agent), JSON.stringify(usage));
  console.log(JSON.stringify(result));
  return usage.ok === true ? 0 : usage.code ?? 2;
}

function ledger(agent, did) {
  const start = existsSync(startFile(agent)) ? JSON.parse(readFileSync(startFile(agent), "utf8")) : null;
  const end = readUsage("protect");
  const body = ledgerComment(agent, start, end, did);
  const post = run("gh", ["api", "-X", "POST", `repos/${REPO}/issues/${LEDGER_ISSUE}/comments`, "-f", `body=${body}`, "--jq", ".html_url"]);
  console.log(post.code === 0 ? post.out : `ledger post failed: ${post.err}`);
  return post.code === 0 ? 0 : 2;
}

function main([command, agent, ...rest]) {
  if (!AGENTS.has(agent)) {
    console.error(`agent must be one of ${[...AGENTS].join(", ")}`);
    return 2;
  }
  if (command === "preflight") {
    const lane = rest.includes("--lane") ? rest[rest.indexOf("--lane") + 1] : "work";
    return preflight(agent, lane);
  }
  if (command === "ledger") return ledger(agent, rest.join(" ").trim() || "no summary given");
  console.error("command must be preflight or ledger");
  return 2;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(main(process.argv.slice(2)));
