// Shared by the checks of the flight tools (swing speed, smash factor, tee height, weather carry):
// serves site/, opens a page in Chrome with motion off, loads the ball flight model in node, and reports.
import { readFileSync } from "node:fs";
import http from "node:http";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";
import { createModel } from "../../site/ball-flight/flight.js";

export const SITE = join(dirname(fileURLToPath(import.meta.url)), "../../site");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };
export const readJson = (path) => JSON.parse(readFileSync(join(SITE, path), "utf8"));
export const flightModel = () => createModel(Object.fromEntries(["model", "presets", "ideals", "windows", "camera"].map((n) => [n, readJson(`ball-flight/data/${n}.json`)])));

/** Runs in every page: window.dd.type(id, value) and slide(id, value), and faults(), what no state may show. */
function helpers() {
  const send = (el, v, type) => { el.value = v; el.dispatchEvent(new Event(type, { bubbles: true })); };
  const box = (el) => el.getBoundingClientRect();
  window.dd = {
    type: (id, v) => send(document.querySelector(`#${id} input:not([type="range"])`), v, "change"),
    slide: (id, v) => send(document.querySelector(`#${id} input[type="range"]`), v, "input"),
    text: (sel) => document.querySelector(sel)?.textContent.trim() ?? null,
    facts: () => [...document.querySelectorAll("#answer .facts b")].map((b) => b.textContent),
    faults() {
      const out = [];
      if (document.documentElement.scrollWidth > innerWidth) out.push("scrolls sideways");
      const main = document.querySelector("main");
      const junk = /NaN|undefined|\bnull\b|Infinity|\ba (8|11|18) handicap|\ban (?!8 |11 |18 )\d+ handicap/.exec(main.textContent + [...main.querySelectorAll("svg")].map((s) => s.getAttribute("aria-label")).join(" "));
      if (junk) out.push(`"${junk[0]}" is on the page`);
      if ([...main.querySelectorAll("tbody td, .tile:not(input), .facts b")].some((e) => !e.textContent.trim())) out.push("a blank number");
      for (const e of document.querySelectorAll("#answer .tile, #answer .facts li, #answer .facts b")) if (e.scrollWidth > e.clientWidth + 1 || box(e).right > innerWidth) out.push(`"${e.textContent}" does not fit its tile`);
      for (const svg of main.querySelectorAll("svg")) {
        const frame = box(svg);
        if (!frame.width) continue;
        const tiles = [...svg.querySelectorAll("[data-tile]")];
        const boxes = tiles.map(box);
        boxes.forEach((a, i) => {
          if (boxes.slice(i + 1).some((b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5)) out.push("two tiles in the picture touch");
          if (a.left < frame.left - 1 || a.right > frame.right + 1 || a.top < frame.top - 1 || a.bottom > frame.bottom + 1) out.push("a tile leaves the picture");
          if ([...tiles[i].querySelectorAll("text")].map(box).some((t) => t.left < a.left || t.right > a.right)) out.push(`"${tiles[i].textContent}" is wider than its tile`);
        });
        const words = [...svg.querySelectorAll("text")].filter((t) => !t.closest("[data-tile]")).map((t) => [t.textContent, box(t)]);
        words.forEach(([s, a], i) => {
          if (a.left < frame.left - 1 || a.right > frame.right + 1) out.push(`"${s}" leaves the picture`);
          for (const [r, b] of words.slice(i + 1)) if (a.left < b.right && b.left < a.right && a.top + 3 < b.bottom - 3 && b.top + 3 < a.bottom - 3) out.push(`"${s}" and "${r}" touch`);
          if (boxes.some((b) => a.left < b.right && b.left < a.right && a.top + 3 < b.bottom && b.top < a.bottom - 3)) out.push(`a tile covers "${s}"`);
        });
      }
      return [...new Set(out)];
    },
  };
}

/** check(name, async ({ open, problems, count }) => ...) runs the body, prints what failed and exits. */
export async function check(name, body) {
  const server = http.createServer((req, res) => {
    const file = join(SITE, new URL(req.url, "http://x").pathname.replace(/\/$/, "/index.html"));
    try { const data = readFileSync(file); res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" }).end(data); } catch { res.writeHead(404).end(); }
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true, args: process.getuid?.() === 0 ? ["--no-sandbox"] : [] });
  const problems = [];
  let states = 0;
  /** Opens a page under site/. hcp puts a remembered handicap in the browser first. */
  async function open(path, { width = 1440, height = 900, hcp } = {}) {
    const page = await (await browser.createBrowserContext()).newPage();
    page.on("pageerror", (e) => problems.push(`${path} at ${width}: ${e.message}`));
    await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
    await page.setViewport({ width, height });
    await page.evaluateOnNewDocument(helpers);
    if (hcp !== undefined) await page.evaluateOnNewDocument((h) => localStorage.setItem("dd-hcp", h), String(hcp));
    await page.goto(`http://127.0.0.1:${server.address().port}/${path}`, { waitUntil: "networkidle0" });
    await page.evaluate(() => document.fonts.ready);
    return page;
  }
  try { await body({ open, problems, count: (n) => { states += n; } }); } finally {
    await browser.close();
    server.close();
    server.closeAllConnections();
  }
  for (const p of problems.slice(0, 30)) console.log(p);
  console.log(`${name}: ${states} states, ${problems.length} problems`);
  process.exit(problems.length ? 1 : 0);
}
