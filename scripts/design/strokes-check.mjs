// Opens the strokes tool in Chrome and sets every handicap with every goal below it, by buttons and by typing.
//
//   node scripts/design/strokes-check.mjs
//
// It fails if a number differs from benchmark.js, if the page shows a code value or a blank, or if a
// tile is clipped, covers another tile or covers the flag. Takes about half a minute.

import { readFileSync } from "node:fs";
import http from "node:http";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";
import { createBenchmark } from "../../site/strokes-benchmark/benchmark.js";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "../../site");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };
const B = createBenchmark(JSON.parse(readFileSync(join(SITE, "strokes-benchmark/data/benchmark.json"), "utf8")));
const LABEL = { off_the_tee: "Off the tee", approach: "Approach", around_green: "Around the green", putting: "Putting" };
const TYPED = { "": {}, "&gir=70&p=25&ud=80&d=310": { gir_pct: 70, putts: 25, up_down_pct: 80, driver_yd: 310 }, "&gir=2&p=40&ud=5&d=160": { gir_pct: 2, putts: 40, up_down_pct: 5, driver_yd: 160 }, "&p=30&d=230": { putts: 30, driver_yd: 230 } };

// Runs in the page.
function look() {
  const box = (el) => el.getBoundingClientRect();
  const hits = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  const svg = document.querySelector("#hole svg");
  const tiles = [...svg.querySelectorAll("g")];
  const boxes = tiles.map(box);
  const flag = box([...svg.querySelectorAll('path[fill="var(--red)"]')].at(-1));
  const frame = box(svg);
  const faults = [];
  boxes.forEach((a, i) => {
    boxes.slice(i + 1).forEach((b) => hits(a, b) && faults.push("two tiles touch"));
    if (hits(a, flag)) faults.push("a tile covers the flag");
    if (a.left < frame.left - 1 || a.right > frame.right + 1 || a.top < frame.top - 1 || a.bottom > frame.bottom + 1) faults.push("a tile leaves the picture");
    if ([...tiles[i].querySelectorAll("text")].some((t) => box(t).left < a.left || box(t).right > a.right)) faults.push("text leaves its tile");
  });
  if (document.documentElement.scrollWidth > innerWidth) faults.push("scrolls sideways");
  const text = document.getElementById("main").textContent + svg.getAttribute("aria-label");
  const junk = /NaN|undefined|null|Infinity|\ba (8|11|18) handicap/.exec(text);
  if (junk) faults.push(`"${junk[0]}" is on the page`);
  return {
    faults, h: document.querySelector("#hcp input").value, goal: document.querySelector("#goal input").value,
    big: document.querySelector("#answer .tile.is-red")?.textContent, title: document.querySelector("#answer h2").textContent,
    total: document.querySelector("#answer p").textContent, address: location.search,
    tiles: Object.fromEntries(tiles.map((g) => [g.lastChild.textContent, g.querySelector(".digits").textContent])),
  };
}

const server = http.createServer((req, res) => {
  const file = join(SITE, new URL(req.url, "http://x").pathname.replace(/\/$/, "/index.html"));
  try { res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" }).end(readFileSync(file)); } catch { res.writeHead(404).end(); }
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true, args: process.getuid?.() === 0 ? ["--no-sandbox"] : [] });
const problems = [];
let states = 0;

async function open(width, query) {
  const page = await (await browser.createBrowserContext()).newPage();
  page.on("pageerror", (e) => problems.push(`${width} wide: ${e.message}`));
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  await page.setViewport({ width, height: 900 });
  await page.goto(`http://127.0.0.1:${server.address().port}/strokes-benchmark/${query}`, { waitUntil: "networkidle0" });
  await page.evaluate(() => document.fonts.ready);
  return page;
}

async function verify(page, where, h, goal, stats = {}) {
  states++;
  const seen = await page.evaluate(look);
  const say = (what) => problems.push(`${where}, handicap ${h}, goal ${goal}: ${what}`);
  seen.faults.forEach(say);
  if (seen.h !== String(h) || (h && seen.goal !== String(goal))) return say(`the controls show ${seen.h} and ${seen.goal}`);
  if (new URLSearchParams(seen.address).get("h") !== String(h)) say(`the address is ${seen.address}`);
  if (h === 0) return seen.big === undefined || say("a scratch golfer sees a red number");
  const rows = B.strokesToTarget(stats, h, goal);
  for (const r of rows) if (seen.tiles[LABEL[r.category]] !== r.strokes.toFixed(1)) say(`${r.category} shows ${seen.tiles[LABEL[r.category]]}, the model says ${r.strokes}`);
  if (seen.big !== rows[0].strokes.toFixed(1)) say(`the big tile shows ${seen.big}`);
  if (rows[0].strokes < 0.05) return;
  if (seen.title !== LABEL[rows[0].category]) say(`the answer is ${seen.title}`);
  const total = rows.reduce((sum, r) => sum + r.strokes, 0).toFixed(1);
  if (!seen.total.includes(total === "1.0" ? "the one stroke a round" : `the ${total} strokes a round`)) say(`"${seen.total}" should say ${total}`);
}

const STEP = (id, by) => document.querySelector(`#${id} [data-step="${by}"]`).click();
const TYPE = (id, v) => { const i = document.querySelector(`#${id} input`); i.value = v; i.dispatchEvent(new Event("change")); };

// Every handicap, then every goal under it with the minus and plus buttons.
async function step(width, odd) {
  const page = await open(width, `?h=${odd}`);
  for (let h = odd; h <= 30; h += 2) {
    await page.evaluate(TYPE, "hcp", h);
    await page.evaluate(TYPE, "goal", Math.max(0, h - 1));
    for (let goal = Math.max(0, h - 1); goal >= 0; goal--) {
      await verify(page, `${width} wide`, h, goal);
      await page.evaluate(STEP, "goal", -1);
    }
  }
}
// The handicap buttons keep the goal five lower.
async function walk(width) {
  const page = await open(width, "?h=0");
  for (let h = 0; h <= 30; h++) {
    await verify(page, `${width} wide, stepped`, h, Math.max(0, h - 5));
    await page.evaluate(STEP, "hcp", 1);
  }
}
async function typed(width) {
  const page = await open(width, "");
  for (const [query, stats] of Object.entries(TYPED)) for (const h of [0, 1, 5, 15, 26, 30]) {
    await page.goto(`${page.url().split("?")[0]}?h=${h}${query}`, { waitUntil: "load" });
    await page.waitForSelector("#hole svg");
    await verify(page, `${width} wide, ${query}`, h, Math.max(0, h - 5), stats);
    if (query && !(await page.$("#own[open]"))) problems.push(`${query}: the fold with the numbers is closed`);
  }
}

await Promise.all([390, 1440].flatMap((w) => [step(w, 0), step(w, 1), walk(w), typed(w)]).concat([320, 640, 820].map(walk)));
await browser.close();
server.close();
server.closeAllConnections();
for (const p of problems.slice(0, 30)) console.log(p);
console.log(`strokes tool: ${states} states, ${problems.length} problems`);
process.exit(problems.length ? 1 : 0);
