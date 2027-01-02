#!/usr/bin/env node
// Plays Sudden Death by touch and by mouse, and checks each putt against the model.
//
//   node scripts/design/nine-greens-sudden-check.mjs [--root <checkout>] [--out <folder for pictures>] [--view 3d]
//
// A run on a friend's link is dealt here from the same seed, so the putts are known, and so are those of today's run, which everybody gets.
// About a minute and a half. Exit 1 when something is wrong.
// Nothing goes out: the clock, the browser's memory and the score service are stand-ins.
import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { KEY, flag, memoryOf, model, noon, openBrowser, player, roundOf, shareBox, sleep } from "../../eval/nine-greens/page.mjs";

const root = resolve(flag("root", new URL("../..", import.meta.url).pathname)), out = flag("out"), view = flag("view") ? `&view=${flag("view")}` : "";
if (out) mkdirSync(out, { recursive: true });
const DAY = "20270106", SEED = 4217, LAUNCH = "20261230";
const m = await model(root), S = await import(pathToFileURL(resolve(root, "site/nine-greens/sudden.js")).href), site = await openBrowser(root);
/** The putts of a run, dealt here. */
const dealt = async (seed, day = DAY) => S.deal((await Promise.all(S.ninesOf(m.G.dayEntry(m.calendar, day)).map(m.nine))).flatMap((n) => n.holes), seed).map(({ hole, ball, cup }, k) => ({ h: hole, ball, cup, ft: S.LADDER[k] }));
const spots = await dealt(SEED);
const mine = { ...m, deal: async () => ({ holes: spots, shift: 0 }) };
const faults = [], played = memoryOf({ list: [{ d: "20270105", m: "regular", s: [2, 2, 2, 2, 2, 2, 2, 2, 2], h: 15 }] });
const check = (name, ok, got = "") => { if (!ok) faults.push(`${name}${got === "" ? "" : `: ${JSON.stringify(got)}`}`); };
const shot = (v, name) => (out ? v.page.screenshot({ path: join(out, `${name}.png`) }) : null);
const wide = (v) => v.page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const inRow = (v) => v.page.evaluate(() => Number(document.getElementById("so-far").textContent));
/** Waits until the putt after the one in hand is up, or the board. */
const waits = []; // ms from a holed putt to the next one
const next = async (v, n) => {
  const from = Date.now();
  for (const end = Date.now() + 25000; Date.now() < end; await sleep(50)) {
    const at = await v.phase();
    if (at === "over" || (at === "aim" && await v.page.evaluate(() => document.getElementById("sign-hole").textContent) === String(n + 1))) { waits.push(Date.now() - from); return at; }
  }
  throw new Error(`putt ${n + 1} never came, the page is at ${await v.phase()}`);
};

