// Opens the tempo tool in Chrome, sets every count, the ends and the middle of both times, the lock, the pause and
// both sounds, and compares the page with tempo.js. Then it presses play and checks each tone's time.
// The model has no handicap, so there is none to step through.
//
//   node scripts/design/swing-tempo-check.mjs
//
// It fails if a number or an address differs from the model, if a tag or a label in the picture touches another, or
// if play or a white tile sits below a phone's first screen. Takes about 20 seconds.

import * as M from "../../site/swing-tempo/tempo.js";
import { openSite } from "./page-check.mjs";

const site = await openSite();
const { problems } = site;
let states = 0;

// Runs in the page.
function read() {
  const $ = (id) => document.getElementById(id);
  const svg = $("swing").querySelector("svg"), box = (e) => e.getBoundingClientRect(), frame = box(svg), faults = window.pageFaults();
  const words = [...svg.querySelectorAll("svg > text:not(.digits)")].map((e) => [e.textContent, box(e)]);
  words.forEach(([text, a], i) => {
    if (a.left < frame.left - 1 || a.right > frame.right + 1) faults.push(`"${text}" leaves the picture`);
    for (const [other, b] of words.slice(i + 1)) if (a.left < b.right && b.left < a.right && a.top < b.bottom - 4 && b.top < a.bottom - 4) faults.push(`"${text}" touches "${other}"`);
  });
  return {
    big: $("answer").querySelector(".tile").textContent, facts: [...$("facts").querySelectorAll("b")].map((b) => b.textContent).join(), tags: [...svg.querySelectorAll(".tag .digits")].map((t) => t.textContent).join(),
    dials: ["back", "down"].map((id) => $(id).querySelector("b").textContent).join(), preset: $("preset").value, mine: $("others").querySelector(".is-on").textContent,
    pressed: [$("sound"), $("lock")].map((s) => Object.values({ ...s.querySelector('[aria-pressed="true"]').dataset })[0]).join(), pause: $("pause").querySelector("input").value,
    query: location.search.slice(1), rows: $("others").children.length, faults,
  };
}
function compare(st, got, where) {
  states++;
  const same = (what, a, b) => { if (String(a) !== String(b)) problems.push(`${where}: ${what} is "${a}", the model says "${b}"`); };
  const [b, d] = [st.back_s, st.down_s];
  same("the ratio", got.big, M.ratioText(b, d).replace(" to 1", ""));
  same("the white tiles", got.facts, [M.fixed(b, 2), M.fixed(d, 2), st.sound === "beat" ? M.beat(d).bpm_text.replace(" bpm", "") : M.fixed(b + d, 2)]);
  same("the picture", got.tags, ["0 s", M.timeText(b), M.timeText(b + d)]);
  same("the sliders", got.dials, [M.timeText(b), M.timeText(d)]);
  same("the count", got.preset, st.preset ?? "own");
  if (!got.mine.includes(`${M.timeText(b)} + ${M.timeText(d)}`)) problems.push(`${where}: the compare list shows "${got.mine}"`);
  same("the buttons", got.pressed, [st.sound, st.lock ? 1 : 0]);
  same("the pause", got.pause, st.pause_s);
  same("the address", got.query, M.urlFromState(st));
  same("the compare list", got.rows, 13);
  got.faults.forEach((f) => problems.push(`${where}: ${f}`));
}

