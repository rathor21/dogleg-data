#!/usr/bin/env node
// Scrolls the page on how a real green gets into the game, on ten screens and with less motion.
//   FONTS_FROM=<folder> node scripts/design/real-greens-check.mjs
// It needs the site's fonts: set FONTS_FROM as eval/nine-greens/page.mjs says, or it exits 2. A stand-in font is taller and moves the red number.
// About 20 s. Exit 1 when a step does not change the picture, a picture moves while nobody scrolls, less motion shows anything between two
// steps, a green does not open, any green's number is cut by the bottom of the first screen, or a failed load says nothing.
import { model, openBrowser } from "../../eval/nine-greens/page.mjs";

if (!process.env.FONTS_FROM) {
  console.log("The real green was not checked: set FONTS_FROM to a folder with the Google stylesheet as f.css and its font files.");
  process.exit(2);
}
const root = new URL("../..", import.meta.url).pathname, DAY = "20270106", site = await openBrowser(root), faults = [];
await model(root);
const shot = (page) => page.$eval("#picture", (c) => { const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let h = 0; for (let k = 0; k < d.length; k += 97) h = (h * 31 + d[k]) | 0; return h; });
const pause = (page) => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done)))));
const to = async (page, k, share) => { // the step's heading at this share of the screen
  await page.evaluate((k, share) => scrollTo(0, document.querySelectorAll(".stop")[k].getBoundingClientRect().top + scrollY - innerHeight * share), k, share);
  await pause(page);
};

async function one(size, still) {
  const name = `${size.slice(0, 2).join("x")}${still ? ", less motion" : ""}`, bad = (what) => faults.push(`${name}: ${what}`), v = await site.visitor({ size, day: DAY, still });
  try {
    const open = async (query = "") => {
      await v.page.goto(`${v.base}/real-greens/${query}`, { waitUntil: "networkidle0" });
      await pause(v.page);
    };
    await open();
    if (!await v.page.evaluate(async () => { await document.fonts.ready; return ["League Gothic", "Libre Franklin"].every((name) => [...document.fonts].some((f) => f.family.replace(/"/g, "") === name && f.status === "loaded")); })) bad("the site's fonts did not load");
    const number = () => v.page.$eval("#heights", (e) => ({ text: e.textContent, room: Math.floor(innerHeight - e.getBoundingClientRect().bottom) })), first = await number();
    if (first.room < 0) bad(`the bottom of the red number is ${-first.room} px below the first screen`);
    const five = [];
    for (let k = 0; k < 5; k++) {
      if (k) await to(v.page, k, 0.4);
      const label = await v.page.$eval("#picture", (e) => e.getAttribute("aria-label")), a = await shot(v.page);
      await pause(v.page);
      if (await shot(v.page) !== a) bad(`step ${k + 1} moves while nobody scrolls`);
      five.push(`${a} ${label}`);
    }
    if (new Set(five.map((f) => f.split(" ")[0])).size !== 5) bad("two steps show the same picture");
    if (new Set(five.map((f) => f.slice(f.indexOf(" ")))).size !== 5) bad("two steps have the same words for the picture");
    if (still) {
      const seen = new Set();
      for (let share = 1.3; share > 0.3; share -= 0.05) { await to(v.page, 4, share); seen.add(await shot(v.page)); }
      if (seen.size > 2) bad(`${seen.size} pictures between steps 4 and 5`);
    }
    await v.page.evaluate(() => scrollTo(0, 0));
    for (const slug of await v.page.$$eval("#green option", (all) => all.map((o) => o.value))) {
      await v.page.select("#green", slug);
      await v.page.waitForFunction((slug) => document.getElementById("heights").textContent === String(JSON.parse(document.getElementById("greens").textContent).find((g) => g.slug === slug).heights), { timeout: 5000 }, slug);
      await pause(v.page);
      const { room } = await number();
      if (room < 0) bad(`${slug}: the bottom of the red number is ${-room} px below the first screen`);
    }
    await open();
    await v.page.select("#green", "quarry");
    await v.page.waitForFunction((was) => document.getElementById("heights").textContent !== was, { timeout: 5000 }, first.text);
    if (!v.page.url().endsWith("?c=quarry")) bad("the address does not name the green");
    await open("?c=nowhere");
    if (await v.page.$eval("#heights", (e) => e.textContent) !== first.text) bad("a wrong address does not open the first green");
    if (v.errors.length) bad(v.errors.join(" "));
    await v.page.evaluateOnNewDocument(() => { const get = window.fetch; window.fetch = (u, ...a) => (String(u).includes("/data/") ? Promise.reject(new Error("no signal")) : get(u, ...a)); });
    await open();
    if (await v.page.$eval("#app-error", (e) => e.hidden)) bad("a failed load says nothing");
  } catch (e) { bad(e.message); } finally { await v.close(); }
}
const jobs = [[320, 568, true], [360, 640, true], [375, 553, true], [390, 664, true], [390, 844, true], [667, 375, true], [740, 360, true], [844, 390, true], [820, 1180, true], [1440, 900, false]].map((s) => [s, false]);
jobs.push([[390, 844, true], true], [[1440, 900, false], true]);
await Promise.all([0, 1, 2].map(async () => { while (jobs.length) await one(...jobs.shift()); }));
await site.close();
console.log(faults.length ? faults.map((f) => `FAIL ${f}`).join("\n") : "PASS the real green: five steps on ten screens, less motion, every green's number on the first screen, a wrong address and a failed load");
process.exit(faults.length ? 1 : 0);
