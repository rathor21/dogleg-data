#!/usr/bin/env node
// Plays a game in one browser, opens its link in another and compares the friend's ball there with where the first one stopped.
//
//   node scripts/design/nine-greens-friend-check.mjs [--root <checkout>] [--out <folder for pictures>]
//
// Under a minute. Exit 1 when something is wrong. Nothing goes out: the clock, the browser's memory and the score service are stand-ins.
import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { flag, memoryOf, model, openBrowser, player, sleep } from "../../eval/nine-greens/page.mjs";

const root = resolve(flag("root", new URL("../..", import.meta.url).pathname)), out = flag("out"), DAY = "20270106", CM = 0.01;
if (out) mkdirSync(out, { recursive: true });
const load = (file) => import(pathToFileURL(resolve(root, "site/nine-greens", file)).href);
const m = await model(root), S = await load("sudden.js"), T = await load("theirs.js"), site = await openBrowser(root), faults = [];
const check = (name, ok, got = "") => { if (!ok) faults.push(`${name}${got === "" ? "" : `: ${JSON.stringify(got)}`}`); };
const played = memoryOf({ list: [{ d: "20270105", m: "regular", s: [2, 2, 2, 2, 2, 2, 2, 2, 2], h: 15 }] });
/** The Major opens once the day's nine is in. */
const before = (mode) => (mode === "major" ? { ...played, list: [...played.list, { ...played.list[0], d: DAY }] } : played);
const hands = [{ turn: 0.05, pace: 0.8 }, {}, { turn: -0.04, pace: 1.3 }, { pace: 0.55 }]; // two misses to the sides, one meant to go in, one short
const inches = (words) => { const w = words.match(/left it (?:(\d+) ft )?(\d+) in/); return w ? 12 * (w[1] ?? 0) + +w[2] : null; };
/** What follows /nine-greens/ in a link: the page of the score, which sends a browser on to the game, and the game in the query. */
const linkOf = (v, css) => v.page.$eval(css, (b) => b.dataset.copy.split("\n").at(-1).replace("https://doglegdata.com/nine-greens/", ""));
const pulls = (link) => new URLSearchParams(link.split("?")[1]).get("p");

/** The link of a round, and where each first putt stopped from the cup as its own browser saved it. */
async function send(mode) {
  const v = await site.visitor({ day: DAY, kept: before(mode), still: true }), query = mode === "regular" ? "" : `?m=${mode}`;
  await v.open(query);
  const me = await player(m, v, { day: DAY, mode });
  let n = 0;
  await me.finish(() => (me.strokes ? {} : hands[n++ % 4]));
  const { holes } = await me.round(), search = await linkOf(v, "#share");
  check(`${mode}, the link`, new RegExp(`^beat/${mode === "famous" ? "famous-" : ""}${me.total()}/\\?.*&c=${me.card.join("")}&p=[0-9A-Za-z]{${6 * me.card.length}}$`).test(search), search);
  check(`${mode}, the sender`, !me.faults.length && !v.errors.length, [...me.faults, ...v.errors]);
  await v.close();
  return { mode, search, holes };
}

const FLAG = /^(\d+ up|\d+ down|All square|Hole this to win)$/;
/** Where the green starts on the page, however far it is scrolled. */
const topOf = (v) => v.page.evaluate(() => document.getElementById("view").getBoundingClientRect().top + scrollY);

/** One putt by a friend, and what the page says and shows once the ball has stopped. */
async function putt(v, me, k) {
  if (await v.page.$eval("#tale", (el) => !el.hidden)) await v.press("#tale-go");
  const was = { status: await v.text("#status"), top: await topOf(v) };
  check(`hole ${k + 1}, nothing of the friend's ball before the putt`, !/left it|holed this/.test(was.status), was.status);
  const { down } = await me.putt({ ...hands[(k + 2) % 4], check: false });
  await v.page.waitForFunction(() => /left it|holed this/.test(document.querySelector("#status").innerText + document.querySelector("#say").innerText), { timeout: 15000, polling: 50 }).catch(() => {});
  const row = await v.text("#status"), words = `${row} ${await v.text("#say")}`.match(/Your friend (?:holed this one|left it [^.]+ away)\./)?.[0] ?? ""; // over the green, or under it when who is up takes the row
  return { down, was, row, said: words, top: await topOf(v) };
}

