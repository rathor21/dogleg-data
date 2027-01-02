// Makes the small pages a shared score links to, and their pictures, so a chat says "15 putts. Beat that."
//
//   node scripts/seo/beat-pages.mjs            writes site/nine-greens/beat/ from the scores in BEAT of greens.js
//   node scripts/seo/beat-pages.mjs --pages    the pages alone, without Chrome or fonts
//
// A chat app reads og:title and og:image and runs no script. A person lands in the game at once, with the rest of the address.
// The pages have no og:url and no canonical: an app that follows either would lose the score, and the friend's card with it.

import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { crc32, deflateSync } from "node:zlib";
import { BEAT } from "../../site/nine-greens/greens.js";

const ROOT = fileURLToPath(new URL("../..", import.meta.url)), OUT = join(ROOT, "site/nine-greens/beat"), SITE = "https://doglegdata.com/nine-greens/";
const W = 1200, H = 630;

/** What each kind of score is called, and the game a friend plays to beat it. */
const WORDS = {
  putts: { unit: () => "putts", game: "Nine Greens", about: "Nine real greens a day. Free, no sign-up." },
  famous: { unit: (n) => (n === 1 ? "putt" : "putts"), game: "Famous putt", about: "One shot at golf history. Free, no sign-up." },
  sudden: { unit: () => "in a row", game: "Sudden Death", about: "Each putt is a foot longer. Miss and you're out." },
};

/** Every page: { slug, n, unit, game, about, dare }. Nobody beats one putt a hole, or every putt of a run. */
export const PAGES = Object.entries(BEAT).flatMap(([kind, [name, fewest, most]]) => Array.from({ length: most - fewest + 1 }, (_, k) => {
  const n = fewest + k, { unit, game, about } = WORDS[kind], perfect = n === (kind === "sudden" ? most : fewest);
  return { slug: `${name}${n}`, n, unit: unit(n), game, about, dare: perfect ? "Match that." : "Beat that." };
}));

