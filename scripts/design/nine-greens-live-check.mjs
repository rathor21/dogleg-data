#!/usr/bin/env node
// Two browsers play a live match against each other: the link, the start, whose ball shows when, who wins, a dropped line, a reload, a player who
// goes silent, the row with the score for two to eight players, a rematch and leaving. The server is a stand-in on this machine, or a running one with --server <port>.
//
//   node scripts/design/nine-greens-live-check.mjs [--out <folder for pictures>] [--view 3d] [--server 8799] [--only whole,silence,late,crowd,absent,off]
//
// The real server wants to know the page: give it --port 8080 here and --var EXTRA_ORIGINS:http://127.0.0.1:8080 there.
// `crowd` measures words, so it needs the real fonts: export FONTS_FROM=$(node eval/nine-greens/fonts.mjs)
// About three minutes. Exit 1 when something is wrong. Nothing goes out.
import { mkdirSync } from "node:fs";
import http from "node:http";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { WebSocket } from "ws";
import { standIn } from "../../eval/nine-greens/live-stand-in.mjs";
import { flag, memoryOf, model, openBrowser, player, sleep } from "../../eval/nine-greens/page.mjs";

const root = resolve(flag("root", new URL("../..", import.meta.url).pathname)), out = flag("out"), view = flag("view") ? `&view=${flag("view")}` : "", real = flag("server"), only = flag("only");
if (out) mkdirSync(out, { recursive: true });
const load = (name) => import(pathToFileURL(resolve(root, "site/nine-greens", name)).href), pad = (n) => String(n).padStart(2, "0"), now = new Date();
const DAY = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`; // the server holds a day against its own clock
const m = await model(root), M = await load("match.js"), S = await load("sudden.js"), site = await openBrowser(root, { port: Number(flag("port", 0)) }), server = real ? { port: real, close() {} } : await standIn(), faults = [];
const entry = m.G.dayEntry(m.calendar, DAY), holes = (await Promise.all(S.ninesOf(entry).map(m.nine))).flatMap((n) => n.holes), rules = m.rulesFor(DAY), kept = memoryOf({ list: [{ d: "20270101", m: "regular", s: [2, 2, 2, 2, 2, 2, 2, 2, 2], h: 15 }] });
const check = (name, ok, got = "") => { if (!ok) faults.push(`${name}${got === "" ? "" : `: ${JSON.stringify(got)}`}`); };
const shot = (v, name) => (out ? v.page.screenshot({ path: join(out, `${name}.png`) }) : null);
const until = async (what, fn, ms = 40000) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(30)) { const got = await fn(); if (got) return got; } throw new Error(`${what} never came`); };
/** Every call over the green, in order: a slow machine may look too late to see one. */
const WATCH = `addEventListener("DOMContentLoaded", () => {
  window.__calls = [];
  const call = document.getElementById("call");
  if (!call) return; // the empty page the third phone goes to
  new MutationObserver(() => { const text = call.hidden ? "" : [...call.children].map((e) => e.textContent).filter(Boolean).join(" "); if (text !== (window.__calls.at(-1) ?? "")) window.__calls.push(text); }).observe(call, { subtree: true, childList: true, attributes: true, characterData: true });
});`;
const calls = (v) => v.page.evaluate(() => window.__calls.filter(Boolean)), hole = (v) => v.text("#sign-hole").then(Number), score = (v) => v.page.$$eval("#card li b", (all) => all.map((b) => Number(b.textContent)));
/** The match is up on this page with hole h in play. The nine under the box stands on its own first hole too. */
const aims = (v, h) => until(`hole ${h + 1}`, async () => await v.page.$("#game.is-duel") && await v.phase() === "aim" && await hole(v) === h + 1);
/** A player's hands: hits the putt of hole h, off by this much. */
function hands(v, seed) {
  const spots = M.dealMatch(holes, seed), me = player({ ...m, deal: async () => ({ holes: spots.map(({ hole: h, ball, cup }, k) => ({ h, ball, cup, ft: M.LENGTHS[k] })), shift: 0 }) }, v, { day: DAY, mode: "sudden", rules });
  return async (h, off) => { const p = await me; Object.assign(p, { card: Array(h).fill(1), ball: null, strokes: 0 }); return (await p.putt({ check: false, ...off })).r; };
}
const WIDE = { pace: 0.7, turn: 0.06 }, NEAR = { pace: 1.12, turn: 0.03 };
/** What the server tells this page. The seed goes by on the way. */
async function listen(v) {
  const seen = { seed: null, frames: [] }, cdp = await v.page.createCDPSession();
  await cdp.send("Network.enable");
  cdp.on("Network.webSocketFrameReceived", ({ response }) => { if (response.payloadData[0] !== "{") return; const f = JSON.parse(response.payloadData); seen.frames.push(f); if (f.seed) seen.seed = f.seed; });
  return seen;
}
/** Opens the box, makes the link and takes the first seat. Gives the code. */
async function host(v) {
  await v.open(`?live=${server.port}${view}`);
  await v.press('#modes [data-mode="match"]');
  await v.press("#match-live");
  await until("the first seat", async () => /You are Red/.test(await v.text("#live-box")));
  return (await v.page.$eval("#live-send", (e) => e.dataset.copy)).match(/\?match=([a-z0-9]{12})$/)[1];
}
const guest = async (v, code, name) => { await v.open(`?match=${code}&live=${server.port}${view}`); await until(`the seat of ${name}`, async () => (await v.text("#live-box")).includes(`You are ${name}`)); };

async function whole() {
  const a = await site.visitor({ size: "phone", kept, before: WATCH }), b = await site.visitor({ size: "desktop", kept, before: WATCH }), ears = await listen(a), code = await host(a);
  await shot(a, "1-alone");
  check("the address has the match, so a phone that drops the page comes back", a.page.url().includes(`match=${code}`), a.page.url());
  await a.page.reload();
  await until("the same seat after a reload", async () => /You are Red/.test(await a.text("#live-box")));
  await guest(b, code, "Blue");
  await until("the friend", async () => /Blue/.test(await a.text("#live-box")));
  await shot(a, "2-both");
  await a.press("#live-go");
  await Promise.all([aims(a, 0), aims(b, 0)]);
  const red = hands(a, ears.seed), blue = hands(b, ears.seed), mine = M.createMatch({ seats: [0, 1] }), spots = M.dealMatch(holes, ears.seed), by = m.G.gameRules(rules, "regular"), first = ears.seed;
  check("both have the same putt", await a.text("#rise") === await b.text("#rise") && await a.text("#sign-course") === await b.text("#sign-course"));
  await shot(a, "3-first-putt");
  const strikes = (h) => [...new Map(ears.frames.flatMap((f) => (f.t === "strike" ? [[f.seat, f.h, f.p]] : f.t === "room" ? f.strikes : [])).filter(([, at]) => at === h).map((s) => [s[0], s])).values()];
  for (let h = 0; !mine.state().over && h < 9; h++) {
    await Promise.all([aims(a, h), aims(b, h)]);
    const [one, two, hitOne, hitTwo] = h % 2 ? [b, a, blue, red] : [a, b, red, blue], [name, other] = h % 2 ? ["Blue", "Red"] : ["Red", "Blue"], had = (await calls(two)).length;
    check(`hole ${h + 1}, nobody has putted`, /Closest wins/.test(await two.words("#say")), await two.words("#say"));
    await hitOne(h, h === 2 ? {} : h % 2 ? NEAR : WIDE);
    await until(`the word that ${name} has putted`, async () => (await two.words("#say")).includes(`${name} has putted.`));
    await until(`${name} sees who is lining up`, async () => (await one.words("#say")).includes(`${other} is lining up.`));
    if (h === 0) { await shot(two, "4-friend-has-putted"); await shot(one, "5-waiting"); }
    check(`hole ${h + 1}, the second player hears nothing of how it went`, (await calls(two)).slice(had).every((c) => /^You are/.test(c)), await calls(two));
    if (h === 1) { server.cut?.(); await sleep(300); } // both lose the line in the middle of a hole
    if (h === 2) { // the one who waits loads the page again
      await one.page.reload();
      await until("the wait after a reload", async () => await hole(one) === h + 1 && /is lining up/.test(await one.words("#say")));
    }
    await hitTwo(h, h % 2 ? WIDE : NEAR);
    await until(`the strike of ${other}`, async () => strikes(h).length === 2);
    for (const [seat, , p] of strikes(h)) mine.take(seat, h, M.rolled(p, spots[h], by));
    const won = mine.state().rows[h], points = JSON.stringify([...mine.state().points.values()]);
    for (const [v, seat] of [[a, 0], [b, 1]]) {
      const { text, sub } = M.holeCall(won, seat), want = `${text} ${sub}`.trim();
      await until(`hole ${h + 1}, "${want}" for ${M.PLAYERS[seat].name}`, async () => (await calls(v)).includes(want));
      await until(`hole ${h + 1}, the score ${points} for ${M.PLAYERS[seat].name}`, async () => JSON.stringify(await score(v)) === points, 5000);
      if (h === 0) await shot(v, `6-won-${seat}`);
    }
  }
  const end = mine.state();
  await Promise.all([a.until(["over"]), b.until(["over"])]);
  await sleep(300);
  await shot(a, "7-board-a");
  await shot(b, "7-board-b");
  check("the board of Red", await a.text("#match-line") === M.endLine(end, [0, 1], 0), await a.text("#match-line"));
  check("the board of Blue", await b.text("#match-line") === M.endLine(end, [0, 1], 1), await b.text("#match-line"));
  await a.press("#match-again");
  await until("Blue hears of the rematch", async () => /Red wants a rematch/.test(await b.text("#match-again")));
  check("Red waits for Blue", /Waiting for Blue/.test(await a.text("#match-again")), await a.text("#match-again"));
  await b.press("#match-again");
  await Promise.all([aims(a, 0), aims(b, 0)]);
  check("the rematch has other putts and no score", ears.seed !== first && JSON.stringify(await score(a)) === "[0,0]", await score(a));
  await b.press('#modes [data-mode="regular"]');
  await until("Red hears that Blue left", async () => /Everybody else has left/.test(await a.text("#live-box")));
  await shot(a, "8-left");
  check("leaving takes the match out of the address", !/match=/.test(b.page.url()), b.page.url());
  for (const [v, name] of [[a, "Red"], [b, "Blue"]]) {
    const memory = await v.kept();
    check(`${name}, the day's card and the list are left alone`, memory.list.length === 1 && !Object.keys(memory.rounds).length, memory);
    check(`${name}, no errors`, !v.errors.length, v.errors);
    await v.close();
  }
}

