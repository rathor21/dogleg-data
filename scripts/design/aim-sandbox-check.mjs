// Opens the aim sandbox in Chrome and compares it with the model.
//
//   node scripts/design/aim-sandbox-check.mjs
//
// It types every handicap from 0 to 30, then the ends of the distance, every listed green, the largest and
// smallest drawn greens, the reader's own spread, the ratio and meters. It fails if a number differs from aim.js,
// if the page shows a code value, if words leave a tile, or if a tag or the target leaves the picture. It also
// drags, taps and uses the keyboard, and opens old links. Takes about half a minute.

import { readFileSync } from "node:fs";
import http from "node:http";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";
import { createAim } from "../../site/aim-sandbox/aim.js";
import { holeFor, readAddress } from "../../site/aim-sandbox/state.js";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "../../site");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };
const D = JSON.parse(readFileSync(join(SITE, "aim-sandbox/data/aim.json"), "utf8"));
const M = createAim(D);
const pct = (p) => (p <= 0 ? "0%" : p < 0.005 ? "<1%" : p > 0.995 && p < 1 ? ">99%" : `${Math.round(p * 100)}%`);

// What the page must print for an address, worked out here from the model alone.
function expected(query) {
  const { S } = readAddress(query, D);
  S.h = Math.min(30, Number(new URLSearchParams(query).get("h") ?? 15));
  const hole = holeFor(S, M, D);
  const o = { ratio: S.r, override: S.own };
  const best = M.bestAim(hole, S.h, S.d, o);
  const k = S.metric ? D.yd_to_m : 1;
  const [bx, by] = M.searchBox(hole);
  const aim = S.aim ? [Math.max(-bx, Math.min(bx, S.aim[0])), Math.max(-by, Math.min(by, S.aim[1]))] : best.aim;
  const at = M.evaluate(hole, S.h, S.d, aim, o);
  const off = [best.aim[0] - hole.pin[0], best.aim[1] - hole.pin[1]].map((v) => Math.round(Math.abs(v * k))).filter((v) => v >= 1);
  const own = Math.hypot(aim[0] - best.aim[0], aim[1] - best.aim[1]) >= 0.05;
  const gap = own ? at.expected - best.expected : best.gain;
  const has = (kind) => hole.hazards.some((z) => z.kind === kind);
  return { tiles: best.verdict === "tossup" ? [best.center_expected - best.expected < D.tossup_strokes ? "Flag or middle" : "The flag"] : off.length ? off.map(String) : ["The flag"],
    facts: [gap < 0.005 ? "0" : gap.toFixed(2), pct(at.p_green), has("water") ? pct(at.p_water) : has("bunker") ? pct(at.p_bunker) : at.expected.toFixed(2)] };
}

