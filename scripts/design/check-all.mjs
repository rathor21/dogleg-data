// Runs every design check on every page and prints one line for each. Run it before a merge that touches a
// shared file: dd.css, dd.js or anything in site/assets/js/pictures/.
//   node scripts/design/check-all.mjs            everything, about three minutes
//   node scripts/design/check-all.mjs --pages    width, hover and the measure gate only
import { spawn } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "../..");
const AT_ONCE = 3; // each job opens its own Chrome
const pages = readdirSync(join(ROOT, "site"), { recursive: true })
  .filter((f) => f.endsWith(".html") && readFileSync(join(ROOT, "site", f), "utf8").includes("assets/css/dd.css")).sort();
const third = (i) => pages.filter((_, k) => k % 3 === i);

const jobs = [0, 1, 2].flatMap((i) => [["width-check.mjs", ...third(i)], ["hover-check.mjs", ...third(i)]]);
jobs.push(["width-check.mjs"], ["measure.mjs", "site", join(tmpdir(), "dogleg-measure.json"), ...pages, "--gate"]);
if (!process.argv.includes("--pages")) {
  const own = readdirSync(HERE).filter((f) => f.endsWith("-check.mjs") && !["width-check.mjs", "hover-check.mjs", "home-check.mjs", "page-check.mjs"].includes(f));
  jobs.push(...own.map((f) => [f]), ["home-defaults.mjs", "--check"], ["../seo/post-images.mjs", "--check"]);
}

let failed = 0;
const run = ([script, ...args]) => new Promise((done) => {
  const child = spawn(process.execPath, [join(HERE, script), ...args], { cwd: ROOT });
  let out = "";
  child.stdout.on("data", (d) => { out += d; });
  child.stderr.on("data", (d) => { out += d; });
  child.on("close", (code) => {
    const lines = out.trim().split("\n");
    if (code) failed += 1;
    console.log(`${code ? "FAIL" : "ok  "} ${script}: ${code ? `\n${lines.slice(-12).join("\n")}` : lines.at(-1).slice(0, 120)}`);
    done();
  });
});
const queue = [...jobs];
await Promise.all(Array.from({ length: AT_ONCE }, async () => { while (queue.length) await run(queue.shift()); }));
console.log(`${jobs.length} checks on ${pages.length} pages, ${failed} failed`);
process.exit(failed ? 1 : 0);
