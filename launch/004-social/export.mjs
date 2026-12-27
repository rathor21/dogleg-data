#!/usr/bin/env node
/*
 * 004 social export: one 1080x1350 (4:5) PNG per entry in cards.json, captured from the
 * Ball flight lab (site/ball-flight/tool.html) with headless Chrome, plus carousel.pdf for
 * LinkedIn's document-carousel upload and labels.json with the on-screen shot name per card.
 *
 *   node launch/004-social/export.mjs [--out launch/004-social/out] [--cards a,b] [--dpr 2]
 *
 * Serves site/ itself on a free port. Page driving (ready check, actions) mirrors eval/lab/run.mjs.
 * The app under test (site/) is read only.
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
const SITE = path.join(ROOT, "site");
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const CARD = { w: 1080, h: 1350 };
const PHONE = { w: 390, h: 844, dpr: 3 };
const CREAM = "#F4EDE0";

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const OUT = path.resolve(ROOT, opt("--out", path.join(HERE, "out")));
const ONLY = opt("--cards", null)?.split(",").map((s) => s.trim()).filter(Boolean);
const DPR = Number(opt("--dpr", "2"));

const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".woff": "font/woff" };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (p.endsWith("/")) p += "index.html";
  const f = path.join(SITE, p);
  if (!f.startsWith(SITE) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "content-type": MIME[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const BASE = `http://localhost:${server.address().port}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rafs = (page, n = 3) => page.evaluate((k) => new Promise((res) => { const step = (i) => (i <= 0 ? res() : requestAnimationFrame(() => step(i - 1))); step(k); }), n);

async function waitReady(page) {
  await page.waitForFunction(() => { const e = document.getElementById("sl-name"); return window.__labReady === true && e && e.textContent.trim().length > 0; }, { timeout: 30_000 });
  const failed = await page.evaluate(() => { const e = document.getElementById("app-error"); return e && !e.hidden; });
  if (failed) throw new Error("the lab shows its own load error (#app-error)");
}

async function runAction(page, action) {
  const [name, ...rest] = action.split(":");
  const arg = rest.join(":");
  if (name === "pin") {
    await page.evaluate(() => document.getElementById("pin-btn").click());
  } else if (name === "set") {
    const vals = JSON.parse(arg);
    const ids = { clubSpeed: "sl-clubSpeed", attack: "sl-attack", path: "sl-path", face: "sl-face", dynLoft: "sl-dynLoft" };
    await page.evaluate((vals, ids) => {
      for (const [k, v] of Object.entries(vals)) {
        const el = document.getElementById(ids[k]);
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
        setter.call(el, String(v));
        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
      }
    }, vals, ids);
  } else if (name === "flyAll") {
    await page.evaluate(() => document.getElementById("fly-all").click());
    await sleep(150);
    await page.waitForFunction(() => document.getElementById("fly-all").getAttribute("aria-pressed") === "false", { timeout: 40_000 });
  } else if (name === "openDrawer") {
    await page.evaluate(() => { const t = document.getElementById("swing-toggle"); if (t && t.getAttribute("aria-expanded") === "false") t.click(); });
    await sleep(500);
  } else {
    throw new Error("unknown action " + action);
  }
  await rafs(page);
  await sleep(name === "set" || name === "pin" ? 400 : 150);
}

async function capture(browser, card, file) {
  const ctx = await browser.createBrowserContext();
  try {
    const page = await ctx.newPage();
    const phone = card.viewport === "phone";
    const v = phone ? { width: PHONE.w, height: PHONE.h, deviceScaleFactor: PHONE.dpr, isMobile: true, hasTouch: true }
                    : { width: CARD.w, height: CARD.h, deviceScaleFactor: DPR, isMobile: false, hasTouch: false };
    await page.setViewport(v);
    await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
    await page.goto(`${BASE}/ball-flight/tool.html?${card.url}`, { waitUntil: "networkidle0" });
    await waitReady(page);
    for (const a of card.actions || []) await runAction(page, a);
    await rafs(page);
    await sleep(800);
    const label = await page.evaluate(() => ({
      name: document.getElementById("sl-name")?.textContent.trim() || "",
      finish: document.getElementById("sl-finish")?.textContent.trim() || "",
      text: document.querySelector(".shot-label, #shot-label")?.innerText.trim() || "",
    }));
    await page.screenshot({ path: file });
    return label;
  } finally {
    await ctx.close();
  }
}

/** Phone capture (1170x2532) centred on a cream 4:5 card at the chosen dpr. */
function composePhone(file) {
  const script = `
import sys
from PIL import Image
src, out, w, h, bg = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), sys.argv[5]
im = Image.open(src).convert("RGB")
pad = int(h * 0.04)
scale = (h - 2 * pad) / im.height
im = im.resize((round(im.width * scale), h - 2 * pad), Image.LANCZOS)
card = Image.new("RGB", (w, h), bg)
x = (w - im.width) // 2
card.paste(im, (x, pad))
card.save(out)
`;
  const tmp = file.replace(/\.png$/, ".phone-raw.png");
  fs.renameSync(file, tmp);
  const res = spawnSync("python3", ["-c", script, tmp, file, String(CARD.w * DPR), String(CARD.h * DPR), CREAM], { encoding: "utf8" });
  if (res.status !== 0) throw new Error("phone compose failed: " + res.stderr);
  fs.unlinkSync(tmp);
}

function buildPdf(files) {
  const pdf = path.join(OUT, "carousel.pdf");
  const script = `
import sys
from PIL import Image
files, out = sys.argv[1:-1], sys.argv[-1]
pages = [Image.open(f).convert("RGB") for f in files]
pages[0].save(out, save_all=True, append_images=pages[1:], resolution=144)
`;
  const res = spawnSync("python3", ["-c", script, ...files, pdf], { encoding: "utf8" });
  if (res.status !== 0) { console.log("carousel.pdf skipped: " + res.stderr); return null; }
  return pdf;
}

fs.mkdirSync(OUT, { recursive: true });
const cards = JSON.parse(fs.readFileSync(path.join(HERE, "cards.json"), "utf8")).filter((c) => !ONLY || ONLY.includes(c.name));
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox", "--font-render-hinting=none"] });
const labels = [];
const files = [];
try {
  for (let i = 0; i < cards.length; i++) {
    const c = cards[i];
    const file = path.join(OUT, `card_${String(i).padStart(2, "0")}_${c.name}.png`);
    const label = await capture(browser, c, file);
    if (c.viewport === "phone") composePhone(file);
    labels.push({ file: path.basename(file), url: c.url, actions: c.actions || [], ...label });
    files.push(file);
    console.log(`${path.basename(file)}  ${label.name}  ${label.finish}`);
  }
} finally {
  await browser.close();
  server.close();
}
fs.writeFileSync(path.join(OUT, "labels.json"), JSON.stringify(labels, null, 2) + "\n");
if (!ONLY) { const pdf = buildPdf(files); if (pdf) console.log("wrote " + pdf); }
