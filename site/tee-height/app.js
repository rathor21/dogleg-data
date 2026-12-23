/*
 * The tee height page: reads the address and the controls, then puts the words from words.js on screen.
 * tee.js is the model, on the ball flight model in ../ball-flight/flight.js.
 *
 * Address keys: cs club speed, u usual tee and t new tee in inches, a attack angle, sh strike above center in mm,
 * set the data set, fh face height in mm, mm=1 tee heights in mm, m=1 carry in meters. With no cs the page opens
 * at the average speed for the reader's handicap, or at 95 mph for a 15.
 */

import { HCP_DEFAULT, flip, handicap, numberField, typedSlider } from "../assets/js/dd.js";
import { closest } from "../assets/js/trackman-groups.js";
import { drawTee } from "../assets/js/pictures/tee.js";
import { loadModel } from "../ball-flight/flight.js";
import { ATTACK_DEG, CLUB_SPEED_MPH, FACE_HEIGHT_MM, MM_PER_IN, STRIKE_UP_MM, TEE_INPUT_IN, createTee } from "./tee.js";
import { DEFAULTS, parseQuery, toQuery } from "./view.js";
import { SET_NAMES, words } from "./words.js";

const $ = (id) => document.getElementById(id);
const clamp = (v, [lo, hi]) => Math.min(hi, Math.max(lo, v));
const query = location.search.slice(1);
const st = parseQuery(query);
let linked = !new URLSearchParams(query).has("t") || st.t === st.u; // the new tee follows the usual one until it moves
let group = "men";
let tee, picture, thumb;

function render() {
  if (!tee) return;
  const w = words(tee, st);
  const before = $("answer").querySelector(".tile")?.textContent;
  $("answer").innerHTML = w.answer();
  const tile = $("answer").querySelector(".tile");
  if (tile.textContent !== before) flip(tile);
  $("levers-table").innerHTML = w.levers();
  $("levers-table").hidden = !w.levers();
  $("levers-line").textContent = w.leversLine();
  $("check-facts").innerHTML = w.check();
  $("check-line").textContent = w.checkLine();
  $("set-note").textContent = w.setNote();
  $("club-note").textContent = w.clubNote();
  $("us-open").textContent = w.usOpen();
  $("thumb-value").textContent = w.thumbText();
  $("set").value = st.set;
  for (const [id, on] of [["tee-unit", st.mm ? "mm" : "in"], ["dist-unit", st.m ? "m" : "yd"], ["group", group]]) {
    for (const b of $(id).children) b.setAttribute("aria-pressed", String(b.dataset.v === on));
  }
  if (picture) { picture(w.picture()); thumb(w.thumbPicture()); } else {
    picture = drawTee($("tee-picture"), w.picture());
    thumb = drawTee($("thumb-picture"), w.thumbPicture());
  }
  const q = toQuery(st);
  history.replaceState(history.state, "", `${location.pathname}${q ? `?${q}` : ""}${location.hash}`);
}

// ---------------------------------------------------------------- the speed and the two tees, kept in inches

const speed = typedSlider($("speed"), { value: st.cs, min: CLUB_SPEED_MPH[0], max: CLUB_SPEED_MPH[1], decimals: 1, label: "Club speed", unit: "mph", onChange: (v) => { st.cs = v; render(); } });
let next;
function buildTees() {
  const shown = (inches) => (st.mm ? inches * MM_PER_IN : inches);
  const inches = (v) => clamp(st.mm ? v / MM_PER_IN : v, TEE_INPUT_IN);
  const [min, max] = st.mm ? [7, 63] : TEE_INPUT_IN;
  const base = { min, max, step: st.mm ? 1 : 0.05, decimals: st.mm ? 0 : 2, trim: true, unit: st.mm ? "mm" : "in" };
  typedSlider($("usual"), { ...base, value: shown(st.u), label: "Usual tee", onChange(v) {
    st.u = inches(v);
    if (linked) { st.t = st.u; next.setRange(min, max, v); }
    render();
  } });
  next = typedSlider($("next"), { ...base, value: shown(st.t), label: "New tee", onChange(v) { st.t = inches(v); linked = false; render(); } });
}
buildTees();

const averageSpeed = (h) => (h === HCP_DEFAULT && group === "men" ? DEFAULTS.cs : closest(h, group).club_speed_mph);
let started = false;
const hcp = handicap($("hcp"), { onChange(h) {
  if (started || !new URLSearchParams(query).has("cs")) speed.set(averageSpeed(h));
  started = true;
} });

// ---------------------------------------------------------------- more settings

for (const [id, key, [min, max]] of [["attack", "a", ATTACK_DEG], ["strike", "sh", STRIKE_UP_MM]]) {
  // A minus sign counts, and so does a plus, so the shared number field does not fit.
  const input = $(id), error = $(`${id}-error`);
  if (st[key] !== null) input.value = st[key];
  input.addEventListener("input", () => {
    const text = input.value.trim().replace("\u2212", "-").replace(",", ".");
    const ok = text === "" || (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(text) && Number(text) >= min && Number(text) <= max);
    input.setAttribute("aria-invalid", String(!ok));
    error.hidden = ok;
    if (ok) { st[key] = text === "" ? null : Number(text); render(); }
  });
}
const face = numberField($("face"), { min: FACE_HEIGHT_MM[0], max: FACE_HEIGHT_MM[1], onChange(v) {
  if (v === null && $("face").value.trim() !== "") return;
  st.fh = v ?? DEFAULTS.fh;
  render();
} });
if (st.fh !== DEFAULTS.fh) face.set(String(st.fh));
$("set").innerHTML = Object.entries(SET_NAMES).map(([key, name]) => `<option value="${key}">${name}</option>`).join("");
$("set").addEventListener("change", () => { st.set = $("set").value; render(); });
const pick = (id, set) => $(id).addEventListener("click", (e) => { const v = e.target.closest("button")?.dataset.v; if (v) { set(v); render(); } });
pick("tee-unit", (v) => { st.mm = v === "mm"; buildTees(); });
pick("dist-unit", (v) => { st.m = v === "m"; });
pick("group", (v) => { group = v; speed.set(averageSpeed(hcp.value)); });

Promise.all([loadModel(), fetch(new URL("data/tee.json", import.meta.url)).then((r) => { if (!r.ok) throw new Error(`tee.json: HTTP ${r.status}`); return r.json(); })])
  .then(([model, data]) => { tee = createTee(model, data); }, () => { $("app-error").hidden = false; })
  .then(render);
