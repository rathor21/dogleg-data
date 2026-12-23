// Opens the putting speed tool in Chrome, sets the ends and the middle of every input in every mix, and compares
// the page with putt.js. The model has no handicap, so there is none to step through.
//
//   node scripts/design/putting-speed-check.mjs
//
// It fails if a number differs from the model, if the page shows a code value, if a tile is clipped or touches
// another tile, or if an old link opens a different state. Takes about 20 seconds.

import { plan, rollPast, FT, IN, MPS_TO_MPH } from "../../site/putting-speed/putt.js";
import { sweepPage } from "./dial-sweep.mjs";

const STATES = [];
for (const s of [6, 10, 11.5, 14]) for (const d of [1, 7.25, 10, 60]) for (const p of [-10, -7, -4, 0, 0.5, 10]) for (const r of [0, 1, 17, 40, 96]) for (const o of [0, 30, 54]) for (const [m, mph] of o ? [[0, 1]] : [[0, 1], [0, 0], [1, 0], [1, 1]]) STATES.push({ s, d, p, r, o, m, mph });
const half = (x, dp) => (Math.floor(Math.abs(x) * 10 ** dp + 0.5 + 1e-9) / 10 ** dp).toFixed(dp);

function want(q) {
  const [dm, rm] = [Math.min(18.288, Math.max(0.3048, q.d * FT)), Math.min(2.4384, q.r * IN)];
  const x = plan(q.s, dm, rm, q.p, q.o / 1000);
  if (x.status !== "ok") return { big: `${half(x.no_stop_grade_pct, 1)}%`, facts: [`${half(q.p, 1).replace(/\.0$/, "")}%`, half(q.s, 2).replace(/\.?0+$/, "")], h2: "The ball does not stop" };
  const speed = (v) => (q.mph ? half(v * MPS_TO_MPH, 1) : half(v, 2));
  const w = x.effective_width_m, width = q.m ? half(w * 100, 1) : half(w / IN, 1);
  const flat = rollPast(q.s, dm, x.launch_speed, 0) + dm;
  return {
    big: half(q.m ? flat : flat / FT, 1), facts: [w === 0 ? "0" : width, speed(x.hole_speed), speed(x.capture_speed)], h2: x.captured ? null : "The ball lips out",
    tags: [`${w === 0 ? 0 : width} ${q.m ? "cm" : "in"}`, `${speed(x.launch_speed)} ${q.mph ? "mph" : "m/s"}`],
  };
}
const query = (q) => Object.entries(q).filter(([k, v]) => k === "mph" || v !== { s: 10, d: 10, p: 0, r: 17, o: 0, m: 0 }[k]).map(([k, v]) => `${k}=${v}`).join("&");
const cases = STATES.map((q) => ({ url: query(q), want: want(q), id: JSON.stringify(q) }));
await sweepPage({
  slug: "putting-speed", cases, widths: [320, 640, 1440],
  boxes: { s: "s-in", d: "d-in", p: "p-in", r: "r-in", o: "o-in" },
  links: [["s=11.5&d=8", "s=11.5&d=8"], ["r=48&o=30", "r=48&o=30"], ["s=9&d=6&m=1&mph=1", "s=9&d=6&m=1&mph=1"], ["s=9&d=6&m=1", "s=9&d=6&m=1"], ["mph=1", ""], ["mph=0", "mph=0"], ["d=7.25", "d=7.25"], ["s=99&d=abc", "s=14"], ["", ""]],
});
