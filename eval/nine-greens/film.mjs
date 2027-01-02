#!/usr/bin/env node
// Films one first putt, frame by frame, to judge motion: the roll, the drop, a near miss, and what shows after.
//
//   node eval/nine-greens/film.mjs --out <folder> [--putt drop|near] [--hole 5] [--day 20270102] [--view 2d|3d] [--size 390x664] [--root <checkout>]
//
// Writes each painted frame as <milliseconds>.jpg and strip.png, 16 of them from the last stretch of the roll on. About 15 seconds.
// This machine draws 3D in software, so the frames show what happens and say nothing about how smooth it is.
// Set FONTS_FROM first (fonts.mjs).
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { flag, memoryOf, model, openBrowser, player, roundOf, sleep } from "./page.mjs";

const out = flag("out"), what = flag("putt", "near"), view = flag("view", "2d"), day = flag("day", "20270102"), done = Number(flag("hole", 5)) - 1;
if (!out || !["drop", "near"].includes(what)) throw new Error("name a folder with --out, and --putt drop or near");
if (!process.env.FONTS_FROM) console.error("FONTS_FROM is not set: the words are in a stand-in font");
mkdirSync(out, { recursive: true });
const root = resolve(flag("root", new URL("../..", import.meta.url).pathname)), [width, height] = flag("size", "390x664").split("x").map(Number);
const m = await model(root), site = await openBrowser(root), digits = "2".repeat(done);
const v = await site.visitor({ size: [width, height, true], day, kept: memoryOf({ rounds: digits ? { [`${day}:regular`]: roundOf(digits, { rules: m.rulesFor(day).key }) } : {} }) });
await v.open(`?view=${view}${view === "3d" ? "&fps=1&q=1" : ""}`);
if (view === "3d") await v.page.waitForFunction(() => window.nineView?.view === "3d", { timeout: 20000, polling: 100 });
await v.page.addStyleTag({ content: "#fps { display: none !important }" });
await sleep(800);
const me = await player(m, v, { day, holes: [...digits].map(Number) });

/** The pull whose ball stays out and passes nearest to the middle of the hole. */
async function nearest() {
  const { h } = await v.where(), { cup } = (await m.deal(day, "regular")).holes[done], [x, y] = me.travel(me.want(), h);
  let best = null;
  for (let side = -40; side <= 40; side++) {
    const pull = [x + side, y + 2], r = me.expect(pull, h);
    if (!r || r.holed) continue;
    const gap = Math.min(...r.path.map((p) => Math.hypot(p[1] - cup[0], p[2] - cup[1])));
    if (!best || gap < best.gap) best = { pull, gap };
  }
  if (!best) throw new Error("no pull on this hole stays out");
  return best;
}
const miss = what === "near" ? await nearest() : null;

const c = await v.page.createCDPSession(), frames = [];
c.on("Page.screencastFrame", (f) => { frames.push([f.metadata.timestamp * 1000, f.data]); c.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {}); });
await c.send("Page.startScreencast", { format: "jpeg", quality: 80, everyNthFrame: 1 });
const { r } = await me.putt({ ...(miss ? { exact: miss.pull } : {}), check: false });
if (r.holed !== (what === "drop")) throw new Error(`asked for a ${what} and the ball was ${r.holed ? "holed" : "left out"}`);
await v.until(["rest", "aim"]);
const words = await v.text("#call");
await sleep(2000);
await c.send("Page.stopScreencast");
const t0 = frames[0][0], film = frames.map(([t, data]) => ({ ms: Math.round(t - t0), data }));
for (const { ms, data } of film) writeFileSync(join(out, `${String(ms).padStart(6, "0")}.jpg`), Buffer.from(data, "base64"));

const end = film.at(-1).ms, from = Math.max(0, end - 4000), picks = Array.from({ length: 16 }, (_, k) => film.findLast((f) => f.ms <= from + (k * (end - from)) / 15) ?? film[0]);
await v.page.setViewport({ width: 1600, height: 900 });
await v.page.setContent(`<style>body{margin:0;display:grid;grid-template-columns:repeat(8,1fr);gap:4px;font:14px sans-serif}img{width:100%;display:block}</style>${picks.map((f) => `<div>${f.ms} ms<img src="data:image/jpeg;base64,${f.data}"></div>`).join("")}`);
await v.page.screenshot({ path: join(out, "strip.png"), fullPage: true });
console.log(JSON.stringify({ putt: what, view, hole: done + 1, frames: film.length, ms: end, passedAtInches: miss ? +(miss.gap / m.G.IN).toFixed(1) : null, words }));
await v.close();
await site.close();
