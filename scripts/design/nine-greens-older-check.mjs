#!/usr/bin/env node
// Goes from a result to an older nine and from the games page to one, and plays a past nine to its end.
//
//   node scripts/design/nine-greens-older-check.mjs [--root <checkout>] [--out <folder for pictures>]
//
// Half a minute. Exit 1 when something is wrong. Nothing goes out: the clock, the browser's memory and the score service are stand-ins.
import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { flag, memoryOf, model, openBrowser, player, roundOf } from "../../eval/nine-greens/page.mjs";

const root = resolve(flag("root", new URL("../..", import.meta.url).pathname)), out = flag("out");
if (out) mkdirSync(out, { recursive: true });
const DAY = "20270106", LATE = "20270305", m = await model(root), site = await openBrowser(root), faults = [];
const check = (name, ok, got = "") => { if (!ok) faults.push(`${name}${got === "" ? "" : `: ${JSON.stringify(got)}`}`); };
const nine = (d, digits) => ({ d, m: "regular", s: [...digits].map(Number), h: 15 });
/** Today's nine is over, and the one of January 1 counted in its day. The browser dropped its holes since. */
const kept = (day) => memoryOf({ list: [nine("20270101", "212212222"), nine(day, "222222212")], rounds: { [`${day}:regular`]: roundOf("222222212", { rules: m.rulesFor(day).key }) } });
const rows = (v) => v.page.$$eval(".older a", (all) => all.map((a) => ({ day: new URL(a.href).searchParams.get("d"), path: new URL(a.href).pathname, text: a.innerText.replace(/\s+/g, " "), tall: a.getBoundingClientRect().height, cut: a.scrollWidth > a.clientWidth })));
const wide = (v) => v.page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const shot = async (v, css, name) => { if (out) await (await v.page.$(css)).screenshot({ path: join(out, `${name}.png`) }); };

function list(is, all, n, newest) {
  is("every nine is there", all.length === n && all[0]?.day === newest && all.at(-1)?.day === "20261230", [all.length, all[0]]);
  is("each row has its course", all.every((r) => r.text.includes(m.G.dayEntry(m.calendar, r.day).course ?? "Saturday mix")));
  is("it says what was played, where it knows", all.every((r) => (r.day === "20270101" ? / 16 putts$/ : / Play$/).test(r.text)), all.map((r) => r.text).slice(0, 8));
  is("each row fits a thumb and its box", all.every((r) => r.tall >= 44 && !r.cut && r.path === "/nine-greens/"), all[0]);
}

/** Two taps from a result: the link, then the nine. Late in the calendar the list has a choice of course. */
async function fromResult(size, day, n, newest) {
  const name = `${Array.isArray(size) ? size.slice(0, 2).join("x") : size} ${day}`, v = await site.visitor({ size, day, kept: kept(day), still: true }), is = (what, ok, got) => check(`${name}, ${what}`, ok, got);
  await v.open();
  is("the list starts closed", !(await v.text("#older-list")));
  await v.press("#more > summary");
  await v.press("#to-older");
  await v.page.waitForFunction(() => document.getElementById("older").open);
  list(is, await rows(v), n, newest);
  is("the fold is on the screen", await v.page.$eval("#older", (e) => { const { top } = e.getBoundingClientRect(); return top > -2 && top < innerHeight; }));
  is("no page wider than the screen", await wide(v) <= 0, await wide(v));
  await shot(v, "#older", `result-${name}`);
  const choice = await v.page.$("#older select");
  is("a choice of course once there is more than a week", Boolean(choice) === n > 7);
  let want = "20261230";
  if (choice) {
    await v.page.select("#older select", "Bethpage Black");
    const some = await rows(v);
    is("one course alone", some.length > 1 && some.length < n && some.every((r) => r.text.startsWith("Bethpage Black")), some.length);
    want = some.at(-1).day;
  }
  await Promise.all([v.page.waitForNavigation({ waitUntil: "load" }), v.press(`#older a[href="./?d=${want}"]`)]);
  await v.until(["aim"]);
  is("the second tap opens the nine", /for fun|does not count|doesn't count/i.test(await v.text("#status")) && /Bethpage Black/.test(await v.text("#status") + await v.text("#sign-course")), [await v.text("#status"), await v.text("#sign-course")]);
  is("no errors", !v.errors.length, v.errors);
  await v.close();
}

/** An older nine played to its end, one that counted in its day and one that never did: the record stays as it was, and the list learns the putts. */
async function playOne(day) {
  const was = kept(DAY), v = await site.visitor({ day: DAY, kept: was, still: true }), is = (what, ok, got) => check(`playing ${day}, ${what}`, ok, got);
  await v.open(`?d=${day}`);
  const me = await player(m, v, { day }), counted = was.list.some((e) => e.d === day);
  await me.finish(() => ({ again: counted })); // the browser keeps a replay in a place of its own
  const now = await v.kept();
  is("the record stands", JSON.stringify(now.list) === JSON.stringify(was.list), now.list);
  await v.press("#more > summary");
  await v.press("#to-older");
  const row = (await rows(v)).find((r) => r.day === day);
  is("its row", row.text.endsWith(` ${counted ? 16 : me.total()} putts`), row.text);
  is("the card", !me.faults.length, me.faults);
  is("no errors", !v.errors.length, v.errors);
  await v.close();
}

async function gamesPage(size) {
  const name = `games page ${Array.isArray(size) ? size.slice(0, 2).join("x") : size}`, v = await site.visitor({ size, day: DAY, kept: kept(DAY), still: true }), is = (what, ok, got) => check(`${name}, ${what}`, ok, got);
  await v.page.goto(`${v.base}/games/`, { waitUntil: "load" });
  await v.page.waitForSelector("#older a", { visible: true });
  list(is, await rows(v), 7, "20270105");
  is("no page wider than the screen", await wide(v) <= 0, await wide(v));
  await shot(v, "#older", name.replaceAll(" ", "-"));
  await Promise.all([v.page.waitForNavigation({ waitUntil: "load" }), v.press('#older a[href$="?d=20270104"]')]);
  is("a tap opens the nine", await v.until(["aim"]) === "aim" && /d=20270104/.test(v.page.url()), v.page.url());
  is("no errors", !v.errors.length, v.errors);
  await v.close();
}

/** On the first day there is no older nine, and nobody is offered an empty list. */
async function firstDay() {
  const v = await site.visitor({ day: "20261230", kept: memoryOf() });
  await v.open();
  check("first day, no list", await v.page.evaluate(() => document.getElementById("older").hidden && document.getElementById("to-older").hidden));
  await v.page.goto(`${v.base}/games/`, { waitUntil: "networkidle0" });
  check("first day, no list on the games page", await v.page.$eval("#older", (e) => e.hidden));
  await v.close();
}

const SMALL = [320, 568, true];
for (const batch of [
  [() => fromResult("phone", DAY, 7, "20270105"), () => fromResult(SMALL, LATE, 65, "20270304"), () => fromResult("desktop", LATE, 65, "20270304")],
  [() => gamesPage("phone"), () => gamesPage(SMALL), () => gamesPage("desktop"), () => gamesPage("tablet")],
  [() => playOne("20270104"), () => playOne("20270101"), firstDay],
]) await Promise.all(batch.map((run) => run().catch((e) => faults.push(String(e.message ?? e)))));
await site.close();
console.log(faults.length ? faults.map((f) => `FAIL ${f}`).join("\n") : "PASS the older nines: 3 results, 4 games pages, 2 nines played, the first day");
process.exit(faults.length ? 1 : 0);
