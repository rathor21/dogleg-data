// Draws image.png: one Cog Hill hole as our map had it with the false lake, and after the fix.
//   CHROME_PATH=<chrome> node launch/cog-hill-post/build.mjs      needs the full git history and `npm ci`
// Both maps come from the data files in two commits, in the colors of site/nine-greens/maps.js.
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const BEFORE = "5b3e473", AFTER = "96310ab", HOLE = 4, W = 500, H = 785;
const COLOR = { wood: "#7db57f", fairway: "#86c589", tee: "#5fb27c", water: "#6fbfe0", bunker: "#fff3d2", green: "#4fae74" };
const ORDER = Object.keys(COLOR);

const read = (commit) => JSON.parse(execFileSync("git", ["show", `${commit}:site/nine-greens/data/cog-hill-4-front.json`], { encoding: "utf8", maxBuffer: 1e8 })).holes.find((h) => h.number === HOLE);

function map(h, id) {
  const from = h.line[0], to = h.line.at(-1), turn = Math.atan2(to[0] - from[0], to[1] - from[1]), cos = Math.cos(turn), sin = Math.sin(turn);
  const spin = ([x, y]) => [x * cos - y * sin, x * sin + y * cos];
  const q = h.line.map(spin), xs = q.map((p) => p[0]), ys = q.map((p) => p[1]);
  const mid = (Math.min(...xs) + Math.max(...xs)) / 2, top = Math.max(...ys), k = (H - 130) / (top - Math.min(...ys));
  const at = (p) => { const [u, v] = spin(p); return `${(W / 2 + (u - mid) * k).toFixed(1)} ${(65 + (top - v) * k).toFixed(1)}`; };
  const shapes = h.feat.map(([kind, ...s]) => {
    let x = 0, y = 0;
    const points = [];
    for (let i = 0; i < s.length; i += 2) points.push([(x += s[i]) / 10, (y += s[i + 1]) / 10]);
    return { kind, points };
  }).sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
  const [cx, cy] = at([0, 0]).split(" ");
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><clipPath id="${id}"><rect width="${W}" height="${H}" rx="14"/></clipPath><g clip-path="url(#${id})"><rect width="${W}" height="${H}" fill="#bfe0b4"/>${
    shapes.map((s) => `<path d="M${s.points.map(at).join("L")}Z" fill="${COLOR[s.kind]}"${s.kind === "bunker" ? ' stroke="#b9a26a"' : ""}/>`).join("")
  }<path d="M${h.line.map(at).join("L")}" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="3 8"/><circle cx="${cx}" cy="${cy}" r="26" fill="none" stroke="#c8141e" stroke-width="5"/></g></svg>`;
}

const html = `<!doctype html><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=League+Gothic&family=Libre+Franklin:wght@400;600;800&display=block">
<style>body{margin:0;width:1080px;height:1080px;background:#0c5239;color:#fff;font:600 30px "Libre Franklin"}
h1{font:400 92px/1 "League Gothic";margin:0;padding:44px 30px 30px}.maps{display:flex;gap:20px;padding:0 30px}svg{display:block}
p{margin:16px 0 0}footer{padding:22px 30px 0;font-size:22px;font-weight:400}</style>
<h1>36 tests passed on the left one</h1>
<div class="maps"><div>${map(read(BEFORE), "a")}<p>With the false lake</p></div><div>${map(read(AFTER), "b")}<p>After the fix</p></div></div>
<footer>Cog Hill No. 4, hole ${HOLE}. Map data © OpenStreetMap contributors. Dogleg Data.</footer>`;

const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, args: process.getuid?.() === 0 ? ["--no-sandbox"] : [] });
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1080, height: 1080, deviceScaleFactor: 2 });
  await page.setContent(html, { waitUntil: "networkidle0" });
  const ready = await page.evaluate(async () => { await document.fonts.ready; return [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family.replaceAll('"', "")); });
  for (const f of ["League Gothic", "Libre Franklin"]) if (!ready.includes(f)) throw new Error(`${f} did not load`);
  const tall = await page.evaluate(() => document.documentElement.scrollHeight);
  if (tall > 1080) throw new Error(`the page is ${tall} px tall`);
  await page.screenshot({ path: fileURLToPath(new URL("image.png", import.meta.url)) });
} finally {
  await browser.close();
}