const jobs = [];
for (const s of ["", "&s=beat"]) for (const w of [320, 390, 820, 1440]) {
  for (const k of M.PRESET_KEYS.full) jobs.push([`t=${k}${s}`, w]);
  jobs.push([`m=putt${s}`, w]);
}
for (const b of [400, 401, 730, 1040, 2000]) for (const d of [150, 267, 340, 800]) for (const m of ["", "m=putt&"]) for (const w of [320, 1440]) jobs.push([`${m}b=${b}&d=${d}&l=${jobs.length % 2}&p=${[2, 6, 10][jobs.length % 3]}`, w]);
jobs.push(["t=nope&b=1&d=9999&p=99&s=x&m=y", 390]);
const lanes = Array.from({ length: 6 }, (_, k) => jobs.filter((_, i) => i % 6 === k));
await Promise.all(lanes.map(async (lane) => {
  const page = await site.open("swing-tempo/", 390);
  const base = page.url().split("?")[0], faults = await page.evaluate(() => window.pageFaults.toString());
  for (const [q, width] of lane) {
    await page.setViewport({ width, height: 900 });
    await page.goto(`${base}?${q}`, { waitUntil: "load" });
    await page.waitForSelector("#swing svg");
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(`window.pageFaults = ${faults}`);
    compare(M.stateFromUrl(q), await page.evaluate(read), `?${q} at ${width}`);
  }
}));

// The controls. A long drag with the lock on comes back to the ratio it started from.
const page = await site.open("swing-tempo/", 390);
const st = M.stateFromUrl("");
const check = async (what) => compare(st, await page.evaluate(read), what);
const slide = (id, values) => page.$eval(`#${id}-range`, (el, vs) => { for (const v of vs) { el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); } }, values);
await slide("back", Array.from({ length: 80 }, (_, i) => 0.5 + ((i * 37) % 80) / 100).concat(0.9));
Object.assign(st, { preset: null }); [st.back_s, st.down_s] = M.lockedEdit("back", 0.9, ...M.presetTimes("24-8")); await check("a long drag to 0.90");
await page.evaluate(() => { document.getElementById("settings").open = true; });
await page.click('#lock [data-lock="0"]'); st.lock = false; await check("lock off");
await slide("down", [0.34]); st.down_s = 0.34; await check("downswing alone");
await page.$eval("#b-in", (el) => { el.value = "1.04"; el.dispatchEvent(new Event("input", { bubbles: true })); }); st.back_s = 1.04; await check("typed backswing");
await page.click('#pause [data-step="1"]'); st.pause_s = 5; await check("a 5 second pause");
await page.select("#preset", "21-7"); st.preset = "21-7"; [st.back_s, st.down_s] = M.presetTimes("21-7"); await check("the 21/7 count");

// Play: each tone starts where schedule() puts it. Stop: no tone is left.
const heard = await page.evaluate(async () => {
  const times = [], start = OscillatorNode.prototype.start;
  OscillatorNode.prototype.start = function (t) { times.push(t); return start.call(this, t); };
  const play = document.getElementById("play"), wait = (ms) => new Promise((done) => setTimeout(done, ms));
  play.click();
  await wait(1500);
  const during = { word: play.textContent.trim(), pressed: play.getAttribute("aria-pressed"), phase: document.getElementById("phase").textContent };
  play.click();
  const n = times.length;
  await wait(300);
  return { gaps: times.slice(0, 3).map((t) => t - times[0]), during, after: play.textContent.trim(), late: times.length - n };
});
const want = M.schedule(st.back_s, st.down_s, st.pause_s, 1).map((e) => e.t);
if (heard.gaps.length < 3 || heard.gaps.some((t, i) => Math.abs(t - want[i]) > 1e-6)) problems.push(`the tones start at ${heard.gaps}, the model says ${want}`);
if (heard.during.word !== "Stop" || heard.during.pressed !== "true" || !heard.during.phase.startsWith("Pause")) problems.push(`while it plays the button says ${JSON.stringify(heard.during)}`);
if (heard.after !== "Play" || heard.late) problems.push("stop left a tone behind");

for (const [w, h] of [[390, 844], [844, 390]]) {
  await page.setViewport({ width: w, height: h });
  const bottom = await page.evaluate((all) => Math.max(...document.querySelectorAll(all ? "#play, #facts li" : "#play").values().map((e) => e.getBoundingClientRect().bottom)), h > w);
  if (bottom > h) problems.push(`play or a white tile ends at ${Math.round(bottom)} on a ${w} by ${h} phone`);
}
await site.close("swing-tempo", states);
