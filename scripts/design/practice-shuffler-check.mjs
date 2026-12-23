// Opens the practice tool in Chrome with every handicap 0 to 30, every club, every order and the ends of the ball
// count, plays a session through, and compares the page with shuffler.js.
//
//   node scripts/design/practice-shuffler-check.mjs
//
// It fails if a shot, a score, a list or an address differs from the model, if a word is wider than its box, or if
// Hit and Miss leave the first screen of a phone, upright or sideways. Takes about 20 seconds.

import * as M from "../../site/practice-shuffler/shuffler.js";
import { openSite } from "./page-check.mjs";

const site = await openSite();
const { problems } = site;
const FLAG = { left: "left", centre: "center", right: "right" };
let states = 0;

// Runs in the page.
function read() {
  const $ = (id) => document.getElementById(id);
  const over = [...document.querySelectorAll("#shot .tile, .next-up li, .chip")].filter((e) => e.checkVisibility() && e.scrollWidth > e.clientWidth + 1).map((e) => `"${e.textContent}" is wider than its box`);
  // The "you" column of the rule table is blank on two of its three rows.
  const tile = $("shot").querySelector(".tile").getBoundingClientRect(), column = $("answer").getBoundingClientRect();
  if (tile.right > column.right + 1) over.push("the red tile leaves its column");
  return {
    ball: $("shot").querySelector(".ball").textContent, big: $("shot").querySelector(".tile").textContent, unit: $("shot").querySelector(".unit").textContent,
    facts: $("facts").textContent, buttons: ["hit-btn", "miss-btn", "new-btn", "undo-btn"].map((id) => !$(id).hidden).join(),
    list: [...document.querySelectorAll("#parts .run")].flatMap((r) => [...r.querySelectorAll(".chip")].map((c) => `${r.querySelector("p b").textContent}|${c.querySelector("b").textContent}|${c.childNodes[1].data.trim()}|${c.querySelector("small")?.textContent ?? ""}`)).join(),
    next: [...$("next-up").children].map((l) => l.querySelector("b").textContent + l.querySelector("span").firstChild.data).join().replaceAll("\u00a0", " "),
    total: [...$("score-table").tBodies[0].rows].at(-1).textContent, printed: $("print-list").querySelectorAll("li").length,
    level: $("why-body").querySelector(".is-on").dataset.level, pressed: ["order", "targets", "level"].map((id) => $(id).querySelector('[aria-pressed="true"]').dataset.v).join(),
    query: location.search.slice(1), faults: [...window.pageFaults().filter((f) => f !== "a blank number" || [...document.querySelectorAll("#main td:not(#why-table td)")].some((e) => !e.textContent.trim())), ...over], bottom: Math.max(...["hit-btn", "miss-btn", "new-btn"].map((id) => $(id).getBoundingClientRect().bottom)),
  };
}
function compare(st, got, where) {
  states++;
  const same = (what, a, b) => { if (String(a) !== String(b)) problems.push(`${where}: ${what} is "${a}", the model says "${b}"`); };
  const sess = M.session(st.balls, st.clubs, st.targets, st.level, st.order, st.seed), k = st.results.length, card = M.scorecard(sess, st.results), done = k === st.balls;
  same("the ball", got.ball, done ? "Session done" : `Ball ${k + 1} of ${st.balls}`);
  same("the red tile", got.big, done ? `${card.hits} of ${st.balls}` : M.CLUB_LABEL[sess[k][0]]);
  same("the line", got.unit, done ? "hits" : `at the ${FLAG[sess[k][1]]} flag`);
  same("the buttons", got.buttons, [!done, !done, done, k > 0]);
  if (!done) same("the white tiles", got.facts, `${k ? `${card.hits} of ${k}` : 0}hits so far${st.balls - k}${st.balls - k === 1 ? "ball" : "balls"} to go`);
  same("the list", got.list, sess.map(([c, f], i) => `${M.CLUB_LABEL[c]}|${i + 1}|${FLAG[f]}|${i < k ? { h: "hit", m: "miss" }[st.results[i]] : i === k ? "next" : ""}`));
  same("coming up", got.next, sess.slice(k + 1, k + 5).map(([c], i) => `${k + 2 + i}${M.CLUB_LABEL[c]}`));
  same("the total", got.total, k ? `Total${card.hits}${card.attempts}${card.pct}%` : "Totalno balls yet");
  same("the printed list", got.printed, st.balls);
  same("the marked level", got.level, st.level);
  same("the pressed buttons", got.pressed, [st.order, st.targets, st.level]);
  same("the address", got.query, M.urlFromState(st));
  got.faults.forEach((f) => problems.push(`${where}: ${f}`));
}

