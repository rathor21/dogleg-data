#!/usr/bin/env node
/*
 * Renders the film. Frames are a pure function of time, so they render in any order, and both endings share the body's.
 *   node render.mjs <folder> [--size story|post]         <folder>/<size>-tournament.mp4 and <folder>/<size>-group.mp4
 *   node render.mjs <sheet.png> --at 0,7,12 [--size ...] [--ending group|tournament]   a sheet of stills
 * story is 1080 x 1920 for Instagram, post is 1024 x 1280 for X. Needs Playwright (a global install will do), ffmpeg, and python3 with numpy.
 * Frames stay in <folder>/frames-<size> when a render stops, and the next run goes on from there. Delete that folder after an edit.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";

const HERE = import.meta.dirname, ROOT = path.resolve(HERE, "../../.."), T = JSON.parse(fs.readFileSync(path.join(HERE, "times.json")));
const [out, ...rest] = process.argv.slice(2), flag = (n, d) => { const i = rest.indexOf(`--${n}`); return i < 0 ? d : rest[i + 1]; };
if (!out) { console.error("usage: node render.mjs <folder> | <sheet.png> --at 0,6.8"); process.exit(2); }
const size = flag("size", "story"), at = flag("at")?.split(",").map(Number), ENDINGS = ["tournament", "group"];
const load = (from) => { try { return createRequire(from)("playwright"); } catch { return null; } };
const pw = load(import.meta.url) ?? load(`${execFileSync("npm", ["root", "-g"], { encoding: "utf8" }).trim()}/`);
if (!pw) { console.error("Playwright is not installed"); process.exit(1); }

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".woff2": "font/woff2" };
const server = http.createServer((req, res) => {
  const file = path.join(ROOT, decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (!file.startsWith(ROOT + path.sep) || !fs.statSync(file, { throwIfNoEntry: false })?.isFile()) return res.writeHead(404).end();
  res.writeHead(200, { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));

/** One browser for each worker: several pages in one browser share a WebGL thread and hang. */
async function open() {
  const browser = await pw.chromium.launch(), page = await browser.newPage({ deviceScaleFactor: 2 });
  page.on("pageerror", (e) => console.error("page:", e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/launch/023-social/final-story/index.html?size=${size}`);
  await page.waitForFunction(() => window.READY, null, { timeout: 60000 });
  const [width, height] = await page.evaluate(() => window.SIZE);
  await page.setViewportSize({ width: width / 2, height: height / 2 });
  return { browser, page };
}
const within = (work, ms) => { let t; return Promise.race([work, new Promise((_, no) => { t = setTimeout(() => no(new Error("hung")), ms); })]).finally(() => clearTimeout(t)); };

const dir = at ? fs.mkdtempSync(path.join(os.tmpdir(), "final-story-")) : path.join(out, `frames-${size}`);
fs.mkdirSync(dir, { recursive: true });
const name = (ending, k) => path.join(dir, `${ending}-${String(k).padStart(5, "0")}.jpg`), body = Math.round(T.cut * T.fps), count = Math.round(T.end * T.fps);
const todo = at ? at.map((t, k) => ({ t, ending: flag("ending", "group"), file: name("still", k) }))
  : Array.from({ length: count }, (_, k) => k).flatMap((k) => (k < body ? ["body"] : ENDINGS).map((e) => ({ t: k / T.fps, ending: e, file: name(e, k) }))).filter((f) => !fs.existsSync(f.file));
async function work() {
  let w = await open();
  while (todo.length) {
    const f = todo.shift();
    try {
      await within((async () => { await w.page.evaluate(([t, e]) => window.renderAt(t, e), [f.t, f.ending]); await w.page.screenshot({ path: `${f.file}.part`, type: "jpeg", quality: 97 }); })(), 60000);
      fs.renameSync(`${f.file}.part`, f.file);
    } catch (e) {
      if ((f.tries = (f.tries ?? 0) + 1) > 3) throw new Error(`${f.file}: ${e.message}`);
      todo.push(f);
      await within(w.browser.close(), 5000).catch(() => {});
      w = await open();
    }
  }
  await w.browser.close();
}
const ffmpeg = (...args) => execFileSync("ffmpeg", ["-v", "error", "-y", ...args], { stdio: "inherit" });
await Promise.all(Array.from({ length: Math.min(4, todo.length) }, work));
server.close();

if (at) ffmpeg("-i", path.join(dir, "still-%05d.jpg"), "-vf", `scale=${flag("width", 360)}:-1,tile=${Math.min(6, at.length)}x${Math.ceil(at.length / 6)}:padding=4`, "-frames:v", "1", out);
else {
  const wav = path.join(dir, "mix.wav");
  execFileSync("python3", [path.join(HERE, "mix.py"), wav], { stdio: "inherit" });
  for (const ending of ENDINGS) {
    const list = path.join(dir, `${ending}.txt`);
    fs.writeFileSync(list, Array.from({ length: count }, (_, k) => `file '${path.resolve(name(k < body ? "body" : ending, k))}'\nduration ${1 / T.fps}`).join("\n"));
    ffmpeg("-f", "concat", "-safe", "0", "-i", list, "-i", wav, "-vf", `fps=${T.fps},scale=out_color_matrix=bt709:out_range=tv,format=yuv420p`,
      "-c:v", "libx264", "-preset", "slow", "-crf", "19", "-maxrate", "6M", "-bufsize", "12M", "-profile:v", "high",
      "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv",
      "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-t", String(T.end), "-movflags", "+faststart", path.join(out, `${size}-${ending}.mp4`));
  }
}
if (at) fs.rmSync(dir, { recursive: true });
console.log(out);
