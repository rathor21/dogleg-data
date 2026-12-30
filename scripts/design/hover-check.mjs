// Puts the mouse on every button and link-button of the redesigned pages and fails if its text
// gets hard to read (contrast under 4.5 to 1). Buttons that are already on are the usual trap.
// Run it with: node scripts/design/hover-check.mjs [page under site/ ...]
import { readFileSync } from "node:fs";
import http from "node:http";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "../../site");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml" };
const PAGES = process.argv.slice(2).length ? process.argv.slice(2) : [
  "index.html", "tools/index.html", "about/index.html", "cite/index.html", "strokes-benchmark/index.html", "make-putt/index.html",
  "ball-flight/tool.html", "ball-flight/tool.html?m=w", "ball-flight/tool.html?m=c", "ball-flight/tool.html?v=range",
];
// dd.css shows hover colors only where the device can hover. Headless Chrome on a machine with no mouse says it cannot.
const MOUSE = "--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4";
const TARGETS = "button, .btn, .seg label, summary, .site-nav a, .site-foot a";

// Runs in the page: contrast of an element's text on the first solid background behind it.
function contrast(el) {
  const rgba = (c) => { const n = c.match(/[\d.]+/g).map(Number); return n.length > 3 ? n : [...n, 1]; };
  const lum = ([r, g, b]) => [r, g, b].map((v) => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  const leaves = [el, ...el.querySelectorAll("*")].filter((e) => !e.closest("svg") && [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()));
  return Math.min(21, ...leaves.map((leaf) => {
    let bg = [255, 255, 255];
    for (let e = leaf; e; e = e.parentElement) { const c = rgba(getComputedStyle(e).backgroundColor); if (c[3] === 1) { bg = c; break; } }
    const [a, b] = [lum(rgba(getComputedStyle(leaf).color)), lum(bg)].sort((x, y) => y - x);
    return (a + 0.05) / (b + 0.05);
  }));
}

const server = http.createServer((req, res) => {
  const file = join(SITE, new URL(req.url, "http://x").pathname.replace(/\/$/, "/index.html"));
  try { const body = readFileSync(file); res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" }).end(body); } catch { res.writeHead(404).end(); }
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true, args: [MOUSE, ...(process.getuid?.() === 0 ? ["--no-sandbox"] : [])] });
const problems = [];
let count = 0;
await Promise.all(PAGES.map(async (path) => {
  const page = await (await browser.createBrowserContext()).newPage();
  await page.setViewport({ width: 1440, height: 900 });
  await page.goto(`http://127.0.0.1:${server.address().port}/${path}`, { waitUntil: "networkidle0" });
  if (!(await page.evaluate(() => matchMedia("(hover: hover)").matches))) problems.push(`${path}: Chrome reports no mouse, so no hover color was tested`);
  await page.addStyleTag({ content: "* { transition: none !important; }" });
  await page.evaluate(() => document.querySelectorAll("details").forEach((d) => { d.open = true; }));
  for (const el of await page.$$(TARGETS)) {
    if (!(await el.isVisible()) || (await el.evaluate((e) => e.disabled))) continue;
    await el.hover();
    const c = await el.evaluate(contrast);
    count++;
    if (c < 4.5) problems.push(`${path}: "${await el.evaluate((e) => e.textContent.trim().replace(/\s+/g, " ").slice(0, 40))}" has contrast ${c.toFixed(1)} under the mouse`);
  }
}));
for (const p of problems) console.log(p);
console.log(`hover: ${count} buttons and links, ${problems.length} hard to read`);
process.exit(problems.length ? 1 : 0);
