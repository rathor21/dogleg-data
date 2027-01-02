#!/usr/bin/env node
// Plays a friend's link as a match, and holds the heading and the flag after each putt against a count of its own.
//
//   node scripts/design/nine-greens-match-check.mjs [--root <checkout>] [--out <folder for pictures>]
//
// About a minute. Exit 1 when something is wrong. Nothing goes out: the clock, the browser's memory and the score service are stand-ins.
import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { flag, memoryOf, model, openBrowser, player, roundOf, sleep } from "../../eval/nine-greens/page.mjs";

const root = resolve(flag("root", new URL("../..", import.meta.url).pathname)), out = flag("out"), DAY = "20270106", SMALL = [390, 664, true];
if (out) mkdirSync(out, { recursive: true });
const m = await model(root), site = await openBrowser(root), faults = [];
const QUESTION = "What handicap do you putt like?", THEIRS = "212122212", MINE = [1, 2, 3, 1, 1, 1, 2, 1, 2]; // the lead goes to the player, to the friend and back
const sum = (xs) => xs.reduce((a, b) => a + b, 0);
/** Who is up after `k` holes, added up here and not by the page. */
const standing = (mine, k, name) => { const up = sum([...THEIRS].slice(0, k).map(Number)) - sum(mine.slice(0, k)); return up > 0 ? `${up} up${name ? ` on ${name}` : ""}` : up < 0 ? `${-up} down` : "All square"; };
const was = { regular: memoryOf({ list: [{ d: "20270105", m: "regular", s: [2, 2, 2, 2, 2, 2, 2, 2, 2], h: 15 }] }) };
/** Writes down each word that changes over the green while a ball rolls. */
const SPY = `addEventListener("DOMContentLoaded", () => { window.told = []; new MutationObserver(() => { if (document.getElementById("play").dataset.phase === "roll") told.push(document.getElementById("status").textContent); }).observe(document.getElementById("game"), { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["hidden"] }); });`;
const green = (v) => v.page.evaluate(() => { const r = document.getElementById("view").getBoundingClientRect(); return [Math.round(r.top + scrollY), Math.round(r.height)].join(); });
const flagOf = (v) => v.page.evaluate(() => { const f = document.querySelector("#status .flag"); return f ? { words: f.textContent, red: f.classList.contains("is-up"), pops: f.classList.contains("is-new") } : null; });
const fits = (v) => v.page.evaluate(() => { const row = document.getElementById("status"); return document.documentElement.scrollWidth <= innerWidth && row.scrollWidth <= row.clientWidth + 1; });
const shot = async (v, name) => { if (out) await v.page.screenshot({ path: join(out, `${name}.png`) }); };

async function visit(name, query, how = {}) {
  const v = await site.visitor({ size: SMALL, day: DAY, kept: was.regular, before: SPY, ...how });
  await v.open(query);
  return Object.assign(v, { is: (what, ok, got) => { if (!ok) faults.push(`${name}, ${what}: ${JSON.stringify(got)}`); } });
}
/** One putt that leaves the hole open, gives it or drops, and the green around it. */
async function putt(v, me, { leave = null } = {}) {
  if (await v.page.$eval("#tale", (el) => !el.hidden)) await v.press("#tale-go");
  const spot = leave && me.leaves(...leave, (await v.where()).h);
  const before = await green(v), said = await v.page.evaluate(() => { told = []; return document.getElementById("status").textContent; });
  const { down } = await me.putt(spot ? { exact: spot.px } : {});
  await v.until(["rest"]);
  return { down, moved: before === await green(v) ? "" : `${before} to ${await green(v)}`, early: (await v.page.evaluate(() => told)).filter((t) => t !== said) };
}

