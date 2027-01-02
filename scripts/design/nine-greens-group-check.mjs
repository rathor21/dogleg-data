#!/usr/bin/env node
// Friends play Nine Greens against each other: several browsers, each with a memory of its own, and the real score service on SQLite between them.
//
//   node scripts/design/nine-greens-group-check.mjs [--root <checkout>] [--only <words in a name>] [--shots <folder>]
//
// Nothing leaves this machine. Under a minute. Exit 1 on any fault. Env: CHROME_PATH.
import { mkdirSync, readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { flag, memoryOf, model, noon, openBrowser, player, roundOf, shareBox, sleep } from "../../eval/nine-greens/page.mjs";

const root = resolve(flag("root", new URL("../..", import.meta.url).pathname)), only = flag("only"), shots = flag("shots");
if (shots) mkdirSync(shots, { recursive: true });
const m = await model(root), { G } = m, site = await openBrowser(root);
const { default: worker } = await import(pathToFileURL(resolve(root, "workers/scores/src/worker.mjs")));
const step = (day, n) => G.dayName(G.dayNumber(day) + n), TODAY = step(m.RULES.at(-1).from, 9), key = m.rulesFor(TODAY).key;

// The service takes today's rounds only, so its clock stands at noon of the day under test.
const Real = Date;
let shift = noon(TODAY) - Real.now();
const TODAY_SHIFT = shift;
globalThis.Date = class extends Real { constructor(...a) { super(...(a.length ? a : [Real.now() + shift])); } static now() { return Real.now() + shift; } };

/** Noon of a day for a page. page.mjs counts from Date.now(), which is the service's clock here. */
const setDay = (v, day) => v.setClock(noon(day) + shift);

/** The Worker behind a browser, with a database of its own. */
function service({ old = false } = {}) {
  const db = new DatabaseSync(":memory:"), folder = resolve(root, "workers/scores/migrations");
  for (const file of readdirSync(folder).sort()) db.exec(readFileSync(join(folder, file), "utf8"));
  const bound = (sql, args = []) => ({ sql, args, bind: (...more) => bound(sql, more) });
  const DB = { prepare: (sql) => bound(sql), async batch(list) {
    db.exec("BEGIN");
    try { const out = list.map(({ sql, args }) => ({ success: true, results: db.prepare(sql).all(...args) })); db.exec("COMMIT"); return out; } catch (e) { db.exec("ROLLBACK"); throw e; }
  } };
  const it = { db, down: false, late: {}, async answer(body, path) { // late: how long the answer to a path stays on its way
    if (it.down || (old && path !== "/round")) return null;
    const res = await worker.fetch(new Request(`https://scores.doglegdata.com${path}`, { method: "POST", headers: { origin: "https://doglegdata.com", "content-type": "application/json" }, body: JSON.stringify(body) }), { DB }, {});
    if (!res.ok) return null;
    const got = await res.json();
    if (old) delete got.groups;
    if (it.late[path]) await sleep(it.late[path]);
    return got;
  } };
  return it;
}

const cases = [], add = (name, run) => cases.push({ name, run });
const shot = async (v, name, full = false) => { if (shots) await v.page.screenshot({ path: join(shots, `${name}.png`), fullPage: full }); };
/** A player with eight holes down, so one putt ends the round. */
async function visitor(net, { eight = "21222122", size = "phone", query = "", more = {} } = {}) {
  const v = await site.visitor({ size, still: true, service: (...call) => net.answer(...call), kept: memoryOf({ ...(eight && { rounds: { [`${TODAY}:regular`]: roundOf(eight, { rules: key }) } }), ...more }) });
  await setDay(v, TODAY);
  await v.open(query);
  const press = v.press;
  v.press = async (css) => { await unfold(v.page, css); await press(css); };
  v.finish = async () => {
    const me = await player(m, v, { day: TODAY, holes: [...eight].map(Number) });
    await me.finish();
    v.total = me.total();
  };
  return v;
}
/** Each board sits in a fold under the line that says who leads. Opens them, as a player who wants the whole board does, until `css` shows. */
const unfold = (page, css) => page.waitForFunction((s) => {
  for (const d of document.querySelectorAll("#groups .group > details")) d.open = true;
  return document.querySelector(s)?.checkVisibility();
}, { timeout: 5000, polling: 50 }, css);
const waitFor = (v, css, words) => v.page.waitForFunction((s, w) => [...document.querySelectorAll("#groups .group > details:not([open])")].map((d) => { d.open = true; }) && [...document.querySelectorAll(s)].some((e) => e.checkVisibility() && e.innerText.replace(/\s+/g, " ").includes(w)), { timeout: 5000, polling: 50 }, css, words).then(() => true, () => false);
const again = (v) => v.page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
async function name(v, text) {
  await v.page.$eval("#group-name", (el) => { el.value = ""; });
  await v.page.type("#group-name", text);
  await v.press("#group-go");
}
/** Starts a group and gives the code of its link. */
async function start(v, who) {
  await v.press("#start-group");
  await name(v, who);
  await v.page.waitForSelector("#group-send:not([hidden])", { timeout: 5000 });
  const text = await v.page.$eval("#group-copy", (el) => el.dataset.copy), code = text.match(/\?g=([a-z0-9]{12})$/)?.[1];
  return { text, code };
}
const putts = (n) => `${n} putts`;

add("two friends, one link, and both see who won", async (is) => {
  const net = service(), sunny = await visitor(net);
  await sunny.finish();
  is(await waitFor(sunny, "#friends", "Play your friends"), "no offer to play friends after the round");
  is(!sunny.sent.some((s) => s.path !== "/round"), "a player in no group asked about groups");
  await shot(sunny, "offer", true);
  const { text, code } = await start(sunny, "Sunny");
  is(code && text.includes(`I took ${putts(sunny.total)}`) && !/Sunny/.test(text), `the message reads: ${text}`);
  await shot(sunny, "link");
  /** Friends get the group's link. A story is public, so it gets the round's own link and the group's code stays out. */
  const invites = (box) => box.messages.endsWith(text) && box.messenger.endsWith(`?g=${code}`) && !box.picture && box.story.note && /\?d=\d{8}&c=\d{9}&p=[0-9A-Za-z]{54}$/.test(box.story.link);
  const made = await shareBox(sunny, "#group-share");
  is(invites(made), `the box of a new group shares ${JSON.stringify(made)}`);
  await sunny.press("#group-close");
  is(await waitFor(sunny, "#groups h3", "Nobody else is here yet"), "a group of one does not say that it is");

  const mike = await visitor(net, { query: `?g=${code}`, eight: "22222222" });
  is(await waitFor(mike, "#question", `Beat Sunny's ${sunny.total}`), `before the putt Mike reads: "${await mike.text("#question")}"`);
  is(mike.sent.every((s) => !("player" in s.body)), "opening a link sent an id");
  await shot(mike, "link-opened");
  await mike.finish();
  is(await waitFor(mike, "#groups h3", `Sunny won by ${mike.total - sunny.total} putt`), `Mike reads "${await mike.text("#groups h3")}"`);
  await shot(mike, "guest");
  is(net.db.prepare("SELECT count(*) AS n FROM members").get().n === 1, "a player was put on the board without asking");
  await mike.press("[data-join]");
  await name(mike, "<b>Mike");
  is(/1 to 16/.test(await mike.text("#group-error")), "a name with < in it got no answer");
  await shot(mike, "name");
  await name(mike, "Mike");
  is(await waitFor(mike, "#groups", "Mike (you)"), `Mike is not on his board: "${await mike.text("#groups")}"`);
  await shot(mike, "joined");

  await again(sunny);
  is(await waitFor(sunny, "#groups h3", `You won by ${mike.total - sunny.total} putt`), `Sunny, back at the page, reads "${await sunny.text("#groups h3")}"`);
  is((await sunny.text("#groups")).includes("Mike"), "Mike is missing from Sunny's board");
  const invited = await shareBox(sunny, "#group-invite");
  is(invites(invited), `Invite friends shares ${JSON.stringify(invited)}`);
  for (const v of [sunny, mike]) is.faults.push(...v.errors);
  const asked = [...sunny.asked, ...mike.asked];
  is(asked.includes("/round"), "this check no longer sees the browser ask permission, so the next line proves nothing");
  is(!asked.some((path) => path !== "/round"), `the browser asked permission for ${asked}`);

  // The next day the group is still there, and yesterday has a winner.
  const day = step(TODAY, 1);
  shift += 864e5;
  await setDay(sunny, day);
  await sunny.open();
  is(!/Beat/.test(await sunny.text("#question")), "the new day starts with yesterday's score");
  const me = await player(m, sunny, { day });
  await me.finish();
  const fresh = (G.dayNumber(day) + 3) % 7 === 0; // on a Monday yesterday belongs to last week
  is(await waitFor(sunny, "#groups .group-week", fresh ? "You won last week" : "This week: you 1"), `the next day reads "${await sunny.text("#groups")}"`);
  is(await waitFor(sunny, "#groups", "Still to play: Mike"), "nobody says that Mike is still to play");
  is(await waitFor(sunny, "#groups .is-you .group-won", fresh ? "0 won" : "1 won"), "yesterday's win is not counted");
  await shot(sunny, "next-day");
  shift -= 864e5;
});

const CODE = "abcdefghij12";
/** Puts members in the database, each with cards by days ago. */
function fill(net, people, code = CODE) {
  const ids = people.map((_, i) => `friend-${code}-${i}`);
  return people.reduce((wait, [who, cards], i) => wait.then(async () => {
    const past = Math.max(0, ...Object.keys(cards).map(Number));
    shift -= past * 864e5;
    await net.answer({ day: step(TODAY, -past), code, name: who, player: ids[i] }, "/join");
    shift += past * 864e5;
    for (const [ago, card] of Object.entries(cards)) {
      shift -= ago * 864e5;
      await net.answer({ day: step(TODAY, -ago), mode: "regular", scores: [...card].map(Number), player: ids[i] }, "/round");
      shift += ago * 864e5;
    }
  }), Promise.resolve());
}
const CREW = [["Mike", { 0: "121221221", 1: "222222221", 2: "111222221" }], ["Jo", { 0: "222221222", 1: "121222221" }], ["Christopher John", { 0: "322221222", 2: "222222222" }], ["Sam", { 1: "222322221" }]];
const BIG = [...CREW, ...["Ana", "Ben", "Cal", "Dee", "Eve", "Fay", "Gus", "Hal"].map((n, i) => [n, i % 3 ? { 0: `2222${1 + i % 3}2222` } : {}])];

for (const [what, people] of [["five", CREW], ["thirteen", BIG]]) for (const size of ["phone", "desktop", "tablet", "landscape", [320, 568, true]]) add(`a group of ${what} fits, ${size}`, async (is) => {
  const net = service();
  await fill(net, people);
  const v = await visitor(net, { size, query: `?g=${CODE}` });
  await waitFor(v, "#question", "Beat Mike's 14");
  await shot(v, `before-${what}-${size}`);
  await v.finish();
  await v.page.waitForSelector("#groups h3", { visible: true });
  const first = await v.page.evaluate(() => ({ closed: !document.querySelector("#groups details").open, says: /lead|back/.test(document.querySelector("#groups h3").innerText), join: document.querySelector("#groups [data-join]").checkVisibility(), share: document.getElementById("share").getBoundingClientRect().top + scrollY < innerHeight }));
  is(first.closed && first.says && first.join && (first.share || size === "landscape" || size[1] === 568), `the result opens with ${JSON.stringify(first)}`);
  is(await waitFor(v, "#groups h3", "lead"), `no board: "${await v.text("#groups")}"`);
  const wide = await v.page.evaluate(() => ({ page: document.documentElement.scrollWidth - innerWidth, cells: [...document.querySelectorAll("#groups :is(h3, p, th, td, button)")].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.innerText), small: [...document.querySelectorAll("#groups *")].filter((e) => e.children.length === 0 && e.innerText && parseFloat(getComputedStyle(e).fontSize) < 14).length }));
  is(wide.page <= 0 && !wide.cells.length && !wide.small, `it does not fit: ${JSON.stringify(wide)}`);
  await v.page.$eval("#groups", (el) => el.scrollIntoView());
  await shot(v, `board-${what}-${size}`);
  is.faults.push(...v.errors);
});

