// Shared logic for the three mockups: one handicap, remembered, feeding every number on the page.
import { createBenchmark } from "./benchmark.js";
import { BENCH, LIVE } from "./data.js";
const B = createBenchmark(BENCH);
export const NAME = { off_the_tee: "Off the tee", approach: "Approach", around_green: "Around the green", putting: "Putting" };
const STAT = { off_the_tee: ["driver_yd", v => Math.round(v) + " yd", "average drive"], approach: ["gir_pct", v => Math.round(v) + "%", "greens hit"], around_green: ["up_down_pct", v => Math.round(v) + "%", "up and down"], putting: ["putts", v => v.toFixed(1), "putts a round"] };
export const ORDER = ["off_the_tee", "approach", "around_green", "putting"];
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const HMAX = 30, st = { h: clamp(+(store.get("dd-hcp") ?? 15), 0, HMAX), gap: 5, stats: {} };
const subs = [];
export const HOLE_YD = 400;

export function view() {
  const h = st.h, t = Math.max(0, h - st.gap), live = LIVE[h];
  // A 0 handicap has no lower goal in this data, so it shows its stats with no strokes.
  const raw = h === 0 ? ORDER.map(c => ({ category: c, strokes: 0, value: st.stats[STAT[c][0]] ?? B.benchmark(STAT[c][0], 0).value })) : B.strokesToTarget(st.stats, h, t);
  const rows = raw.map(r => {
    const [stat, fmt, what] = STAT[r.category];
    return { id: r.category, name: NAME[r.category], strokes: r.strokes, now: fmt(r.value), goal: fmt(B.benchmark(stat, t).value), what };
  });
  const total = rows.reduce((a, r) => a + r.strokes, 0);
  const gir = B.benchmark("gir_pct", h).value, drive = Math.round(B.benchmark("driver_yd", h).value);
  return { h, t, scratch: h === 0, live, rows, top: rows[0], total, byId: Object.fromEntries(rows.map(r => [r.id, r])), greens: gir * 0.18, gir, drive, left: HOLE_YD - drive, own: Object.keys(st.stats).length > 0 };
}
export function onChange(fn) { subs.push(fn); fn(view()); }
function fire() { const v = view(); paint(v); subs.forEach(f => f(v)); }
export function setH(h) { st.h = clamp(h, 0, HMAX); store.set("dd-hcp", st.h); fire(); }
export function setT(t) { if (st.h) st.gap = clamp(st.h - t, 1, st.h); fire(); }

