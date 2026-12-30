// Opens the make-putt tool in Chrome and sets every handicap with every length its control allows.
//
//   node scripts/design/make-putt-check.mjs
//
// Feet and meters, at 390 and 1440 wide, plus one pass at 320, 640 and 820. It fails if a number differs from
// makeputt.js, if the page shows a code value or a blank, or if a tile is clipped, touches another tile or
// covers the flag or the ball. It also opens each kind of old link. Takes about a minute on 4 cores.

import { readFileSync } from "node:fs";
import http from "node:http";
import { availableParallelism } from "node:os";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";
import { make } from "../../site/make-putt/makeputt.js";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "../../site");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };
const FT_M = 0.3048;
const MODEL = {}; // "h|ft" -> what the page must print
const LENGTHS = {
  ft: Array.from({ length: 39 }, (_, i) => 2 + i).concat([2.5, 5.5, 7.9, 8.2, 13.9, 14.1, 20.9, 21.1, 39.5]).map((v) => ({ v, ft: v })),
  m: Array.from({ length: 117 }, (_, i) => (6 + i) / 10).map((v) => ({ v, ft: Math.min(40, Math.max(2, Number((v / FT_M).toFixed(6)))) })),
};
const pct = (x) => `${Math.floor(x + 0.5 + 1e-9)}%`;
for (const { ft } of [...LENGTHS.ft, ...LENGTHS.m]) for (let h = 0; h <= 30; h++) {
  const m = make(ft, h);
  MODEL[`${h}|${ft}`] = { mine: m.hcp_pct === null ? null : pct(m.hcp_pct), tour: pct(m.tour_pct) };
}
const RINGS = {};
for (const at of [3, 5, 8, 10, 15, 20, 30]) for (let h = 0; h <= 30; h++) { const p = make(at, h).hcp_pct; RINGS[`${h}|${at} ft`] = p === null ? null : pct(p); }
for (const at of [1, 1.5, 2.5, 3, 4.5, 6, 9]) for (let h = 0; h <= 30; h++) { const p = make(at / FT_M, h).hcp_pct; RINGS[`${h}|${at} m`] = p === null ? null : pct(p); }

// Runs in the page: sets each state, reads the page in the same turn, and returns the faults.
function sweep({ handicaps, lengths, model, rings, unit }) {
  const faults = [];
  const type = (id, v) => { const i = document.querySelector(`#${id} input`); i.value = v; i.dispatchEvent(new Event("change")); };
  const box = (el) => el.getBoundingClientRect();
  const hits = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
  let states = 0;
  for (const h of handicaps) {
    type("hcp", h);
    for (const { v, ft } of lengths) {
      type("length", v);
      states++;
      const want = model[`${h}|${ft}`];
      const say = (what) => faults.push(`handicap ${h}, ${v} ${unit}: ${what}`);
      const answer = document.getElementById("answer");
      const big = answer.querySelector(".tile")?.textContent ?? null;
      if (big !== want.mine) say(`the big tile shows ${big}, the model says ${want.mine}`);
      const tour = want.mine ? answer.querySelector(".facts b")?.textContent === want.tour : answer.textContent.includes(`Tour pros make about ${want.tour}`);
      if (!tour) say(`the Tour number is not ${want.tour}`);
      if (Boolean(want.mine) === answer.textContent.includes("No number for you")) say("the no-number sentence is wrong");
      if (want.mine && h > 20 && !answer.textContent.includes("Arccos stops at a 20 handicap")) say("no word about the estimate past 20");
      const row = document.querySelector("#ladder-table tr.is-on");
      if (row.children[1].textContent !== (want.mine ?? "No data") || row.children[2].textContent !== want.tour) say(`the table says ${row.textContent}`);
      if (new URLSearchParams(location.search).get("h") !== String(h) || Math.abs(new URLSearchParams(location.search).get("d") - ft) > 1e-5) say(`the address is ${location.search}`);

      const svg = document.querySelector("#green svg");
      const tiles = [...svg.querySelectorAll(".tiles > g")];
      const boxes = tiles.map(box);
      const frame = box(svg), flag = box(svg.querySelector(".flag")), ball = box(svg.querySelector(".ball"));
      tiles.forEach((t, i) => {
        const a = boxes[i];
        if (boxes.slice(i + 1).some((b) => hits(a, b))) say("two tiles touch");
        if (hits(a, flag)) say("a tile covers the flag");
        if (hits(a, ball)) say("a tile covers the ball");
        if (a.left < frame.left - 1 || a.right > frame.right + 1 || a.top < frame.top - 1 || a.bottom > frame.bottom + 1) say("a tile leaves the picture");
        const texts = [...t.querySelectorAll("text")].map(box);
        if (texts.some((r) => r.left < a.left || r.right > a.right || r.bottom > a.bottom + 1)) say("text leaves its tile");
        const label = t.lastChild.textContent, value = t.querySelector(".digits")?.textContent ?? null;
        if (i < tiles.length - 1 && value !== rings[`${h}|${label}`]) say(`the ${label} ring shows ${value}, the model says ${rings[`${h}|${label}`]}`);
        if (i === tiles.length - 1 && want.mine && value !== want.mine) say(`the red tile shows ${value}`);
      });
      const surface = box(svg.querySelector(".surface"));
      if (boxes.some((b) => hits(b, surface))) say("a tile covers the green");
      const chart = document.querySelector("#chart svg");
      if (chart) {
        const names = [...chart.querySelectorAll(".names text")].map((t) => t.getBBox());
        const inside = (b, x, y, m = 0) => x > b.x - m && x < b.x + b.width + m && y > b.y + 3 - m && y < b.y + b.height - 3 + m;
        const points = [...chart.querySelectorAll(".line")].flatMap((l) => [...l.getAttribute("d").matchAll(/([\d.]+) ([\d.]+)/g)].map((p) => [Number(p[1]), Number(p[2])]));
        const mark = Number(/M([\d.]+)/.exec(chart.querySelector(".mark").getAttribute("d"))[1]);
        for (const b of names) {
          if (points.some(([x, y]) => inside(b, x, y))) say("a chart name covers a line");
          if (mark > b.x && mark < b.x + b.width) say("a chart name covers the marker");
          if ([...chart.querySelectorAll(".step-line")].some((s) => { const r = s.getBBox(); return r.x < b.x + b.width && r.x + r.width > b.x && r.y + 4 > b.y + 3 && r.y - 4 < b.y + b.height - 3; })) say("a chart name covers a step");
          if (b.x + b.width > chart.viewBox.baseVal.width) say("a chart name leaves the chart");
        }
      }
      if (box(svg.querySelector(".ball")).right > frame.right + 1) say("the ball leaves the picture");
      if (document.documentElement.scrollWidth > innerWidth) say("scrolls sideways");
      const text = document.getElementById("main").textContent + svg.getAttribute("aria-label");
      const junk = /NaN|undefined|null|Infinity|\ba (8|11|18) handicap|\ban (?!8 |11 |18 )\d+ handicap/.exec(text);
      if (junk) say(`"${junk[0]}" is on the page`);
      if ([...document.querySelectorAll("#main td, #main .tile:not(input)")].some((e) => !e.textContent.trim())) say("a blank number");
    }
  }
  return { faults, states };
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
  await page.goto(`http://127.0.0.1:${server.address().port}/make-putt/${query}`, { waitUntil: "networkidle0" });
  await page.evaluate(() => document.fonts.ready);
  return page;
}

