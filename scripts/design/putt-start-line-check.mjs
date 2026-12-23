// Opens the start line tool in Chrome, sets the ends and the middle of every input in every mix, and compares the
// page with startline.js. The model has no handicap, so there is none to step through.
//
//   node scripts/design/putt-start-line-check.mjs
//
// It fails if a number differs from the model, if the page shows a code value, if a tile is clipped or touches
// another tile, or if an old link opens a different state. Takes about 20 seconds.

import { FT, IN, PRESETS, make } from "../../site/putt-start-line/startline.js";
import { sweepPage } from "./dial-sweep.mjs";

const half = (x, dp) => (Math.floor(Math.abs(x) * 10 ** dp + 0.5) / 10 ** dp).toFixed(dp);
const cases = [];
for (const [m, lengths] of [[0, [2, 10, 13, 20]], [1, [0.5, 3, 6]]]) for (const d of lengths) for (const f of [-3, -0.4, 0, 0.1, 1, 3]) for (const p of [-5, -1, 0, 0.5, 5]) for (const [c, sd] of [["amateur"], ["tour"], ["hcp10"], [null, 0.2], [null, 2]]) for (const v of c === "amateur" ? ["firm", "dying"] : ["firm"]) {
  const spread = sd ?? PRESETS.find(([k]) => k === c)[1];
  const x = make(m ? d : d * FT, f, p, spread, v);
  const unit = m ? "cm" : "in", small = (y) => half(m ? y * 100 : y / IN, 1);
  const straight = half(x.start, 2) === "0.00", side = x.start > 0 ? "right" : "left";
  const miss = small(x.miss_m) === "0.0" ? "<0.1" : small(x.miss_m);
  const room = small(Math.max(0, x.w_m - Math.abs(x.offset_m))), inside = room === "0.0" ? "<0.1" : room;
  cases.push({
    url: `d=${d}${f ? `&f=${f}` : ""}${p ? `&p=${p}` : ""}${sd ? `&sd=${sd}` : `&c=${c}`}&v=${v}${m ? "&m=1" : ""}`,
    id: JSON.stringify({ d, f, p, c, sd, v, m }),
    want: {
      big: straight ? "0\u00b0" : `${half(x.start, 2)}\u00b0`, h2: x.drops ? "Drops" : `Misses ${side}`,
      facts: [`${x.drops ? inside : miss} ${unit}`, `${half(x.tol, 2)}\u00b0`, "83%"],
      tags: [x.drops ? "Drops" : `${miss} ${unit}`, `${small(2 * x.w_m)} ${unit}`, straight ? "Straight" : `${half(x.start, 2)}\u00b0 ${side}`],
    },
  });
}
await sweepPage({
  slug: "putt-start-line", cases, widths: [320, 640, 1440],
  boxes: { d: "d-in", f: "f-in", p: "p-in", sd: "sd-in" },
  links: [["", "d=10&f=1.0&c=amateur&v=firm"], ["utm_source=x", "d=10&f=1.0&c=amateur&v=firm"], ["d=10", "d=10&c=amateur&v=firm"], ["d=13&f=1&v=dying", "d=13&f=1.0&c=amateur&v=dying"], ["m=1&d=4&f=1&c=tour", "d=4.0&f=1.0&c=tour&v=firm&m=1"], ["d=8&f=-0.4&sd=1.25", "d=8&f=-0.4&sd=1.25&v=firm"], ["d=99&f=9", "d=10&c=amateur&v=firm"]],
});
