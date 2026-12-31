#!/usr/bin/env node
// Plays holes of Nine Greens in WebKit, the engine under Safari, and compares each putt with the model.
//
//   WEBKIT_FROM=<folder with node_modules/playwright-core and its WebKit> node eval/nine-greens/webkit.mjs [--root <checkout>] [--view 2d|3d] [--holes 3] [--shots <folder>]
//
// WebKit is no part of the repo. Set it up in a folder of its own: npm i playwright-core, then PLAYWRIGHT_BROWSERS_PATH=<folder> npx playwright-core install webkit.
// Linux WebKit is close to Safari and is not Safari. No iPhone was used.
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { flag, KEY, memoryOf, model, noon, openBrowser, player, roundOf, sleep } from "./page.mjs";

if (!process.env.WEBKIT_FROM) { console.log("not run: WEBKIT_FROM names no folder with playwright-core"); process.exit(2); }
const { webkit } = createRequire(join(resolve(process.env.WEBKIT_FROM), "x.js"))("playwright-core");
const root = resolve(flag("root", new URL("../..", import.meta.url).pathname)), view = flag("view"), m = await model(root), site = await openBrowser(root), day = m.G.dayName(m.G.dayNumber(m.RULES[1].from) + 9);
const browser = await webkit.launch({ headless: true }), context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }), page = await context.newPage(), errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (c) => { if (c.type() === "error" && !/Failed to load|load resource|SSL|TLS|could not connect/i.test(c.text())) errors.push(c.text()); });
await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
await page.addInitScript(({ off, key, text }) => {
  const Real = Date;
  window.Date = class extends Real { constructor(...a) { super(...(a.length ? a : [Real.now() + off])); } static now() { return Real.now() + off; } };
  if (!localStorage.getItem(key)) localStorage.setItem(key, text);
}, { off: noon(day) - Date.now(), key: KEY, text: JSON.stringify(memoryOf({ rounds: { [`${day}:regular`]: roundOf("212", { rules: m.rulesFor(day).key }) } })) });
const v = {
  page, touch: false, putts: { all: 0, deep: 0 },
  phase: () => page.evaluate(() => (document.querySelector("#game.is-over") ? "over" : document.querySelector("#play")?.dataset.phase ?? "")),
  async until(phases, ms = 60000) { for (const end = Date.now() + ms; Date.now() < end; await sleep(50)) { const at = await v.phase(); if (phases.includes(at)) return at; } throw new Error(`never got to ${phases}`); },
  kept: () => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), KEY),
  text: (css) => page.evaluate((s) => [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length).map((e) => e.innerText.trim()).join(" ").replace(/\s+/g, " "), css),
  words: (css) => page.evaluate((s) => document.querySelector(s)?.textContent.trim() ?? "", css),
  press: (css) => page.tap(css),
  where: () => page.evaluate(() => { const r = document.getElementById("view").getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }),
  /** A mouse, since Playwright drags no finger. WebKit sends the same pointer events for both. */
  async pull(points, { held = async () => {} } = {}) {
    await page.evaluate(() => document.getElementById("play").scrollIntoView({ block: "nearest" }));
    const box = await v.where(), at = [Math.round(box.x + box.w / 2), Math.round(box.y + box.h * 0.3)];
    await page.mouse.move(...at);
    await page.mouse.down();
    for (const [x, y] of points) for (let n = 0; n < 4; n++) { await page.mouse.move(at[0] + x, at[1] + y); await sleep(30); }
    await held();
    await page.mouse.up();
  },
};
await page.goto(`http://127.0.0.1:${site.port}/nine-greens/${view ? `?view=${view}&fps=1${view === "3d" ? "&q=1" : ""}` : ""}`);
await v.until(["aim"]);
if (view === "3d") await page.waitForFunction(() => window.nineView?.view === "3d", null, { timeout: 30000 }).catch(() => errors.push("the 3D view never came up"));
await sleep(800);
const shot = (name) => (flag("shots") ? page.screenshot({ path: join(flag("shots"), `webkit-${name}.png`) }) : null);
await shot("aim");
const me = await player({ ...m }, v, { day, holes: [2, 1, 2] }), goal = 3 + Number(flag("holes", 3));
// waitForSelector takes other words here.
const wait = page.waitForSelector.bind(page);
page.waitForSelector = (css, more = {}) => wait(css.replace(":not([hidden])", ""), { state: "visible", timeout: more.timeout });
while (me.card.length < goal && !me.over()) { const { down } = await me.putt(me.strokes ? {} : { turn: 0.02, held: () => shot("pull") }); await me.onward(down); }
await shot("later");
const faults = [...me.faults, ...errors, ...(view === "3d" && v.putts.deep < v.putts.all ? [`only ${v.putts.deep} of ${v.putts.all} putts were in 3D: ${await page.evaluate(() => window.nineView?.why)}`] : [])];
console.log(`${faults.length ? "FAIL" : "pass"}  WebKit ${browser.version()}${view ? `, ${view}` : ""}: ${me.card.length - 3} holes, card ${me.card.join("")}${view === "3d" ? `, ${v.putts.deep} of ${v.putts.all} putts in 3D` : ""}${faults.map((f) => `\n        ${f}`).join("")}`);
await browser.close();
await site.close();
process.exitCode = faults.length ? 1 : 0;
