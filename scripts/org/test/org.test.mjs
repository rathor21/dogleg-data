import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { formatReading, isPaused, ledgerComment } from "../org.mjs";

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
