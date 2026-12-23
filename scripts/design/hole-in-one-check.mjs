// Sets the hole-in-one page to every handicap from 0 to 30 with the ends and the middle of every other input, and
// compares it with ace.js. Also checks the tiles in the picture, the first screen of a phone and old links.
//
//   node scripts/design/hole-in-one-check.mjs        about 20 seconds

import { make, oddsText, ringFt, round3, years } from "../../site/hole-in-one/ace.js";
import { openSite } from "./page-check.mjs";

const P = "hole-in-one/";
const S = [];
for (const y of [50, 95, 100, 125, 150, 225, 250, 255, 300]) for (const s of [8, 10, 13]) S.push({ y, s, n: [0, 60, 500][S.length % 3], m: S.length % 4 === 3 });
const comma = (k) => String(k).replace(/\B(?=(\d{3})+(?!\d))/g, ",");

function expected(h, { y, s, n, m }) {
  const x = make(y, h, s), feet = (ft) => (m ? `${(ft * 0.3048).toFixed(1)} m` : `${Math.floor(ft + 0.5)} ft`);
  if (x.state !== "model") return { big: "No odds", facts: "", rings: "" };
  const yr = n ? years(x.hcp_n, n) : null;
  const text = yr === null ? [] : [yr >= 1000 ? comma(Math.round(round3(yr))) : yr >= 10 ? String(Math.floor(yr + 0.5)) : yr.toFixed(1)];
  return { big: oddsText(x.hcp_n), facts: [...text, feet(x.hcp_ft), oddsText(x.tour_n)].join("|"), rings: [0.5, 0.9].map((q) => feet(ringFt(x.hcp_ft, q))).join("|") };
}

function sweep(jobs) {
  const faults = [], $ = (id) => document.getElementById(id);
  const slide = (id, v) => { const i = $(`${id}-range`); i.value = v; i.dispatchEvent(new Event("input")); };
  const type = (v) => { const i = document.querySelector("#hcp input"); i.value = v; i.dispatchEvent(new Event("change")); };
  for (const { h, s, want } of jobs) {
    document.querySelector(`#units [data-unit="${s.m ? "m" : "yd"}"]`).click();
    type(h);
    slide("length", s.y); slide("speed", s.s); slide("par3s", s.n);
    const say = (what) => faults.push(`handicap ${h}, ${JSON.stringify(s)}: ${what}`);
    const same = (name, got, exp) => { if (got !== exp) say(`${name} shows ${got}, the model says ${exp}`); };
    same("the red tile", document.querySelector("#answer .tile").textContent, want.big);
    same("the white tiles", [...document.querySelectorAll("#answer .facts b")].map((b) => b.textContent).join("|"), want.facts);
    if (want.rings) {
      same("the rings", [...document.querySelectorAll("#scatter .digits")].map((t) => t.textContent).join("|"), want.rings);
      if (!document.querySelector("#answer .unit").textContent.includes("estimate")) say("no word that it is an estimate");
      if (h > 25 && !document.querySelector("#answer .source").textContent.includes("stop at a 25")) say("it does not say the data stops at 25");
    } else if (!$("scatter").hidden) say("a picture with no odds");
    if (!/Shot Scope/.test(document.querySelector("#answer .source").textContent)) say("no source by the answer");
    for (const f of window.pageFaults()) say(f);
  }
  return faults;
}

const site = await openSite();
let count = 0;
async function run(width, handicaps) {
  const page = await site.open(P, width);
  const jobs = handicaps.flatMap((h) => S.map((s) => ({ h, s, want: expected(h, s) })));
  count += jobs.length;
  site.problems.push(...(await page.evaluate(sweep, jobs)).map((f) => `${width} wide, ${f}`));
  await page.close();
}
// Old links open what they opened before. A bare address starts with 60 par 3s a year.
const LINKS = [["", "1 in 14,800", "60"], ["?y=125&h=0", "1 in 2,560", "Not set"], ["?y=150&h=15&n=60", "1 in 14,800", "60"], ["?y=150&h=30", "1 in 30,000", "Not set"], ["?y=165&h=10&m=1", "1 in 11,500", "Not set"], ["?y=80&h=15", "No odds", "Not set"], ["?y=150&h=5&s=12&n=37", "1 in 4,810", "37"], ["?y=x&s=99&n=-3", "1 in 14,800", "Not set"]];
async function links() {
  for (const [q, big, n] of LINKS) {
    const page = await site.open(P + q, 390);
    const got = await page.evaluate(() => ({ big: document.querySelector("#answer .tile").textContent, n: document.querySelector("#par3s b").textContent, end: Math.round((document.querySelector("#answer .facts") ?? document.querySelector("#answer .unit")).getBoundingClientRect().bottom) }));
    if (got.big !== big || got.n !== n) site.problems.push(`link "${q}": ${JSON.stringify(got)}`);
    if (got.end > 844) site.problems.push(`link "${q}": the white tiles end at ${got.end} px on a 390 by 844 phone`);
    count++;
    await page.close();
  }
}
const all = Array.from({ length: 31 }, (_, h) => h);
await Promise.all([links(), run(390, all), run(1440, all), ...[320, 768, 1024].map((w) => run(w, [0, 11, 26, 30]))]);
await site.close("hole in one", count);
