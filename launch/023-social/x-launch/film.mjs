#!/usr/bin/env node
/*
 * Films the famous 9th hole of a day of Nine Greens, 1024 x 1280, for X. That size has gone through the relay.
 *   node film.mjs <YYYYMMDD> <out.mp4>       about 90 seconds
 *   node film.mjs <YYYYMMDD> <out.png>       a sheet of stills, about 20 seconds
 * It plays the real page on a clock that moves one frame at a time, so a slow machine still films smooth motion.
 * The putt comes from the game's own solver and the first eight scores are filler: never call it a person's round.
 * Needs the repo's packages, Playwright (a global install will do), ffmpeg, and python3 with numpy for the sound.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { KEY, memoryOf, model, player, roundOf } from "../../../eval/nine-greens/page.mjs";

const [day, out] = process.argv.slice(2);
if (!/^\d{8}$/.test(day ?? "") || !/\.(mp4|png)$/.test(out ?? "")) { console.error("usage: node film.mjs 20270101 out.mp4 | out.png"); process.exit(2); }
const HERE = import.meta.dirname, SITE = path.resolve(HERE, "../../../site"), stills = out.endsWith(".png");
const FPS = 30, WIDE = 450, TALL = 661, CLIP = { x: 0, y: 104, width: WIDE, height: 514 }; // from the hole's sign to the foot of the green
const BAR = 110; // pixels under the game, for the question and the address
const TALE = 2.2, LOOK = 1.4, DRAW = 36, HOLD = 15, END = 3.4; // seconds, but frames for the thumb
const FILLER = "21221221";

const FONTS = fs.readFileSync(path.join(HERE, "../nye-story/fonts.css"), "utf8").replace(/url\((fonts\/[^)]+)\)/g, (_, f) => `url(data:font/woff2;base64,${fs.readFileSync(path.join(HERE, "../nye-story", f)).toString("base64")})`);

const load = (from) => { try { return createRequire(from)("playwright"); } catch { return null; } };
const pw = load(import.meta.url) ?? load(`${execFileSync("npm", ["root", "-g"], { encoding: "utf8" }).trim()}/`);
if (!pw) { console.error("Playwright is not installed"); process.exit(1); }

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp" };
const server = http.createServer((req, res) => {
  const file = path.join(SITE, decodeURIComponent(new URL(req.url, "http://x").pathname).replace(/\/$/, "/index.html"));
  if (!file.startsWith(SITE + path.sep) || !fs.statSync(file, { throwIfNoEntry: false })?.isFile()) return res.writeHead(404).end();
  res.writeHead(200, { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nine-film-")), browser = await pw.chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });

try {
  const context = await browser.newContext({ viewport: { width: WIDE, height: TALL }, deviceScaleFactor: stills ? 1 : 2.4, hasTouch: true, isMobile: true, timezoneId: "America/New_York" });
  const page = await context.newPage(), cdp = await context.newCDPSession(page);
  const at = (minute) => new Date(Date.UTC(+day.slice(0, 4), +day.slice(4, 6) - 1, +day.slice(6), 15, minute));
  await page.addInitScript(([key, text]) => localStorage.setItem(key, text), [KEY, JSON.stringify(memoryOf({ rounds: { [`${day}:regular`]: roundOf(FILLER, { rules: 2 }) } }))]);
  await page.clock.install({ time: at(0) });
  await page.goto(`http://127.0.0.1:${server.address().port}/nine-greens/?view=3d&q=4`);
  await page.waitForSelector("#tale-go");
  await page.waitForFunction(() => document.getElementById("land"), null, { timeout: 20000 }); // the 3D view
  await page.waitForTimeout(3000); // it warms up behind the story
  await page.evaluate(() => {
    const dot = Object.assign(document.createElement("div"), { id: "thumb" });
    dot.style.cssText = "position:fixed;z-index:99;width:44px;height:44px;margin:-22px;border-radius:50%;background:rgba(255,255,255,.45);border:2px solid #fff;box-shadow:0 1px 6px rgba(0,0,0,.4);pointer-events:none;opacity:0";
    document.body.append(dot);
  });
  await page.clock.pauseAt(at(10));

  const bar = await context.newPage(); // the strip under the game
  await bar.goto(`http://127.0.0.1:${server.address().port}/nine-greens/`);
  await bar.setContent(`<link rel="stylesheet" href="/assets/css/dd.css"><style>${FONTS}body{margin:0;background:#073a28}div{display:flex;align-items:center;justify-content:space-between;box-sizing:border-box;width:427px;height:46px;padding:0 15px;color:#fff;font:600 12.5px var(--text)}b{font:400 24px/1 var(--display);color:#f6b3c6}</style><div><b>What handicap do you putt like?</b>doglegdata.com/nine-greens</div>`);
  await bar.evaluate(() => Promise.all([document.fonts.load('400 24px "League Gothic"'), document.fonts.load('600 12px "Libre Franklin"')]));
  await bar.screenshot({ path: path.join(tmp, "bar.png"), clip: { x: 0, y: 0, width: 427, height: 46 } });
  await bar.close();
  await page.bringToFront();

  let n = 0, owed = 0;
  const marks = {}, mark = (name) => { marks[name] = n / FPS; };
  async function frame() {
    owed += 1000 / FPS;
    const ms = Math.floor(owed);
    owed -= ms;
    await page.clock.runFor(ms);
    await page.evaluate((step) => { for (const a of document.getAnimations()) { a.pause(); a.currentTime = (a.currentTime ?? 0) + step; } }, ms); // CSS has a clock of its own
    if (!stills || n % 15 === 0) await page.screenshot({ path: path.join(tmp, `${String(stills ? n / 15 : n).padStart(5, "0")}.jpg`), type: "jpeg", quality: 95, clip: CLIP });
    n++;
  }
  const wait = async (seconds) => { for (let i = Math.round(seconds * FPS); i > 0; i--) await frame(); };
  const thumb = (x, y, on) => page.evaluate(([l, t, o]) => Object.assign(document.getElementById("thumb").style, { left: `${l}px`, top: `${t}px`, opacity: o }), [x, y, on ? 1 : 0]);
  const touch = (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: Math.round(x), y: Math.round(y) }] });

  await wait(TALE);
  mark("go");
  await page.evaluate(() => document.getElementById("tale-go").click());
  await wait(LOOK);
  mark("pull");
  const box = await page.evaluate(() => { const r = document.getElementById("view").getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  const me = await player(await model(), { page }, { day, holes: [...FILLER].map(Number) }), px = me.travel(me.want(), box.h);
  if (!me.expect(px, box.h)?.holed) throw new Error("the solver's putt does not go in");
  const x = box.x + box.w * 0.7, y = box.y + box.h * 0.5;
  await touch("touchStart", x, y);
  for (let i = 1; i <= DRAW; i++) {
    const u = i / DRAW, e = u * u * (3 - 2 * u), to = [x + px[0] * e + (i < DRAW ? Math.sin(u * Math.PI) * 14 : 0), y + px[1] * e]; // a thumb does not pull in a straight line
    await touch("touchMove", ...to);
    await thumb(...to, true);
    await frame();
  }
  for (let i = 0; i < HOLD; i++) await frame();
  await touch("touchEnd");
  await thumb(0, 0, false);
  mark("hit");
  const phase = () => page.evaluate(() => document.getElementById("play").dataset.phase);
  while (await phase() === "roll" && n < 900) await frame();
  mark("rest");
  const said = await page.evaluate(() => document.getElementById("call").textContent);
  if (!/^You made it/.test(said.trim())) throw new Error(`the putt was missed: "${said}"`);
  await wait(END);
  mark("end");

  const ffmpeg = (...args) => execFileSync("ffmpeg", ["-v", "error", "-y", ...args], { stdio: "inherit" }), frames = path.join(tmp, "%05d.jpg");
  if (stills) ffmpeg("-i", frames, "-vf", `scale=270:-1,tile=8x${Math.ceil(n / 15 / 8)}:padding=4`, "-frames:v", "1", out);
  else {
    const wav = path.join(tmp, "mix.wav");
    execFileSync("python3", [path.join(HERE, "sound.py"), JSON.stringify(marks), wav], { stdio: "inherit" });
    ffmpeg("-framerate", String(FPS), "-i", frames, "-i", path.join(tmp, "bar.png"), "-i", wav,
      "-filter_complex", `[0:v]scale=1024:${1280 - BAR}:flags=lanczos[game];[1:v]scale=1024:${BAR}:flags=lanczos[bar];[game][bar]vstack,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[v]`, "-map", "[v]", "-map", "2:a",
      "-c:v", "libx264", "-preset", "slow", "-crf", "21", "-maxrate", "10M", "-bufsize", "20M", "-profile:v", "high",
      "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-shortest", "-movflags", "+faststart", out);
  }
  console.log(`${out}: ${(n / FPS).toFixed(1)} s, "${said.replace(/\s+/g, " ")}"`);
} finally {
  await browser.close();
  server.close();
  fs.rmSync(tmp, { recursive: true });
}
