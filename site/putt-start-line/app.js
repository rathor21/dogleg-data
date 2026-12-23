/*
 * The start line page: reads the address and the controls, then puts the words from words.js on screen.
 * startline.js is the model. index.html holds the default answer until this runs.
 *
 * Address keys: d length in feet, or in meters when m=1, f face and p path in degrees with + right,
 * (with no keys the page opens on a face 1 degree open, any key keeps the old straight default),
 * c a named spread, sd the reader's own spread, v dying or firm.
 */

import { flip, numberField, slider } from "../assets/js/dd.js";
import { drawLine } from "../assets/js/pictures/line.js";
import { drawChart } from "./chart.js";
import { FACE, FT, LEN_FT, PATH, PRESETS, SD, URL_M, roundHalfUp } from "./startline.js";
import { MINUS, fmt, toQuery } from "./view.js";
import { SPREADS, faceWord, pathWord, readState, words } from "./words.js";

const $ = (id) => document.getElementById(id);
const st = readState(location.search.slice(1));
let checks = null, draw, chart;

const clamp = (x, [lo, hi]) => Math.min(hi, Math.max(lo, x));
const box = () => (st.m ? URL_M : LEN_FT);
const by = { d: () => (st.m ? 0.1 : 1), f: () => 0.1, p: () => 0.1 };
const LIMITS = { d: box, f: () => FACE, p: () => PATH };
const setTo = { d: (x) => roundHalfUp(clamp(x, box()), st.m ? 1 : 0), f: (x) => roundHalfUp(clamp(x, FACE), 1) + 0, p: (x) => roundHalfUp(clamp(x, PATH), 1) + 0 };

const angle = (word) => (x) => {
  const side = x > 0 ? " right" : x < 0 ? " left" : "";
  return { value: `${fmt(Math.abs(x), 1)}\u00b0${side}`, note: word(x), say: `${Math.abs(x).toFixed(1)} degrees${side}, ${word(x)}` };
};
const TEXT = {
  d: (x) => (st.m ? { value: `${fmt(x, 1)} m`, say: `${fmt(x, 1)} meters` } : { value: `${fmt(x, 0)} ft`, say: `${fmt(x, 0)} feet` }),
  f: angle(faceWord), p: angle(pathWord),
};
const NAME = { d: "Putt length", f: "Face", p: "Path" };
const dials = {}, boxes = {};
for (const k of ["d", "f", "p"]) {
  const [min, max] = LIMITS[k]();
  const change = (x) => { st[k] = setTo[k](x); render(); };
  dials[k] = slider($(`dial-${k}`), { name: NAME[k], value: st[k], min, max, step: by[k](), text: TEXT[k], onChange: change });
  boxes[k] = numberField($(`${k}-in`), { min, max, onChange: (x) => { if (x !== null) change(x); } });
  $(`${k}-in`).addEventListener("blur", () => fill(k));
}
boxes.sd = numberField($("sd-in"), { min: SD[0], max: SD[1], onChange: (x) => { if (x === null && $("sd-in").value.trim()) return; st.sd = x === null ? null : roundHalfUp(x, 2); render(); } });
$("sd-in").addEventListener("blur", () => fill("sd"));
const typed = (k) => (k === "sd" ? (st.sd === null ? "" : st.sd.toFixed(2)) : fmt(st[k], k === "d" && !st.m ? 0 : 1).replace(MINUS, "-"));
function fill(k) {
  if (document.activeElement !== $(`${k}-in`)) boxes[k].set(typed(k));
}

const put = (id, html) => { $(id).innerHTML = html; };
const press = (id, on) => { for (const b of $(id).children) b.setAttribute("aria-pressed", String(on(b))); };
function render() {
  const w = words(st);
  const before = $("answer").querySelector(".tile")?.textContent;
  put("answer", w.answer());
  const tile = $("answer").querySelector(".tile");
  if (draw && tile.textContent !== before) flip(tile);
  for (const [id, html] of Object.entries({ sum: w.sum(), chance: w.chance(), "ladder-table": w.ladder(), "coach-steps": w.coach, "ladder-you": w.ladderYou, "ladder-robot": w.ladderRobot, impact: w.impact, "speed-note": w.speed, readout: w.readout, "width-note": w.widthNote, "spread-note": w.spreadNote })) put(id === "chance" ? "chance-body" : id, html);
  $("ladder-robot").hidden = !w.ladderRobot;
  $("caption").textContent = w.caption;
  $("chance-lead").textContent = w.chanceLead;
  $("chart-title").textContent = w.chart.title;
  put("chart-facts", w.chart.facts);
  $("chart-note").textContent = w.chart.note;
  const c = { alt: w.chart.title, st: { ...st }, checks };
  if (draw) { draw(w.picture()); chart(c); } else {
    draw = drawLine($("line"), w.picture());
    chart = drawChart($("plot"), c);
  }
  for (const k of ["d", "f", "p"]) dials[k].set(st[k]);
  for (const k of Object.keys(boxes)) fill(k);
  $("d-unit").textContent = st.m ? "m" : "ft";
  press("speed", (b) => b.dataset.speed === st.v);
  press("units", (b) => (b.dataset.unit === "m") === st.m);
  press("spreads", (b) => st.sd === null && b.dataset.spread === st.c);
  history.replaceState(history.state, "", `${location.pathname}?${toQuery(st)}${location.hash}`);
}

put("spreads", PRESETS.map(([k, sd]) => `<button type="button" data-spread="${k}">${SPREADS[k].name}<br>${fmt(sd, 2)}\u00b0</button>`).join(""));
for (const b of $("spreads").children) b.addEventListener("click", () => { st.c = b.dataset.spread; st.sd = null; render(); });
for (const b of $("speed").children) b.addEventListener("click", () => { st.v = b.dataset.speed; render(); });
for (const b of $("units").children) {
  b.addEventListener("click", () => {
    const m = b.dataset.unit === "m";
    if (m === st.m) return;
    st.m = m;
    st.d = setTo.d(m ? st.d * FT : st.d / FT);
    dials.d.setRange(...box(), by.d(), st.d);
    boxes.d.setRange(...box());
    render();
  });
}
render();

// The dotted lines on the chart. Without them the chart still draws.
fetch("data/checks.json").then((r) => (r.ok ? r.json() : null)).then((d) => { checks = d; if (d) render(); }).catch(() => {});
