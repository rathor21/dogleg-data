// Sets the tee picker to every drive that matters, with one to six sets, both units and every index from 0 to 30, and
// compares it with tees.js. Also checks old links, the averages by handicap and what the page remembers.
//
//   node scripts/design/tee-picker-check.mjs        about 25 seconds

import { courseHandicap, roundHandicap } from "../../site/shots-received/shots.js";
import { DEFAULT_SETS, RA_DRIVE_YD, plan } from "../../site/tee-picker/tees.js";
import { openSite } from "./page-check.mjs";

const P = "tee-picker/";
const DRIVES = [100, 101, 125, 137.5, 150, 164, 175, 188, 200, 212, 225, 240, 250, 262, 275, 276, 290, 300];
const LONG = "Championship Blue XX"; // the longest name the page takes
const CARDS = [
  {}, { y: [6520, 6110, 5240], n: ["Blue", "White", "Red"] }, { y: [1500, 8000, 1500, 8000, 1500, 8000], n: Array(6).fill(LONG) }, { y: [6000] },
  { y: [6000, 6000, 6000, 6000, 6000, 6000] }, { y: [7100, 6700, 6300, 5900, 5500, 5100], n: [LONG, "Black", "Blue", "White", "Gold", "Red"], p4: [600, 150, "", 400, 380, ""] }, { y: [8000, 7900], p4: [150, 150] },
];
const text = (x) => String(Math.floor(x + 0.5 + 1e-9)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
const query = (c, d, m) => [`d=${d}`, c.y && `y=${c.y}`, c.n && `n=${c.n.map(encodeURIComponent)}`, c.p4 && `p4=${c.p4}`, m && "m=1"].filter(Boolean).join("&");

function expected(c, d, m) {
  const len = (yd) => text(m ? yd * 0.9144 : yd);
  const sets = (c.y ?? DEFAULT_SETS.map((s) => s[1])).map((yards, i) => ({ name: "x", yards, par4: c.p4?.[i] || null }));
  const p = plan(d, sets), pick = p.sets[p.pick], left = pick.approach;
  return {
    big: len(pick.yards), band: `${len(p.band.lo_yd)} to ${len(p.band.hi_yd)}`, left: left.state === "reach" ? "0" : len(left.left_yd), estimate: !p.band.exact, top: d > 275, closest: pick.status !== "in",
    tiles: p.sets.map((s) => len(s.yards)).sort().join("|"), table: p.sets.map((s) => (s.approach.state === "reach" ? "0" : len(s.approach.left_yd))).join("|"), at: p.pick,
  };
}

// Runs in the page, for the state it is in.
function look(want) {
  const out = [], $ = (id) => document.getElementById(id), all = (sel) => [...document.querySelectorAll(sel)];
  const same = (name, got, exp) => { if (got !== exp) out.push(`${name} shows ${got}, the model says ${exp}`); };
  same("the red tile", document.querySelector("#answer .tile").textContent, want.big);
  const facts = all("#answer .facts b").map((b) => b.textContent.replace(/ (yd|m)$/, ""));
  same("the chart's length", facts[0], want.band);
  same("the yards left", facts[1], want.left);
  if (/estimate/.test(document.querySelector("#answer .facts li").textContent) !== want.estimate) out.push("the word estimate is wrong for the chart's length");
  if (/chart stops at/.test($("answer").textContent) !== want.top) out.push("the note about the chart's end is wrong");
  if (/^Closest/.test(document.querySelector("#answer h2").textContent) !== want.closest) out.push("play or closest is wrong");
  if (!/Tee It Forward.*guideline/.test(document.querySelector("#answer .source").textContent)) out.push("no source by the answer");
  same("the picture's tees", all("#hole .digits").map((t) => t.textContent).filter((t) => !/ (yd|m)$/.test(t)).sort().join("|"), want.tiles);
  same("red tee boxes", String(all("#hole .tee.is-on").length), "1");
  same("the par 4 table", all("#ap-body tr").map((tr) => tr.cells[2].textContent).join("|"), want.table);
  same("the row in green", String(all("#ap-body tr").findIndex((tr) => tr.classList.contains("is-on"))), String(want.at));
  if (all("#coach-card td").some((td) => td.scrollWidth > td.clientWidth + 1)) out.push("the first tee card runs over");
  return [...out, ...window.pageFaults()];
}

const site = await openSite();
let count = 0;
async function drives(width, m) {
  for (const c of CARDS) {
    const page = await site.open(`${P}?${query(c, 225, m)}`, width);
    for (const d of DRIVES) {
      if (m) await page.evaluate(() => document.querySelector('#units [data-unit="yd"]').click());
      await page.evaluate((v) => { const i = document.querySelector("#drive input"); i.value = v; i.dispatchEvent(new Event("change")); }, d);
      if (m) await page.evaluate(() => document.querySelector('#units [data-unit="m"]').click());
      const faults = await page.evaluate(look, expected(c, d, m));
      site.problems.push(...faults.map((f) => `${width} wide, ${query(c, d, m)}: ${f}`));
      count++;
    }
    await page.close();
  }
}
// Every index picks the right average, for men and for women, and gives the right Course Handicap.
async function indexes() {
  const page = await site.open(`${P}?cr=74.2,71.8,69.4,,&sl=155,131,124,,&par=72,72,71,,`, 390);
  await page.click("#no-drive");
  const group = (who, i) => (i < 6 ? "u6" : i < 13 ? "6-12" : i < 21 ? "13-20" : who === "men" ? "21+" : i < 29 ? "21-28" : "29+");
  for (const who of ["men", "women"]) for (const i of [...Array.from({ length: 31 }, (_, k) => k), -10, -2.3, 5.9, 12.9, 20.9, 28.9, 36.4, 54]) {
    const got = await page.evaluate((i, who) => {
      document.querySelector(`#who [data-who="${who}"]`).click();
      const box = document.querySelector("#hcp input");
      box.value = i < 0 ? `+${-i}` : i;
      box.dispatchEvent(new Event("change"));
      const tiles = Object.fromEntries([...document.querySelectorAll("#hc-out li")].map((li) => [li.textContent.replace(/^\+?\d+from (the )?/, "").split(",")[0], li.querySelector("b").textContent]));
      return { drive: document.querySelector("#drive input").value, says: document.querySelector("#answer .unit").textContent, tiles, kept: localStorage.getItem("dd-hcp"), other: document.querySelector("#hi input").value, faults: window.pageFaults() };
    }, i, who);
    const yd = RA_DRIVE_YD[who][group(who, i)], ch = roundHandicap(courseHandicap(i, 71.8, 131, 72)), show = ch < 0 ? `+${-ch}` : String(ch);
    const whole = String(Math.min(30, Math.max(0, Math.round(i))));
    if (Number(got.drive) !== yd || !got.says.includes(`average for ${who}`) || got.tiles["Back tees"] !== show || got.kept !== whole || got.other !== (i < 0 ? `+${-i}` : String(i)) || got.faults.length) site.problems.push(`index ${i}, ${who}: wants ${yd} yd, ${show} from Back and ${whole} kept, got ${JSON.stringify(got)}`);
    count++;
  }
  await page.close();
}
const LINKS = [["", "6,000", "225"], ["?d=212", "5,200", "212"], ["?hb=13-20", "5,200", "200"], ["?g=women&hb=29%2B", "3,600", "119.8"], ["?g=men&hb=21%2B", "4,400", "176.6"], ["?d=250&m=1", "5,486", "229"], ["?d=290", "6,800", "290"], ["?d=99&y=1", "6,000", "225"], ["?d=240&y=6520,6110,5240&n=Blue,White,Red", "6,110", "240"], ["?hi=14.2&cr=,71.8,69.4,,&sl=,131,124,,&par=,72,72,,", "6,000", "225"]];
async function links() {
  for (const [q, big, drive] of LINKS) {
    const page = await site.open(P + q, 390);
    const got = await page.evaluate(() => ({ big: document.querySelector("#answer .tile").textContent, drive: document.querySelector("#drive input").value, end: Math.round(document.querySelector("#answer .facts").getBoundingClientRect().bottom), faults: window.pageFaults(), q: location.search }));
    if (got.big !== big || got.drive !== drive || got.faults.length) site.problems.push(`link "${q}": ${JSON.stringify(got)}`);
    if (got.end > 844) site.problems.push(`link "${q}": the white tiles end at ${got.end} px on a 390 by 844 phone`);
    if (/hi=|cr=/.test(got.q) !== /hi=/.test(q)) site.problems.push(`link "${q}" turns into "${got.q}"`);
    count++;
    await page.close();
  }
}
await Promise.all([links(), indexes()]);
await Promise.all([drives(390, false), drives(1440, false), drives(320, true), drives(768, false), drives(1024, true)]);
await site.close("tee picker", count);