const jobs = [];
for (let h = 0; h <= 30; h++) jobs.push({ hcp: h, q: "s=7", width: 390 });
for (const [i, key] of M.CLUB_KEYS.entries()) jobs.push({ q: `s=${i + 1}&c=${key}&t=${(i % 3) + 1}`, width: [320, 390, 768, 1440][i % 4] });
for (const o of M.ORDERS) for (const l of M.LEVELS) for (const b of [10, 200]) for (const t of [1, 3]) jobs.push({ q: `s=99&b=${b}&o=${o}&l=${l}&t=${t}&r=hmh&c=${b === 10 ? "driver,pw" : M.CLUB_KEYS.slice(12).join()}`, width: [320, 390, 820, 1440][jobs.length % 4] });
jobs.push({ q: "s=1&b=7&c=x&t=9&l=z&o=q&r=abc", width: 390 });
const lanes = Array.from({ length: 6 }, (_, k) => jobs.filter((_, i) => i % 6 === k));
await Promise.all(lanes.map(async (lane) => {
  const page = await site.open("practice-shuffler/", 390);
  const base = page.url().split("?")[0], faults = await page.evaluate(() => window.pageFaults.toString());
  for (const { hcp, q, width } of lane) {
    await page.evaluate((h) => { localStorage.clear(); if (h !== undefined) localStorage.setItem("dd-hcp", h); }, hcp);
    await page.setViewport({ width, height: 900 });
    await page.goto(`${base}?${q}`, { waitUntil: "load" });
    await page.waitForSelector("#range svg");
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(`window.pageFaults = ${faults}; document.querySelectorAll("details").forEach((d) => { d.open = true; })`);
    const st = M.stateFromUrl(q);
    if (hcp !== undefined) { st.level = hcp >= 20 ? "high" : hcp >= 10 ? "mid" : "low"; st.order = M.defaultOrder(st.level); }
    compare(st, await page.evaluate(read), `?${q}${hcp === undefined ? "" : `, handicap ${hcp}`} at ${width}`);
  }
}));

// Play ten balls, take one back, finish, start again and bring the last session back.
const page = await site.open("practice-shuffler/?s=5&b=10&c=driver,pw", 390);
let st = M.stateFromUrl("s=5&b=10&c=driver,pw");
const check = async (what) => compare(st, await page.evaluate(read), what);
for (const r of "hmhhmhhmh") { await page.click(r === "h" ? "#hit-btn" : "#miss-btn"); st.results += r; await check(`after ball ${st.results.length}`); }
await page.click("#undo-btn"); st.results = st.results.slice(0, -1); await check("undo");
for (const r of "hh") { await page.click("#hit-btn"); st.results += r; }
await check("the last ball");
await new Promise((done) => setTimeout(done, 650));
await page.click("#new-btn");
if (await page.evaluate(() => /r=/.test(location.search))) problems.push("a new session kept the old results");
await page.click('[data-restore="answer"] [data-back]'); await check("the session brought back");
await page.click('#order [data-v="shuffled"]'); st = { ...st, order: "shuffled", results: "" }; await check("shuffled order");
await page.click("#balls [data-step='1']"); st.balls = 15; await check("15 balls");

for (const [w, h] of [[390, 844], [844, 390], [320, 700]]) {
  await page.setViewport({ width: w, height: h });
  const { bottom } = await page.evaluate(read);
  if (bottom > h) problems.push(`Hit and Miss end at ${Math.round(bottom)} on a ${w} by ${h} phone`);
}
await site.close("practice-shuffler", states);
