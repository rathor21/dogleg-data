/*
 * The range ball page: reads the address and the controls, then puts the words from words.js on screen.
 * rangeball.js is the model, on the ball flight model in ../ball-flight/flight.js. index.html holds the
 * 165-yard mid iron answer until this runs. The address keys g, c, b, s and m are in view.js. c is in yards.
 */

import { loadModel } from "../ball-flight/flight.js";
import { flip, stepper } from "../assets/js/dd.js";
import { drawTwoBalls } from "../assets/js/pictures/twoballs.js";
import { CARRY_INPUT } from "./rangeball.js";
import { YD_M, parseQuery, toQuery } from "./view.js";
import { BALLS, CLUBS, SCREEN, limits, words } from "./words.js";

const $ = (id) => document.getElementById(id);
let model, state, picture;

function put(id, html) {
  const el = $(id);
  const before = el.querySelector(".tile")?.textContent;
  if (el.innerHTML !== html) el.innerHTML = html;
  const tile = el.querySelector(".tile");
  if (picture && tile && tile.textContent !== before) flip(tile);
}

function render() {
  const w = words(state, model);
  put("answer", w.answer());
  put("tests-table", w.tests());
  put("why-table", w.why());
  put("coach-steps", w.coach());
  for (const [id, text] of Object.entries({ "picture-note": w.pictureNote, "tests-title": w.testsTitle, "tests-note": w.testsNote, "why-text": w.whyText, "speed-text": w.speedText })) $(id).textContent = text;
  if (picture) picture(w.picture()); else picture = drawTwoBalls($("range"), w.picture());
  $("carry-unit").textContent = `in ${w.units}, on range balls`;
  $("ball-type").value = state.b;
  $("screen").value = state.s;
  for (const b of $("club").children) b.setAttribute("aria-pressed", String(b.dataset.g === state.g));
  for (const b of $("units").children) b.setAttribute("aria-pressed", String((b.dataset.unit === "m") === state.m));
  const q = toQuery(state);
  history.replaceState(history.state, "", `${location.pathname}${q ? `?${q}` : ""}${location.hash}`);
}
const set = (patch) => { Object.assign(state, patch); render(); };

function carry() {
  const [min, max] = limits(state.m), per = state.m ? YD_M : 1;
  $("carry").innerHTML = "";
  const toYards = (v) => Math.min(CARRY_INPUT[1], Math.max(CARRY_INPUT[0], Number((v / per).toFixed(6))));
  stepper($("carry"), { value: state.m ? Math.round(state.c * per) : state.c, min, max, step: 5, decimals: 1, label: "Carry with range balls", onChange: (v) => set({ c: toYards(v) }) });
}

try {
  model = await loadModel();
  state = parseQuery(location.search.slice(1));
  const options = (map) => Object.entries(map).map(([k, name]) => `<option value="${k}">${name}</option>`).join("");
  $("ball-type").innerHTML = options(BALLS);
  $("screen").innerHTML = options(SCREEN);
  $("club").innerHTML = Object.entries(CLUBS).map(([k, name]) => `<button type="button" data-g="${k}">${name}</button>`).join("");
  $("ball-type").addEventListener("change", (e) => set({ b: e.target.value }));
  $("screen").addEventListener("change", (e) => set({ s: e.target.value }));
  for (const b of $("club").children) b.addEventListener("click", () => set({ g: b.dataset.g }));
  for (const b of $("units").children) b.addEventListener("click", () => { set({ m: b.dataset.unit === "m" }); carry(); });
  carry();
  render();
} catch (error) {
  $("app-error").hidden = false;
  throw error;
}
