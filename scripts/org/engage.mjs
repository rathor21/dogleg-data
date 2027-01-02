#!/usr/bin/env node
// Finds X posts worth a comment, checks the comments the publisher wrote, and
// puts them in front of Sunny, who sends them: on a phone with one tap at
// https://relay.doglegdata.com/send, or from the issue.
// No command here sends anything to X: X's API refuses a reply to someone who
// did not mention or quote us first, and its rules ban automating the browser.
//
//   node scripts/org/engage.mjs scout <hours> [--topics]
//       Prints posts from the last <hours> by the people in
//       docs/agents/x-watchlist.json, most viewed per hour first. --topics adds
//       a search on the subjects our pages cover. Each post read costs money,
//       so run it once per run. Never retried.
//
//   node scripts/org/engage.mjs check <slate.json>
//       Checks the slate. Exit 0: ok. Exit 1: problems, one per line.
//
//   node scripts/org/engage.mjs publish <slate.json>
//       Checks the slate, then adds it to the issue "Comments to send", ahead
//       of what waits there. Put the best first: the list keeps your order. All
//       of it is shown, and an item drops off a day after its post went up.
//       Prints the issue number and what is waiting.
//
//   node scripts/org/engage.mjs sync <hours>
//       Reads what @doglegdata sent by hand in the last <hours>, writes each
//       item from the slate to Post log, and stops showing it.
//
// Exit 2 from any command: a read or a write failed.
//
// A slate is a JSON array with one item per post; one person may have several.
// `post` is the post's own text: the check lets a comment repeat its numbers,
// and nothing else reads it. `asked` is true when the post asks for what we
// have, such as a putting game or a daily golf game: that comment may link to
// doglegdata.com. No other comment carries a link.
//   { "kind": "comment" | "answer" | "quote" | "repost", "target": "<post id>",
//     "author": "<handle>", "posted_at": "<ISO time>", "post": "...",
//     "why": "<one line for Sunny>", "entry": "015-02" | "none", "text": "...",
//     "asked": true }

import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { findLinks, findMentions } from "../../relay/x-post/src/policy.mjs";
import { REPO } from "./org.mjs";
import { GOLF_TERM, draftProblems, ownLinks, readQueue, searchX } from "./post.mjs";

const WATCHLIST = new URL("../../docs/agents/x-watchlist.json", import.meta.url);
const ISSUE_TITLE = "Comments to send";
const OWNER = "rathor21";
const ACCOUNT = "doglegdata";
export const FRESH_HOURS = 24;
export const MAX_QUERY = 512; // X's limit for recent search on our plan
const MIN_TOPIC_VIEWS = 1000; // a stranger's post below this brings no readers
// An answer goes to someone who replied to us, so it may carry its entry's link.
const KINDS = { comment: "Comment", answer: "Answer", quote: "Quote post", repost: "Repost" };
const HOUR = 3_600_000;

const readWatchlist = () => JSON.parse(readFileSync(WATCHLIST, "utf8"));

// ---------- finding posts ----------

// Packs the topic terms into as few searches as X's query limit allows.
export function topicQueries({ topics, never, people }) {
  const skip = [...never, ...people.map((p) => p.handle)].map((handle) => ` -from:${handle}`).join("");
  const wrap = (terms) => `(${terms.join(" OR ")}) lang:en -is:retweet -is:reply${skip}`;
  const queries = [];
  let batch = [];
  for (const term of topics.flatMap((t) => t.terms).map((t) => `"${t}"`)) {
    if (batch.length && wrap([...batch, term]).length > MAX_QUERY) {
      queries.push(wrap(batch));
      batch = [];
    }
    batch.push(term);
  }
  return batch.length ? [...queries, wrap(batch)] : queries;
}

export function pagesFor(text, topics) {
  const plain = text.toLowerCase().replaceAll("-", " ");
  return [...new Set(topics.filter((t) => t.terms.some((term) => plain.includes(term))).flatMap((t) => t.pages))];
}

