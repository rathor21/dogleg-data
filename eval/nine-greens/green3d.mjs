#!/usr/bin/env node
// The 3D green: every hole in every file drawn and rolled on, the way back to 2D when something breaks, and the budget.
//
//   node eval/nine-greens/green3d.mjs [--root <checkout>] [--only holes,colors,<words in a case>] [--files <words in a file name>] [--json <file>] [--jobs 1, for numbers off a quiet machine] [--shots <folder>] [--fault holes|blank|fight|shift|dull]
//
// This machine draws WebGL in software, so it says nothing about speed on a phone. It forces ?view=3d, which takes a software renderer.
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocket } from "ws";
import { standIn } from "./live-stand-in.mjs";
import { flag, memoryOf, model, openBrowser, player, roundOf, sleep } from "./page.mjs";
import { stamp } from "../../scripts/seo/game-files.mjs";

const root = resolve(flag("root", fileURLToPath(new URL("../..", import.meta.url)))), only = flag("only"), HERE = fileURLToPath(new URL(".", import.meta.url)), GL = join(root, "site/nine-greens/gl");
const m = await model(root), { G } = m, DAY = G.dayName(G.dayNumber(m.RULES[1].from) + 9), report = {};
const extra = { "/nine-greens/__bench.html": join(HERE, "bench.html"), "/nine-greens/__bench.js": join(HERE, "bench.js") }, args = ["--enable-precise-memory-info", "--enable-unsafe-swiftshader"];
const site = await openBrowser(root, { extra, args });
let bad = 0;
const wanted = (name) => !only || only.split(",").some((w) => name.includes(w.trim()));
const tell = (name, faults, note = "") => { if (faults.length) bad++; console.log(`${faults.length ? "FAIL" : "pass"}  ${name}${note ? ` (${note})` : ""}${faults.slice(0, 12).map((f) => `\n        ${f}`).join("")}${faults.length > 12 ? `\n        and ${faults.length - 12} more` : ""}`); };

// ---------------------------------------------------------------- every hole

