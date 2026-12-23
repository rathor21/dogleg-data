// Sets the range ball page to every club, ball and screen answer with the ends and the middle of the carry, in both
// units, and compares it with rangeball.js. The tool has no handicap. Also checks the tiles in the picture, the first
// screen of a phone and old links.
//
//   node scripts/design/range-ball-check.mjs        about 10 seconds

import { BALLS, CONVERTS, GROUPS, OFFSETS, band, convert, ratios } from "../../site/range-ball/rangeball.js";
import { openSite } from "./page-check.mjs";

const P = "range-ball/", YD_M = 0.9144;
const STATES = GROUPS.flatMap((g) => BALLS.flatMap((b) => CONVERTS.flatMap((s) => [[30, false], [87.5, false], [165, false], [254, false], [320, false], [28, true], [151, true], [292, true]].map(([typed, m]) => ({ g, b, s, typed, m })))));

function expected({ g, b, s, typed, m }) {
  const c = m ? Math.min(320, Math.max(30, Number((typed / YD_M).toFixed(6)))) : typed;
  const n = (yd) => String(Math.floor((m ? yd * YD_M : yd) + 0.5 + 1e-9)), span = (a, z) => (a === z ? a : `${a} to ${z}`);
  const x = convert(g, c, b, s), t = band(g, c), gaps = ratios(g).map((r) => r.gap_pct), carry = m ? n(c) : String(c);
  if (x.state === "limited") return { big: "No number", facts: "", carry };
  if (x.state === "no_correction") return { big: carry, facts: "", carry };
  const pct = (v) => String(Math.floor(v + 0.5));
  return { big: span(n(t.lo_yd), n(t.hi_yd)), facts: [span(n(t.lo_yd - c), n(t.hi_yd - c)), `${span(pct(Math.min(...gaps)), pct(Math.max(...gaps)))}%`, n(c + OFFSETS[g])].join(), carry, warn: g === "wedge" };
}

function sweep(jobs) {
  const faults = [], $ = (id) => document.getElementById(id);
  const pick = (id, v) => { $(id).value = v; $(id).dispatchEvent(new Event("change")); };
  for (const { s, want } of jobs) {
    document.querySelector(`#units [data-unit="${s.m ? "m" : "yd"}"]`).click();
    document.querySelector(`#club [data-g="${s.g}"]`).click();
    pick("ball-type", s.b);
    pick("screen", s.s);
    const c = document.querySelector("#carry input");
    c.value = s.typed; c.dispatchEvent(new Event("change"));
    const say = (what) => faults.push(`${JSON.stringify(s)}: ${what}`);
    const same = (name, got, exp) => { if (got !== exp) say(`${name} shows ${got}, the model says ${exp}`); };
    same("the red tile", document.querySelector("#answer .tile").textContent, want.big);
    same("the white tiles", [...document.querySelectorAll("#answer .facts b")].map((b) => b.textContent).join(), want.facts);
    if (!document.querySelector("#answer .unit").textContent.includes(want.big === want.carry ? "same as your" : `${want.carry}-`)) say(`the bold line does not name ${want.carry}`);
    if (Boolean(document.querySelector("#answer .msg")) !== Boolean(want.warn)) say("the wedge warning is wrong");
    if (!document.querySelector("#answer .source").textContent.startsWith("From ")) say("no source by the answer");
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
const LINKS = [["", "173 to 177", "165"], ["?g=driver&c=254&b=standard", "259 to 284", "254"], ["?g=wedge&c=128", "131 to 132", "128"], ["?g=mid&c=150&b=limited&s=no", "No number", "150"], ["?g=driver&c=240&s=yes", "240", "240"], ["?g=mid&c=165&m=1", "159 to 162", "151"], ["?g=putter&c=9999", "173 to 177", "165"]];
async function links() {
  for (const [q, big, carry] of LINKS) {
    const page = await site.open(P + q, 390);
    const got = await page.evaluate(() => ({ big: document.querySelector("#answer .tile").textContent, carry: document.querySelector("#carry input").value, facts: Math.round((document.querySelector("#answer .facts") ?? document.querySelector("#answer .unit")).getBoundingClientRect().bottom) }));
    if (got.big !== big || got.carry !== carry) site.problems.push(`link "${q}": ${JSON.stringify(got)}`);
    if (got.facts > 844) site.problems.push(`link "${q}": the white tiles end at ${got.facts} px on a 390 by 844 phone`);
    count++;
    await page.close();
  }
}
await Promise.all([links(), ...[1440, 1024, 768, 390, 320].map(run)]);
await site.close("range balls", count);
