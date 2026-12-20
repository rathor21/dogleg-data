import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { summarize, window28 } from "../scoreboard.mjs";

describe("scoreboard", () => {
  it("covers the 28 full UTC days before the end date", () => {
    assert.deepEqual(window28(new Date("2026-12-21T09:00:00Z")), { start: "2026-11-23", end: "2026-12-20" });
  });

  it("summarizes the GraphQL answer and drops zero rows", () => {
    const response = {
      data: { viewer: { accounts: [{
        total: [{ sum: { visits: 30 } }],
        byPath: [
          { sum: { visits: 20 }, dimensions: { requestPath: "/ball-flight/tool" } },
          { sum: { visits: 0 }, dimensions: { requestPath: "/augusta-12/tool" } },
        ],
        byReferrer: [{ sum: { visits: 20 }, dimensions: { refererHost: "" } }],
      }] } },
    };
    const result = summarize(response, { start: "a", end: "b" });
    assert.equal(result.visits_28d, 30);
    assert.deepEqual(result.pages, [{ path: "/ball-flight/tool", visits: 20 }]);
    assert.deepEqual(result.referrers, [{ host: "(direct)", visits: 20 }]);
  });

  it("raises GraphQL errors", () => {
    assert.throws(() => summarize({ errors: [{ message: "bad field" }] }, {}), /bad field/);
  });
});
