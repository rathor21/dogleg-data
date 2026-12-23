/*
 * The swing speed page: reads the address and the controls, then puts the words from words.js on screen.
 * speed.js is the model. index.html holds the answer for 94 mph and 5 more until this runs.
 *
 * Address keys: k club or ball, v that speed now, g the gain in club speed, s smash factor, u yd or m.
 * With no v the page opens at the average speed for the reader's handicap.
 */

import { flip, handicap, typedSlider } from "../assets/js/dd.js";
import { closest } from "../assets/js/trackman-groups.js";
import { drawLanding } from "../assets/js/pictures/landing.js";
import { loadModel } from "../ball-flight/flight.js";
import { GAIN_MPH, SMASH_RANGE, SPEED_MPH, ballFromClub, ballRange, clubFromBall, stateFromUrl, urlFromState } from "./speed.js";
import { words } from "./words.js";

const $ = (id) => document.getElementById(id);
const st = stateFromUrl(location.search);
const asked = new URLSearchParams(location.search).has("v");
let group = "men";
let model, update, speed;

function render() {
  const w = words(st);
  const before = $("answer").querySelector(".tile")?.textContent;
  $("answer").innerHTML = w.answer();
  const tile = $("answer").querySelector(".tile");
  if (tile.textContent !== before) flip(tile);
  $("strip-table").innerHTML = w.strip();
  $("ladder-table").innerHTML = w.ladder();
  $("own").innerHTML = w.own();
  $("math").textContent = w.math();
  $("tour").textContent = w.tour();
  for (const [id, key] of [["kind", "kind"], ["units", "units"]]) for (const b of $(id).children) b.setAttribute("aria-pressed", String(b.dataset.v === st[key]));
  for (const b of $("group").children) b.setAttribute("aria-pressed", String(b.dataset.v === group));
  if (model) { if (update) update(w.picture(model)); else update = drawLanding($("flight"), w.picture(model)); }
  history.replaceState(history.state, "", `?${urlFromState(st)}${location.hash}`);
}

// ---------------------------------------------------------------- the speed now and the gain

const range = () => (st.kind === "club" ? SPEED_MPH : ballRange(st.smash));
function buildSpeed() {
  const [min, max] = range();
  speed = typedSlider($("speed"), { value: st.speed, min, max, label: st.kind === "club" ? "Club speed" : "Ball speed", unit: "mph", onChange: (v) => { st.speed = v; render(); } });
}
typedSlider($("gain"), { value: st.gain, min: GAIN_MPH[0], max: GAIN_MPH[1], label: "Extra speed", unit: "mph", onChange: (v) => { st.gain = v; render(); } });
typedSlider($("smash"), { value: st.smash, min: SMASH_RANGE[0], max: SMASH_RANGE[1], step: 0.01, decimals: 2, label: "Smash factor", onChange(v) {
  st.smash = v;
  if (st.kind === "ball") { speed.setRange(...range()); st.speed = speed.value; }
  render();
} });

function averageSpeed(h) {
  const club = closest(h, group).club_speed_mph;
  st.speed = st.kind === "club" ? club : ballFromClub(club, st.smash);
}
let started = false;
const hcp = handicap($("hcp"), { onChange(h) {
  if (started || !asked) averageSpeed(h);
  started = true;
  if (speed) speed.set(st.speed);
} });
buildSpeed();

// ---------------------------------------------------------------- more settings

$("kind").addEventListener("click", (e) => {
  const kind = e.target.closest("button")?.dataset.v;
  if (!kind || kind === st.kind) return;
  st.speed = kind === "ball" ? ballFromClub(st.speed, st.smash) : clubFromBall(st.speed, st.smash);
  st.kind = kind;
  buildSpeed();
  render();
});
$("units").addEventListener("click", (e) => { const v = e.target.closest("button")?.dataset.v; if (v) { st.units = v; render(); } });
$("group").addEventListener("click", (e) => {
  const v = e.target.closest("button")?.dataset.v;
  if (!v) return;
  group = v;
  averageSpeed(hcp.value);
  speed.set(st.speed);
  render();
});

render();
loadModel().then((m) => { model = m; render(); }, () => { $("no-picture").hidden = false; });
