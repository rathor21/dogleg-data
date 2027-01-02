import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { MAX_QUERY, matchSent, mergeSlate, pagesFor, rankCandidates, readSlate, sendUrl, slateBody, slateProblems, topicQueries } from "../engage.mjs";
import { BENCHMARKS, readQueue } from "../post.mjs";

const list = JSON.parse(readFileSync(new URL("../../../docs/agents/x-watchlist.json", import.meta.url), "utf8"));
const queue = readQueue();
const now = Date.parse("2026-12-23T18:00:00Z");
const hoursAgo = (h) => new Date(now - h * 3_600_000).toISOString();

const item = (over = {}) => ({
  kind: "comment",
  target: "2135435225899688312",
  author: "adamyounggolf",
  posted_at: hoursAgo(2),
  post: "Most golfers think they should hole every short putt.",
  why: "He is talking about short putts.",
  entry: "015-02",
  text: "Arccos has a 20 handicap at 43% from 3 to 5 feet. Every \"that's good\" is a donation.",
  ...over,
});
const problems = (over) => slateProblems([item(over)], queue, list.never);

describe("the watchlist", () => {
  it("never holds a benchmark account or a person on both lists", () => {
    for (const handle of BENCHMARKS) assert.ok(list.never.includes(handle), handle);
    const never = list.never.map((h) => h.toLowerCase());
    assert.deepEqual(list.people.filter((p) => never.includes(p.handle.toLowerCase())), []);
  });

  it("points every topic at a page with queue entries, in lowercase with no hyphen", () => {
    for (const { pages, terms } of list.topics) {
      for (const page of pages) assert.ok(queue.some((e) => e.id.startsWith(`${page}-`)), page);
      for (const term of terms) assert.match(term, /^[a-z0-9 ]+$/);
    }
  });

  it("fits every topic into searches X accepts", () => {
    const queries = topicQueries(list);
    for (const query of queries) assert.ok(query.length <= MAX_QUERY, `${query.length}`);
    for (const term of list.topics.flatMap((t) => t.terms)) {
      assert.equal(queries.filter((q) => q.includes(`"${term}"`)).length, 1, term);
    }
  });
});

describe("rankCandidates", () => {
  const tweet = (id, over = {}) => ({
    id, text: "Range balls and a 7-iron", created_at: hoursAgo(2), reply_settings: "everyone",
    public_metrics: { like_count: 5, reply_count: 1, impression_count: 4000 }, ...over,
  });
  const ids = (found) => rankCandidates(found, list, now).map((c) => c.target);

  it("puts the fastest post first and names the pages it fits", () => {
    const slow = { tweet: tweet("1", { created_at: hoursAgo(20) }), author: "a", named: true };
    const fast = { tweet: tweet("2"), author: "b", named: true };
    const ranked = rankCandidates([slow, fast], list, now);
    assert.deepEqual(ranked.map((c) => [c.target, c.views_per_hour]), [["2", 2000], ["1", 200]]);
    assert.deepEqual(ranked[0].pages, ["014"]);
  });

  it("drops closed replies, banned accounts, repeats and strangers nobody read", () => {
    const quiet = tweet("5", { public_metrics: { like_count: 0, reply_count: 0, impression_count: 40 } });
    assert.deepEqual(ids([
      { tweet: tweet("1", { reply_settings: "following" }), author: "a", named: true },
      { tweet: tweet("2"), author: "EngineeringOlf", named: false },
      { tweet: tweet("3"), author: "a", named: true },
      { tweet: tweet("3"), author: "a", named: false },
      { tweet: quiet, author: "c", named: false },
      { tweet: tweet("6"), author: undefined, named: false },
    ]), ["3"]);
    assert.deepEqual(ids([{ tweet: quiet, author: "c", named: true }]), ["5"]);
  });

  it("carries a stranger's follower count", () => {
    const found = [{ tweet: tweet("1"), author: "a", followers: 812, named: false }];
    assert.equal(rankCandidates(found, list, now)[0].followers, 812);
  });

  it("reads a hyphen as a space", () => {
    assert.deepEqual(pagesFor("A Hole-In-One!", list.topics), ["016"]);
  });

  it("sends somebody who wants a golf game to the game, and a golfer's own game nowhere", () => {
    assert.deepEqual(pagesFor("Is there a Golf-Wordle or any daily golf game?", list.topics), ["023"]);
    assert.deepEqual(pagesFor("My golf game is falling apart", list.topics), []);
  });
});

