#!/usr/bin/env node
/*
 * LinkedIn carousel for the December 2026 redesign: ten 4:5 pages and carousel.pdf.
 *
 *   node launch/redesign-social/export.mjs [--site <path to site/>] [--before <today-tool-d.jpg>]
 *
 * Tool pages are the live pages with the inputs hidden, so a page shows the question, the answer
 * and the picture. Every number on them comes from the page. site/ is read only.
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? path.resolve(args[i + 1]) : d; };
const SITE = opt("--site", path.join(ROOT, "site"));
const BEFORE = opt("--before", path.join(ROOT, "docs/design/redesign-2026-12/today-tool-d.jpg"));
const OUT = path.join(HERE, "out");
const W = 1080, H = 1350, DPR = 2;

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp" };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (p.endsWith("/")) p += "index.html";
  const f = path.join(SITE, p);
  if (!f.startsWith(SITE) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return res.writeHead(404).end();
  res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const BASE = `http://127.0.0.1:${server.address().port}/`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const data = (buf, type) => `data:image/${type};base64,${Buffer.from(buf).toString("base64")}`;

const browser = await puppeteer.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true });
async function open(url, width, height, dpr) {
  const page = await browser.newPage();
  await page.setViewport({ width, height, deviceScaleFactor: dpr });
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  const r = await page.goto(BASE + url, { waitUntil: "networkidle0" });
  if (!r.ok()) throw new Error(`${url} answered ${r.status()}`);
  await page.evaluate(() => document.fonts.ready);
  await sleep(500);
  return page;
}

/** A tool page: the question, the answer and the picture. The picture takes the height that is left. */
async function tool(file, url, pic, { width = 600, beside = false, brief = false } = {}) {
  const height = width * 1.25;
  const page = await open(url, width, height, (W * DPR) / width);
  const fault = await page.evaluate((pic, height, beside, brief) => {
    const card = document.querySelector("[data-card]");
    const answer = card.querySelector(".answer");
    const svg = document.querySelector(pic);
    if (!answer || !svg) return "no answer or picture";
    const keep = (el) => el === answer || answer.contains(el) || el.contains(answer) || el === svg || svg.contains(el) || el.contains(svg);
    for (const el of card.querySelectorAll("*")) if (!keep(el)) el.style.display = "none";
    for (const el of document.querySelectorAll(".controls, .band.is-green .wrap > :not(h1)")) el.style.display = "none";
    const nav = document.querySelector(".site-nav");
    nav.innerHTML = '<span style="font-weight:600">doglegdata.com</span>';
    document.querySelector("h1").style.cssText = "font-size:62px;margin:0";
    for (const el of card.querySelectorAll("*")) if (el.contains(svg) && el !== svg) { el.style.maxHeight = "none"; el.style.aspectRatio = "auto"; el.style.height = "auto"; }
    svg.style.maxHeight = "none"; svg.style.maxWidth = "none"; svg.style.aspectRatio = "auto";
    svg.style.width = "100%"; svg.style.height = "10px";
    card.style.minHeight = "0";
    for (const el of document.querySelectorAll("section, footer, .answers")) if (el !== card && !el.matches(".is-top")) el.style.display = "none";
    if (brief) { const b = svg.getBBox(); svg.setAttribute("viewBox", `${b.x - 4} ${b.y - 4} ${b.width + 8} ${b.height + 8}`); }
    if (brief) for (const p of answer.querySelectorAll("p:not(.unit):not(.source)")) p.style.display = "none";
    if (beside) {
      let row = svg.parentElement;
      while (!row.contains(answer)) row = row.parentElement;
      row.style.cssText = "display:grid;grid-template-columns:230px 1fr;gap:14px;align-items:start";
      const facts = answer.querySelector(".facts");
      facts.style.cssText = "display:grid;grid-template-columns:1fr;gap:8px";
      answer.style.cssText = "display:block";
      for (const el of answer.children) el.style.marginBottom = "10px";
      answer.querySelector(".tile").style.fontSize = "92px";
      for (const li of facts.children) li.style.padding = "7px 12px";
      card.style.paddingTop = "24px";
    }
    svg.style.height = `${height - 22 - svg.getBoundingClientRect().top - scrollY}px`;
    document.body.style.overflow = "hidden";
    document.body.style.height = `${height}px`;
    document.body.style.background = getComputedStyle(card).backgroundColor;
    return null;
  }, pic, height, beside, brief);
  if (fault) throw new Error(`${url}: ${fault}`);
  await sleep(200);
  await page.screenshot({ path: path.join(OUT, file) });
  await page.close();
}

