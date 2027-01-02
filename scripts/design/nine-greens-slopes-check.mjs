// What a player of Nine Greens sees of the slope, and the walk to the hole.
// Run it with: node scripts/design/nine-greens-slopes-check.mjs
// It fails if the tile, the buttons or the small map on the green touch each other, or if the tile covers the flagpole, with our fonts or without them, or if the gauge has no arrows on a putt
// that climbs or falls, or does not hold the inches, or if the arrows on the green have no color, or if the walk does not reach the hole, hits a putt, or comes back to another view
// than the one it left, or if a thumb on the green on the way back strands the player, or if a match against a friend changes the size of the green after the first hole, or if the big map lacks its arrows, or if a short putt or a first visit offers the walk.

import { countArrows, FEWEST_ARROWS } from "../org/arrows.mjs";
import { openSite, siteText } from "./page-check.mjs";

const SIZES = [[320, 568], [320, 640], [359, 641], [361, 700], [375, 553], [375, 667], [390, 664], [390, 844], [430, 932], [667, 375], [844, 390], [768, 1024], [1440, 900]];
const WIDEST = ["45 ft", "▲ 30 in"]; // the widest tile a first putt of the calendar has
const HOLES = 9, KEPT = { practiced: true };
const site = await openSite(), { days } = JSON.parse(siteText("nine-greens/data/days.json"));
const pause = (ms) => new Promise((done) => setTimeout(done, ms));
let states = 0;

const ready = (kept, motion = "reduce") => async (page) => {
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: motion }]);
  await page.evaluateOnNewDocument((k) => localStorage.setItem("dd-nine-greens", JSON.stringify(k)), kept);
};
/** Opens hole `n` of a nine, with the story of a famous putt out of the way. */
async function hole(n, { kept = KEPT, motion, mode = "", day = days[0].date, width = 390, view = "2d" } = {}) {
  const page = await site.open(`nine-greens/?view=${view}${view === "2d" ? "" : "&fps=1"}&d=${day}${mode}${n > 1 ? `&r=${"2".repeat(n - 1)}` : ""}`, width, ready(kept, motion));
  await page.waitForSelector('#play[data-phase="aim"]');
  await page.evaluate(() => { if (!document.getElementById("tale").hidden) document.getElementById("tale-go").click(); });
  return page;
}

// Every hole of a nine, at every size.
const holes = Array.from({ length: HOLES }, (_, k) => k + 1);
await Promise.all([0, 1, 2].map(async (lane) => {
  for (const n of holes.filter((k) => k % 3 === lane)) {
    const page = await hole(n);
    for (const [width, height] of SIZES) {
      states++;
      await page.setViewport({ width, height });
      await pause(160);
      const say = (what) => site.problems.push(`${width} x ${height}, hole ${n}: ${what}`);
      const seen = await page.evaluate(async () => {
        const el = (id) => document.getElementById(id), view = el("view").getBoundingClientRect(), { FT } = await import("./greens.js");
        const shown = ["putt", "walk", "mini", "sound", "trophies"].filter((id) => el(id).checkVisibility({ visibilityProperty: true })).map((id) => ({ id, r: el(id).getBoundingClientRect() }));
        const hits = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom, touch = [];
        shown.forEach((a, i) => { for (const b of shown.slice(i + 1)) if (hits(a.r, b.r)) touch.push(`${a.id} on ${b.id}`); });
        const walk = el("walk").getBoundingClientRect(), gauge = el("climb"), edge = gauge.getBoundingClientRect(), svg = gauge.querySelector("svg");
        return { touch, pole: el("putt").getBoundingClientRect().right - (view.left + view.width / 2), ft: parseFloat(el("length").textContent), rise: el("rise").textContent, gauge: svg.querySelectorAll("[stroke]").length, wide: svg.getBoundingClientRect().width, word: el("steep").textContent, spills: [svg, el("rise"), el("steep")].filter((e) => e.checkVisibility()).map((e) => e.getBoundingClientRect()).some((r) => r.left < edge.left || r.right > edge.right || r.top < edge.top || r.bottom > edge.bottom), walk: el("walk").hidden ? null : [walk.width, walk.height], FT, out: shown.filter(({ r }) => r.left < view.left || r.right > view.right || r.top < view.top || r.bottom > view.bottom).map(({ id }) => id), ball: [...shown].filter(({ id, r }) => id !== "putt" && r.bottom > view.top + view.height * 0.6 && r.left < view.left + view.width / 2 + 10 && r.right > view.left + view.width / 2 - 10).map(({ id }) => id) };
      });
      for (const id of seen.out) say(`${id} leaves the green`);
      for (const id of seen.ball) say(`${id} lies over the ball`);
      for (const what of seen.touch) say(what);
      if (seen.pole > -2) say(`the tile ends ${Math.round(seen.pole)} px past the flagpole`);
      if (/[▲▼]/.test(seen.rise) !== seen.gauge > 0 || (seen.gauge && (!seen.word || seen.wide < 40))) say(`"${seen.rise}" has a gauge of ${seen.gauge} arrows, "${seen.word}", ${seen.wide} px wide`);
      if (seen.spills) say(`"${seen.rise}" is not inside the gauge`);
      if ((seen.ft >= 10) !== Boolean(seen.walk)) say(`a putt of ${seen.ft} ft ${seen.walk ? "offers" : "lacks"} the walk`);
      if (seen.walk && Math.min(...seen.walk) < 44) say(`the button of the walk is ${seen.walk.join(" x ")} px`);
    }
    // The widest tile of the calendar is clear of the flagpole too.
    if (n === 1) for (const [width, height] of SIZES) {
      states++;
      await page.setViewport({ width, height });
      await pause(160);
      const past = await page.evaluate(([ft, rise]) => { const el = (id) => document.getElementById(id), v = el("view").getBoundingClientRect(); el("length").textContent = ft; el("rise").textContent = rise; return el("putt").getBoundingClientRect().right - (v.left + v.width / 2); }, WIDEST);
      if (past > -2) site.problems.push(`${width} x ${height}: a tile of "${WIDEST.join(" ")}" ends ${Math.round(past)} px past the flagpole`);
    }
    // The big map and the picture from the side, on a phone.
    await page.setViewport({ width: 390, height: 664 });
    await page.click("#mini");
    await pause(250);
    const arrows = await page.evaluate(countArrows), colors = await page.evaluate(() => { const c = document.getElementById("side-map"), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; return new Set(Array.from({ length: d.length / 4 }, (_, i) => `${d[4 * i]},${d[4 * i + 1]},${d[4 * i + 2]}`)).size; });
    if (arrows < FEWEST_ARROWS) site.problems.push(`hole ${n}: the big map has ${arrows} arrows`);
    if (colors < 5) site.problems.push(`hole ${n}: the picture from the side is blank`);
    await page.browserContext().close();
  }
}));

