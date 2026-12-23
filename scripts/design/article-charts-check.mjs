// Compares every number the article charts plot with the results it came from, then compares the drawing in each page with the numbers.
// Run it with: node scripts/design/article-charts-check.mjs
// With PYTHON set to a Python that has numpy, it also reruns the models (scripts/seo/article-numbers.py --check), which covers the dots
// in the landing picture and the split between approach and accuracy.

import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { figureHtml } from "../../site/assets/js/article.js";
import { createCharts as flightCharts } from "../../site/ball-flight/charts.js";
import { createModel } from "../../site/ball-flight/flight.js";
import { DATA as F } from "../../site/fairway-vs-rough/article-data.js";
import { CHARTS as FAIRWAY, yards } from "../../site/fairway-vs-rough/charts.js";
import { dataIn as worthIn } from "../../site/fairway-vs-rough/worth.js";
import { DATA as T } from "../../site/tee-shot-distance/article-data.js";
import { CHARTS as TEE } from "../../site/tee-shot-distance/charts.js";
import { createTeeShot, dataIn as teeIn } from "../../site/tee-shot-distance/teeshot.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const read = (p) => readFileSync(join(ROOT, p), "utf8");
const problems = [];
let compared = 0;
const near = (what, a, b, off = 1e-9) => { compared++; if (!(Math.abs(a - b) <= off)) problems.push(`${what}: the chart has ${a}, the results have ${b}`); };
const all = (what, a, b, off) => { if (a.length !== b.length) problems.push(`${what}: ${a.length} points against ${b.length}`); a.forEach((v, i) => near(`${what} [${i}]`, v, b[i], off)); };
// The numbers printed in a drawing, in order.
const printed = (svg) => [...svg.matchAll(/<(?:text|tspan)[^>]*class="[^"]*value[^"]*"[^>]*>([^<]*)</g)].map((m) => m[1]);
const same = (what, a, b) => { compared += b.length; if (JSON.stringify(a) !== JSON.stringify(b)) problems.push(`${what}: the drawing prints ${a}, the results say ${b}`); };

// ---------------------------------------------------------------- fairway and rough
const gir = JSON.parse(read("analysis/001-fairway-vs-rough/results/gir.json"));
const { worth } = worthIn(read("site/fairway-vs-rough/dashboard.html"));
const py = read("analysis/001-fairway-vs-rough/data.py");
const list = (name) => JSON.parse(new RegExp(`^${name}\\s*=\\s*(\\[[^\\]]*\\])`, "m").exec(py)[1]);
const share = (h) => JSON.parse(new RegExp(`PROX_PCT = \\{[\\s\\S]*?\\b${h}:\\s*(\\[[^\\]]*\\])`).exec(py)[1]);
const pct = (v) => `${v.toFixed(0)}%`;
const WHO = ["tour", "10", "20", "30"];
all("worth, distances", F.worth.yards, worth.distances);
for (const w of WHO) {
  all(`worth, ${w}`, F.worth[w], worth.worth_moderate[w]);
  near(`worth at 150, ${w}`, F.at150[w], worth.worth_moderate[w][worth.distances.indexOf(150)]);
}
for (const k of ["light", "moderate", "deep"]) near(`${k} rough`, F.rough[k], worth.severity_mult[k]);
for (const [k, name] of [["yards", "TOUR_DIST"], ["fairway", "TOUR_FAIRWAY"], ["rough", "TOUR_ROUGH"]]) all(name, F.tour[k], list(name));
all("PROX_DIST_MID", F.closeness.yards, list("PROX_DIST_MID"));
for (const h of [0, 10, 20]) all(`closeness, ${h}`, F.closeness[h], share(h));
for (const [mine, theirs] of [["same", "chart3"], ["gap", "chart4"], ["pattern", "chart5"]]) { compared++; if (JSON.stringify(F[mine]) !== JSON.stringify(gir[theirs])) problems.push(`${mine} differs from ${theirs} in gir.json`); }
near("green radius", F.green, gir.green_radius_yd);
for (const [lie, key] of [["fairway", "fairway"], ["rough", "rough_moderate"]]) near(`dots on the green, ${lie}, percent`, 100 * F.spots[lie].filter(([x, y]) => Math.hypot(x, y) <= F.green).length / F.spots[lie].length, gir.chart5[key], 3);
same("greens", printed(FAIRWAY.greens.draw({ width: 700 })), gir.chart3.tiers.flatMap((_, i) => [gir.chart3.fairway[i], gir.chart3.rough_moderate[i]].map(pct)));
same("gap", printed(FAIRWAY.gap.draw({ width: 350 })), gir.chart4.tiers.flatMap((_, i) => ["fairway", "rough_light", "rough_moderate", "rough_deep"].map((k) => pct(gir.chart4[k][i]))));
same("pattern", printed(FAIRWAY.pattern.draw({ width: 700 })), [gir.chart5.fairway, gir.chart5.rough_moderate].map(pct));
same("rough", printed(FAIRWAY.rough.draw({ width: 700 })), WHO.flatMap((w) => ["light", "moderate", "deep"].map((k) => yards(worth.worth_moderate[w][worth.distances.indexOf(150)] * worth.severity_mult[k]))));

