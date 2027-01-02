#!/usr/bin/env node
// Plays rounds of Nine Greens, makes the clip of the best putt and plays the file back.
//
//   node scripts/design/nine-greens-clip-check.mjs [--root <checkout>] [--out <folder for the clips and pictures>]
//
// Under a minute. Exit 1 when something is wrong. It fails if the button shows where no clip can be made or for a round this browser did not play, if the clip is
// of another putt than the best, tells the end before the ball stops, has words under 56 px, takes 5 s on a processor slowed 4 times, does not
// play back at 1080 x 1350, if anything is sent while it is made, or if the box leaves a screen.
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { flag, memoryOf, model, openBrowser, player, sleep } from "../../eval/nine-greens/page.mjs";

const root = resolve(flag("root", new URL("../..", import.meta.url).pathname)), out = flag("out"), DAY = "20270106", MOST_MS = 5000;
if (out) mkdirSync(out, { recursive: true });
const m = await model(root), site = await openBrowser(root), faults = [], timed = [];
const check = (name, ok, got = "") => { if (!ok) faults.push(`${name}${got === "" ? "" : `: ${JSON.stringify(got)}`}`); };
const played = memoryOf({ list: [{ d: "20270105", m: "regular", s: [2, 2, 2, 2, 2, 2, 2, 2, 2], h: 15 }] });
const before = (mode) => (mode === "major" ? { ...played, list: [...played.list, { ...played.list[0], d: DAY }] } : played);
const SCREENS = [[320, 568], [375, 553], [390, 664], [390, 844], [568, 320], [844, 390], [820, 1180], [1440, 900]];

/** In the page before it loads: what is written on the clip and at which frame, and a share sheet that keeps what it got. */
const spy = () => {
  const write = CanvasRenderingContext2D.prototype.fillText, log = window.log = { frames: 0, words: [] };
  CanvasRenderingContext2D.prototype.fillText = function (text, ...at) {
    if (this.canvas.height === 1350) log.words.push({ text, px: parseInt(/(\d+)px/.exec(this.font)[1], 10), at: log.frames, in: text.length && this.measureText(text).width <= 1080 - 112 + 1 });
    return write.call(this, text, ...at);
  };
  const encode = window.VideoEncoder?.prototype.encode;
  if (encode) VideoEncoder.prototype.encode = function (...a) { log.frames++; return encode.apply(this, a); };
  navigator.canShare = () => true;
  navigator.share = async (sent) => { window.sent = { type: sent.files[0].type, name: sent.files[0].name, bytes: sent.files[0].size, text: sent.text }; };
};
const madeClip = (v) => v.page.waitForFunction(() => !document.querySelector("#clip-video").hidden || /did not work/.test(document.querySelector("#clip-said").textContent), { timeout: 40000, polling: 20 });

/** Plays the file in the page: its size and length, and how far the picture moves between two moments. */
const playBack = (v) => v.page.evaluate(async () => {
  const video = Object.assign(document.createElement("video"), { muted: true, src: document.querySelector("#clip-video").src });
  await new Promise((done, fail) => { video.onloadeddata = done; video.onerror = () => fail(new Error(video.error.message)); });
  const c = Object.assign(document.createElement("canvas"), { width: 270, height: 338 }).getContext("2d", { willReadFrequently: true });
  const at = async (t) => {
    video.currentTime = t;
    await new Promise((done) => { video.onseeked = done; });
    c.drawImage(video, 0, 0, 270, 338);
    return c.getImageData(0, 0, 270, 338).data;
  };
  const differ = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) n += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 90; return n; };
  const long = video.duration, [first, rolling, last] = [await at(0), await at(1.6), await at(long - 0.1)], panel = 4 * (270 * 330 + 4);
  return { width: video.videoWidth, height: video.videoHeight, long, rolled: differ(first, rolling), ended: differ(rolling, last), panel: [...last.slice(panel, panel + 3)] };
});

