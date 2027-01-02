#!/usr/bin/env node
// Outreach for Nine Greens: who to ask, one checked email to each person, and a
// public log, so nobody is asked twice.
//
//   node scripts/org/outreach.mjs next [listing | community | person]
//       Prints the targets with no line on the log, in the order of the file, as JSON.
//
//   node scripts/org/outreach.mjs check <target id> <file>
//       Checks an email draft. The file starts with "Subject: ...", then a blank
//       line, then the text, signed "Sunny Rathor". Fill in every [bracket], link
//       to doglegdata.com alone, and put utm_source=email and utm_campaign=<target
//       id> on a link. Leave out the postal address and the line about not
//       hearing from us: the relay adds both. Exit 0: ok. Exit 1: problems, one
//       per line.
//
//   node scripts/org/outreach.mjs mail <target id> <email address> <file>
//       Checks the draft, sends it from sunny@doglegdata.com through the relay,
//       and logs it. Exit 1: nothing was sent, for the reason printed. Exit 2: run
//       the same command again. That is always safe: the relay mails an address
//       once, ever, and a second call only finishes the log.
//
//   node scripts/org/outreach.mjs log <target id> <submitted | sent | posted | live | declined> ["note"]
//       Writes one comment on "Outreach log" and reads it back. A state that is on
//       the log for that target already is left alone. Exit 1: a bad state,
//       target or note.
//
//   node scripts/org/outreach.mjs status
//       Counts the targets of each channel by their last state. "waiting" has none.
//
// Exit 2 from any command: a read or a write failed.
//
// The log and the repo are public. An email address goes to the relay and nowhere
// else: no command prints one, and a note may not hold one.
//
// docs/agents/outreach-targets.json is an array, best target first:
//   { "id": "golf-blog", "name": "...", "channel": "listing" | "community" | "person",
//     "url": "<https page with the rules, the form or the contact route>",
//     "by": "agent" | "sunny", "route": "form" | "email" | "pull request" | "post" | "dm" | "voicemail" | "account",
//     "rule": "<their rule that matters>", "fit": "<why it sends players>",
//     "angle"?: "<the pitch>", "recent"?: "<a piece of theirs to refer to>",
//     "checked": "opened" | "search result only" }

import { execFile } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { linkProblem, withoutAddresses } from "../../relay/x-post/src/policy.mjs";
import { addComment, readComments, stamp } from "./org.mjs";
import { OWN_HOSTS, ownLinks } from "./post.mjs";
import { lintProse } from "./prose.mjs";

const TARGETS = new URL("../../docs/agents/outreach-targets.json", import.meta.url);
const RELAY = "https://dogleg-x-relay.sunnyrathor3921.workers.dev";
const LOG_ISSUE = 341;
export const CHANNELS = ["listing", "community", "person"];
export const STATES = ["submitted", "sent", "posted", "live", "declined"];

// ---------- the draft ----------

function readDraft(raw) {
  const [, subject, text] = raw.replaceAll("\r\n", "\n").match(/^Subject:[ \t]*(\S.*)\n[ \t]*\n([\s\S]*\S)/) ?? [];
  return text ? { subject: subject.trim(), text } : null;
}

export function mailProblems(target, raw) {
  const problems = target.by === "agent" && target.route === "email" ? [] : [`${target.id} is not an agent's to email: by ${target.by}, route ${target.route}`];
  const draft = readDraft(raw);
  if (!draft) return [...problems, 'the file must start with "Subject: ...", then a blank line, then the text'];
  const { subject, text } = draft, whole = `${subject}\n${text}`;
  const foreign = linkProblem(withoutAddresses(whole), OWN_HOSTS);
  const traced = ownLinks(text).filter((link) => URL.canParse(link)).map((link) => new URL(link).searchParams)
    .some((query) => query.get("utm_source") === "email" && query.get("utm_campaign") === target.id);
  const greeting = /^(?:Hi|Hey|Hello|Dear) .{1,40},\n/; // "Hi Kelly," holds no adverb
  return [
    ...problems,
    ...(whole.match(/\[[^\]\n]*\]/g) ?? []).map((blank) => `unfilled: ${blank}`),
    ...(foreign ? [foreign] : []),
    ...(traced ? [] : [`no https://doglegdata.com link with utm_source=email and utm_campaign=${target.id}`]),
    ...(/^Sunny Rathor(,.*)?$/m.test(text) ? [] : ['no line that signs it "Sunny Rathor"']),
    ...[subject, text.replace(greeting, "")].flatMap(lintProse).map((f) => `prose, ${f.rule}: "${f.sample}"`),
  ];
}

// ---------- the log ----------

// { id, state } for each line of the log, oldest first. Anything else on the issue is talk.
export function readLog(comments) {
  const line = new RegExp(`^([a-z0-9-]+) · (${STATES.join("|")}) · `);
  return comments.map((body) => body.match(line)).filter(Boolean).map(([, id, state]) => ({ id, state }));
}

export function nextTargets(targets, lines, channel) {
  const done = new Set(lines.map((line) => line.id));
  return targets.filter((t) => !done.has(t.id) && (!channel || t.channel === channel));
}

