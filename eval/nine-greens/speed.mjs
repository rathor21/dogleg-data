#!/usr/bin/env node
// Frame times of a roll at phone size with the processor slowed 4 times, the weight of the page and the memory after some rounds.
//
//   node eval/nine-greens/speed.mjs [--root <checkout>] [--view 2d|3d] [--json <file>] [--gate]
//
// CONTRACT.md, item 6: a median of 30 frames a second over the roll, and no frame over 250 ms at the cut to the cup.
// This machine has no graphics chip, so it draws WebGL in software. The numbers say nothing about how fast a real phone draws it.
// Run it alone: other work on the machine shows up as slow frames. It prints the load.
import { writeFileSync } from "node:fs";
import { loadavg } from "node:os";
import { resolve } from "node:path";
import { flag, memoryOf, model, openBrowser, player, roundOf, sleep } from "./page.mjs";

const root = resolve(flag("root", new URL("../..", import.meta.url).pathname)), view = flag("view"), q = view ? `?view=${view}&fps=1` : ""; // the levels are free, so a slow machine steps down as a slow phone would
const m = await model(root), site = await openBrowser(root), day = m.G.dayName(m.G.dayNumber(m.RULES[1].from) + 9), out = { view: view ?? "default", load: +loadavg()[0].toFixed(1), rolls: [] };
const WATCH = `(() => { window.__frames = []; let last = null; const look = (t) => { if (last !== null) window.__frames.push([t, t - last, document.getElementById("play")?.dataset.phase]); last = t; requestAnimationFrame(look); }; requestAnimationFrame(look); })()`;

{ // the weight, by a first visit
  const v = await site.visitor({ day, kept: memoryOf() }), files = [];
  v.page.on("response", async (r) => { const size = await r.buffer().then((b) => b.length, () => 0); files.push([new URL(r.url()).pathname, size]); });
  await v.open(q);
  await sleep(1500);
  const kb = (of) => Math.round(files.filter(([f]) => of(f)).reduce((a, [, n]) => a + n, 0) / 1024);
  out.weight = { files: files.length, totalKb: kb(() => true), scriptKb: kb((f) => f.endsWith(".js")), dataKb: kb((f) => f.endsWith(".json")) };
  await v.close();
}
const median = (v) => v.toSorted((a, b) => a - b)[v.length >> 1];
for (const [digits, off] of [["", {}], ["212", {}], ["2122212", {}], ["212", { pace: 1.2 }], ["21222122", {}]]) {
  const v = await site.visitor({ day, before: WATCH, slow: 4, kept: memoryOf({ rounds: digits ? { [`${day}:regular`]: roundOf(digits, { rules: m.rulesFor(day).key }) } : {} }) });
  await v.open(q);
  const me = await player(m, v, { day, holes: [...digits].map(Number) });
  await sleep(1500);
  await v.page.evaluate(() => { window.__frames.length = 0; });
  const shown = () => v.page.evaluate(() => (window.nineView ? `${window.nineView.view} level ${window.nineView.level}` : "2d")), before = await shown(), { r } = await me.putt(off);
  await v.until(["rest"], 60000);
  const frames = (await v.page.evaluate(() => window.__frames)).filter((f) => f[2] === "roll").map((f) => f[1]).slice(1);
  out.rolls.push({ view: `${before} to ${await shown()}`, hole: digits.length + 1, holed: r.holed, frames: frames.length, medianMs: +median(frames).toFixed(1), p95Ms: +frames.toSorted((a, b) => a - b)[Math.floor(frames.length * 0.95)].toFixed(1), worstMs: +Math.max(...frames).toFixed(1) });
  await v.close();
}
{ // memory: the same browser plays on, and what it holds must level off
  const v = await site.visitor({ day, still: true, kept: memoryOf() }), session = await v.page.createCDPSession();
  await v.open(q);
  out.heapMb = [];
  if (view === "3d") await v.open(`${q}&q=1`); // held in 3D, or the memory of the 2D view is what this measures
  for (let round = 0; round < 4; round++) {
    const me = await player(m, v, { day });
    while (!me.over()) { const { down } = await me.putt({ again: round > 0, check: false }); await me.onward(down); }
    await session.send("HeapProfiler.collectGarbage");
    const { JSHeapUsedSize, Nodes } = await v.page.metrics();
    if (view === "3d") (out.deepAfterRound ??= []).push(await v.page.evaluate(() => [window.nineView.view, window.nineView.counts?.textureBytes, window.nineView.counts?.bufferBytes]));
    out.heapMb.push([+(JSHeapUsedSize / 1048576).toFixed(1), Nodes]);
    if (round < 3) { if (!await v.page.$eval("#more", (e) => e.open)) await v.press("#more > summary"); await v.press("#again"); await v.until(["aim"]); }
  }
  await v.close();
}
await site.close();
console.log(`view ${out.view}, load ${out.load} on this machine\nweight: ${JSON.stringify(out.weight)}`);
for (const r of out.rolls) console.log(`hole ${r.hole}${r.holed ? ", holed" : ""}, ${r.view}: median ${r.medianMs} ms (${Math.round(1000 / r.medianMs)} a second), 95% under ${r.p95Ms}, worst ${r.worstMs}, ${r.frames} frames`);
console.log(`heap MB and page nodes after rounds 1 to 4: ${out.heapMb.map((h) => h.join(" / ")).join(", ")}`);
if (out.deepAfterRound) console.log(`3D after each round (view, texture bytes, buffer bytes): ${out.deepAfterRound.map((d) => d.join(" ")).join(" | ")}`);
if (flag("json")) writeFileSync(flag("json"), `${JSON.stringify(out, null, 1)}\n`);
if (process.argv.includes("--gate")) {
  const bad = [...out.rolls.filter((r) => r.medianMs > 34).map((r) => `hole ${r.hole}: median ${r.medianMs} ms`), ...out.rolls.filter((r) => r.worstMs > 250).map((r) => `hole ${r.hole}: a frame of ${r.worstMs} ms`), ...(out.heapMb[3][0] > out.heapMb[1][0] * 1.25 + 2 ? [`the heap grows: ${JSON.stringify(out.heapMb)}`] : [])];
  console.log(bad.join("\n") || "the speed rule holds");
  process.exitCode = bad.length ? 1 : 0;
}
