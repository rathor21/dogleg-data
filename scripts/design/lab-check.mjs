// Opens the ball flight lab in Chrome and moves its own controls through a grid of swings.
//
//   node scripts/design/lab-check.mjs
//
// It fails if a shot name, curve, finish or carry differs from flight.js, if an old link shows another shot
// than the page at commit 11aef7c did, if the words in the HTML are not the first shot, or if a picture has
// a tile that leaves it, touches another tile or sits on a path. Takes about half a minute.

import { execSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";
import { createModel } from "../../site/ball-flight/flight.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const SITE = join(ROOT, "site");
const OLD = mkdtempSync(join(tmpdir(), "lab-old-"));
execSync(`git archive 11aef7c site/ball-flight site/assets | tar x -C "${OLD}"`, { cwd: ROOT });
const model = createModel(Object.fromEntries(["model", "presets", "ideals", "windows", "camera"].map((n) => [n, JSON.parse(readFileSync(join(SITE, `ball-flight/data/${n}.json`), "utf8"))])));
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg" };
const PATHS = [-15, -6, -2, 0, 3, 8, 15], FACES = [-15, -4, 0, 1, 5, 15], CLUBS = ["driver", "3w", "4i", "7i", "pw"];
const LINKS = ["c=driver&p=amateur&pa=-4&f=0", "c=7i&p=amateur&h=l&pa=-6&f=-1", "m=w&w=high-draw&p=pga", "m=w&w=low-fade&p=amateur&h=l", "c=driver&p=amateur&m=c&pa=-4&f=0", "c=pw&p=lpga&pa=-3&f=-1", "c=7i&p=pga", "c=driver&p=pga&a=4", "c=6i&p=pga&pa=3&f=3", "c=driver&p=pga&pa=3&f=1", "c=driver", "p=amateur", "h=l&pa=2", "m=w", "c=5w&p=lpga&s=80&a=-2&pa=1.5&f=-0.5&l=16", "c=driver&p=pga&a=-5&lf=0", "c=driver&sx=12&sy=-6&li=3", "c=9i&li=-4&h=l&f=2", "c=driver&s=40&a=-10&l=0", "c=hybrid&p=amateur&s=&pa=abc&f=-2.25&pf=0"];

const problems = [];
let states = 0;

/** What the page should say, from flight.js alone. */
function truth({ club, player, hand, path, face }) {
  const sign = hand === "l" ? -1 : 1;
  const d = model.idealDelivery(club, player);
  for (const k of ["clubSpeed", "dynLoft"]) d[k] = Math.round(d[k] * 1000) / 1000; // the page keeps a swing to three decimals
  const s = model.shot(model.clampToDomain({ ...d, club, path: sign * path, face: sign * face, lie: 0, strikeToe: 0, strikeUp: 0 }));
  const side = (v) => { const n = Math.abs(v).toFixed(1); return `${n} yd${Number(n) === 0 ? "" : v > 0 ? " right" : " left"}`; };
  const [curve, off] = ["curve_yd", "side_yd"].map((m) => sign * model.metricValue(m, s));
  return { name: s.classification?.name ?? "No carry", curve: side(curve), finish: side(off).replace(/^0\.0 yd$/, "0.0 yd on line"), carry: `${Math.round(s.flight.carry)} yd`, off };
}

// Runs in the page: puts a swing in by the page's own controls and reads what it says.
function sweep(paths, faces) {
  const say = (el, v) => { el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); };
  const box = (el) => el.getBoundingClientRect();
  const cell = (k) => { const td = document.querySelector(`[data-metric="${k}"] td`); return td.firstChild.textContent; };
  const out = [];
  for (const path of paths) for (const face of faces) {
    say(document.querySelector("#sl-path"), path);
    say(document.querySelector("#sl-face"), face);
    const svg = document.querySelector("#map svg");
    const frame = box(svg);
    const tiles = [...svg.querySelectorAll("[data-tile]")].map(box);
    const line = svg.querySelector("[data-path]");
    const dots = line ? Array.from({ length: 60 }, (_, i) => line.getPointAtLength((line.getTotalLength() * i) / 59)) : [];
    const faults = [];
    tiles.forEach((a, i) => {
      if (a.left < frame.left - 1 || a.right > frame.right + 1 || a.top < frame.top - 1 || a.bottom > frame.bottom + 1) faults.push("a tile leaves the map");
      if (tiles.slice(i + 1).some((b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom)) faults.push("two tiles touch");
      if (dots.some((p) => p.x + frame.left > a.left && p.x + frame.left < a.right && p.y + frame.top > a.top && p.y + frame.top < a.bottom)) faults.push("a tile sits on the path");
    });
    if (dots.some((p) => p.x < 0 || p.x > frame.width || p.y < 0 || p.y > frame.height)) faults.push("the path leaves the map");
    const text = document.querySelector("#main").innerText + svg.getAttribute("aria-label");
    const junk = /NaN|undefined|null|Infinity|(?<![\d.])1 yards|\d[2-9] yard\b|-0\b/.exec(text);
    if (junk) faults.push(`"${junk[0]}" is on the page`);
    out.push({ path, face, faults, name: document.querySelector("#sl-name").textContent, curve: cell("curve_yd"), finish: cell("side_yd"), carry: cell("carry_yd"), said: `${document.querySelector("#big").textContent} ${document.querySelector("#big-unit").textContent}. ${document.querySelector("#sl-finish").textContent}` });
  }
  return out;
}

const server = http.createServer((req, res) => {
  const { pathname } = new URL(req.url, "http://x");
  const file = pathname.startsWith("/old/") ? join(OLD, "site", pathname.slice(4)) : join(SITE, pathname);
  try { res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" }).end(readFileSync(file)); } catch { res.writeHead(404).end(); }
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true, args: process.getuid?.() === 0 ? ["--no-sandbox"] : [] });

async function open(where, width = 1440, script = true) {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  page.on("pageerror", (e) => problems.push(`${where}: ${e.message}`));
  await page.setJavaScriptEnabled(script);
  await page.setViewport({ width, height: 900 });
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  await page.goto(`http://127.0.0.1:${server.address().port}/${where}`, { waitUntil: "load" });
  if (script) await page.waitForFunction("window.__labReady === true");
  return { page, close: () => context.close() };
}

async function grid(width, club, player, hand) {
  const { page, close } = await open(`ball-flight/tool.html?c=${club}&p=${player}&h=${hand}`, width);
  await page.click("#numbers summary");
  await page.waitForSelector("[data-metric]");
  for (const got of await page.evaluate(sweep, PATHS, FACES)) {
    states++;
    const want = truth({ club, player, hand, path: got.path, face: got.face });
    const where = `${width} ${club} ${player} ${hand} path ${got.path} face ${got.face}`;
    for (const k of ["name", "curve", "finish", "carry"]) if (got[k] !== want[k]) problems.push(`${where}: ${k} is "${got[k]}", flight.js says "${want[k]}"`);
    if (want.name !== "No carry" && Math.abs(want.off) >= 1.5 && !got.said.includes(want.off > 0 ? "right of" : "left of")) problems.push(`${where}: the wrong side in "${got.said}"`);
    for (const f of got.faults) problems.push(`${where}: ${f}`);
  }
  await close();
}

/** An old link opens the same shot: every number, sign and all, against the old page. */
async function link(query) {
  const [was, now] = await Promise.all([open(`old/ball-flight/tool.html?${query}`), open(`ball-flight/tool.html?${query}`)]);
  await now.page.click("#numbers summary");
  await now.page.waitForSelector("[data-metric]");
  const a = await was.page.evaluate(() => ({ name: document.querySelector("#sl-name").textContent, address: location.search, values: Object.fromEntries([...document.querySelectorAll("#tile-groups [data-metric]")].map((t) => [t.dataset.metric, t.querySelector(".v").textContent.replace(/[,+]/g, "").replace("\u2212", "-")])) }));
  const b = await now.page.evaluate(() => ({ name: document.querySelector("#sl-name").textContent, values: Object.fromEntries([...document.querySelectorAll("[data-metric]")].map((t) => [t.dataset.metric, t.querySelector("td").firstChild.textContent.replace(/,/g, "").replace("\u2212", "-")])) }));
  states++;
  if (a.name !== b.name) problems.push(`${query}: was "${a.name}", now "${b.name}"`);
  for (const [k, v] of Object.entries(a.values)) {
    const text = b.values[k] ?? "missing";
    const n = parseFloat(text) * (/left|down|heel|low/.test(text.replace("toe down", "down")) ? -1 : 1);
    if (Math.abs(n - Number(v)) > 1e-9) problems.push(`${query}: ${k} was ${v}, now "${text}"`);
  }
  await Promise.all([was.close(), now.close()]);
}

/** The words a reader without JavaScript gets are the first shot. */
async function firstWords() {
  const ids = ["sl-name", "big", "big-unit", "sl-line", "sl-finish", "source"];
  const read = async (script) => { const t = await open("ball-flight/tool.html", 1440, script); const w = await t.page.evaluate((all) => all.map((i) => document.getElementById(i).textContent), ids); await t.close(); return w; };
  const [html, live] = await Promise.all([read(false), read(true)]);
  html.forEach((w, i) => w !== live[i] && problems.push(`#${ids[i]} in the HTML is "${w}", the page shows "${live[i]}"`));
}

const jobs = [firstWords, ...LINKS.map((q) => () => link(q))];
for (const [i, club] of CLUBS.entries()) for (const player of ["pga", "lpga", "amateur"]) for (const hand of ["r", "l"]) jobs.push(() => grid(hand === "l" || i % 2 ? 390 : 1440, club, player, hand));
await Promise.all(Array.from({ length: 6 }, async () => { while (jobs.length) await jobs.shift()(); }));
await browser.close();
server.close();
rmSync(OLD, { recursive: true });

const kinds = [...new Set(problems)];
console.log(kinds.slice(0, 40).join("\n"));
console.log(`${states} shots checked, ${kinds.length} problems`);
process.exit(kinds.length ? 1 : 0);
