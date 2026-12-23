// Shared by the checks of tools that keep every input in the address. sweepPage() opens the page once per width and
// types each case into the exact-number boxes, then reads the answer and the picture in the same turn.
//   case  = { url, id, want: { big, h2: text or null, facts: [text], tags: [text] } }
//   boxes = { address key: input id }. Keys without a box are pressed as buttons.
//   links = [[old query, the query the page must write back]]

import { readFileSync } from "node:fs";
import http from "node:http";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "../../site");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };

// Runs in the page.
function sweep({ cases, boxes }) {
  const faults = [];
  const box = (el) => el.getBoundingClientRect();
  const hits = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
  const press = (sel) => { const b = document.querySelector(sel); if (b.getAttribute("aria-pressed") !== "true") b.click(); };
  let slowest = 0;
  for (const c of cases) {
    const q = new URLSearchParams(c.url);
    const say = (what) => faults.push(`${c.id}: ${what}`);
    // Buttons first in feet, then the boxes, then meters: a box holds the reader's unit.
    const metric = q.get("m") === "1";
    if (document.querySelector("#units")) press(`#units [data-unit="${metric ? "m" : "ft"}"]`);
    if (document.querySelector("#dist-units")) press('#dist-units [data-unit="ft"]');
    if (document.querySelector("#speed-units")) press(`#speed-units [data-unit="${q.get("mph") === "1" ? "mph" : "ms"}"]`);
    if (q.has("v")) press(`#speed [data-speed="${q.get("v")}"]`);
    if (q.has("c")) document.querySelector(`#spreads [data-spread="${q.get("c")}"]`).click();
    const defaults = { s: 10, d: 10, p: 0, r: 17, o: 0, f: 0 };
    const began = performance.now();
    let typed = 0;
    for (const [k, id] of Object.entries(boxes)) {
      if (!q.has(k) && !(k in defaults)) continue;
      const i = document.getElementById(id);
      i.value = q.get(k) ?? defaults[k];
      i.dispatchEvent(new Event("input", { bubbles: true }));
      typed++;
    }
    slowest = Math.max(slowest, (performance.now() - began) / typed);
    if (metric && document.querySelector("#dist-units")) {
      press('#dist-units [data-unit="m"]');
      press(`#speed-units [data-unit="${q.get("mph") === "1" ? "mph" : "ms"}"]`);
    }

    const a = document.getElementById("answer");
    const big = a.querySelector(".tile").textContent;
    if (big !== c.want.big) say(`the big tile shows ${big}, the model says ${c.want.big}`);
    const h2 = a.querySelector("h2")?.textContent ?? null;
    if (h2 !== c.want.h2) say(`the heading says ${h2}, not ${c.want.h2}`);
    const facts = [...a.querySelectorAll(".facts b")].map((b) => b.textContent);
    if (facts.join("|") !== c.want.facts.join("|")) say(`the white tiles show ${facts}, the model says ${c.want.facts}`);
    const svg = document.querySelector("#main [data-card] .picture svg");
    const tags = [...svg.querySelectorAll(".tag")], frame = box(svg), boxesAt = tags.map((t) => box(t.children[1])) /* the white plate: a text box reaches above its letters */;
    const values = tags.map((t) => t.querySelector(".digits").textContent);
    for (const t of c.want.tags ?? []) if (!values.includes(t)) say(`the picture has no tile that says ${t}, only ${values}`);
    const outer = svg.parentElement.getBoundingClientRect();
    tags.forEach((t, i) => {
      const b = boxesAt[i];
      if (boxesAt.slice(i + 1).some((o) => hits(b, o))) say("two tiles touch");
      if (b.left < outer.left - 1 || b.right > outer.right + 1 || b.top < frame.top - 1 || b.bottom > frame.bottom + 1) say(`the tile ${t.textContent} leaves the picture (${[b.left - outer.left, outer.right - b.right, b.top - frame.top, frame.bottom - b.bottom].map((x) => x.toFixed(1))})`);
      if ([...t.querySelectorAll("text")].map(box).some((r) => r.left < b.left || r.right > b.right)) say(`the words leave the tile ${t.textContent}`);
    });
    for (const e of svg.querySelectorAll("svg > text")) {
      const b = box(e);
      if (boxesAt.some((o) => hits(b, o))) say(`a tile covers "${e.textContent}"`);
      if (b.left < outer.left - 1 || b.right > outer.right + 1 || b.bottom > frame.bottom + 1) say(`"${e.textContent}" leaves the picture`);
    }
    const labels = [...document.querySelectorAll(".dial")].filter((d) => d.scrollWidth > d.clientWidth + 1);
    if (labels.length) say("a slider's words run past its column");
    if (document.documentElement.scrollWidth > innerWidth) say("scrolls sideways");
    const junk = /NaN|undefined|null|Infinity|-0\b/.exec(document.getElementById("main").textContent + svg.getAttribute("aria-label"));
    if (junk) say(`"${junk[0]}" is on the page`);
    if ([...document.querySelectorAll("#main .tile, #main .facts b")].some((e) => !e.textContent.trim())) say("a blank number");
  }
  return { faults, slowest };
}

export async function sweepPage({ slug, cases, widths, boxes, links }) {
  const server = http.createServer((req, res) => {
    const file = join(SITE, new URL(req.url, "http://x").pathname.replace(/\/$/, "/index.html"));
    try { const body = readFileSync(file); res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" }).end(body); } catch { res.writeHead(404).end(); }
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true, args: process.getuid?.() === 0 ? ["--no-sandbox"] : [] });
  const problems = [];
  let states = 0, slowest = 0;
  const open = async (width, query) => {
    const page = await (await browser.createBrowserContext()).newPage();
    page.on("pageerror", (e) => problems.push(`${width} wide: ${e.message}`));
    await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
    await page.setViewport({ width, height: 900 });
    await page.goto(`http://127.0.0.1:${server.address().port}/${slug}/${query ? `?${query}` : ""}`, { waitUntil: "networkidle0" });
    await page.evaluate(() => document.fonts.ready);
    return page;
  };
  await Promise.all(widths.map(async (width) => {
    const page = await open(width, "");
    for (let i = 0; i < cases.length; i += 40) { // small batches: Chrome limits how often a page may rewrite its address
      const seen = await page.evaluate(sweep, { cases: cases.slice(i, i + 40), boxes });
      problems.push(...seen.faults.map((f) => `${width} wide, ${f}`));
      slowest = Math.max(slowest, seen.slowest);
    }
    states += cases.length;
  }));
  for (const [from, to] of links) {
    const page = await open(390, from);
    const got = await page.evaluate(() => location.search.slice(1));
    if (got !== to) problems.push(`the link ?${from} opened as ?${got}, not ?${to}`);
    states++;
  }
  await browser.close();
  server.close();
  server.closeAllConnections();
  for (const p of problems.slice(0, 25)) console.log(p);
  console.log(`${slug}: ${states} states, ${problems.length} problems, slowest redraw ${slowest.toFixed(0)} ms`);
  process.exit(problems.length ? 1 : 0);
}