const server = http.createServer((req, res) => {
  const file = join(SITE, new URL(req.url, "http://x").pathname.replace(/\/$/, "/index.html"));
  try { res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" }).end(readFileSync(file)); } catch { res.writeHead(404).end(); }
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true, args: process.getuid?.() === 0 ? ["--no-sandbox"] : [] });
const problems = [];
let states = 0;

async function open(query, width = 1440, height = 900) {
  const page = await (await browser.createBrowserContext()).newPage();
  page.on("pageerror", (e) => problems.push(`${query}: ${e.message}`));
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  await page.setViewport({ width, height });
  await page.goto(`http://127.0.0.1:${server.address().port}/aim-sandbox/${query}`);
  await page.waitForFunction("window.__aimReady");
  await page.evaluate(() => document.fonts.ready);
  return page;
}

// Runs in the page: what it shows, and what is wrong with how it looks.
function look() {
  const box = (e) => e.getBoundingClientRect();
  const out = [];
  const frame = box(document.querySelector("#green"));
  const inside = (r, m = 1) => r.left >= frame.left - m && r.right <= frame.right + m && r.top >= frame.top - m && r.bottom <= frame.bottom + m;
  const tags = [...document.querySelectorAll("#green .tag")];
  for (const t of tags) {
    if (!inside(box(t))) out.push("a tag leaves the picture");
    if ([...t.querySelectorAll("text")].some((x) => box(x).left < box(t).left || box(x).right > box(t).right)) out.push("words leave a tag");
  }
  if (tags.length > 1) { const [a, b] = tags.map(box); if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) out.push("two tags touch"); }
  // Tags sit in the open: off the green and its collar, the dots, the flag, the markers and the plates.
  const svg = document.querySelector("#green svg"), at = box(svg);
  const under = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  const collar = svg.querySelector(".collar"), point = svg.createSVGPoint();
  const things = [["a dot", ".shots circle"], ["the flag", ".flag"], ["the target", ".target"], ["the best aim ring", ".best"], ["a plate", ".plate"]].flatMap(([name, q]) => [...svg.querySelectorAll(q)].map((e) => [name, box(e)]));
  for (const t of tags) {
    const r = box(t);
    for (const name of new Set(things.filter(([, b]) => under(r, b)).map(([name]) => name))) out.push(`a tag covers ${name}`);
    let green = false;
    for (let x = r.left; x <= r.right; x += 4) for (let y = r.top; y <= r.bottom; y += 4) { [point.x, point.y] = [x - at.left, y - at.top]; green ||= collar.isPointInFill(point) || collar.isPointInStroke(point); }
    if (green) out.push("a tag covers the green");
  }
  const plates = [...svg.querySelectorAll(".plate")].map(box);
  if (plates.length > 1 && under(...plates)) out.push("two plates touch");
  const pennant = box(svg.querySelector(".flag .pennant"));
  if (under(pennant, box(svg.querySelector(".target"))) || (svg.querySelector(".best") && under(pennant, box(svg.querySelector(".best"))))) out.push("a marker covers the flag");
  if (!inside(box(document.querySelector("#green .target")), 0)) out.push("the target leaves the picture");
  for (const e of document.querySelectorAll("#answer .tile, #answer .facts li, .is-aim .tile, .controls .tile")) if (e.scrollWidth > e.clientWidth + 1) out.push(`"${e.textContent}" is wider than its tile`);
  const junk = /NaN|undefined|null|Infinity|\ba (8|11|18) handicap/.exec(document.getElementById("main").innerText + document.querySelector("#green svg").getAttribute("aria-label"));
  if (junk) out.push(`"${junk[0]}" is on the page`);
  if (document.documentElement.scrollWidth > innerWidth) out.push("scrolls sideways");
  return { faults: out, tiles: [...document.querySelectorAll("#answer .tile")].map((t) => t.textContent), facts: [...document.querySelectorAll("#answer .facts b")].map((t) => t.textContent), address: location.search };
}
function compare(name, got, want) {
  states++;
  for (const f of got.faults) problems.push(`${name}: ${f}`);
  for (const k of ["tiles", "facts"]) if (got[k].join() !== want[k].join()) problems.push(`${name}: ${k} show ${got[k]}, the model says ${want[k]}`);
}
const settled = (page) => page.waitForFunction(() => !document.getElementById("answer").hasAttribute("aria-busy"));

// Every handicap, typed into the control.
async function handicaps(width, list, rest) {
  const page = await open(`?h=${list[0]}${rest}`, width);
  for (const h of list) {
    await page.evaluate((v) => { const i = document.querySelector("#hcp input"); i.value = v; i.dispatchEvent(new Event("change")); }, h);
    await settled(page);
    compare(`handicap ${h}${rest} at ${width}`, await page.evaluate(look), expected(`?h=${h}${rest}`));
  }
  await page.close();
}
const all = Array.from({ length: 31 }, (_, h) => h);

