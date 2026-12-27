#!/usr/bin/env node
/*
 * Profile banners in the December 2026 design, drawn at 2x: LinkedIn 1584x396 and X 1500x500.
 *
 *   node launch/redesign-social/banner.mjs [--site <path to site/>]
 *
 * The hole uses the colors and strokes of site/assets/js/pictures/hole.js, laid out wide. On
 * LinkedIn the left 460 px stay empty for the profile photo. On X the photo covers the lower left,
 * and narrow windows trim about 125 px from each side.
 * site/ is read only.
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const i = process.argv.indexOf("--site");
const SITE = i > 0 ? path.resolve(process.argv[i + 1]) : path.resolve(HERE, "../../site");
const OUT = path.join(HERE, "out");
const BANNERS = [
  { file: "linkedin-banner.png", w: 1584, h: 396, hole: "", text: "left:496px;top:62px", scale: 1 },
  { file: "x-banner.png", w: 1500, h: 500, hole: "translate(-178 24) scale(0.98)", text: "left:160px;top:66px", scale: 1 },
];
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2" };

const server = http.createServer((req, res) => {
  const f = path.join(SITE, decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (!f.startsWith(SITE) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return res.writeHead(404).end();
  res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const browser = await puppeteer.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true });

const line = "M930 322H1060Q1165 322 1205 232T1330 132H1478";
const hole = (b) => `<svg viewBox="0 0 ${b.w} ${b.h}" width="${b.w}" height="${b.h}"><g transform="${b.hole}">
  <path d="M930 322H1060Q1165 322 1205 232T1330 132H1440" fill="none" stroke="var(--semi)" stroke-width="150" stroke-linecap="round"/>
  <path d="M990 322H1060Q1165 322 1205 232T1330 132H1370" fill="none" stroke="var(--fair)" stroke-width="90" stroke-linecap="round"/>
  <path d="M1290 262C1320 226 1412 230 1434 268S1420 344 1374 344 1262 302 1290 262Z" fill="var(--water)"/>
  <ellipse cx="1452" cy="130" rx="98" ry="74" fill="var(--grn)"/>
  <path transform="translate(1318 176)" d="M0 0c10-16 34-18 48-6s28 4 40 14-2 30-22 30-24-8-42-6-34-14-24-32z" fill="var(--sand)" stroke="#d9c79c" stroke-width="3"/>
  <rect x="906" y="302" width="46" height="40" rx="4" fill="var(--grn)"/>
  <path d="${line}" fill="none" stroke="var(--gd)" stroke-width="4" stroke-dasharray="2 11" stroke-linecap="round"/>
  <circle cx="1205" cy="232" r="11" fill="#fff" stroke="var(--gd)" stroke-width="5"/>
  <path d="M1478 132v-86" stroke="var(--gd)" stroke-width="5"/><path d="M1480 46l48 17-48 18z" fill="var(--red)"/>
</g></svg>`;

try {
 for (const b of BANNERS) {
  const page = await browser.newPage();
  await page.setViewport({ width: b.w, height: b.h, deviceScaleFactor: 2 });
  await page.goto(`http://127.0.0.1:${server.address().port}/404.html`, { waitUntil: "networkidle0" });
  await page.evaluate((hole, b) => {
    const mark = document.querySelector(".logo svg").outerHTML.replace('stroke="#fff"', 'stroke="var(--g)"');
    document.body.innerHTML = `${hole}<div class="t"><h1>${mark}Dogleg Data</h1><p>Play the percentages.</p><small>doglegdata.com</small></div>`;
    const s = document.createElement("style");
    s.textContent = `body{margin:0;width:${b.w}px;height:${b.h}px;overflow:hidden;position:relative;background:var(--rough)}body>svg{position:absolute;inset:0;max-width:none}
      .t{position:absolute;${b.text};transform:scale(${b.scale});transform-origin:0 0;color:var(--gd)}.t h1{font:400 122px/.95 var(--display);color:var(--g);margin:0;display:flex;align-items:center;gap:18px;white-space:nowrap}.t h1 svg{width:98px;height:98px}
      .t p{font:400 62px/1 var(--display);margin:18px 0 0 6px;max-width:none}.t small{display:block;font:600 28px/1 var(--text);margin:20px 0 0 6px}`;
    document.head.append(s);
  }, hole(b), b);
  await page.evaluate(() => document.fonts.ready);
  await new Promise((r) => setTimeout(r, 400));
  fs.mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: path.join(OUT, b.file) });
  await page.close();
  console.log(b.file);
 }
} finally { await browser.close(); server.close(); }
