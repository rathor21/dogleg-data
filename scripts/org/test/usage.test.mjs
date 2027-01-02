import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { decide, parseEvent } from "../usage.mjs";

const HOUR = 3_600_000;
const NOW = Date.UTC(2026, 11, 20, 12);

function info(five, seven, { weeklyInHours = 48, overage = false, status = "allowed" } = {}) {
  return {
    status,
    isUsingOverage: overage,
    unifiedWindows: {
      five_hour: { utilization: five, resetsAt: (NOW + 2 * HOUR) / 1000 },
      seven_day: { utilization: seven, resetsAt: (NOW + weeklyInHours * HOUR) / 1000 },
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

  it("allows work under 0.60 on both windows", () => {
    assert.equal(decide(info(0.2, 0.59), { now: NOW }).ok, true);
  });

  it("stops work at 0.60 on either window", () => {
    assert.equal(decide(info(0.6, 0.1), { now: NOW }).ok, false);
    assert.equal(decide(info(0.1, 0.61), { now: NOW }).code, 3);
  });

  it("lifts the cap to 0.90 in the 6 hours before the weekly reset", () => {
    const result = decide(info(0.7, 0.85, { weeklyInHours: 5 }), { now: NOW });
    assert.equal(result.ok, true);
    assert.equal(result.sweep, true);
    assert.equal(decide(info(0.7, 0.85, { weeklyInHours: 7 }), { now: NOW }).ok, false);
    assert.equal(decide(info(0.91, 0.1, { weeklyInHours: 5 }), { now: NOW }).ok, false);
  });

  it("stops the design lane at 0.50, and lifts it in the sweep", () => {
    assert.equal(decide(info(0.2, 0.49), { now: NOW, lane: "design" }).ok, true);
    assert.equal(decide(info(0.2, 0.5), { now: NOW, lane: "design" }).code, 3);
    assert.equal(decide(info(0.5, 0.2), { now: NOW, lane: "design" }).code, 3);
    assert.equal(decide(info(0.7, 0.7, { weeklyInHours: 5 }), { now: NOW, lane: "design" }).ok, true);
  });

  it("lets the protect lane run to 0.90 at any time", () => {
    assert.equal(decide(info(0.8, 0.8), { now: NOW, lane: "protect" }).ok, true);
    assert.equal(decide(info(0.9, 0.1), { now: NOW, lane: "protect" }).ok, false);
  });

  it("stops on paid overage and on a rejected status", () => {
    const overage = decide(info(0.1, 0.1, { overage: true }), { now: NOW, lane: "protect" });
    assert.equal(overage.ok, false);
    assert.equal(overage.overage, true);
    assert.equal(decide(info(0.1, 0.1, { status: "rejected" }), { now: NOW }).ok, false);
  });

  it("reads percent values as fractions", () => {
    assert.equal(decide(info(20, 30), { now: NOW }).five_hour, 0.2);
  });

  it("fails closed on a missing event or window", () => {
    assert.equal(decide(null).code, 2);
    assert.equal(decide({ unifiedWindows: { five_hour: { utilization: 0.1 } } }, { now: NOW }).code, 2);
  });
});
