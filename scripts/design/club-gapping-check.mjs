// Sets the club gapping page to every handicap from 0 to 30 for men and women, with the ends of every other input,
// and compares the page with gapping.js. Also checks the tiles in the picture, the first screen of a phone and old links.
//
//   node scripts/design/club-gapping-check.mjs        about 40 seconds

import { createModel } from "../../site/ball-flight/flight.js";
import { createGapping } from "../../site/club-gapping/gapping.js";
import { openSite, siteText } from "./page-check.mjs";

const P = "club-gapping/";
const json = Object.fromEntries(["model", "presets", "ideals", "windows", "camera"].map((n) => [n, JSON.parse(siteText(`ball-flight/data/${n}.json`))]));
const G = createGapping(createModel(json), JSON.parse(siteText("club-gapping/data/gapping.json")));
const S = [
  {}, { c: "driver" }, { c: "pw", tg: 8 }, { c: "4i", tg: 15 }, { c: "hybrid", s: 60 }, { c: "7i", s: 125 }, { c: "7i", s: 88, off: ["3i", "4i"], tg: 9 },
  { c: "5i", off: ["5i", "driver"] }, { c: "7i", off: G.clubIds.filter((c) => c !== "7i") }, { c: "6i", u: "metric" }, { c: "3w", u: "metric", s: 60, h2: 30 }, { c: "9i", h2: 0 },
];

function expected(h, g, s) {
  const golfer = g === "w" ? "women" : "men", metric = s.u === "metric";
  const n0 = (yd) => String(Math.round(metric ? yd * 0.9144 : yd) + 0);
  const ds = G.driverSpeed(h, golfer).mph, speed = s.s ?? ds;
  const rows = G.bagTable(speed, G.clubIds.filter((c) => !(s.off ?? []).includes(c)), s.tg ?? 10);
  const c = s.c ?? "7i", ref = s.s === undefined ? G.carryByHandicap(c, h, golfer) : null, i = rows.findIndex((r) => r.club === c);
  return {
    big: n0(ref ? ref.yd : G.bagTable(speed, [c])[0].carryYd), estimate: ref?.basis !== "measured", scope: Boolean(ref),
    gaps: [i > 0 ? rows[i - 1].gapYd : null, i >= 0 ? rows[i].gapYd : null].filter((x) => x !== null).map((x) => n0(Math.abs(x))),
    bad: String(rows.filter((r) => r.flag === "overlap").length || rows.filter((r) => r.flag === "hole").length),
    pink: rows.filter((r) => r.flag).length, balls: rows.length, table: rows.map((r) => n0(r.carryYd)),
    other: s.h2 === undefined ? null : G.bagTable(G.driverSpeed(s.h2, golfer).mph, G.clubIds.filter((x) => !(s.off ?? []).includes(x))).map((r) => n0(r.carryYd)),
  };
}

async function sweep(jobs) {
  const faults = [], $ = (id) => document.getElementById(id);
  const type = (v) => { const i = document.querySelector("#hcp input"); i.value = v; i.dispatchEvent(new Event("change")); };
  const slide = (id, v) => { const i = $(`${id}-range`); i.value = v; i.dispatchEvent(new Event("input")); };
  const pick = (id, v) => { $(id).value = v; $(id).dispatchEvent(new Event("change")); };
  for (const { h, g, s, want } of jobs) {
    type(h);
    document.querySelector(`#golfer [data-g="${g}"]`).click();
    document.querySelector(`#units [data-u="${s.u ?? "us"}"]`).click();
    pick("club", s.c ?? "7i");
    pick("other", s.h2 ?? "");
    slide("target", s.tg ?? 10);
    if (s.s === undefined) $("speed-reset").click(); else slide("speed", s.s);
    const off = s.off ?? [], clubs = [...document.querySelectorAll("#bag-clubs button")];
    for (const carry of [true, false]) for (const b of clubs) if (!off.includes(b.dataset.club) === carry && b.getAttribute("aria-pressed") !== String(carry)) b.click(); // add first, one club has to stay
    const say = (what) => faults.push(`${g} ${h}, ${JSON.stringify(s)}: ${what}`);
    const same = (name, got, exp) => { if (got !== exp) say(`${name} shows ${got}, the model says ${exp}`); };
    same("the red tile", document.querySelector("#answer .tile").textContent, want.big);
    const facts = [...document.querySelectorAll("#answer .facts b")].map((b) => b.textContent);
    if (want.balls > 1) { same("the gaps", facts.slice(0, -1).join(), want.gaps.join()); same("the bad gaps", facts.at(-1), want.bad); }
    same("the word estimate", document.querySelector("#answer .unit").textContent.includes("estimate"), want.estimate);
    if (want.scope && !document.querySelector("#answer .source").textContent.includes("Shot Scope")) say("no source by the answer");
    same("balls in the picture", document.querySelectorAll("#ladder .ball").length, want.balls);
    same("pink tiles", document.querySelectorAll('#ladder .tag rect[fill="var(--pink)"]').length, want.pink);
    same("the table", [...document.querySelectorAll("#bag-table tbody tr")].map((r) => r.children[2].textContent).join(), want.table.join());
    if (want.other) same("the second golfer", [...document.querySelectorAll("#compare-table tbody tr")].map((r) => r.children[2].textContent).join(), want.other.join());
    for (const f of window.pageFaults()) say(f);
  }
  return faults;
}

const site = await openSite();
let count = 0;
async function run(width, handicaps, states) {
  const page = await site.open(P, width);
  const jobs = handicaps.flatMap((h) => ["m", "w"].flatMap((g) => states.map((s) => ({ h, g, s, want: expected(h, g, s) }))));
  count += jobs.length;
  site.problems.push(...(await page.evaluate(sweep, jobs)).map((f) => `${width} wide, ${f}`));
  await page.close();
}
const LINKS = [["", "154", ""], ["?h=0&g=m&c=7i", "178", ""], ["?h=20&g=w&c=7i", "107", ""], ["?h=15&g=m&s=88&coach=1", null, "coach"], ["?h=10&h2=20&g=m&c=7i", "161", "compare"], ["?h=99&g=x&c=putter&tg=&s=abc", "118", ""], ["#sources", "154", "sources"]];
async function links() {
  for (const [q, big, open] of LINKS) {
    const page = await site.open(P + q, 390);
    const got = await page.evaluate(() => ({ big: document.querySelector("#answer .tile").textContent, open: [...document.querySelectorAll("details[open]")].map((d) => d.id).join() }));
    if ((big && got.big !== big) || got.open !== open) site.problems.push(`link "${q}": ${JSON.stringify(got)}`);
    count++;
    await page.close();
  }
}
async function firstScreen() {
  const page = await site.open(P, 390);
  const bottom = await page.evaluate(() => Math.round(document.querySelector("#answer .facts").getBoundingClientRect().bottom));
  if (bottom > 844) site.problems.push(`the white tiles end at ${bottom} px on a 390 by 844 phone`);
  await page.close();
}
const all = Array.from({ length: 31 }, (_, h) => h);
await Promise.all([links(), firstScreen(), run(390, all, S), run(1440, [0, 5, 8, 15, 22, 30], S), ...[320, 768, 1024].map((w) => run(w, [0, 11, 30], S))]);
await site.close("club gapping", count);