const one = n => n.toFixed(1);
const OWN = Object.fromEntries(ORDER.map(c => [c, STAT[c][0]]));
const TIP = {
  off_the_tee: v => `${v.own ? "Your average drive goes" : `A ${v.h} handicap's average drive goes`} ${v.now}. A ${v.t} handicap's goes ${v.goal}.`,
  approach: v => `${v.own ? "You hit" : `A ${v.h} handicap hits`} ${v.now} of greens. A ${v.t} handicap hits ${v.goal}, about ${((parseInt(v.goal) - parseInt(v.now)) * .18).toFixed(1)} more a round.`,
  around_green: v => `${v.own ? "You get" : `A ${v.h} handicap gets`} up and down ${v.now} of the time. A ${v.t} handicap does it ${v.goal}.`,
  putting: v => `${v.own ? "You take" : `A ${v.h} handicap takes`} ${v.now} putts a round. A ${v.t} handicap takes ${v.goal}.`,
};
function paint(v) {
  const map = {
    h: v.h, t: v.t, top: v.scratch ? "You are a scratch golfer" : v.top.name, topS: one(v.top.strokes), total: one(v.total), drive: v.drive, left: v.left, gir: Math.round(v.gir) + "%",
    greens: one(v.greens), seven: v.live.seven, putt: v.live.putt + "%", puttTour: v.live.puttTour + "%", ace: v.live.ace.toLocaleString("en-US"),
    topLine: v.scratch ? "The published averages stop at 0, so there is no lower goal to compare." : `of the ${one(v.total)} strokes a round between you and a ${v.t} handicap.`,
    above: v.h > 20 ? "Above a 20 handicap there is less published data, so these are estimates." : "",
    tip: v.scratch ? "The map shows what a 0 handicap averages in each part of the game." : v.own && v.top.strokes === 0 ? "Your stats already match that level." : TIP[v.top.id]({ ...v.top, t: v.t, h: v.h, own: v.own && v.top.id in OWN && OWN[v.top.id] in st.stats }),
    basis: v.own ? "Based on the stats you typed, and averages for the rest." : `Based on averages for a ${v.h} handicap.`,
  };
  document.body.toggleAttribute("data-scratch", v.scratch);
  document.querySelectorAll("[data-v]").forEach(e => { const x = String(map[e.dataset.v]); if (e.textContent !== x) e.textContent = x; });
  document.querySelectorAll("input[data-num]").forEach(e => { e.value = v[e.dataset.num]; });
  document.querySelectorAll("input[data-h]").forEach(e => { e.value = v.h; e.style?.setProperty("--p", v.h / HMAX * 100 + "%"); });
}
document.addEventListener("input", e => {
  if (e.target.matches("input[data-h]")) setH(+e.target.value);
  if (e.target.matches("input[data-stat]")) {
    const [lo, hi] = B.STAT_RANGE[e.target.dataset.stat], x = parseFloat(e.target.value);
    if (x >= lo && x <= hi) st.stats[e.target.dataset.stat] = x; else delete st.stats[e.target.dataset.stat];
    fire();
  }
});
document.addEventListener("change", e => { const k = e.target.dataset?.num; if (!k) return; const x = Math.round(parseFloat(e.target.value)); if (Number.isFinite(x)) k === "h" ? setH(x) : setT(x); paint(view()); });
document.addEventListener("focusin", e => { if (e.target.dataset?.num) e.target.select(); });
document.addEventListener("click", e => {
  const b = e.target.closest("[data-step]"); if (b) { const [k, d] = b.dataset.step.split(":"), v = view(); k === "h" ? setH(v.h + +d) : setT(v.t + +d); }
  const c = e.target.closest("[data-copy]"); if (c) { const was = c.textContent; navigator.clipboard?.writeText(c.dataset.copy).then(() => { c.textContent = "Copied"; setTimeout(() => c.textContent = was, 1400); }, () => {}); }
});

// ---------- shared copy ----------
export const TOOLS = [
  ["Before the round", [["Which tees should I play?", "Tee picker"], ["How many shots do I get here?", "Course handicap"], ["How far will it carry in the cold?", "Weather carry"], ["How far do I hit each club?", "Club gapping"]]],
  ["On the tee", [["How far do I need to drive it?", "Tee shot calculator"], ["How high should I tee it?", "Tee height lab"], ["How many yards is 1 mph worth?", "Swing speed"], ["Is the fairway worth less distance?", "Fairway vs. rough"]]],
  ["Into the green", [["Where should I aim?", "Aim sandbox"], ["How much more club uphill?", "Uphill yardage"], ["Where do I drop?", "Drop options"], ["What are my odds of an ace?", "Hole-in-one odds"]]],
  ["On the green", [["What putts should I make?", "Make-putt odds"], ["How hard should I hit it?", "Putting speed lab"], ["Why do I miss left or right?", "Start-line lab"]]],
  ["At the range", [["Why does my ball curve?", "Ball flight lab"], ["Are range balls shorter?", "Range ball converter"], ["Is my strike any good?", "Smash factor"], ["How should I practice?", "Session shuffler"], ["What is a good tempo?", "Tempo trainer"]]],
];
export const RESEARCH = [
  ["The fairway is worth 23 yards to a 10 handicap", "That is from 150 yards out. For a tour pro it is worth 75."],
  ["A 10 handicap needs 230 yards off the tee", "On a 360-yard par 4, that keeps them within a tenth of a stroke of their average score."],
  ["Two of three pins at Augusta's 12th are safe to attack", "Aim away from the back-right Sunday pin. The page has aim points for each handicap."],
  ["The clubface sets most of the start line", "A ball flight model, checked against TrackMan averages, shows how much."],
];
export const PIPE = [["Source log", "We write down a source for every number we use. There are 21 logs."], ["Python model", "We build and test each tool in Python first. The repo has 965 tests."], ["Browser version", "We rewrite the model in JavaScript so it runs on your phone."], ["Parity check", "19 test suites compare the two versions and fail if the answers differ."]];
export const TOOLS_HTML = TOOLS.map(([g, xs]) => `<section><h3>${g}</h3><ul>${xs.map(([q, n]) => `<li><a href="#tool"><b>${q}</b><span>${n}</span></a></li>`).join("")}</ul></section>`).join("");
export const DETAILS = `
<details><summary>Use my own stats</summary><div class="stats">
<label>Greens hit, %<input id="s1" data-stat="gir_pct" inputmode="decimal" placeholder="Average"></label>
<label>Putts a round<input id="s2" data-stat="putts" inputmode="decimal" placeholder="Average"></label>
<label>Up and down, %<input id="s3" data-stat="up_down_pct" inputmode="decimal" placeholder="Average"></label>
<label>Average drive, yd<input id="s4" data-stat="driver_yd" inputmode="decimal" placeholder="Average"></label></div>
<p>Leave a box empty to use the average for your handicap.</p></details>
<details><summary>Where the numbers come from</summary>
<p>The averages are from Shot Scope. The split of strokes between the four parts of the game is from Arccos. Golf Monthly published both. We count one handicap stroke as one stroke a round, and draw straight lines between the published handicaps.</p>
<p>The strokes are an estimate. Penalties are left out, and the published data does not cover women.</p>
<p><a href="https://www.golfmonthly.com/features/scratch-vs-10-vs-20-handicap-how-the-stats-compare">Shot Scope averages</a> · <a href="https://www.golfmonthly.com/features/12-handicap-vs-scratch-how-do-the-stats-compare">Arccos split</a> · <a href="https://github.com/rathor21/dogleg-data">Code and tests</a></p></details>`;
export const CITE = "Dogleg Data, \"Where do you lose your strokes?\", doglegdata.com/strokes-benchmark";
export const SHARE = `<div class="share"><button data-copy="https://doglegdata.com/strokes-benchmark/">Copy link</button><button data-copy='${CITE.replace(/'/g, "&#39;")}'>Copy citation</button></div>`;

for (const [sel, html] of [["#tools", TOOLS_HTML], ["#details", DETAILS], ["#share", SHARE],
  ["#research", RESEARCH.map(([a, b]) => `<li><a href="#home"><b>${a}</b><span>${b}</span></a></li>`).join("")],
  ["#pipe", PIPE.map(([a, b]) => `<li><b>${a}</b><span>${b}</span></li>`).join("")]]) { const e = document.querySelector(sel); if (e) e.innerHTML = html; }

function route() { const t = location.hash === "#tool"; document.body.dataset.page = t ? "tool" : "home"; scrollTo(0, 0); dispatchEvent(new Event("resize")); }
addEventListener("hashchange", route); route();
paint(view());
