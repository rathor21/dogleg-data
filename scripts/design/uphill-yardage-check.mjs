// Sets the uphill page to every kind of golfer with the ends and the middle of both distances, in both units, and
// compares it with elevation.js. The tool has no handicap: no source ties landing height to one. Also checks that the
// flight stays over the hill, the tiles in the picture, the first screen of a phone and old links.
//
//   node scripts/design/uphill-yardage-check.mjs        about 20 seconds

import { createModel } from "../../site/ball-flight/flight.js";
import { PLAYERS, YD, createElevation } from "../../site/uphill-yardage/elevation.js";
import { openSite, siteText } from "./page-check.mjs";

const P = "uphill-yardage/";
const json = Object.fromEntries(["model", "presets", "ideals", "windows", "camera"].map((n) => [n, JSON.parse(siteText(`ball-flight/data/${n}.json`))]));
const E = createElevation(createModel(json), JSON.parse(siteText("uphill-yardage/data/launch.json")));
const STATES = PLAYERS.flatMap((p) => [
  ...[50, 73, 100, 150, 187, 230, 300].flatMap((d) => [-100, -45, -1, 0, 1, 3, 30, 60, 76, 90, 100].map((h) => ({ p, d, h, m: false }))),
  ...[45, 137, 275].flatMap((d) => [-30, -9, 0, 9, 30].map((h) => ({ p, d, h, m: true }))),
]);

function expected({ p, d, h, m }) {
  const yd = { d: m ? d / YD : d, h: m ? h / YD : h / 3 }, s = E.shot(yd.d, yd.h, p);
  const n = (x) => String(Math.round(Math.abs(m ? x * YD : x)));
  const at = s.club ? (E.trace(s.club, p, yd.h).find(([x]) => x >= yd.d - 1e-9) ?? [0, yd.h])[1] : yd.h;
  if (!s.reach || at < yd.h - 0.5) return { big: "Out of reach", facts: [null, `${n(yd.h)} ${m ? "m" : "yd"}`], shot: false };
  const change = n(s.change_yd), sign = change === "0" ? "" : s.change_yd < 0 ? "+" : "\u2212";
  const club = s.club === "pw" ? "PW" : s.club && E.clubName(s.club).replace(" ", "-");
  return { big: n(s.plays_like_yd), facts: s.club ? [sign + change, club, n(s.margin_yd) === "0" ? "Under 1" : n(s.margin_yd)] : [sign + change, n(E.carryTo(s.ref_club, p, yd.h))], shot: true };
}

function sweep(jobs) {
  const faults = [], $ = (id) => document.getElementById(id);
  const points = (d) => d.slice(1).split("L").map((s) => s.split(" ").map(Number));
  for (const { s, want } of jobs) {
    document.querySelector(`#units [data-unit="${s.m ? "m" : "yd"}"]`).click();
    document.querySelector(`#player [data-p="${s.p}"]`).click();
    const d = document.querySelector("#distance input"), h = $("height-range");
    d.value = s.d; d.dispatchEvent(new Event("change"));
    h.value = s.h; h.dispatchEvent(new Event("input"));
    const say = (what) => faults.push(`${JSON.stringify(s)}: ${what}`);
    const same = (name, got, exp) => { if (got !== exp) say(`${name} shows ${got}, the model says ${exp}`); };
    same("the red tile", document.querySelector("#answer .tile").textContent, want.big);
    const facts = [...document.querySelectorAll("#answer .facts b")].map((b) => b.textContent);
    want.facts.forEach((f, i) => { if (f !== null) same(`white tile ${i + 1}`, facts[i].replace(" to spare", ""), f); });
    same("the height", document.querySelector("#height b").textContent, s.h === 0 ? "Level" : `${Math.abs(s.h)} ${s.m ? "m" : "ft"} ${s.h > 0 ? "up" : "down"}`);
    if (!/estimate/.test($("answer").textContent)) say("no word that it is an estimate");
    // The flight stays over the hill until it lands.
    const hill = points(document.querySelector("#slope path").getAttribute("d").split("Z")[0]).slice(0, 4), flight = points(document.querySelector("#slope .shot").getAttribute("d"));
    const ground = (x) => { const i = Math.max(1, hill.findIndex((q) => q[0] >= x)), [a, b] = [hill[i - 1], hill[i]]; return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0] || 1); };
    if (flight.slice(0, -2).some(([x, y]) => y > ground(x) + 1)) say("the flight goes through the hill");
    for (const f of window.pageFaults()) say(f);
  }
  return faults;
}

const site = await openSite();
let count = 0;
async function run(width) {
  const page = await site.open(P, width);
  count += STATES.length;
  site.problems.push(...(await page.evaluate(sweep, STATES.map((s) => ({ s, want: expected(s) })))).map((f) => `${width} wide, ${f}`));
  await page.close();
}
const LINKS = [["", "165", "Amateur"], ["?p=pga", "159", "Tour men"], ["?h=-30", "141", "Amateur"], ["?h=100", "Out of reach", "Amateur"], ["?m=1&d=140&h=10", "155", "Amateur"], ["?p=lpga&d=180&h=-60", "160", "Tour women"], ["?d=147&h=22", null, "Amateur"], ["?d=9999&h=x&p=me", "165", "Amateur"]];
async function links() {
  for (const [q, big, who] of LINKS) {
    const page = await site.open(P + q, 390);
    const got = await page.evaluate(() => ({ big: document.querySelector("#answer .tile").textContent, who: document.querySelector('#player [aria-pressed="true"]').textContent, facts: Math.round(document.querySelector("#answer .facts").getBoundingClientRect().bottom), d: document.querySelector("#distance input").value }));
    if ((big && got.big !== big) || got.who !== who || (q.includes("147") && got.d !== "147")) site.problems.push(`link "${q}": ${JSON.stringify(got)}`);
    if (got.facts > 844) site.problems.push(`link "${q}": the white tiles end at ${got.facts} px on a 390 by 844 phone`);
    count++;
    await page.close();
  }
}
await Promise.all([links(), ...[1440, 1024, 768, 390, 320].map(run)]);
await site.close("uphill yardage", count);
