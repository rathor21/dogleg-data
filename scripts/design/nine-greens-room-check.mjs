// The trophy room of Nine Greens: its button in play and on a result, and the box it opens.
// Run it with: node scripts/design/nine-greens-room-check.mjs
// It fails if the button covers the red word after a putt, if it is not on the first screen of a result, if it is not whole on the green in any game at any size, if it touches another part on the green or the middle where the ball lies,
// if axe finds a serious fault in the box, if the box leaves the screen, scrolls sideways or cuts off its way out, if a way in or a way out does not work, or if the round under it moves.

import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { openSite } from "./page-check.mjs";

const AXE = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");

const SIZES = [[320, 568], [320, 640], [359, 641], [360, 640], [375, 553], [390, 664], [390, 844], [430, 932], [621, 900], [768, 1024], [820, 1180], [667, 375], [844, 390], [932, 430], [1024, 768], [1440, 900]];
const GAMES = ["", "?r=2", "?m=famous", "?m=major&r=2", "?m=practice", "?m=sudden"];
const site = await openSite();
const bad = (what) => site.problems.push(what);
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const DAY_MS = 864e5, dayOf = (d) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
const list = Array.from({ length: 12 }, (_, i) => ({ d: dayOf(new Date(Date.now() - (i + 1) * DAY_MS)), m: "regular", s: [2, 1, 2, 2, 2, 1, 2, 2, 2], h: 9 })).reverse();
const player = (fresh) => fresh.evaluateOnNewDocument((kept) => { if (!localStorage.getItem("dd-nine-greens")) localStorage.setItem("dd-nine-greens", kept); }, JSON.stringify({ practiced: true, list, sudden: 6 }));
const ready = (page) => page.waitForSelector(".game.is-over, #length:not(:empty)");
const isOpen = (page) => page.evaluate(() => document.getElementById("yours").open);
let states = 0;

/** What is wrong with the button on the green, in words. */
const onGreen = () => {
  const el = (id) => document.getElementById(id), box = (id) => el(id).getBoundingClientRect(), seen = (id) => el(id).checkVisibility({ visibilityProperty: true });
  if (!seen("trophies")) return ["is not on the green"];
  const me = box("trophies"), stage = box("play"), out = [];
  if (me.left < stage.left || me.top < stage.top || me.bottom > stage.bottom || me.bottom > innerHeight) out.push("is not whole on the green and the screen");
  if (me.height < 44 || me.width < 44) out.push(`is ${Math.round(me.width)} x ${Math.round(me.height)} px`);
  if (me.right > (stage.left + stage.right) / 2 - 12) out.push("lies over the ball");
  if (el("trophies").scrollWidth > el("trophies").clientWidth) out.push("cuts off its name");
  for (const id of ["putt", "mini", "sound", "walk", "next"]) if (seen(id) && box(id).width) {
    const b = box(id);
    if (me.left < b.right && b.left < me.right && me.top < b.bottom && b.top < me.bottom) out.push(`touches #${id}`);
  }
  return out;
};
/** The words that the button would cover. They show for a second or two after a putt, and lie on top of what they touch. */
const wordsOver = () => {
  const call = document.getElementById("call"), me = document.getElementById("trophies").getBoundingClientRect();
  call.hidden = false;
  call.style.pointerEvents = "auto"; // so the point under it can be asked for
  const over = ["Lipped out!", "So close!", "Way short", "12 in a row"].filter((word) => {
    call.firstElementChild.textContent = word;
    const b = call.getBoundingClientRect(), x = (Math.max(me.left, b.left) + Math.min(me.right, b.right)) / 2, y = (Math.max(me.top, b.top) + Math.min(me.bottom, b.bottom)) / 2;
    return me.left < b.right && b.left < me.right && me.top < b.bottom && b.top < me.bottom && document.elementFromPoint(x, y) !== call;
  });
  call.hidden = true;
  call.style.pointerEvents = "";
  return over;
};
/** What is wrong with the open box. */
const inRoom = () => {
  const room = document.getElementById("yours"), r = room.getBoundingClientRect(), body = room.querySelector(".room"), out = [];
  if (!room.open) return ["did not open"];
  if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) out.push("leaves the screen");
  if (body.scrollWidth > body.clientWidth) out.push(`scrolls sideways by ${body.scrollWidth - body.clientWidth} px`);
  for (const part of body.querySelectorAll("button, summary, a, #collection-panel")) part.scrollIntoView(); // as the browser does for the Tab key
  if (room.scrollTop) out.push(`slides its own name away by ${Math.round(room.scrollTop)} px`);
  const close = document.getElementById("room-close").getBoundingClientRect();
  if (close.top < r.top || close.right > r.right || close.height < 44) out.push("has no whole way out");
  for (const e of body.querySelectorAll("*")) if (!e.children.length && e.textContent.trim() && e.checkVisibility() && !e.closest(".sr-only") && parseFloat(getComputedStyle(e).fontSize) < 14) { out.push(`has text of ${getComputedStyle(e).fontSize}`); break; }
  return out;
};

