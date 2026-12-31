// Draws the 1200 by 630 share image for a page from the page's own answer and picture.
//
//   node scripts/seo/share-cards.mjs <slug> [<slug> ...]            writes site/<slug>/share.png
//   node scripts/seo/share-cards.mjs make-putt/?h=20                the same page in another state
//   node scripts/seo/share-cards.mjs / --out <file.png>             the home page, or any page to a path you pick
//   node scripts/seo/share-cards.mjs tee-shot-distance --out site/tee-shot-distance/article-share.png   an article whose tool owns share.png
//   node scripts/seo/share-cards.mjs docs/design/parts.html --root . --out <file.png>
//
// It opens the page, copies the element marked data-card, and puts it under a header with the logo
// and the page's h1. If data-card holds the h1 already, the h1 is not repeated. The look is the
// "share card" part of dd.css. A page without data-card is an error, so an old page never gets a card.
// After a run, point the page's og:image at share.png with width 1200 and height 630.

import { createReadStream, existsSync, statSync } from "node:fs";
import http from "node:http";
import { dirname, extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const REPO = join(dirname(fileURLToPath(import.meta.url)), "../..");
const args = process.argv.slice(2);
const option = (name) => {
  const i = args.indexOf(name);
  return i < 0 ? null : args.splice(i, 2)[1];
};
const root = resolve(REPO, option("--root") ?? "site");
const out = option("--out");
if (!args.length || (out && args.length > 1)) {
  console.error("name one or more pages. --out takes one page.");
  process.exit(2);
}

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp" };
const server = http.createServer((req, res) => {
  let file = normalize(join(root, decodeURIComponent(new URL(req.url, "http://x").pathname)));
  if (file.endsWith(sep)) file += "index.html";
  if (!file.startsWith(root + sep) || !existsSync(file) || !statSync(file).isFile()) return res.writeHead(404).end();
  res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
  createReadStream(file).pipe(res);
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));

// Runs in the page.
function compose() {
  const source = document.querySelector("[data-card]");
  if (!source) return "no element marked data-card";
  const h1 = document.querySelector("h1");
  const card = source.cloneNode(true);
  // A copied canvas is blank until its picture is copied too.
  const drawn = source.querySelectorAll("canvas");
  card.querySelectorAll("canvas").forEach((c, i) => { c.getContext("2d").drawImage(drawn[i], 0, 0); c.removeAttribute("style"); });
  const logo = document.querySelector(".logo").cloneNode(true);
  const make = (tag, cls, ...kids) => {
    const el = Object.assign(document.createElement(tag), { className: cls });
    el.append(...kids);
    return el;
  };
  const top = make("header", "", make("div", "site-head", make("div", "wrap", logo, "doglegdata.com")));
  if (!card.querySelector("h1")) top.append(make("p", "card-h1", h1.innerText));
  const body = make("div", "card-body", card);
  body.style.background = getComputedStyle(source).backgroundColor;
  document.documentElement.classList.add("is-card");
  document.body.replaceChildren(top, body);
  // A tall answer shrinks to fit. Nothing is cut off.
  const fit = Math.min(1, (body.clientHeight - 36) / card.offsetHeight);
  card.style.zoom = fit;
  return null;
}

const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true, args: process.getuid?.() === 0 ? ["--no-sandbox"] : [] });
let failed = 0;
for (const arg of args) {
  const [name, query = ""] = arg.replace(/^\//, "").split("?");
  const path = name === "" || name.endsWith("/") || extname(name) ? name : `${name}/`;
  const file = out ? resolve(out) : path === "" ? null : join(root, extname(path) ? dirname(path) : path, "share.png");
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  await page.setViewport({ width: 1200, height: 630 });
  // A 3D picture is gone once it is on screen, so it could not be copied.
  await page.evaluateOnNewDocument(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, options) { return get.call(this, kind, kind === "webgl2" ? { ...options, preserveDrawingBuffer: true } : options); };
  });
  await page.goto(`http://127.0.0.1:${server.address().port}/${path}${query ? `?${query}` : ""}`, { waitUntil: "networkidle0" });
  await page.evaluate(() => document.fonts.ready);
  if (query.includes("view=3d")) { // Nine Greens puts its 3D canvas on the page once it is warm
    await page.waitForSelector("#land", { timeout: 60000 });
    await new Promise((done) => setTimeout(done, 1500));
  }
  const problem = errors[0] ?? (file ? null : "the home page needs --out") ?? (await page.evaluate(compose));
  if (problem) {
    failed++;
    console.error(`${arg}: ${problem}`);
  } else {
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    await page.screenshot({ path: file });
    console.log(`wrote ${file}`);
  }
  await page.close();
}
await browser.close();
server.close();
server.closeAllConnections();
process.exit(failed ? 1 : 0);