describe("slateProblems", () => {
  it("passes a sourced comment and one with no number", () => {
    assert.deepEqual(problems(), []);
    assert.deepEqual(problems({ entry: "none", text: "The hole gets smaller when a press is on." }), []);
  });

  it("lets a comment repeat the post's own number, and no other", () => {
    const post = "I holed 71 of 100 from 4 feet today.";
    assert.deepEqual(problems({ entry: "none", post, text: "71 with nobody watching. Now do it for five bucks." }), []);
    assert.deepEqual(problems({ entry: "none", post, text: "Most golfers would make 52." }), ["item 1: number with no source: 52"]);
    assert.deepEqual(problems({ text: "Arccos has a 20 handicap at 34% from 3 to 5 feet." }), ["item 1: number with no source: 34"]);
  });

  it("refuses a link, a tag, a banned account, an unknown entry and a repost with text", () => {
    assert.ok(problems({ entry: "none", text: "See doglegdata.com" }).includes("item 1: a comment carries no link"));
    assert.ok(problems({ entry: "none", text: "Ask @LouStagner" }).some((p) => p.includes("tags nobody")));
    assert.deepEqual(problems({ author: "engineeringolf" }), ["item 1: engineeringolf is on the never list"]);
    assert.ok(problems({ entry: "999-01" })[0].includes("no queue entry 999-01"));
    assert.deepEqual(problems({ kind: "repost" }), ["item 1: a repost carries no text"]);
    assert.deepEqual(problems({ kind: "repost", text: undefined }), []);
  });

  it("wants no link even when the entry has one", () => {
    const linked = queue.find((e) => e.id === "016-05");
    assert.equal(linked.link, true);
    assert.deepEqual(problems({ entry: "016-05", text: "My model has a 15 handicap making one every 247 years. Buy the drinks now." }), []);
  });

  it("takes two posts by one person, and refuses two items for one post", () => {
    const other = { text: "Pick it up fast.", entry: "none" };
    const both = (over) => slateProblems([item(), item({ ...other, ...over })], queue, list.never);
    assert.deepEqual(both({ target: "2135435225899688313" }), []);
    for (const kind of ["comment", "quote", "answer"]) assert.deepEqual(both({ kind }), ["two items for post 2135435225899688312"]);
  });

  it("lets a comment link to us when the post asked for what we have", () => {
    const text = "Nine greens a day, free. https://doglegdata.com/nine-greens/?utm_source=x&utm_campaign=asked";
    const asked = { entry: "none", post: "Is there a daily golf game like Wordle?", asked: true };
    assert.deepEqual(problems({ ...asked, text }), []);
    assert.deepEqual(problems({ ...asked, asked: undefined, text }).filter((p) => p.includes("carries no link")).length, 1);
    assert.deepEqual(problems({ ...asked, kind: "quote", text }).filter((p) => p.includes("carries no link")).length, 1);
    assert.deepEqual(problems({ ...asked, text: "Try https://evil.example/golf" }), ["item 1: link not in the entry: https://evil.example/golf"]);
    assert.deepEqual(problems({ entry: "016-05", asked: true, text: "My model has a 15 handicap making one every 247 years. Test it: doglegdata.com/hole-in-one/" }), []);
  });
});

