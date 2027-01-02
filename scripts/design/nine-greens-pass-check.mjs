#!/usr/bin/env node
// Plays a match with one phone: who putts when, who wins each hole, the board, a rematch, a reload in the middle and what the page must not tell.
//
//   node scripts/design/nine-greens-pass-check.mjs [--root <checkout>] [--out <folder for pictures>] [--view 3d]
//
// Each strike is checked against the model and the rules of match.js. About a minute. Exit 1 when something is wrong. Nothing goes out.
import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { flag, memoryOf, model, openBrowser, player, sleep } from "../../eval/nine-greens/page.mjs";

const root = resolve(flag("root", new URL("../..", import.meta.url).pathname)), out = flag("out"), view = flag("view") ? `&view=${flag("view")}` : "";
if (out) mkdirSync(out, { recursive: true });
const DAY = "20270106", KEPT = "dd-nine-greens-match", load = (name) => import(pathToFileURL(resolve(root, "site/nine-greens", name)).href);
const m = await model(root), M = await load("match.js"), S = await load("sudden.js"), T = await load("theirs.js"), V = await load("view.js"), site = await openBrowser(root), faults = [];
const entry = m.G.dayEntry(m.calendar, DAY), holes = (await Promise.all(S.ninesOf(entry).map(m.nine))).flatMap((n) => n.holes), rules = m.rulesFor(DAY);
const played = memoryOf({ list: [{ d: "20270105", m: "regular", s: [2, 2, 2, 2, 2, 2, 2, 2, 2], h: 15 }] });
const check = (name, ok, got = "") => { if (!ok) faults.push(`${name}${got === "" ? "" : `: ${JSON.stringify(got)}`}`); };
const shot = (v, name) => (out ? v.page.screenshot({ path: join(out, `${name}.png`) }) : null);
const wide = (v) => v.page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const score = (v) => v.page.$$eval("#card li", (all) => all.map((li) => ({ name: li.querySelector("span").textContent, won: Number(li.querySelector("b").textContent), now: li.classList.contains("is-now") })));
const until = async (what, fn, ms = 20000) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(40)) { const got = await fn(); if (got) return got; } throw new Error(`${what} never came`); };
/** Runs in the page: notes what the last picture of the green holds, { names, balls, flag }, in px of the view. The flag is the one shape of a move, two lines and a close. */
const DRAWN = `{
  const P = CanvasRenderingContext2D.prototype, drawn = (window.__drawn = { names: [], balls: [], flag: null });
  let path = "", arc = null;
  const on = (name, before) => { const was = P[name]; P[name] = function (...a) { if (this.canvas.id === "view") before.call(this, a); return was.apply(this, a); }; };
  const fresh = () => { Object.assign(drawn, { names: [], balls: [], flag: null }); };
  on("clearRect", fresh);
  on("drawImage", ([, x, y]) => { if (x === 0 && y === 0) fresh(); }); // the ground. A ball is a picture too, and lies somewhere on it
  on("beginPath", () => { path = ""; arc = null; });
  for (const [name, sign] of [["moveTo", "M"], ["lineTo", "L"], ["closePath", "Z"]]) on(name, () => { path += sign; });
  on("arc", ([x, y, r]) => { arc = [x - r, y - r, x + r, y + r]; });
  on("fill", function () { if (path === "MLLZ") drawn.flag = this.fillStyle; else if (arc) drawn.balls.push({ color: this.fillStyle, at: arc }); });
  on("stroke", function () { if (arc) drawn.balls.push({ color: this.strokeStyle, at: arc }); });
  on("fillText", function ([text, x, y]) { const name = /^(Red|Blue|Yellow|White)(: in)?$/.exec(text)?.[1]; if (name) drawn.names.push({ name, at: [x - 8, y - 13, x + 8 + this.measureText(text).width, y + 11] }); });
}`;
/** Runs in the page: writes down every call over the green with the score beside it, since a slow machine may look too late to see one. */
const WATCH = `${DRAWN}
addEventListener("DOMContentLoaded", () => {
  window.__calls = [];
  const call = document.getElementById("call"), note = () => {
    const text = call.hidden ? "" : [...call.children].map((e) => e.textContent).filter(Boolean).join(" "), won = [...document.querySelectorAll("#card li b")].map((b) => Number(b.textContent));
    if (text && text !== window.__calls.at(-1)?.text) {
      const { names, balls, flag } = window.__drawn, ring = call.dataset.tier > 2 ? 9 : 0; // the ring around a big call
      window.__calls.push({ text, won, phase: document.getElementById("play").dataset.phase, flag, names, balls, at: [call.offsetLeft - ring, call.offsetTop - ring, call.offsetLeft + call.offsetWidth + ring, call.offsetTop + call.offsetHeight + ring], view: [call.parentElement.clientWidth, call.parentElement.clientHeight] });
    }
    else if (text) window.__calls.at(-1).won = won;
    else if (window.__calls.length && window.__calls.at(-1).text) window.__calls.push({ text: "", won });
  };
  new MutationObserver(note).observe(call, { subtree: true, childList: true, attributes: true, characterData: true });
  new MutationObserver(note).observe(document.getElementById("card"), { childList: true });
});`;
const calls = (v) => v.page.evaluate(() => window.__calls.filter((c) => c.text));
const has = (v) => v.page.evaluate((key) => JSON.parse(sessionStorage.getItem(key)), KEPT);

