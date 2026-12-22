import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { claimComment, claimHolder, formatReading, isPaused, isStuck, lastVerdict, ledgerComment } from "../org.mjs";

describe("org steps", () => {
  it("sees the pause label", () => {
    assert.equal(isPaused([{ name: "org:control" }, { name: "org:paused" }]), true);
    assert.equal(isPaused([{ name: "org:control" }]), false);
  });

  it("formats a ledger comment", () => {
    const body = ledgerComment(
      "publisher",
      { at: "a", five_hour: 0.1, seven_day: 0.2 },
      { at: "b", five_hour: 0.12, seven_day: 0.21 },
      "posted one entry",
    );
    assert.match(body, /\*\*publisher\*\* a to b/);
    assert.match(body, /Start: 5h 0.1, 7d 0.2/);
    assert.match(body, /Did: posted one entry/);
    assert.equal(formatReading(null), "no reading");
  });
});

describe("run claims", () => {
  const now = Date.parse("2026-12-21T18:05:44Z");
  const at = (iso, id, body) => ({ id, body, created_at: iso });

  it("gives the overlap of 2026-12-21 18:05 to the run that started at 17:43", () => {
    const comments = [
      at("2026-12-21T18:05:44Z", 20, claimComment("conductor", "2026-12-21T18:05:44Z")),
      at("2026-12-21T17:43:30Z", 10, claimComment("conductor", "2026-12-21T17:43:30Z")),
    ];
    assert.equal(claimHolder(comments, "conductor", now).id, 10);
  });

  it("frees the claim when the first run writes its ledger line", () => {
    const comments = [
      at("2026-12-21T17:43:30Z", 10, ledgerComment("conductor", null, null, "built 009")),
      at("2026-12-21T18:05:44Z", 20, claimComment("conductor", "2026-12-21T18:05:44Z")),
    ];
    assert.equal(claimHolder(comments, "conductor", now).id, 20);
  });

  it("ignores a crashed run's claim after 90 minutes, and other agents' claims", () => {
    const comments = [
      at("2026-12-21T16:35:00Z", 10, claimComment("conductor", "x")),
      at("2026-12-21T18:00:00Z", 11, claimComment("evaluator", "x")),
    ];
    assert.equal(claimHolder(comments, "conductor", now), null);
  });
});

describe("stuck PRs", () => {
  it("reads every verdict style the evaluator has used, and the last one wins", () => {
    assert.equal(lastVerdict([{ body: "## Gate: FAIL (evaluator, 2026-12-21)" }]), "fail");
    assert.equal(lastVerdict([{ body: "## Gate: FAIL stands" }, { body: "Gate: **pass**. Merged as 8e4751e" }]), "pass");
    assert.equal(lastVerdict([{ body: "**Gate: pass. Merged as 3be64f1.**" }]), "pass");
    assert.equal(lastVerdict([{ body: "**Gate FAIL** (evaluator, 2026-12-21 23:55 UTC, head df7e654). Not merged." }]), "fail"); // PR #105
    assert.equal(lastVerdict([{ body: "**Gate FAIL** (evaluator)" }, { body: "Gate PASS on 5031f7a. Merged with a merge commit." }]), "pass");
    assert.equal(lastVerdict([{ body: "## Evaluator gate: PASS (head b274af0)" }]), "pass");
    assert.equal(lastVerdict([{ body: "The gate failed once" }]), null);
    assert.equal(lastVerdict([{ body: "Fixes for the gate FAIL of 2026-12-21 16:42 UTC." }]), null);
  });

  it("flags PR #100, and leaves tool PRs and fresh pushes alone", () => {
    const now = Date.parse("2026-12-21T22:35:00Z");
    const pr = { headRef: "seo/prerender-answers", verdict: "fail", lastCommitAt: "2026-12-21T16:38:00Z" };
    assert.equal(isStuck(pr, now), true);
    assert.equal(isStuck({ ...pr, headRef: "tool/009-shots-received" }, now), false);
    assert.equal(isStuck({ ...pr, lastCommitAt: "2026-12-21T21:35:00Z" }, now), false);
  });
});