// The walk: there, a look back, a pull that is no putt, and home. Once with less motion asked for and once with all of it.
await Promise.all(["reduce", "no-preference"].flatMap((motion) => [2, 8].map(async (n) => {
  states++;
  const page = await hole(n, { motion, kept: { ...KEPT, grid: motion === "reduce" } }), say = (what) => site.problems.push(`the walk on hole ${n}, motion ${motion}: ${what}`);
  await page.setViewport({ width: 390, height: 844 });
  await pause(300);
  const picture = () => page.evaluate(() => document.getElementById("view").toDataURL()), at = () => page.evaluate(() => ({ back: document.getElementById("walk").classList.contains("is-back"), words: document.getElementById("say").textContent, putts: document.getElementById("so-far").textContent, phase: document.getElementById("play").dataset.phase }));
  const home = await picture(), before = await at();
  await page.click("#walk");
  await pause(motion === "reduce" ? 300 : 4200);
  const there = await picture(), far = await at();
  if (there === home) say("nothing moved");
  if (!far.back) say("no way back on the button");
  const box = await (await page.$("#view")).boundingBox(), x = box.x + box.width / 2;
  await page.mouse.move(x, box.y + box.height * 0.7);
  await page.mouse.down();
  await page.mouse.move(x, box.y + box.height * 0.4, { steps: 4 });
  await page.mouse.up();
  await pause(300);
  if (await picture() === there) say("a drag does not look along the putt");
  await page.click("#walk");
  await pause(motion === "reduce" ? 300 : 4200);
  const after = await at();
  if (await picture() !== home) say("it comes back to another view");
  if (after.phase !== "aim" || after.putts !== before.putts) say(`it took the round from ${JSON.stringify(before)} to ${JSON.stringify(after)}`);
  if (after.back || after.words !== before.words) say(`it left the words "${after.words}"`);
  // Now a pull is a putt again.
  await page.mouse.move(x, box.y + box.height * 0.3);
  await page.mouse.down();
  await page.mouse.move(x, box.y + box.height * 0.6, { steps: 4 });
  await page.mouse.up();
  await pause(200);
  if ((await at()).phase === "aim") say("no putt could be hit after it");
  await page.browserContext().close();
})));

// A thumb that comes down on the way back gets the ball at once, and its pull is a putt.
await Promise.all([["a pull", 90], ["a thumb that trembles", 1]].map(async ([name, far]) => {
  states++;
  const page = await hole(8, { motion: "no-preference", kept: { ...KEPT, grid: false } });
  await page.setViewport({ width: 390, height: 844 });
  await pause(300);
  const picture = () => page.evaluate(() => document.getElementById("view").toDataURL()), home = await picture(), box = await (await page.$("#view")).boundingBox(), x = box.x + box.width / 2, y = box.y + box.height * 0.3;
  await page.click("#walk");
  await pause(4200);
  await page.click("#walk");
  await pause(500);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + far, { steps: 4 });
  await page.mouse.up();
  await pause(300);
  const phase = await page.$eval("#play", (el) => el.dataset.phase);
  if (far > 50 ? phase === "aim" : await picture() !== home) site.problems.push(`${name} on the way back from the hole leaves the player on the way`);
  await page.browserContext().close();
}));

