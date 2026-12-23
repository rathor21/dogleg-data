// Makes the chart images people download and embed, from the same drawings the articles show.
//
//   node scripts/seo/chart-images.mjs                    every chart that names a file, in every article
//   node scripts/seo/chart-images.mjs tee-shot-distance  one article
//
// Each chart in site/<slug>/charts.js with file: [name, width, height] gives two images: site/assets/img/<name>.png at that
// size, and site/assets/cite/<name>_1280x720.png. Old links and embeds use those names and sizes, so keep both.
// Each image carries the finding, the unit, the source line and our name.

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "../../site");
const ARTICLES = ["fairway-vs-rough", "tee-shot-distance"];
const slugs = process.argv.slice(2).length ? process.argv.slice(2) : ARTICLES;
const css = readFileSync(join(SITE, "assets/css/dd.css"), "utf8");
const FONTS = "https://fonts.googleapis.com/css2?family=League+Gothic&family=Libre+Franklin:wght@400;600;800&display=swap";
const LOGO = '<svg viewBox="0 0 32 32"><path d="M8 28V14Q8 8 14 8H21" fill="none" stroke="#fff" stroke-width="5.5" stroke-linecap="round"/><circle cx="27" cy="8" r="3.8" fill="#f6b3c6"/></svg>';
const ZOOM = 1.45; // charts draw small and print large, so their words read in a show note or a slide

const frame = ({ title, unit, source }) => `<!DOCTYPE html><link rel="stylesheet" href="${FONTS}"><style>${css}
  body { width: 100vw; height: 100vh; overflow: hidden; display: grid; grid-template-rows: auto auto minmax(0, 1fr) auto auto; }
  h1 { padding: 30px 44px 0; font-size: 58px; }
  body > .unit { padding: 10px 44px 0; font-size: 24px; font-weight: 600; }
  #chart { margin: 22px 44px 0; min-height: 0; aspect-ratio: auto; }
  .source-text { padding: 14px 44px 16px; font-size: 17px; color: var(--soft); }
  footer { display: flex; align-items: center; justify-content: space-between; padding: 10px 44px; background: var(--g); color: #fff; font: 600 20px/1 var(--text); }
  .logo { margin: 0; font-size: 30px; }
</style><h1>${title}</h1><p class="unit">${unit}</p><div id="chart" class="picture chart"></div><p class="source-text">${source}</p>
<footer><span class="logo">${LOGO}Dogleg Data</span>doglegdata.com</footer>`;

const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true, args: process.getuid?.() === 0 ? ["--no-sandbox"] : [] });
let failed = 0;
for (const slug of slugs) {
  const { CHARTS } = await import(join(SITE, slug, "charts.js"));
  for (const chart of Object.values(CHARTS).filter((c) => c.file)) {
    const [name, wide, tall] = chart.file;
    for (const [path, w, h, scale] of [[`img/${name}.png`, wide / 2, tall / 2, 2], [`cite/${name}_1280x720.png`, 1280, 720, 1]]) {
      const page = await browser.newPage();
      await page.setViewport({ width: w, height: h, deviceScaleFactor: scale });
      await page.setContent(frame(chart), { waitUntil: "networkidle0" });
      await page.evaluate(() => document.fonts.ready);
      const room = await page.$eval("#chart", (el) => [el.clientWidth, el.clientHeight]);
      const zoom = scale === 1 ? chart.citeZoom ?? ZOOM : ZOOM;
      const [cw, ch] = room.map((v) => Math.floor(v / zoom));
      const drawing = `<div style="zoom:${zoom};width:${cw}px">${chart.draw({ width: cw, height: ch })}</div>`;
      // Words that leave the picture, or a drawing taller than its room, are errors. A cut chart must not go out.
      const cut = await page.$eval("#chart", (el, svg) => {
        el.innerHTML = svg;
        const box = el.getBoundingClientRect();
        const out = [...el.querySelectorAll("text, .tile, p")].filter((t) => { const r = t.getBoundingClientRect(); return r.right > innerWidth - 8 || r.left < 8 || r.bottom > box.bottom + 6 || r.top < box.top - 6; });
        return out.map((t) => t.textContent);
      }, drawing);
      if (cut.length) { failed++; console.error(`${path}: cut off: ${cut.join(" | ")}`); }
      writeFileSync(join(SITE, "assets", path), await page.screenshot());
      console.log(`wrote site/assets/${path} (${w * scale} by ${h * scale})`);
      await page.close();
    }
  }
}
await browser.close();
process.exit(failed ? 1 : 0);
