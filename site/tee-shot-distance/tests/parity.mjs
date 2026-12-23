// Compares teeshot.js with the code it replaced, for every setting the page's controls allow.
//
//   node site/tee-shot-distance/tests/parity.mjs
//
// The score with driver depends on handicap, hole, width and drive. The score with a backup club depends on
// handicap, hole, width, club and that club's distance. Neither depends on the other's inputs, so the two grids
// below cover every combination. The numbers must be equal to the last bit.

import { readFileSync } from "node:fs";
import { createTeeShot, dataIn } from "../teeshot.js";
import { oldPage } from "./old-page.mjs";

const data = dataIn(readFileSync(new URL("../tool.html", import.meta.url), "utf8"));
const old = oldPage(data), model = createTeeShot(data);
const range = (lo, hi, step) => Array.from({ length: (hi - lo) / step + 1 }, (_, i) => lo + i * step);
let compared = 0;
const wrong = [];
const same = (where, now, was) => {
  compared++;
  if (!Object.is(now, was)) wrong.push(`${where}: ${now}, was ${was}`);
};

for (const tier of Object.keys(data.tiers)) {
  const g = model.golfer(Number(tier));
  for (const width of range(20, 50, 1)) {
    for (const club of Object.keys(data.clubs)) {
      const now = model.lies(g, club, width), was = old.lieProbs(data.sd_lat[tier][club], width);
      same(`${tier} ${club} ${width} fairway`, now.fairway, (1 - data.mishit[tier]) * was.fairway);
      same(`${tier} ${club} ${width} trouble`, now.trouble, (1 - data.mishit[tier]) * was.trouble);
    }
    data.holes.forEach((hole, hi) => {
      const at = `handicap ${tier}, ${hole}-yard hole, ${width} wide`;
      const now = model.driver(g, hole, width), was = old.costLineAtWidth(tier, hi, width);
      same(`${at}, need`, now.need, was.threshold);
      same(`${at}, always`, now.always, was.always_at_benchmark);
      same(`${at}, never`, now.never, was.never_at_benchmark);
      same(`${at}, benchmark`, now.benchmark, data.benchmark[tier][hi]);
      const curve = old.driverCurveAtWidth(tier, hi, width);
      data.drives.forEach((drive, di) => {
        same(`${at}, driver ${drive}, curve`, now.curve[di], curve[di]);
        same(`${at}, driver ${drive}`, model.score(g, "driver", hole, drive, width), old.scoreAt(tier, "driver", hi, di, width));
      });
      for (const club of ["wood", "hybrid", "iron", "seven_iron"]) {
        for (const yards of range(120, 280, 5)) {
          const reads = Math.max(140, Math.min(320, yards / data.clubs[club].dist_ratio));
          same(`${at}, ${club} ${yards}`, model.score(g, club, hole, yards, width), old.scoreAtInterp(tier, club, hi, reads, width));
        }
      }
    });
  }
}

// Between two studied handicaps every number lies between theirs.
for (let h = 1; h < 30; h++) {
  if (h % 5 === 0) continue;
  const [a, b] = [Math.floor(h / 5) * 5, Math.ceil(h / 5) * 5].map((t) => model.driver(model.golfer(t), 400, 36).benchmark);
  const v = model.driver(model.golfer(h), 400, 36).benchmark;
  compared++;
  if (v < Math.min(a, b) || v > Math.max(a, b)) wrong.push(`handicap ${h}: benchmark ${v} is outside ${a} to ${b}`);
}

for (const w of wrong.slice(0, 20)) console.log(w);
console.log(`tee shot model: ${compared.toLocaleString("en-US")} numbers compared, ${wrong.length} differ`);
process.exit(wrong.length ? 1 : 0);
