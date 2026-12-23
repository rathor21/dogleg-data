// Opens the ball flight lab in Chrome and moves its own controls through a grid of swings.
//
//   node scripts/design/lab-check.mjs
//
// It fails if a shot name, a red tile, a white tile or a number in the table differs from flight.js (the four
// sliders on the first screen each move through their range), if an old link shows another shot
// than the page at commit 11aef7c did, if the words in the HTML are not the first shot, or if a picture has
// a tile that leaves it, touches another tile or sits on a path or a dashed line. The map is checked on a
// laptop and a phone, then the range, the big screen and Compare at more widths, where no leader line may cross
// the other shot. The nine-window recipes that recipes.js solves must match windows.json. Takes about half a minute.

import { execSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";
import { createRecipes } from "../../site/ball-flight/recipes.js";
import { createModel } from "../../site/ball-flight/flight.js";
import { createStore } from "../../site/ball-flight/state.js";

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

/** The red tiles and the white tiles for a shot, as they should read. */
function tiles(s, sign) {
  if (!s.classification) return { red: "0 yards in the air", facts: "" };
  const [curve, off] = ["curve_yd", "side_yd"].map((m) => sign * model.metricValue(m, s));
  const yd = (v) => (Math.abs(v) < 0.95 ? Math.abs(v).toFixed(1) : String(Math.round(Math.abs(v))));
  const count = (v, rest) => `${yd(v)} yard${yd(v) === "1" ? "" : "s"} ${rest}`;
  const way = (v) => (v > 0 ? "right" : "left");
  const second = s.classification.shape !== "straight" && Math.abs(curve) >= 0.05 ? count(curve, `of curve ${way(curve)}`)
    : Math.abs(off) < model.data.model.classify.on_line_yd ? "On line within a yard of the target" : count(off, `${way(off)} of the target`);
  const f = s.flight;
  return { red: `${count(f.carry, "of carry")} | ${second}`, facts: `${Math.round(f.maxHeight * 3)} feet high | ${model.metricValue("launch_deg", s).toFixed(1)}\u00b0 launch angle | ${Math.round(model.metricValue("spin_rpm", s)).toLocaleString("en-US")} rpm of spin` };
}

// Runs in the page: the tiles that show, in the same form.
const readTiles = `(() => {
  const read = (sel) => [...document.querySelectorAll(sel)].filter((e) => !e.hidden && !e.parentElement.hidden).map((e) => [...e.children].map((c) => c.textContent).join(" ")).join(" | ");
  return { red: read(".pair > div"), facts: read("#facts > li") };
})()`;

/** What the page should say, from flight.js alone. */
function truth({ club, player, hand, path, face }) {
  const sign = hand === "l" ? -1 : 1;
  const d = model.idealDelivery(club, player);
  for (const k of ["clubSpeed", "dynLoft"]) d[k] = Math.round(d[k] * 1000) / 1000; // the page keeps a swing to three decimals
  const s = model.shot(model.clampToDomain({ ...d, club, path: sign * path, face: sign * face, lie: 0, strikeToe: 0, strikeUp: 0 }));
  const side = (v) => { const n = Math.abs(v).toFixed(1); return `${n} yd${Number(n) === 0 ? "" : v > 0 ? " right" : " left"}`; };
  const [curve, off] = ["curve_yd", "side_yd"].map((m) => sign * model.metricValue(m, s));
  return { ...tiles(s, sign), name: s.classification?.name ?? "No carry", curve: side(curve), finish: side(off).replace(/^0\.0 yd$/, "0.0 yd on line"), carry: `${Math.round(s.flight.carry)} yd`, off };
}

// Runs in the page: puts a swing in by the page's own controls and reads what it says.
function sweep(paths, faces, read) {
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
    const along = (l) => Array.from({ length: 60 }, (_, i) => l.getPointAtLength((l.getTotalLength() * i) / 59));
    const dashes = [...svg.querySelectorAll("[data-line]")].flatMap(along);
    const zoom = frame.width / svg.viewBox.baseVal.width;
    const on = (a, p) => p.x * zoom + frame.left > a.left && p.x * zoom + frame.left < a.right && p.y * zoom + frame.top > a.top && p.y * zoom + frame.top < a.bottom;
    const dots = line ? Array.from({ length: 60 }, (_, i) => line.getPointAtLength((line.getTotalLength() * i) / 59)) : [];
    const faults = [];
    tiles.forEach((a, i) => {
      if (a.left < frame.left - 1 || a.right > frame.right + 1 || a.top < frame.top - 1 || a.bottom > frame.bottom + 1) faults.push("a tile leaves the map");
      if (tiles.slice(i + 1).some((b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom)) faults.push("two tiles touch");
      if (dots.some((p) => on(a, p))) faults.push("a tile sits on the path");
      if (dashes.some((p) => on(a, p))) faults.push("a tile sits on a dashed line");
    });
    if (dots.some((p) => p.x < 0 || p.x > frame.width || p.y < 0 || p.y > frame.height)) faults.push("the path leaves the map");
    const text = document.querySelector("#main").innerText + svg.getAttribute("aria-label");
    const junk = /NaN|undefined|null|Infinity|(?<![\d.])1 yards|\d[2-9] yard\b|-0\b/.exec(text);
    if (junk) faults.push(`"${junk[0]}" is on the page`);
    out.push({ path, face, faults, name: document.querySelector("#sl-name").textContent, curve: cell("curve_yd"), finish: cell("side_yd"), carry: cell("carry_yd"), tiles: eval(read), said: `${document.querySelector("#big").textContent} ${document.querySelector("#big-unit").textContent}. ${document.querySelector("#sl-finish").textContent}` });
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

async function open(where, width = 1440, script = true, height = 900) {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  page.on("pageerror", (e) => problems.push(`${where}: ${e.message}`));
  await page.setJavaScriptEnabled(script);
  await page.setViewport({ width, height });
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  await page.goto(`http://127.0.0.1:${server.address().port}/${where}`, { waitUntil: "load" });
  if (script) await page.waitForFunction("window.__labReady === true");
  return { page, close: () => context.close() };
}

async function grid(width, club, player, hand) {
  const { page, close } = await open(`ball-flight/tool.html?c=${club}&p=${player}&h=${hand}`, width);
  await page.click("#numbers summary");
  await page.waitForSelector("[data-metric]");
  for (const got of await page.evaluate(sweep, PATHS, FACES, readTiles)) {
    states++;
    const want = truth({ club, player, hand, path: got.path, face: got.face });
    const where = `${width} ${club} ${player} ${hand} path ${got.path} face ${got.face}`;
    for (const k of ["name", "curve", "finish", "carry"]) if (got[k] !== want[k]) problems.push(`${where}: ${k} is "${got[k]}", flight.js says "${want[k]}"`);
    for (const k of ["red", "facts"]) if (got.tiles[k] !== want[k]) problems.push(`${where}: the ${k} tiles say "${got.tiles[k]}", flight.js says "${want[k]}"`);
    if (want.name !== "No carry" && Math.abs(want.off) >= 1.5 && !got.said.includes(want.off > 0 ? "right of" : "left of")) problems.push(`${where}: the wrong side in "${got.said}"`);
    for (const f of got.faults) problems.push(`${where}: ${f}`);
  }
  await close();
}

/** Attack angle and club speed on the first screen, end to end. The store works out the loft that follows. */
async function speedAndAttack(width, club, player, hand) {
  const { page, close } = await open(`ball-flight/tool.html?c=${club}&p=${player}&h=${hand}&pa=-2&f=1`, width);
  const store = createStore(model);
  store.loadFromSearch(`?c=${club}&p=${player}&h=${hand}&pa=-2&f=1`, () => {});
  const seen = new Set();
  for (const key of ["attack", "clubSpeed"]) for (let i = 0; i <= 8; i++) {
    const value = await page.evaluate((id, k) => {
      const el = document.querySelector(id);
      if (el.closest("details") || !el.getClientRects().length) return null;
      el.value = Number(el.min) + ((Number(el.max) - Number(el.min)) * k) / 8;
      el.dispatchEvent(new Event("input", { bubbles: true }));
      return Number(el.value);
    }, `#sl-${key}`, i);
    states++;
    if (value === null) { problems.push(`${width} the ${key} slider is not on the first screen`); break; }
    if (value !== store.state[key]) { store.state[key] = value; store.afterSliderChange(key); }
    const c = store.compute();
    Object.assign(store.state, c.norm);
    const want = tiles(c.s, hand === "l" ? -1 : 1), got = await page.evaluate(readTiles);
    seen.add(got.facts);
    for (const k of ["red", "facts"]) if (got[k] !== want[k]) problems.push(`${width} ${club} ${player} ${hand} ${key} ${value}: the ${k} tiles say "${got[k]}", flight.js says "${want[k]}"`);
  }
  if (seen.size < 10) problems.push(`${width} ${club} ${player}: the white tiles hold still while attack and speed move`);
  await close();
}

// Runs in the page: the pictures alone, in any mode. A tile may cover the faint trace of the shot before. kept puts [path, face] in as shot A first.
function looks(paths, faces, kept) {
  const say = (id, v) => { const el = document.querySelector(id); el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); };
  const swing = (p, f) => { say("#sl-path", p); say("#sl-face", f); };
  if (kept) { swing(...kept); document.querySelector("#pin-btn").click(); }
  const inside = (b, [x, y]) => x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h;
  const out = [];
  for (const path of paths) for (const face of faces) {
    swing(path, face);
    const faults = [];
    let boxes, paths2, lines, W, H, quiet = [], leaders = [];
    if (document.querySelector("#map").hidden) ({ boxes, paths: paths2, lines, W, H, quiet } = window.__labRange());
    else {
      const svg = document.querySelector("#map svg");
      const along = (l) => Array.from({ length: 80 }, (_, i) => { const p = l.getPointAtLength((l.getTotalLength() * i) / 79); return [p.x, p.y]; });
      ({ width: W, height: H } = svg.viewBox.baseVal);
      boxes = [...svg.querySelectorAll("[data-tile]")].map((g) => { const r = g.querySelector("rect").getBBox(); const m = g.transform.baseVal[0].matrix; return { x: m.e, y: m.f, w: r.width, h: r.height }; });
      paths2 = [...svg.querySelectorAll("[data-shot]")].sort((a, b) => a.dataset.shot - b.dataset.shot).map(along);
      lines = [...svg.querySelectorAll("[data-line]")].map(along);
      leaders = [...svg.querySelectorAll("[data-leader]")].map((l) => [Number(l.dataset.leader), along(l)]);
    }
    const [a, b] = paths2;
    const apart = b ? Math.hypot(a.at(-1)[0] - b.at(-1)[0], a.at(-1)[1] - b.at(-1)[1]) : 0;
    boxes.forEach((t, i) => {
      if (t.x < 0 || t.y < 0 || t.x + t.w > W || t.y + t.h > H) faults.push("a tile leaves the picture");
      if (paths2.some((l, n) => !quiet.includes(n) && l.some((p) => inside(t, p)))) faults.push("a tile sits on a path");
      if (lines.some((l) => l.some((p) => inside(t, p)))) faults.push("a tile sits on a dashed line");
      if (boxes.slice(i + 1).some((o) => t.x < o.x + o.w && o.x < t.x + t.w && t.y < o.y + o.h && o.y < t.y + t.h)) faults.push("two tiles touch");
    });
    // Two shots that land on the same spot cannot have clear leader lines.
    if (kept && apart > 20) for (const [shot, l] of leaders) if (l.slice(20).some(([x, y]) => paths2[1 - shot]?.some(([px, py]) => Math.hypot(px - x, py - y) < 4))) faults.push("a leader line crosses the other shot");
    out.push({ path, face, faults });
  }
  return out;
}

async function pictures(query, width, height, { big = false, kept = null, paths = PATHS, faces = FACES } = {}) {
  const { page, close } = await open(`ball-flight/tool.html?${query}`, width, true, height);
  if (big) { await page.click("#present-btn"); await new Promise((r) => setTimeout(r, 400)); }
  await page.waitForFunction(() => !document.querySelector("#map").hidden || window.__labRange()); // the range draws once it has a size
  for (const got of await page.evaluate(looks, paths, faces, kept)) {
    states++;
    for (const f of got.faults) problems.push(`${width}x${height} ${query}${big ? " big screen" : ""}${kept ? ` against ${kept}` : ""} path ${got.path} face ${got.face}: ${f}`);
  }
  await close();
}

/** The solver for other clubs gives back the 7-iron swings in windows.json. */
function recipes() {
  const solved = createRecipes({ ...model, idealDelivery: (club, player) => model.idealDelivery("7i", player), shot: (d) => model.shot({ ...d, club: "7i" }), clampToDomain: (d) => ({ ...model.clampToDomain({ ...d, club: "7i" }), club: "7i" }) });
  for (const [player, set] of Object.entries(model.windows.players)) for (const [key, { delivery: d }] of Object.entries(set)) {
    const got = solved("not 7i", player, key);
    for (const [k, v] of [["path", d.path_deg], ["face", d.face_deg], ["attack", d.attack_deg], ["dynLoft", d.dyn_loft_deg]]) if (Math.abs(got[k] - v) > 0.15) problems.push(`recipe ${player} ${key}: ${k} is ${got[k].toFixed(2)}, windows.json says ${v.toFixed(2)}`);
  }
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
  const ids = ["sl-name", "carry", "carry-unit", "big", "big-unit", "sl-est", "facts", "sl-line", "sl-finish", "source"];
  const read = async (script) => { const t = await open("ball-flight/tool.html", 1440, script); const w = await t.page.evaluate((all) => all.map((i) => document.getElementById(i).textContent), ids); await t.close(); return w; };
  const [html, live] = await Promise.all([read(false), read(true)]);
  html.forEach((w, i) => w !== live[i] && problems.push(`#${ids[i]} in the HTML is "${w}", the page shows "${live[i]}"`));
}

const jobs = [firstWords, ...LINKS.map((q) => () => link(q))];
for (const [i, club] of CLUBS.entries()) for (const player of ["pga", "lpga", "amateur"]) for (const hand of ["r", "l"]) jobs.push(() => grid(hand === "l" || i % 2 ? 390 : 1440, club, player, hand));
for (const [w, ...who] of [[1440, "driver", "amateur", "r"], [390, "driver", "pga", "l"], [768, "7i", "lpga", "r"], [844, "pw", "amateur", "l"], [320, "hybrid", "pga", "r"]]) jobs.push(() => speedAndAttack(w, ...who));
const SOME = [-6, -2, 0, 3, 8], FEW = [-4, 0, 1, 5];
for (const q of ["c=driver&p=amateur", "c=7i&p=pga&h=l", "c=pw&p=lpga"]) {
  for (const [w, h] of [[1920, 1080], [1024, 768]]) for (const v of ["map", "range"]) jobs.push(() => pictures(`${q}&v=${v}`, w, h, { big: true }));
  for (const [w, h] of [[1440, 900], [390, 844], [844, 390], [768, 1024]]) jobs.push(() => pictures(`${q}&v=range`, w, h));
  for (const [w, h] of [[844, 390], [768, 1024], [1024, 768]]) jobs.push(() => pictures(q, w, h));
  for (const [w, h] of [[1440, 900], [390, 844], [768, 1024], [1024, 768]]) for (const kept of [[-4, 0], [3, 1]]) jobs.push(() => pictures(`${q}&m=c`, w, h, { kept, paths: SOME, faces: FEW }));
}
recipes();
await Promise.all(Array.from({ length: 6 }, async () => { while (jobs.length) await jobs.shift()(); }));
await browser.close();
server.close();
rmSync(OLD, { recursive: true });

const kinds = [...new Set(problems)];
console.log(kinds.slice(0, 40).join("\n"));
console.log(`${states} shots checked, ${kinds.length} problems`);
process.exit(kinds.length ? 1 : 0);