const HALF = { a: Math.PI / 62 ** 3, m: 0.0005 }; // half a step of the grid pack() rounds an aim to, in radians and meters
/** What the page may have read out for a strike it kept, in the unit it shows: the words at each corner of the half step around it. */
const wordsFor = async (v, six, { ball, cup }) => {
  const { a, m: far } = T.unpack(six, ball, cup), unit = await v.page.$eval('[id^="aim-"][aria-pressed="true"]', (b) => b.id.slice(4));
  return [[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([x, y]) => V.aimSaid({ a: a + x * HALF.a, m: far + y * HALF.m }, ball, cup, unit));
};

const seen = [];
/** One visitor and a match of `n`, where `plan(h, seat)` says how a putt is hit: {} goes in. */
async function match(size, n, plan, { still = false, keys = false, most = M.MOST_HOLES, reload = false, keep = played } = {}) {
  const name = `${Array.isArray(size) ? size.slice(0, 2).join("x") : size}, ${n} players${still ? ", reduced motion" : ""}`, v = await site.visitor({ size, day: DAY, kept: keep, still, service: () => null, before: WATCH });
  const is = (what, ok, got) => check(`${name}, ${what}`, ok, got), tag = name.replace(/\W+/g, "-");
  seen.push(v);
  await v.open(view ? `?${view.slice(1)}` : "");
  await shot(v, `${tag}-row`);
  await v.press('#modes [data-mode="match"]');
  await sleep(150);
  is("it asks how many", /^How many\?/.test(await v.text("#match-box")), await v.text("#match-box"));
  await shot(v, `${tag}-ask`);
  await v.press(`#match-box [data-players="${n}"]`);
  await v.until(["aim"]);
  const { seed } = await until("the match", () => has(v)), spots = M.dealMatch(holes, seed), seats = Array.from({ length: n }, (_, i) => i), mine = M.createMatch({ seats });
  const me = await player({ ...m, deal: async () => ({ holes: spots.map(({ hole, ball, cup }, k) => ({ h: hole, ball, cup, ft: M.LENGTHS[k] })), shift: 0 }) }, v, { day: DAY, mode: "sudden", rules });
  is("the page is no wider than the screen", await wide(v) <= 0, await wide(v));
  for (let state = mine.state(); !state.over && state.h < most; state = mine.state()) {
    const { h } = state, first = state.missing.length === state.playing.length, seat = mine.turn(), { name: who } = M.PLAYERS[seat], before = [...state.points.values()];
    await until(`hole ${h + 1}, ${who}'s turn`, async () => await v.phase() === "aim" && await v.text("#sign-hole") === String(h + 1) && (await score(v)).find((p) => p.now)?.name === who);
    await until(`the words for ${who}`, async () => (await calls(v)).at(-1)?.text === `${who}'s turn`, 15000).catch((e) => faults.push(`${name}, hole ${h + 1}: ${e.message}`));
    if (h < 2) await shot(v, `${tag}-${h + 1}-${who}-turn`);
    is(`hole ${h + 1} is ${M.LENGTHS[h]} ft for ${who}`, (await v.text("#length")) === `${M.LENGTHS[h]} ft`, await v.text("#length")); // also while the call is up
    is(`hole ${h + 1}, what ${who} has to beat`, (await v.words("#say")).includes(M.toBeat(seats.map((s) => mine.at(s, h)))) || (h === 0 && first), await v.words("#say"));
    if (reload && h === 1 && !first) {
      await v.open("?m=match" + view);
      is("a reload comes back to the same putt", await v.text("#sign-hole") === "2" && (await score(v)).find((p) => p.now)?.name === who && !(await v.text("#match-box")), await score(v));
    }
    Object.assign(me, { card: Array(h).fill(1), ball: null, strokes: 0 });
    const { r } = await me.putt({ check: false, keys, ...plan(h, seat) });
    const kept = (await has(v)).strikes.at(-1), putt = M.rolled(kept[2], spots[h], { ...m.G.gameRules(rules, "regular") });
    is(`hole ${h + 1}, the strike of ${who} is kept`, kept[0] === seat && kept[1] === h && (keys ? (await wordsFor(v, kept[2], spots[h])).includes(me.said) : putt.holed === r.holed && Math.hypot(putt.at[0] - r.end[0], putt.at[1] - r.end[1]) < 0.05), keys ? [...kept, me.said] : kept);
    mine.take(seat, h, putt);
    const now = mine.state(), last = now.rows.length > h, stops = M.puttCall(putt, null).text;
    const called = await until(`the call for ${who} on hole ${h + 1}`, async () => { const all = await calls(v), i = all.findLastIndex((c) => c.text === `${who}'s turn`); return all[i + 1]; });
    is(`hole ${h + 1}, ${who}'s ball stops with its distance alone`, called.text.startsWith(stops) && !/win|Level|hole!/.test(called.text), [called, stops]);
    is(`hole ${h + 1}, the page knows that the ball of ${who} lies still`, called.phase === "rest", called);
    is(`hole ${h + 1}, no score moves before the balls show`, JSON.stringify(called.won) === JSON.stringify(before), called);
    if (h < 2) await shot(v, `${tag}-${h + 1}-${who}-stops`);
    if (!last) continue;
    const want = M.holeCall(now.rows[h]), won = await until(`who wins hole ${h + 1}`, async () => { const all = await calls(v), i = all.lastIndexOf(all.findLast((c) => c.text === `${who}'s turn`)); return all[i + 2]; });
    is(`hole ${h + 1}, who wins it`, won.text === `${want.text} ${want.sub}`, [won, want]);
    await shot(v, `${tag}-${h + 1}-won`);
    const winners = now.rows[h].won.map((s) => M.PLAYERS[s]), named = (p) => winners.some((w) => w.name === p.name), covered = (list) => list.filter(({ at: [l, t, r, b] }) => l < won.at[2] && won.at[0] < r && t < won.at[3] && won.at[1] < b);
    is(`hole ${h + 1}, every ball has its name`, won.names.length === n, won.names);
    is(`hole ${h + 1}, the call leaves the winner's name and ball in sight`, !covered(won.names.filter(named)).length && !covered(won.balls.filter((b) => winners.some((w) => w.ball === b.color))).length, won);
    // Four names in the middle of the smallest phone can leave no place for the call. Then a name of somebody who lost may go, and only then.
    const [wide_, tall] = [won.at[2] - won.at[0], won.at[3] - won.at[1]], keepOff = [...won.names, ...won.balls].map(({ at: [l, t, r, b] }) => [l - 12, t - 12, r + 12, b + 12]), steps = (most) => Array.from({ length: Math.max(0, Math.floor(most / 6) + 1) }, (_, i) => 6 * i);
    const room = steps(won.view[1] - tall).some((y) => steps(won.view[0] - wide_).some((x) => keepOff.every(([l, t, r, b]) => l >= x + wide_ || r <= x || t >= y + tall || b <= y)));
    if (!room) console.log(`${name}, hole ${h + 1}: no place clear of every name`);
    is(`hole ${h + 1}, the call leaves the other names in sight`, !room || !covered(won.names.filter((p) => !named(p))).length, { at: won.at, names: won.names, view: won.view });
    if (!/3d/.test(view)) is(`hole ${h + 1}, the flag has the color of the winner, or the game's own after a tie`, won.flag === (winners.length === 1 ? winners[0].ball : "#f6b3c6"), won.flag);
    is(`hole ${h + 1}, the score`, JSON.stringify((await until("the score", async () => (await calls(v)).find((c) => c.text === won.text && JSON.stringify(c.won) === JSON.stringify([...now.points.values()])), 3000).catch(() => won)).won) === JSON.stringify([...now.points.values()]), won);
  }
  const end = mine.state();
  if (end.over) {
    await v.until(["over"]);
    await sleep(400);
    await shot(v, `${tag}-board`);
    const under = await v.page.$$eval("#match-holes tbody tr", (all) => all.map((tr) => tr.querySelector("th span")).filter((name) => name.getBoundingClientRect().right > name.closest("tr").querySelector("td").getBoundingClientRect().left).map((name) => name.textContent));
    is("no name on the board runs under a tile", !under.length, under);
    is("the board", await v.text("#match-line") === M.endLine(end, seats), await v.text("#match-line"));
    is("what the loser did better", await v.text("#match-but") === M.consolation(end, seats), await v.text("#match-but"));
    is("the tiles", (await v.page.$$eval("#match-holes .is-won", (all) => all.length)) === end.rows.slice(-7).reduce((a, x) => a + x.won.length, 0));
    is("each name has room beside the tiles", await v.page.$$eval("#match-holes tbody tr", (all) => all.every((tr) => tr.querySelector("th span").getBoundingClientRect().right <= tr.querySelector("td").getBoundingClientRect().left)));
    is("rematch on the first screen", await v.page.$eval("#match-again", (b) => b.getBoundingClientRect().bottom <= innerHeight));
    is("the words to send", await v.page.$eval("#match-share", (b) => b.dataset.copy) === M.shareText(end, seats));
    is("no page wider than the screen, after", await wide(v) <= 0, await wide(v));
    await v.press("#match-again");
    await v.until(["aim"]);
    const again = await has(v);
    is("a rematch has new putts and the next player first", again.seed !== seed && (await score(v)).find((p) => p.now)?.name === "Blue" && await v.text("#sign-hole") === "1", await score(v));
  }
  const memory = await v.kept();
  is("the day's card, the list and the best run are left alone", memory.list.length === keep.list.length && !Object.keys(memory.rounds).length && !memory.sudden, memory);
  is("nothing goes to the score service", !v.sent.some((s) => s.path === "/round" && s.body.day === DAY), v.sent);
  await v.press('#modes [data-mode="regular"]');
  await v.until(["aim"]);
  is("today's nine is back", !/m=/.test(await v.page.evaluate(() => location.search)) && /^Hole 1/.test(await v.text("#sign")) && await v.page.$$eval("#card li", (all) => all.length) === 9, await v.text("#sign"));
  is("no errors", !v.errors.length, v.errors);
  await v.close();
}

async function doors() {
  for (const size of ["phone", [320, 568, true], [360, 740, true], "landscape", "tablet", "desktop"]) {
    const v = await site.visitor({ size, day: DAY, kept: played });
    await v.open();
    const row = await v.page.evaluate(() => { const on = [...document.querySelectorAll("#modes button")].filter((b) => b.getClientRects().length); return { names: on.map((b) => b.dataset.mode).join(), right: Math.max(...on.map((b) => b.getBoundingClientRect().right)), cut: on.flatMap((b) => [...b.children].filter((t) => t.scrollWidth > b.clientWidth || t.getBoundingClientRect().width > b.clientWidth).map((t) => t.textContent)) }; });
    const controls = await v.page.evaluate(() => [...document.querySelectorAll("input:not([type=hidden]),select,button,[role=slider],[role=tab]")].filter((e) => e.checkVisibility({ visibilityProperty: true }) && e.getBoundingClientRect().top < innerHeight && e.getBoundingClientRect().bottom > 0).length);
    check(`${size}, every game fits on the row`, row.names === "regular,famous,major,sudden,match" && row.right <= v.width && !row.cut.length, row);
    check(`${size}, twelve controls at most`, controls <= 12, controls);
    await shot(v, `door-${String(size).replace(/\W+/g, "-")}`);
    await v.close();
  }
  const link = await site.visitor({ day: DAY, kept: memoryOf({ practiced: false }) });
  await link.open("?m=match");
  check("a friend's link asks how many", /^How many\?/.test(await link.text("#match-box")), await link.text("#match-box"));
  await link.press("#match-close");
  check("closing it leaves today's nine", /^Hole 1/.test(await link.text("#sign")), await link.text("#sign"));
  await link.press('#modes [data-mode="match"]');
  await link.press('#match-box [data-players="2"]');
  await link.until(["aim"]);
  check("a new player reads how to putt", /Pull back\. Let go\. Closest wins\./.test(await link.text("#say")), await link.text("#say"));
  check("no errors at the door", !link.errors.length, link.errors);
  await link.close();
}

const loses = (pace, turn = 0) => ({ pace, turn });
const only = flag("only");
const jobs = [
  // Red holes the first, Blue the second and so on: 3-2. The reload comes in the middle of hole 2.
  () => match("phone", 2, (h, seat) => (h % 2 === seat ? {} : loses(0.75, 0.05)), { reload: true }),
  () => match("desktop", 3, (h, seat) => (seat === 1 ? {} : loses(1.25, seat * 0.1)), { most: 2 }),
  () => match([320, 568, true], 4, (h, seat) => loses(0.6 + seat * 0.1, 0.1), { most: 2 }),
  () => match("landscape", 2, (h, seat) => (seat ? {} : loses(0.7)), { still: true }),
  () => match("desktop", 2, (h, seat) => (seat ? {} : loses(0.7)), { keys: true, most: 1, still: true }),
  () => match([320, 568, true], 4, (h, seat) => (seat ? loses(0.6 + seat * 0.1, 0.1) : {}), { still: true }), // to the board: four names on the narrowest phone
  doors,
  () => match([390, 664, true], 4, (h, seat) => loses(0.6 + seat * 0.1, 0.1), { most: 2 }), // a phone with its browser bars on
  () => match([390, 664, true], 2, (h, seat) => (h % 2 === seat ? {} : loses(0.75, 0.05)), { most: 2 }),
].filter((_, i) => only === undefined || only.split(",").includes(String(i)));
await Promise.all([0, 1].map(async () => { while (jobs.length) { const job = jobs.shift(); await job().catch((e) => faults.push(`stopped: ${e.stack.split("\n").slice(0, 3).join(" ")}`)); } }));
for (const v of seen) if (v.errors.length) faults.push(`errors: ${v.errors.join(" | ")}`);
await site.close();
console.log(faults.length ? `${faults.length} wrong:\n  ${faults.join("\n  ")}` : "A match with one phone: every check passes.");
process.exit(faults.length ? 1 : 0);