add("the week ends on a Sunday, and the crown stays until the next one", async (is) => {
  const net = service(), monday = step(TODAY, 7 - ((G.dayNumber(TODAY) + 3) % 7)), ahead = G.dayNumber(monday) - G.dayNumber(TODAY);
  const to = (n) => { shift = TODAY_SHIFT + n * 864e5; };
  const play = async (n, card, player) => { to(n); await net.answer({ day: step(TODAY, n), mode: "regular", scores: [...card].map(Number), player }, "/round"); };
  const join = async (n, who, player) => { to(n); await net.answer({ day: step(TODAY, n), code: CODE, name: who, player }, "/join"); };
  const me = "friend-sunny-abcdef", jo = "friend-jo-abcdefghi";
  await join(ahead - 7, "Maximilian Smith", me); await join(ahead - 7, "Christopher John", jo);
  for (const [n, mine, theirs] of [[-7, "222222222", "122222222"], [-6, "122222222", "222222222"], [-3, "222222222", "112222222"]]) { await play(ahead + n, mine, me); await play(ahead + n, theirs, jo); }
  to(ahead - 1);
  const v = await visitor(net, { eight: "", more: { player: me, groups: [CODE] } });
  const see = async (n, name) => {
    to(n);
    await setDay(v, step(TODAY, n));
    await v.open();
    await (await player(m, v, { day: step(TODAY, n) })).finish();
    await v.page.waitForSelector("#groups h3", { visible: true, timeout: 5000 });
    await v.page.$eval("#groups", (el) => el.scrollIntoView({ block: "center" }));
    await shot(v, `week-${name}-closed`);
    await unfold(v.page, "#groups table");
    await v.page.$eval("#groups", (el) => el.scrollIntoView({ block: "center" }));
    await shot(v, `week-${name}`);
    return v.page.evaluate(() => ({ line: document.querySelector("#groups .group-week")?.innerText ?? "", crowned: [...document.querySelectorAll("#groups tbody .crown + .sr-only + b")].map((b) => b.innerText), wide: document.documentElement.scrollWidth - innerWidth, cells: [...document.querySelectorAll("#groups :is(h3, .group-week, th, td)")].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.innerText) }));
  };
  for (const [n, name, line, crown] of [[-1, "sunday", "Last day. Christopher John leads the week by one", []], [0, "monday", "Christopher John won last week", ["Christopher John"]], [2, "wednesday", "", ["Christopher John"]], [7, "next-monday", "", []]]) {
    const got = await see(ahead + n, name);
    is(got.line.replace(/^Last week's winner, /, "") === line && got.crowned.join() === crown.join() && got.wide <= 0 && !got.cells.length, `${name}: ${JSON.stringify(got)}`);
  }
  is.faults.push(...v.errors);
  to(0);
});

add("a name from the service is text and never HTML", async (is) => {
  const net = service(), bad = '<img src=x onerror="window.hit=1">';
  await fill(net, CREW);
  const answer = net.answer;
  net.answer = async (...a) => { const got = await answer(...a); for (const g of got?.groups ?? []) if (g.members) g.members[0].name = bad; return got; };
  const v = await visitor(net, { query: `?g=${CODE}` });
  await waitFor(v, "#question", "Beat");
  is((await v.text("#question")).includes(bad), `the heading reads "${await v.text("#question")}"`);
  await v.finish();
  await waitFor(v, "#groups h3", "lead");
  is((await v.text("#groups")).includes(bad), "the board does not show the name as it was typed");
  is(!(await v.page.evaluate(() => window.hit || document.querySelector("#groups img, #status img, #question img"))), "a name ran as HTML");
});

const aboutGroups = (v) => v.page.evaluate(() => {
  for (const d of document.querySelectorAll("details")) d.open = true;
  return (document.body.innerText.match(/[^.\n]*\b(group chat|groups?)\b[^.\n]*/gi) ?? []).map((s) => s.trim()).filter((s) => !/^Nobody in your group offers/.test(s));
});
add("a service without groups: no offer, no word of it, no call, no error", async (is) => {
  const v = await visitor(service({ old: true }));
  is(!(await aboutGroups(v)).length, `before a round the page says: ${(await aboutGroups(v)).join(" | ")}`);
  await v.finish();
  await sleep(500);
  is(!(await aboutGroups(v)).length, `after a round the page says: ${(await aboutGroups(v)).join(" | ")}`);
  const on = await visitor(service());
  await on.finish();
  await waitFor(on, "#friends", "Play your friends");
  const told = (await aboutGroups(on)).join(" | ");
  is(/If you join a group/.test(told) && /out of every group/.test(told), `with groups the page says only: ${told}`);
  const how = readFileSync(join(root, "site/nine-greens/how/index.html"), "utf8"); // the rules of a group are there. The game page keeps three steps and the word on privacy
  is(/<b>A group<\/b> plays today's nine together/.test(how) && /<b>If you join a group\.<\/b>/.test(how), "How it works lost the rules of a group");
  is(!(await v.text("#friends")) && !(await v.text("#groups")), "the page offers what the service cannot do");
  is(v.sent.every((s) => s.path === "/round"), `it sent ${v.sent.map((s) => s.path)}`);
  is.faults.push(...v.errors);
});

add("a service that stops answering loses nothing", async (is) => {
  const net = service(), v = await visitor(net);
  await v.finish();
  await v.press("#start-group");
  net.down = true;
  await name(v, "Sunny");
  is(await waitFor(v, "#group-error", "did not answer"), "no word on the failed call");
  net.down = false;
  await v.press("#group-go");
  is(await v.page.waitForSelector("#group-send:not([hidden])", { timeout: 5000 }).then(() => true, () => false), "the second try did not work");
  is(net.db.prepare("SELECT count(DISTINCT code) AS n FROM members").get().n === 1, "two tries made two groups");
  net.down = true;
  await v.open();
  is(await waitFor(v, "#groups", "did not load"), `with the service down a member reads "${await v.text("#groups")}"`);
  is((await v.text("#level")) !== "", "the result is gone");
  is.faults.push(...v.errors);
});

add("leaving, and Delete my scores, take the name away", async (is) => {
  const net = service(), v = await visitor(net), rows = () => net.db.prepare("SELECT count(*) AS n FROM members").get().n;
  await v.finish();
  await start(v, "Sunny");
  await v.press("#group-close");
  await v.press("[data-name]");
  is(await v.page.$eval("#group-name", (el) => el.value) === "Sunny", "the box forgot the name");
  await name(v, "Sunny R.");
  is(await waitFor(v, "#groups", "Sunny R."), "the new name does not show");
  await v.press("[data-name]");
  await v.press("#group-leave");
  is(await waitFor(v, "#friends", "Play your friends"), "no offer after leaving");
  is(rows() === 0 && !(await v.text("#groups")), "the name is still there after leaving");
  await start(v, "Sunny");
  await v.press("#group-close");
  await v.page.evaluate(() => { document.getElementById("privacy").open = true; document.getElementById("forget").click(); document.getElementById("forget-yes").click(); });
  is(await waitFor(v, "#forget-said", "Deleted"), "no word on the deletion");
  for (let n = 0; n < 40 && rows(); n++) await sleep(50);
  is(rows() === 0, "Delete my scores left the name");
  is(!(await v.kept()).groups?.length, "the browser still lists the group");
  is.faults.push(...v.errors);
});

add("joining with Leave my score out on says so, and sends the round", async (is) => {
  const net = service();
  await fill(net, CREW);
  const v = await visitor(net, { query: `?g=${CODE}`, more: { leaveOut: true } });
  await v.finish();
  await sleep(300);
  is(!v.sent.some((s) => s.path === "/round"), "a round went out with Leave my score out on");
  await v.press("[data-join]");
  is(/sends them again/.test(await v.text("#group-who")), "the box does not say that scores go out again");
  await name(v, "Lee");
  is(await waitFor(v, "#groups", "Lee (you)"), "Lee is not on the board");
  for (let n = 0; n < 40 && !v.sent.some((s) => s.path === "/round"); n++) await sleep(50);
  is(v.sent.some((s) => s.path === "/round"), "the round stayed in the browser");
  is(!(await v.page.$eval("#sent input", (el) => el.checked)), "the switch still says that scores stay out");
  is.faults.push(...v.errors);
});

add("a member who leaves their score out stays in the group and is told who sees it", async (is) => {
  const net = service(), v = await visitor(net);
  await v.finish();
  await start(v, "Sunny");
  await v.press("#group-close");
  is(await v.page.evaluate(() => Boolean(document.activeElement.closest("#groups, #friends"))), "the keyboard lost its place when the box closed");
  net.db.exec("DELETE FROM rounds; UPDATE members SET cards = '{}'"); // as if the switch had been on all day
  await v.page.$eval("#sent input", (el) => el.click());
  await again(v);
  is(await waitFor(v, "#groups", "Your friends do not see your score"), `the board reads "${await v.text("#groups")}"`);
  is((await v.kept()).groups.length === 1, "the browser forgot the group");
  await v.page.$eval("#sent input", (el) => el.click());
  is(await v.page.waitForFunction(() => !document.querySelector("#groups").innerText.includes("do not see"), { timeout: 5000 }).then(() => true, () => false), "the warning stays after the switch is off");
  is.faults.push(...v.errors);
});

const members = (net) => net.db.prepare("SELECT count(*) AS n FROM members").get().n;
const until = async (test) => { for (let n = 0; n < 80; n++) { if (await test()) return true; await sleep(50); } return false; };
const forget = (v) => v.page.evaluate(() => { document.getElementById("privacy").open = true; document.getElementById("forget").click(); document.getElementById("forget-yes").click(); });
/** A second tab of the same browser. */
async function tab(v, query = "") {
  const page = await v.page.browserContext().newPage(), calls = v.net;
  await page.setRequestInterception(true);
  page.on("request", async (r) => {
    if (!/^https:\/\/scores\./.test(r.url())) return r.continue().catch(() => {});
    const headers = { "access-control-allow-origin": v.base, "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type", "access-control-allow-methods": "POST" };
    if (r.method() === "OPTIONS") return r.respond({ status: 204, headers });
    const got = await calls.answer(JSON.parse(r.postData()), new URL(r.url()).pathname);
    return r.respond(got ? { status: 200, headers, contentType: "application/json", body: JSON.stringify(got) } : { status: 500, headers, body: "" });
  });
  await page.setViewport({ width: 1440, height: 900 });
  await page.evaluateOnNewDocument((off) => { const R = Date; window.Date = class extends R { constructor(...a) { super(...(a.length ? a : [R.now() + off])); } static now() { return R.now() + off; } }; }, noon(TODAY) + shift - Date.now());
  await page.goto(`${v.base}/nine-greens/${query}`, { waitUntil: "load" });
  await page.waitForSelector(".game.is-over");
  return { page, press: async (css) => { await unfold(page, css); await (await page.waitForSelector(css, { visible: true, timeout: 5000 })).click(); } };
}

add("Delete my scores takes the deleted round off the board and out of the message", async (is) => {
  const net = service(), v = await visitor(net);
  await v.finish();
  await v.page.waitForSelector("#start-group", { visible: true });
  await forget(v);
  is(await waitFor(v, "#forget-said", "Deleted"), "no word on the deletion");
  is(!(await v.text("#friends")) && !(await v.text("#groups")), "a round that no longer counts still starts a group");
  is.faults.push(...v.errors);
});

add("a round whose answer comes after the join leaves the group in place", async (is) => {
  const net = service(), v = await visitor(net);
  await v.finish();
  await v.page.waitForSelector("#start-group", { visible: true });
  net.late["/round"] = 1500;
  await v.open(); // the card opened again sends the round again
  await start(v, "Sunny");
  await sleep(2000);
  await v.press("#group-close");
  is((await v.kept()).groups.length === 1, "the late answer took the group away");
  is(await waitFor(v, "#groups", "Sunny (you)"), "the board is gone");
  is.faults.push(...v.errors);
});

add("leaving in one tab takes the board out of the other, and joining puts it there", async (is) => {
  const net = service(), v = await visitor(net, { size: "desktop" });
  v.net = net;
  await v.finish();
  await start(v, "Sunny");
  await v.press("#group-close");
  const two = await tab(v);
  await two.press("[data-name]");
  await two.press("#group-leave");
  is(await until(() => !members(net)), "the second tab did not leave");
  is(await v.page.waitForFunction(() => !document.querySelector("#groups").innerText, { timeout: 4000 }).then(() => true, () => false), `the first tab still shows "${await v.text("#groups")}"`);
  await two.press("#start-group");
  await two.page.type("#group-name", "Again");
  await two.press("#group-go");
  is(await waitFor(v, "#groups", "Again (you)"), `the first tab shows "${await v.text("#groups")}" after a join in the second`);
  is.faults.push(...v.errors);
});

add("closing the box before the answer does not hide what came of it", async (is) => {
  const net = service(), v = await visitor(net);
  await v.finish();
  await v.page.waitForSelector("#start-group", { visible: true });
  net.late["/join"] = net.late["/leave"] = 700;
  await v.press("#start-group");
  await name(v, "Sunny");
  await v.press("#group-close");
  is(await waitFor(v, "#groups", "Sunny (you)"), "a group was made and the page does not show it");
  await v.press("[data-name]");
  await v.press("#group-leave");
  await v.press("#group-close");
  is(await waitFor(v, "#friends", "Play your friends") && !(await v.text("#groups")), "the board stays after leaving");
  is(members(net) === 0, "the service still has the name");
  is.faults.push(...v.errors);
});

add("a guest: what a dead board says, and what a deletion leaves", async (is) => {
  const net = service();
  await fill(net, CREW);
  const v = await visitor(net, { query: `?g=${CODE}` });
  await v.finish();
  await waitFor(v, "#groups h3", "lead");
  is(!(await v.page.$('[data-copy="link"]')), "Copy link is back on the game page, and it must not give the group away"); // it left with the sources on 2027-01-02
  await v.press("[data-join]");
  await name(v, "Lee");
  await waitFor(v, "#groups", "Lee (you)");
  await forget(v);
  is(await until(() => members(net) === CREW.length), "the name is still there");
  is(await v.page.waitForFunction(() => !/Getting/.test(document.querySelector("#groups").innerText), { timeout: 4000 }).then(() => true, () => false), "the page waits for a board that nobody asked for");
  is.faults.push(...v.errors);
  net.down = true;
  const other = await visitor(net, { query: `?g=${CODE}` });
  await other.finish();
  is(await waitFor(other, "#groups", "Open the link again") && !/counts there/.test(await other.text("#groups")), `a guest reads "${await other.text("#groups")}"`);
});

add("a new name leaves Leave my score out as it was", async (is) => {
  const net = service(), v = await visitor(net);
  await v.finish();
  await start(v, "Sunny");
  await v.press("#group-close");
  await v.page.$eval("#sent input", (el) => el.click());
  await v.press("[data-name]");
  is(!/Joining/.test(await v.text("#group-who")), "the box speaks of joining");
  await name(v, "Sun");
  is(await waitFor(v, "#groups", "Sun (you)"), "the new name does not show");
  is((await v.kept()).leaveOut === true, "a new name sends scores again");
  is.faults.push(...v.errors);
});

add("in two groups, the open one stays open when the time left changes", async (is) => {
  const net = service(), v = await visitor(net);
  await v.finish();
  for (const who of ["Sunny", "Sun"]) { await start(v, who); await v.press("#group-close"); await waitFor(v, "#groups", `${who} (you)`); }
  const SECOND = "#groups .group:nth-child(2) > details", second = await v.page.$eval(SECOND, (el) => { el.open = true; el.querySelector("summary").focus(); el.dataset.old = "1"; return el.id.slice(6); });
  await net.answer({ day: TODAY, code: second, name: "Mike", player: "friend-number-two" }, "/join"); // now the board says how long the nine is open
  await again(v);
  is(await waitFor(v, SECOND, "Mike"), "Mike is not on the second board");
  await v.page.$eval(SECOND, (el) => { el.dataset.old = "1"; });
  await v.setClock(noon(TODAY) + shift + 5 * 60_000);
  await again(v);
  is(await waitFor(v, `${SECOND}:not([data-old])`, "11 h"), "the board was not drawn again");
  is(await v.page.$eval(SECOND, (el) => el.open && document.activeElement === el.querySelector("summary")), "the open group fell shut, or the keyboard lost its place");
  is.faults.push(...v.errors);
});

// ---------------------------------------------------------------- the run

// The cases share one clock, so the one that moves it runs alone. The rest only fill their database, before they open a page.
let failed = 0;
for (const { name: what, run } of cases.filter((c) => !only || c.name.includes(only))) {
  const faults = [], is = Object.assign((ok, words) => { if (!ok) faults.push(words); return ok; }, { faults });
  try { await run(is); } catch (e) { faults.push(String(e.message ?? e)); }
  console.log(`${faults.length ? "FAIL" : "ok  "} ${what}${faults.map((f) => `\n       ${f}`).join("")}`);
  failed += faults.length ? 1 : 0;
}
await site.close();
console.log(failed ? `${failed} failed` : "all passed");
process.exit(failed ? 1 : 0);
