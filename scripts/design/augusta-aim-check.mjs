// Opens the aim tool for Augusta's 12th in Chrome and compares it with the tables from the analysis.
//
//   node scripts/design/augusta-aim-check.mjs
//
// Every handicap from 0 to 30 with every flag, calm and windy, at the best aim, at the flag and at the four
// corners of the range. It checks the numbers, the tags and the words, then drags, taps and types an aim. It also
// checks that the dots in the picture agree with the tables. Takes about half a minute.

import { readFileSync } from "node:fs";
import http from "node:http";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";
import { shotPattern } from "../../site/assets/js/pictures/aim.js";
import { createHole } from "../../site/augusta-12/tool-model.js";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "../../site");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };
const read = (name) => JSON.parse(readFileSync(join(SITE, "augusta-12/data", name), "utf8"));
const grids = read("003_sandbox_grids.json");
const hole = createHole(grids, read("003_chapters.json").geometry_yd);
const problems = [];
let states = 0;
const TIERS = [0, 5, 10, 15, 20];

// What the page must print, straight from the tables.
function expected({ h, pin, wind, aim }) {
  const tier = TIERS.reduce((a, b) => (Math.abs(b - h) < Math.abs(a - h) ? b : a));
  const c = grids.cells[`${tier}|${pin}|${wind}`], p = grids.pins[pin], o = c.optimum;
  const at = aim ?? [p.x + o.lateral_offset_yd, p.y + o.carry_adjustment_yd];
  const col = at[0] - p.x + 20, row = at[1] - p.y + 20; // both axes start at -20 and step by a yard
  const mix = (g) => { const [i, j] = [Math.min(79, Math.floor(row)), Math.min(39, Math.floor(col))], [a, b] = [row - i, col - j]; return (g[i][j] * (1 - b) + g[i][j + 1] * b) * (1 - a) + (g[i + 1][j] * (1 - b) + g[i + 1][j + 1] * b) * a; };
  const saved = c.score_at_pin - o.score, gap = aim && Math.hypot(aim[0] - p.x, aim[1] - p.y) >= 0.05 ? mix(c.score) - o.score : saved;
  const off = [o.lateral_offset_yd, o.carry_adjustment_yd].map((v) => Math.round(Math.abs(v))).filter((v) => v >= 1).map(String);
  return { tier, tiles: saved <= 0.05 ? ["The flag"] : off, facts: [gap < 0.005 ? "0" : gap.toFixed(2), `${Math.round(mix(c.p_green) * 100)}%`, `${Math.round(mix(c.p_water) * 100)}%`] };
}

// The dots use the analysis's spread, so many of them must land where the tables say.
let worst = 0;
for (const tier of TIERS) for (const pin of ["left", "center", "sunday"]) for (const wind of [false, true]) {
  const { at } = hole.best(tier, pin, wind);
  const s = hole.spread(tier, wind);
  const found = shotPattern(20000, s).map(([x, y]) => hole.region(x + at[0], y + at[1] - s.down));
  const got = hole.look(tier, pin, wind, at);
  for (const [k, name] of [["green", "green"], ["water", "water"], ["short", "short"]]) worst = Math.max(worst, Math.abs(found.filter((r) => r === name).length / 20000 - got[k]));
}
if (worst > 0.02) problems.push(`the dots and the tables differ by ${(worst * 100).toFixed(1)} points`);

