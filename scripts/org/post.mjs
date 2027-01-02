#!/usr/bin/env node
// Checks the publisher runs on a post it rewrote, and the daily read of a benchmark account.
//
//   node scripts/org/post.mjs check <entry id> <file>
//       Compares the draft in the file with its queue entry: no number, link or
//       mention the entry lacks, the source or model label kept, no source
//       the entry does not name, X's length, the prose rules.
//
//   node scripts/org/post.mjs check riff <file>
//       A riff has no source, so its only numbers are golf terms such as "3-putt".
//
//   node scripts/org/post.mjs check game <file>
//       A post about Nine Greens with no queue entry. A riff's rules, and it may
//       carry one link: https://doglegdata.com/nine-greens/ with utm_source=x and
//       a utm_campaign, so the counter can name the post that sent a visit.
//
//       Exit 0: ok. Exit 1: problems, one per line. Exit 2: entry or file unread.
//
//   node scripts/org/post.mjs trends
//       Prints each benchmark account's posts of the last 7 days, most liked first,
//       with its medians. One request per account, never retried: each post read
//       costs $0.005. The proxy attaches the real token. Exit 2: unread.
//
//   node scripts/org/post.mjs rate <file>
//       Prints the same medians for our own posts, from a relay /metrics answer.

import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { MAX_WEIGHTED_LENGTH, findLinks, findMentions, trimLink, weightedLength } from "../../relay/x-post/src/policy.mjs";
import { lintProse } from "./prose.mjs";

export const BENCHMARKS = ["engineeringolf"];
const QUEUE = new URL("../../docs/agents/post-queue.jsonl", import.meta.url);

export const OWN_HOSTS = ["doglegdata.com", "www.doglegdata.com"];

const NUMBER = /\d{1,3}(?:,\d{3})+(?:\.\d+)?(?!\d)|\d*\.\d+|\d+/g;
export const GOLF_TERM = /(?<![\d.,])\d{1,2}[- ](?:irons?|woods?|putt(?:s|ed)?|holes?|handicap(?:s|pers?)?)\b|\bpar[- ]\d{1,2}s?\b(?!%|[.,]\d)/gi;

// Number words a draft could use to slip past NUMBER. "One" to "nine" stay out: "three-putt", "one of us".
const NUMBER_WORD = /\b(?:ten|eleven|twelve|(?:thir|four|fif|six|seven|eigh|nine)teen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundreds?|thousands?|millions?|half|twice|double|triple|percent)\b/gi;
const SOURCE = /\b(?:Arccos|Shot Scope|TrackMan|Titleist|R&A|USGA|PGA|LPGA|Tour|PuttLab|Bushnell|Leupold|Nikon|Longleaf|Golf Monthly|Tee It Forward)\b/i;

const sourcesIn = (text) => [...text.matchAll(new RegExp(SOURCE, "gi"))].map((m) => m[0].toLowerCase());

const linksIn = (text) => findLinks(text).map((link) => trimLink(link.raw));

// The links in a text that go to our own site.
export const ownLinks = (text) => linksIn(text).filter((link) => OWN_HOSTS.includes(findLinks(link)[0].host));

// Signs are ignored: "3-5 ft" and "-5" look the same to a pattern.
function numbersIn(text) {
  const plain = findLinks(text).reduce((rest, link) => rest.replace(link.raw, " "), text);
  return [...plain.matchAll(NUMBER)].map((m) => Number(m[0].replaceAll(",", "")));
}

// `claims` is the part of the draft whose numbers need a source. `entry.links`
// are links the draft may carry besides those in the entry's text.
export function draftProblems(text, entry, claims = text) {
  const extra = (found, allowed) => [...new Set(found)].filter((item) => !allowed.includes(item));
  const source = `${entry.text} ${entry.alt_text ?? ""} ${entry.facts ?? ""}`;
  const words = (string) => [...string.matchAll(NUMBER_WORD)].map((m) => m[0].toLowerCase());
  const problems = [
    ...extra(numbersIn(claims), numbersIn(source)).map((n) => `number with no source: ${n}`),
    ...extra(words(claims), words(source)).map((word) => `number word the entry lacks: ${word}`),
    ...extra(linksIn(text), [...linksIn(entry.text), ...(entry.links ?? [])]).map((link) => `link not in the entry: ${link}`),
    ...extra(findMentions(text), findMentions(entry.text)).map((name) => `mention not in the entry: @${name}`),
  ];
  if (/\bmodel/i.test(entry.text) && !/\bmodel/i.test(text)) problems.push("the entry says the number is modeled; the draft does not");
  if (SOURCE.test(entry.text) && !SOURCE.test(text) && !/\bmodel/i.test(text)) problems.push("the entry names a source; the draft names none");
  // A riff has no entry text and makes no sourced claim, so it may name a tour or a brand.
  if (entry.text) problems.push(...extra(sourcesIn(text), sourcesIn(source)).map((name) => `source the entry does not name: ${name}`));
  if (entry.link && !linksIn(text).length) problems.push("the entry's link is missing");
  const weight = weightedLength(text);
  if (weight > MAX_WEIGHTED_LENGTH) problems.push(`weighs ${weight}; X stops at ${MAX_WEIGHTED_LENGTH}`);
  return [...problems, ...lintProse(text).map((f) => `prose, ${f.rule}: "${f.sample}"`)];
}

