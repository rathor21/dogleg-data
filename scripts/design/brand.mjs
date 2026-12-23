// Draws the brand files in site/assets/brand/ from one mark: node scripts/design/brand.mjs
// The banner and square avatar use the site's fonts, so it needs a network connection and Chrome.
// mascot-run.png is artwork and is never written here.

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const BRAND = join(dirname(fileURLToPath(import.meta.url)), "../../site/assets/brand");
const GREEN = "#0c5239", PINK = "#f6b3c6";
const HOOK = "M8 28V14Q8 8 14 8H21";
const mark = `<path d="${HOOK}" fill="none" stroke="#fff" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="27" cy="8" r="3.8" fill="${PINK}"/>`;
// The mark's ink runs from 5.25 to 30.8 across and 4.2 to 30.75 down, so its middle is (18, 17.5).
const centered = (size, share, bg) => {
  const k = (size * share) / 26.5;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}">${bg}<g transform="translate(${(size / 2 - 18 * k).toFixed(2)} ${(size / 2 - 17.5 * k).toFixed(2)}) scale(${k.toFixed(4)})">${mark}</g></svg>\n`;
};
const square = centered(512, 0.5, `<rect width="512" height="512" fill="${GREEN}"/>`);

writeFileSync(join(BRAND, "favicon.svg"), centered(64, 0.6, `<rect width="64" height="64" rx="12" fill="${GREEN}"/>`));
writeFileSync(join(BRAND, "mark.svg"), centered(64, 0.66, `<rect width="64" height="64" rx="6" fill="${GREEN}"/>`).replace("<svg ", '<svg role="img" aria-label="Dogleg Data mark" '));

const mascot = `data:image/png;base64,${readFileSync(join(BRAND, "mascot-run.png")).toString("base64")}`;
const banner = `<!DOCTYPE html><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=League+Gothic&family=Libre+Franklin:wght@600&display=swap">
<style>
  body { margin: 0; width: 1200px; height: 630px; background: ${GREEN}; color: #fff; font: 600 34px/1.3 "Libre Franklin"; display: grid; grid-template-rows: 1fr 150px; }
  main { padding: 58px 72px 0; }
  .logo { display: flex; align-items: center; gap: 18px; font: 400 60px/1 "League Gothic"; }
  .logo svg { width: 62px; }
  h1 { margin: 34px 0 0; font: 400 158px/.92 "League Gothic"; }
  footer { background: ${PINK}; color: #141414; display: flex; align-items: center; justify-content: space-between; padding: 0 72px; }
  img { width: 230px; }
</style>
<main><div class="logo"><svg viewBox="3 2 29 30">${mark}</svg>Dogleg Data</div><h1>Golf numbers<br>for your handicap</h1></main>
<footer>Play the percentages.<img src="${mascot}"></footer>`;
const fill = (svg) => `<style>body{margin:0}svg{display:block;width:100vw;height:100vh}</style>${svg}`;

const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true, args: process.getuid?.() === 0 ? ["--no-sandbox"] : [] });
const page = await browser.newPage();
for (const [file, html, width, height] of [
  ["apple-touch-icon.png", fill(square), 180, 180],
  ["avatar-512.png", fill(square), 512, 512],
  ["avatar-square.jpg", fill(square), 559, 559],
  ["og-banner.jpg", banner, 1200, 630],
]) {
  await page.setViewport({ width, height });
  await page.setContent(html, { waitUntil: "load" });
  await page.evaluate(() => Promise.all([document.fonts.load('60px "League Gothic"'), document.fonts.load('600 34px "Libre Franklin"'), document.fonts.ready]));
  if (file === "og-banner.jpg" && !(await page.evaluate(() => [...document.fonts].some((f) => /League Gothic/.test(f.family) && f.status === "loaded")))) throw new Error("League Gothic did not load, so the banner was not written");
  await page.screenshot({ path: join(BRAND, file), ...(file.endsWith(".jpg") ? { type: "jpeg", quality: 90 } : {}) });
  console.log(`wrote ${file}`);
}
await browser.close();
