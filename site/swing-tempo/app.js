/*
 * The tempo page: reads the address and the controls, puts the words from words.js on screen and plays the count.
 * tempo.js is the model. audio.js books every tone on the audio clock. The line that moves over the picture follows
 * that clock and never sets a tone's time. index.html holds the 24/8 answer until this runs.
 *
 * Address keys: t count, m=putt putting, b and d the reader's times in milliseconds, l=0 the ratio lock is off,
 * p the pause in seconds, s=beat a steady beat. A key at its default is left out.
 */

import { flip, numberField, slider, stepper } from "../assets/js/dd.js";
import { drawTempo } from "../assets/js/pictures/tempo.js";
import { createPlayer } from "./audio.js";
import { BACK_MS, DOWN_MS, PAUSE_S, fixed, lockedEdit, presetMode, presetTimes, roundHalfUp, stateFromUrl, timeText, urlFromState } from "./tempo.js";
import { COUNTS, words } from "./words.js";

const $ = (id) => document.getElementById(id);
const failed = () => { $("app-error").hidden = false; };
const answer = await fetch(new URL("data/reference.json", import.meta.url)).catch(() => null);
if (!answer?.ok) { failed(); throw new Error("data/reference.json did not load"); }
const ref = await answer.json();

const st = stateFromUrl(location.search);
const player = createPlayer();
const still = matchMedia("(prefers-reduced-motion: reduce)");
let kept = [st.back_s, st.down_s]; // the times that set the ratio the lock keeps, so a long drag never drifts off it
let w, swing, again, moving = null;

// ---------------------------------------------------------------- the page

const BOX = { back_s: BACK_MS, down_s: DOWN_MS };
function render() {
  w = words(st, ref);
  const before = $("answer").querySelector(".tile").textContent;
  $("answer").innerHTML = w.answer();
  const tile = $("answer").querySelector(".tile");
  if (swing && tile.textContent !== before) flip(tile);
  $("facts").innerHTML = w.facts();
  $("source").textContent = w.source;
  $("boxes").textContent = w.boxes;
  $("pause-line").textContent = w.pause;
  $("where-line").innerHTML = w.where;
  $("others").replaceChildren($("others").firstElementChild);
  $("others").insertAdjacentHTML("beforeend", w.rows());
  $("ratio-table").innerHTML = w.ratios();
  $("coach-list").innerHTML = w.coach;
  $("lock-note").textContent = w.lock;
  if (swing) swing(w.picture()); else swing = drawTempo($("swing"), w.picture());

  $("preset").value = st.preset ?? "own";
  back.set(st.back_s);
  down.set(st.down_s);
  for (const [box, id, s] of [[backBox, "b-in", st.back_s], [downBox, "d-in", st.down_s]]) if (document.activeElement !== $(id)) box.set(fixed(s, 2));
  for (const b of $("sound").children) b.setAttribute("aria-pressed", String(b.dataset.sound === st.sound));
  for (const b of $("lock").children) b.setAttribute("aria-pressed", String((b.dataset.lock === "1") === st.lock));
  if (!player.playing) say(null);
  const q = urlFromState(st);
  history.replaceState(history.state, "", `${location.pathname}${q ? `?${q}` : ""}${location.hash}`);
}
// A new setting restarts the count once the slider rests.
function change() {
  render();
  if (!player.playing) return;
  clearTimeout(again);
  again = setTimeout(() => { if (player.playing) player.play(st); }, 180);
}

function setTime(which, seconds) {
  const key = which === "back" ? "back_s" : "down_s";
  if (st.lock) [st.back_s, st.down_s] = lockedEdit(which, seconds, ...kept);
  else {
    st[key] = roundHalfUp(seconds * 1000) / 1000;
    kept = [st.back_s, st.down_s];
  }
  st.preset = null;
  change();
}
const dial = (id, name, which) => {
  const [min, max] = BOX[`${which}_s`].map((ms) => ms / 1000);
  return slider($(id), { name, value: st[`${which}_s`], min, max, step: 0.01, text: (s) => ({ value: timeText(s), say: `${fixed(s, 2)} seconds` }), onChange: (s) => setTime(which, s) });
};
const back = dial("back", "Backswing", "back");
const down = dial("down", "Downswing", "down");
const box = (id, which) => {
  const [min, max] = BOX[`${which}_s`].map((ms) => ms / 1000);
  const field = numberField($(id), { min, max, onChange: (s) => { if (s !== null) setTime(which, roundHalfUp(s * 1000) / 1000); } });
  $(id).addEventListener("blur", () => field.set(fixed(st[`${which}_s`], 2)));
  return field;
};
const backBox = box("b-in", "back");
const downBox = box("d-in", "down");

$("preset").innerHTML = COUNTS.map(([k, name]) => `<option value="${k}">${name}</option>`).join("");
$("preset").addEventListener("change", (e) => {
  const k = e.target.value;
  if (k === "own") st.preset = null;
  else {
    st.preset = k;
    st.mode = presetMode(k);
    kept = [st.back_s, st.down_s] = presetTimes(k);
  }
  change();
});
$("sound").addEventListener("click", (e) => { const b = e.target.closest("[data-sound]"); if (b) { st.sound = b.dataset.sound; change(); } });
$("lock").addEventListener("click", (e) => {
  const b = e.target.closest("[data-lock]");
  if (!b) return;
  st.lock = b.dataset.lock === "1";
  kept = [st.back_s, st.down_s];
  render();
});
stepper($("pause"), { value: st.pause_s, min: PAUSE_S[0], max: PAUSE_S[1], label: "Pause in seconds", onChange: (s) => { st.pause_s = s; change(); } });

// ---------------------------------------------------------------- play and stop

function say(phase) {
  const text = phase ?? w.how;
  if ($("phase").textContent !== text) $("phase").textContent = text;
  $("phase").classList.toggle("is-on", phase !== null);
}
function frame() {
  const t = player.elapsed();
  if (t === null) return;
  const [b, d] = [st.back_s, st.down_s];
  let phase = "Ready", at = 0;
  if (t >= 0 && st.sound === "beat") {
    phase = `Beat ${(Math.floor(t / d) % 4) + 1}`;
    at = t % (b + d);
  } else if (t >= 0) {
    at = t % (b + d + st.pause_s);
    phase = at < b ? "Back" : at < b + d ? (st.mode === "putt" ? "Through" : "Down") : "Pause, reset the club";
    if (at >= b + d) at = null;
  }
  say(phase);
  if (!still.matches) swing.head(at);
  moving = requestAnimationFrame(frame);
}
$("play").addEventListener("click", () => {
  if (player.playing) player.stop();
  else {
    try { player.play(st); } catch {
      say("This browser cannot play sound.");
      return;
    }
  }
  const on = player.playing;
  $("play").setAttribute("aria-pressed", String(on));
  $("play-word").textContent = on ? "Stop" : "Play";
  if (on) moving = requestAnimationFrame(frame);
  else {
    cancelAnimationFrame(moving);
    swing.head(null);
    say(null);
  }
});
render();
