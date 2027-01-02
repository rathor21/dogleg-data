import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { draftProblems, gameProblems, isOffDay, isStale, rankPosts, riffProblems } from "../post.mjs";

const queue = readFileSync(new URL("../../../docs/agents/post-queue.jsonl", import.meta.url), "utf8")
  .split("\n").filter(Boolean).map((line) => JSON.parse(line));
const putt = queue.find((e) => e.id === "015-02");
const ace = queue.find((e) => e.id === "016-05");
const LINK = "https://doglegdata.com/hole-in-one/";

describe("draftProblems", () => {
  it("passes every queue entry against its own text", () => {
    assert.deepEqual(queue.flatMap((e) => draftProblems(e.text, e).map((p) => `${e.id}: ${p}`)), []);
  });

  it("passes a rewrite that uses the entry's numbers, alt text included", () => {
    assert.deepEqual(draftProblems("Tour pros hole 87% from 4 feet. A 20 handicap: 45%. Stop calling it a gimme.", putt), []);
    assert.deepEqual(draftProblems(`One ace every 247 years. That is my model's answer for a 15 handicap. ${LINK}`, ace), []);
  });

  it("catches a changed number", () => {
    assert.deepEqual(draftProblems("Arccos has a 20 handicap holing 34% from 3 to 5 feet.", putt), ["number with no source: 34"]);
  });

  it("compares values, not spelling", () => {
    const entry = { text: "1,065 rounds, 5.0 strokes, 1.44 putts, 14,800 to 1" };
    assert.deepEqual(draftProblems("1065 rounds, 5 strokes, 1.440 putts, 14800 to 1.", entry), []);
    assert.deepEqual(draftProblems("1 or 44", entry), ["number with no source: 44"]);
    assert.deepEqual(draftProblems("1.44 putts", { text: "1 of 44" }), ["number with no source: 1.44"]);
  });

  it("catches a dropped model label", () => {
    assert.equal(draftProblems(`A 15 handicap makes one ace every 247 years. ${LINK}`, ace).length, 1);
  });

  it("catches a missing link, a foreign link and a mention, and reads no number inside a link", () => {
    assert.deepEqual(draftProblems("My model says 247 years.", ace), ["the entry's link is missing"]);
    assert.deepEqual(draftProblems("Arccos calls it a coin flip: https://doglegdata.com/99/", putt), ["link not in the entry: https://doglegdata.com/99/"]);
    assert.deepEqual(draftProblems("Arccos calls it a coin flip, @arccosgolf", putt), ["mention not in the entry: @arccosgolf"]);
  });

  it("applies X's length and the prose rules", () => {
    assert.deepEqual(draftProblems("a".repeat(280), { text: "a" }), []);
    assert.equal(draftProblems("a".repeat(281), { text: "a" }).length, 1);
    assert.equal(draftProblems("You really missed that.", { text: "a" }).length, 1);
  });
});

describe("an entry with a last day", () => {
  it("is good through that day and stale the day after", () => {
    const entry = { until: "2027-01-16" };
    assert.equal(isStale(entry, Date.parse("2027-01-16T23:59:00Z")), false);
    assert.equal(isStale(entry, Date.parse("2027-01-17T00:00:00Z")), true);
    assert.equal(isStale({}, Date.parse("2030-01-01")), false);
  });
});

describe("an entry for one day", () => {
  it("goes out on that day in New York and on no other", () => {
    const entry = { day: "2027-01-03" };
    assert.equal(isOffDay(entry, Date.parse("2027-01-03T04:59:00Z")), true); // 11:59 PM on the 2nd
    assert.equal(isOffDay(entry, Date.parse("2027-01-03T05:00:00Z")), false);
    assert.equal(isOffDay(entry, Date.parse("2027-01-04T04:59:00Z")), false);
    assert.equal(isOffDay(entry, Date.parse("2027-01-04T05:00:00Z")), true);
    assert.equal(isOffDay({}), false);
  });
});

describe("riffProblems", () => {
  it("allows golf terms", () => {
    for (const text of ["A 3-putt is a lifestyle.", "I 3-putted again", "7-iron, 3 wood, par 3s, par-5, 18 holes", "Every 20 handicap owns a lob wedge"]) {
      assert.deepEqual(riffProblems(text), [], text);
    }
  });

  it("refuses every other number, a link and a mention", () => {
    for (const text of ["43% of golfers lie", "1.5 putts", "par 4.5", "1,065 holes", "A 3-putt from 3 feet", "See doglegdata.com", "Ask @pgatour"]) {
      assert.equal(riffProblems(text).length, 1, text);
    }
  });
});

