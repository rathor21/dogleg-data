// A worker of pool.test.mjs: solves every putt of the files it is given at the rules of a tournament, and rolls it.
import { readFileSync } from "node:fs";
import { parentPort, workerData } from "node:worker_threads";

import { decodeNine, gameRules, roll, rulesFor, solve } from "../greens.js";

const { stimp, cup: wide } = gameRules(rulesFor("", 3), "regular");
const out = [];
for (const name of workerData) {
  const { pins, holes: [hole] } = await decodeNine(JSON.parse(readFileSync(new URL(`../pool/${name}.json`, import.meta.url), "utf8")));
  pins.forEach(([bx, by, hx, hy, ft], k) => {
    const v = solve(hole, [bx, by], [hx, hy], stimp, wide), turn = v && Math.atan2(v[1] * (hx - bx) - v[0] * (hy - by), v[0] * (hx - bx) + v[1] * (hy - by));
    out.push({ putt: `${name} ${k}, ${ft} ft`, ft, drops: v !== null && roll(hole, [bx, by], v, [hx, hy], stimp, wide).holed, turnDeg: v && Math.abs(turn) * 180 / Math.PI });
  });
}
parentPort.postMessage(out);
