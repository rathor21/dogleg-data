// Sets the shots received page to every index from 0 to 30, plus +10.0, +2.3, 36.4 and 54, with the ends of every
// other input, and compares it with shots.js. Also checks old links and what the page remembers.
//
//   node scripts/design/shots-received-check.mjs        about 15 seconds

import * as M from "../../site/shots-received/shots.js";
import { openSite } from "./page-check.mjs";

const P = "shots-received/";
const SI = [7, 15, 1, 11, 3, 17, 9, 13, 5, 8, 16, 2, 12, 4, 18, 10, 14, 6], HP = [4, 4, 3, 5, 4, 4, 3, 4, 5, 4, 3, 4, 5, 4, 4, 3, 4, 5];
const order = (n) => Array.from({ length: n }, (_, k) => k + 1);
const S = [
  { cr: 73.1, sr: 132, par: 72, f: "individual_stroke" }, { cr: 50, sr: 55, par: 80, f: "singles_match" }, { cr: 85, sr: 155, par: 54, f: "fourball_match" },
  { cr: 71.8, sr: 128, par: 72, f: "individual_stroke", sf: true }, { cr: 69.8, sr: 113, par: 72, f: "custom", pct: 1 }, { cr: 69.8, sr: 121, par: 70, f: "custom", pct: 77.5 },
  { cr: 73.1, sr: 132, par: 72, f: "singles_match", si: SI, hp: HP }, { cr: 85, sr: 155, par: 54, f: "fourball_par_bogey", si: SI, hp: HP },
  { n: 9, cr: 36.4, sr: 130, par: 36, f: "individual_stableford" }, { n: 9, cr: 42.5, sr: 155, par: 27, f: "singles_match" }, { n: 9, cr: 25, sr: 55, par: 40, f: "fourball_stroke", si: SI.slice(0, 9), hp: HP.slice(0, 9) },
];
const tenth = (x) => (Math.floor(Math.abs(x) * 10 + 0.5 + 1e-9) / 10).toFixed(1);
const plus = (x) => (x < 0 && tenth(x) !== "0.0" ? "+" : "") + tenth(x);

function expected(i, s) {
  const n = s.n ?? 18, b = M.breakdown(i, s.cr, s.sr, s.par, n), ch = b.course_handicap;
  const allow = s.f === "custom" ? s.pct / 100 : M.allowance(s.f, !!s.sf), ph = M.playingHandicap(ch, allow), added = ch - b.base;
  const net = s.hp && M.netScores(ch, s.hp, s.si);
  const pct = String(Number((allow * 100).toFixed(1)));
  return {
    big: String(Math.abs(ph)), back: ph < 0, facts: `${tenth(added) === "0.0" ? "" : added > 0 ? "+" : "\u2212"}${tenth(added)}|${plus(ch)}|${pct}%`,
    shots: M.allocate(ph, s.si ?? order(n)).map(Math.abs).join(), net: net ? net.map((r) => `${r.net_par}/${r.net_double_bogey}`).join() : "",
    strip: [0, 15, 54].map((k) => { const p = M.playingHandicap(M.courseHandicap(k, s.cr, s.sr, s.par, n), allow); return p < 0 ? `+${-p}` : String(p); }).join(),
    parts: [b.base, b.slope_part, b.rating_part, ch].map(tenth).join(),
  };
}

