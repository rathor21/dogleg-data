#!/usr/bin/env node
// Plays putts with the sound on and writes down the applause as the page starts it: the size the ending asks for, none for a miss, and none before the ball is done.
//
//   node scripts/design/nine-greens-crowd-check.mjs [--root <checkout>] [--out <folder for pictures>]
//
// It reads the ending from the words and the tier on the green, so the applause and the call cannot part ways. It hears nothing: analysis/023-nine-greens/crowd-wav.mjs writes the sounds to files.
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { flag, memoryOf, model, openBrowser, player, sleep } from "../../eval/nine-greens/page.mjs";

const DAY = "20270106", BAKE_MS = 120;
const root = resolve(flag("root", new URL("../..", import.meta.url).pathname)), out = flag("out", null), m = await model(root), site = await openBrowser(root), faults = [];
const at = (path) => import(pathToFileURL(resolve(root, "site/nine-greens", path)).href), { APPLAUSE } = await at("crowd.js");
const list = [{ d: "20270105", m: "regular", s: [2, 2, 2, 2, 2, 2, 2, 2, 2], h: 15 }];
const EAR = `(() => { window.__heard = []; window.__made = 0;
  const Real = window.AudioContext; window.AudioContext = class extends Real { constructor(...a) { super(...a); window.__made++; } };
  const go = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...a) { window.__heard.push({ seconds: this.buffer.duration, phase: document.getElementById("play").dataset.phase }); return go.apply(this, a); }; })()`;
const sizeOf = ({ seconds }) => APPLAUSE.findIndex((a) => Math.abs(a.seconds - seconds) < 1e-3) + 1;
/** The applause since the last look. The putt's own sounds last 0.2, 0.6, 0.9, 1 and 2 seconds, which no applause does. */
const heard = async (v) => (await v.page.evaluate(() => window.__heard.splice(0))).map((h) => ({ size: sizeOf(h), phase: h.phase })).filter((h) => h.size);

/** A pull that slides by the cup within two inches of its edge. */
function slidesBy(me, height) {
  const [x, y] = me.travel(me.want({ pace: 1.1 }), height);
  for (let off = 0; off < 60; off++) for (const px of [[x + off, y], [x - off, y], [x + off, y + 8], [x - off, y + 8]]) {
    const r = me.expect(px, height), path = r?.path.map((p) => [p[1], p[2]]);
    if (r && !r.holed && Math.min(...path.map(([a, b]) => Math.hypot(a - r.cup[0], b - r.cup[1]))) < 0.09) return px;
  }
  return null;
}

async function round(mode, shots) {
  const v = await site.visitor({ day: DAY, kept: memoryOf({ list, sound: true }), before: EAR }), { holes } = await m.deal(DAY, mode), seen = [];
  await v.open(mode === "regular" ? "" : `?m=${mode}`);
  const me = await player(m, v, { day: DAY, mode }), expect = me.expect;
  me.expect = (px, height) => { const r = expect(px, height); return r && { ...r, cup: holes[me.card.length].cup }; };
  const made = await v.page.evaluate(() => window.__made);
  if (made) faults.push(`${mode}: audio was set up before the first touch`);
  for (const [n, shot] of shots.entries()) {
    const hole = holes[me.card.length], from = me.ball ?? hole.ball, ft = Math.hypot(from[0] - hole.cup[0], from[1] - hole.cup[1]) / m.G.FT, height = (await v.where()).h;
    if (await v.page.$eval("#tale", (el) => !el.hidden)) await v.press("#tale-go");
    const exact = shot === "near" ? slidesBy(me, height) : null;
    if (shot === "near" && !exact) { faults.push(`${mode}: no pull slides by on putt ${n + 1}`); break; }
    const { down } = await me.putt({ exact, ...(shot === "short" && { pace: 0.55 }) });
    await v.until(["rest", "over"]);
    const call = await v.page.evaluate(() => ({ words: document.querySelector("#call b, #call :first-child").textContent, tier: Number(document.getElementById("call").dataset.tier) }));
    await sleep(60);
    if (out) await v.page.screenshot({ path: `${out}/crowd-${mode}-${n + 1}.png` });
    const said = (await heard(v)).map((h) => `applause ${h.size} at ${h.phase}`), want = call.tier ? [`applause ${Math.min(4, call.tier)} at rest`] : [];
    seen.push(`${ft.toFixed(0)} ft, ${call.words} ${said.join(" + ") || "nothing"}`);
    if (said.join() !== want.join()) faults.push(`${mode}, putt ${n + 1} from ${ft.toFixed(1)} ft, "${call.words}", tier ${call.tier}: heard ${said.join(", ") || "nothing"}, wanted ${want.join(", ") || "nothing"}`);
    if (down) { await sleep(600); await v.press("#next"); }
    if (me.over()) break;
    await v.until(["aim"]);
  }
  faults.push(...me.faults, ...v.errors);
  console.log(`${mode}\n  ${seen.join("\n  ")}`);
  await v.close();
}

await round("regular", ["in", "near", "in", "in", "in", "in", "short", "in", "in", "in", "in", "in", "in"]);

const v = await site.visitor({ day: DAY, kept: memoryOf({ list }) });
await v.open();
const ms = await v.page.evaluate(async () => {
  const { APPLAUSE } = await import("./crowd.js"), began = performance.now();
  for (const { seconds, fill } of APPLAUSE) for (const _ of fill(new Float32Array(Math.round(seconds * 48000)), 48000));
  return performance.now() - began;
});
await v.close();
console.log(`baking all of it in Chrome, the first time: ${ms.toFixed(0)} ms of ${BAKE_MS}`);
if (ms > BAKE_MS) faults.push(`baking takes ${ms.toFixed(0)} ms`);
await site.close();
console.log(faults.length ? `FAIL\n  ${faults.join("\n  ")}` : "PASS: each one-putt has the applause its call asks for, a miss has none, and none comes early");
process.exit(faults.length ? 1 : 0);
