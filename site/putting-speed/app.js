/*
 * The putting speed page: reads the address and the controls, then puts the words from words.js on screen.
 * putt.js is the model. index.html holds the default answer until this runs.
 *
 * Address keys: s stimp in feet, d length in feet, p slope in percent with + uphill, r inches past the hole,
 * o mm off center, m=1 meters. Speeds are mph with feet and m/s with meters, and mph=1 or mph=0 says otherwise.
 * A key at its default is left out.
 */

import { flip, numberField, slider } from "../assets/js/dd.js";
import { drawRoll } from "../assets/js/pictures/roll.js";
import { FT, IN } from "./putt.js";
import { MINUS, RANGES, distText, fmt, slopeWords, trim } from "./view.js";
import { readState, words, writeState } from "./words.js";

const $ = (id) => document.getElementById(id);
const st = readState(location.search.slice(1));
const round = (x) => Number(x.toFixed(6));
const same = (x) => x;

// How each input reads in the reader's unit. The state keeps feet and inches, so a value never drifts.
const length = (k, perMeter) => ({ to: (x) => (st.m ? round(x / perMeter) : x), from: (x) => (st.m ? round(x * perMeter) : x) });
const INPUTS = {
  s: { name: "Green speed", step: 0.5, to: same, from: same, text: (x) => ({ value: trim(x, 2), note: "stimp" }) },
  d: { name: "Putt length", ...length("d", FT), step: () => (st.m ? 0.1 : 1), text: (x) => (st.m ? { value: `${fmt(x, 2)} m`, say: `${fmt(x, 2)} meters` } : { value: `${trim(x, 2)} ft`, say: `${trim(x, 2)} feet` }) },
  p: { name: "Slope", step: 0.5, to: same, from: same, text: (x) => { const t = slopeWords(x); return { value: t[0].toUpperCase() + t.slice(1) }; } },
  r: { name: "Past the hole", ...length("r", IN), step: () => (st.m ? 0.05 : 1), text: (x) => (st.m ? { value: `${fmt(x, 2)} m`, say: `${fmt(x, 2)} meters` } : { value: distText(x * IN, false), say: `${trim(x, 1)} inches` }) },
};
const LIMITS = { d: [0.3, 18.29], r: [0, 2.44] }; // in meters
const limits = (k) => (st.m && LIMITS[k]) || RANGES[k];
const step = (k) => { const by = INPUTS[k].step; return typeof by === "function" ? by() : by; };
function put(k, x) {
  const [lo, hi] = RANGES[k];
  st[k] = Math.min(hi, Math.max(lo, (INPUTS[k]?.to ?? same)(x))) + 0;
}

const dials = {}, boxes = {};
for (const [k, input] of Object.entries(INPUTS)) {
  const [min, max] = limits(k);
  dials[k] = slider($(`dial-${k}`), { name: input.name, value: input.from(st[k]), min, max, step: step(k), text: input.text, onChange: (x) => { put(k, x); render(); } });
}
for (const k of ["s", "d", "p", "r", "o"]) {
  const [min, max] = limits(k);
  boxes[k] = numberField($(`${k}-in`), { min, max, onChange: (x) => { if (x !== null) { put(k, x); render(); } } });
  $(`${k}-in`).addEventListener("blur", () => fill(k));
}
const typed = (k) => ({ s: trim(st.s, 2), d: st.m ? fmt(st.d * FT, 2) : trim(st.d, 2), p: trim(st.p, 1), r: st.m ? fmt(st.r * IN, 2) : trim(st.r, 1), o: trim(st.o, 1) })[k].replace(MINUS, "-");
function fill(k) {
  if (document.activeElement !== $(`${k}-in`)) boxes[k].set(typed(k));
}

let draw;
function html(id, text) { $(id).innerHTML = text; }
function render() {
  const w = words(st);
  const before = $("answer").querySelector(".tile")?.textContent;
  html("answer", w.answer());
  const tile = $("answer").querySelector(".tile");
  if (draw && tile.textContent !== before) flip(tile);
  html("ladder-table", w.ladder());
  $("ladder-wrap").hidden = !w.ok;
  $("ladder-lead").textContent = w.ladderLead;
  $("ladder-limit").textContent = w.ladderLimit;
  $("greens-lead").textContent = w.greensLead;
  html("greens-list", w.greens());
  $("slope-lead").textContent = w.slopeLead;
  html("slope-table", w.slope());
  html("no-stop", w.noStop);
  html("claims-list", w.claims());
  html("drill-steps", w.drill());
  if (draw) draw(w.picture());
  else draw = drawRoll($("roll"), w.picture());
  for (const [k, input] of Object.entries(INPUTS)) dials[k].set(input.from(st[k]));
  for (const k of Object.keys(boxes)) fill(k);
  $("d-unit").textContent = st.m ? "m" : "ft";
  $("r-unit").textContent = st.m ? "m" : "in";
  for (const b of $("dist-units").children) b.setAttribute("aria-pressed", String((b.dataset.unit === "m") === st.m));
  for (const b of $("speed-units").children) b.setAttribute("aria-pressed", String((b.dataset.unit === "mph") === st.mph));
  const q = writeState(st);
  history.replaceState(history.state, "", `${location.pathname}${q ? `?${q}` : ""}${location.hash}`);
}

for (const b of $("speed-units").children) b.addEventListener("click", () => { st.mph = b.dataset.unit === "mph"; render(); });
for (const b of $("dist-units").children) {
  b.addEventListener("click", () => {
    const follows = st.mph === !st.m; // the speeds change with the lengths until the reader picks their unit
    st.m = b.dataset.unit === "m";
    if (follows) st.mph = !st.m;
    for (const k of ["d", "r"]) {
      dials[k].setRange(...limits(k), step(k), INPUTS[k].from(st[k]));
      boxes[k].setRange(...limits(k));
    }
    render();
  });
}
render();