/** A friend's run of 3: holes `makes` putts, misses the next, and reads the board. */
async function run(size, makes, { keep = played, service = null } = {}) {
  const name = Array.isArray(size) ? size.slice(0, 2).join("x") : size, v = await site.visitor({ size, day: DAY, kept: keep, service });
  const is = (what, ok, got) => check(`${name}, ${what}`, ok, got);
  await v.open(`?m=sudden&d=${DAY}&s=${SEED}&b=3${view}`);
  await sleep(300);
  is("the dare is said", /A friend holed 3 in a row/.test(await v.text("#status")), await v.text("#status"));
  is("first putt is 3 feet", /^3 ft/.test(await v.text("#length")), await v.text("#length"));
  is("no hint on offer", !(await v.text("#line")));
  is("no page wider than the screen", await wide(v) <= 0, await wide(v));
  const row = await v.page.evaluate(() => { const r = [...document.querySelectorAll("#modes button:not([hidden])")].map((b) => b.getBoundingClientRect()); return { n: r.length, right: Math.max(...r.map((b) => b.right)), cut: [...document.querySelectorAll("#modes button:not([hidden]) b")].filter((b) => b.scrollWidth > b.parentElement.clientWidth).map((b) => b.textContent) }; });
  is("five games on the row, all on the screen", row.n === 5 && row.right <= v.width && !row.cut.length, row);
  await shot(v, `${name}-first`);
  const me = await player(mine, v, { day: DAY, mode: "sudden", rules: m.rulesFor(DAY) });
  for (let n = 0; n < makes; n++) {
    const { r } = await me.putt({ check: false });
    if (!r.holed) throw new Error(`the script missed putt ${n + 1}`);
    await v.until(["rest"]);
    await sleep(60);
    is(`putt ${n + 1} counts`, await inRow(v) === n + 1, await inRow(v));
    if (n === 3) await shot(v, `${name}-past-a-pro`);
    is(`putt ${n + 2} comes by itself`, await next(v, n + 1) === "aim");
    is(`putt ${n + 2} is a foot longer`, (await v.text("#length")).startsWith(`${S.LADDER[n + 1]} ft`), await v.text("#length"));
  }
  await shot(v, `${name}-putt-${makes + 1}`);
  const { r } = await me.putt({ check: false, turn: 0.35 });
  if (r.holed) throw new Error("the script meant to miss");
  await v.until(["rest"]);
  await sleep(100);
  await shot(v, `${name}-miss`);
  is("one miss ends it", await next(v, makes + 1) === "over");
  await sleep(250);
  await shot(v, `${name}-board`);
  is("the tile", await v.words("#run-made") === String(makes), await v.words("#run-made"));
  is("against the friend", await v.text("#run-duel") === S.versus(makes, 3), await v.text("#run-duel"));
  is("the best", await v.text("#run-best") === (makes > 2 ? "New best!" : `Best: ${makes}`), await v.text("#run-best"));
  const pro = S.inARow("tour");
  is("where it ended, and a Tour pro beside it", await v.text("#run-how") === `Out from ${S.LADDER[makes]} feet. A Tour pro makes ${Math.floor(pro)} or ${Math.ceil(pro)}.`, await v.text("#run-how"));
  if (v.height > 600) is("the ladder", await v.page.$$eval("#run-ladder li", (all) => all.map((li) => `${li.textContent}${li.classList.contains("is-one") ? "+" : "-"}`).join(" ")) === [...S.LADDER.slice(0, makes).map((ft) => `1${ft}′+`), `✕${S.LADDER[makes]}′-`].join(" "), await v.text("#run-ladder"));
  is("the board of a nine stays away", !(await v.text("#result")));
  is("go again on the first screen", await v.page.$eval("#run-again", (b) => b.getBoundingClientRect().bottom <= innerHeight));
  is("no page wider than the screen, after", await wide(v) <= 0, await wide(v));
  const kept = await v.kept(), copy = await v.page.$eval("#run-dare", (b) => b.dataset.copy);
  is("the best is kept", kept.sudden === makes, kept.sudden);
  is("the record and the rounds are left alone", kept.list.length === keep.list.length && !Object.keys(kept.rounds).length, kept.rounds);
  is("the dare holds the same putts", (makes ? new RegExp(`/beat/sudden-${makes}/\\?m=sudden&d=${DAY}&s=${SEED}&b=${makes}&p=[0-9A-Za-z]{6}$`) : /nine-greens\/\?m=sudden$/).test(copy), copy); // a run of none dares nobody
  const box = await shareBox(v, "#run-dare"), link = copy.split("\n").at(-1);
  is("the share box has the run's picture", box.picture === 1350, box);
  is("every app gets the dare", box.messages.endsWith(copy) && box.story.link === link && !box.story.note && (!v.touch || box.messenger === `fb-messenger://share/?link=${link}`), box);
  if (service) is("nothing goes to the score service", !v.sent.some((s) => s.path === "/round" && s.body.day === DAY), v.sent);
  await v.press("#run-again");
  await v.until(["aim"]);
  await sleep(200);
  is("go again starts at 3 feet", /^3 ft/.test(await v.text("#length")) && await inRow(v) === 0, [await v.text("#length"), await inRow(v)]);
  const url = () => v.page.evaluate(() => location.search);
  is("a reload keeps the dare", /s=4217&b=3/.test(await url()), await url());
  await v.press('#modes [data-mode="regular"]');
  await v.until(["aim"]);
  is("today's nine drops it", !/[?&](s|b|d|m)=/.test(await url()), await url());
  is("today's nine is the day's own round again", await v.text("#status") === "" && /^Hole 1/.test(await v.text("#sign")), [await v.text("#status"), await v.text("#sign")]);
  is("no errors", !v.errors.length, v.errors);
  await v.close();
}

