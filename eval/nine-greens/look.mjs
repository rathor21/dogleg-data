#!/usr/bin/env node
// Takes the pictures the evaluator judges by eye: short, long, uphill, downhill, bunker, water, trees, a pull, a miss, the drop, the famous 9th, the result.
//
//   node eval/nine-greens/look.mjs --out <folder> [--root <checkout>] [--view 2d|3d] [--widths 390,820,1440]
//
// The same holes and the same pulls each time, so two versions can be laid side by side. A contact sheet for each width goes in the folder too.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { flag, memoryOf, model, openBrowser, player, roundOf, sleep } from "./page.mjs";

const root = resolve(flag("root", new URL("../..", import.meta.url).pathname)), out = flag("out"), view = flag("view");
if (!out) throw new Error("name a folder with --out");
mkdirSync(out, { recursive: true });
const m = await model(root), { G } = m, { behindBall, onGround } = await import(pathToFileURL(resolve(root, "site/nine-greens/camera.js")).href);
const SIZES = { 390: [390, 844, true], 820: [820, 1180, true], 1440: [1440, 900, false] };

/** Every hole of the regular nine on a day after the rules change, with what is in the picture. */
const from = G.dayNumber(m.RULES[1].from) + 2, holes = [];
for (let n = 0; n < 63; n++) {
  const day = G.dayName(from + n), { holes: dealt } = await m.deal(day, "regular");
  dealt.slice(0, 8).forEach(({ h, ball, cup, ft }, k) => {
    const cam = behindBall(h, ball, cup, 390, 398), rise = (G.height(h, ...cup) - G.height(h, ...ball)) / G.IN, seen = {};
    for (const [kind, ...steps] of h.feat) {
      let x = 0, y = 0;
      for (let i = 0; i < steps.length; i += 2) {
        const p = onGround(cam, (x += steps[i]) / 10, (y += steps[i + 1]) / 10);
        if (p && p[0] > 20 && p[0] < 370 && p[1] > 0 && p[1] < 330 && p[2] < 45) seen[kind] = (seen[kind] ?? 0) + 1 / p[2];
      }
    }
    holes.push({ day, k, ft, rise, seen });
  });
}
const most = (score) => holes.reduce((a, b) => (score(b) > score(a) ? b : a));
const SCENES = [
  ["short", most((h) => (h.ft === 4 ? 1 : 0))], ["long", most((h) => (h.ft === 35 ? 1 : 0))], ["uphill", most((h) => h.rise)], ["downhill", most((h) => -h.rise)],
  ["bunker", most((h) => h.seen.bunker ?? 0)], ["water", most((h) => h.seen.water ?? 0)], ["trees", most((h) => h.seen.wood ?? 0)],
];
const site = await openBrowser(root), q = view ? `?view=${view}&fps=1${flag("q") ? `&q=${flag("q")}` : ""}` : "";
await Promise.all((flag("widths", "390,820,1440")).split(",").map(async (width) => {
  const shot = async (v, name) => v.page.screenshot({ path: join(out, `${width}-${name}.png`) });
  const open = async (day, digits, more = {}) => {
    const v = await site.visitor({ size: SIZES[width], day, kept: memoryOf({ rounds: digits ? { [`${day}:regular`]: roundOf(digits, { rules: m.rulesFor(day).key }) } : {} }), ...more });
    await v.open(q);
    if (view === "3d") await v.page.waitForFunction(() => window.nineView?.view === "3d", { timeout: 60000, polling: 100 }); // a still taken sooner shows the 2D view
    await v.page.addStyleTag({ content: "#fps { display: none }" });
    await sleep(900);
    return [v, await player(m, v, { day, holes: [...digits].map(Number) })];
  };
  for (const [name, { day, k }] of SCENES) {
    const [v, me] = await open(day, "2".repeat(k));
    await shot(v, name);
    if (name === "long") { // the same hole: a pull held, a ball rolling, a miss, and the next putt
      const { down } = await me.putt({ turn: 0.06, pace: 0.85, held: () => shot(v, "pull") });
      await sleep(1300);
      await shot(v, "rolling");
      await v.until(["rest", "aim"]);
      await sleep(150);
      await shot(v, "miss");
      if (!down) { await me.onward(down); await sleep(900); await shot(v, "after-a-miss"); }
    }
    if (name === "short") { // and a drop, frame by frame
      const cut = v.page.evaluate(() => new Promise((done) => { const view = document.getElementById("play"); const look = () => (view.dataset.phase === "rest" ? done() : requestAnimationFrame(look)); look(); }));
      await me.putt();
      for (let n = 0; n < 9; n++) { await shot(v, `drop-${n}`); await sleep(120); }
      await cut;
    }
    await v.close();
  }
  const [v, me] = await open(G.dayName(from), "21222122");
  await shot(v, "famous-story");
  await v.press("#tale-go");
  await sleep(700);
  await shot(v, "famous-9th");
  while (!me.over()) { const { down } = await me.putt(); await me.onward(down); }
  await sleep(600);
  await shot(v, "result");
  await v.close();
}));
await site.close();
writeFileSync(join(out, "scenes.json"), JSON.stringify(Object.fromEntries(SCENES), null, 1));
console.log(`${out}: ${SCENES.map(([n, h]) => `${n} ${h.day} hole ${h.k + 1}, ${h.ft} ft, ${h.rise.toFixed(0)} in`).join("; ")}`);
