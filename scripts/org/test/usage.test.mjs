import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { decide, parseEvent } from "../usage.mjs";

const HOUR = 3_600_000;
const NOW = Date.UTC(2026, 11, 20, 12);

function info(five, seven, { overage = false, status = "allowed" } = {}) {
  return {
    status,
    isUsingOverage: overage,
    unifiedWindows: {
      five_hour: { utilization: five, resetsAt: (NOW + 2 * HOUR) / 1000 },
      seven_day: { utilization: seven, resetsAt: (NOW + 48 * HOUR) / 1000 },
    },
  };
}

describe("usage gate", () => {
  it("reads the last rate_limit_event from stream-json", () => {
    const text = [
      '{"type":"system"}',
      "not json",
      '{"type":"rate_limit_event","rate_limit_info":{"status":"allowed","unifiedWindows":{"five_hour":{"utilization":0.11}}}}',
      '{"type":"result"}',
    ].join("\n");
    assert.equal(parseEvent(text).unifiedWindows.five_hour.utilization, 0.11);
    assert.equal(parseEvent("nothing"), null);
  });

  it("lets work start at any reading inside the plan", () => {
    for (const [five, seven] of [[0.2, 0.3], [0.6, 0.6], [0.95, 0.99]]) {
      const result = decide(info(five, seven));
      assert.equal(result.ok, true);
      assert.equal(result.code, 0);
      assert.equal(result.five_hour, five);
      assert.equal(result.seven_day, seven);
    }
  });

  it("stops on paid overage and at the plan's own limit, however low the reading", () => {
    const overage = decide(info(0.1, 0.1, { overage: true }));
    assert.equal(overage.code, 3);
    assert.equal(overage.ok, false);
    assert.equal(overage.overage, true);
    const limit = decide(info(0.1, 0.1, { status: "rejected" }));
    assert.equal(limit.code, 3);
    assert.equal(limit.ok, false);
  });

  it("reads percent values as fractions", () => {
    assert.equal(decide(info(20, 30)).five_hour, 0.2);
  });

  it("fails closed when there is no event to read", () => {
    assert.equal(decide(null).ok, false);
    assert.equal(decide(null).code, 2);
  });
});
