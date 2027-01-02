#!/usr/bin/env node
// Times the clip of the best putt as the clip check does: a famous putt, the processor slowed 4 times, from the tap to the finished video.
//
//   node scripts/design/nine-greens-clip-time.mjs [--root <checkout>] [--times 10] [--profile <file>]
//
// Run it alone: nothing else on the machine, or the numbers mean nothing. About a minute. Gives each run, the median and the worst.
// --profile writes where the page's own thread spent its time in one more run, as a .cpuprofile, and prints the top of it.
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { flag, memoryOf, model, openBrowser, player } from "../../eval/nine-greens/page.mjs";

const root = resolve(flag("root", new URL("../..", import.meta.url).pathname)), times = Number(flag("times", 10)), profile = flag("profile"), DAY = "20270106", SLOW = 4;
const m = await model(root), site = await openBrowser(root), v = await site.visitor({ day: DAY, kept: memoryOf({ list: [{ d: "20270105", m: "regular", s: [2, 2, 2, 2, 2, 2, 2, 2, 2], h: 15 }] }), still: true });
await v.open("?m=famous");
await (await player(m, v, { day: DAY, mode: "famous" })).finish(() => ({}));
const cdp = await v.page.createCDPSession();

/** One clip from a fresh page, in ms. */
async function once() {
  await v.open("?m=famous");
  await v.page.waitForSelector("#clip", { visible: true, timeout: 5000 });
  await v.page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "no-preference" }]);
  await v.page.emulateCPUThrottling(SLOW);
  const began = Date.now();
  await v.press("#clip");
  await v.page.waitForFunction(() => !document.querySelector("#clip-video").hidden || /did not work/.test(document.querySelector("#clip-said").textContent), { timeout: 40000, polling: 20 });
  const ms = Date.now() - began;
  await v.page.emulateCPUThrottling(1);
  if (await v.page.$eval("#clip-video", (e) => e.hidden)) throw new Error("the clip did not work");
  return ms;
}

const took = [];
await once(); // the first one warms the browser up
for (let i = 0; i < times; i++) took.push(await once());
const order = [...took].sort((a, b) => a - b), mid = (order[(times - 1) >> 1] + order[times >> 1]) / 2;
if (times) console.log(`${took.join(" ")}\nmedian ${Math.round(mid)} ms, worst ${order.at(-1)} ms, ${times} runs, slowed ${SLOW} times`);
if (profile) {
  await cdp.send("Profiler.enable");
  await cdp.send("Profiler.setSamplingInterval", { interval: 500 });
  await cdp.send("Profiler.start");
  const ms = await once(), { profile: got } = await cdp.send("Profiler.stop"), by = new Map(), names = new Map(got.nodes.map((n) => [n.id, `${n.callFrame.functionName || "(no name)"} ${n.callFrame.url.split("/").pop()}:${n.callFrame.lineNumber + 1}`]));
  got.samples.forEach((id, i) => by.set(names.get(id), (by.get(names.get(id)) ?? 0) + got.timeDeltas[i] / 1000));
  writeFileSync(profile, JSON.stringify(got));
  console.log(`profiled: ${ms} ms\n${[...by].sort((a, b) => b[1] - a[1]).slice(0, 22).map(([n, t]) => `${t.toFixed(0).padStart(6)} ms  ${n}`).join("\n")}`);
}
await site.close();