/** Who sees which button, and a run nobody dared. */
async function doors() {
  const names = (v) => v.page.$$eval("#modes button", (all) => all.filter((b) => b.getClientRects().length).map((b) => b.dataset.mode).join());
  await Promise.all([["phone", false, "", "regular,famous,major,sudden,match"], ["phone", false, "?m=practice", "regular,famous,practice,sudden,match"], ["phone", true, "", "regular,famous,major,sudden,match"],
    ["landscape", false, "", "regular,famous,major,sudden,match"], ["tablet", false, "", "regular,famous,major,practice,sudden,match"], ["desktop", false, "", "regular,famous,major,practice,sudden,match"], ["desktop", true, "", "regular,famous,major,sudden,match"], ["desktop", true, "?m=practice", "regular,famous,major,practice,sudden,match"]].map(async ([size, practiced, query, want]) => {
    const v = await site.visitor({ size, day: DAY, kept: memoryOf({ practiced }) });
    await v.open(query);
    check(`${size}, ${practiced ? "taught" : "new"}, "${query}": the row of games`, await names(v) === want, await names(v));
    if (!practiced && !query) check(`${size}, a new player is offered the tutorial, on the row or under the green`, await v.page.evaluate(() => ["#learn", "#modes [data-mode=practice]"].some((s) => document.querySelector(s).checkVisibility())), await v.text("#modes"));
    await v.close();
  }));
  const fresh = await site.visitor({ day: DAY, kept: memoryOf({ practiced: false }) });
  await fresh.open();
  check("a new player has Sudden Death and the tutorial", /Sudden/.test(await fresh.text("#modes")) && await fresh.page.$eval("#learn", (a) => a.checkVisibility()), await fresh.text("#modes"));
  await fresh.press('#modes [data-mode="sudden"]');
  await fresh.until(["aim"]);
  check("a new player's button opens a run", /^3 ft/.test(await fresh.text("#length")) && /[?&]m=sudden/.test(await fresh.page.evaluate(() => location.search)), await fresh.text("#length"));
  await fresh.open("?m=sudden&s=9999999&b=<b>&d=x");
  check("a bad link opens a plain run", /Miss and you're out\./.test(await fresh.text("#say")) && !(await fresh.text("#status")), [await fresh.text("#say"), await fresh.text("#status")]);
  check("a bad link, no errors", !fresh.errors.length, fresh.errors);
  await fresh.close();
  const done = await site.visitor({ day: DAY, kept: memoryOf({ list: [{ d: DAY, m: "regular", s: [2, 1, 2, 2, 2, 1, 2, 2, 2], h: 9 }], rounds: { [`${DAY}:regular`]: roundOf("212221222", { rules: m.rulesFor(DAY).key }) }, sudden: 6 }) });
  await done.open();
  check("the result offers it", /Sudden Death/.test(await done.text("#onward")), await done.text("#onward"));
  check("the button has the best run", /Best: 6/.test(await done.text("#modes")), await done.text("#modes"));
  await shot(done, "phone-result");
  await done.press('#onward [data-mode="sudden"]');
  await done.until(["aim"]);
  const first = await done.page.evaluate(() => document.getElementById("rise").textContent + document.getElementById("sign-course").textContent);
  check("result to run, no errors", !done.errors.length, done.errors);
  check("no dare, no seed in the address", !/[?&][sb]=/.test(await done.page.evaluate(() => location.search)), first);
  await done.close();
  const near = await site.visitor({ day: DAY, kept: { ...played, sudden: 1 } }), me = await player(mine, near, { day: DAY, mode: "sudden", rules: m.rulesFor(DAY) });
  await near.open(`?m=sudden&d=${DAY}&s=${SEED}&b=3`);
  check("the first putt is not for a best", !/best run/.test(await near.text("#say")), await near.text("#say"));
  await me.putt({ check: false });
  await next(near, 1);
  check("the putt for a best says so", /^Hole this for your best run yet\./.test(await near.text("#say")), await near.text("#say"));
  await near.close();
}

// ---------------------------------------------------------------- today's run

const TODAYS = "Today's run. Miss and you're out.", ANY = "Miss and you're out.", FIRST = S.daySeed(DAY);
const button = (v) => v.text('#modes [data-mode="sudden"] span');
const at = async (v) => `${(await v.text("#length")).match(/^\d+/)?.[0]} ft, ${await inRow(v)} in, ${await v.text("#say")}`;
const daily = async (v) => { const d = (await v.kept()).daily; return d && `${d.d} ${d.made} ${d.out ? "out" : "in"}`; };
/** A pair of hands on a run from this seed, with `n` putts in. A putt that the page dealt elsewhere does not go in. */
const hands = async (v, seed, { n = 0, day = DAY } = {}) => {
  const spots = await dealt(seed, day), me = await player({ ...m, deal: async () => ({ holes: spots, shift: 0 }) }, v, { day, mode: "sudden", rules: m.rulesFor(day), holes: Array(n).fill(1) });
  me.make = async (name) => {
    await me.putt({ check: false });
    await v.until(["rest"]);
    await sleep(60);
    check(`${name}, putt ${me.card.length} goes in`, await inRow(v) === me.card.length, await inRow(v));
    await next(v, me.card.length);
  };
  me.miss = async () => { if ((await me.putt({ check: false, turn: 0.35 })).r.holed) throw new Error("the script meant to miss"); };
  me.out = async (name) => { await me.miss(); check(`${name}, the miss ends it`, await next(v, me.card.length + 1) === "over"); await sleep(out ? 2600 : 250); }; // the board is whole once its shows are over
  return me;
};
/** Chance is a stand-in too, so the second run of each browser is known. */
const luck = (x) => `Math.random = () => ${x};`;
const open = async (v, query) => { await v.open(`${query}${view}`); await sleep(200); };
const press = async (v, css) => { await v.press(css); await v.until(["aim", "over"]); await sleep(200); };

/** Two browsers get the same first run and another second one. One reloads in mid-run, leaves for the nine and comes back, and reloads in the roll of its miss. */
async function everybody() {
  const phone = async () => {
    const v = await site.visitor({ day: DAY, kept: { ...played, sudden: 1 }, before: luck(0.2) }), is = (what, got, want) => check(`today's run, phone: ${what}`, got === want, got);
    await open(v, "?");
    is("the button before it", await button(v), "Best: 1");
    await press(v, '#modes [data-mode="sudden"]');
    is("the first putt", await at(v), `3 ft, 0 in, ${TODAYS}`);
    is("no page wider than the screen", await wide(v) <= 0, true);
    await shot(v, "today-phone-first");
    let me = await hands(v, FIRST);
    await me.make("today's run, phone");
    await me.make("today's run, phone");
    is("the second putt says nothing of it", /Today's run/.test(await v.text("#game")), false);
    await open(v, "?m=sudden");
    is("a reload comes back to putt 3", (await at(v)).slice(0, 10), "5 ft, 2 in");
    await press(v, '#modes [data-mode="regular"]');
    is("the button, from another game", await button(v), "Putt 3");
    await shot(v, "today-phone-row-under-way");
    await press(v, '#modes [data-mode="sudden"]');
    is("back from another game", (await at(v)).slice(0, 10), "5 ft, 2 in");
    await me.make("today's run, phone, after the reload");
    await me.miss();
    is("the button while the miss rolls", `${await v.phase()} ${await button(v)}`, "roll Playing");
    is("the putt counts at release", await daily(v), `${DAY} 3 out`);
    await open(v, "?m=sudden");
    is("a reload in the roll of a miss gives another run", await at(v), `3 ft, 0 in, ${ANY}`);
    me = await hands(v, S.newSeed(() => 0.2));
    await me.make("the second run, phone");
    is("the second run leaves the first alone", await daily(v), `${DAY} 3 out`);
    await press(v, '#modes [data-mode="regular"]');
    is("the button, once it is out", await button(v), "Today: 3");
    await shot(v, "today-phone-row");
    is("no errors", v.errors.join(), "");
    await v.close();
  };
  const laptop = async () => {
    const v = await site.visitor({ size: "desktop", day: DAY, kept: { ...played, sudden: 4 }, before: luck(0.7) }), is = (what, got, want) => check(`today's run, laptop: ${what}`, got === want, got);
    await open(v, "?m=sudden");
    is("the first putt", await at(v), `3 ft, 0 in, ${TODAYS}`);
    await shot(v, "today-laptop-first");
    let me = await hands(v, FIRST);
    await me.make("today's run, laptop");
    await me.out("today's run, laptop");
    await shot(v, "today-laptop-board");
    is("the board's chips", await v.text(".chips"), "Today's run Best: 4");
    is("the button over the board", await button(v), "Today: 1");
    const copy = await v.page.$eval("#run-dare", (b) => b.dataset.copy);
    is("the words to share", copy.replace(/&p=[0-9A-Za-z]{6}$/, ""), `Today's Sudden Death: 1 in a row.\nSame putts for everyone. Your turn:\nhttps://doglegdata.com/nine-greens/beat/sudden-1/?m=sudden&d=${DAY}&s=${FIRST}&b=1`);
    await press(v, "#run-again");
    is("go again", await at(v), `3 ft, 0 in, ${ANY}`);
    me = await hands(v, S.newSeed(() => 0.7));
    await me.make("the second run, laptop");
    await me.out("the second run, laptop");
    is("no chip on another run", await v.text(".chips"), "Best: 4");
    is("another run keeps its words", /^Sudden Death on Nine Greens: I holed 1 in a row/.test(await v.page.$eval("#run-dare", (b) => b.dataset.copy)), true);
    is("the button stays today's", await button(v), "Today: 1");
    is("no errors", v.errors.join(), "");
    await v.close();
  };
  await Promise.all([phone(), laptop()]);
}

/** A friend's link: other putts leave today's run waiting, and today's run is today's run. */
async function friends() {
  const under = { d: DAY, made: 3, out: false, before: 2 }, others = async () => {
    const v = await site.visitor({ day: DAY, kept: { ...played, sudden: 3, daily: under } }), is = (what, got, want) => check(`a dare on other putts: ${what}`, got === want, got);
    await open(v, `?m=sudden&d=${DAY}&s=${SEED}&b=3`);
    is("the first putt", await at(v), `3 ft, 0 in, ${ANY}`);
    const me = await hands(v, SEED);
    await me.make("a dare on other putts");
    await me.out("a dare on other putts");
    is("today's run waits", await daily(v), `${DAY} 3 in`);
    is("the board", `${await v.text(".chips")}, ${await v.text("#run-new")}`, "Best: 3, Play today's run");
    await shot(v, "today-phone-after-a-dare");
    await press(v, "#run-new");
    is("today's run goes on", (await at(v)).slice(0, 10), "6 ft, 3 in");
    await v.close();
  }, same = async () => {
    const v = await site.visitor({ day: DAY, kept: played }), is = (what, got, want) => check(`a friend's today's run: ${what}`, got === want, got), link = `?m=sudden&d=${DAY}&s=${FIRST}&b=3`;
    await open(v, link);
    is("the first putt", `${await at(v)} ${await v.text("#status")}`, `3 ft, 0 in, ${TODAYS} A friend holed 3 in a row. Beat that.`);
    const me = await hands(v, FIRST);
    await me.make("a friend's today's run");
    await open(v, link);
    is("a reload of the link goes on", (await at(v)).slice(0, 10), "4 ft, 1 in");
    await me.out("a friend's today's run");
    await shot(v, "today-phone-board");
    is("it is used up", await daily(v), `${DAY} 1 out`);
    is("the board", `${await v.text(".chips")}, ${await v.text("#run-duel")}, ${await v.text("#run-new")}`, `Today's run Best: 1, ${S.versus(1, 3)}, Play new putts`);
    is("no page wider than the screen", await wide(v) <= 0, true);
    await open(v, link);
    is("the same link again is a dare like any other", await at(v), `3 ft, 0 in, ${ANY}`);
    await (await hands(v, FIRST)).out("the link again");
    is("and the first try stands", `${await daily(v)}, ${await v.text(".chips")}`, `${DAY} 1 out, Best: 1`);
    await v.close();
  };
  await Promise.all([others(), same()]);
}

/** Today's run where the page's day is another one: an older nine under older rules, a clock before the first day, and midnight in the middle. */
async function days() {
  const older = async () => {
    const v = await site.visitor({ day: DAY, kept: played }), is = (what, got, want) => check(`from an older nine: ${what}`, got === want, got);
    if (m.rulesFor(LAUNCH).stimp.regular === m.rulesFor(DAY).stimp.regular) throw new Error("the two days play alike, so this shows nothing");
    await open(v, `?d=${LAUNCH}`);
    await press(v, '#modes [data-mode="sudden"]');
    is("the first putt", await at(v), `3 ft, 0 in, ${TODAYS}`);
    const me = await hands(v, FIRST);
    for (let n = 0; n < 3; n++) await me.make("from an older nine");
    await me.out("from an older nine");
    is("it is kept under today", await daily(v), `${DAY} 3 out`);
    is("the link has today's putts", (await v.page.$eval("#run-dare", (b) => b.dataset.copy)).includes(`&d=${DAY}&s=${FIRST}&b=3`), true);
    await v.close();
  }, early = async () => {
    const v = await site.visitor({ day: "20261228", kept: memoryOf() }), is = (what, got, want) => check(`a clock before the first day: ${what}`, got === want, got);
    await open(v, "?m=sudden");
    is("the first putt", await at(v), `3 ft, 0 in, ${TODAYS}`);
    await (await hands(v, S.daySeed(LAUNCH), { day: LAUNCH })).make("a clock before the first day");
    await open(v, "?m=sudden");
    is("a reload goes on", (await at(v)).slice(0, 10), "4 ft, 1 in");
    await v.close();
  }, midnight = async () => {
    const v = await site.visitor({ day: DAY, kept: played }), is = (what, got, want) => check(`midnight: ${what}`, got === want, got), tomorrow = "20270107";
    await v.setClock(noon(DAY, 23) + 58 * 6e4);
    await open(v, "?m=sudden");
    const me = await hands(v, FIRST);
    await me.make("midnight");
    await v.setClock(noon(tomorrow, 0) + 5 * 6e4);
    await me.make("midnight, past it");
    await me.out("midnight, past it");
    is("the run is kept under the day it began", `${await daily(v)}, ${await v.text(".chips")}`, `${DAY} 2 out, Today's run Best: 2`);
    await press(v, "#run-again");
    is("the next one is the new day's", await at(v), `3 ft, 0 in, ${TODAYS}`);
    await (await hands(v, S.daySeed(tomorrow), { day: tomorrow })).make("midnight, the new day's run");
    is("and kept under it", await daily(v), `${tomorrow} 1 in`);
    await v.close();
  };
  await Promise.all([older(), early(), midnight()]);
}

/** A run taken up again is still a new best and wins its medal, and a page follows what another tab did in today's run. */
async function again() {
  const best = async () => {
    const v = await site.visitor({ day: DAY, kept: { ...played, sudden: 5, daily: { d: DAY, made: 5, out: false, before: 3 } } });
    await open(v, "?m=sudden");
    await (await hands(v, FIRST, { n: 5 })).out("taken up again");
    await shot(v, "today-phone-best");
    check("taken up again: a new best and its medal", /New best!/.test(await v.text(".chips")) && /New medal!/.test(await v.text("#run-prize")), [await v.text(".chips"), await v.text("#run-prize")]);
    await v.close();
  }, tabs = async () => {
    const v = await site.visitor({ day: DAY, kept: played });
    await open(v, "?m=sudden");
    const other = await v.page.browserContext().newPage();
    await other.goto(`${v.base}/assets/css/dd.css`);
    await v.page.bringToFront(); // a page behind another draws nothing, and the 3D view waits for a picture
    const putts = async (run) => { await other.evaluate((key, run) => localStorage.setItem(key, JSON.stringify({ ...JSON.parse(localStorage.getItem(key)), daily: run })), KEY, run); await sleep(400); await v.until(["aim"]); };
    await putts({ d: DAY, made: 2, out: false, before: 0 });
    check("a second tab putts: the page goes to putt 3", /^5 ft, 2 in/.test(await at(v)), await at(v));
    await putts({ d: DAY, made: 2, out: true, before: 0 });
    check("a second tab misses: the page has another run", await at(v) === `3 ft, 0 in, ${ANY}`, await at(v));
    check("tabs, no errors", !v.errors.length, v.errors);
    await v.close();
  };
  await Promise.all([best(), tabs()]);
}

/** A reload before the first putt deals the same run, and the best stays. */
async function reload() {
  const v = await site.visitor({ day: DAY, kept: { ...played, sudden: 6 } });
  await v.open("?m=sudden");
  await v.page.evaluate((key) => { const k = JSON.parse(localStorage.getItem(key)); if (k.sudden !== 6) throw new Error(`best ${k.sudden}`); }, KEY);
  const was = await v.text("#rise") + await v.text("#sign");
  await v.open("?m=sudden");
  check("a reload starts at 3 feet", /^3 ft/.test(await v.text("#length")), was);
  check("reload, no errors", !v.errors.length, v.errors);
  await v.close();
}

const part = (name, job) => job.catch((e) => faults.push(`${name} stopped: ${e.message}`));
await Promise.all([part("phone", run("phone", 5, { service: () => null })), part("desktop", run("desktop", 1)), part("small phone", run([320, 568, true], 0)), part("landscape", run("landscape", 1)), part("who sees it", doors()), part("reload", reload())]);
await Promise.all([part("today's run", everybody()), part("a friend's link", friends())]);
await Promise.all([part("another day", days()), part("taken up again", again())]);
await site.close();
console.log(`From one putt to the next: ${waits.map((ms) => (ms / 1000).toFixed(1)).join(", ")} s`);
console.log(faults.length ? `${faults.length} wrong:\n  ${faults.join("\n  ")}` : "Sudden Death: every check passes.");
process.exit(faults.length ? 1 : 0);
