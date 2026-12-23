// Sets the fairway page to every handicap from 0 to 30, and a Tour pro, across the distances and every rough,
// and compares it with worth.js. Also checks the tiles in both pictures and what each kind of link opens.
//
//   node scripts/design/fairway-vs-rough-check.mjs        about 20 seconds

import { createWorth, dataIn } from "../../site/fairway-vs-rough/worth.js";
import { openSite, siteText } from "./page-check.mjs";

const model = createWorth(dataIn(siteText("fairway-vs-rough/dashboard.html")));
const ROUGHS = ["light", "moderate", "deep"];
const YARDS = [20, 21, 59, 60, 90, 100, 150, 201, 224, 239, 250];
const BALLS = [20, 129, 250];
const near = (v) => { const t = v.toFixed(0); return t === "-0" ? 0 : Number(t); };

function expected(who, yards, rough, ball) {
  const g = model.golfer(who), exact = model.worth(g, yards, rough), hit = model.greens(g, yards);
  const best = model.best(g, rough);
  return { worth: near(exact), tie: yards - near(exact), tour: String(near(model.worth(model.golfer("tour"), yards, rough))), peak: near(best.worth), playRough: yards - ball > exact, lie: 1 + ROUGHS.indexOf(rough), hit: hit && Object.values(hit).map((v) => `${v.toFixed(0)}%`) };
}

function sweep(jobs) {
  const faults = [];
  const $ = (id) => document.getElementById(id);
  const slide = (id, v) => { const i = $(`${id}-range`); i.value = v; i.dispatchEvent(new Event("input")); };
  const type = (v) => { const i = document.querySelector("#hcp input"); i.value = v; i.dispatchEvent(new Event("change")); };
  for (const { who, yards, rough, ball, want } of jobs) {
    const tour = who === "tour";
    document.querySelector(`#who [data-tour="${tour ? 1 : ""}"]`).click();
    if (!tour) type(who);
    slide("yards", yards); slide("ball-rough", ball);
    document.querySelector(`[data-rough="${rough}"]`).click();
    const say = (what) => faults.push(`${tour ? "Tour pro" : `handicap ${who}`}, ${yards} yards, ${rough}, rough ball ${ball}: ${what}`);
    const same = (name, got, exp) => { if (got !== exp) say(`${name} shows ${got}, the model says ${exp}`); };
    const text = $("answer").textContent;
    same("the red tile", document.querySelector("#answer .tile").textContent, String(Math.abs(want.worth)));
    if ((want.worth < 0) !== text.includes("farther back, a rough ball")) say("the sentence has the wrong ball ahead");
    const facts = [...document.querySelectorAll("#answer .facts b")].map((b) => b.textContent);
    const list = [...(want.hit ? [want.hit[0], want.hit[want.lie]] : []), ...(tour ? [] : [want.tour]), ...((want.hit && !tour) || want.peak === want.worth ? [] : [String(want.peak)])];
    same("the white tiles", facts.join(), list.join());
    if (!tour && who > 20 && !(text.includes("an estimate") && text.includes("stop at a 20 handicap"))) say("no word about the estimate past 20");
    if (rough !== "moderate" && !text.includes("our estimate")) say("no word about the rough being an estimate");
    same("the call", document.querySelector("#verdict h3").textContent, `Play the ${want.playRough ? "rough" : "fairway"} ball`);
    same("the second fairway slider", $("ball-fairway-range").value, String(yards));
    const map = [...document.querySelectorAll("#map .digits")].map((t) => t.textContent);
    if (want.tie >= 1 && map[1] !== `${want.tie} yd`) say(`the map ties at ${map[1]}, the model says ${want.tie}`);
    if (!want.hit && !text.includes("no greens-hit numbers")) say("the answer does not say greens hit are missing");
    if (want.hit) same("greens", [...document.querySelectorAll("#greens b")].map((b) => b.textContent).join(), want.hit.join());
    else if (!$("greens").textContent.includes("no greens-hit numbers")) say("no sentence for the missing greens");
    if (!tour && want.hit && (yards > 223) !== $("greens").textContent.includes("stop at 223")) say("the 223-yard limit is wrong");
    if ($("chart-title").textContent.includes("every distance") && !want.tourAhead) say("a pro is not ahead at every distance");
    for (const f of window.pageFaults()) say(f);
  }
  return faults;
}

const site = await openSite();
const P = "fairway-vs-rough/dashboard.html";
let count = 0;
async function run(width, golfers) {
  const page = await site.open(P, width);
  let k = 0;
  const jobs = golfers.flatMap((who) => {
    const g = model.golfer(who), pro = model.golfer("tour");
    const tourAhead = g.worth.every((v, i) => v < pro.worth[i]);
    return YARDS.flatMap((yards) => ROUGHS.map((rough) => { const ball = BALLS[k++ % 3]; return { who, yards, rough, ball, want: { ...expected(who, yards, rough, ball), tourAhead } }; }));
  });
  count += jobs.length;
  site.problems.push(...(await page.evaluate(sweep, jobs)).map((f) => `${width} wide, ${f}`));
  await page.close();
}
// The three old tabs, then the new keys.
const LINKS = [["", "21", "moderate", ""], ["#breakeven", "21", "moderate", ""], ["#gir", "21", "moderate", "gir"], ["#scramble", "9", "light", ""], ["?h=20&d=160&r=light&b=125", "8", "light", ""], ["?p=tour", "75", "moderate", ""], ["?d=abc&r=bog&h=wood", "21", "moderate", ""]];
async function links() {
  for (const [q, big, rough, open] of LINKS) {
    const page = await site.open(P + q, 390);
    const got = await page.evaluate(() => ({ big: document.querySelector("#answer .tile").textContent, rough: document.querySelector("#rough [aria-pressed=true]").dataset.rough, open: [...document.querySelectorAll("details[open]")].map((d) => d.id).join(), top: Math.round(document.querySelector(location.hash || "main").getBoundingClientRect().top) }));
    if (got.big !== big || got.rough !== rough || got.open !== open || (q.startsWith("#") && Math.abs(got.top) > 90)) site.problems.push(`link "${q}": ${JSON.stringify(got)}`);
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
const all = [...Array.from({ length: 31 }, (_, h) => h), "tour"];
await Promise.all([links(), firstScreen(), run(390, all), run(1440, all), ...[320, 768, 1024].map((w) => run(w, [0, 11, 30, "tour"]))]);
await site.close("fairway page", count);
