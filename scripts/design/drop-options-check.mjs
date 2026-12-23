// Opens the drop tool in Chrome, sets every situation at every handicap 0 to 30 and for a tour pro, then the ends
// of each distance and every lie, and compares the page with relief.js.
//
//   node scripts/design/drop-options-check.mjs
//
// It fails if a number, a rule sentence or an address differs from the model, if a tag in a picture is clipped or
// touches another, or if a white tile sits below a phone's first screen. Takes about 30 seconds.

import * as M from "../../site/drop-options/relief.js";
import { pageView } from "../../site/drop-options/view.js";
import { openSite } from "./page-check.mjs";

const site = await openSite();
const { problems } = site;
let states = 0;

// Runs in the page.
function read() {
  const $ = (id) => document.getElementById(id);
  return {
    big: $("answer").querySelector(".tile").textContent, name: $("answer").querySelector("h2").textContent, facts: [...$("answer").querySelectorAll(".facts b")].map((b) => b.textContent),
    rule: $("answer").lastElementChild.textContent, unit: $("answer").querySelector(".unit").textContent,
    rows: [...$("options-table").tBodies[0].rows].map((r) => [r.cells[0].firstChild.data, r.cells[1].textContent, r.cells[2].textContent, r.cells[3].firstChild.data].join("|")),
    tags: [...document.querySelectorAll("#hole .digits")].map((t) => t.textContent), query: location.search.slice(1), faults: window.pageFaults(),
  };
}
function compare(st, got, where) {
  states++;
  const say = (what) => problems.push(`${where}: ${what}`);
  const v = pageView(st), [best, next] = v.rows;
  if (got.name !== best.name || got.big !== best.total_text) say(`shows ${got.name} ${got.big}, the model says ${best.name} ${best.total_text}`);
  const gap = next ? [next.tied ? "Tied" : v.gap.split(" ")[0]] : [];
  const facts = [...gap, String(best.penalty), best.strokes_text].join();
  if (got.facts.join() !== facts) say(`white tiles ${got.facts}, the model says ${facts}`);
  const rule = v.rules.find((r) => r.id === best.id);
  if (got.rule !== `Rule ${rule.rule}. ${rule.text}`) say(`the rule reads "${got.rule}"`);
  if (/estimate/.test(got.unit) === (st.baseline === "tour")) say(`"${got.unit}" is wrong about the estimate`);
  const rows = v.rows.map((r) => [r.name, r.penalty, r.strokes_text, r.total_text].join("|"));
  if (got.rows.join() !== rows.join()) say(`the table reads ${got.rows}, not ${rows}`);
  const tags = v.rows.map((r) => (r.best && !r.tied ? "Drop here" : r.total_text)).sort();
  if ([...got.tags].sort().join() !== tags.join()) say(`the picture reads ${got.tags}, not ${tags}`);
  if (got.query !== M.urlFromState(st)) say(`the address is ${got.query}, not ${M.urlFromState(st)}`);
  got.faults.forEach(say);
}

const links = [];
for (const s of M.SITUATIONS) {
  for (const h of ["tour", ...Array.from({ length: 31 }, (_, i) => i)]) links.push([`s=${s}&h=${h}&e=1`, [320, 390, 820, 1440][links.length % 4]]);
  for (const r of [10, 11, 99, 337, 600]) for (const u of M.UNITS) links.push([`s=${s}&r=${r}&u=${u}&h=26`, [320, 1440][links.length % 2]]);
  for (const o of M.options(s, true)) for (const lie of M.liesFor(o)) for (const d of [10, 100, 250, 600]) links.push([`s=${s}&e=1&${o.id}=${M.LATERAL.includes(o.id) ? lie : `${d}-${lie}`}`, [320, 390, 768, 1440][links.length % 4]]);
}
links.push(["", 1440], ["h=tour&line=200-fairway", 390], ["s=nonsense&r=5&h=abc&line=x", 390]);

const lanes = Array.from({ length: 6 }, (_, k) => links.filter((_, i) => i % 6 === k));
await Promise.all(lanes.map(async (lane) => {
  const page = await site.open("drop-options/", 390);
  const base = page.url().split("?")[0];
  const faults = await page.evaluate(() => window.pageFaults.toString());
  for (const [q, width] of lane) {
    await page.evaluate(() => localStorage.clear());
    await page.setViewport({ width, height: 900 });
    await page.goto(`${base}?${q}`, { waitUntil: "load" });
    await page.waitForSelector("#hole .digits");
    await page.evaluate(`window.pageFaults = ${faults}`);
    compare(M.stateFromUrl(q), await page.evaluate(read), `?${q} at ${width}`);
  }
}));

// The controls: the handicap, the ball's slider, a drop's distance, its lie, the units, the player and E-5.
const page = await site.open("drop-options/", 390);
const st = M.stateFromUrl("");
const check = async (what) => compare(st, await page.evaluate(read), what);
const set = (sel, value, type = "change") => page.$eval(sel, (el, v, t) => { el.value = v; el.dispatchEvent(new Event(t, { bubbles: true })); }, String(value), type);
const low = await page.evaluate(() => Math.max(...[...document.querySelectorAll("#answer .tile, #answer .unit, #answer .facts li")].map((e) => e.getBoundingClientRect().bottom)));
if (low > 844) problems.push(`the white tiles end at ${low}, below a phone's first screen`);
await set("#hcp input", 7); st.baseline = 7; await check("handicap 7");
await set("#ref-range", 200, "input"); st.ref = 200; Object.assign(st.spots, { sd: [450, "tee"], line: [225, "fairway"], lateral: [200, "rough"] }); await check("ball at 200");
await set("#d-line input", 260); st.spots.line = [260, "fairway"]; await check("line drop at 260");
await set("#d-line input", 20); st.spots.line = [200, "fairway"]; await check("line drop nearer than the ball");
await set("#l-lateral", "recovery"); st.spots.lateral[1] = "recovery"; await check("lateral in the trees");
await page.click('#spots summary'); await page.click('[data-unit="m"]'); st.units = "m"; await check("meters");
await page.click('[data-who="tour"]'); st.baseline = "tour"; await check("tour pro");
await page.click("#use-mine"); st.baseline = 7; await check("back to my handicap");
await set("#situation", "lost"); Object.assign(st, { situation: "lost", ref: M.PRESETS.lost.ref, spots: M.presetSpots("lost") }); await check("lost");
await page.click('[data-e5="1"]'); st.e5 = true; await check("E-5 on");

await site.close("drop-options", states);
