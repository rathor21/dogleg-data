#!/usr/bin/env node
// Plays the same putts in two browsers and compares where the ball stops, to the millimeter.
//
//   node scripts/design/nine-greens-luck-check.mjs [--root <checkout>]
//
// Each pair is two Chrome processes. Their clocks and their Math.random differ. A phone against a phone takes the same pull, in the 2D view
// and in the 3D view. A phone against a laptop takes the same keys, since a pull covers more of the green on a small screen.
// Exit 1 when a ball differs. Two engines are not compared here: tests/luck.test.mjs nudges the last digit in their place.
import { resolve } from "node:path";
import { flag, memoryOf, model, noon, openBrowser } from "../../eval/nine-greens/page.mjs";

const MM = 0.001, DAY = "20270106";
const root = resolve(flag("root", new URL("../..", import.meta.url).pathname)), m = await model(root), sites = [await openBrowser(root), await openBrowser(root)];
const kept = memoryOf({ list: [{ d: "20270105", m: "regular", s: [2, 2, 2, 2, 2, 2, 2, 2, 2], h: 15 }] });
const faults = [];
let putts = 0;

/** Where the first putt of the hole stopped from the cup, and the whole card, as the page saved them. */
const saved = async (v) => {
  const r = (await v.kept()).rounds[`${DAY}:regular`];
  return { strokes: r.strokes, balls: [...r.holes, ...(r.first ? [r.first] : [])].map((h) => [h.x, h.y]), lie: r.ball };
};
const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** One putt: what the page saved when the ball left, once the next putt is ready. */
async function putt(v, move) {
  await move(v);
  await v.page.waitForFunction(() => document.querySelector("#play").dataset.phase !== "aim", { timeout: 5000 });
  const got = await saved(v);
  await v.page.waitForFunction(() => document.querySelector("#play").dataset.phase === "aim" || !document.querySelector("#next").hidden, { timeout: 30000, polling: 100 });
  if (await v.phase() !== "aim") { await v.press("#next"); await v.until(["aim"]); }
  return got;
}

async function pair(name, sizes, queries, moves) {
  const pages = await Promise.all(sites.map((site, n) => site.visitor({ size: sizes[n], day: DAY, kept, before: `Math.random = () => ${[0.137, 0.861][n]};` })));
  try {
    await Promise.all(pages.map(async (v, n) => { await v.setClock(noon(DAY, [9, 20][n])); await v.open(queries[n]); }));
    for (const [k, move] of moves.entries()) {
      const got = await Promise.all(pages.map((v) => putt(v, move)));
      putts++;
      const [a, b] = got;
      if (!a.balls.length || a.strokes !== b.strokes || a.balls.length !== b.balls.length) { faults.push(`${name}, putt ${k + 1}: ${JSON.stringify(got)}`); continue; }
      const far = Math.max(...a.balls.map((p, n) => apart(p, b.balls[n])), a.lie && b.lie ? apart(a.lie, b.lie) : 0);
      if (!(far < MM)) faults.push(`${name}, putt ${k + 1}: the balls are ${(far * 1000).toFixed(1)} mm apart`);
    }
    for (const [n, v] of pages.entries()) if (/view=3d/.test(queries[n]) && !await v.page.evaluate(() => window.nineView?.view === "3d")) faults.push(`${name}: the 3D view was not on`);
    for (const [n, v] of pages.entries()) if (v.errors.length) faults.push(`${name}, browser ${n + 1}: ${v.errors.join("; ")}`);
  } catch (e) { faults.push(`${name}: ${e.message}`); }
  for (const v of pages) await v.close();
}

const pull = (x, y) => (v) => v.pull([[Math.round(x / 2), Math.round(y / 2)], [x, y]]);
const PULLS = [pull(0, 70), pull(14, 110), pull(-25, 90), pull(6, 120), pull(-9, 75)];
const keys = (...names) => async (v) => {
  await v.page.focus("#view");
  for (const key of ["Enter", ...names, "Enter"]) await v.page.keyboard.press(key);
};
const KEYS = [keys(...Array(7).fill("ArrowLeft"), "ArrowUp"), keys(...Array(12).fill("ArrowRight"), ...Array(4).fill("ArrowDown")), keys(...Array(5).fill("ArrowUp"))];

await Promise.all([
  pair("two phones, one pull, 2D", ["phone", "phone"], ["?view=2d", "?view=2d"], PULLS),
  pair("two phones, one pull, 2D and 3D", ["phone", "phone"], ["?view=2d", "?view=3d&q=1&fps=1"], PULLS.slice(0, 3)),
  pair("a phone and a laptop, the same keys", ["phone", "desktop"], ["?view=2d", "?view=2d"], KEYS),
]);
for (const site of sites) await site.close();
console.log(`${faults.length ? "FAIL" : "pass"}  ${putts} putts, each in two browsers, stop within 1 mm${faults.map((f) => `\n        ${f}`).join("")}`);
process.exitCode = faults.length ? 1 : 0;
