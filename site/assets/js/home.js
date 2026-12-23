/*
 * The home page's numbers. homeParts() is pure: scripts/design/home-defaults.mjs calls it in node to
 * write the handicap 15 content into site/index.html, and start() calls it in the browser.
 * Every number comes from a live tool's own model and data file.
 */

import { createBenchmark } from "../../strokes-benchmark/benchmark.js";
import { createGapping } from "../../club-gapping/gapping.js";
import { make as makePutt } from "../../make-putt/makeputt.js";

export const DATA = { bench: "strokes-benchmark/data/benchmark.json", gapping: "club-gapping/data/gapping.json" };
const GOAL_GAP = 5; // the strokes tool opens on the same goal, five better
const PUTT_FT = 8;

const PARTS = {
  off_the_tee: { name: "Off the tee", what: "average drive", unit: "yd", show: (v) => String(Math.round(v)) },
  approach: { name: "Approach", what: "greens hit", show: (v) => `${Math.round(v)}%` },
  around_green: { name: "Around the green", what: "up and down", show: (v) => `${Math.round(v)}%` },
  putting: { name: "Putting", what: "putts a round", show: (v) => v.toFixed(1) },
};
// The model's own words for where a value came from. Anything else is a modeled number.
const isEstimate = (b) => b.basis !== "measured" && b.basis !== "interpolated";
const list = (xs) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);

export function createHome({ bench, gapping }) {
  const B = createBenchmark(bench);
  const G = createGapping(null, gapping); // published 7-iron averages only, so no ball flight model is needed

  function boardRows(h, goal) {
    const strokes = h === 0
      ? B.CATEGORIES.map((category) => ({ category, strokes: null }))
      : B.strokesToTarget({}, h, goal);
    return strokes.map(({ category, strokes: s }) => {
      const stat = B.CATEGORY_STAT[category];
      const now = B.benchmark(stat, h);
      const then = B.benchmark(stat, goal);
      const p = PARTS[category];
      return { id: category, name: p.name, what: p.what, unit: p.unit ?? "", now: p.show(now.value), goal: p.show(then.value), strokes: s === null ? null : s.toFixed(1), estimate: isEstimate(now) || isEstimate(then) };
    });
  }

  function boardNote(h, rows) {
    if (h === 0) return "Averages from Shot Scope. They stop at a 0 handicap, so there is no lower goal to compare.";
    const est = rows.filter((r) => r.estimate).map((r) => r.what);
    const more = !est.length ? "" : est.length === rows.length ? ` At ${h}, the averages are estimates too.` : ` So ${est.length > 1 ? "are the averages" : "is the average"} for ${list(est)}.`;
    return `Averages from Shot Scope. The strokes are an estimate.${more}`;
  }

  function averages(h) {
    const est = (b) => (isEstimate(b) ? ", an estimate" : "");
    const iron = G.carryByHandicap("7i", h, "men");
    const greens = B.benchmark("gir_pct", h);
    const drive = B.benchmark("driver_yd", h);
    const putt = makePutt(PUTT_FT, h);
    const tour = `Tour pros make ${Math.round(putt.tour_pct)}%.`;
    return [
      { id: "iron", value: String(Math.round(iron.yd)), text: `yards with a 7-iron${est(iron)}` },
      { id: "greens", value: B.perRound(greens.value).toFixed(1), text: `greens hit in 18 holes${est(greens)}` },
      putt.hcp_pct === null
        ? { id: "putt", value: "No data", text: `on ${PUTT_FT}-foot putts for a ${h} handicap. ${tour}` }
        : { id: "putt", value: `${Math.round(putt.hcp_pct)}%`, text: `of ${PUTT_FT}-foot putts made, an estimate. ${tour}` },
      { id: "drive", value: String(Math.round(drive.value)), text: `yards off the tee${est(drive)}` },
    ];
  }

  return function homeParts(h) {
    const goal = Math.max(0, h - GOAL_GAP);
    const rows = boardRows(h, goal);
    return {
      h, goal, rows,
      note: boardNote(h, rows),
      averages: averages(h),
      holeHref: `strokes-benchmark/?h=${h}${h ? `&t=${goal}` : ""}`,
      spoken: h ? `Handicap ${h}. ${rows[0].name} costs the most, ${rows[0].strokes} strokes a round.` : "Handicap 0.",
    };
  };
}

// ---------------------------------------------------------------- HTML, shared by node and the browser

export function boardHtml(v) {
  const vs = v.h > 0;
  const head = `<tr><th scope="col">Per round</th><th scope="col">You, ${v.h}</th>${vs ? `<th scope="col">Goal, ${v.goal}</th><th scope="col">Strokes</th>` : ""}</tr>`;
  // The unit sits beside the number on a wide screen and in the row label on a phone. dd.css shows one.
  const cell = (r, x) => `<td>${x}${r.unit ? `<span class="unit"> ${r.unit}</span>` : ""}</td>`;
  const what = (r) => r.what + (r.unit ? `<span class="unit-label">, ${r.unit}</span>` : "");
  const body = v.rows.map((r, i) =>
    `<tr${vs && i === 0 ? ' class="is-on"' : ""}><th scope="row">${r.name}<small>${what(r)}</small></th>${cell(r, r.now)}${vs ? `${cell(r, r.goal)}<td class="is-key">${r.strokes}</td>` : ""}</tr>`).join("\n            ");
  return `<caption class="sr-only">Average stats a round, and the strokes between you and your goal</caption>
          <thead>${head}</thead>
          <tbody>
            ${body}
          </tbody>`;
}

export function averagesHtml(v) {
  return v.averages.map((a) => `<li><div class="tile${/^[A-Z]/.test(a.value) ? " is-words" : ""}">${a.value}</div><p>${a.text}</p></li>`).join("\n        ");
}

// ---------------------------------------------------------------- browser

export async function start({ handicap, flip }) {
  const load = (p) => fetch(p).then((r) => { if (!r.ok) throw new Error(`${p}: ${r.status}`); return r.json(); });
  const [bench, gapping] = await Promise.all([load(DATA.bench), load(DATA.gapping)]);
  const homeParts = createHome({ bench, gapping });
  const $ = (id) => document.getElementById(id);
  let first = true;

  // Replaces the HTML, then flips the tiles whose text is new in their place.
  const paint = (el, html, tiles) => {
    const before = [...el.querySelectorAll(tiles)].map((t) => t.textContent);
    el.innerHTML = html;
    if (!first) el.querySelectorAll(tiles).forEach((t, i) => { if (before[i] !== t.textContent) flip(t); });
  };

  handicap($("hcp"), {
    onChange(h) {
      const v = homeParts(h);
      paint($("board"), boardHtml(v), "tbody th, tbody td");
      paint($("averages"), averagesHtml(v), ".tile");
      $("avg-h").textContent = v.h;
      $("board-note").textContent = v.note;
      $("hole-link").href = v.holeHref;
      if (!first) $("spoken").textContent = v.spoken;
      first = false;
    },
  });
}