/** Three play, one goes silent, and the others go on after 20 seconds. */
async function silence() {
  const all = await Promise.all([0, 1, 2].map(() => site.visitor({ kept, still: true, before: WATCH }))), [a, b, c] = all, ears = await listen(a), code = await host(a);
  await guest(b, code, "Blue");
  await guest(c, code, "Yellow");
  await until("three", async () => /Yellow/.test(await a.text("#live-box")));
  await shot(a, "9-three");
  await b.press("#live-go");
  await Promise.all(all.map((v) => aims(v, 0)));
  const from = Date.now();
  await c.page.goto("about:blank"); // the third phone goes into a pocket
  await hands(a, ears.seed)(0, WIDE);
  await hands(b, ears.seed)(0, {});
  await until("the way on", async () => /Go on without Yellow/.test(await a.text("#match-skip")));
  check("no way on before 20 seconds", Date.now() - from > 18000, Date.now() - from);
  await shot(a, "10-go-on");
  await a.press("#match-skip");
  await Promise.all([aims(a, 1), aims(b, 1)]);
  check("Blue won the hole that was skipped for Yellow", JSON.stringify(await score(a)) === "[0,1,0]", await score(a));
  for (const v of all) { check("three players, no errors", !v.errors.length, v.errors); await v.close(); }
}