function sweep(jobs) {
  const faults = [], $ = (id) => document.getElementById(id);
  const type = (el, v, event) => { el.value = v; el.dispatchEvent(new Event(event, { bubbles: true })); };
  const texts = (sel) => [...document.querySelectorAll(sel)].map((e) => e.firstChild?.textContent ?? "");
  let last = null;
  for (const { i, s, want } of jobs) {
    const n = s.n ?? 18;
    if (s !== last && JSON.stringify(s) !== last) {
      if (($("nine").textContent === "Play 18 holes") !== (n === 9)) $("nine").click();
      for (const k of ["cr", "sr", "par"]) type($(`${k}-in`), s[k], "input");
      type($("f-in"), s.f, "change");
      if (s.f === "custom") type($("pct-in"), s.pct, "input");
      if ($("sf-in").checked !== !!s.sf) $("sf-in").click();
      type($("si-in"), s.si?.join(" ") ?? "", "input");
      type($("hp-in"), s.hp?.join(", ") ?? "", "input");
      last = JSON.stringify(s);
    }
    type(document.querySelector("#index input"), i < 0 ? `+${-i}` : i, "change");
    const say = (what) => faults.push(`index ${i}, ${JSON.stringify(s)}: ${what}`);
    const same = (name, got, exp) => { if (got !== exp) say(`${name} shows ${got}, the model says ${exp}`); };
    same("the red tile", document.querySelector("#answer .tile").textContent, want.big);
    same("the white tiles", texts("#answer .facts b").join("|"), want.facts);
    same("the card", texts("#board .shot").join(), want.shots);
    if (texts("#board .shot").some((t, k) => document.querySelectorAll("#board .shot")[k].querySelectorAll(".dots i").length !== Number(t))) say("dots do not match the digit");
    const row = (name) => [...document.querySelectorAll("#board tr")].filter((tr) => tr.cells[0].textContent === name).flatMap((tr) => [...tr.cells].slice(1).map((c) => c.textContent));
    const [np, nd] = [row("Net par"), row("Net double bogey")];
    same("net scores", np.map((v, k) => `${v}/${nd[k]}`).join(), want.net);
    const strip = texts("#strip-list b");
    same("every index", [strip[0], strip[15], strip[54]].join(), want.strip);
    same("the sums", texts("#sums td").slice(0, 4).map((t) => t.replace(/[+\u2212]/, "")).join(), want.parts);
    if (/give back/.test(document.querySelector("#answer .unit").textContent) !== want.back) say("shots given back read wrong");
    if (!/Rules of Handicapping/.test(document.querySelector("#answer .source").textContent)) say("no source by the answer");
    for (const td of document.querySelectorAll("#board td")) if (td.scrollWidth > td.clientWidth + 1) { say(`"${td.textContent}" is wider than its tile`); break; }
    for (const tr of document.querySelectorAll("#board tr")) if (new Set([...tr.cells].map((c) => Math.round(c.getBoundingClientRect().top))).size > 1) { say("the cells of a scorecard row do not sit side by side"); break; }
    for (const f of window.pageFaults()) say(f);
  }
  return faults;
}

const site = await openSite();
let count = 0;
async function run(width, indexes) {
  const page = await site.open(P, width);
  const jobs = S.flatMap((s) => indexes.map((i) => ({ i, s, want: expected(i, s) })));
  count += jobs.length;
  site.problems.push(...(await page.evaluate(sweep, jobs)).map((f) => `${width} wide, ${f}`));
  await page.close();
}
// An address with any key opens what it always did. A bare one starts from the remembered handicap.
const LINKS = [["", "18", "15"], ["?i=22.4&cr=71.8&sr=128&par=72", "24", "22.4"], ["?i=-2.3", "2", "+2.3"], ["?f=singles_match", "19", "15"], ["?i=15&n=9&cr=36.4&sr=130&par=36", "9", "15"], ["?n=9", "9 holes", "15"], ["?i=54.1&sr=9&par=x", "18", "15"], ["?sf=1", "19", "15"], ["?i=0&cr=72&sr=113", "0", "0"]];
async function links() {
  for (const [q, big, i] of LINKS) {
    const page = await site.open(P + q, 390);
    const got = await page.evaluate(() => ({ big: document.querySelector("#answer .tile").textContent, i: document.querySelector("#index input").value, end: Math.round((document.querySelector("#answer .facts") ?? document.querySelector("#answer .unit")).getBoundingClientRect().bottom), faults: window.pageFaults() }));
    if (got.big !== big || got.i !== i || got.faults.length) site.problems.push(`link "${q}": ${JSON.stringify(got)}`);
    if (got.end > 844) site.problems.push(`link "${q}": the white tiles end at ${got.end} px on a 390 by 844 phone`);
    count++;
    await page.close();
  }
}
// The handicap other pages read stays whole and from 0 to 30. This page still opens on the exact index.
async function memory() {
  const page = await site.open(P, 390);
  for (const [typed, whole, back] of [["14.2", "14", "14.2"], ["54", "30", "54"], ["+2.3", "0", "+2.3"], ["22.5", "23", "22.5"]]) {
    await page.evaluate((v) => { const i = document.querySelector("#index input"); i.value = v; i.dispatchEvent(new Event("change")); }, typed);
    const kept = await page.evaluate(() => localStorage.getItem("dd-hcp"));
    await page.goto(page.url().split("?")[0], { waitUntil: "networkidle0" });
    const now = await page.$eval("#index input", (e) => e.value);
    if (kept !== whole || now !== back) site.problems.push(`typed ${typed}: other pages read ${kept}, this page opens on ${now}`);
    count++;
  }
  await page.evaluate(() => localStorage.setItem("dd-hcp", "8"));
  await page.goto(page.url().split("?")[0], { waitUntil: "networkidle0" });
  if ((await page.$eval("#index input", (e) => e.value)) !== "8") site.problems.push("a handicap set on another page does not reach this one");
  await page.close();
}
const all = [...order(31).map((k) => k - 1), -10, -2.3, 36.4, 54];
await Promise.all([links(), memory(), run(390, all), run(1440, all), ...[320, 768, 1024].map((w) => run(w, [0, 11, 26, 30, -10, 54]))]);
await site.close("shots received", count);
