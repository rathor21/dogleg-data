/*
 * The hole-in-one page: reads the address and the controls, then puts the words from words.js on screen.
 * ace.js is the model. index.html holds the 150-yard, 15 handicap answer until this runs. The address keys
 * y, h, s, n and m are in view.js. y is in yards. A bare address opens with 60 par 3s a year.
 */

import { flip, handicap, slider } from "../assets/js/dd.js";
import { drawLines } from "../assets/js/pictures/lines.js";
import { drawScatter } from "../assets/js/pictures/scatter.js";
import { drawCatch } from "./catch.js";
import { parseQuery, toQuery } from "./view.js";
import { LIMITS, START_PAR3S, words } from "./words.js";

const $ = (id) => document.getElementById(id);
const dials = {};
let state, chart, zone, drawn = false;
const pictures = {};

function put(id, html) {
  const el = $(id);
  const before = el.querySelector(".tile")?.textContent;
  if (el.innerHTML !== html) el.innerHTML = html;
  const tile = el.querySelector(".tile");
  if (drawn && tile && tile.textContent !== before) flip(tile);
}

function render() {
  const w = words(state);
  put("answer", w.answer());
  put("ladder-table", w.ladder());
  put("coach-steps", w.coach());
  for (const [id, text] of Object.entries({ "picture-note": w.pictureNote, "pattern-text": w.patternText, "catch-text": w.catchText, "chart-title": w.chartTitle, "chart-note": w.chartNote, "ladder-note": w.ladderNote, "tighter-text": w.tighter })) $(id).textContent = text;
  const scatter = w.picture();
  for (const id of ["scatter", "rings"]) {
    $(id).hidden = !scatter;
    if (!scatter) continue;
    if (pictures[id]) pictures[id](scatter); else pictures[id] = drawScatter($(id), scatter);
  }
  const hole = { alt: "The hole from above, and the ground behind it where a rolling ball would have dropped in", stimp: state.s, metric: state.m };
  if (drawn) { chart(w.chart()); zone(hole); } else {
    chart = drawLines($("odds-chart"), w.chart());
    zone = drawCatch($("catch"), hole);
  }
  drawn = true;
  dials.y.set(state.y);
  dials.s.set(state.s);
  dials.n.set(state.n ?? 0);
  for (const b of $("units").children) b.setAttribute("aria-pressed", String((b.dataset.unit === "m") === state.m));
  history.replaceState(history.state, "", `?${toQuery(state)}${location.hash}`);
}
const set = (patch) => { Object.assign(state, patch); render(); };

try {
  state = parseQuery(location.search.slice(1));
  if (!location.search) state.n = START_PAR3S;
  const dial = (key, id, name, step, change = (v) => set({ [key]: v })) => {
    dials[key] = slider($(id), { name, value: state[key] ?? 0, min: LIMITS[key][0], max: LIMITS[key][1], step, text: (v) => words(state).text[key](v), onChange: change });
  };
  dial("y", "length", "Hole length", 5);
  dial("n", "par3s", "Par 3s a year", 4, (v) => set({ n: v || null }));
  dial("s", "speed", "Green speed", 1);
  for (const b of $("units").children) b.addEventListener("click", () => set({ m: b.dataset.unit === "m" }));
  handicap($("hcp"), { onChange: (h) => set({ h }) });
} catch (error) {
  $("app-error").hidden = false;
  throw error;
}