// ---------------------------------------------------------------- tee shot. The page's tables step 5 yards and the article's 2, so a drive can differ by half a yard.
const model = createTeeShot(teeIn(read("site/tee-shot-distance/tool.html")));
const { data } = model, wide = data.geometry.default_width, YD = 0.6, STROKES = 0.004;
const at = (h, club, hole, drive) => model.score(model.golfer(h), club, hole, drive * data.clubs[club].dist_ratio, wide);
for (const h of T.tiers) {
  T.need.holes.forEach((hole, i) => near(`drive needed, ${h} handicap, ${hole} yards`, T.need[h][i], model.driver(model.golfer(h), hole, wide).need, YD));
  T.wood.holes.forEach((hole, i) => near(`3-wood, ${h} handicap, ${hole} yards`, T.wood[h][i], at(h, "wood", hole, T.average[h]) - at(h, "driver", hole, T.average[h]), STROKES));
  for (const club of ["wood", "hybrid"]) near(`out of bounds, ${club}, ${h} handicap`, T.out[club][h], 100 * (at(h, club, 400, T.average[h]) - at(h, "driver", 400, T.average[h])) / data.ob_cost, 0.2);
}
for (const h of Object.keys(T.flat.score)) {
  T.flat.drives.forEach((d, i) => near(`score, ${h} handicap, ${d} yards`, T.flat.score[h][i], at(Number(h), "driver", 400, d), STROKES));
  near(`average score, ${h}`, T.flat.typical[h], data.benchmark[h][data.holes.indexOf(400)], 0.001);
  near(`drive needed on 400, ${h}`, T.flat.need[h], T.need[h][T.need.holes.indexOf(400)]);
}
const base = at(15, "driver", 400, T.average[15]);
for (const [d, v] of Object.entries(T.shorter.drives)) near(`shorter drive, ${d}`, v, at(15, "driver", 400, Number(d)) - base, STROKES);
for (const [c, v] of Object.entries(T.shorter.clubs)) near(`shorter club, ${c}`, v.net, at(15, c, 400, T.average[15]) - base, STROKES);
near("the quote", T.quote.need, T.need[10][T.need.holes.indexOf(360)]);
near("margin", T.flat.margin, data.margin);
near("cost of a ball out of bounds", T.out.strokes, data.ob_cost);
same("wood", printed(TEE.wood.draw({ width: 700 })), T.tiers.flatMap((h) => T.wood[h].map((v) => v.toFixed(2))));
same("out", printed(TEE.out.draw({ width: 700 })), T.tiers.flatMap((h) => [T.out.wood[h], T.out.hybrid[h]].map((v) => `${v.toFixed(1)}%`)));