const waiting = GAMES.flatMap((query) => [["new", () => {}], ["known", player]].map((who) => [query, ...who]));
await Promise.all([1, 2, 3, 4].map(async () => {
  while (waiting.length) {
    const [query, who, prepare] = waiting.shift(), page = await site.open(`nine-greens/${query}`, 1440, prepare);
    await ready(page);
    await page.evaluate(() => { if (!document.getElementById("tale").hidden) document.getElementById("tale-go").click(); });
    for (const [width, height] of SIZES) {
      await page.setViewport({ width, height });
      await page.evaluate(() => scrollTo(0, 0));
      for (const next of [false, true]) { // while a putt is up, then with "Next hole" on the green
        await page.evaluate((on) => { document.getElementById("next").hidden = !on; }, next);
        const faults = await page.evaluate(onGreen);
        states++;
        if (!next) for (const word of await page.evaluate(wordsOver)) bad(`${width} x ${height}, "${query}": the button lies over "${word}"`);
        if (next) continue; // it steps aside for the button to the next hole
        for (const f of faults) bad(`${width} x ${height}, "${query}", ${who} player${next ? ", next hole" : ""}: the button ${f}`);
      }
      await page.evaluate(() => { document.getElementById("next").hidden = true; document.getElementById("trophies").click(); });
      for (const f of await page.evaluate(inRoom)) bad(`${width} x ${height}, "${query}", ${who} player: the box ${f}`);
      if (!query && [320, 390, 820, 1440].includes(width)) { // the room is shut when a page loads, so measure.mjs never sees inside
        await page.evaluate(AXE);
        for (const id of await page.evaluate(async () => (await axe.run("#yours")).violations.filter((v) => /serious|critical/.test(v.impact)).map((v) => v.id))) bad(`${width} x ${height}, ${who} player: a serious axe failure in the box, ${id}`);
      }
      await page.evaluate(() => document.getElementById("yours").close());
    }
    await page.browserContext().close();
  }
}));