// `found` holds { tweet, author, named }. Returns what the publisher reads.
export function rankCandidates(found, { topics, never }, now = Date.now()) {
  const banned = new Set(never.map((h) => h.toLowerCase()));
  const seen = new Set();
  return found
    .filter(({ tweet, author, named }) => {
      if (seen.has(tweet.id) || !author || banned.has(author.toLowerCase())) return false;
      seen.add(tweet.id);
      // Anything but "everyone" means X will refuse our comment.
      if (tweet.reply_settings && tweet.reply_settings !== "everyone") return false;
      return named || (tweet.public_metrics.impression_count ?? 0) >= MIN_TOPIC_VIEWS;
    })
    .map(({ tweet, author, named, followers }) => {
      const hours = Math.max((now - Date.parse(tweet.created_at)) / HOUR, 0.25);
      const m = tweet.public_metrics;
      return {
        target: tweet.id,
        author,
        named,
        followers, // only for topic searches; a named person's count is not read
        posted_at: tweet.created_at,
        hours_old: Number(hours.toFixed(1)),
        views: m.impression_count ?? 0,
        views_per_hour: Math.round((m.impression_count ?? 0) / hours),
        likes: m.like_count,
        replies: m.reply_count,
        pages: pagesFor(tweet.text, topics),
        post: tweet.text,
      };
    })
    .sort((a, b) => b.views_per_hour - a.views_per_hour);
}

function scout(hours, withTopics) {
  const list = readWatchlist();
  const common = {
    // X wants whole seconds.
    start_time: new Date(Date.now() - hours * HOUR).toISOString().replace(/\.\d{3}Z$/, "Z"),
    max_results: "10",
    "tweet.fields": "created_at,public_metrics,reply_settings",
  };
  const found = list.people.flatMap(({ handle }) =>
    (searchX({ ...common, query: `from:${handle} -is:retweet -is:reply` }).data ?? []).map((tweet) => ({ tweet, author: handle, named: true })),
  );
  if (withTopics) {
    for (const query of topicQueries(list)) {
      const fields = `${common["tweet.fields"]},author_id`;
      const answer = searchX({ ...common, query, sort_order: "relevancy", "tweet.fields": fields, expansions: "author_id", "user.fields": "username,public_metrics" });
      const users = new Map((answer.includes?.users ?? []).map((u) => [u.id, u]));
      found.push(...(answer.data ?? []).map((tweet) => {
        const user = users.get(tweet.author_id);
        return { tweet, author: user?.username, followers: user?.public_metrics?.followers_count, named: false };
      }));
    }
  }
  console.log(JSON.stringify(rankCandidates(found, list), null, 2));
  return 0;
}

// ---------- checking the slate ----------

export function itemProblems(item, queue, never) {
  const problems = [];
  if (!KINDS[item.kind]) problems.push(`kind must be one of ${Object.keys(KINDS).join(", ")}`);
  if (!/^\d{15,20}$/.test(item.target ?? "")) problems.push("target must be a post id string");
  if (!/^\w{1,15}$/.test(item.author ?? "")) problems.push("author must be a handle with no @");
  else if (never.some((h) => h.toLowerCase() === item.author.toLowerCase())) problems.push(`${item.author} is on the never list`);
  if (Number.isNaN(Date.parse(item.posted_at))) problems.push("posted_at must be a time");
  if (!item.why?.trim()) problems.push("why is missing");
  if (item.kind === "repost") return item.text ? [...problems, "a repost carries no text"] : problems;

  const text = item.text?.trim();
  if (!text) return [...problems, "text is missing"];
  if (!item.post?.trim()) problems.push("post is missing");
  const asked = item.kind === "comment" && item.asked === true;
  if (item.kind !== "answer" && !asked && findLinks(text).length) problems.push("a comment carries no link");
  const links = asked ? ownLinks(text) : [];
  if (findMentions(text).length) problems.push("a comment tags nobody; X already tells the author");
  if (item.entry === "none") {
    return [...problems, ...draftProblems(text, { text: "", facts: item.post, links }, text.replace(GOLF_TERM, " "))];
  }
  const entry = queue.find((e) => e.id === item.entry);
  if (!entry) return [...problems, `no queue entry ${item.entry}; write "none" for a comment with no number of ours`];
  const facts = `${entry.facts ?? ""} ${item.post ?? ""}`;
  return [...problems, ...draftProblems(text, { ...entry, facts, link: false, links })];
}