/** A designed page, drawn with the site's own stylesheet. */
async function designed(file, html, css) {
  const page = await open("404.html", W, H, DPR);
  await page.evaluate((html, css) => {
    const logo = document.querySelector(".logo svg").outerHTML;
    document.body.innerHTML = html.replaceAll("{logo}", logo);
    const s = document.createElement("style"); s.textContent = css; document.head.append(s);
  }, html, `body{width:${W}px;height:${H}px;overflow:hidden;position:relative}.mark{display:flex;align-items:center;gap:18px;font:400 60px/.95 var(--display)}.mark svg{width:58px;height:58px}` + css);
  await page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode())]));
  await sleep(300);
  await page.screenshot({ path: path.join(OUT, file) });
  await page.close();
}

const cover = () => designed("01_cover.png", `
  <div class="mark">{logo}Dogleg Data</div>
  <h1>The new Dogleg Data is live</h1>
  <div class="frame"><div class="row"><b>22</b><span>free golf tools</span></div><div class="row red"><b>0 to 30</b><span>every handicap</span></div><div class="row"><b>4</b><span>research articles</span></div></div>
  <div class="foot"><p>Golf numbers for your handicap</p><img src="/assets/brand/mascot-run.png" alt=""></div>`,
  `body{background:var(--g);color:#fff;padding:64px 64px 0}
   h1{font-size:216px;line-height:.88;margin:44px 0 48px}
   .frame{background:var(--gd);border:16px solid var(--tile);border-radius:10px;padding:12px;display:grid;gap:10px}
   .row{display:grid;grid-template-columns:330px 1fr;gap:10px;font:400 104px/1 var(--display);color:var(--ink);white-space:nowrap}
   .row>*{background:var(--tile);border-radius:4px;padding:17px 28px 13px}.row b{font-weight:400;text-align:center;color:var(--red)}
   .row.red>*{background:var(--red);color:#fff}
   .foot{position:absolute;left:0;right:0;bottom:0;height:170px;background:var(--pink);color:var(--ink);display:flex;align-items:center;justify-content:space-between;padding:0 64px}
   .foot p{font:400 64px/1 var(--display)}.foot img{width:240px;clip-path:polygon(0 0,100% 0,100% 100%,19.4% 100%,19.4% 84%,0 84%)}`); // the mascot file has part of a second drawing in its bottom left corner

/** How the agents build a tool. The steps come from docs/agents/org/; tools 005 to 022 are the 18. */
const factory = () => designed("02_factory.png", `
  <h2>The analytics factory</h2>
  <p class="sub">AI agents built 18 of the 22 tools, each in five steps.</p>
  <div class="frame">${[
    ["Pick", "Agents rank ideas by what golfers search for"],
    ["Test", "The evaluator writes the evals and hides a holdout set"],
    ["Build", "A crew of five agents researches, codes and writes"],
    ["Judge", "The evals and the holdout decide what ships"],
    ["Ship", "Four hours later, a live check keeps it or reverts it"],
  ].map(([a, b]) => `<div class="row${a === "Judge" ? " red" : ""}"><b>${a}</b><span>${b}</span></div>`).join("")}</div>
  <div class="foot"><p>More to come in January</p><p>doglegdata.com</p></div>`,
  `body{background:var(--g);color:#fff;padding:60px 64px 0}
   h2{font-size:150px;line-height:.9;margin:0 0 20px;color:#fff;white-space:nowrap}.sub{font:600 33px/1.3 var(--text);margin:0 0 34px}
   .frame{background:var(--gd);border:16px solid var(--tile);border-radius:10px;padding:12px;display:grid;gap:10px}
   .row{display:grid;grid-template-columns:240px 1fr;gap:10px;color:var(--ink);height:152px}
   .row>*{background:var(--tile);border-radius:4px;display:flex;align-items:center}
   .row b{font:400 92px/1 var(--display);justify-content:center;color:var(--red)}.row span{font:600 35px/1.25 var(--text);padding:0 28px}
   .row.red>*{background:var(--red);color:#fff}
   .foot{position:absolute;left:0;right:0;bottom:0;height:140px;background:var(--pink);color:var(--ink);display:flex;align-items:center;justify-content:space-between;padding:0 64px}
   .foot p{font:400 58px/1 var(--display)}`);

