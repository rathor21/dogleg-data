#!/usr/bin/env node
// Plays Sudden Death by touch and by mouse, and checks each putt against the model.
//
//   node scripts/design/nine-greens-sudden-check.mjs [--root <checkout>] [--out <folder for pictures>] [--view 3d]
//
// A run on a friend's link is dealt here from the same seed, so the putts are known. About a minute. Exit 1 when something is wrong.
// Nothing goes out: the clock, the browser's memory and the score service are stand-ins.
import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { KEY, flag, memoryOf, model, openBrowser, player, roundOf, shareBox, sleep } from "../../eval/nine-greens/page.mjs";

const root = resolve(flag("root", new URL("../..", import.meta.url).pathname)), out = flag("out"), view = flag("view") ? `&view=${flag("view")}` : "";
if (out) mkdirSync(out, { recursive: true });
const DAY = "20270106", SEED = 4217;
const m = await model(root), S = await import(pathToFileURL(resolve(root, "site/nine-greens/sudden.js")).href), site = await openBrowser(root);
const entry = m.G.dayEntry(m.calendar, DAY), holes = (await Promise.all(S.ninesOf(entry).map(m.nine))).flatMap((n) => n.holes);
const spots = S.deal(holes, SEED).map(({ hole, ball, cup }, k) => ({ h: hole, ball, cup, ft: S.LADDER[k] }));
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

/** A reload in the middle of a run starts another and keeps the best. */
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

const jobs = [["phone", run("phone", 5, { service: () => null })], ["desktop", run("desktop", 1)], ["small phone", run([320, 568, true], 0)], ["landscape", run("landscape", 1)], ["who sees it", doors()], ["reload", reload()]];
for (const [name, job] of jobs) await job.catch((e) => faults.push(`${name} stopped: ${e.message}`));
await site.close();
console.log(`From one putt to the next: ${waits.map((ms) => (ms / 1000).toFixed(1)).join(", ")} s`);
console.log(faults.length ? `${faults.length} wrong:\n  ${faults.join("\n  ")}` : "Sudden Death: every check passes.");
process.exit(faults.length ? 1 : 0);