const LINKS = [
  "?h=0&d=60", "?h=30&d=60", "?h=0&d=220", "?h=30&d=220", "?h=30&d=220&u=metric", "?h=12.4&d=147.5",
  ...Object.keys(D.presets).flatMap((g) => [`?g=${g}&h=0&d=60`, `?g=${g}&h=30&d=220&u=metric`]),
  "?h=18&d=150&ax=9&ay=0", "?h=18&d=150&ax=0&ay=0", "?h=15&d=150&ax=-99&ay=99", "?h=15&d=150&ax=25&ay=-24",
  "?h=15&d=150&ol=6&od=12", "?h=15&ol=1&od=1", "?h=15&ol=40&od=40", "?g=water-left-pin-left&h=5&d=180&r=3.5", "?h=15&r=2",
  "?g=bunker-short-pin-front&h=12&d=130&hz=bunker:short:0:6:20,water:left:4:40", "?h=20&gw=45&gd=45&px=20&py=0&hz=water:right:0:60,bunker:left:15:2:5,water:long:0:20", "?h=5&gw=15&gd=15&px=0&py=0&hz=none",
];
async function links(width, height, list) {
  for (const q of list) {
    const page = await open(q, width, height);
    const got = await page.evaluate(look);
    compare(`${q} at ${width}`, got, expected(q));
    // The address the page writes opens the same answer.
    if (JSON.stringify(expected(got.address)) !== JSON.stringify(expected(q))) problems.push(`${q}: the page rewrote it as ${got.address}`);
    await page.close();
  }
}

// Drag, tap, arrow keys, typed aim, buttons.
async function hands() {
  const page = await open("?h=15&d=150", 390, 844);
  const where = () => page.evaluate(() => { const p = new URLSearchParams(location.search); return [p.get("ax"), p.get("ay")].map((v) => (v === null ? null : Number(v))); });
  const start = await page.evaluate(() => { document.getElementById("green").scrollIntoView({ block: "center" }); const r = document.querySelector(".aim-handle").getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  const step = async (name, act, test) => { await act(); await new Promise((r) => setTimeout(r, 60)); states++; const at = await where(); if (!test(at)) problems.push(`${name} left the aim at ${at}`); compare(name, await page.evaluate(look), expected(await page.evaluate(() => location.search))); };
  await step("a tap on the target", () => page.mouse.click(start[0] + 8, start[1] + 8), ([x]) => x === null);
  await step("a drag", async () => { await page.mouse.move(...start); await page.mouse.down(); for (let i = 1; i <= 10; i++) await page.mouse.move(start[0] - i * 5, start[1] + i * 3); await page.mouse.up(); }, ([x, y]) => x < -5 && y < 0);
  const [x0, y0] = await where();
  await step("the left arrow", async () => { await page.focus(".aim-handle"); await page.keyboard.press("ArrowLeft"); }, ([x, y]) => Math.abs(x - x0 + 1) < 0.01 && y === y0);
  await step("Shift and the up arrow", async () => { await page.keyboard.down("Shift"); await page.keyboard.press("ArrowUp"); await page.keyboard.up("Shift"); }, ([, y]) => Math.abs(y - y0 - 5) < 0.01);
  await step("a tap on the picture", async () => { const r = await page.$eval("#green", (e) => { const b = e.getBoundingClientRect(); return [b.x + b.width / 2, b.y + 60]; }); await page.mouse.click(...r); }, ([x, y]) => Math.abs(x) < 1 && y > 5);
  await step("The flag", () => page.click('[data-aim="flag"]'), ([x, y]) => x === 9 && y === 0);
  await step("The middle", () => page.click('[data-aim="middle"]'), ([x, y]) => x === 0 && y === 0);
  await step("Best aim", () => page.click('[data-aim="best"]'), ([x]) => x === null);
  await step("a typed aim", () => page.evaluate(() => { document.getElementById("settings").open = true; const i = document.getElementById("ax-in"); i.value = "-7"; i.dispatchEvent(new Event("input", { bubbles: true })); }), ([x]) => x === -7);
  await page.close();
}

const part = (list, k, of) => list.filter((_, i) => i % of === k);
await Promise.all([hands(), handicaps(1440, all.slice(0, 16), "&d=150"), handicaps(390, all.slice(16), "&d=150"), links(1440, 900, part(LINKS, 0, 2)), links(390, 844, LINKS), links(320, 800, part(LINKS, 1, 3)), links(844, 390, part(LINKS, 0, 3)), links(820, 1100, part(LINKS, 1, 2))]);
await browser.close();
server.close();
server.closeAllConnections();
for (const p of problems.slice(0, 30)) console.log(p);
console.log(`aim sandbox: ${states} states, ${problems.length} problems`);
process.exit(problems.length ? 1 : 0);