async function clipOf(mode, { size = "phone", slow = 0, hands = () => ({}), name = mode, still = true }) {
  const v = await site.visitor({ size, day: DAY, kept: before(mode), still: true, before: spy }), is = (what, ok, got) => check(`${name}, ${what}`, ok, got);
  await v.open(mode === "regular" ? "" : `?m=${mode}`);
  const me = await player(m, v, { day: DAY, mode });
  let n = 0;
  await me.finish(() => (me.strokes ? {} : hands(n++)));
  await v.page.waitForSelector("#clip", { visible: true, timeout: 4000 }).catch(() => {});
  const { holes } = await me.round(), holed = holes.filter((h) => h.holed), near = Math.min(...holes.map((h) => Math.hypot(h.x, h.y))) / 0.0254;
  const label = await v.text("#clip");
  is("the button", label === "Share a video of my best putt", label);
  if (!still) await v.page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "no-preference" }]);
  if (slow) await v.page.emulateCPUThrottling(slow);
  const asked = [];
  v.page.on("request", (r) => asked.push(r.url()));
  const began = Date.now();
  await v.press("#clip");
  await madeClip(v);
  const ms = Date.now() - began;
  if (slow) await v.page.emulateCPUThrottling(1);
  timed.push(`${name}${slow ? `, slowed ${slow} times` : ""} ${(ms / 1000).toFixed(1)} s`);
  is("the time to make it", ms < MOST_MS, ms);
  const strange = asked.filter((u) => !/^(blob|data):/.test(u) && !/\/nine-greens\/(film|mp4)\.js$/.test(u));
  is("nothing else is asked for or sent", !strange.length, strange);
  const got = await playBack(v), { words, frames } = await v.page.evaluate(() => window.log), clip = words.filter((w) => w.at > 0 || /feet to|footer/.test(w.text)), said = await v.text("#clip-said");
  is("it plays back", got.width === 1080 && got.height === 1350 && Math.abs(got.long - frames / 30) < 0.05 && got.long > 3 && got.long < 20, got);
  is("the ball moves, and the end is another picture", got.rolled > 20 && got.ended > 200, got);
  is("the dark panel keeps its color", [7, 58, 40].every((c, k) => Math.abs(got.panel[k] - c) <= 6), got.panel);
  const end = clip.find((w) => /^I (holed|left)/.test(w.text)), open = clip.find((w) => /feet to the hole|’s \d+-footer/.test(w.text));
  is("the words", said === end?.text && (holed.length ? end.text.includes(`${Math.max(...holed.map((h) => h.ft))}-footer`) : Math.abs(near - (/(?:(\d+) ft )?(\d+) in/.exec(end.text) ?? []).slice(1).reduce((a, d) => 12 * a + Number(d ?? 0), 0)) <= 0.51), [said, near]);
  is("the end stays open until the ball has stopped", open?.at === 0 && end?.at > frames * 0.4, [open, end, frames]);
  is("words under 56 px or off the picture", clip.every((w) => w.px >= 56 && w.in) && !/undefined|NaN|null/.test(clip.map((w) => w.text).join()), clip);
  for (const [width, height] of v.touch ? SCREENS : []) {
    await v.page.setViewport({ width, height, isMobile: true, hasTouch: true });
    const fit = await v.page.evaluate(() => { const r = (id) => document.getElementById(id).getBoundingClientRect(), box = r("clip-box"), video = r("clip-video"); return { inside: box.left >= 0 && box.top >= 0 && box.right <= innerWidth && box.bottom <= innerHeight, close: r("clip-close").bottom <= box.bottom && r("clip-close").height >= 44, wide: video.width, ratio: video.width / video.height }; });
    is(`${width} x ${height}, the box`, fit.inside && fit.close && fit.wide >= 150 && Math.abs(fit.ratio - 0.8) < 0.01, fit);
    if (out) await v.page.screenshot({ path: join(out, `${name}-${width}x${height}.png`) });
  }
  if (out) writeFileSync(join(out, `${name}.mp4`), Buffer.from(await v.page.evaluate(async () => { const b = new Uint8Array(await (await fetch(document.querySelector("#clip-video").src)).arrayBuffer()); let s = ""; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); }), "base64"));
  if (v.touch) {
    await v.page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
    await v.press("#clip-send");
    const sent = await v.page.evaluate(() => window.sent);
    is("the share sheet", sent?.type === "video/mp4" && /\.mp4$/.test(sent.name) && sent.bytes > 1e5 && sent.bytes < 16e6 && /^https:\/\/doglegdata\.com\/nine-greens\/beat\/(famous-)?\d+\/\?d=\d{8}/.test(sent.text), sent);
  } else is("a laptop saves it", await v.page.$eval("#clip-save", (a) => !a.hidden && a.download === "nine-greens-putt.mp4" && a.href.startsWith("blob:")) && (await v.text("#clip-send")) === "");
  await v.press("#clip-close");
  is("closing goes back to the button", await v.page.evaluate(() => !document.getElementById("clip-box").open && document.activeElement.id === "clip"));
  const made = frames;
  await v.press("#clip");
  await sleep(200);
  is("the same clip is not made twice", (await v.page.evaluate(() => window.log.frames)) === made && (await v.text("#clip-said")) === said);
  const kept = await v.kept();
  await v.open(mode === "regular" ? "" : `?m=${mode}`);
  await v.page.waitForSelector("#clip", { visible: true, timeout: 4000 }).catch(() => is("the button after a reload", false));
  is("no errors", !v.errors.length, v.errors);
  await v.close();
  return kept;
}

