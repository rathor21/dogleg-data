// Opens each redesigned page at every width from 320 to 1920, 40 px apart, with the folds open,
// and fails if the page scrolls sideways, if anything sticks out of its column, or if words run past their own box.
// The fixed sizes in measure.mjs miss what breaks between them.
// Run it with: node scripts/design/width-check.mjs [page under site/ ...]
import { readFileSync } from "node:fs";
import http from "node:http";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "../../site");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml" };
const COMPARE = "?c=driver&p=amateur&h=r&m=c&s=94&a=5&pa=10&f=-5&l=16.18&lf=1&pf=1";
const PAGES = process.argv.slice(2).length ? process.argv.slice(2) : [
  "index.html", "tools/index.html", "about/index.html", "cite/index.html", "404.html",
  "strokes-benchmark/index.html", "strokes-benchmark/index.html?h=30&t=0", "strokes-benchmark/index.html?h=0",
  "make-putt/index.html", "make-putt/index.html?h=30&d=40&v=1", "make-putt/index.html?d=8",
  "ball-flight/tool.html", "ball-flight/tool.html?m=w", `ball-flight/tool.html${COMPARE}`, "ball-flight/tool.html?v=range",
];
// .star is left out: its asterisk hangs in the margin on purpose, so the digits line up.
const WIDTHS = Array.from({ length: 41 }, (_, i) => 320 + 40 * i);

// Runs in the page.
function look() {
  const out = [];
  const root = document.documentElement;
  if (root.scrollWidth > root.clientWidth) out.push("the page scrolls sideways");
  for (const column of document.querySelectorAll(".duo > *, .after > *, .fold, .answers, .controls, .seg")) {
    const box = column.getBoundingClientRect();
    if (!box.width) continue;
    for (const el of column.querySelectorAll("*")) {
      if (el.closest("svg, .sr-only, .star, .table-wrap > *, canvas")) continue;
      const r = el.getBoundingClientRect();
      if (r.width && r.height && r.right > box.right + 2) { out.push(`<${el.tagName.toLowerCase()} class="${el.className}"> sticks out ${Math.round(r.right - box.right)} px`); break; }
    }
  }
  // Words wider than their box are cut off wherever a parent hides the overflow.
  const range = document.createRange();
  for (const el of document.querySelectorAll("main *, header *, body > .band *")) {
    if (el.closest("svg, .sr-only, .star, .table-wrap, canvas, select, script, style")) continue;
    const words = [...el.childNodes].find((n) => n.nodeType === 3 && n.data.trim());
    if (!words) continue;
    let box = el;
    while (/^(inline|contents)$/.test(getComputedStyle(box).display)) box = box.parentElement;
    range.selectNodeContents(words);
    const over = range.getBoundingClientRect().right - box.getBoundingClientRect().right;
    if (range.getBoundingClientRect().width && over > 2) out.push(`the words in <${el.tagName.toLowerCase()} class="${el.className}"> run past their box ${Math.round(over)} px`);
  }
  return out;
}

const server = http.createServer((req, res) => {
  const file = join(SITE, new URL(req.url, "http://x").pathname.replace(/\/$/, "/index.html"));
  try { const body = readFileSync(file); res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" }).end(body); } catch { res.writeHead(404).end(); }
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true, args: process.getuid?.() === 0 ? ["--no-sandbox"] : [] });
const found = new Map();
await Promise.all(PAGES.map(async (path) => {
  const page = await (await browser.createBrowserContext()).newPage();
  await page.setViewport({ width: 1440, height: 900 });
  await page.goto(`http://127.0.0.1:${server.address().port}/${path}`, { waitUntil: "networkidle0" });
  if (path.includes("m=c")) { // keep a big hook, then swing the other way, so the table holds its longest words
    await page.click("#pin-btn");
    await page.$eval("#sl-path", (el) => { el.value = el.min; el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); });
  }
  await page.evaluate(() => { document.querySelectorAll("details").forEach((d) => { d.open = true; }); return document.fonts.ready; });
  for (const width of WIDTHS) {
    await page.setViewport({ width, height: 900 });
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    for (const what of await page.evaluate(look)) {
      const key = `${path}: ${what.replace(/ \d+ px$/, "")}`;
      found.set(key, [...(found.get(key) ?? []), width]);
    }
  }
}));
for (const [what, widths] of found) console.log(`${what} at ${widths.join(", ")}`);
console.log(`widths: ${PAGES.length} pages at ${WIDTHS.length} widths, ${found.size} problems`);
process.exit(found.size ? 1 : 0);