async function beforeAfter() {
  const page = await open("strokes-benchmark/?h=18&t=13", 1240, 700, 2);
  const after = data(await page.screenshot(), "png");
  await page.close();
  await designed("03_before_after.png", `
    <h2>Before</h2><div class="shot"><img src="${data(fs.readFileSync(BEFORE), "jpeg")}" alt=""></div>
    <h2>After</h2><div class="shot"><img src="${after}" alt=""></div>`,
    `body{background:var(--pink);padding:36px 60px}h2{font-size:84px;margin:0 0 14px}
     .shot{height:530px;overflow:hidden;border-radius:8px;box-shadow:0 6px 0 #0003;margin-bottom:28px;background:#fff}.shot img{width:960px;max-width:none}`);
}

async function home() {
  const page = await open("?h=15", 540, 675, 4);
  await page.evaluate(() => { document.querySelector(".site-nav").innerHTML = '<span style="font-weight:600">doglegdata.com</span>'; });
  await page.screenshot({ path: path.join(OUT, "04_home.png") });
  await page.close();
}

async function questions() {
  const page = await open("tools/", 1080, 1350, 1);
  const qs = await page.evaluate(() => [...document.querySelectorAll("main h3")].map((h) => h.textContent.trim()));
  await page.close();
  if (qs.length !== 22) throw new Error(`tools page lists ${qs.length} questions, expected 22`);
  await designed("10_questions.png", `<h2>22 questions golfers ask</h2><ul>${qs.map((q) => `<li>${q}</li>`).join("")}</ul>
    <div class="foot"><div class="mark">{logo}doglegdata.com</div><p>Free. No sign-up.</p></div>`,
    `body{background:var(--g);color:#fff;padding:50px 60px}h2{font-size:118px;margin-bottom:26px}
     ul{columns:2;column-gap:14px}li{break-inside:avoid;background:var(--tile);color:var(--ink);border-radius:4px;font:400 34px/1.02 var(--display);height:84px;margin-bottom:8px;padding:0 18px;display:flex;align-items:center}
     .foot{position:absolute;left:0;right:0;bottom:0;height:120px;background:var(--gd);display:flex;align-items:center;justify-content:space-between;padding:0 60px}.foot p{font:800 30px var(--text)}`);
}

fs.mkdirSync(OUT, { recursive: true });
try {
  await Promise.all([
    cover(), factory(), beforeAfter(), home(), questions(),
    tool("05_strokes.png", "strokes-benchmark/?h=15&t=10", "#hole svg", { beside: true }),
    tool("06_putts.png", "make-putt/", "#green svg", { beside: true }),
    tool("07_ball_flight.png", "ball-flight/tool.html", "[data-card] figure svg, [data-card] .picture svg"),
    tool("08_augusta.png", "augusta-12/tool.html", "[data-card] figure svg, [data-card] .picture svg"),
    tool("09_uphill.png", "uphill-yardage/", "[data-card] figure svg, [data-card] .picture svg", { brief: true }),
  ]);
  const files = fs.readdirSync(OUT).filter((f) => /^\d\d_.*\.png$/.test(f)).sort();
  if (files.length !== 10) throw new Error(`expected 10 pages, found ${files.length}`);
  const pdf = await browser.newPage();
  await pdf.setContent(`<style>@page{size:${W}px ${H}px;margin:0}body{margin:0}img{display:block;width:${W}px;height:${H}px;break-after:page}img:last-child{break-after:auto}</style>` + files.map((f) => `<img src="${data(fs.readFileSync(path.join(OUT, f)), "png")}">`).join(""), { waitUntil: "load" });
  await pdf.pdf({ path: path.join(OUT, "carousel.pdf"), width: `${W}px`, height: `${H}px`, printBackground: true });
  console.log(files.join("\n") + "\ncarousel.pdf");
} finally {
  await browser.close();
  server.close();
}