// Each way in and out, in the middle of a round that must stand as it was.
const page = await site.open("nine-greens/", 390, player);
await ready(page);
await page.setViewport({ width: 390, height: 664 });
const under = () => page.evaluate(() => ["length", "so-far", "sign-hole", "card"].map((id) => document.getElementById(id).textContent).join("|") + localStorage.getItem("dd-nine-greens"));
const before = await under();
for (const [way, leave] of Object.entries({
  "the Close button": () => page.click("#room-close"),
  Escape: () => page.keyboard.press("Escape"),
  "a tap beside the box": () => page.mouse.click(3, 3),
})) {
  await page.click("#trophies");
  if (!await isOpen(page)) bad("a tap on the button opens nothing");
  await leave();
  await wait(50);
  if (await isOpen(page)) bad(`${way} does not close the box`);
  if (await page.evaluate(() => document.activeElement.id) !== "trophies") bad(`${way} loses the keyboard's place`);
  if (await under() !== before) bad(`${way}: the round under the box changed`);
  states++;
}
await page.click("#trophies");
const shown = await page.evaluate(() => Object.fromEntries(["medal-panel", "record-panel", "collection-panel"].map((id) => [id, document.getElementById(id).textContent])));
if (!/The Regular/.test(shown["medal-panel"]) || !/Green Jacket/i.test(shown["medal-panel"])) bad("the medals are not all in the box");
if (!/12\s*rounds/.test(shown["record-panel"]) || !/Sudden Death/i.test(shown["record-panel"])) bad("the record is not whole in the box");
if (!/Courses/.test(shown["collection-panel"])) bad("the courses are not in the box");
const icons = await page.evaluate(() => [...document.querySelectorAll("#medal-panel .shelf svg")].filter((s) => s.getBoundingClientRect().width > 30).length);
if (icons < 29) bad(`${icons} of 29 medals have a picture`);
await page.click("#medal-panel [data-medal]"); // a medal opens its card over the box, and the card closes alone
if (!await page.evaluate(() => document.getElementById("medal-box").open)) bad("a tap on a medal shows nothing");
await page.keyboard.press("Escape");
await wait(50);
if (!await isOpen(page)) bad("closing a medal closes the whole box");
await page.click("#stats-fold > summary");
await page.click("#record-panel [data-month]:not([hidden])"); // an older month, which must stand when the page hears from the score service
const month = () => page.evaluate(() => document.querySelector(".record-month").dataset.shows), older = await month();
await page.evaluate(() => { // as the score service's answer leaves it: each round marked as sent
  const kept = JSON.parse(localStorage.getItem("dd-nine-greens"));
  localStorage.setItem("dd-nine-greens", JSON.stringify({ ...kept, list: kept.list.map((e) => ({ ...e, sent: true })) }));
  dispatchEvent(new StorageEvent("storage", { key: "dd-nine-greens" }));
});
if (await month() !== older) bad("the month jumps back while the box is open");
await page.evaluate(() => { // a longer run of Sudden Death ends under the box
  localStorage.setItem("dd-nine-greens", JSON.stringify({ ...JSON.parse(localStorage.getItem("dd-nine-greens")), sudden: 7 }));
  dispatchEvent(new StorageEvent("storage", { key: "dd-nine-greens" }));
});
if (!/7\s*best run/.test(await page.evaluate(() => document.getElementById("record-panel").textContent))) bad("a new best run does not reach the open box");
const head = await page.evaluate(() => { const r = document.getElementById("yours-title").getBoundingClientRect(); return [r.left + 60, r.top + 15]; });
await page.mouse.move(...head);
await page.mouse.down();
await page.mouse.move(2, 2);
await page.mouse.up();
if (!await isOpen(page)) bad("a drag out of the box closes it");

for (const [query, from] of [["?r=212121221", "#result .lead-row [data-room]"], ["#yours", null]]) {
  const result = await site.open(`nine-greens/${query}`, 390, player);
  await ready(result);
  if (from) for (const [width, height] of SIZES) {
    await result.setViewport({ width, height });
    const { bottom, share, wide } = await result.evaluate((s) => { scrollTo(0, 0); const r = document.querySelector(s).getBoundingClientRect(); return { bottom: r.bottom, share: document.getElementById("share").getBoundingClientRect().bottom, wide: document.documentElement.scrollWidth > innerWidth }; }, from);
    if (bottom > Math.max(height, share)) bad(`${width} x ${height}, a result: the button ends at ${Math.round(bottom)} px`);
    if (wide) bad(`${width} x ${height}, a result: the page scrolls sideways`);
    states++;
  }
  if (from) await result.click(from);
  else await wait(300);
  if (!await isOpen(result)) bad(`"${query}": the box does not open`);
  await result.evaluate(() => document.getElementById("yours").close());
  await wait(50);
  if (await result.evaluate(() => location.hash) === "#yours") bad("a reload would open the box again");
  states++;
}
await site.close("nine-greens trophy room", states);