// A match against a friend: the green of the first hole is as tall as the next one's.
await Promise.all([[320, 568], [375, 620], [393, 659], [393, 852], [440, 812]].map(async ([width, height]) => {
  const tall = [];
  for (const played of ["", "2"]) {
    states++;
    const page = await site.open("nine-greens/?view=2d&c=222222222", width, async (fresh) => {
      const now = new Date(), today = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`, holes = [...played].map(() => ({ holed: false, x: 0, y: 0.3, side: null, low: null, ft: 8, pace: 0, aim: 0, p: null, n: 2 }));
      await ready({ ...KEPT, rounds: played ? { [`${today}:regular`]: { holes, strokes: 0, ball: null, first: null, lineUsed: false, again: false, rank: null, shot: null } } : {} })(fresh);
      await fresh.setViewport({ width, height });
    });
    await page.waitForSelector('#play[data-phase="aim"]');
    await page.setViewport({ width, height });
    await pause(200);
    tall.push(await page.evaluate(() => [document.getElementById("sign-hole").textContent, Math.round(document.getElementById("play").getBoundingClientRect().height)]));
    await page.browserContext().close();
  }
  if (tall.map(([n]) => n).join() !== "1,2" || tall[0][1] !== tall[1][1]) site.problems.push(`${width} x ${height}, a match: the green is ${tall.map(([n, h]) => `${h} px tall on hole ${n}`).join(" and ")}`);
}));

// In 3D a walk may start while the view still glides back after a miss. It ends at the same picture as a walk from rest, and comes home to the same one.
{
  states++;
  const page = await hole(8, { view: "3d&q=1", motion: "no-preference", kept: { ...KEPT, grid: false } });
  await page.setViewport({ width: 390, height: 844 });
  await page.waitForSelector("#land", { timeout: 20000 });
  await pause(500);
  const box = await (await page.$("#view")).boundingBox(), x = box.x + box.width / 2, eye = () => page.evaluate(() => window.nineView.cam.eye.map((v) => Math.round(v * 100)).join());
  await page.mouse.move(x, box.y + 90);
  await page.mouse.down();
  await page.mouse.move(x + 20, box.y + 90 + box.height * 0.2, { steps: 4 });
  await page.mouse.up();
  await page.waitForSelector('#play[data-phase="rest"]', { timeout: 15000 });
  await page.waitForSelector('#play[data-phase="aim"]', { timeout: 15000 });
  if (await page.$eval("#walk", (el) => el.hidden)) site.problems.push("the 3D walk: the miss ended too near to walk, so nothing was checked");
  else {
    await page.click("#walk"); // at once, in the middle of the glide
    await pause(4500);
    const first = await eye();
    await page.click("#walk");
    await pause(4500);
    const home = await eye();
    await page.click("#walk");
    await pause(4500);
    if (await eye() !== first) site.problems.push(`the 3D walk ends at ${first} after a miss, and at ${await eye()} from rest`);
    if (first === home) site.problems.push("the 3D walk did not move");
  }
  await page.browserContext().close();
}

// Without the web fonts the tile still ends before the flagpole.
await Promise.all([2, 4, 8].map(async (n) => {
  const page = await site.open(`nine-greens/?view=2d&d=${days[0].date}&r=${"2".repeat(n - 1)}`, 390, async (fresh) => {
    await ready(KEPT)(fresh);
    await fresh.setRequestInterception(true);
    fresh.on("request", (r) => (/^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(r.url()) ? r.abort() : r.continue()));
  });
  await page.waitForSelector('#play[data-phase="aim"]');
  for (const [width, height] of SIZES.filter(([w]) => w < 621)) {
    states++;
    await page.setViewport({ width, height });
    await pause(120);
    const past = await page.evaluate(() => { const v = document.getElementById("view").getBoundingClientRect(); return document.getElementById("putt").getBoundingClientRect().right - (v.left + v.width / 2); });
    if (past > -2) site.problems.push(`${width} x ${height}, hole ${n}, no web fonts: the tile ends ${Math.round(past)} px past the flagpole`);
  }
  await page.browserContext().close();
}));

// The arrows carry their colors, in 2D, on ground without slope colors.
{
  states++;
  const page = await hole(8, { kept: { ...KEPT, colors: false } });
  await page.setViewport({ width: 390, height: 844 });
  await pause(300);
  const orange = await page.evaluate(() => { const c = document.getElementById("view"), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 235 && d[i + 1] > 90 && d[i + 1] < 205 && d[i + 2] < 90) n++; return n; });
  if (orange < 60) site.problems.push(`hole 8 has ${orange} pixels of steep arrow`);
  await page.browserContext().close();
}
// A first visit has the green to itself.
{
  states++;
  const page = await site.open("nine-greens/?view=2d", 390);
  await page.waitForSelector('#play[data-phase="aim"]');
  if (!(await page.$eval("#walk", (el) => el.hidden))) site.problems.push("a first visit offers the walk on its first putt");
}
await site.close("nine-greens slopes", states);
