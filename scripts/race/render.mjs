#!/usr/bin/env node
// Renders the ranking race videos from launch/races/data/.
//
//   node scripts/race/render.mjs                       every race, to launch/races/video/<id>.mp4
//   node scripts/race/render.mjs tour-wins majors      some races
//   node scripts/race/render.mjs tour-wins --at 0,9,30 a sheet of stills, to <out>/<id>.png
//   --out <folder>   write somewhere else
//
// A race takes about 20 seconds on four cores. Needs Playwright (a global install will do) and ffmpeg.

import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, readFileSync, readdirSync } from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { FPS, H, W } from "./draw.js";

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, "../..");
const DATA = path.join(ROOT, "launch/races/data"), FONTS = path.join(ROOT, "launch/023-social/nye-story");
const args = process.argv.slice(2);
const option = (name) => { const i = args.indexOf(`--${name}`); return i < 0 ? null : args.splice(i, 2)[1]; };
const stills = option("at")?.split(",").map(Number), out = option("out") ?? path.join(ROOT, "launch/races/video");
const ids = args.length ? args : readdirSync(DATA).map((f) => path.basename(f, ".json"));

const globals = execFileSync("npm", ["root", "-g"], { encoding: "utf8" }).trim();
const load = (from) => { try { return createRequire(from)("playwright"); } catch { return null; } };
const pw = load(import.meta.url) ?? load(`${globals}/`);
if (!pw) throw new Error("Playwright is not installed");

const PAGE = `<!DOCTYPE html><link rel="stylesheet" href="/fonts.css"><canvas width="${W}" height="${H}"></canvas>
<script type="module">
  import * as race from "/draw.js";
  await Promise.all(['400 40px "League Gothic"', '600 20px "Libre Franklin"', '800 20px "Libre Franklin"'].map((f) => document.fonts.load(f)));
  const ctx = document.querySelector("canvas").getContext("2d", { willReadFrequently: true });
  let data, frames;
  window.start = (d) => { data = d; frames = race.plan(d); return frames.length; };
  window.frame = (f) => { race.draw(ctx, data, frames[Math.min(f, frames.length - 1)]); return ctx.canvas.toDataURL("image/jpeg", 1).split(",")[1]; };
  window.ready = [...document.fonts].filter((f) => f.status === "loaded").length;
</script>`;
const TYPES = { ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2" };
const server = http.createServer((req, res) => {
  if (req.url === "/") return res.writeHead(200, { "content-type": "text/html" }).end(PAGE);
  const from = req.url === "/draw.js" ? HERE : FONTS, type = TYPES[path.extname(req.url)];
  if (!type || req.url.includes("..")) return res.writeHead(404).end();
  res.writeHead(200, { "content-type": type }).end(readFileSync(path.join(from, req.url)));
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));

const browser = await pw.chromium.launch();
const pages = await Promise.all(Array.from({ length: 4 }, async () => {
  const page = await browser.newPage();
  page.on("pageerror", (e) => { console.error("page:", e.message); process.exitCode = 1; });
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.waitForFunction(() => window.ready >= 3, null, { timeout: 15_000 });
  return page;
}));

/** Runs ffmpeg on frames in order. Four pages draw them, each one every fourth frame. */
async function encode(frames, options, file) {
  const ffmpeg = spawn("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-", ...options, file], { stdio: ["pipe", "inherit", "inherit"] });
  const closed = once(ffmpeg, "close");
  for (let k = 0; k < frames.length; k += pages.length) {
    const drawn = await Promise.all(frames.slice(k, k + pages.length).map((f, i) => pages[i].evaluate((n) => window.frame(n), f)));
    for (const jpeg of drawn) if (!ffmpeg.stdin.write(Buffer.from(jpeg, "base64"))) await once(ffmpeg.stdin, "drain");
  }
  ffmpeg.stdin.end();
  const [code] = await closed;
  if (code !== 0) throw new Error(`ffmpeg stopped with ${code} on ${file}`);
}

mkdirSync(out, { recursive: true });
for (const id of ids) {
  const race = JSON.parse(readFileSync(path.join(DATA, `${id}.json`), "utf8"));
  const [count] = await Promise.all(pages.map((p) => p.evaluate((d) => window.start(d), race)));
  if (stills) {
    const across = Math.min(4, stills.length);
    await encode(stills.map((s) => Math.round(s * FPS)), ["-vf", `scale=512:-1,tile=${across}x${Math.ceil(stills.length / across)}:padding=6`, "-frames:v", "1"], path.join(out, `${id}.png`));
  } else {
    // X asks for H.264 High, 4:2:0, a closed GOP and 60 fps or less: docs.x.com/x-api/media/quickstart/best-practices
    await encode(Array.from({ length: count }, (_, f) => f), ["-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-profile:v", "high",
      "-g", "60", "-flags", "+cgop", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv", "-movflags", "+faststart"], path.join(out, `${id}.mp4`));
  }
  console.log(`${id}: ${(count / FPS).toFixed(1)} s`);
}
await browser.close();
server.close();