const server = http.createServer((req, res) => {
  const file = join(SITE, new URL(req.url, "http://x").pathname);
  try { res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" }).end(readFileSync(file)); } catch { res.writeHead(404).end(); }
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true, args: process.getuid?.() === 0 ? ["--no-sandbox"] : [] });

async function open(query, width, height) {
  const page = await (await browser.createBrowserContext()).newPage();
  page.on("pageerror", (e) => problems.push(`${query}: ${e.message}`));
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  await page.setViewport({ width, height });
  await page.goto(`http://127.0.0.1:${server.address().port}/augusta-12/tool.html${query}`);
  await page.waitForSelector("#green svg");
  await page.evaluate(() => document.fonts.ready);
  return page;
}

// Runs in the page.
function look() {
  const box = (e) => e.getBoundingClientRect();
  const out = [];
  const frame = box(document.querySelector("#green"));
  const inside = (r, m) => r.left >= frame.left - m && r.right <= frame.right + m && r.top >= frame.top - m && r.bottom <= frame.bottom + m;
  const tags = [...document.querySelectorAll("#green .tag")];
  for (const t of tags) {
    if (!inside(box(t), 1)) out.push("a tag leaves the picture");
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
  for (const e of document.querySelectorAll("#answer .tile, #answer .facts li, .controls .tile")) if (e.scrollWidth > e.clientWidth + 1) out.push(`"${e.textContent}" is wider than its tile`);
  const junk = /NaN|undefined|null|Infinity/.exec(document.getElementById("main").innerText + document.querySelector("#green svg").getAttribute("aria-label"));
  if (junk) out.push(`"${junk[0]}" is on the page`);
  if (document.documentElement.scrollWidth > innerWidth) out.push("scrolls sideways");
  return { faults: out, tiles: [...document.querySelectorAll("#answer .tile")].map((t) => t.textContent), facts: [...document.querySelectorAll("#answer .facts b")].map((t) => t.textContent), note: document.getElementById("no-data").hidden ? "" : document.getElementById("no-data").textContent, address: location.search };
}
function compare(name, got, S) {
  states++;
  const want = expected(S);
  for (const f of got.faults) problems.push(`${name}: ${f}`);
  for (const k of ["tiles", "facts"]) if (got[k].join() !== want[k].join()) problems.push(`${name}: ${k} show ${got[k]}, the tables say ${want[k]}`);
  if (S.h > 20 ? !got.note.includes(`no numbers for a ${S.h} handicap`) : S.h !== want.tier && !got.note.includes(`a ${want.tier || "scratch"}`) && want.tier) problems.push(`${name}: the note says "${got.note}"`);
}
const stateOf = (q) => { const p = new URLSearchParams(q); return { h: Number(p.get("h")), pin: p.get("p"), wind: p.get("w") ? 1 : 0, aim: p.has("ax") ? [Number(p.get("ax")), Number(p.get("ay"))] : null }; };

async function sweep(width, height, list) {
  const page = await open("?h=15", width, height);
  for (const h of list) {
    await page.evaluate((v) => { const i = document.querySelector("#hcp input"); i.value = v; i.dispatchEvent(new Event("change")); }, h);
    for (const pin of ["left", "center", "sunday"]) for (const wind of [0, 1]) {
      await page.evaluate((p, w) => { document.querySelector(`[data-pin=${p}]`).click(); document.querySelector(`[data-wind="${w}"]`).click(); }, pin, wind);
      for (const aim of ["best", "flag"]) {
        await page.evaluate((a) => document.querySelector(`[data-aim=${a}]`).click(), aim);
        const got = await page.evaluate(look);
        compare(`handicap ${h}, ${pin}, wind ${wind}, ${aim}, ${width} wide`, got, { h, pin, wind, aim: aim === "best" ? null : [grids.pins[pin].x, grids.pins[pin].y] });
      }
    }
  }
  await page.close();
}
async function corners(width, height) {
  for (const pin of ["left", "center", "sunday"]) for (const [i, j] of [[0, 0], [0, 1], [1, 0], [1, 1]]) {
    const { x, y } = hole.limits(pin);
    const q = `?h=20&p=${pin}&w=1&ax=${x[i]}&ay=${y[j]}`;
    const page = await open(q, width, height);
    compare(`${q}, ${width} wide`, await page.evaluate(look), stateOf(q));
    await page.close();
  }
}
async function hands() {
  const page = await open("?h=15", 390, 844);
  const step = async (name, act, test) => { await act(); await new Promise((r) => setTimeout(r, 60)); const got = await page.evaluate(look); const S = stateOf(got.address); if (!test(S.aim)) problems.push(`${name} left the aim at ${S.aim}`); compare(name, got, S); };
  const start = await page.evaluate(() => { document.getElementById("green").scrollIntoView({ block: "center" }); const r = document.querySelector(".aim-handle").getBoundingClientRect(); return [r.x + 26, r.y + 26]; });
  await step("a drag", async () => { await page.mouse.move(...start); await page.mouse.down(); for (let i = 1; i <= 8; i++) await page.mouse.move(start[0] + i * 4, start[1] - i * 4); await page.mouse.up(); }, (a) => a && a[0] > 5 && a[1] > 155);
  await step("the down arrow", async () => { await page.focus(".aim-handle"); await page.keyboard.press("ArrowDown"); }, (a) => a && a[1] > 153);
  await step("the carry slider", () => page.evaluate(() => { const i = document.getElementById("carry"); i.value = 170; i.dispatchEvent(new Event("input")); }), (a) => a && a[1] === 170);
  await step("a typed side", () => page.evaluate(() => { const i = document.getElementById("side"); i.value = "-12"; i.dispatchEvent(new Event("input")); }), (a) => a && a[0] === -3);
  await page.close();
}
const all = Array.from({ length: 31 }, (_, h) => h);
await Promise.all([hands(), sweep(1440, 900, all.slice(0, 16)), sweep(390, 844, all.slice(16)), sweep(320, 800, [0, 20, 30]), sweep(820, 1100, [15, 30]), sweep(844, 390, [15, 30]), corners(1440, 900), corners(390, 844), corners(844, 390)]);
await browser.close();
server.close();
server.closeAllConnections();
for (const p of problems.slice(0, 30)) console.log(p);
console.log(`Augusta aim tool: ${states} states, ${problems.length} problems, dots within ${(worst * 100).toFixed(1)} points of the tables`);
process.exit(problems.length ? 1 : 0);