export function html({ slug, n, unit, game, about, dare }) {
  const title = `${n} ${unit}. ${dare}`, image = `${SITE}beat/${slug}/share.png`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="referrer" content="no-referrer">
<script>location.replace("/nine-greens/" + location.search + location.hash)</script>
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${title}</title>
<meta name="robots" content="noindex">
<meta name="description" content="${about}">
<meta property="og:type" content="website">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${about}">
<meta property="og:site_name" content="Dogleg Data">
<meta property="og:image" content="${image}">
<meta property="og:image:width" content="${W}">
<meta property="og:image:height" content="${H}">
<meta property="og:image:alt" content="${game}: ${title}">
<meta name="twitter:card" content="summary_large_image">
<style>html { background: #0c5239 } a { position: fixed; inset: 0; margin: auto; width: 240px; height: 72px; border-radius: 8px; background: #f6b3c6; color: #141414; font: 800 28px/72px sans-serif; text-align: center; text-decoration: none }</style>
</head>
<body><noscript><a href="/nine-greens/">Play</a></noscript></body>
</html>
`;
}

// ---------------------------------------------------------------- the picture

/** Runs in the page. Some apps cut a square out of the middle, so the number and the dare stay inside it. Gives the pixels as base64. */
async function draw({ n, unit, game, dare }, W, H) {
  await document.fonts.load('400 100px "League Gothic"');
  if (!document.fonts.check('400 100px "League Gothic"')) throw new Error("no League Gothic");
  const c = new OffscreenCanvas(W, H).getContext("2d");
  const fill = (color, path) => { c.fillStyle = color; c.fill(new Path2D(path)); };
  const round = (color, x, y, rx, ry) => { c.fillStyle = color; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); };
  const write = (text, x, y, px, color, align = "center") => { c.font = `400 ${px}px "League Gothic"`; c.textAlign = align; c.fillStyle = color; c.fillText(text, x, y); return c.measureText(text).width; };
  c.fillStyle = "#073a28";
  c.fillRect(0, 0, W, H);
  fill("#0c5239", "M-20 210C180 60 420 110 640 70S1060 10 1220 120V650H-20Z"); // the green
  fill("#073a28", "M1034 458L1046 458L1150 522L1140 530Z"); // the flag's shadow
  round("#04251a", 1040, 462, 46, 15);
  c.fillStyle = "#fbfbf6";
  c.fillRect(1035, 130, 10, 334);
  fill("#c8141e", "M1045 130L1166 176L1045 222Z");
  round("#04251a", 166, 536, 40, 11);
  round("#fbfbf6", 160, 506, 32, 32);
  write(String(n), W / 2, 424, 470, "#fbfbf6");
  c.font = '400 136px "League Gothic"';
  const size = Math.min(136, Math.floor(136 * (H - 40) / c.measureText(`${unit}. ${dare}`).width));
  c.font = `400 ${size}px "League Gothic"`;
  const left = (W - c.measureText(`${unit}. ${dare}`).width) / 2;
  write(dare, left + write(`${unit}. `, left, 576, size, "#fbfbf6", "left"), 576, size, "#f6b3c6", "left");
  write(game, 48, 92, 72, "#fbfbf6", "left");
  const { data } = c.getImageData(0, 0, W, H);
  let s = "";
  for (let k = 0; k < data.length; k += 32768) s += String.fromCharCode(...data.subarray(k, k + 32768));
  return btoa(s);
}

const COLORS = 16; // the flat ones and the softened edges between them

/** A PNG of sixteen colors, four bits a pixel: a tenth of what Chrome writes for the same flat picture. */
function png(rgba) {
  const count = new Map(), key = (i) => (rgba[i] << 16) | (rgba[i + 1] << 8) | rgba[i + 2];
  for (let i = 0; i < rgba.length; i += 4) count.set(key(i), (count.get(key(i)) ?? 0) + 1);
  const rgb = (k) => [k >> 16, (k >> 8) & 255, k & 255], apart = (a, b) => { const p = rgb(a), q = rgb(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
  // The commonest color, then each time the one that the picture misses most.
  const all = [...count], palette = [all.reduce((a, b) => (b[1] > a[1] ? b : a))[0]], near = new Map(all.map(([k]) => [k, [0, apart(k, palette[0])]]));
  while (palette.length < Math.min(COLORS, all.length)) {
    const next = all.reduce((a, b) => (b[1] * near.get(b[0])[1] ** 2 > a[1] * near.get(a[0])[1] ** 2 ? b : a))[0], at = palette.push(next) - 1;
    for (const [k, [, far]] of near) if (apart(k, next) < far) near.set(k, [at, apart(k, next)]);
  }
  const row = 1 + W / 2, rows = Buffer.alloc(row * H);
  for (let p = 0; p < W * H; p++) rows[Math.floor(p / W) * row + 1 + ((p % W) >> 1)] |= near.get(key(4 * p))[0] << (p % 2 ? 0 : 4);
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]), size = Buffer.alloc(4), sum = Buffer.alloc(4);
    size.writeUInt32BE(data.length);
    sum.writeUInt32BE(crc32(body));
    return Buffer.concat([size, body, sum]);
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(W, 0);
  head.writeUInt32BE(H, 4);
  head.set([4, 3], 8);
  return Buffer.concat([Buffer.from("\x89PNG\r\n\x1a\n", "latin1"), chunk("IHDR", head), chunk("PLTE", Buffer.from(palette.flatMap(rgb))), chunk("IDAT", deflateSync(rows, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}

async function pictures() {
  const { default: puppeteer } = await import("puppeteer-core");
  const folder = execFileSync(process.execPath, [join(ROOT, "eval/nine-greens/fonts.mjs")], { encoding: "utf8" }).trim();
  const fonts = readFileSync(join(folder, "f.css"), "utf8").replace(/https:\/\/fonts\.gstatic\.com\/[^)]+\/([^/)]+)/g, (_, file) => `data:font/woff2;base64,${readFileSync(join(folder, file), "base64")}`);
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true, args: process.getuid?.() === 0 ? ["--no-sandbox"] : [] });
  try {
    const page = await browser.newPage();
    await page.setContent(`<style>${fonts}</style>`);
    for (const one of PAGES) writeFileSync(join(OUT, one.slug, "share.png"), png(Buffer.from(await page.evaluate(draw, one, W, H), "base64")));
  } finally {
    await browser.close();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const all = !process.argv.includes("--pages");
  if (all) rmSync(OUT, { recursive: true, force: true }); // a score that lost its page leaves nothing behind
  for (const one of PAGES) {
    mkdirSync(join(OUT, one.slug), { recursive: true });
    writeFileSync(join(OUT, one.slug, "index.html"), html(one));
  }
  if (all) await pictures();
  console.log(`wrote ${PAGES.length} pages${all ? " and their pictures" : ""} to site/nine-greens/beat/`);
}