describe("the issue", () => {
  it("reads back what it wrote, whatever the text holds, and leaves the post's words out", () => {
    const text = "Aim --> left <b>\nthen 'pray' (a lot)";
    const body = slateBody([item({ text })]);
    assert.equal(readSlate(body)[0].text, text);
    assert.equal(body.includes("hole every short putt"), false);
    assert.equal(body.split("-->").length - 1, 2); // the quoted text, and the end of the data line
  });

  it("reads its own list when a comment quotes the marker", () => {
    const text = "<!-- slate [] -->";
    assert.equal(readSlate(slateBody([item({ text })]))[0].text, text);
  });

  it("opens the reply, and points a quote and a repost at the post", () => {
    const reply = new URL(sendUrl(item()));
    assert.equal(reply.searchParams.get("in_reply_to"), "2135435225899688312");
    assert.equal(reply.searchParams.get("text"), null); // long links came back broken from GitHub
    assert.ok(slateBody([item()]).includes(`~~~text\n${item().text}\n~~~`)); // the text sits in a block to copy
    assert.equal(slateBody([item({ text: "a\n~~~\nb" })]).match(/^~~~/gm).length, 2); // no text can close its block
    assert.equal(new URL(sendUrl(item({ kind: "quote" }))).searchParams.get("url"), "https://x.com/adamyounggolf/status/2135435225899688312");
    assert.equal(sendUrl(item({ kind: "repost" })), "https://x.com/adamyounggolf/status/2135435225899688312");
  });

  it("names no one with an @, so GitHub notifies no stranger", () => {
    assert.equal(slateBody([item({ why: "@adamyounggolf on putts" })]).includes("@"), false);
  });

  it("keeps one item a post and drops day-old posts", () => {
    const first = item();
    assert.deepEqual(mergeSlate([first], [item({ text: "Another go." })], now), [first]);
    assert.deepEqual(mergeSlate([item({ posted_at: hoursAgo(25) })], [], now), []);
  });

  it("shows every fresh item: new ones first, in the order the publisher gave", () => {
    const many = (from, count) => Array.from({ length: count }, (_, i) => item({ target: `21354352258996${from + i}`, posted_at: hoursAgo((i * 7) % 20) }));
    const earlier = many(10000, 9), added = many(20000, 15), sent = item({ sent: "2135900000000000000" });
    assert.deepEqual(mergeSlate([sent, ...earlier], added, now), [...added, ...earlier, sent]);
    assert.equal(slateBody([...added, ...earlier, sent]).match(/^### /gm).length, 24);
  });

  it("hides a sent item and still blocks a second comment on that post", () => {
    const sent = item({ sent: "2135900000000000000" }), next = item({ target: "2135435225899688313" });
    assert.match(slateBody([sent]), /Nothing waiting/);
    assert.deepEqual(mergeSlate([sent], [item({ text: "Another go." })], now), [sent]);
    assert.deepEqual(mergeSlate([sent], [next], now), [next, sent]); // the same person, another post
  });

  it("points a phone at the page that sends with one tap", () => {
    assert.match(slateBody([item()]), /https:\/\/relay\.doglegdata\.com\/send/);
  });
});

describe("an answer to someone who replied to us", () => {
  const reply = item({ kind: "answer", target: "2135435225899688313", posted_at: hoursAgo(1) });

  it("goes up once per reply", () => {
    assert.deepEqual(mergeSlate([], [reply, reply], now), [reply]);
  });

  it("may carry its entry's link and no other", () => {
    const text = "My model has a 15 handicap making one every 247 years. https://doglegdata.com/hole-in-one/";
    assert.deepEqual(problems({ kind: "answer", entry: "016-05", text }), []);
    assert.ok(problems({ kind: "answer", entry: "none", text: "It's at doglegdata.com" }).some((p) => p.includes("link not in the entry")));
  });

  it("opens a reply and is logged as a comment", () => {
    assert.equal(new URL(sendUrl(reply)).searchParams.get("in_reply_to"), reply.target);
    assert.equal(matchSent([reply], [{ id: "14", referenced_tweets: [{ type: "replied_to", id: reply.target }] }])[0].kind, "comment");
  });
});

describe("matchSent", () => {
  it("pairs an item with our post on the same target, by what Sunny did", () => {
    const tweets = [
      { id: "11", referenced_tweets: [{ type: "replied_to", id: "999" }] },
      { id: "12", referenced_tweets: [{ type: "quoted", id: item().target }] },
      { id: "13" },
    ];
    assert.deepEqual(matchSent([item()], tweets), [{ target: item().target, author: "adamyounggolf", kind: "quote", id: "12" }]);
    assert.deepEqual(matchSent([item()], tweets.slice(0, 1)), []);
  });
});
