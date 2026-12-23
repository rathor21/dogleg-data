/*
 * The drop page: reads the address and the controls, then puts the words from words.js on screen.
 * relief.js is the model. index.html holds the default answer until this runs.
 *
 * Address keys: s situation, e=1 Local Rule E-5, h handicap or "tour", u yd or m, r the ball to the hole in yards,
 * then one key per drop (sd, line, lateral, line_in, lateral_in, line_out, e5) as distance-lie, or the lie alone.
 */

import { flip, getHcp, handicap, slider, stepper } from "../assets/js/dd.js";
import { drawAreas, drawDrop } from "../assets/js/pictures/drop.js";
import { DIST_YD, LATERAL, ON_LINE, PRESETS, liesFor, mToYd, options, presetSpots, stateFromUrl, urlFromState, ydToM } from "./relief.js";
import { CHIPS } from "./view.js";
import { DISTANCE_NAME, LIE_NAMES, words } from "./words.js";

const $ = (id) => document.getElementById(id);
const [MIN, MAX] = DIST_YD;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

const st = stateFromUrl(location.search);
if (st.baseline !== "tour") st.baseline = getHcp();

// How far each drop sits behind the ball, so the drops follow when the ball moves.
let behind = {};
const measure = () => { behind = Object.fromEntries(Object.entries(st.spots).map(([id, [yd]]) => [id, yd - st.ref])); };
measure();

const metric = () => st.units === "m";
const shown = (yd) => (metric() ? ydToM(yd) : yd);
const typed = (v) => (metric() ? mToYd(v) : v);
const lowest = (id) => (ON_LINE.includes(id) ? st.ref : MIN);

let hole, areas, steps = {}, built = "";

function moveBall(yd) {
  st.ref = clamp(yd, MIN, MAX);
  for (const [id, s] of Object.entries(st.spots)) s[0] = clamp(st.ref + behind[id], lowest(id), MAX);
  render();
}

// ---------------------------------------------------------------- the fold with each drop's distance and lie

function buildDrops() {
  const key = `${st.situation}|${st.units}`;
  if (key === built) return;
  built = key;
  steps = {};
  $("spots-unit").textContent = metric() ? "meters" : "yards";
  $("drops").innerHTML = options(st.situation, true).map((o) => {
    const lies = liesFor(o);
    const beside = LATERAL.includes(o.id);
    return `<li><div><b>${o.name}</b><small>${beside ? "Same distance as the ball" : ON_LINE.includes(o.id) ? "Never nearer the hole than the ball" : "Where you hit the last shot"}</small></div>` +
      (beside ? `<span class="spot" id="d-${o.id}"></span>` : `<div class="step is-wide" id="d-${o.id}"></div>`) +
      (lies.length > 1 ? `<div class="field"><select id="l-${o.id}" data-lie="${o.id}" aria-label="${o.name}, lie">${lies.map((l) => `<option value="${l}">${LIE_NAMES[l]}</option>`).join("")}</select></div>` : `<span class="spot">${LIE_NAMES[lies[0]]}</span>`) + "</li>";
  }).join("");
  for (const o of options(st.situation, true)) {
    if (LATERAL.includes(o.id)) continue;
    steps[o.id] = stepper($(`d-${o.id}`), {
      value: shown(st.spots[o.id][0]), min: shown(lowest(o.id)), max: shown(MAX), label: `${o.name} distance in ${metric() ? "meters" : "yards"}`,
      onChange(v) { st.spots[o.id][0] = clamp(typed(v), lowest(o.id), MAX); measure(); render(); },
    });
  }
  $("ref-exact").replaceChildren();
  steps.ref = stepper($("ref-exact"), { value: shown(st.ref), min: shown(MIN), max: shown(MAX), label: `Ball to the hole in ${metric() ? "meters" : "yards"}`, onChange: (v) => moveBall(typed(v)) });
}
$("drops").addEventListener("change", (e) => {
  const id = e.target.dataset.lie;
  if (!id) return;
  st.spots[id][1] = e.target.value;
  render();
});

// ---------------------------------------------------------------- the page

const ball = slider($("ref"), { name: "Ball to the hole", value: st.ref, min: MIN, max: MAX, step: 5, text: (yd) => ({ value: `${shown(yd)} ${metric() ? "m" : "yd"}`, say: `${shown(yd)} ${metric() ? "meters" : "yards"}` }), onChange: moveBall });

function render() {
  const w = words(st);
  const before = $("answer").querySelector(".tile")?.textContent;
  $("answer").innerHTML = w.answer();
  const tile = $("answer").querySelector(".tile");
  if (hole && tile.textContent !== before) flip(tile);
  $("options-lead").textContent = w.options;
  $("options-table").innerHTML = w.table();
  $("options-note").textContent = w.optionsNote;
  $("rules-lead").textContent = `${w.place}. Each option in one line, with its Rule number.`;
  $("rules-list").innerHTML = w.rules();
  $("areas-lead").textContent = w.areas;
  if (hole) { hole(w.picture()); areas(w.diagram); } else {
    hole = drawDrop($("hole"), w.picture());
    areas = drawAreas($("areas"), w.diagram);
  }

  const tour = st.baseline === "tour";
  $("situation").value = st.situation;
  $("mine").hidden = tour;
  $("pro").hidden = !tour;
  $("e5").hidden = st.situation !== "lost";
  for (const b of $("e5").querySelectorAll("button")) b.setAttribute("aria-pressed", String((b.dataset.e5 === "1") === st.e5));
  for (const b of $("units").children) b.setAttribute("aria-pressed", String(b.dataset.unit === st.units));
  for (const b of $("who").children) b.setAttribute("aria-pressed", String((b.dataset.who === "tour") === tour));
  $("ref").querySelector("label").firstChild.data = `${DISTANCE_NAME[st.situation]} `;
  ball.set(st.ref);
  buildDrops();
  steps.ref.setRange(shown(MIN), shown(MAX), shown(st.ref));
  for (const [id, [yd, lie]] of Object.entries(st.spots)) {
    if (LATERAL.includes(id)) $(`d-${id}`).textContent = w.dist(yd);
    else steps[id].setRange(shown(lowest(id)), shown(MAX), shown(yd));
    if ($(`l-${id}`)) $(`l-${id}`).value = lie;
  }
  history.replaceState(history.state, "", `?${urlFromState(st)}${location.hash}`);
}

$("situation").innerHTML = Object.entries(CHIPS).map(([k, name]) => `<option value="${k}">${name}</option>`).join("");
$("situation").addEventListener("change", (e) => {
  st.situation = e.target.value;
  st.ref = PRESETS[st.situation].ref;
  st.spots = presetSpots(st.situation);
  measure();
  render();
});
$("e5").addEventListener("click", (e) => { const b = e.target.closest("[data-e5]"); if (b) { st.e5 = b.dataset.e5 === "1"; render(); } });
$("units").addEventListener("click", (e) => { const b = e.target.closest("[data-unit]"); if (b) { st.units = b.dataset.unit; render(); } });

const mine = handicap($("hcp"), { onChange(h) { if (st.baseline !== "tour") st.baseline = h; render(); } });
const useMine = () => { st.baseline = mine.value; render(); };
$("use-mine").addEventListener("click", () => { useMine(); $("hcp").querySelector("input").focus(); });
$("who").addEventListener("click", (e) => {
  const b = e.target.closest("[data-who]");
  if (!b) return;
  if (b.dataset.who === "me") return useMine();
  st.baseline = "tour";
  render();
});
