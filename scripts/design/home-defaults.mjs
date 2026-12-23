// Writes the content a reader sees before JavaScript runs, and the counts we print about the repo.
//
//   node scripts/design/home-defaults.mjs           rewrites site/index.html and site/about/index.html
//   node scripts/design/home-defaults.mjs --check   exits 1 if either file is out of date, or if
//                                                   home-check.mjs finds a wrong or clipped number
//
// Home: the board and the averages for a 15 handicap, from the live tools' models and data, between
// <!-- default:NAME --> and <!-- /default:NAME -->. Run it after a change to the strokes, club
// gapping or make-putt model.
// Counts, in every <span data-count="NAME">: logs are source log files, tests are Python test
// functions, parity is the test suites that compare the Python and JavaScript versions.

import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DATA, averagesHtml, boardHtml, createHome } from "../../site/assets/js/home.js";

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

let stale = 0;
for (const file of ["site/index.html", "site/about/index.html"]) {
  const was = read(file);
  const now = fill(was, file);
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