/** The whole nine, hole by hole, with the lead changing hands. */
async function nine(name, query, { first, heading, name: who = "", ...how }) {
  const v = await visit(name, query, how), { is } = v;
  is("the heading", await v.text("#question") === heading, await v.text("#question"));
  is("no flag before a putt", !(await flagOf(v)), await flagOf(v));
  const words = (await v.page.evaluate(() => [...document.querySelectorAll("#game *")].filter((e) => !e.children.length && e.checkVisibility() && !e.closest(".sr-only, .credit")).map((e) => e.textContent).join(" "))).split(/\s+/).filter((w) => /[a-z]{2}/i.test(w)).length;
  if (first) is("the words of a first visit", words <= 30, words);
  await shot(v, `${name}-0`);
  const me = await player(m, v, { day: DAY }), front = [];
  for (const [k, n] of MINE.entries()) {
    for (let down = false; !down;) {
      const left = n - me.strokes, got = await putt(v, me, left === 1 ? {} : { leave: left === 2 ? [0.5, 1.9] : [4, 9] });
      down = got.down;
      is(`hole ${k + 1}, the green stays put`, !got.moved, got.moved);
      is(`hole ${k + 1}, no word before the ball lies still`, !got.early.length, got.early);
      if (!down) {
        const at = await flagOf(v), open = sum([...THEIRS].map(Number)) - sum(me.card) - me.strokes; // what is left to win with
        is(`hole ${k + 1}, after a miss`, (at?.words ?? "") === (k === 8 && open === 2 ? "Hole this to win" : k ? standing(me.card, k, who) : ""), at);
        if (k === 8) await shot(v, `${name}-to-win`);
        await me.onward(false);
      }
    }
    const at = await flagOf(v), up = Math.sign(sum([...THEIRS].slice(0, k + 1).map(Number)) - sum(me.card));
    is(`hole ${k + 1}, the card`, me.card[k] === n, me.card);
    is(`hole ${k + 1}, who is up`, at?.words === standing(me.card, k + 1, who), at);
    is(`hole ${k + 1}, red for a lead and quiet for none`, at?.red === up > 0, at);
    is(`hole ${k + 1}, it pops when the lead changes hands`, at?.pops === (up !== 0 && up !== front.at(-1)), at);
    if (up) front.push(up);
    is(`hole ${k + 1}, it fits`, await fits(v), "");
    await sleep(400);
    await shot(v, `${name}-${k + 1}`);
    await me.onward(true);
    if (!me.over()) is(`hole ${k + 2}, it stays over the next putt`, (await flagOf(v))?.words === standing(me.card, k + 1, who) && !(await flagOf(v)).pops, await flagOf(v));
    if (k === 0) await shot(v, `${name}-hole-2`);
  }
  is("the lead changed hands twice", new Set(front).size === 2 && front.filter((s, i) => i && s !== front[i - 1]).length === 2, front);
  is("the result asks the game's own question", (await v.words("#question")) === QUESTION, await v.words("#question"));
  await shot(v, `${name}-result`);
  is("the player's card", !me.faults.length && !v.errors.length, [...me.faults, ...v.errors]);
  await v.close();
}

/** A round left half way comes back to the same count, in a hole and between two. */
async function resumed() {
  const half = (more) => ({ ...was.regular, rounds: { [`${DAY}:regular`]: roundOf("1223", { rules: m.rulesFor(DAY).key, ...more }) } });
  const v = await visit("half way", `?d=${DAY}&c=${THEIRS}`, { kept: half() });
  v.is("who is up", (await flagOf(v))?.words === standing([1, 2, 2, 3], 4), await flagOf(v));
  v.is("no pop for old news", !(await flagOf(v)).pops, await flagOf(v));
  await v.close();
}

/** The friend's own putts come with the link: the words on both have a place, and a narrow phone holds them. */
async function narrow() {
  const v = await visit("320 wide", `?d=${DAY}&c=${THEIRS}`, { size: [320, 568, true], kept: memoryOf({ practiced: false }), still: true });
  v.is("it fits", await fits(v), "");
  await shot(v, "narrow-0");
  const me = await player(m, v, { day: DAY });
  const { moved } = await putt(v, me);
  v.is("the green stays put", !moved, moved);
  await shot(v, "narrow-1");
  await v.close();
}

/** With no friend the page is what it was, and a famous putt is a match of one hole. */
async function others() {
  const v = await visit("no friend", "");
  v.is("no match", !(await v.page.$(".is-match")) && await v.words("#question") === QUESTION && await v.text("#status") === "", await v.text("#status"));
  await v.close();
  const f = await visit("a famous putt", `?d=${DAY}&m=famous&c=3`, { still: true });
  f.is("the heading", await f.text("#question") === "Beat 3 putts", await f.text("#question"));
  await f.close();
  const past = await visit("an older day", `?d=20270105&c=${THEIRS}`, { still: true, kept: memoryOf() });
  past.is("the day keeps its words", /just for fun/.test(await past.text("#status")) && await past.text("#question") === "Beat 15 putts", [await past.text("#status"), await past.text("#question")]);
  await shot(past, "older-0");
  const me = await player(m, past, { day: "20270105" }), { moved } = await putt(past, me);
  past.is("the flag takes the row", (await flagOf(past))?.words === "1 up" && !moved, [await flagOf(past), moved]);
  await shot(past, "older-1");
  await past.close();
}

const link = `?d=${DAY}&c=${THEIRS}`, run = (fn) => fn().catch((e) => faults.push(String(e.stack ?? e)));
await Promise.all([
  run(() => nine("new", `?c=${THEIRS}`, { first: true, heading: "Beat 15 putts", kept: memoryOf({ practiced: false }) })).then(() => run(resumed)).then(() => run(narrow)),
  run(() => nine("desk", link, { heading: "Beat 15 putts", size: "desktop", still: true })).then(() => run(others)),
  run(() => nine("sideways", link, { heading: "Beat 15 putts", size: "landscape", still: true })),
]);
await site.close();
console.log(faults.length ? faults.map((f) => `FAIL ${f}`).join("\n") : "PASS a friend's link as a match: the heading, and who is up after every hole, on a phone, on its side and at a desk");
process.exit(faults.length ? 1 : 0);