describe("gameProblems", () => {
  const GAME = "https://doglegdata.com/nine-greens/";
  const wrong = (link) => [`the link must be ${GAME} with utm_source=x and a utm_campaign: ${link}`];

  it("holds a post about the game to a riff's rules, and lets it link to the game", () => {
    for (const text of [
      "I 3-putted the last hole of my own game.",
      `Nine greens, same for everyone. ${GAME}?utm_source=x&utm_campaign=game-0104`,
      `Beat me: ${GAME}?d=18-holes-7&utm_source=x&utm_campaign=3-putt-0104#g=abc.`,
    ]) assert.deepEqual(gameProblems(text), [], text);
    assert.deepEqual(gameProblems("Nobody made 43 of these."), ["number with no source: 43"]);
    assert.deepEqual(gameProblems("Ask @pgatour"), ["mention not in the entry: @pgatour"]);
  });

  it("refuses any other link, one the counter cannot name, and a second one", () => {
    for (const link of ["doglegdata.com/nine-greens/?utm_source=x&utm_campaign=a", GAME, `${GAME}?utm_source=x`, `${GAME}?utm_source=dm&utm_campaign=a`,
      `${GAME}#utm_source=x&utm_campaign=a`, `${GAME}how-it-works/?utm_source=x&utm_campaign=a`, "https://doglegdata.com/?utm_source=x&utm_campaign=a", "https://evil.example/nine-greens/?utm_source=x&utm_campaign=a"]) {
      assert.deepEqual(gameProblems(`Play: ${link}`), wrong(link));
    }
    const good = `${GAME}?utm_source=x&utm_campaign=a`;
    assert.deepEqual(gameProblems(`${good} or ${good}`), ["2 links; a post about the game carries one at most"]);
  });
});

describe("claims a digit check would miss", () => {
  const putts = { text: "Arccos has a 20 handicap holing 43% from 3 to 5 feet." };

  it("catches a dropped source and a spelled-out number", () => {
    assert.deepEqual(draftProblems("A 20 handicap makes 43% from 3 to 5 feet.", putts), ["the entry names a source; the draft names none"]);
    assert.deepEqual(draftProblems("Arccos has a 20 handicap making ninety percent from 3 to 5 feet.", putts), ["number word the entry lacks: ninety", "number word the entry lacks: percent"]);
  });

  it("catches a number credited to a source the entry does not name", () => {
    assert.deepEqual(draftProblems("TrackMan has a 20 handicap making 43% from 3 to 5 feet.", putts), ["source the entry does not name: trackman"]);
    assert.deepEqual(draftProblems("Arccos and Shot Scope have a 20 handicap making 43% from 3 to 5 feet.", putts), ["source the entry does not name: shot scope"]);
    assert.deepEqual(draftProblems("ARCCOS has a 20 handicap making 43% from 3 to 5 feet.", putts), []);
    assert.deepEqual(riffProblems("The PGA Tour should play one event with rental clubs."), []);
  });

  it("lets \"my model\" stand for the source it was fitted to", () => {
    assert.deepEqual(draftProblems("My model has a 15 handicap holing 23 in 100.", { text: "My model, fitted to Arccos make data, has a 15 handicap holing 23 in 100." }), []);
  });

  it("refuses an invented statistic in a riff", () => {
    assert.equal(riffProblems("Half of all golfers three-putt ten times a round.").length, 2);
  });
});

describe("rankPosts", () => {
  const now = Date.parse("2026-12-22T12:00:00Z");
  const post = (id, likes, impressions) => ({
    id, text: `post ${id}`, created_at: "2026-12-22T06:00:00Z",
    public_metrics: { like_count: likes, reply_count: 1, retweet_count: 2, quote_count: 3, bookmark_count: 4, impression_count: impressions },
  });

  it("takes the middle of an even count and sorts by likes", () => {
    const ranked = rankPosts([post("1", 10, 100), post("2", 90, 1000), post("3", 30, 400), post("4", 20, 100)], now);
    assert.equal(ranked.median_likes, 25);
    assert.equal(ranked.median_rate, 0.15); // rates 0.2, 0.1, 0.1, 0.3
    assert.deepEqual(ranked.posts.map((p) => p.likes), [90, 30, 20, 10]);
    assert.deepEqual(ranked.posts[0], { url: "https://x.com/i/status/2", hours_old: 6, likes: 90, impressions: 1000, rate: 0.1, times_median: 3.6, text: "post 2" });
  });

  it("leaves posts with no impressions out of the median rate", () => {
    const ranked = rankPosts([post("1", 10, 0), post("2", 10, 100)], now);
    assert.equal(ranked.median_rate, 0.2);
    assert.equal(ranked.posts[0].rate, null);
    assert.equal(rankPosts([post("1", 0, 0)], now).median_rate, null);
  });

  it("answers for an account with no posts", () => {
    assert.deepEqual(rankPosts([], now), { median_likes: null, median_rate: null, posts: [] });
  });
});