// ---------------------------------------------------------------- Augusta's 12th: the tables and the steps against the analysis outputs
const august = read("site/augusta-12/index.html");
const csv = read("analysis/003-augusta-12/outputs/003_moves.csv").trim().split("\n").map((l) => l.split(","));
const move = (tier, pin) => Object.fromEntries(csv[0].map((k, i) => [k, csv.find((r) => r[0] === String(tier) && r[1] === pin && r[2] === "False")[i]]));
const cells = JSON.parse(read("site/augusta-12/data/003_chapters.json")).cells;
const half = (v, n) => (Math.round(v * 10 ** n + 1e-7) / 10 ** n).toFixed(n); // rounds a half up, as the article does
const tables = [...august.slice(august.indexOf('id="the-move"')).matchAll(/<tbody>(.*?)<\/tbody>/gs)].slice(0, 3);
["left", "center", "sunday"].forEach((pin, k) => {
  [0, 10, 15, 20].forEach((tier, i) => {
    const m = move(tier, pin), c = cells[`${tier}|${pin}|0`], d = Number(m.aim_lateral_offset_yd);
    const row = [...tables[k][1].split("</tr>")[i].matchAll(/<td>([^<]*)/g)].map((x) => x[1]);
    row.splice(1, 1); // the club, in words
    same(`aim table, ${tier}, ${pin}`, row, [`${half(Math.abs(d), 1)} ${d < 0 ? "left" : "right"}`, half(Number(m.delta_vs_at_pin_strokes), 3), ...[c.p_water_at_pin, c.p_water_at_aim, c.p_short_at_pin].map((p) => `${half(100 * p, 1)}%`)]);
    const step = new RegExp(`data-tier="${tier}" data-pin="${pin}" data-wind="0">.*?</div>\\s*<p class="verdict-line">(.*?)</p>\\s*<p>(.*?)</p>`, "s").exec(august);
    const yard = half(Math.abs(d), 1);
    if (!`${step[1]} ${step[2]}`.includes(`${yard} yard`)) problems.push(`step, ${tier}, ${pin}: does not say ${yard} yards`);
    if (!step[2].includes(`${half(100 * c.p_short_at_pin, 1)}%`)) problems.push(`step, ${tier}, ${pin}: the share short of the creek is not ${half(100 * c.p_short_at_pin, 1)}%`);
  });
});
const ten = move(10, "sunday"), answer = august.slice(august.indexOf('class="pair"'), august.indexOf("hero-scene"));
same("the answer", [...answer.matchAll(/class="tile is-red">(\d+)|<b>([\d.%]+)/g)].map((x) => x[1] ?? x[2]), [half(-ten.aim_lateral_offset_yd, 0), half(-ten.aim_carry_adjustment_yd, 0), half(Number(ten.delta_vs_at_pin_strokes), 2), pct(100 * cells["10|sunday|0"].p_green_at_aim), pct(100 * cells["10|sunday|0"].p_water_at_aim)]);
const mean = /Model Tour season mean ([\d.]+)/.exec(read("docs/sources/003_Chapter_Numbers.md"))[1];
same("Tour average on the chart", [/MODEL_SEASON_MEAN = ([\d.]+)/.exec(read("site/augusta-12/chapters.js"))[1]], [mean]);

// ---------------------------------------------------------------- ball flight: the charts read the live model. tests/article-numbers.mjs checks the text.
const flight = flightCharts(createModel(Object.fromEntries(["model", "presets", "ideals", "windows", "camera"].map((k) => [k, JSON.parse(read(`site/ball-flight/data/${k}.json`))]))));
const said = (key) => new RegExp(`data-num="${key}">([^<]*)`).exec(read("site/ball-flight/index.html"))[1];
same("start line", printed(flight.start.draw({ width: 700 })).slice(0, 2), [said("sd-drv-face4"), said("sd-drv-path4")].map((v) => `${v}°`));
same("curve at 2 degrees", [...flight.curve.draw({ width: 700 }).matchAll(/([\d.]+) yards[,.]/g)].map((m) => m[1]).slice(0, 3), ["curve2-drv", "curve2-6i", "curve2-pw"].map(said));

// ---------------------------------------------------------------- the pages hold these drawings
for (const [slug, charts] of [["fairway-vs-rough", FAIRWAY], ["tee-shot-distance", TEE], ["ball-flight", flight]]) {
  const html = read(`site/${slug}/index.html`);
  for (const [id, c] of Object.entries(charts)) if (html.includes(`slot:chart-${id} `) && !html.includes(figureHtml(id, c))) problems.push(`${slug}: chart "${id}" in the page is old. Run scripts/seo/prerender.mjs`);
}

if (process.env.PYTHON) {
  const run = spawnSync(process.env.PYTHON, ["-B", join(ROOT, "scripts/seo/article-numbers.py"), "--check"], { encoding: "utf8" });
  if (run.status) problems.push(`article-numbers.py --check: ${run.stdout}${run.stderr}`);
}
for (const p of problems.slice(0, 30)) console.log(p);
console.log(`article charts: ${compared} numbers compared${process.env.PYTHON ? ", models rerun" : ""}, ${problems.length} problems`);
process.exit(problems.length ? 1 : 0);
