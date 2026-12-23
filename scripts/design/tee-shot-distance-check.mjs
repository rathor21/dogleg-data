// Sets the tee shot calculator to every handicap from 0 to 30 with the ends and the middle of every other input,
// and compares the page with teeshot.js. Also checks the tiles in the picture and what each kind of link opens.
//
//   node scripts/design/tee-shot-distance-check.mjs        about 20 seconds

import { createTeeShot, dataIn } from "../../site/tee-shot-distance/teeshot.js";
import { openSite, siteText } from "./page-check.mjs";

const model = createTeeShot(dataIn(siteText("tee-shot-distance/tool.html")));
const CLUBS = ["wood", "hybrid", "iron", "seven_iron"];
const STATES = [];
for (const hole of [280, 400, 500]) for (const width of [20, 27, 36, 50]) for (const drive of [140, 220, 280, 320]) STATES.push({ hole, width, drive, club: CLUBS[STATES.length % 4], backup: [null, 120, 280][STATES.length % 3] });

function expected(h, s) {
  const g = model.golfer(h), l = model.driver(g, s.hole, s.width);
  const usual = Math.max(120, Math.min(280, Math.round((s.drive * model.data.clubs[s.club].dist_ratio) / 5) * 5));
  const backup = s.backup ?? usual;
  const mine = model.score(g, "driver", s.hole, s.drive, s.width), theirs = model.score(g, s.club, s.hole, backup, s.width);
  const lead = theirs - mine;
  return {
    big: l.need !== null ? l.need.toFixed(0) : l.always ? "Any drive" : "No drive", mine: mine.toFixed(2), average: l.benchmark.toFixed(2), theirs: theirs.toFixed(2), backup: String(backup),
    fits: s.drive >= Number((l.need ?? Infinity).toFixed(0)), verdict: Math.abs(lead) <= 0.05 ? "Either club" : lead < 0 ? "Hit the" : "Stick with driver",
    fairway: `${Math.round(model.lies(g, "driver", s.width).fairway * 100)}%`,
  };
}

function sweep(jobs) {
  const faults = [];
  const $ = (id) => document.getElementById(id);
  const slide = (id, v) => { const i = $(`${id}-range`); i.value = v; i.dispatchEvent(new Event("input")); };
  const type = (v) => { const i = document.querySelector("#hcp input"); i.value = v; i.dispatchEvent(new Event("change")); };
  for (const { h, s, want } of jobs) {
    type(h);
    slide("hole", s.hole); slide("drive", s.drive); slide("width", s.width);
    document.querySelector(`[data-club="${s.club}"]`).click();
    if (s.backup !== null) slide("backup-yards", s.backup);
    const say = (what) => faults.push(`handicap ${h}, ${JSON.stringify(s)}: ${what}`);
    const same = (name, got, exp) => { if (got !== exp) say(`${name} shows ${got}, the model says ${exp}`); };
    same("the red tile", document.querySelector("#answer .tile").textContent, want.big);
    const facts = [...document.querySelectorAll("#answer .facts b")].map((b) => b.textContent);
    same("my score", facts.at(-2), want.mine);
    same("the average", facts.at(-1), want.average);
    if (/^\d/.test(want.big)) {
      same("the gap", facts[0], String(Math.abs(s.drive - Number(want.big))));
      if ($("answer").textContent.includes("comes up short") === want.fits) say("the sentence disagrees with the drive");
    }
    const rows = [...document.querySelectorAll("#clubs tbody tr")].map((r) => [...r.children].map((c) => c.textContent));
    same("the driver row", rows[0][1], want.mine);
    same("the driver's fairways", rows[0][2], want.fairway);
    same("the backup row", rows[1][1], want.theirs);
    same("the backup distance", $("backup-yards-range").value, want.backup);
    if (!document.querySelector("#verdict h3").textContent.startsWith(want.verdict)) say(`the verdict is "${document.querySelector("#verdict h3").textContent}", not "${want.verdict}"`);
    if (!$("answer").textContent.includes("estimate")) say("no word that it is an estimate");
    for (const f of window.pageFaults()) say(f);
  }
  return faults;
}

const site = await openSite();
const P = "tee-shot-distance/tool.html";
let count = 0;
async function run(width, handicaps) {
  const page = await site.open(P, width);
  const jobs = handicaps.flatMap((h) => STATES.map((s) => ({ h, s, want: expected(h, s) })));
  count += jobs.length;
  site.problems.push(...(await page.evaluate(sweep, jobs)).map((f) => `${width} wide, ${f}`));
  await page.close();
}
const LINKS = [["", "218", "195"], ["?h=5&y=440&d=250", null, "225"], ["?h=15&y=400&d=220&w=36&c=iron&b=200", "218", "200"], ["?y=9999&d=abc&w=&c=putter&h=99", null, "195"], ["#sources", "218", "195"]];
async function links() {
  for (const [q, big, backup] of LINKS) {
    const page = await site.open(P + q, 390);
    const got = await page.evaluate(() => ({ big: document.querySelector("#answer .tile").textContent, backup: document.getElementById("backup-yards-range").value, open: [...document.querySelectorAll("details[open]")].map((d) => d.id).join() }));
    if ((big && got.big !== big) || got.backup !== backup || got.open !== (q.startsWith("#") ? "sources" : "")) site.problems.push(`link "${q}": ${JSON.stringify(got)}`);
    count++;
    await page.close();
  }
}
// The answer and its white tiles fit the first screen of a phone at the defaults.
async function firstScreen() {
  const page = await site.open(P, 390);
  const bottom = await page.evaluate(() => Math.round(document.querySelector("#answer .facts").getBoundingClientRect().bottom));
  if (bottom > 844) site.problems.push(`the white tiles end at ${bottom} px on a 390 by 844 phone`);
  await page.close();
}
const all = Array.from({ length: 31 }, (_, h) => h);
await Promise.all([links(), firstScreen(), run(390, all), run(1440, all), ...[320, 768, 1024].map((w) => run(w, [0, 11, 30]))]);
await site.close("tee shot calculator", count);
