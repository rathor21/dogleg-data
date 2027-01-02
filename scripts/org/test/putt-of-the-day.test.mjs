import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { checkVideo } from "../../../relay/x-post/src/policy.mjs";

const ROOT = new URL("../../../", import.meta.url);
const read = (path) => readFileSync(new URL(path, ROOT), "utf8");
const { days } = JSON.parse(read("site/nine-greens/data/days.json"));
const putts = new Map(JSON.parse(read("site/nine-greens/data/famous.json")).putts.map((p) => [p.id, p]));
const posts = read("docs/agents/post-queue.jsonl").split("\n").filter(Boolean).map((l) => JSON.parse(l)).filter((e) => e.day && e.id.startsWith("023-"));

describe("the putt of the day", () => {
  it("is the putt the game plays that day", () => {
    assert.ok(posts.length);
    for (const post of posts) {
      const date = post.day.replaceAll("-", ""), putt = putts.get(days.find((d) => d.date === date)?.ninth);
      assert.ok(putt, `${post.id}: the calendar has no famous putt on ${post.day}`);
      assert.ok(post.text.includes(putt.player), `${post.id}: ${post.day} is ${putt.player}'s putt`);
      assert.ok(post.facts.startsWith(putt.story), `${post.id}: the story changed in the game`);
      assert.equal(post.video, `launch/023-social/clips/${date}.mp4`);
    }
  });

  it("has a clip the relay takes, and a link the counter can read", () => {
    for (const post of posts) {
      assert.ok(existsSync(new URL(post.video, ROOT)), post.video);
      const bytes = readFileSync(new URL(post.video, ROOT));
      assert.equal(checkVideo(bytes.subarray(0, 12), bytes.length).ok, true, post.id);
      assert.equal(post.text.split("\n").at(-1), `https://doglegdata.com/nine-greens/?utm_source=x&utm_campaign=${post.id}`);
    }
  });
});
