// Shared by the checks that set every input of one page and compare it with its model.
// openSite() serves site/ and starts Chrome. pageFaults runs in the page after each change.

import { readFileSync } from "node:fs";
import http from "node:http";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "../../site");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };
export const siteText = (path) => readFileSync(join(SITE, path), "utf8");

export async function openSite() {
  const problems = [];
  const server = http.createServer((req, res) => {
    const file = join(SITE, new URL(req.url, "http://x").pathname.replace(/\/$/, "/index.html"));
    try { res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" }).end(readFileSync(file)); } catch { res.writeHead(404).end(); }
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true, args: process.getuid?.() === 0 ? ["--no-sandbox"] : [] });
  return {
    problems,
    /** `prepare(page)` runs before the page loads. */
    async open(path, width, prepare = () => {}) {
      const page = await (await browser.createBrowserContext()).newPage();
      page.on("pageerror", (e) => problems.push(`${path}, ${width} wide: ${e.message}`));
      await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
      await page.setViewport({ width, height: 900 });
      await prepare(page);
      await page.goto(`http://127.0.0.1:${server.address().port}/${path}`, { waitUntil: "networkidle0" });
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(`window.pageFaults = ${pageFaults}`);
      return page;
    },
    async close(name, states) {
      await browser.close();
      server.close();
      server.closeAllConnections();
      for (const p of problems.slice(0, 30)) console.log(p);
      console.log(`${name}: ${states} states, ${problems.length} problems`);
      process.exit(problems.length ? 1 : 0);
    },
  };
}

// Runs in the page: tiles in every strip picture, sideways scroll, blanks and code values.
function pageFaults() {
  const out = [];
  const box = (el) => el.getBoundingClientRect();
  const hits = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
  for (const svg of document.querySelectorAll(".picture svg:has(.tag)")) {
    const at = svg.parentElement.id, frame = box(svg), tags = [...svg.querySelectorAll(".tag")], boxes = tags.map(box);
    const solid = [...svg.querySelectorAll(".flag, .ball")].map(box);
    tags.forEach((t, i) => {
      const a = boxes[i];
      if (boxes.slice(i + 1).some((b) => hits(a, b))) out.push(`#${at}: two tiles touch`);
      if (solid.some((b) => hits(a, b))) out.push(`#${at}: a tile covers a ball or the flag`);
      if (a.left < frame.left - 1 || a.right > frame.right + 1 || a.top < frame.top - 1 || a.bottom > frame.bottom + 1) out.push(`#${at}: a tile leaves the picture`);
      if ([...t.querySelectorAll("text")].map(box).some((r) => r.left < a.left || r.right > a.right || r.bottom > a.bottom + 1)) out.push(`#${at}: text leaves its tile`);
    });
    if (solid.some((r) => r.left < frame.left - 1 || r.right > frame.right + 1 || r.top < frame.top - 1 || r.bottom > frame.bottom + 1)) out.push(`#${at}: a ball leaves the picture`);
  }
  if (document.documentElement.scrollWidth > innerWidth) out.push("scrolls sideways");
  for (const li of document.querySelectorAll(".facts li")) if (li.checkVisibility() && li.scrollWidth > li.clientWidth) out.push(`"${li.textContent}" is wider than its tile`);
  const text = document.getElementById("main").textContent + [...document.querySelectorAll("svg[aria-label]")].map((s) => s.getAttribute("aria-label")).join(" ");
  const junk = /NaN|undefined|null|Infinity|-0\b(?!\.)|\ba (8|11|18) handicap|\ban (?!8 |11 |18 )\d+ handicap/.exec(text);
  if (junk) out.push(`"${junk[0]}" is on the page`);
  if ([...document.querySelectorAll("#main td:not(:has(input)), #main .tile:not(input), .facts b")].some((e) => !e.textContent.trim())) out.push("a blank number");
  return out;
}
