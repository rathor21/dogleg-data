#!/usr/bin/env node
/*
 * Renders the story. Frames are a pure function of time, so they render in any order.
 *   node render.mjs out.mp4 [--jobs 4]          the whole video, about 7 minutes on 4 cores
 *   node render.mjs out.png --at 0,6.8,13.7     a sheet of stills
 * Needs Playwright (a global install will do), ffmpeg, and python3 with numpy for the sound.
 * Serves site/ at / and this folder at /ad/, so the game's own modules load as they do on the site.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";

const HERE = import.meta.dirname, SITE = path.resolve(HERE, "../../../site"), FPS = 30;
const [out, ...rest] = process.argv.slice(2), flag = (n) => { const i = rest.indexOf(`--${n}`); return i < 0 ? null : rest[i + 1]; };
if (!out) { console.error("usage: node render.mjs out.mp4 | out.png --at 0,6.8"); process.exit(2); }
const globals = execFileSync("npm", ["root", "-g"], { encoding: "utf8" }).trim();
const load = (from) => { try { return createRequire(from)("playwright"); } catch { return null; } };
const pw = load(import.meta.url) ?? load(`${globals}/`);
if (!pw) { console.error("Playwright is not installed"); process.exit(1); }

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, "http://x").pathname), ad = p.startsWith("/ad/");
  const root = ad ? HERE : SITE, file = path.join(root, ad ? p.slice(3) : p);
  if (!file.startsWith(root + path.sep) || !fs.statSync(file, { throwIfNoEntry: false })?.isFile()) return res.writeHead(404).end();
  res.writeHead(200, { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const url = `http://127.0.0.1:${server.address().port}/ad/index.html`;

/** One browser for each worker: several pages in one browser share a WebGL thread and hang. */
async function open() {
  const browser = await pw.chromium.launch(), page = await browser.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
  page.on("pageerror", (e) => console.error("page:", e.message));
  await page.goto(url);
  await page.waitForFunction(() => window.READY, null, { timeout: 120000 });
  return { browser, page, length: await page.evaluate(() => window.DURATION) };
}
const limit = (work, ms) => { let t; return Promise.race([work, new Promise((_, no) => { t = setTimeout(() => no(new Error("hung")), ms); })]).finally(() => clearTimeout(t)); };

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nye-story-")), at = flag("at")?.split(",").map(Number);
const first = await open(), times = at ?? Array.from({ length: Math.round(first.length * FPS) }, (_, k) => k / FPS);
const name = (k) => path.join(tmp, `${String(k).padStart(5, "0")}.jpg`), todo = times.map((_, k) => k), tries = {};

async function work(w) {
  while (todo.length) {
    const k = todo.shift();
    try {
      await limit((async () => {
        await w.page.evaluate((t) => window.renderAt(t), times[k]);
        await w.page.screenshot({ path: name(k), type: "jpeg", quality: 97 });
      })(), 60000);
    } catch (e) {
      if ((tries[k] = (tries[k] ?? 0) + 1) > 3) throw new Error(`frame ${k}: ${e.message}`);
      todo.push(k);
      await limit(w.browser.close(), 5000).catch(() => {});
      w = await open();
    }
  }
  await w.browser.close();
}
const jobs = Math.min(Number(flag("jobs") ?? 4), times.length);
await Promise.all([work(first), ...Array.from({ length: jobs - 1 }, async () => work(await open()))]);
server.close();

const ffmpeg = (...args) => execFileSync("ffmpeg", ["-v", "error", "-y", ...args], { stdio: "inherit" });
if (at) ffmpeg("-i", path.join(tmp, "%05d.jpg"), "-vf", `scale=360:-1,tile=${Math.min(6, at.length)}x${Math.ceil(at.length / 6)}:padding=4`, "-frames:v", "1", out);
else {
  const wav = path.join(tmp, "mix.wav");
  execFileSync("python3", [path.join(HERE, "mix.py"), wav], { stdio: "inherit" });
  ffmpeg("-framerate", String(FPS), "-i", path.join(tmp, "%05d.jpg"), "-i", wav, "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p",
    "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-maxrate", "12M", "-bufsize", "24M", "-profile:v", "high",
    "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv",
    "-c:a", "aac", "-b:a", "256k", "-ar", "48000", "-t", String(first.length), "-movflags", "+faststart", out);
}
fs.rmSync(tmp, { recursive: true });
console.log(out);