/** Browsers and rounds without a clip, one that breaks, and a box closed halfway. */
async function others(kept) {
  const open = async (query, before, run) => {
    const v = await site.visitor({ day: DAY, kept, still: true, before });
    await v.open(query);
    await v.until(["over"]);
    await sleep(300);
    await run(v);
    check(`${query || before}, no errors`, !v.errors.length, v.errors);
    await v.close();
  };
  const hidden = (name) => async (v) => check(`${name}: no button`, (await v.text("#clip")) === "" && (await v.text("#share")) !== "");
  await Promise.all([
    open("", () => { delete window.VideoEncoder; }, hidden("a browser without an encoder")),
    open("", () => { VideoEncoder.isConfigSupported = async () => ({ supported: false }); }, hidden("no H.264")),
    open(`?r=121222121&d=${DAY}`, spy, hidden("an example round")),
    open("", () => { VideoEncoder.prototype.encode = () => { throw new Error("no"); }; }, async (v) => {
      await v.press("#clip");
      await madeClip(v);
      check("a clip that fails says so", /did not work/.test(await v.text("#clip-said")) && (await v.text("#clip-send, #clip-save")) === "", await v.text("#clip-box"));
    }),
    open("", spy, async (v) => {
      await v.page.emulateCPUThrottling(6);
      await v.press("#clip");
      await v.page.waitForFunction(() => window.log.frames > 5, { polling: 10 });
      await v.press("#clip-close");
      await v.page.emulateCPUThrottling(1);
      await sleep(300);
      const at = await v.page.evaluate(() => window.log.frames);
      await sleep(500);
      check("closed halfway: the work stops", at < 150 && (await v.page.evaluate(() => window.log.frames)) === at, at);
      await v.press("#clip");
      await madeClip(v);
      check("closed halfway: it can be made again", /^I /.test(await v.text("#clip-said")), await v.text("#clip-said"));
    }),
  ]);
}

const run = (fn) => fn().catch((e) => faults.push(String(e.stack ?? e)));
await Promise.all([
  run(async () => others(await clipOf("regular", { hands: (n) => (n % 2 ? {} : { pace: 0.5 }) }))),
  run(() => clipOf("major", { size: "desktop", name: "major, no putt holed", hands: () => ({ pace: 0.7 }) })),
]);
await run(() => clipOf("famous", { slow: 4, still: false })); // alone, so the time is its own
await site.close();
console.log(faults.length ? faults.map((f) => `FAIL ${f}`).join("\n") : `PASS the clip of the best putt: made, played back, sent and saved. ${timed.join(", ")}`);
process.exit(faults.length ? 1 : 0);
