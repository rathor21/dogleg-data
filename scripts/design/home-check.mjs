// Opens the home page in Chrome and sets every handicap from 0 to 30, with the buttons and by typing.
// Run it with: node scripts/design/home-defaults.mjs --check
// It fails if a number differs from the models, is blank, or if a tile or board cell clips its
// number or breaks it onto two lines.

import { readFileSync } from "node:fs";
import http from "node:http";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";
import { DATA, createHome } from "../../site/assets/js/home.js";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "../../site");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };

// Runs in the page.
function look() {
  const words = (el) => el.innerText.replace(/\s+/g, " ").trim();
  const cells = [...document.querySelectorAll(`#board tbody th, #board td, #averages .tile, #hcp input${innerWidth >= 360 ? ", #board thead th" : ""}`)];
  const misfits = cells.filter((el) => {
    if (el.scrollWidth > el.clientWidth + 1) return true;
    if (!el.firstChild) return false;
    const line = document.createRange();
    line.selectNodeContents(el.firstChild);
    return new Set([...line.getClientRects()].map((r) => Math.round(r.top))).size > 1;
  });
  return {
    field: document.querySelector("#hcp input").value,
    title: document.getElementById("avg-h").textContent,
    rows: [...document.querySelectorAll("#board tbody tr")].map((tr) => [...tr.cells].map((c) => c.firstChild.textContent)),
    averages: [...document.querySelectorAll("#averages li")].map((li) => [...li.children].map(words)),
    link: document.getElementById("hole-link").getAttribute("href"),
    junk: /NaN|undefined|null|Infinity/.exec(document.body.innerText)?.[0],
    misfits: misfits.map((el) => words(el) || el.value),
    wide: document.documentElement.scrollWidth > document.documentElement.clientWidth,
  };
}

export async function checkHome() {
  const json = (p) => JSON.parse(readFileSync(join(SITE, p), "utf8"));
  const homeParts = createHome({ bench: json(DATA.bench), gapping: json(DATA.gapping) });
  const server = http.createServer((req, res) => {
    const file = join(SITE, new URL(req.url, "http://x").pathname.replace(/\/$/, "/index.html"));
    try {
      const body = readFileSync(file);
      res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" }).end(body);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true, args: process.getuid?.() === 0 ? ["--no-sandbox"] : [] });
  const problems = [];

  for (const width of [320, 360, 390, 820, 1440]) {
    const page = await (await browser.createBrowserContext()).newPage();
    page.on("pageerror", (e) => problems.push(`${width} wide: ${e.message}`));
    await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
    await page.setViewport({ width, height: 900 });
    await page.goto(`http://127.0.0.1:${server.address().port}/`, { waitUntil: "networkidle0" });
    await page.evaluate(() => document.fonts.ready);

    const verify = async (h, how) => {
      const say = (what) => problems.push(`${width} wide, ${how} ${h}: ${what}`);
      const seen = await page.evaluate(look);
      const want = homeParts(h);
      const rows = want.rows.map((r) => [r.name, r.now, ...(h ? [r.goal, r.strokes] : [])]);
      if (seen.field !== String(h) || seen.title !== String(h)) say(`the field shows ${seen.field} and the title ${seen.title}`);
      if (JSON.stringify(seen.rows) !== JSON.stringify(rows)) say(`the board shows ${JSON.stringify(seen.rows)}, the model says ${JSON.stringify(rows)}`);
      if (JSON.stringify(seen.averages) !== JSON.stringify(want.averages.map((a) => [a.value, a.text]))) say(`the averages show ${JSON.stringify(seen.averages)}`);
      if (seen.link !== want.holeHref) say(`the hole link is ${seen.link}`);
      if (seen.junk) say(`"${seen.junk}" is on the page`);
      if (seen.misfits.length) say(`clipped or on two lines: ${seen.misfits.join(", ")}`);
      if (seen.wide) say("scrolls sideways");
    };
    await verify(15, "first load");
    for (let i = 0; i < 15; i++) await page.click('#hcp [data-step="-1"]');
    for (let h = 0; h <= 30; h++) {
      await verify(h, "stepped to");
      await page.click('#hcp [data-step="1"]');
    }
    for (let h = 0; h <= 30; h++) {
      await page.click("#hcp input");
      await new Promise((done) => setTimeout(done, 50)); // dd.js selects the old number 30 ms after a click
      await page.keyboard.type(String(h));
      await page.keyboard.press(h % 2 ? "Enter" : "Tab");
      await verify(h, "typed");
    }
  }
  await browser.close();
  server.closeAllConnections(); // a kept-alive connection would hold the process open
  server.close();
  server.closeAllConnections();
  return problems;
}
