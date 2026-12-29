// Writes the content a reader sees before JavaScript runs, and the counts we print about the repo.
//
//   node scripts/design/home-defaults.mjs           rewrites site/index.html, site/about/index.html and the featured shot
//   node scripts/design/home-defaults.mjs --check   exits 1 if a file is out of date, or if
//                                                   home-check.mjs finds a wrong or clipped number
//
// Home: the board and the averages for a 15 handicap, from the live tools' models and data, between
// <!-- default:NAME --> and <!-- /default:NAME -->. Run it after a change to the strokes, club
// gapping or make-putt model.
// Featured shot: site/assets/data/featured-shot.json, the first shot of the ball flight lab as the lab draws it.
// Run it after a change to the ball flight model.
// Counts, in every <span data-count="NAME">: logs are source log files, tests are Python test
// functions, parity is the test suites that compare the Python and JavaScript versions.

import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DATA, averagesHtml, boardHtml, createHome } from "../../site/assets/js/home.js";
import { createModel } from "../../site/ball-flight/flight.js";
import { createStore } from "../../site/ball-flight/state.js";
import { createWords } from "../../site/ball-flight/words.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const H = 15; // HCP_DEFAULT in site/assets/js/dd.js
const read = (p) => readFileSync(join(ROOT, p), "utf8");
const json = (p) => JSON.parse(read(`site/${p}`));
const dirs = (p) => readdirSync(join(ROOT, p), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);

const v = createHome({ bench: json(DATA.bench), gapping: json(DATA.gapping) })(H);
const DEFAULTS = { board: boardHtml(v), averages: averagesHtml(v), note: v.note };

const analyses = dirs("analysis");
const testFiles = analyses.filter((d) => existsSync(join(ROOT, "analysis", d, "tests")))
  .flatMap((d) => readdirSync(join(ROOT, "analysis", d, "tests")).filter((f) => f.endsWith(".py")).map((f) => `analysis/${d}/tests/${f}`));
const COUNTS = {
  logs: analyses.filter((d) => existsSync(join(ROOT, "analysis", d, "SOURCES.md"))).length
    + readdirSync(join(ROOT, "docs/sources")).filter((f) => /_Source_Log\.md$/.test(f)).length,
  tests: testFiles.reduce((n, f) => n + (read(f).match(/^\s*def test_/gm) ?? []).length, 0),
  parity: dirs("site").filter((d) => existsSync(join(ROOT, "site", d, "tests/parity.mjs"))).length,
};

function fill(html, file) {
  html = html.replace(/(<!-- default:(\w+) -->)[\s\S]*?(<!-- \/default:\2 -->)/g, (_, a, name, z) => {
    if (!(name in DEFAULTS)) throw new Error(`${file}: no default called ${name}`);
    return a + DEFAULTS[name] + z;
  });
  html = html.replace(/(<span data-count="(\w+)">)[^<]*/g, (_, a, name) => {
    if (!(name in COUNTS)) throw new Error(`${file}: no count called ${name}`);
    return a + COUNTS[name].toLocaleString("en-US");
  });
  return html.replace(/(id="hole-link" href=")[^"]*/, `$1${v.holeHref.replaceAll("&", "&amp;")}`);
}

/** The lab's map of the shot it opens on. */
function featuredShot() {
  const model = createModel(Object.fromEntries(["model", "presets", "ideals", "windows", "camera"].map((n) => [n, json(`ball-flight/data/${n}.json`)])));
  const store = createStore(model);
  store.loadFromSearch("");
  const plain = (_, v) => (ArrayBuffer.isView(v) ? [...v].map((n) => Number(n.toFixed(2))) : v);
  return `${JSON.stringify(createWords(model).picture(store.compute()), plain)}\n`;
}

const SHOT = "site/assets/data/featured-shot.json";
const files = ["site/index.html", "site/about/index.html"].map((file) => [file, read(file), fill(read(file), file)]);
files.push([SHOT, existsSync(join(ROOT, SHOT)) ? read(SHOT) : "", featuredShot()]);
let stale = 0;
for (const [file, was, now] of files) {
  if (was === now) continue;
  stale++;
  if (process.argv.includes("--check")) console.log(`${file} is out of date. Run node scripts/design/home-defaults.mjs`);
  else (writeFileSync(join(ROOT, file), now), console.log(`wrote ${file}`));
}
console.log(`handicap ${H}: ${v.rows.map((r) => `${r.name} ${r.strokes}`).join(", ")}. Counts: ${JSON.stringify(COUNTS)}`);
if (process.argv.includes("--check")) {
  const { checkHome } = await import("./home-check.mjs");
  const problems = await checkHome();
  for (const p of problems) console.log(p);
  if (!problems.length) console.log("home: handicaps 0 to 30 match the models and fit, stepped and typed, at 320, 360, 390, 820 and 1440 wide");
  process.exit(stale || problems.length ? 1 : 0); // under load, node sometimes stayed open for minutes after the last check; cause not found
}