export function riffProblems(text, links = []) {
  return draftProblems(text, { text: "", links }, text.replace(GOLF_TERM, "_")); // no space: a campaign may hold "3-putt"
}

const GAME = "https://doglegdata.com/nine-greens/";

function isGameLink(link) {
  if (!URL.canParse(link)) return false; // no https://
  const { origin, pathname, searchParams } = new URL(link);
  return origin + pathname === GAME && searchParams.get("utm_source") === "x" && Boolean(searchParams.get("utm_campaign"));
}

export function gameProblems(text) {
  const links = linksIn(text);
  return [
    ...(links.length > 1 ? [`${links.length} links; a post about the game carries one at most`] : []),
    ...links.filter((link) => !isGameLink(link)).map((link) => `the link must be ${GAME} with utm_source=x and a utm_campaign: ${link}`),
    ...riffProblems(text, links),
  ];
}

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

const round = (value, digits) => (value === null ? null : Number(value.toFixed(digits)));

function engagementRate(m) {
  if (!m.impression_count) return null;
  return (m.like_count + m.reply_count + m.retweet_count + m.quote_count + m.bookmark_count) / m.impression_count;
}

export function rankPosts(tweets, now = Date.now()) {
  const medianLikes = median(tweets.map((t) => t.public_metrics.like_count));
  const rates = tweets.map((t) => engagementRate(t.public_metrics)).filter((rate) => rate !== null);
  return {
    median_likes: medianLikes,
    median_rate: round(median(rates), 4),
    posts: tweets
      .map((t) => ({
        url: `https://x.com/i/status/${t.id}`,
        hours_old: round((now - Date.parse(t.created_at)) / 3_600_000, 1),
        likes: t.public_metrics.like_count,
        impressions: t.public_metrics.impression_count,
        rate: round(engagementRate(t.public_metrics), 4),
        times_median: medianLikes ? round(t.public_metrics.like_count / medianLikes, 1) : null,
        text: t.text,
      }))
      .sort((a, b) => b.likes - a.likes),
  };
}

/** Some numbers move each week, so their entries carry the last day they hold. */
export const isStale = (entry, now = Date.now()) => Boolean(entry.until) && new Date(now).toISOString().slice(0, 10) > entry.until;

/** An entry made for one day goes out on that day in New York, and on no other. */
export const isOffDay = (entry, now = Date.now()) => Boolean(entry.day) && new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(now) !== entry.day;

export function readQueue() {
  return readFileSync(QUEUE, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line));
}

function check(id, file) {
  const text = readFileSync(file, "utf8").trim();
  let problems;
  if (id === "riff") problems = riffProblems(text);
  else if (id === "game") problems = gameProblems(text);
  else {
    const entry = readQueue().find((e) => e.id === id);
    if (!entry) throw new Error(`no queue entry ${id}`);
    problems = draftProblems(text, entry);
    if (isOffDay(entry)) problems.push(`it is for ${entry.day} only; send another entry`);
    if (isStale(entry)) problems.push(`its numbers held until ${entry.until}; send another entry`);
  }
  console.log(problems.join("\n") || "ok");
  return problems.length ? 1 : 0;
}

// One call to X's recent search. Never retried: each post read costs money.
export function searchX(params) {
  // curl, since the publisher's runs show the proxy attaching the token to curl's calls.
  const url = `https://api.x.com/2/tweets/search/recent?${new URLSearchParams(params)}`;
  const curl = spawnSync("curl", ["-sS", "-m", "60", "-w", "\n%{http_code}", "-H", "Authorization: Bearer proxy-attaches-the-token", url], { encoding: "utf8" });
  if (curl.status !== 0) throw new Error(`could not reach X for "${params.query}": ${curl.stderr || curl.error?.message}`);
  const [, body, status] = curl.stdout.match(/^([\s\S]*)\n(\d{3})$/);
  if (status !== "200") throw new Error(`X answered ${status} for "${params.query}": ${body.slice(0, 300)}`);
  try {
    const answer = JSON.parse(body);
    // X leaves out `data` when nothing matched, and says so in `meta`.
    if (!answer.data && answer.meta.result_count !== 0) throw new Error("no data");
    return answer;
  } catch (error) {
    throw new Error(`X answered 200 for "${params.query}", unreadable (${error.message}): ${body.slice(0, 300)}`);
  }
}

function trends() {
  const accounts = BENCHMARKS.map((handle) => {
    const answer = searchX({
      query: `from:${handle} -is:retweet -is:reply`,
      max_results: "20",
      "tweet.fields": "created_at,public_metrics",
    });
    return { account: handle, ...rankPosts(answer.data ?? []) };
  });
  console.log(JSON.stringify(accounts, null, 2));
  return 0;
}

function rate(file) {
  const { posts, ...medians } = rankPosts(JSON.parse(readFileSync(file, "utf8")).posts);
  console.log(JSON.stringify({ posts: posts.length, ...medians }));
  return 0;
}

function main([command, ...args]) {
  if (command === "check" && args.length === 2) return check(...args);
  if (command === "trends") return trends();
  if (command === "rate" && args.length === 1) return rate(...args);
  throw new Error("usage: post.mjs check <entry id | riff | game> <file>, trends, or rate <file>");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}
