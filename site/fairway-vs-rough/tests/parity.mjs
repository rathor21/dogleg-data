// Compares worth.js with the code it replaced and with the Python results, for every setting the page allows.
//
//   node site/fairway-vs-rough/tests/parity.mjs
//
// analysis/001-fairway-vs-rough/export.py --check compares results/gir.json with the Python model.

import { readFileSync } from "node:fs";
import { createWorth, dataIn } from "../worth.js";

const data = dataIn(readFileSync(new URL("../dashboard.html", import.meta.url), "utf8"));
const results = JSON.parse(readFileSync(new URL("../../../analysis/001-fairway-vs-rough/results/gir.json", import.meta.url), "utf8"));
const model = createWorth(data);
let compared = 0;
const wrong = [];
const same = (where, now, was) => {
  compared++;
  if (!Object.is(now, was)) wrong.push(`${where}: ${now}, was ${was}`);
};

// The old page's own lines.
function interp(xs, ys, x) {
  if (x <= xs[0]) return ys[0];
  if (x >= xs[xs.length - 1]) return ys[ys.length - 1];
  let i = 0; while (xs[i + 1] < x) i++;
  const t = (x - xs[i]) / (xs[i + 1] - xs[i]);
  return ys[i] + t * (ys[i + 1] - ys[i]);
}

const { distances, worth_moderate: table, severity_mult: mult } = data.worth;
for (const tier of Object.keys(data.worth.tiers)) {
  const g = model.golfer(tier === "tour" ? tier : Number(tier));
  for (let yards = 20; yards <= 250; yards++) {
    for (const rough of Object.keys(mult)) same(`${tier}, ${yards} yards, ${rough}`, model.worth(g, yards, rough), interp(distances, table[tier], yards) * mult[rough]);
    const now = model.greens(g, yards);
    if (yards < 60) { same(`${tier}, ${yards} yards, greens`, now, null); continue; }
    for (const [lie, key] of [["fairway", "fairway"], ["light", "rough_light"], ["moderate", "rough_moderate"], ["deep", "rough_deep"]]) {
      same(`${tier}, ${yards} yards, greens from ${lie}`, now[lie], interp(data.gir.distances, data.gir.gir[tier][key], yards));
      const k = results.grid.distances.indexOf(yards);
      if (k >= 0) same(`${tier}, ${yards} yards, greens from ${lie}, results/gir.json`, now[lie], results.grid.gir[tier][key][k]);
    }
  }
}
for (const w of wrong.slice(0, 20)) console.log(w);
console.log(`fairway model: ${compared.toLocaleString("en-US")} numbers compared, ${wrong.length} differ`);
process.exit(wrong.length ? 1 : 0);
