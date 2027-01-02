// Two players who are programs play a match on a server: five holes, a drop, a rematch.
// For a server that has just been deployed. It stores nothing there.
//
//   node workers/live/test/check.mjs https://live.doglegdata.com
import assert from "node:assert/strict";

import { Player, match } from "./serve.mjs";

const base = process.argv[2]?.replace(/\/$/, "");
if (!/^https?:\/\/[^/]+$/.test(base ?? "")) {
  console.error("Say which server, such as https://live.doglegdata.com");
  process.exit(2);
}
const { code, m, players: [a, first] } = await match(base, 2);
let b = first;
for (let h = 0; h < 5; h++) {
  if (h === 2) {
    await b.leave();
    b = await new Player(base, code, { key: b.key }).join();
    assert.equal(b.seat, 1, "the key gives the seat back");
  }
  for (const by of [a, b]) {
    const heard = Promise.all([a, b].map((p) => p.next("strike", (f) => f.h === h && f.seat === by.seat)));
    by.strike(m, h);
    await heard;
  }
}
const next = Promise.all([a, b].map((p) => p.next("go")));
for (const p of [a, b]) p.send({ t: "again", m });
assert.ok((await next).every((go) => go.m > m));
for (const p of [a, b]) p.send({ t: "bye" });
await Promise.all([a.closed, b.closed]);
console.log("Good: two players, five holes, a drop and a rematch.");
