// Makes the picture on each card of the tools page from the tool's own picture.
//   node scripts/design/tool-pictures.mjs                 every tool
//   node scripts/design/tool-pictures.mjs tee-picker ...  the tools you name
// It opens the tool at its defaults, takes the words and number tiles out (too small to read on a card),
// crops to the part that tells the tools apart, and writes site/assets/img/tools/<slug>.webp.
// Run it again when a tool's picture changes. Set CHROME_PATH to your Chrome.

import { readFileSync } from "node:fs";
import http from "node:http";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "../../site");
const [WIDTH, HEIGHT] = [400, 225]; // the size on a card. The file holds twice the pixels.

// page: the tool. at: the picture's element. crop: left, top and width in the drawing's own units, at 1280 wide.
// keep: words that stay, because they are large and the picture says nothing without them.
const TOOLS = {
  "strokes-benchmark": { at: "#hole", crop: [60, 0, 760] },
  "tee-picker": { at: "#hole", crop: [0, 60, 560] },
  "shots-received": { at: ".scorecard .board", crop: [116, 0, 330] },
  "weather-carry": { at: "#flight", crop: [330, 40, 366] },
  "club-gapping": { at: "#ladder", crop: [90, 50, 460] },
  "tee-shot-distance": { page: "tool.html", at: "#map", crop: [380, 95, 440] },
  "tee-height": { at: "#tee-picture", crop: [60, 40, 580] },
  "swing-speed": { at: "#flight", crop: [0, 0, 696] },
  "fairway-vs-rough": { page: "dashboard.html", at: "#map", crop: [30, 100, 420] },
  "aim-sandbox": { at: "#green", crop: [180, 20, 480] },
  "uphill-yardage": { at: "#slope", crop: [300, 105, 440] },
  "drop-options": { at: "#hole", crop: [0, 0, 500] },
  "hole-in-one": { at: "#scatter", crop: [100, 40, 620] },
  "augusta-12": { page: "tool.html", at: "#green", crop: [100, 60, 560] },
  "make-putt": { at: "#green", crop: [10, -3, 800] },
  "putting-speed": { at: "#roll", crop: [150, 230, 400] },
  "putt-start-line": { at: "#line", crop: [130, 0, 440] },
  "ball-flight": { page: "tool.html", at: "#map", crop: [130, 0, 500] },
  "range-ball": { at: "#range", crop: [400, 77, 400] },
  "smash-factor": { at: "#face-picture", crop: [10, -15, 690] },
  "swing-tempo": { at: "#swing", crop: [-12, 28, 550], keep: "text.digits" },
  "practice-shuffler": { at: "#range", crop: [20, 0, 640] },
};

const named = process.argv.slice(2);
const wrong = named.filter((s) => !TOOLS[s]);
if (wrong.length) { console.error(`no such tool: ${wrong.join(", ")}`); process.exit(2); }

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp" };
const server = http.createServer((req, res) => {
  const file = join(SITE, new URL(req.url, "http://x").pathname.replace(/\/$/, "/index.html"));
  try {
    const body = readFileSync(file);
    res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" }).end(body);
  } catch { res.writeHead(404).end(); }
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));

// Runs in the page. Puts the cropped picture at the top left of the screen and returns the box to photograph.
function compose({ at, crop: [x, y, w], keep }, width, height) {
  const source = document.querySelector(at);
  const svg = source.querySelector("svg");
  if (!svg) { // the scorecard is a table, so it is cropped where it stands
    source.scrollIntoView();
    const r = source.getBoundingClientRect();
    return { x: r.x + scrollX + x, y: r.y + scrollY + y, width: w, height: (w * height) / width, scale: width / w };
  }
  const tiles = [...svg.querySelectorAll("g[transform]")].filter((g) => g.querySelector(":scope > rect + rect"));
  const near = tiles.map((t) => t.getBoundingClientRect());
  const inTile = (p) => near.some((r) => p.x > r.left - 3 && p.x < r.right + 3 && p.y > r.top - 3 && p.y < r.bottom + 3);
  // A thin line with an end on a tile ties the tile to the picture. It goes with the tile. A bracket is one path in
  // several strokes, and only the stroke that touches the tile goes.
  for (const p of svg.querySelectorAll("path")) {
    if (tiles.some((t) => t.contains(p)) || (p.getAttribute("fill") ?? "none") !== "none") continue;
    const m = p.getScreenCTM(), strokes = p.getAttribute("d").split(/(?=M)/);
    const kept = strokes.filter((d) => {
      p.setAttribute("d", d);
      return ![0, p.getTotalLength()].some((at) => inTile(p.getPointAtLength(at).matrixTransform(m)));
    });
    if (kept.length) p.setAttribute("d", kept.join("")); else p.remove();
  }
  const words = [...svg.querySelectorAll("text")].filter((t) => !keep || !t.matches(keep));
  for (const el of [...tiles, ...words]) el.remove();
  svg.setAttribute("viewBox", `${x} ${y} ${w} ${(w * height) / width}`);
  svg.setAttribute("preserveAspectRatio", "xMidYMid slice");
  svg.style.cssText = `display:block;width:${width}px;height:${height}px`;
  const box = document.createElement("div");
  box.className = "picture";
  box.style.cssText = "position:fixed;inset:0 auto auto 0;z-index:99;background:var(--rough)";
  box.append(svg);
  document.body.append(box);
  return { x: 0, y: 0, width, height };
}

const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true, args: process.getuid?.() === 0 ? ["--no-sandbox"] : [] });
const queue = named.length ? named : Object.keys(TOOLS);
let failed = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  while (queue.length) {
    const slug = queue.shift(), tool = TOOLS[slug];
    const page = await (await browser.createBrowserContext()).newPage(); // its own storage, so a remembered handicap never leaks in
    try {
      await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
      await page.setViewport({ width: 1280, height: 900, deviceScaleFactor: 2 });
      await page.goto(`http://127.0.0.1:${server.address().port}/${slug}/${tool.page ?? ""}`, { waitUntil: "networkidle2" });
      await page.waitForSelector(`${tool.at} svg, ${tool.at} table`, { timeout: 10000 });
      await page.evaluate(() => document.fonts.ready);
      const clip = await page.evaluate(compose, tool, WIDTH, HEIGHT);
      await page.screenshot({ path: join(SITE, `assets/img/tools/${slug}.webp`), type: "webp", quality: 82, clip });
      console.log(`${slug}.webp`);
    } catch (e) {
      failed += 1;
      console.error(`${slug}: ${e.message}`);
    }
    await page.close();
  }
}));
await browser.close();
server.close();
server.closeAllConnections();
process.exit(failed ? 1 : 0);