export function slateProblems(items, queue, never) {
  const problems = items.flatMap((item, i) => itemProblems(item, queue, never).map((p) => `item ${i + 1}: ${p}`));
  const repeated = (values) => [...new Set(values.filter((v, i) => v && values.indexOf(v) !== i))];
  problems.push(...repeated(items.map((i) => i.target)).map((target) => `two items for post ${target}`));
  problems.push(...repeated(items.map((i) => i.text?.trim())).map((t) => `the same text twice: ${t}`));
  return problems;
}

// ---------- the issue ----------

const isWaiting = (item) => !item.sent;

// One item a post, and the earlier one wins. A sent item stays in the list,
// unseen, until its day is up, so its post gets no second comment.
export function mergeSlate(earlier, added, now = Date.now()) {
  const posts = new Set();
  const fresh = (items) => items.filter((i) => now - Date.parse(i.posted_at) < FRESH_HOURS * HOUR && !posts.has(i.target) && posts.add(i.target));
  const old = fresh(earlier);
  return [...fresh(added), ...old.filter(isWaiting), ...old.filter((i) => i.sent)];
}

const postUrl = (item) => `https://x.com/${item.author}/status/${item.target}`;

// Opens X's composer on the right post. Only the person can send. The text stays out of the
// link: a cloud session's writes to GitHub came back with the longer links broken (issue 191).
export function sendUrl(item) {
  if (item.kind === "repost") return postUrl(item);
  const query = item.kind === "quote" ? `url=${encodeURIComponent(postUrl(item))}` : `in_reply_to=${item.target}`;
  return `https://x.com/intent/tweet?${query}`;
}

const DATA = /<!-- slate (.*) -->/g;

export function slateBody(items) {
  const lines = [
    "Comments the publisher drafted for the Dogleg Data account, best first. **On your phone, open https://relay.doglegdata.com/send**: each button opens X with the words filled in. From here, switch X to the account, read the post, copy the draft, open the reply, paste and send. Put it in your own words where you can: X hides replies it takes for machine-written. Skip any you don't like: it drops off a day after the post went up.",
    "",
  ];
  const waiting = items.filter(isWaiting);
  waiting.forEach((item, i) => {
    const until = new Date(Date.parse(item.posted_at) + FRESH_HOURS * HOUR);
    const when = until.toLocaleString("en-US", { timeZone: "America/New_York", weekday: "short", hour: "numeric", minute: "2-digit" });
    lines.push(`### ${i + 1}. ${KINDS[item.kind]}: ${item.author}`, "", item.why.replaceAll("@", ""), "");
    // A code block: GitHub puts a copy button on it, and nothing in it turns into markup.
    if (item.text) lines.push("~~~text", item.text.replaceAll("~~~", ""), "~~~", "");
    const label = { repost: "Open the post and tap repost", quote: "Open the quote post in X" }[item.kind] ?? "Open the reply in X";
    lines.push(`**[${label}](${sendUrl(item)})** · [see the post](${postUrl(item)}) · good until ${when} New York`, "");
  });
  if (!waiting.length) lines.push("Nothing waiting.", "");
  // The script reads its own list back from here. Escaped, so no text can close the comment or tag a GitHub user.
  const data = items.map(({ post, ...rest }) => rest);
  lines.push(`<!-- slate ${JSON.stringify(data).replace(/[<>@]/g, (c) => `\\u00${c.charCodeAt(0).toString(16)}`)} -->`);
  return lines.join("\n");
}

export function readSlate(body) {
  const match = [...body.matchAll(DATA)].at(-1); // ours is the last line; a comment could quote the marker
  if (!match) throw new Error(`the issue "${ISSUE_TITLE}" holds no slate line`);
  return JSON.parse(match[1]);
}

function gh(args) {
  const result = spawnSync("gh", ["api", ...args], { encoding: "utf8", timeout: 60_000 });
  if (result.status !== 0) throw new Error(`GitHub: ${(result.stderr || result.stdout || result.error?.message || "").trim()}`);
  return JSON.parse(result.stdout);
}

function findIssue() {
  const open = gh([`repos/${REPO}/issues?state=open&labels=org:control&creator=${OWNER}&per_page=100`]);
  return open.find((issue) => issue.title === ISSUE_TITLE) ?? null;
}

