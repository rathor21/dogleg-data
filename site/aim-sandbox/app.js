/*
 * The aim sandbox page: reads the address and the controls, asks search.js for the best aim, and puts the
 * words from words.js on screen. index.html holds the answer for a 15 handicap from 150 yards until this runs.
 */

import { HCP_MAX, flip, handicap, numberField, stepper } from "../assets/js/dd.js";
import { drawAim } from "../assets/js/pictures/aim.js";
import { createAim } from "./aim.js";
import { Lane } from "./search.js";
import { DISTANCE_YD, PRESET_LABEL, address, holdAim, holeFor, isDrawn, readAddress, usePreset } from "./state.js";
import { words } from "./words.js";

const $ = (id) => document.getElementById(id);
const DRAG_GRID = 41; // a coarser sum while the target moves
const PINS = [["Back left", -1, 1], ["Back center", 0, 1], ["Back right", 1, 1], ["Middle left", -1, 0], ["Middle", 0, 0], ["Middle right", 1, 0], ["Front left", -1, -1], ["Front center", 0, -1], ["Front right", 1, -1]];
const SIDES = ["left", "right", "short", "long"];

const D = await fetch(new URL("./data/aim.json", import.meta.url)).then((r) => r.json()).catch((e) => {
  $("app-error").hidden = false;
  throw e;
});
const M = createAim(D);
const { S, notes } = readAddress(location.search, D);
const lanes = { main: new Lane(M, D), water: new Lane(M, D) };
let hole, R, cur, picture;
let turn = 0;

const opts = (extra) => ({ ratio: S.r, override: S.own, ...extra });
const aimNow = () => (S.aim ? holdAim(S.aim, hole, M) : R.best.aim);
const measure = (grid = D.verdict_n_grid) => { cur = M.evaluate(hole, S.h, S.d, aimNow(), opts({ n_grid: grid })); };
const say = (list) => { $("link-note").textContent = list.join(" "); $("link-note").hidden = !list.length; };

// ---------------------------------------------------------------- on screen

function put(id, html) {
  const before = [...$(id).querySelectorAll(".tile")].map((t) => t.textContent).join();
  $(id).innerHTML = html;
  const tiles = [...$(id).querySelectorAll(".tile")];
  if (picture && tiles.length && tiles.map((t) => t.textContent).join() !== before) tiles.forEach(flip);
}

// What moves with the target.
function renderAim() {
  const w = words({ S, D, M, hole, R, cur, aim: aimNow() });
  put("answer", w.answer());
  const data = w.picture({ shade: $("shade").checked });
  if (picture) picture(data); else picture = drawAim($("green"), data, { onAim: moveAim });
  const on = { best: !w.own, flag: w.own && w.atFlag, middle: w.own && w.atMiddle };
  for (const b of $("aim-seg").children) b.setAttribute("aria-pressed", String(on[b.dataset.aim]));
  aimAcross.show(aimNow()[0]);
  aimDeep.show(aimNow()[1]);
  return w;
}

function renderWords(w) {
  put("why", w.why());
  put("compare", w.compare());
  $("cards-for").textContent = `${w.setting()}. Every number is an estimate.`;
  $("water-cost").textContent = w.waterCost();
  $("middle").textContent = w.middle();
}

function render() {
  const w = renderAim();
  renderWords(w);
  put("pattern", w.pattern());
  $("spread-for").textContent = `${w.setting()}.`;
  $("legend").textContent = w.legend();
  $("g-in").value = isDrawn(S) ? "own" : S.g;
  $("g-own").hidden = !isDrawn(S);
  for (const b of $("units").children) b.setAttribute("aria-pressed", String((b.dataset.unit === "m") === S.metric));
  renderDrawn();
  history.replaceState(history.state, "", `?${address(S, D)}${location.hash}`);
}

function moveAim(aim, done) {
  S.aim = holdAim(aim, hole, M);
  measure(done ? undefined : DRAG_GRID);
  const w = renderAim();
  if (!done) return;
  renderWords(w);
  history.replaceState(history.state, "", `?${address(S, D)}${location.hash}`);
}

// ---------------------------------------------------------------- the search

function buildHole() {
  try { hole = holeFor(S, M, D); } catch (e) {
    notes.push(`The green in this link does not work (${e.message}), so the page shows ${PRESET_LABEL[S.g].toLowerCase()}.`);
    usePreset(S);
    hole = holeFor(S, M, D);
  }
}

async function update() {
  const now = ++turn;
  buildHole();
  $("answer").setAttribute("aria-busy", "true");
  const job = { hole, h: S.h, d: S.d };
  const water = hole.hazards.some((z) => z.kind === "water") ? lanes.water.run({ ...job, opts: opts({ water_extra: D.water_sensitivity }), full: false }) : null;
  const found = await lanes.main.run({ ...job, opts: opts(), full: true });
  if (!found || now !== turn) return;
  if (found.error) throw new Error(found.error);
  R = { ...found, sens: null };
  measure();
  render();
  $("answer").removeAttribute("aria-busy");
  const costly = await water;
  if (!costly || now !== turn || costly.error) return;
  R.sens = costly.best;
  $("water-cost").textContent = words({ S, D, M, hole, R, cur, aim: aimNow() }).waterCost();
}
const change = (fn) => () => { fn(); say([]); return update(); };

