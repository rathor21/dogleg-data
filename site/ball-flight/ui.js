/*
 * The ball flight lab: loads the model, reads the address, wires the controls and draws the page.
 * Every change of the swing goes through changed(), which computes the shot once and redraws what shows it.
 * The ball flies only when the reader asks for a shot.
 */
import { loadModel } from "./flight.js";
import { createStore, round3 } from "./state.js";
import { createSliders } from "./sliders.js";
import { createWords, angle } from "./words.js";
import { numberRows, targetSources, show } from "./tiles.js";
import { createRange } from "./range.js";
import { createWindows } from "./windows.js";
import { createCompare } from "./compare.js";
import { createPresenter } from "./present.js";
import { drawImpact } from "./views.js";
import { drawFlight } from "../assets/js/pictures/flight.js";
import { setNumber } from "../assets/js/dd.js";

const $ = (s) => document.querySelector(s);
const RANGE_VIEW = { driver: "driver", wood: "woods", long_iron: "long_iron", short_iron: "short_iron", wedge: "wedge" };

/** Buttons where one is pressed. onPick(value) runs on a click. Returns set(value). */
function pickOne(el, key, onPick) {
  const buttons = [...el.querySelectorAll(`[data-${key}]`)];
  const set = (v) => { for (const b of buttons) b.setAttribute("aria-pressed", String(b.dataset[key] === v)); };
  for (const b of buttons) b.addEventListener("click", () => { set(b.dataset[key]); onPick(b.dataset[key]); });
  return set;
}