/** A third friend comes in the middle and waits for the next match. It starts when one of the two leaves. */
async function late() {
  const all = await Promise.all([0, 1, 2].map(() => site.visitor({ kept, still: true, before: WATCH }))), [a, b, c] = all, ears = await listen(a), code = await host(a);
  await guest(b, code, "Blue");
  await a.press("#live-go");
  await Promise.all([aims(a, 0), aims(b, 0)]);
  const first = ears.seed;
  await guest(c, code, "Yellow");
  check("who comes late hears that they play", /You are in the next one/.test(await c.text("#live-box")) && !(await c.text("#live-go")), await c.text("#live-box"));
  await hands(a, first)(0, {});
  await until("Red waits for Blue alone", async () => /^Blue is lining up\.$/.test(await a.words("#say")));
  await b.press('#modes [data-mode="regular"]');
  await Promise.all([aims(a, 0), aims(c, 0)]);
  check("Red and Yellow play a new match", ears.seed !== first && JSON.stringify(await score(a)) === "[0,0]" && JSON.stringify(await score(c)) === "[0,0]", [await score(a), await score(c)]);
  for (const v of all) { check("a late friend, no errors", !v.errors.length, v.errors); await v.close(); }
}

const SCREENS = [[320, 568], [360, 640], [375, 667], [390, 664], [390, 844], [430, 932], [568, 320], [667, 375], [844, 390], [768, 1024], [820, 1180], [1024, 768], [1280, 720], [1440, 900]];
/** A friend with no page: takes a seat and keeps quiet. */
const friendOf = (code, n) => new Promise((done, fail) => {
  const ws = new WebSocket(`ws://127.0.0.1:${server.port}/match/${code}`, { origin: `http://127.0.0.1:${site.port}` });
  ws.on("error", fail);
  ws.on("open", () => ws.send(JSON.stringify({ t: "hi", v: 1, day: DAY, key: `friend${n}`.padEnd(16, "0") })));
  ws.once("message", () => done(ws));
});
/** Two to eight players: on every screen each cell of the row holds who it is and their score, and nothing runs over its edge. */
async function crowd() {
  if (!process.env.FONTS_FROM) return check("crowd did not run, it needs the real fonts: export FONTS_FROM=$(node eval/nine-greens/fonts.mjs)", false);
  await Promise.all([2, 3, 4, 5, 6, 7, 8].map(async (players) => {
    const v = await site.visitor({ kept, still: true, before: WATCH }), code = await host(v), friends = [];
    for (let n = 1; n < players; n++) friends.push(await friendOf(code, n));
    await until(`${players} in the box`, async () => await v.page.$$eval("#live-who li", (all) => all.length) === players);
    await v.press("#live-go");
    await aims(v, 0);
    for (const [width, height] of SCREENS) {
      await v.page.setViewport({ width, height, isMobile: true, hasTouch: true });
      const cells = await v.page.evaluate(async () => {
        await document.fonts.ready;
        return [...document.querySelectorAll("#card li")].map((li) => {
          const seen = [...li.children].map((e) => ({ e, r: e.getBoundingClientRect() })).filter(({ r }) => r.width > 1), box = li.getBoundingClientRect(), by = (side, pick) => pick(...seen.map(({ r }) => r[side]));
          return { who: seen.filter(({ e }) => e.tagName !== "B").map(({ e }) => e.textContent).join(" "), name: li.querySelector("span").textContent, score: seen.some(({ e }) => e.tagName === "B" && e.textContent === "0"), needs: Math.ceil(by("right", Math.max) - by("left", Math.min)), has: Math.floor(box.width), out: by("left", Math.min) < box.left || by("right", Math.max) > box.right || by("top", Math.min) < box.top - 1 || by("bottom", Math.max) > box.bottom + 1 };
        });
      }), at = `${players} players at ${width} x ${height}`;
      check(`${at}, a cell for each`, cells.length === players, cells.length);
      check(`${at}, who and how many in every cell`, cells.every((c) => c.score && c.who && c.name), cells);
      const over = cells.filter((c) => c.out).map((c) => `${c.name} ${c.needs} of ${c.has}`);
      check(`${at}, every cell holds what is in it`, !over.length, over);
      if (out && [320, 390, 844, 1440].includes(width)) await shot(v, `12-row-${players}-${width}x${height}`);
    }
    check(`${players} players, no errors`, !v.errors.length, v.errors);
    for (const ws of friends) ws.close();
    await v.close();
  }));
}

