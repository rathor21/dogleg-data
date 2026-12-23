/*
 * The fairway page: reads the address and the controls, then puts the words from view.js on screen.
 * worth.js is the model. dashboard.html holds the answer for the first settings until this runs.
 */

import { flip, handicap, slider } from "../assets/js/dd.js";
import { drawLines } from "../assets/js/pictures/lines.js";
import { drawStrip } from "../assets/js/pictures/strip.js";
import { createWorth } from "./worth.js";
import { ROUGHS, YARDS, createView, parseQuery, toQuery } from "./view.js";

const $ = (id) => document.getElementById(id);
const view = createView(createWorth(JSON.parse($("dashboard-data").textContent)));
const state = parseQuery(location.search, location.hash);
const pictures = {};

function put(id, html) {
  const el = $(id);
  const before = el.querySelector(".tile")?.textContent;
  if (el.innerHTML !== html) el.innerHTML = html;
  const tile = el.querySelector(".tile");
  if (pictures.map && tile && tile.textContent !== before) flip(tile);
}
function draw(id, how, data) {
  if (pictures[id]) pictures[id](data);
  else pictures[id] = how($(id), data);
}

function render() {
  const v = view(state);
  put("answer", v.answer());
  put("verdict", v.scramble());
  put("greens", v.greens());
  put("greens-table", v.greensTable());
  put("table", v.table());
  $("greens-title").textContent = v.greensTitle;
  $("chart-title").textContent = v.chartTitle;
  draw("map", drawStrip, v.picture());
  draw("balls", drawStrip, v.scramblePicture());
  draw("greens-chart", drawLines, v.greensChart());
  draw("chart", drawLines, v.chart());
  yards.set(state.yards);
  fairwayBall.set(state.yards);
  for (const b of $("rough").children) b.setAttribute("aria-pressed", String(b.dataset.rough === state.rough));
  for (const b of $("who").children) b.setAttribute("aria-pressed", String(Boolean(b.dataset.tour) === state.tour));
  history.replaceState(history.state, "", `?${toQuery(state)}${location.hash}`);
}

// The fairway ball has a slider at the top and one beside the rough ball. Both set the same number.
const control = (id, key, label) => slider($(id), { value: state[key], min: YARDS[0], max: YARDS[1], step: 1, name: label, text: (v) => ({ value: `${v} yd`, say: `${v} yards` }), onChange(v) { state[key] = v; render(); } });
const yards = control("yards", "yards", "Distance to the pin");
const fairwayBall = control("ball-fairway", "yards", "Fairway ball to the pin");
control("ball-rough", "ball", "Rough ball to the pin");

function choices(id, html, pick) {
  $(id).innerHTML = html;
  for (const b of $(id).children) b.addEventListener("click", () => { pick(b.dataset); render(); });
}
choices("rough", Object.entries(ROUGHS).map(([key, name]) => `<button type="button" data-rough="${key}">${name}</button>`).join(""), (d) => { state.rough = d.rough; });
choices("who", $("who").innerHTML, (d) => { state.tour = Boolean(d.tour); });

handicap($("hcp"), { onChange(h) { state.h = h; render(); } });