function saveSlate(issue, items) {
  const body = slateBody(items);
  if (issue) return gh(["-X", "PATCH", `repos/${REPO}/issues/${issue.number}`, "-f", `body=${body}`]).number;
  return gh(["-X", "POST", `repos/${REPO}/issues`, "-f", `title=${ISSUE_TITLE}`, "-f", `body=${body}`, "-f", "labels[]=org:control", "-f", "labels[]=ready-for-human"]).number;
}

function readItems(file) {
  const items = JSON.parse(readFileSync(file, "utf8"));
  if (!Array.isArray(items) || !items.length) throw new Error("the slate must be a JSON array with at least one item");
  return items;
}

function check(items) {
  const problems = slateProblems(items, readQueue(), readWatchlist().never);
  if (problems.length) console.log(problems.join("\n"));
  return problems.length ? 1 : 0;
}

function publish(file) {
  const items = readItems(file);
  if (check(items)) return 1;
  const issue = findIssue();
  const earlier = issue ? readSlate(issue.body) : [];
  const merged = mergeSlate(earlier, items);
  const added = merged.filter((m) => !earlier.some((e) => e.target === m.target)).map((m) => m.author);
  const number = saveSlate(issue, merged);
  // An author missing from `added` has an item on that post already, or the post is over a day old.
  console.log(JSON.stringify({ issue: number, added, waiting: merged.filter(isWaiting).length }));
  return 0;
}

// ---------- what Sunny sent ----------

const REFERENCE = { comment: "replied_to", quote: "quoted", repost: "retweeted" };

// Pairs each waiting item with the post @doglegdata made on the same target.
// Any kind counts: Sunny may quote a post the slate meant as a comment.
export function matchSent(waiting, tweets) {
  const kindOf = Object.fromEntries(Object.entries(REFERENCE).map(([kind, type]) => [type, kind]));
  return waiting.flatMap((item) => {
    for (const tweet of tweets) {
      const ref = (tweet.referenced_tweets ?? []).find((r) => r.id === item.target);
      if (ref) return [{ target: item.target, author: item.author, kind: kindOf[ref.type], id: tweet.id }];
    }
    return [];
  });
}

function sync(hours) {
  const issue = findIssue();
  const items = issue ? readSlate(issue.body) : [];
  const waiting = items.filter(isWaiting);
  if (!waiting.length) {
    console.log(JSON.stringify({ sent: [], waiting: 0 }));
    return 0;
  }
  const tweets = searchX({
    query: `from:${ACCOUNT} (is:reply OR is:quote OR is:retweet)`,
    start_time: new Date(Date.now() - hours * HOUR).toISOString().replace(/\.\d{3}Z$/, "Z"),
    max_results: "20",
    "tweet.fields": "created_at,referenced_tweets",
  }).data ?? [];
  const sent = matchSent(waiting, tweets);
  for (const { kind, id } of sent) {
    const log = spawnSync("node", [fileURLToPath(new URL("org.mjs", import.meta.url)), "postlog", kind, id], { encoding: "utf8" });
    if (log.status !== 0) throw new Error(`sent and unlogged, ${kind} ${id}: ${log.stderr.trim()}`);
  }
  const left = mergeSlate(items.map((i) => ({ ...i, sent: i.sent ?? sent.find((s) => s.target === i.target)?.id })), []);
  saveSlate(issue, left);
  console.log(JSON.stringify({ sent, waiting: left.filter(isWaiting).length }));
  return 0;
}

function main([command, arg, ...flags]) {
  const hours = Number(arg);
  const goodHours = hours > 0 && hours <= 7 * 24; // recent search reaches back 7 days
  if (command === "scout" && goodHours) return scout(hours, flags.includes("--topics"));
  if (command === "sync" && goodHours) return sync(hours);
  if (command === "check" && arg) {
    const code = check(readItems(arg));
    if (!code) console.log("ok");
    return code;
  }
  if (command === "publish" && arg) return publish(arg);
  throw new Error("usage: engage.mjs scout <hours> [--topics], check <slate.json>, publish <slate.json>, or sync <hours>");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}