// ---------------------------------------------------------------- handicap, distance and green

handicap($("hcp"), {
  decimals: 1,
  onChange(h) {
    if (hole) { S.h = h; change(() => {})(); return; }
    S.h = h;
    const asked = Number(new URLSearchParams(location.search).get("h"));
    if (asked > HCP_MAX) notes.push(`This link asked for a ${asked} handicap. Our numbers stop at ${HCP_MAX}, so this is a ${HCP_MAX} handicap.`);
  },
});

// The distance stays in yards. The control shows it in the reader's unit.
function buildDistance() {
  const k = S.metric ? D.yd_to_m : 1;
  $("dist").replaceChildren();
  stepper($("dist"), {
    value: S.d * k, min: Math.round(DISTANCE_YD[0] * k), max: Math.round(DISTANCE_YD[1] * k), step: 5, decimals: S.metric ? 0 : 1, label: `Distance in ${S.metric ? "meters" : "yards"}`,
    onChange: (v) => change(() => { S.d = Math.min(DISTANCE_YD[1], Math.max(DISTANCE_YD[0], +(v / k).toFixed(2))); })(),
  });
  $("dist-unit").textContent = S.metric ? "m" : "yd";
  for (const e of document.querySelectorAll("[data-unit-name]")) e.textContent = S.metric ? "m" : "yd";
}

$("g-in").innerHTML = Object.keys(D.presets).map((k) => `<option value="${k}">${PRESET_LABEL[k]}</option>`).join("") +
  `<option value="own" id="g-own">My own green</option><option value="draw">Draw my own green...</option>`;
$("g-in").addEventListener("change", () => {
  const v = $("g-in").value;
  if (D.presets[v]) return change(() => usePreset(S, v))();
  $("g-in").value = isDrawn(S) ? "own" : S.g;
  $("draw").open = true;
  $("draw").scrollIntoView();
  $("gw-in").focus({ preventScroll: true });
});

// ---------------------------------------------------------------- the aim

for (const b of $("aim-seg").children) {
  b.addEventListener("click", () => {
    if (!R) return;
    if (b.dataset.aim !== "best") return moveAim(b.dataset.aim === "flag" ? hole.pin.slice() : [0, 0], true);
    S.aim = null;
    measure();
    renderWords(renderAim());
    history.replaceState(history.state, "", `?${address(S, D)}${location.hash}`);
  });
}

// A typed place for the aim, right of the middle or long of it, in the reader's unit.
function aimField(id, i) {
  const input = $(id);
  const k = () => (S.metric ? D.yd_to_m : 1);
  const field = numberField(input, {
    min: -100, max: 100,
    onChange(v) {
      if (v === null || !R) return;
      const aim = aimNow().slice();
      aim[i] = v / k();
      moveAim(aim, true);
    },
  });
  input.addEventListener("change", () => field.set((aimNow()[i] * k()).toFixed(1)));
  return { show(v) { if (document.activeElement !== input) field.set((v * k()).toFixed(1)); } };
}
const aimAcross = aimField("ax-in", 0);
const aimDeep = aimField("ay-in", 1);
$("shade").addEventListener("change", () => R && renderAim());
for (const b of $("units").children) {
  b.addEventListener("click", () => {
    S.metric = b.dataset.unit === "m";
    buildDistance();
    if (R) render();
  });
}

// ---------------------------------------------------------------- the reader's own spread

const own = ["ol-in", "od-in"].map((id) => numberField($(id), { min: 1, max: 40, onChange: () => readOwn() }));
function readOwn() {
  const next = own.every((f) => f.value !== null) ? own.map((f) => f.value) : null;
  if (JSON.stringify(next) !== JSON.stringify(S.own)) change(() => { S.own = next; })();
}
if (S.own) own.forEach((f, i) => f.set(String(S.own[i])));
$("own-clear").addEventListener("click", () => { own.forEach((f) => f.set("")); readOwn(); });
stepper($("ratio"), { value: S.r, min: D.ratio_range[0], max: D.ratio_range[1], step: 0.1, decimals: 1, label: "Short to long over side to side", onChange: (r) => change(() => { S.r = r; })() });

// ---------------------------------------------------------------- draw a green

const SIZES = ["gw-in", "gd-in", "px-in", "py-in"];
$("pins").innerHTML = PINS.map(([name, x, y]) => `<button type="button" class="btn is-plain" data-pin="${x},${y}">${name}</button>`).join("");