/** Plays a friend's link, and holds each hole's words against what the sender's browser saved. */
async function receive({ mode, search, holes }, { size = "phone", view = "", still = true, most = 9 }) {
  const name = `${mode} ${Array.isArray(size) ? size.slice(0, 2).join("x") : size}${view}`, v = await site.visitor({ size, day: DAY, kept: before(mode), still }), is = (what, ok, got) => check(`${name}, ${what}`, ok, got);
  await v.open(search + view);
  const me = await player(m, v, { day: DAY, mode });
  is("the address keeps the putts", new URL(v.page.url()).searchParams.get("p") === pulls(search));
  is("the page of the score goes on to the game", new URL(v.page.url()).pathname === "/nine-greens/", v.page.url());
  for (let k = 0; k < Math.min(most, holes.length); k++) {
    const theirs = holes[k], { down, was, row, said, top } = await putt(v, me, k), left = Math.hypot(theirs.x, theirs.y) / 0.0254;
    is(`hole ${k + 1}, the words`, theirs.holed ? said === "Your friend holed this one." : Math.abs(inches(said) - left) <= 0.5 + CM / 0.0254, [said, left]);
    if (down) is(`hole ${k + 1}, who is up has the row`, FLAG.test(row), row);
    is(`hole ${k + 1}, the green stays put`, Math.abs(top - was.top) < 1, [was.top, top]);
    if (!still) await sleep(2100); // the camera is back behind the spot
    else await sleep(150);
    if (out) await (await v.page.$("#play")).screenshot({ path: join(out, `${name.replace(/[ &?=]+/g, "-")}-${k + 1}.png`) });
    if (/3d/.test(view)) is("the 3D view was on", await v.page.evaluate(() => window.nineView?.view === "3d"));
    if (me.over()) break;
    await me.onward(down);
    while (me.strokes) { const { down: in_ } = await me.putt({ check: false }); await me.onward(in_); }
    if (!me.over()) is(`hole ${k + 1}, the words go with the next putt`, FLAG.test(await v.text("#status")), await v.text("#status"));
  }
  is("no errors", !v.errors.length, v.errors);
  await v.close();
}

/** Links from before, and links somebody typed: the card still works and no ball shows. */
async function others() {
  for (const q of [`?d=${DAY}&c=222222222`, `?d=${DAY}&c=222222222&p=abc`, `?d=${DAY}&c=222222222&p=${"<b>abc".repeat(9)}`, `?d=${DAY}&c=222222222&p=${"zzzzzz".repeat(9)}`]) {
    const v = await site.visitor({ day: DAY, kept: played, still: true });
    await v.open(q);
    check(`${q}, the heading`, await v.text("#question") === "Beat 18 putts", await v.text("#question"));
    const me = await player(m, v, { day: DAY });
    await me.putt({ pace: 0.5, check: false }); // a gimme: two putts, as the friend took
    await v.until(["rest"]);
    const said = [await v.text("#status"), await v.text("#say"), v.errors];
    check(`${q}, the card alone`, said[0] === "All square" && !/friend/i.test(said[1]) && !v.errors.length, said);
    await v.close();
  }
}

/** Sudden Death: the friend's last putt shows on the one that ended their run. */
async function sudden() {
  const nines = await Promise.all(S.ninesOf(m.G.dayEntry(m.calendar, DAY)).map(m.nine)), spots = S.deal(nines.flatMap((n) => n.holes), 42).map(({ hole, ball, cup }, k) => ({ h: hole, ball, cup, ft: S.LADDER[k] }));
  const mine = { ...m, deal: async () => ({ holes: spots, shift: 0 }) }, rules = m.rulesFor(DAY), game = m.G.gameRules(rules, "regular");
  const run = async (query, makes, each = async () => {}) => {
    const v = await site.visitor({ day: DAY, kept: played, still: true });
    await v.open(query);
    const me = await player(mine, v, { day: DAY, mode: "sudden", rules });
    for (let k = 0; k <= makes; k++) {
      me.strokes = 0;
      await me.putt(k < makes ? { check: false } : { pace: 0.5, check: false });
      me.ball = null;
      if (me.card.length === k) me.card.push(1);
      await each(v, k);
      if (k < makes) await v.page.waitForFunction((n) => document.querySelector("#play").dataset.phase === "aim" && document.querySelector("#sign-hole").textContent === String(n), { timeout: 20000, polling: 50 }, k + 2);
    }
    await v.until(["over"]);
    const search = await linkOf(v, "#run-dare");
    check("Sudden Death, no errors", !v.errors.length, v.errors);
    await v.close();
    return search;
  };
  const search = await run(`?m=sudden&d=${DAY}&s=42&b=9`, 2), pull = pulls(search), { h, ball, cup } = spots[2];
  const got = T.theirPutt(pull, { hole: h, ball, cup, rules: game, holed: false }), words = [];
  check("Sudden Death, the link", /^beat\/sudden-2\/\?.*&b=2&p=[0-9A-Za-z]{6}$/.test(search) && got, search);
  await run(search, 3, async (v, k) => {
    await sleep(250);
    words.push(await v.text("#status"));
    if (out && k === 2) await (await v.page.$("#play")).screenshot({ path: join(out, "sudden-3.png") });
  });
  check("Sudden Death, the third putt alone", words.length === 4 && words.every((w, k) => (k === 2 ? w === T.theirLine(got) : /^A friend holed 2/.test(w))), words);
}

const run = (fn) => fn().catch((e) => faults.push(String(e.message ?? e)));
const chain = (mode, ...friends) => run(async () => { const link = await send(mode); await Promise.all(friends.map((how) => receive(link, how))); });
await Promise.all([
  chain("regular", {}, { view: "&view=3d&q=1&fps=1", still: false, most: 2 }, { view: "&view=2d", size: "landscape", still: false, most: 3 }),
  chain("major", { size: "desktop", most: 3 }).then(() => chain("famous", { size: [320, 568, true] })), run(sudden).then(() => run(others)),
]);
await site.close();
console.log(faults.length ? faults.map((f) => `FAIL ${f}`).join("\n") : "PASS a friend's ball: a nine, The Major, a famous putt and a run of Sudden Death, sent and played in two browsers, in 2D and in 3D");
process.exit(faults.length ? 1 : 0);
