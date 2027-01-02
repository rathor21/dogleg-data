// From a strike leaving one page to the last friend having it, on the local runtime.
// A ping takes the same road and is answered without our code, so the gap between
// the two is what the room costs.
//
//   node workers/live/test/latency.mjs
import { match, serve, sleep } from "./serve.mjs";

const HOLES = 31;
const RUNS = [[2, 8], [8, 3]]; // players, matches: 40 connections, under the 60 a minute
const at = (sorted, q) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))].toFixed(2);
const line = (name, ms) => {
  ms.sort((a, b) => a - b);
  console.log(`${name.padEnd(24)} n ${String(ms.length).padStart(4)}   median ${at(ms, 0.5)} ms   p95 ${at(ms, 0.95)}   p99 ${at(ms, 0.99)}   worst ${at(ms, 1)}`);
};

const server = await serve({ port: 8796 });
try {
  for (const [n, matches] of RUNS) {
    const strikes = [], pings = [];
    for (let i = 0; i < matches; i++) {
      const { players, m } = await match(server.base, n);
      for (let h = 0; h < HOLES; h++) {
        for (const by of players) {
          const heard = Promise.all(players.filter((p) => p !== by).map((p) => p.next("strike")));
          const sent = performance.now();
          by.strike(m, h);
          strikes.push(Math.max(...(await heard).map((f) => f.at)) - sent);
          await sleep(5);
          const pong = by.next("pong"), asked = performance.now();
          by.send("ping");
          pings.push((await pong).at - asked);
        }
      }
      await Promise.all(players.map((p) => p.leave()));
    }
    line(`${n} players, strike`, strikes);
    line(`${n} players, ping`, pings);
  }
} finally {
  await server.stop();
}