function hazardHtml(z, i) {
  const pick = (key, list) => `<select data-key="${key}" id="hz-${key}-${i}">${list.map(([v, name]) => `<option value="${v}">${name}</option>`).join("")}</select>`;
  const box = (key, name) => `<label class="field">${name}<input data-key="${key}" id="hz-${key}-${i}" inputmode="decimal" autocomplete="off"></label>`;
  return `<div class="hazard" data-i="${i}"><div class="hazard-head"><b>Hazard ${i + 1}</b><button type="button" class="btn is-plain" data-remove="${i}" aria-label="Remove hazard ${i + 1}">Remove</button></div><div class="fields">` +
    `<label class="field">Kind${pick("kind", [["water", "Water"], ["bunker", "Bunker"]])}</label><label class="field">Side${pick("side", SIDES.map((s) => [s, s[0].toUpperCase() + s.slice(1)]))}</label>` +
    `${box("gap_yd", "Gap from green, yd")}${box("width_yd", "Width, yd")}<label class="field">Length, yd<input data-key="length_yd" id="hz-length_yd-${i}" inputmode="decimal" autocomplete="off" placeholder="Full"><small>Empty runs the full length</small></label></div></div>`;
}

function renderDrawn() {
  const show = (el, v) => { if (el !== document.activeElement) el.value = String(v); };
  [hole.width_yd, hole.depth_yd, ...hole.pin].forEach((v, i) => show($(SIZES[i]), +v.toFixed(2)));
  for (const b of $("pins").children) {
    const [x, y] = b.dataset.pin.split(",").map(Number);
    b.setAttribute("aria-pressed", String(Math.hypot(hole.pin[0] - x * D.pin_fraction * hole.width_yd, hole.pin[1] - y * D.pin_fraction * hole.depth_yd) < 1e-6));
  }
  if ($("hazards").children.length !== hole.hazards.length) $("hazards").innerHTML = hole.hazards.map(hazardHtml).join("");
  hole.hazards.forEach((z, i) => { for (const el of $("hazards").children[i].querySelectorAll("[data-key]")) show(el, z[el.dataset.key] ?? ""); });
  $("hazard-add").hidden = hole.hazards.length >= D.limits.max_hazards;
  $("draw-reset").hidden = !isDrawn(S);
}

const typed = (el) => (el.value.trim() === "" ? NaN : Number(el.value.replace(",", ".")));
function readDrawn() {
  const [w, d, px, py] = SIZES.map((id) => typed($(id)));
  const hz = [...$("hazards").children].map((row) => Object.fromEntries([...row.querySelectorAll("[data-key]")].map((el) => [el.dataset.key, el.tagName === "SELECT" ? el.value : el.dataset.key === "length_yd" && el.value.trim() === "" ? null : typed(el)])));
  return { w, d, px, py, hz };
}
function applyDrawn({ w, d, px, py, hz }) {
  const [min, max] = D.limits.green_size;
  let problem = [w, d].every((v) => v >= min && v <= max) ? "" : `A green runs ${min} to ${max} yards each way.`;
  if (!problem && !((px / (w / 2)) ** 2 + (py / (d / 2)) ** 2 <= 1)) problem = "That flag is off the green.";
  if (!problem) try { M.makeHole(w, d, [px, py], hz); } catch { problem = "A hazard sits 0 to 15 yards from the green, 2 to 60 wide and 5 to 100 long."; }
  $("draw-msg").textContent = problem && `${problem} The picture shows the last green that worked.`;
  $("draw-msg").hidden = !problem;
  if (!problem) change(() => Object.assign(S, { gw: w, gd: d, px, py, hz, aim: null }))();
}
for (const id of SIZES) {
  $(id).addEventListener("change", () => {
    const n = readDrawn();
    // A smaller green pulls the flag back onto it.
    const far = (n.px / (n.w / 2)) ** 2 + (n.py / (n.d / 2)) ** 2;
    if (/^g/.test(id) && far > 1) [n.px, n.py] = [n.px, n.py].map((v) => +(v * 0.98 / Math.sqrt(far)).toFixed(2));
    applyDrawn(n);
  });
}
$("pins").addEventListener("click", (e) => {
  const b = e.target.closest("[data-pin]");
  if (!b) return;
  const [x, y] = b.dataset.pin.split(",").map(Number);
  const n = readDrawn();
  applyDrawn({ ...n, px: +(x * D.pin_fraction * n.w).toFixed(2), py: +(y * D.pin_fraction * n.d).toFixed(2) });
});
$("hazards").addEventListener("change", () => applyDrawn(readDrawn()));
$("hazards").addEventListener("click", (e) => {
  const b = e.target.closest("[data-remove]");
  if (!b) return;
  const n = readDrawn();
  n.hz.splice(Number(b.dataset.remove), 1);
  $("hazard-add").focus();
  applyDrawn(n);
});
$("hazard-add").addEventListener("click", () => {
  const n = readDrawn();
  const side = SIDES.find((s) => !n.hz.some((z) => z.side === s)) ?? "left";
  applyDrawn({ ...n, hz: [...n.hz, { kind: "bunker", side, gap_yd: 0, width_yd: 6, length_yd: 20 }] });
});
$("draw-reset").addEventListener("click", () => { $("draw-msg").hidden = true; change(() => usePreset(S))(); });

buildDistance();
await update();
say(notes);
window.__aimReady = true;