const files = readdirSync(resolve(root, "site/nine-greens/data")).map((f) => f.slice(0, -5)).filter((f) => !["days", "famous"].includes(f) && f.includes(flag("files", "")));
async function bench(query, on = site) {
  const v = await on.visitor({ size: [358, 398, false] });
  await v.page.goto(`${v.base}/nine-greens/__bench.html?${query}`, { waitUntil: "load" });
  await v.page.waitForFunction("window.bench");
  return v;
}
if (wanted("holes")) {
  const jobs = [], done = [], began = Date.now();
  { const v = await bench("view=2d"); for (const f of files) (await v.page.evaluate((n) => window.bench.holes(n), f)).forEach((name, i) => jobs.push({ f, i })); await v.close(); }
  const many = jobs.length, faults = [];
  await Promise.all([1, 2, 3].map(async () => {
    let v = null;
    let mine = await openBrowser(root, { extra, args }); // one each: a browser draws WebGL on one thread
    for (let job; (job = jobs.shift());) {
      if (!v) {
        v = await bench(`view=3d&fps=1&q=3&fault=${flag("fault", "")}`, mine);
        const got = await v.page.evaluate((f) => window.bench.start(f), job.f);
        if (got.view !== "3d") { faults.push(`the 3D view never came up: ${got.why}`); jobs.length = 0; break; }
      }
      const got = await v.page.evaluate((f, i, holed) => window.bench.look(f, i, { holed }), job.f, job.i, (job.i + job.f.length) % 2 === 0).catch((e) => ({ name: `${job.f} ${job.i}`, faults: [e.message.split("\n")[0]] }));
      done.push(got);
      if (got.picture && flag("shots")) writeFileSync(join(flag("shots"), `${got.name.replaceAll(" ", "-")}.png`), Buffer.from(got.picture.split(",")[1], "base64"));
      if (got.faults.length) console.error(`${got.name}: ${got.faults.join("; ").slice(0, 300)}`);
      for (const f of got.faults) faults.push(`${got.name}: ${f}`);
      for (const e of v.errors.splice(0)) faults.push(`${got.name}: ${e}`);
      if (got.faults.some((f) => /2D|fell back|closed|detached/i.test(f))) { await mine.close().catch(() => {}); mine = await openBrowser(root, { extra, args }); v = null; }
    }
    await mine.close().catch(() => {});
  }));
  if (!many || done.length < many) faults.push(`${done.length} of ${many} putts were looked at`);
  const top = (k, pick = Math.max) => { const all = done.map((d) => d[k]).filter(Number.isFinite); return all.length ? +pick(...all).toFixed(4) : null; };
  report.holes = { putts: many, greens: files.length, eyeOverGroundM: top("over", Math.min), groundPx: top("off"), ballPx: top("ballOff"), flashShare: top("share"), jump: top("jump"), turnDeg: top("turn"), rolledIn: done.filter((d) => d.holed).length, seconds: Math.round((Date.now() - began) / 1000) };
  report.colors3d = done.filter((d) => d.colors).reduce((a, d) => a.map((row, k) => row.map((x, c) => x + d.colors[k][c])), Array.from({ length: 5 }, () => [0, 0, 0, 0]));
  tell("every hole in 3D: seams, holes, flicker, the eye over the ground, the same pixels", faults, JSON.stringify(report.holes));
  // Can a player still tell one slope from the next?
  const v = await bench("view=2d"), sums = Array.from({ length: 5 }, () => [0, 0, 0, 0]);
  for (const f of files) for (let i = 0; i < (await v.page.evaluate((n) => window.bench.holes(n), f)).length; i++) (await v.page.evaluate((n, k) => window.bench.flat(n, k), f, i)).forEach((row, k) => row.forEach((x, c) => { sums[k][c] += x; }));
  await v.close();
  const lab = ([r, g, b, n]) => { // OKLab
    const [R, Gr, B] = [r, g, b].map((x) => { const c = x / n / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
    const [l, a, s] = [[0.4122214708, 0.5363325363, 0.0514459929], [0.2119034982, 0.6806995451, 0.1073969566], [0.0883024619, 0.2817188376, 0.6299787005]].map((w) => Math.cbrt(w[0] * R + w[1] * Gr + w[2] * B));
    return [0.2104542553 * l + 0.793617785 * a - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * a + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * a - 0.808675766 * s];
  };
  const far = (rows) => [1, 2, 3, 4].map((k) => Math.hypot(...lab(rows[k]).map((x, i) => x - lab(rows[k - 1])[i]))), [flat, deep] = [far(sums), far(report.colors3d)], all = (rows) => Math.hypot(...lab(rows[4]).map((x, i) => x - lab(rows[0])[i]));
  report.slopeColors = { steps2d: flat.map((x) => +x.toFixed(3)), steps3d: deep.map((x) => +x.toFixed(3)), flatToSteep: [all(sums), all(report.colors3d)].map((x) => +x.toFixed(3)) };
  tell("slope colors tell slopes apart as well as in 2D", [...flat.flatMap((x, k) => (!(deep[k] >= 0.75 * x) ? [`step ${k + 1}: ${deep[k].toFixed(3)} in 3D, ${x.toFixed(3)} in 2D`] : [])), ...(!(all(report.colors3d) >= 0.85 * all(sums)) ? [`flat to steep: ${all(report.colors3d).toFixed(3)} in 3D, ${all(sums).toFixed(3)} in 2D`] : [])], JSON.stringify(report.slopeColors));
}

/** The putts whose picture is judged by eye, frame after frame. --strips <folder> writes them. */
if (flag("strips")) {
  const v = await bench("view=3d&fps=1&q=3"), KINDS = [["4 ft in", "mix-1-front", 10, {}], ["the wide edge", "mix-1-front", 10, { edge: true, pace: 0.78, at: [0.8, 1, 1.02, 1.03, 1.04, 1.05, 1.06, 1.08, 1.12] }], ["25 ft in", "mix-1-front", 6, {}], ["64 ft in", "famous-spaun-2025", 0, {}], ["far past", "bethpage-black-front", 2, { pace: 1.9, turn: 0.1 }], ["way short", "quarry-front", 6, { pace: 0.45, turn: 0.05 }], ["off the green", "torrey-pines-south-front", 14, { pace: 2.6, turn: 0.35 }], ["a big bend", "famous-nicklaus-1986", 0, {}]];
  await v.page.evaluate((f) => window.bench.start(f), "mix-1-front");
  for (const [name, file, index, off] of KINDS) {
    const got = await v.page.evaluate((f, i, o) => window.bench.strip(f, i, o), file, index, off);
    got.out.forEach((src, k) => writeFileSync(join(flag("strips"), `${name.replaceAll(" ", "-")}-${k}.jpg`), Buffer.from(src.split(",")[1], "base64")));
    console.log(`strip: ${name}, ${got.name}, ${got.holed ? `in, ${got.takenIn.toFixed(1)} in to the side of the middle` : "out"}${got.offGreen ? ", off the green" : ""}, ${got.seconds.toFixed(1)} s`);
  }
  await v.close();
}
if (wanted("hole size")) {
  const faults = [], ratios = [];
  for (const query of ["view=2d", "view=3d&fps=1&q=3"]) {
    const v = await bench(query);
    if (/3d/.test(query)) await v.page.evaluate((f) => window.bench.start(f), "mix-1-front");
    for (const [f, i] of [["mix-1-front", 10], ["mix-1-front", 4], ["quarry-front", 10], ["harding-park-front", 4]]) {
      const got = await v.page.evaluate((n, k) => window.bench.holeSize(n, k), f, i);
      ratios.push(+(got.widest / got.want).toFixed(2));
      if (Math.abs(got.widest / got.want - 1) > 0.12) faults.push(`${query.slice(5, 7)}, ${got.name}: the hole is ${got.widest} px wide, and a real one is ${got.want.toFixed(1)}`);
    }
    await v.close();
  }
  tell("the hole size on the picture is a real hole's, in 2D and 3D", faults, ratios.join(" "));
}

// ---------------------------------------------------------------- the page

/** Counts what goes to WebGL, apart from the view's own count, and breaks it on request. */
const SPY = `(() => {
  const g = window.__gl = { contexts: 0, draws: 0, tris: 0, most: 0, mostTris: 0, texture: 0, buffers: 0, frames: 0, slow: 0, boom: false, levels: [], late: 0, rolling: false };
  const get = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (kind, ...a) { if (/webgl/.test(kind)) { if (window.__no) return null; g.contexts++; g.last = this; } return get.call(this, kind, ...a); };
  const P = WebGL2RenderingContext.prototype, wrap = (name, fn) => { const was = P[name]; P[name] = function (...a) { fn.call(this, ...a); return was.apply(this, a); }; };
  const onScreen = (gl) => gl.getParameter(gl.FRAMEBUFFER_BINDING) === null;
  const add = (gl, mode, count, many = 1) => {
    if (g.boom) throw new Error("a planted fault in a draw call");
    if (g.slow) for (const end = performance.now() + g.slow; performance.now() < end;);
    if (!onScreen(gl)) return;
    g.draws++; g.tris += many * (mode === gl.TRIANGLES ? count / 3 : mode === gl.TRIANGLE_STRIP || mode === gl.TRIANGLE_FAN ? count - 2 : 0);
  };
  wrap("drawArrays", function (mode, first, count) { add(this, mode, count); });
  wrap("drawElements", function (mode, count) { add(this, mode, count); });
  wrap("drawArraysInstanced", function (mode, first, count, many) { add(this, mode, count, many); });
  wrap("drawElementsInstanced", function (mode, count, type, at, many) { add(this, mode, count, many); });
  const late = () => { if (g.rolling) g.late++; };
  wrap("texStorage2D", function (t, levels, f, w, h) { late(); for (let k = 0; k < levels; k++) g.texture += 4 * Math.max(1, w >> k) * Math.max(1, h >> k); });
  wrap("texImage2D", function (...a) { late(); if (a.length > 6) g.texture += 4 * a[3] * a[4]; });
  wrap("bufferData", function (t, data) { late(); g.buffers++; });
  wrap("compileShader", late);
  const tick = () => { if (g.draws) { g.most = Math.max(g.most, g.draws); g.mostTris = Math.max(g.mostTris, g.tris); g.frames++; } g.draws = g.tris = 0; const l = window.nineView?.level; if (l !== undefined && l !== g.levels.at(-1)) g.levels.push(l); requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
})();`;
const seen = (v) => v.page.evaluate(() => { const n = window.nineView, g = window.__gl; return { view: n?.view, why: n?.why, level: n?.level, counts: n?.counts && { ...n.counts }, budget: n?.budget && { ...n.budget }, loadMs: n?.loadMs, gl: { ...g, last: undefined }, land: document.querySelectorAll("#play > canvas").length }; });
const live = (v, want = "3d", ms = 45000) => v.page.waitForFunction((w) => window.nineView?.view === w, { timeout: ms, polling: 100 }, want);
/** A round three holes in, on a phone, that asks for 3D unless told not to. */
async function table({ query = "?view=3d&fps=1", before = "", digits = "212", ...more } = {}) {
  const v = await site.visitor({ day: DAY, before: SPY + before, kept: memoryOf({ rounds: { [`${DAY}:regular`]: roundOf(digits, { rules: m.rulesFor(DAY).key }) } }), ...more });
  await v.open(query);
  return { v, me: await player(m, v, { day: DAY, holes: [...digits].map(Number) }) };
}
/** Two more holes, each putt checked against the model. */
async function goOn(me, holes = 2) { const goal = Math.min(9, me.card.length + holes); while (me.card.length < goal) { const { down } = await me.putt(me.strokes ? {} : { turn: 0.02 }); await me.onward(down); } }
const cases = [];
const add = (name, run) => cases.push([name, run]);
const isFlat = async (v, faults, why) => { const s = await seen(v); if (s.view !== "2d") faults.push(`it shows ${s.view} after ${why}`); if (s.land !== 1) faults.push(`${s.land} canvases are left on the green`); return s; };

const SMALL = [320, 568, true]; // at this size the machine draws quick enough to be given 3D
/** The page as a phone with a graphics chip gets it, with nothing asked for in the address. `window.__stage` lists what the green showed, frame after frame, as [hole, "2d" or "3d"]. */
const CHIP = `(() => {
  const get = HTMLCanvasElement.prototype.getContext, ask = WebGL2RenderingContext.prototype.getParameter;
  HTMLCanvasElement.prototype.getContext = function (kind, o) { return get.call(this, kind, kind === "webgl2" ? { ...o, failIfMajorPerformanceCaveat: false } : o); };
  WebGL2RenderingContext.prototype.getParameter = function (k) { return k === 0x9246 ? "A chip" : ask.call(this, k); };
  window.__stage = [];
  const look = () => { // once the frame is painted: the page draws in this frame too
    const view = document.getElementById("view"), css = view && getComputedStyle(view);
    if (css?.visibility === "visible" && css.opacity !== "0") {
      const now = [document.getElementById("sign-hole").textContent, document.getElementById("land") ? "3d" : "2d"].join(" ");
      if (now !== window.__stage.at(-1)) window.__stage.push(now);
    }
    requestAnimationFrame(() => setTimeout(look));
  };
  look();
})();`;
add("the first hole comes up in 3D, with no 2D picture before it", async (faults) => {
  const v = await site.visitor({ day: DAY, before: CHIP, size: SMALL, kept: memoryOf() });
  await v.open("?fps=1");
  await v.until(["aim"]);
  await sleep(1000);
  const stage = await v.page.evaluate(() => window.__stage);
  if (stage.join() !== "1 3d") faults.push(`the green showed ${stage.join(", then ")}`);
  faults.push(...v.errors);
  await v.close();
  return stage.join(", then ");
});

/** What breaks before the 3D view is up, and must leave a player in 2D who never notices. */
const BEFORE = [
  ["no WebGL2", { before: "window.__no = true;" }],
  ["a shader that does not link", { before: `const was = WebGL2RenderingContext.prototype.getProgramParameter; WebGL2RenderingContext.prototype.getProgramParameter = function (p, k) { return k === this.LINK_STATUS ? false : was.call(this, p, k); };` }],
  ["a shader with an error in it", { before: `const src = WebGL2RenderingContext.prototype.shaderSource; let n = 0; WebGL2RenderingContext.prototype.shaderSource = function (s, t) { return src.call(this, s, ++n === 2 ? t + " oops" : t); };` }],
  ["a texture that cannot be drawn to", { before: "WebGL2RenderingContext.prototype.checkFramebufferStatus = () => 0;" }],
  ["a call that throws from the first frame", { before: "window.__gl.boom = true;" }],
  ["a context that is lost while it loads", { before: `const mk = WebGL2RenderingContext.prototype.createTexture; let done = 0; WebGL2RenderingContext.prototype.createTexture = function () { if (done++ === 1) this.getExtension("WEBGL_lose_context").loseContext(); return mk.call(this); };` }],
  ["frames too slow from the start", { before: "window.__gl.slow = 40;" }],
  ["a software renderer nobody asked for", { query: "?fps=1" }],
  ["the 2D view asked for", { query: "?view=2d&fps=1", none: true }],
];
for (const [what, { none, ...how }] of BEFORE) add(`falls back: ${what}`, async (faults) => {
  const { v, me } = await table(how);
  await goOn(me);
  const s = await isFlat(v, faults, what);
  if (none && s.gl.contexts) faults.push(`${s.gl.contexts} WebGL contexts were made`);
  faults.push(...me.faults, ...v.errors);
  await v.close();
  return s.why;
});
/** What breaks while the 3D view is on screen. */
const LOSE = `window.__gl.last.getContext("webgl2").getExtension("WEBGL_lose_context")`;
const DURING = [
  ["the context is lost while the player aims", async (v) => v.page.evaluate(`${LOSE}.loseContext()`), null],
  ["the context is lost in mid-roll", null, async (v) => v.page.evaluate(`${LOSE}.loseContext()`)],
  ["a call throws in mid-roll", null, async (v) => v.page.evaluate("window.__gl.boom = true")],
  ["frames turn slow", async (v) => v.page.evaluate("window.__gl.slow = 30"), null],
  ["frames fail in mid-roll", null, async (v) => v.page.evaluate("window.__gl.slow = 80")],
];
for (const [what, first, inRoll] of DURING) add(`falls back: ${what}`, async (faults) => {
  const { v, me } = await table();
  await live(v);
  await first?.(v);
  const got = await me.putt({ turn: 0.02 });
  if (inRoll) { await sleep(500); await inRoll(v); }
  await v.until(["rest", "aim"], 60000);
  await me.onward(got.down);
  if (/slow|fail/.test(what)) { await goOn(me, 3); await v.page.waitForFunction(() => window.nineView.view === "2d", { timeout: 5000 }).catch(() => {}); }
  else if (/lost/.test(what)) await sleep(300);
  const s = /lost/.test(what) ? await seen(v) : await isFlat(v, faults, what); // a lost context may come back once
  if (/lost/.test(what) && s.view === "3d" && await v.page.evaluate(() => document.querySelector("#play > canvas:not(#view)")?.getContext("webgl2")?.isContextLost() !== false)) faults.push("it still counts on 3D, and the context is gone: the green is blank");
  await goOn(me);
  const { levels } = (await seen(v)).gl;
  if (levels.slice(1).some((l, i) => l > levels[i] && i > levels.indexOf(Math.max(...levels)) && !/lost/.test(what))) faults.push(`the level bounces: ${levels}`);
  faults.push(...me.faults, ...v.errors);
  await v.close();
  return `${s.view}, ${s.why}, levels ${levels}`;
});
add("steps down between putts when frames are a little slow, and never climbs back", async (faults) => {
  const { v, me } = await table();
  await live(v);
  // Slow enough to feel, and far from failing: each picture takes about 45 ms.
  const each = await v.page.evaluate(() => window.__gl.most || 8);
  await v.page.evaluate((ms) => { window.__gl.slow = ms; }, 28 / each);
  const at = [], from = (await seen(v)).level;
  for (let n = 0; n < 5 && (await seen(v)).view === "3d"; n++) {
    const start = (await seen(v)).level, { down } = await me.putt({ turn: 0.02 });
    while (await v.phase() === "roll") { const s = await seen(v); if (s.view === "2d" || s.level !== start) { faults.push(`the level went from ${start} to ${s.level} in mid-roll: ${s.why}`); break; } await sleep(100); }
    await me.onward(down);
    await sleep(700);
    at.push((await seen(v)).level);
  }
  const s = await seen(v), ms = await v.page.evaluate(() => { const f = [...window.nineView.frames].sort((a, b) => a - b); return Math.round(f[f.length >> 1] ?? 0); });
  if (at.at(-1) >= from) faults.push(`it stayed at level ${at.at(-1)} with a picture every ${ms} ms`);
  if (at.some((l, i) => i && l > at[i - 1])) faults.push(`the level climbed back: ${at}`);
  await goOn(me);
  faults.push(...me.faults, ...v.errors);
  await v.close();
  return `level ${from}, then ${at.join(", ")}, a picture every ${ms} ms, ${s.why}`;
});
add("falls back: the context is lost twice", async (faults) => {
  const { v, me } = await table();
  await live(v);
  await v.page.evaluate(`${LOSE}.loseContext()`);
  await sleep(200);
  await live(v).catch(() => {}); // it may try once more
  if ((await seen(v)).view === "3d") await v.page.evaluate(`${LOSE}.loseContext()`);
  await sleep(4000);
  await isFlat(v, faults, "two lost contexts");
  await goOn(me);
  faults.push(...me.faults, ...v.errors);
  await v.close();
});
add("falls back: the 3D files do not load, and the round starts without them", async (faults) => {
  const names = readdirSync(GL).filter((f) => !["on.js", "front.js", "budget.js", "quality.js"].includes(f)), broken = await openBrowser(root, { args, extra: Object.fromEntries(names.map((f) => [`/nine-greens/gl/${f}`, null])) });
  const v = await broken.visitor({ day: DAY, before: SPY, kept: memoryOf({ rounds: { [`${DAY}:regular`]: roundOf("212", { rules: m.rulesFor(DAY).key }) } }) });
  await v.open("?view=3d&fps=1");
  const me = await player(m, v, { day: DAY, holes: [2, 1, 2] });
  await goOn(me);
  await isFlat(v, faults, "files that do not load");
  faults.push(...me.faults, ...v.errors);
  await broken.close();
});
add("the 3D view comes late: it waits for a new hole, and no hole changes its look", async (faults) => {
  const slow = await openBrowser(root, { args, extra: { "/nine-greens/gl/view3d.js": { late: 7000 } } });
  const v = await slow.visitor({ day: DAY, before: SPY + CHIP, size: SMALL, kept: memoryOf({ rounds: { [`${DAY}:regular`]: roundOf("212", { rules: m.rulesFor(DAY).key }) } }) });
  await v.page.goto(`${v.base}/nine-greens/?fps=1`, { waitUntil: "load" }); // ?view=3d would wait for 3D without a limit
  await v.until(["aim"]);
  const me = await player(m, v, { day: DAY, holes: [2, 1, 2] });
  // The thumb is down while the file arrives and the view is built.
  let got = await me.putt({ turn: 0.09, pace: 0.8, held: () => sleep(8000) });
  while (!got.down) { await me.onward(false); got = await me.putt(); }
  if (!(await seen(v)).gl.contexts) faults.push("3D was not even begun, so this says nothing");
  await me.onward(true);
  await sleep(3000); // loading rests while a thumb is down or a ball rolls, so 3D may be ready in the middle of this hole
  await goOn(me);
  await sleep(300);
  const stage = await v.page.evaluate(() => window.__stage), holes = stage.map((x) => x[0]);
  if (stage[0] !== "4 2d" || new Set(holes).size < holes.length) faults.push(`the green showed ${stage.join(", then ")}`);
  if ((await seen(v)).view !== "3d") faults.push(`the round did not go on in 3D: ${(await seen(v)).why}`);
  faults.push(...me.faults, ...v.errors);
  await slow.close();
  return stage.join(", then ");
});
add("falls back: the context is lost with the thumb down, and the pull goes on", async (faults) => {
  const { v, me } = await table({ query: "?view=3d&fps=1&q=1" });
  await live(v);
  let was = "", is_ = "";
  const { down } = await me.putt({ turn: 0.05, held: async () => { was = await v.words("#tag b"); await v.page.evaluate(`${LOSE}.loseContext()`); await sleep(250); is_ = await v.words("#tag b"); if ((await seen(v)).view !== "2d") faults.push("it still shows 3D without a context"); } });
  if (!was || was !== is_) faults.push(`the tag said "${was}" and then "${is_}"`);
  await me.onward(down);
  await goOn(me);
  faults.push(...me.faults, ...v.errors);
  await v.close();
  return was;
});
add("the off switch: no context, no shader file", async (faults) => {
  // A copy with its own hashes, since the browser refuses a script that does not match the page's.
  const copy = mkdtempSync(join(tmpdir(), "nine-off-")), on = join(copy, "site/nine-greens/gl/on.js");
  cpSync(join(root, "site"), join(copy, "site"), { recursive: true });
  writeFileSync(on, readFileSync(on, "utf8").replace(/GL_ON = \w+/, "GL_ON = false"));
  stamp(join(copy, "site"));
  const dark = await openBrowser(copy, { args }), v = await dark.visitor({ day: DAY, before: SPY, kept: memoryOf() }), asked = [];
  v.page.on("request", (r) => { if (/\/gl\//.test(r.url())) asked.push(r.url().split("/gl/")[1]); });
  await v.open("?view=3d&fps=1");
  await sleep(4000);
  const s = await seen(v);
  if (s.gl.contexts || s.view === "3d") faults.push(`with GL_ON off there are ${s.gl.contexts} contexts and the view is ${s.view}`);
  if (asked.some((f) => /shader|view3d|ground/.test(f))) faults.push(`it loaded ${asked}`);
  faults.push(...v.errors);
  await dark.close();
  rmSync(copy, { recursive: true, force: true });
});
add("the same pulls give the same putts in 2D and 3D", async (faults) => {
  const play = async (query) => {
    const { v, me } = await table({ query, digits: "" }), stops = [];
    if (/3d/.test(query)) await live(v);
    for (let n = 0; n < 10 && !me.over(); n++) { const { down } = await me.putt([{ turn: 0.05, pace: 0.8 }, {}, { turn: -0.03, pace: 1.2 }][n % 3]); const r = await me.round(); stops.push(JSON.stringify([r.holes, r.strokes, r.ball])); await me.onward(down); }
    const s = await seen(v);
    faults.push(...me.faults, ...v.errors);
    await v.close();
    return { stops, s };
  };
  const [flat, deep] = await Promise.all([play("?view=2d&fps=1"), play("?view=3d&fps=1&q=1")]);
  if (deep.s.view !== "3d") faults.push(`the 3D round ended in ${deep.s.view}: ${deep.s.why}`);
  flat.stops.forEach((x, i) => { if (x !== deep.stops[i]) faults.push(`putt ${i + 1}: ${x} in 2D, ${deep.stops[i]} in 3D`); });
  return `${flat.stops.length} putts`;
});
const LIMIT = { draws: 12, triangles: 90000, textureBytes: 8 * 1048576, bufferBytes: 2 * 1048576 }, LIMIT_KB = 10; // of a frame, and of new memory in one frame of a roll
/** The page allots about as much in a second whatever it draws. The limit for a frame was set on a green this tall, and a software renderer gives a taller one fewer frames. */
const shorten = async (v) => { await v.page.addStyleTag({ content: "#play { height: 398px; align-self: start; }" }); await sleep(300); };
const weigh = (v) => v.page.evaluate(() => { let last = null; window.__mem = { grown: 0, frames: 0 }; const look = () => { const now = performance.memory.usedJSHeapSize; if (last !== null && window.__gl.rolling && document.getElementById("play").dataset.phase === "roll") { window.__mem.grown += Math.max(0, now - last); window.__mem.frames++; } last = now; requestAnimationFrame(look); }; look(); });
/** Counts until the balls of the putt just hit have stopped. */
async function rolled(v) {
  await sleep(300);
  await v.page.evaluate(() => { window.__gl.rolling = document.getElementById("play").dataset.phase === "roll"; });
  await v.page.waitForFunction(() => document.getElementById("play").dataset.phase !== "roll", { polling: 20, timeout: 60000 });
  await v.page.evaluate(() => { window.__gl.rolling = false; });
}
/** What the putts cost against the limits. `start` is what seen() gave before them. */
async function costs(v, q, start, faults) {
  const s = await seen(v), mem = await v.page.evaluate(() => window.__mem), each = mem.grown / Math.max(1, mem.frames);
  if (s.view !== "3d" || s.level !== q) faults.push(`it is at ${s.view}, level ${s.level}: ${s.why}`);
  if (s.gl.most > LIMIT.draws) faults.push(`${s.gl.most} draw calls in a frame`);
  if (s.gl.mostTris > LIMIT.triangles) faults.push(`${Math.round(s.gl.mostTris)} triangles in a frame`);
  if (s.gl.texture > LIMIT.textureBytes) faults.push(`${(s.gl.texture / 1048576).toFixed(1)} MB of textures`);
  for (const [k, most] of Object.entries(LIMIT)) { if (s.budget?.[k] > most) faults.push(`its own budget allows ${s.budget[k]} ${k}, and the contract ${most}`); if (s.counts?.[k] > most) faults.push(`it counts ${s.counts[k]} ${k}`); }
  if (start.counts && s.counts.textureBytes > start.counts.textureBytes) faults.push("a new hole adds textures");
  if (s.gl.late) faults.push(`${s.gl.late} textures, buffers or shaders were built in mid-roll`);
  if (each > LIMIT_KB * 1024) faults.push(`${(each / 1024).toFixed(1)} KB of new memory for each frame of a roll`);
  return { draws: s.gl.most, triangles: Math.round(s.gl.mostTris), textureMb: +(s.gl.texture / 1048576).toFixed(1), kbAFrame: +(each / 1024).toFixed(1), frames: mem.frames, loadMs: s.loadMs };
}
for (const [q, digits, hot = ""] of [[1, "2"], [2, "2"], [3, "2"], [4, "2"], [4, "1111", " with the ball on fire"]]) add(`the budget at level ${q}${hot}`, async (faults) => {
  const { v, me } = await table({ query: `?view=3d&fps=1&q=${q}`, digits });
  await live(v);
  await shorten(v);
  const start = await seen(v);
  await weigh(v);
  for (let n = 0; n < 3; n++) {
    const { down } = await me.putt(n || hot ? {} : { turn: 0.04 });
    await rolled(v);
    await me.onward(down);
  }
  (report.budget ??= {})[q + hot] = await costs(v, q, start, faults);
  faults.push(...me.faults, ...v.errors);
  await v.close();
  return JSON.stringify(report.budget[q + hot]);
});

/** A friend in a live match with no page: strikes each hole as soon as it opens, or once `after` has. `putt(h)` gives the six signs. */
function friend({ port, code, key, putt, after = null }) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/match/${code}`), struck = new Set(), me = { ws, room: null };
  const send = (frame) => ws.send(JSON.stringify(frame));
  const act = () => {
    const { room } = me, inside = room.players.filter((p) => p.in).map((p) => p.seat), has = (s, h) => room.strikes.some(([a, b]) => a === s && b === h);
    if (room.state !== "play" || !inside.includes(room.seat)) return;
    let h = 0;
    while (inside.every((s) => has(s, h))) h++;
    if (has(room.seat, h) || struck.has(h) || (after !== null && !has(after, h))) return;
    struck.add(h);
    send({ t: "strike", m: room.m, h, p: putt(h, room.seed) });
  };
  ws.on("open", () => send({ t: "hi", v: 1, day: DAY, key }));
  ws.on("message", (data) => {
    const frame = JSON.parse(data);
    if (frame.t === "room") me.room = frame;
    if (frame.t === "strike") me.room.strikes.push([frame.seat, frame.h, frame.p]);
    if (me.room) act();
  });
  me.start = () => send({ t: "start" });
  return me;
}
/** A live hole with `many` friends' balls rolling beside the player's own. With none, one friend waits until the player has putted. */
async function crowd(many, { query, size = "phone" }) {
  const server = await standIn(), M = await import(new URL(`file://${root}/site/nine-greens/match.js`)), T = await import(new URL(`file://${root}/site/nine-greens/theirs.js`)), S = await import(new URL(`file://${root}/site/nine-greens/sudden.js`));
  const nines = await Promise.all(S.ninesOf(G.dayEntry(m.calendar, DAY)).map(m.nine)), holes = nines.flatMap((n) => n.holes), rules = m.rulesFor(DAY), deals = new Map(), code = "abcdefghijk1";
  const spots = (seed) => { if (!deals.has(seed)) deals.set(seed, M.dealMatch(holes, seed)); return deals.get(seed); };
  /** Each friend goes their own way, a little long or wide, so all the balls are out on the green for the whole roll. */
  const putt = (i) => (h, seed) => { const { ball, cup } = spots(seed)[h], L = Math.hypot(cup[0] - ball[0], cup[1] - ball[1]); return T.pack({ a: Math.atan2(cup[1] - ball[1], cup[0] - ball[0]) + (i % 2 ? 1 : -1) * (0.07 + 0.05 * i), m: L * (1.05 + 0.07 * (i % 4)) }, ball, cup); };
  const v = await site.visitor({ size, day: DAY, before: SPY, kept: memoryOf() });
  await v.open(`?match=${code}&live=${server.port}&${query}`);
  await v.page.waitForFunction(() => /You are Red/.test(document.getElementById("live-box").innerText), { timeout: 20000, polling: 50 });
  const friends = [];
  for (let i = 0; i < Math.max(1, many); i++) {
    friends.push(friend({ port: server.port, code, key: `friend${String(i).padStart(10, "0")}`, putt: putt(i), after: many ? null : 0 }));
    while (!friends[i].room) await sleep(20);
  }
  friends[0].start();
  await v.page.waitForFunction(() => document.querySelector("#game.is-duel") && document.getElementById("play").dataset.phase === "aim", { timeout: 20000, polling: 50 });
  const { seed } = friends[0].room, mine = { ...m, deal: async () => ({ holes: spots(seed).map(({ hole: h, ball, cup }, k) => ({ h, ball, cup, ft: M.LENGTHS[k] })), shift: 0 }) }, me = await player(mine, v, { day: DAY, mode: "sudden", rules });
  return {
    v,
    /** The player's own strike on hole h, once the friends have struck. */
    async strike(h) {
      await v.page.waitForFunction((n, all) => document.getElementById("play").dataset.phase === "aim" && document.getElementById("sign-hole").textContent === String(n) && (!all || /putted/.test(document.getElementById("say").textContent)), { timeout: 60000, polling: 50 }, h + 1, many);
      await sleep(400);
      Object.assign(me, { card: Array(h).fill(1), ball: null, strokes: 0 });
      await me.putt({ check: false, turn: 0.05, pace: 1.1 });
    },
    async close() { await v.close(); for (const f of friends) f.ws.terminate(); server.close(); },
  };
}
for (const q of [1, 4]) for (const many of [0, 1, 3, 7]) add(`the budget at level ${q} with ${many || "no"} friend${many === 1 ? "" : "s"} beside`, async (faults) => {
  const game = await crowd(many, { query: `view=3d&fps=1&q=${q}` }), { v } = game;
  await live(v);
  await shorten(v);
  const start = await seen(v);
  await weigh(v);
  for (let h = 1; h < 4; h++) { // the first hole brings the 3D view up
    if (h === 1) { await game.strike(0); await v.page.waitForFunction(() => document.getElementById("sign-hole").textContent === "2", { timeout: 60000, polling: 50 }); }
    if (h === 1) await v.page.evaluate(() => { window.__gl.most = window.__gl.mostTris = 0; }); // the cost of a live hole starts here. The cases above have the way up
    await game.strike(h);
    await rolled(v);
  }
  const wide = await v.page.$$eval("#card li", (all) => all.filter((li) => li.scrollWidth > li.clientWidth + 1).length);
  if (wide) faults.push(`${wide} of the ${Math.max(1, many) + 1} players do not fit in the row with the score`);
  const key = `${q}, ${many} beside`;
  (report.budget ??= {})[key] = await costs(v, q, start, faults);
  faults.push(...v.errors);
  await game.close();
  return JSON.stringify(report.budget[key]);
});
add("the files of the 3D view", async (faults) => {
  const size = readdirSync(GL).reduce((a, f) => a + statSync(join(GL, f)).size, 0);
  if (size > 90 * 1024) faults.push(`${Math.round(size / 1024)} KB in gl/`);
  for (const f of readdirSync(GL)) if (/from ["'](?!\.)|import\(["'](?!\.)/.test(readFileSync(join(GL, f), "utf8"))) faults.push(`${f} loads something from outside`);
  return `${Math.round(size / 1024)} KB`;
});
add("it draws only when something changes, and not in a hidden tab", async (faults) => {
  const { v, me } = await table();
  await live(v);
  await sleep(1000);
  const count = () => v.page.evaluate(() => window.__gl.frames), grid = await count();
  await sleep(1500);
  if (await count() - grid > 1) faults.push(`${await count() - grid} pictures of the green were drawn in 1.5 s while only the arrows moved`);
  await v.page.evaluate(() => document.getElementById("grid").click()); // in the settings, which would cover the green
  await sleep(700);
  const before = await count();
  await sleep(1500);
  if (await count() - before > 1) faults.push(`${await count() - before} frames were drawn in 1.5 s with nothing to draw`);
  const { down } = await me.putt({ pace: 0.7 });
  await v.page.evaluate(() => { for (const [k, x] of [["hidden", true], ["visibilityState", "hidden"]]) Object.defineProperty(document, k, { configurable: true, get: () => x }); document.dispatchEvent(new Event("visibilitychange", { bubbles: true })); });
  await v.page.evaluate(() => { for (const [k, x] of [["hidden", false], ["visibilityState", "visible"]]) Object.defineProperty(document, k, { configurable: true, get: () => x }); document.dispatchEvent(new Event("visibilitychange", { bubbles: true })); });
  await me.onward(down);
  faults.push(...me.faults, ...v.errors);
  await v.close();
});
add("reduced motion: the 3D view stands still", async (faults) => {
  const { v, me } = await table({ still: true });
  await live(v);
  const cam = () => v.page.evaluate(() => JSON.stringify(window.nineView.cam)), before = await cam(), { down } = await me.putt({ turn: 0.08, pace: 0.8 }), all = new Set([before]);
  for (let n = 0; n < 15; n++) { if (await v.phase() === "rest") all.add(await cam()); await sleep(50); }
  if (all.size > 1) faults.push(`the camera stood in ${all.size} places during one putt`);
  await me.onward(down);
  faults.push(...me.faults, ...v.errors);
  await v.close();
});
add("a thumb that goes down early gets the aiming view at once", async (faults) => {
  const { v, me } = await table();
  await live(v);
  const { down } = await me.putt({ turn: 0.08, pace: 0.8 });
  if (down) faults.push("the putt was meant to miss");
  await v.until(["aim"], 60000);
  const { behindBall } = await import(new URL(`file://${root}/site/nine-greens/camera.js`)), d = (await m.deal(DAY, "regular")).holes[3], got = await me.putt({ held: async () => {
    const cam = await v.page.evaluate(() => window.nineView.cam && { ...window.nineView.cam }), { w, h } = await v.where(), home = behindBall(d.h, me.ball, d.cup, w, h);
    const off = cam && Math.max(...home.eye.map((x, i) => Math.abs(x - cam.eye[i])), ...home.f.map((x, i) => Math.abs(x - cam.f[i])));
    if (!(off < 1e-3)) faults.push(`with the thumb down the camera is ${off} from the aiming view`);
  } });
  await me.onward(got.down);
  faults.push(...me.faults, ...v.errors);
  await v.close();
});
add("the level that worked is remembered", async (faults) => {
  const { v } = await table();
  await live(v);
  const { level } = await seen(v);
  await v.open("?view=3d&fps=1");
  await live(v);
  const now = await v.page.evaluate(() => window.__gl.levels.find((l) => l > 0));
  if (Math.abs(now - level) > 1) faults.push(`it was at ${level} and starts at ${now}`);
  faults.push(...v.errors);
  await v.close();
  return `level ${level}`;
});

const queue = cases.filter(([name]) => wanted(name));
await Promise.all(Array.from({ length: Number(flag("jobs", 2)) }, async () => {
  for (let c; (c = queue.shift());) {
    const faults = [], note = await c[1](faults).catch((e) => { faults.push(`it stopped: ${e.message.split("\n")[0]}`); });
    tell(c[0], faults, note ?? "");
  }
}));
await site.close();
if (flag("json")) writeFileSync(flag("json"), `${JSON.stringify(report, null, 1)}\n`);
console.log(`${bad} failed. Drawn in software: this says nothing about speed on a real phone.`);
process.exitCode = bad ? 1 : 0;