async function main() {
  const model = await loadModel(new URL("./data/", import.meta.url).href);
  const store = createStore(model);
  const { state } = store;
  const words = createWords(model);

  let current = null;
  let last = null; // the shot before this change, drawn as a dashed line
  let speed = 1;

  // ---------------------------------------------------------------- pictures
  const map = drawFlight($("#map"), { alt: "Map of the shot", shots: [], tiles: [] });
  const range = createRange({
    root: $("#range"), canvas: $("#range-canvas"), camera: model.camera.wide,
    onError() { $("#range").dataset.failed = "The range picture did not load. The shot still shows."; },
  });
  let sideView = null;
  const numbers = $("#numbers table");

  function drawPictures() {
    const a = state.mode === "c" ? compare.kept : null;
    const before = $("#ghost-check").checked && !a ? last : null;
    const data = words.picture(current, { last: before, a });
    if (state.view === "map") map(data);
    else {
      const shots = current.s.classification ? [{ shot: current.rangeShot, color: "red", tiles: words.rangeTiles(current, a ? "B" : "") }] : [];
      if (a) shots.push({ shot: a.shot, color: "blue", tiles: a.tiles });
      if (before) shots.push({ shot: before, color: "last" });
      range.show({ shots, view: RANGE_VIEW[current.group] });
      $("#range-canvas").setAttribute("aria-label", data.alt.replace("Map of", "Driving range with").replace(" from above", ""));
    }
  }

  /** What sits in a closed fold is drawn when it opens. */
  function drawFolds() {
    if ($("#numbers").open || !numbers.tBodies.length) { // once while closed too, so the fold opens at its full height
      numbers.querySelectorAll("tbody").forEach((b) => b.remove());
      numbers.insertAdjacentHTML("beforeend", numberRows(current, state.hand));
    }
    if ($("#views").open) {
      const data = words.sidePicture(current);
      if (sideView) sideView(data); else sideView = drawFlight($("#side-view"), data, { view: "side" });
      drawImpact($("#impact-above"), $("#impact-side"), current, state.hand);
    }
    if ($("#sources").open) $("#target-sources").innerHTML = targetSources(current, state.hand);
  }
  for (const id of ["#numbers", "#views", "#sources"]) $(id).addEventListener("toggle", drawFolds);

  // ---------------------------------------------------------------- words and controls
  function drawAnswer() {
    const a = words.answer(current, state);
    const kept = state.mode === "c" && compare.kept;
    $("#sl-name").textContent = kept ? `${kept.name} to ${a.name.toLowerCase()}` : a.name;
    [["#carry", "#carry-unit"], ["#big", "#big-unit"]].forEach(([tile, unit], i) => {
      const [text = "", counts = ""] = a.red[i] ?? [];
      $(tile).parentElement.hidden = !counts;
      $(tile).classList.toggle("is-words", Number.isNaN(Number(text)));
      setNumber($(tile), text);
      $(unit).textContent = counts;
    });
    $("#facts").hidden = !a.facts.length || state.mode === "w"; // each window has its height, and the recipe its own tiles
    a.facts.forEach(([text, label], i) => {
      const li = $("#facts").children[i];
      setNumber(li.firstChild, text);
      li.lastChild.textContent = label;
    });
    $("#sl-hand").textContent = words.handLine(state.hand);
    $("#sl-hand").hidden = state.hand !== "l";
    $("#sl-line").textContent = a.cause;
    $("#sl-finish").textContent = a.finish;
    $("#source").textContent = a.source;
    const v = current.values;
    $("#recipe").innerHTML = [["Path", "path_deg"], ["Face", "face_deg"], ["Attack", "attack_deg"], ["Loft", "dyn_loft_deg"]]
      .map(([name, k]) => { const t = k === "dyn_loft_deg" ? { num: show(k, v[k].disp), word: "&nbsp;" } : angle(v[k].disp, ...(k === "attack_deg" ? [["down", "up"], "level"] : [])); return `<div><dt>${name}</dt><dd class="tile">${t.num}</dd><dd>${t.word}</dd></div>`; }).join("");
  }

  function drawControls() {
    $("#club").value = state.club;
    $("#player").value = state.player;
    setHand(state.hand);
    setView(state.view);
    sliders.render(current);
    const { note } = model.preset(state.club, state.player);
    $("#preset-note").hidden = !note;
    $("#preset-note").textContent = note ? "TrackMan lists no LPGA Tour 3-iron, so this swing uses the 4-iron numbers." : "";
    $("#avg-btn").hidden = !store.averageDiffers();
    $("#avg-btn").textContent = state.player === "amateur" ? "Load the average amateur swing" : "Load the tour average swing";
    const { mode } = state;
    document.body.dataset.mode = mode;
    for (const b of document.querySelectorAll("#mode-seg [data-mode]")) b.hidden = (b.dataset.mode === "e") === (mode === "e");
    $("#windows").hidden = $("#fly-all").hidden = $("#recipe").hidden = mode !== "w";
    $("#hit-btn").hidden = mode === "w";
    $("#compare").hidden = mode !== "c";
    $("#view-seg").hidden = mode === "w";
    $("#map").hidden = mode === "w" || state.view !== "map";
    $("#range").hidden = mode === "w" || state.view !== "range";
  }

  let speakTimer = 0;
  function speak() {
    clearTimeout(speakTimer);
    speakTimer = setTimeout(() => { $("#sr-live").textContent = words.spoken(current); }, 700);
  }
  let urlTimer = 0;
  function writeUrl() {
    clearTimeout(urlTimer);
    urlTimer = 0;
    try { history.replaceState(null, "", store.buildUrl()); } catch { /* a sandboxed frame, or too many writes in a drag */ }
  }

  function draw() {
    current = store.compute();
    Object.assign(state, current.norm); // keep what the model's limits settled on
    drawControls();
    drawAnswer();
    if (state.mode === "w") windows.render();
    else {
      if (state.mode === "c") compare.render(current);
      drawPictures();
    }
    drawFolds();
  }

  let settle = 0;
  /** Call after any change of the swing. Changes close together, such as a drag, count as one for the last shot. */
  function changed({ keepLast = true } = {}) {
    if (!keepLast) last = null;
    else if (!settle) last = current.s.classification ? current.rangeShot : null;
    clearTimeout(settle);
    settle = setTimeout(() => { settle = 0; }, 700);
    draw();
    clearTimeout(urlTimer);
    urlTimer = setTimeout(writeUrl, 150);
    speak();
  }

  // ---------------------------------------------------------------- coach tools
  const windows = createWindows({ model, store, onSelect(key) { windows.applyWindow(key); changed(); } });
  const compare = createCompare({ words, onChange: () => changed({ keepLast: false }) });
  function setMode(mode) {
    windows.stop();
    compare.clear();
    store.selectWindow(null);
    state.mode = mode;
    if (mode === "w") windows.applyWindow("mid_straight");
    changed({ keepLast: false });
    // The button that was pressed is gone, so focus moves to one that is there.
    $(mode === "e" ? '[data-mode="w"]' : '[data-mode="e"]').focus({ preventScroll: true });
  }
  for (const b of document.querySelectorAll("#mode-seg [data-mode]")) b.addEventListener("click", (e) => { e.preventDefault(); setMode(b.dataset.mode); });
  $("#fly-all").addEventListener("click", () => windows.toggle(speed));
  createPresenter({ onChange: draw });

  // ---------------------------------------------------------------- the swing
  const sliders = createSliders({
    model, store, first: $("#swing"), more: $("#sliders"),
    onInput: () => changed(),
  });
  $("#swing").append($("#hit-btn"), $("#fly-all")); // after the sliders

  $("#club").innerHTML = model.clubs.map((c) => `<option value="${c.id}">${c.name}</option>`).join("");
  $("#club").addEventListener("change", (e) => {
    state.club = e.target.value;
    if (state.window) windows.applyWindow(state.window); // the same window with this club
    else store.applyBase(true);
    changed({ keepLast: false });
  });
  $("#player").innerHTML = model.players.map((p) => `<option value="${p.id}">${p.name}</option>`).join("");
  $("#player").addEventListener("change", (e) => {
    state.player = e.target.value;
    if (state.window) windows.applyWindow(state.window); // the same window, this player's swing
    else store.applyBase(true);
    changed({ keepLast: false });
  });
  const setHand = pickOne($("#hand-seg"), "hand", (hand) => {
    if (hand === state.hand) return;
    // The same shot from the other side of the ball.
    state.hand = hand;
    state.path = round3(-state.path);
    state.face = round3(-state.face);
    compare.clear();
    changed({ keepLast: false });
  });
  const setView = pickOne($("#view-seg"), "view", (view) => { state.view = view; draw(); writeUrl(); });
  pickOne($("#speed-seg"), "speed", (n) => { speed = Number(n); });

  $("#hit-btn").addEventListener("click", () => {
    if (state.view === "map") map.fly(speed); else range.fly(speed);
  });
  $("#ghost-check").addEventListener("change", draw);
  $("#reset-btn").addEventListener("click", () => { store.selectWindow(null); store.loadIdeal(); changed(); });
  $("#avg-btn").addEventListener("click", () => { store.selectWindow(null); store.loadAverage(); changed(); });
  // dd.js copies the address, so a change that has not reached it yet goes in first.
  document.addEventListener("click", (e) => { if (urlTimer && e.target.closest?.('[data-copy="link"]')) writeUrl(); }, true);

  store.loadFromSearch(location.search, windows.applyWindow);
  draw();
  window.__labRange = range.placed;
  window.__labReady = true;
}

main().catch((err) => {
  console.error(err);
  $("#app-error").hidden = false;
});
