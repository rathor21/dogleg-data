// No feature of a game ships uncounted (Sunny, 2027-01-02): each button and fold has a name, and the counter takes it.
//
//   node --test scripts/org/test/features.test.mjs
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import worker from "../../../workers/tally/src/worker.mjs";
import { d1 } from "../../../workers/tally/test/d1.mjs";
import { GAMES, controls, gameFeatures, siteControls } from "../../tally/features.mjs";

describe("every feature of a game is counted", () => {
  it("each button and fold has a name", () => {
    const bare = siteControls(GAMES).filter((c) => !c.name).map((c) => `${c.file}: ${c.tag.slice(0, 120)}`);
    assert.deepEqual(bare, [], "give each of these an id, or data-feature=\"what-it-is\" where there are several");
  });

  it("no name on the site is filled in by a script: a group's code or a score could go out with it", () => {
    assert.deepEqual(siteControls().filter((c) => c.filled).map((c) => `${c.file}: ${c.tag.slice(0, 120)}`), [], "give each of these a data-feature that says what it is");
  });

  it("the counter's Worker takes every name, so a new feature needs no deploy", async () => {
    const names = gameFeatures(), env = { DB: d1() };
    assert.ok(names.length > 30, `only ${names.length} features found`);
    for (let k = 0; k < names.length; k += 20) {
      const body = JSON.stringify({ page: "/nine-greens/", source: "direct", device: "phone", events: names.slice(k, k + 20).map((name) => ["feature", name]) });
      const request = new Request("https://doglegdata.com/tally", { method: "POST", headers: { origin: "https://doglegdata.com", "user-agent": "Mozilla/5.0 (iPhone)" }, body });
      assert.equal((await worker.fetch(request, env)).status, 204);
    }
    assert.deepEqual(env.DB.db.prepare("SELECT detail FROM counts ORDER BY detail").all().map((r) => r.detail), names);
  });

  it("reads a tag that never ends without trying it every way", () => {
    const began = performance.now();
    assert.deepEqual(controls(`<button ${"${}".repeat(5000)}`), []);
    assert.ok(performance.now() - began < 1000);
  });

  it("reads the names out of pages and scripts", () => {
    const of = (text) => controls(text).map((c) => (c.share ? "share" : c.name));
    assert.deepEqual(of('<button type="button" id="walk" hidden>'), ["walk"]);
    assert.deepEqual(of('<button data-feature="mode" id="x">'), ["mode"]);
    assert.deepEqual(of('<button type="button">'), [null]);
    assert.deepEqual(of('<button data-id="walk">'), [null]);
    assert.deepEqual(of('`<button id="${m.id}">`'), [null]); // it could carry what a player did
    assert.deepEqual(of('`<button ${a > b ? "x" : "y"} data-feature="tint">`'), ["tint"]);
    assert.deepEqual(of('<button id="share" data-copy="">'), ["share"]);
    assert.deepEqual(of('<details class="fold" id="older"><summary>'), ["older"]);
    assert.deepEqual(of('<a href="../">Home</a><a id="clip-save"><a data-copy="" id="x"><article id="y">'), ["clip-save", "share"]);
    assert.deepEqual(of('const b = document.createElement("button");'), [null]);
  });
});
