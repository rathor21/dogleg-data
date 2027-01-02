#!/usr/bin/env node
// Opens the page of a shared score on a phone, as a friend does from a chat, and looks at where it lands and how long the way took.
// It fails if the friend's match, card or putts are lost, if Back does not leave for where the friend came from, if the way on takes 100 ms or more in the middle one of 15 runs, if the page of the
// score asks for a file, if an old link or one that lost its end breaks, or if a browser without scripts gets anything but one button to play.
//
//   node scripts/design/nine-greens-beat-check.mjs [--root <checkout>] [--out <folder for pictures>]
//
// Half a minute. Exit 1 when something is wrong. nine-greens-friend-check.mjs plays such links to the end.
import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { flag, memoryOf, openBrowser } from "../../eval/nine-greens/page.mjs";

const root = resolve(flag("root", new URL("../..", import.meta.url).pathname)), out = flag("out"), DAY = "20270106", MOST_MS = 100;
if (out) mkdirSync(out, { recursive: true });
const load = (file) => import(pathToFileURL(resolve(root, "site/nine-greens", file)).href);
const { shareLink } = await load("greens.js"), { dareLink } = await load("sudden.js"), site = await openBrowser(root), faults = [], times = [];
const check = (name, ok, got = "") => { if (!ok) faults.push(`${name}${got === "" ? "" : `: ${JSON.stringify(got)}`}`); };
const SITE = "https://doglegdata.com", GAME = "/nine-greens/", nine = [2, 1, 2, 2, 1, 2, 1, 3, 1], P = "Vabc12";
const played = memoryOf({ list: [{ d: DAY, m: "regular", s: [2, 2, 2, 2, 2, 2, 2, 2, 2], h: 15 }] }); // The Major opens once the day's nine is in
const old = (link) => link.replace(/beat\/[^/]+\//, "");

const LINKS = {
  "a nine": [`${shareLink("regular", DAY, nine)}&p=${P.repeat(9)}`, "beat/15/", /^Beat 15 putts$/],
  "The Major": [`${shareLink("major", DAY, nine)}&p=${P.repeat(9)}`, "beat/15/", /^Beat 15 putts$/, played],
  "a famous putt": [`${shareLink("famous", DAY, [2])}&p=${P}`, "beat/famous-2/", /^Beat 2 putts$/],
  "Sudden Death": [dareLink({ d: DAY, seed: 42, made: 7, pull: P }), "beat/sudden-7/", /A friend holed 7 in a row/],
  "over 30 putts": [shareLink("regular", DAY, Array(9).fill(4)), "", /^Beat 36 putts$/],
};
for (const [name, [link, folder, says, kept]] of Object.entries(LINKS)) {
  check(`${name}, the link`, link.startsWith(SITE + GAME + folder) && (folder || !link.includes("beat")), link);
  for (const [how, url] of Object.entries({ new: link, old: old(link) })) {
    const v = await site.visitor({ day: DAY, kept, still: true }), is = (what, ok, got) => check(`${name}, ${how} link, ${what}`, ok, got), asked = [];
    await v.page.goto(`${v.base}/nine-greens/data/days.json`); // where the friend was: a page that asks for no file of its own
    v.page.on("request", (r) => { const { pathname } = new URL(r.url()); if (pathname !== "/favicon.ico") asked.push(pathname); }); // Chrome asks for the icon by itself, whenever it likes
    await v.page.goto(url.replace(SITE, v.base), { waitUntil: "load" });
    await v.until(["aim"]);
    is("lands in the game with all of the address", v.page.url() === old(url).replace(SITE, v.base), v.page.url());
    is("the friend's score", says.test(await v.text(name === "Sudden Death" ? "#status" : "#question")), [await v.text("#question"), await v.text("#status")]);
    if (folder && how === "new") {
      is("the page of the score asks for nothing", asked[1] === GAME, asked.slice(0, 3));
      is("the game sees no page of ours before it, as with an old link", await v.page.evaluate(() => document.referrer === ""));
    }
    if (out) await v.page.screenshot({ path: join(out, `${name.replaceAll(" ", "-")}-${how}.png`) });
    await v.page.goBack({ waitUntil: "load" });
    is("Back leaves", new URL(v.page.url()).pathname === "/nine-greens/data/days.json", v.page.url());
    is("no errors", !v.errors.length, v.errors);
    await v.close();
  }
}

/** From the answer for the page of the score to the request for the game. Nearly all of it is the browser going from one page to the next. */
for (let n = 0; n < 15; n++) {
  const v = await site.visitor({ day: DAY, still: true }), cdp = await v.page.createCDPSession(), at = {};
  await cdp.send("Network.enable");
  cdp.on("Network.responseReceived", ({ response, timestamp }) => { if (response.url.includes("/beat/")) at.got = timestamp; });
  cdp.on("Network.requestWillBeSent", ({ request, timestamp }) => { if (/\/nine-greens\/\?/.test(request.url)) at.left = timestamp; });
  await v.page.goto(LINKS["a nine"][0].replace(SITE, v.base), { waitUntil: "domcontentloaded" });
  times.push(1000 * (at.left - at.got));
  await v.close();
}
times.sort((a, b) => a - b);
check("the way on, in ms", times[7] < MOST_MS, times);

{ // what a link keeps when an app cuts its end off, and a browser without scripts
  const v = await site.visitor({ day: DAY, still: true });
  await v.page.goto(`${v.base}${GAME}beat/15/`, { waitUntil: "load" });
  await v.until(["aim"]);
  check("a link without its end opens today's game", new URL(v.page.url()).pathname === GAME && !(await v.text("#status")), v.page.url());
  await v.page.setJavaScriptEnabled(false);
  await v.page.goto(`${v.base}${GAME}beat/15/`, { waitUntil: "load" });
  const links = await v.page.$$eval("a", (all) => all.map((a) => [a.textContent, a.getAttribute("href"), a.offsetHeight]));
  check("without scripts, one button", JSON.stringify(links) === JSON.stringify([["Play", GAME, 72]]), links);
  if (out) await v.page.screenshot({ path: join(out, "no-scripts.png") });
  await v.close();
}
await site.close();
console.log(faults.length ? faults.map((f) => `FAIL ${f}`).join("\n") : `PASS the pages of shared scores: a nine, The Major, a famous putt and Sudden Death, by new links and old. The way on took ${times[7].toFixed(0)} ms, ${times.at(-1).toFixed(0)} at most, in 15 runs`);
process.exit(faults.length ? 1 : 0);