export function summary(targets, lines) {
  const last = new Map(lines.map(({ id, state }) => [id, state]));
  const counts = Object.fromEntries(CHANNELS.map((channel) => [channel, {}]));
  for (const { id, channel } of targets) {
    const state = last.get(id) ?? "waiting";
    counts[channel][state] = (counts[channel][state] ?? 0) + 1;
    last.delete(id);
  }
  return last.size ? { ...counts, not_in_file: [...last.keys()] } : counts;
}

const onLog = (io, id, state) => readLog(io.comments()).some((line) => line.id === id && line.state === state);

function record(io, id, state, note) {
  if (onLog(io, id, state)) {
    console.log("already on the log");
    return;
  }
  const line = [id, state, note, stamp()].filter(Boolean).join(" · ");
  io.add(line);
  console.log(line);
}

// ---------- the commands that write ----------

// Asks the relay to send one mail, and returns its answer. It goes through curl,
// because the proxy attaches the token to curl's calls. Everything goes in on
// stdin, so neither the token nor the address shows in the list of processes.
export async function postMail(letter, relay = RELAY) {
  const token = process.env.MAIL_TOKEN || process.env.RELAY_TOKEN || "proxy-attaches-the-token";
  const config = { url: `${relay}/mail`, header: [`authorization: Bearer ${token}`, "content-type: application/json"], "data-binary": JSON.stringify(letter) };
  const lines = Object.entries(config).flatMap(([key, values]) => [values].flat().map((value) => `${key} = ${JSON.stringify(value)}`));
  const stdout = await new Promise((resolve, reject) => {
    const curl = execFile("curl", ["-sS", "-m", "90", "-w", "\n%{http_code}", "-K", "-"], (error, stdout, stderr) =>
      error ? reject(new Error(`could not reach the relay, so nobody knows if the mail went out: ${stderr.trim() || error.code}`)) : resolve(stdout));
    curl.stdin.on("error", () => {}); // curl never started: the callback above says so
    curl.stdin.end(lines.join("\n"));
  });
  const [, body, status] = stdout.match(/^([\s\S]*)\n(\d{3})$/);
  try {
    return { status: Number(status), body: JSON.parse(body) };
  } catch {
    throw new Error(`the relay answered ${status}, unreadable: ${body.slice(0, 300)}`);
  }
}

const IO = {
  comments: () => readComments(LOG_ISSUE).map((comment) => comment.body),
  add: (line) => addComment(LOG_ISSUE, line),
  send: postMail,
};

function refuse(...reasons) {
  console.log(reasons.join("\n"));
  return 1;
}

export async function mail(target, address, raw, io = IO) {
  const problems = mailProblems(target, raw);
  if (problems.length) return refuse(...problems);
  if (onLog(io, target.id, "sent")) return refuse(`${target.id} was mailed already`);

  const { status, body } = await io.send({ to: address, target: target.id, ...readDraft(raw) });
  const before = status === 409 && body.target; // the target this address was mailed for
  if (before && before !== target.id) return refuse(`this address was mailed for ${before} on ${body.at}, and nobody gets a second mail`);
  if (status === 422) return refuse(body.error);
  if (status !== 201 && !before) throw new Error(`nothing logged. The relay answered ${status}: ${body.dry_run ? "dry run, so nothing was sent" : body.error}`);
  try {
    record(io, target.id, "sent", before && !body.id ? "Brevo did not confirm it" : "");
  } catch (error) {
    throw new Error(`the mail is out and not on the log, so run the same command again: ${error.message}`);
  }
  return 0;
}

export function log(targets, id, state, note, io = IO) {
  if (!targets.some((t) => t.id === id)) return refuse("no such target in docs/agents/outreach-targets.json");
  if (!STATES.includes(state)) return refuse(`the state must be one of ${STATES.join(", ")}`);
  // An @ is an email address, or a name GitHub would notify.
  if (note.includes("@")) return refuse("a note holds no @: the log is public");
  record(io, id, state, note.replace(/\s+/g, " ").trim());
  return 0;
}

async function main([command, ...args]) {
  const targets = JSON.parse(readFileSync(TARGETS, "utf8"));
  const [id] = args;
  if (command === "next" && args.length <= 1 && (!id || CHANNELS.includes(id))) {
    console.log(JSON.stringify(nextTargets(targets, readLog(IO.comments()), id), null, 2));
    return 0;
  }
  if (command === "status" && !args.length) {
    console.log(JSON.stringify(summary(targets, readLog(IO.comments())), null, 2));
    return 0;
  }
  if (command === "log" && args.length >= 2) return log(targets, id, args[1], args.slice(2).join(" "));
  if ((command === "check" && args.length === 2) || (command === "mail" && args.length === 3)) {
    const target = targets.find((t) => t.id === id);
    if (!target) return refuse("no such target in docs/agents/outreach-targets.json");
    const raw = readFileSync(args.at(-1), "utf8");
    if (command === "mail") return mail(target, args[1], raw);
    const problems = mailProblems(target, raw);
    if (problems.length) return refuse(...problems);
    console.log("ok");
    return 0;
  }
  throw new Error("usage: outreach.mjs next [listing | community | person], check <target id> <file>, mail <target id> <email address> <file>, log <target id> <state> [\"note\"], or status");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = await main(process.argv.slice(2));
  } catch (error) {
    console.error(withoutAddresses(error.message)); // an address in the wrong place on the command line ends up here
    process.exitCode = 2;
  }
}
