/*
 * The uphill page: reads the address and the controls, then puts the words from words.js on screen.
 * elevation.js is the model, on the ball flight model in ../ball-flight/flight.js. index.html holds the
 * 150-yard, 30 ft up answer until this runs. The address keys d, h, p and m are in view.js.
 */

import { loadModel } from "../ball-flight/flight.js";
import { flip, slider, stepper } from "../assets/js/dd.js";
import { drawSlope } from "../assets/js/pictures/slope.js";
import { FT_PER_YD, YD, createElevation, roundHalfUp } from "./elevation.js";
import { parseQuery, toQuery, toYd } from "./view.js";
import { PLAYER_NAMES, heightWords, limits, words } from "./words.js";

const $ = (id) => document.getElementById(id);
let E, state, picture, distance, height;

function put(id, html) {
  const el = $(id);
  const before = el.querySelector(".tile")?.textContent;
  if (el.innerHTML !== html) el.innerHTML = html;
  const tile = el.querySelector(".tile");
  if (picture && tile && tile.textContent !== before) flip(tile);
}

function render() {
  const w = words(E, state);
  put("answer", w.answer());
  put("thumbs-table", w.thumbs());
  put("club-table", w.table());
  put("coach-steps", w.coach());
  $("picture-note").textContent = w.pictureNote;
  $("sight").textContent = w.sight;
  $("thumbs-note").textContent = w.thumbsNote;
  $("table-title").textContent = w.tableTitle;
  if (picture) picture(w.picture()); else picture = drawSlope($("slope"), w.picture());
  $("distance-unit").textContent = state.m ? "in meters" : "in yards";
  for (const b of $("player").children) b.setAttribute("aria-pressed", String(b.dataset.p === state.p));
  for (const b of $("units").children) b.setAttribute("aria-pressed", String((b.dataset.unit === "m") === state.m));
  history.replaceState(history.state, "", `?${toQuery(state)}${location.hash}`);
}

function controls() {
  const { d, h } = limits(state.m);
  $("distance").innerHTML = "";
  distance = stepper($("distance"), { value: state.d, min: d[0], max: d[1], step: 5, label: "Distance to the pin", onChange(v) { state.d = v; render(); } });
  height = slider($("height"), { name: "Green sits", value: state.h, min: h[0], max: h[1], step: 1, text: (v) => ({ value: heightWords(v, state.m) }), onChange(v) { state.h = v + 0; render(); } });
}
function setUnits(metric) {
  if (metric === state.m) return;
  const yd = toYd(state), { d, h } = limits(metric);
  const cut = (v, [lo, hi]) => Math.min(hi, Math.max(lo, roundHalfUp(v) + 0));
  state = { ...state, m: metric, d: cut(metric ? yd.d * YD : yd.d, d), h: cut(metric ? yd.h * YD : yd.h * FT_PER_YD, h) };
  controls();
  render();
}

try {
  const [model, launch] = await Promise.all([loadModel(), fetch(new URL("data/launch.json", import.meta.url)).then((r) => {
    if (!r.ok) throw new Error(`launch.json: HTTP ${r.status}`);
    return r.json();
  })]);
  E = createElevation(model, launch);
  state = parseQuery(location.search);
  $("player").innerHTML = Object.entries(PLAYER_NAMES).map(([p, name]) => `<button type="button" data-p="${p}">${name.replace("Average amateur", "Amateur")}</button>`).join("");
  for (const b of $("player").children) b.addEventListener("click", () => { state.p = b.dataset.p; render(); });
  for (const b of $("units").children) b.addEventListener("click", () => setUnits(b.dataset.unit === "m"));
  controls();
  render();
} catch (error) {
  $("app-error").hidden = false;
  throw error;
}