/** No server, no button. */
async function absent() {
  const v = await site.visitor({ kept });
  for (const query of ["", "?live=1111"]) {
    await v.open(query);
    await v.press('#modes [data-mode="match"]');
    await sleep(600);
    check(`no server, "${query}": no button for a live match`, !(await v.text("#match-live")), await v.text("#match-box"));
  }
  check("no server, no errors", !v.errors.length, v.errors);
  await v.close();
}

/** A friend's link while the server is off: nothing there, and one that says it is up but never opens the line. An answer comes soon, with something to play. */
async function off() {
  const held = [], mute = http.createServer((req, res) => res.writeHead(200, { "content-type": "application/json", "access-control-allow-origin": "*" }).end('{"ok":true,"v":1}')).on("upgrade", (req, socket) => held.push(socket));
  await new Promise((done) => mute.listen(0, "127.0.0.1", done));
  for (const [name, port] of [["no server", 1111], ["a server that never opens the line", mute.address().port]]) {
    const v = await site.visitor({ kept }), from = Date.now(), is = (what, ok, got) => check(`${name}, ${what}`, ok, got);
    await v.open(`?match=abcdefghijk1&live=${port}${view}`);
    await until(`${name}, the answer`, async () => /Live matches are off right now\./.test(await v.text("#live-box")), 10000);
    is("the answer comes within about 5 seconds of the open page", Date.now() - from < 8000, Date.now() - from);
    is("one big button and Close", await v.text("#live-box") === "Live match Live matches are off right now. Play on one phone Close", await v.text("#live-box"));
    is("a reload would try again", v.page.url().includes("match=abcdefghijk1"), v.page.url());
    await shot(v, `11-off-${port === 1111 ? "absent" : "mute"}`);
    await sleep(3000);
    is("it stays the answer", /off right now/.test(await v.text("#live-box")), await v.text("#live-box"));
    await v.press("#live-alone");
    await until(`${name}, how many`, async () => /^How many\?/.test(await v.text("#match-box")));
    is("the match is out of the address", !/match=/.test(v.page.url()), v.page.url());
    await v.press('#match-box [data-players="2"]');
    await aims(v, 0);
    is("a match with one phone is on", /Red's turn/.test(await v.words("#say")), await v.words("#say"));
    is("no errors", v.errors.every((e) => /WebSocket connection to/.test(e)), v.errors); // the browser's own line on a socket that never opened
    await v.close();
  }
  for (const socket of held) socket.destroy();
  mute.close();
}

for (const [name, job] of Object.entries({ whole, silence, late, crowd, absent, off })) if (!only || only.split(",").includes(name)) await job().catch((e) => faults.push(`${name} stopped: ${e.stack.split("\n").slice(0, 3).join(" ")}`));
await site.close();
server.close();
console.log(faults.length ? `${faults.length} wrong:\n  ${faults.join("\n  ")}` : `A live match: every check passes, against ${real ? `the server on port ${real}` : "the stand-in"}.`);
process.exit(faults.length ? 1 : 0);