async function run(width, unit, handicaps, curve = false) {
  const page = await open(width, unit === "m" ? "?m=1" : "");
  if (curve) {
    await page.evaluate(() => { document.getElementById("curve").open = true; });
    await page.waitForSelector("#chart svg");
  }
  const seen = await page.evaluate(sweep, { handicaps, lengths: LENGTHS[unit], model: MODEL, rings: RINGS, unit });
  states += seen.states;
  problems.push(...seen.faults.map((f) => `${width} wide, ${f}`));
  await page.close();
}

// Old links: what they set, and whether the answer shows.
const LINKS = [
  ["", { big: "23%" }], ["?h=20", { big: "21%" }], ["?d=8&h=15&v=1", { big: "23%" }],
  ["?d=8&h=15", { big: "?", open: true, address: "?d=8&h=15" }], ["?d=8&h=20&m=1", { big: "?", length: "2.4", open: true }],
  ["?d=8&h=15&g=60", { big: "23%", says: "37 points high", open: true, address: "?d=8&h=15&v=1" }],
  ["?d=20&h=15&g=20", { big: undefined, says: "no number for a 15 handicap", open: true }],
  ["?d=7.25&h=20&m=1&v=1", { big: "23%", length: "2.2" }], ["?d=8&h=35&v=1", { big: "17%", note: "asked for a 35 handicap" }],
  ["?d=abc&h=wood&v=1", { big: "23%" }], ["?d=8&h=15&v=1#sources", { big: "23%", fold: "sources" }],
];
const links = LINKS.map(([q, want]) => async () => {
  const page = await open(390, q);
  const got = await page.evaluate(() => ({ big: document.querySelector("#answer .tile")?.textContent, text: document.getElementById("answer").textContent, open: document.getElementById("guess").open, length: document.querySelector("#length input").value, address: location.search, note: document.getElementById("too-high").textContent, folds: [...document.querySelectorAll("details[open]")].map((d) => d.id) }));
  states++;
  const say = (what) => problems.push(`link ${q || "with nothing set"}: ${what}, got ${JSON.stringify(got)}`);
  if (got.big !== want.big) say(`the big tile should be ${want.big}`);
  if (want.says && !got.text.includes(want.says)) say(`should say "${want.says}"`);
  if (Boolean(want.open) !== got.open) say("the guess fold is wrong");
  if (want.length && got.length !== want.length) say(`the length should be ${want.length}`);
  if (want.address && got.address !== want.address) say(`the address should be ${want.address}`);
  if (want.note && !got.note.includes(want.note)) say("no word about the handicap");
  if (want.fold && !got.folds.includes(want.fold)) say("the fold is closed");
  if (got.big === "?" && /\d+%/.test(await page.evaluate(() => [...document.querySelectorAll("#green .digits")].map((t) => t.textContent).join()))) say("the picture gives the answer away");
  await page.close();
});

const third = [0, 1, 2].map((k) => Array.from({ length: 31 }, (_, h) => h).filter((h) => h % 3 === k));
const jobs = [
  ...[390, 1440].flatMap((w) => ["ft", "m"].flatMap((u) => third.map((hs) => () => run(w, u, hs)))),
  ...[320, 640, 820].flatMap((w) => ["ft", "m"].map((u) => () => run(w, u, [0, 30], true))),
  ...[390, 1440].map((w) => () => run(w, "ft", [0, 8, 15, 20, 30], true)),
  ...links,
];
// Half as many pages as cores. With all of them open at once on 4 cores, a page timed out before it loaded.
const workers = Math.max(2, Math.floor(availableParallelism() / 2));
await Promise.all(Array.from({ length: workers }, async () => { while (jobs.length) await jobs.shift()(); }));
await browser.close();
server.close();
server.closeAllConnections();
for (const p of problems.slice(0, 30)) console.log(p);
console.log(`make-putt tool: ${states} states, ${problems.length} problems`);
process.exit(problems.length ? 1 : 0);
