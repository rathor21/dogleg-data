// Opens every page that uses dd.css, once with our web fonts and once with them blocked, at phone widths from 320 to 620.
// It fails if the logo or a menu link ends past the screen, or if the header takes two rows in our own fonts.
// Run it with: node scripts/design/header-check.mjs
import { readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { openSite, siteText } from "./page-check.mjs";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "../../site");
const PAGES = readdirSync(SITE, { recursive: true }).filter((f) => f.endsWith(".html") && siteText(f).includes("assets/css/dd.css")).sort();
const WIDTHS = Array.from({ length: 31 }, (_, i) => 320 + i * 10);
const AT_ONCE = 4;

const site = await openSite();
const queue = PAGES.flatMap((path) => [false, true].map((blocked) => ({ path, blocked })));

async function check({ path, blocked }) {
  const at = `${path}, ${blocked ? "web fonts blocked" : "our fonts"}`;
  const page = await site.open(path, 390, async (p) => {
    if (!blocked) return;
    await p.setRequestInterception(true);
    p.on("request", (r) => (/^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(r.url()) ? r.abort() : r.continue()));
  });
  const loaded = await page.evaluate(() => ["League Gothic", "Libre Franklin"].filter((name) => [...document.fonts].some((f) => f.family.includes(name) && f.status === "loaded")));
  if (loaded.length !== (blocked ? 0 : 2)) site.problems.push(`${at}: the fonts that loaded are [${loaded}], so the header was not checked`);
  else for (const width of WIDTHS) {
    await page.setViewport({ width, height: 844 });
    const { over, rows } = await page.evaluate(() => {
      const parts = [...document.querySelectorAll(".site-head .logo, .site-nav a")].map((el) => el.getBoundingClientRect()).filter((r) => r.width);
      const [logo, link] = parts;
      return { over: Math.ceil(Math.max(...parts.map((r) => r.right)) - innerWidth), rows: link && link.top >= logo.bottom ? 2 : 1 };
    });
    if (over > 0) site.problems.push(`${at}, ${width} wide: the header ends ${over} px past the screen`);
    if (!blocked && rows > 1) site.problems.push(`${at}, ${width} wide: the header takes two rows`);
  }
  await page.browserContext().close();
}

await Promise.all(Array.from({ length: AT_ONCE }, async () => { while (queue.length) await check(queue.shift()); }));
await site.close("header", PAGES.length * 2 * WIDTHS.length);
