import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { alreadyLogged, claimComment, claimHolder, defaultLane, formatReading, fromOwner, isOurPr, isPaused, isStuck, lastVerdict, ledgerComment, postLogLine, waitingEntries } from "../org.mjs";

describe("org steps", () => {
  it("sees the pause label", () => {
    assert.equal(isPaused([{ name: "org:control" }, { name: "org:paused" }]), true);
    assert.equal(isPaused([{ name: "org:control" }]), false);
  });

  it("puts the game director on the lower cap, and nobody else", () => {
    assert.equal(defaultLane("director"), "design");
    for (const agent of ["conductor", "evaluator", "publisher"]) assert.equal(defaultLane(agent), "work");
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

describe("post log", () => {
  const id = "2135380240192970967";

  it("writes the line the publisher matches entries on", () => {
    assert.equal(postLogLine("005-04", id, "", "t"), `Entry 005-04 · X post ${id} · https://x.com/doglegdata/status/${id} · t`);
    assert.equal(postLogLine("reply", id, "", "t").startsWith("Reply · X post "), true);
    assert.equal(postLogLine("riff", id, "", "t"), `Riff · X post ${id} · https://x.com/doglegdata/status/${id} · t`);
    assert.equal(postLogLine("comment", id, "", "t").startsWith("Comment · X post "), true);
    assert.equal(postLogLine("game", id, "", "t"), `Game · X post ${id} · https://x.com/doglegdata/status/${id} · t`);
    assert.equal(postLogLine("toString", id, "", "t"), null);
    assert.equal(postLogLine("005-04", "skipped", "names a person", "t"), "Entry 005-04 · skipped · names a person · t");
  });

  it("refuses the file path that replaced entries 005-04 and 005-05", () => {
    assert.equal(postLogLine("@/tmp/claude-0/scratchpad/log-005-04.md", undefined, "", "t"), null);
    assert.equal(postLogLine("005-04", "@/tmp/log.md", "", "t"), null);
    assert.equal(postLogLine("005-04", "skipped", "", "t"), null);
  });

  it("refuses to skip a post that was never queued", () => {
    assert.equal(postLogLine("reply", "skipped", "why", "t"), null);
    assert.equal(postLogLine("riff", "skipped", "why", "t"), null);
  });

  it("finds a post that is already logged, and only that one", () => {
    const log = [postLogLine("005-04", id, "", "t")];
    assert.equal(alreadyLogged(log, "005-04", id), true);
    assert.equal(alreadyLogged(log, "005-05", "2135440595640270900"), false);
    assert.equal(alreadyLogged(log, "005-04", "skipped"), false);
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

describe("who wrote it", () => {
  const now = Date.parse("2026-12-25T04:00:00Z");
  const by = (login, id, body) => ({ login, id, body, created_at: "2026-12-25T03:50:00Z" });

  it("ignores a stranger's claim, verdict and log line", () => {
    const claims = [by("stranger", 1, claimComment("conductor", "x")), by("rathor21", 2, claimComment("conductor", "x"))];
    assert.equal(claimHolder(fromOwner(claims), "conductor", now).id, 2);
    assert.equal(lastVerdict(fromOwner([by("rathor21", 1, "Gate: pass"), by("stranger", 2, "Gate: FAIL")])), "pass");
    const log = fromOwner([by("stranger", 1, postLogLine("005-01", "2135380240192970967", "", "t"))]);
    assert.deepEqual(waitingEntries(["005-01"], log.map((c) => c.body)), ["005-01"]);
  });

  it("drops a comment with no author, and a look-alike login", () => {
    assert.deepEqual(fromOwner([{ body: "x" }, by(null, 1, "x"), by("rathor21-bot", 2, "x")]), []);
  });

  it("takes only rathor21's PRs from a branch of this repo", () => {
    assert.equal(isOurPr({ login: "rathor21", headRepo: "rathor21/dogleg-data" }), true);
    assert.equal(isOurPr({ login: "stranger", headRepo: "stranger/dogleg-data" }), false);
    assert.equal(isOurPr({ login: "rathor21", headRepo: "stranger/dogleg-data" }), false);
    assert.equal(isOurPr({ login: "stranger", headRepo: "rathor21/dogleg-data" }), false);
    assert.equal(isOurPr({ login: "rathor21", headRepo: null }), false); // a deleted fork
  });
});

describe("waitingEntries", () => {
  const ids = ["005-01", "005-02", "005-03"];
  it("drops sent and skipped entries", () => {
    const bodies = [postLogLine("005-01", "2135380240192970967", "", "t"), postLogLine("005-02", "skipped", "failed the job test", "t")];
    assert.deepEqual(waitingEntries(ids, bodies), ["005-03"]);
  });
  it("keeps entries the log only mentions, and ignores replies and riffs", () => {
    const bodies = ["Entry 005-01 failed to send", postLogLine("reply", "2135380240192970967", "", "t"), postLogLine("riff", "2135440595640270900", "", "t")];
    assert.deepEqual(waitingEntries(ids, bodies), ids);
  });
});
