/*
 * The weather page: reads the address and the controls, then puts the words from words.js on screen. The address
 * keys are listed there. more=1 in an old link opens the settings, and a new link never writes it.
 */
import { flip, numberField, typedSlider } from "../assets/js/dd.js";
import { drawLanding } from "../assets/js/pictures/landing.js";
import { loadModel } from "../ball-flight/flight.js";
import { ELEV_FT_RANGE, FT_TO_M, TEMP_F_RANGE, fToC } from "./air.js";
import { drawChart } from "./chart.js";
import { HPA, PRESSURE_INHG, parseQuery, toQuery, words } from "./words.js";

const $ = (id) => document.getElementById(id);
const clamp = (v, [lo, hi]) => Math.min(hi, Math.max(lo, v));
let model, st, picture, charts, speed;

function render() {
  const w = words(st, model);
  const before = $("answer").querySelector(".tile")?.textContent;
  $("answer").innerHTML = w.answer();
  const tile = $("answer").querySelector(".tile");
  if (tile.textContent !== before) flip(tile);
  $("card-table").innerHTML = w.card();
  $("card-day").textContent = `${w.conditions()}. ${new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}.`;
  $("card-note").textContent = w.footnote;
  $("air-line").textContent = w.airLine();
  $("trap").hidden = !w.trap();
  $("trap-text").textContent = w.trap();
  for (const [id, on] of [["player", st.p], ["units", st.u], ["pressure-kind", kind]]) for (const b of $(id).children) b.setAttribute("aria-pressed", String(b.dataset.v === on));
  $("speed-reset").hidden = st.cs === null;
  if (picture) picture(w.picture()); else picture = drawLanding($("flight"), w.picture());
  if ($("why").open) renderCharts(w);
  const q = toQuery(st);
  history.replaceState(history.state, "", `${location.pathname}${q ? `?${q}` : ""}${location.hash}`);
  $("card-link").textContent = location.href.replace(location.hash, "");
}

function renderCharts(w = words(st, model)) {
  const c = w.charts();
  for (const id of ["temp", "elev"]) $(`${id}-title`).textContent = c[id].title;
  for (const id of ["who-10", "who-1k"]) $(id).textContent = c.who;
  $("per-10").textContent = c.per10;
  $("per-1k").textContent = c.per1k;
  if (charts) { charts.temp(c.temp); charts.elev(c.elev); } else charts = { temp: drawChart($("temp-chart"), c.temp), elev: drawChart($("elev-chart"), c.elev) };
}

// ---------------------------------------------------------------- the day, kept in US units

function buildDay() {
  const metric = st.u === "metric";
  const [t, f] = metric ? [fToC, (c) => (c * 9) / 5 + 32] : [(v) => v, (v) => v];
  const [e, ft] = metric ? [(v) => v * FT_TO_M, (m) => m / FT_TO_M] : [(v) => v, (v) => v];
  typedSlider($("temp"), { value: t(st.t), min: t(TEMP_F_RANGE[0]), max: t(TEMP_F_RANGE[1]), decimals: 1, label: "Temperature", unit: metric ? "\u00b0C" : "\u00b0F", onChange(v) { st.t = clamp(f(v), TEMP_F_RANGE); render(); } });
  typedSlider($("elev"), { value: e(st.e), min: e(ELEV_FT_RANGE[0]), max: e(ELEV_FT_RANGE[1]), step: metric ? 50 : 100, label: "Elevation", unit: metric ? "m" : "ft", onChange(v) { st.e = clamp(ft(v), ELEV_FT_RANGE); render(); } });
}
const preset = () => model.preset(st.c, st.p).clubSpeed;
function buildSpeed() {
  const [min, max] = model.domain.club_speed_mph;
  speed = typedSlider($("club-speed"), { value: st.cs ?? preset(), min, max, decimals: 1, label: "Club speed", unit: "mph", onChange(v) { st.cs = v; render(); } });
}
// A new club or player starts at its own average speed.
function dropSpeed() { st.cs = null; speed.setRange(...model.domain.club_speed_mph, preset()); }

// ---------------------------------------------------------------- pressure: which kind, and the reading

let kind = "none", reading;
const shown = (inHg) => (st.u === "metric" ? String(Math.round(inHg * HPA)) : inHg.toFixed(2));
function buildPressure() {
  const metric = st.u === "metric";
  const now = st.al ?? st.ps;
  $("reading-label").textContent = `Pressure, ${metric ? "hPa" : "inHg"}`;
  reading.setRange(...(metric ? [600, 1090] : PRESSURE_INHG));
  reading.set(now ? shown(now) : "");
  $("reading-field").hidden = kind === "none";
}
function setPressure(inHg) {
  st.al = kind === "al" ? inHg : null;
  st.ps = kind === "ps" ? inHg : null;
}

function start() {
  st = parseQuery(location.search, model);
  kind = st.ps ? "ps" : st.al ? "al" : "none";
  if (new URLSearchParams(location.search).get("more") === "1") $("settings").open = true;
  $("club").value = st.c;
  $("club").addEventListener("change", () => { st.c = $("club").value; dropSpeed(); render(); });
  buildDay();
  buildSpeed();
  $("speed-reset").addEventListener("click", () => { dropSpeed(); render(); });
  typedSlider($("humidity"), { value: st.h, min: 0, max: 100, step: 5, label: "Humidity", unit: "%", onChange(v) { st.h = v; render(); } });
  reading = numberField($("reading"), { min: PRESSURE_INHG[0], max: PRESSURE_INHG[1], onChange(v) {
    setPressure(v === null ? null : clamp(st.u === "metric" ? v / HPA : v, PRESSURE_INHG));
    render();
  } });
  buildPressure();
  const pick = (id, set) => $(id).addEventListener("click", (e) => { const v = e.target.closest("button")?.dataset.v; if (v) { set(v); render(); } });
  pick("player", (v) => { st.p = v; dropSpeed(); });
  pick("units", (v) => { st.u = v; buildDay(); buildPressure(); });
  pick("pressure-kind", (v) => { const now = st.al ?? st.ps; kind = v; setPressure(now); buildPressure(); if (v !== "none" && !now) $("reading").focus(); });
  $("trap-fix").addEventListener("click", () => { const now = st.ps; kind = "al"; setPressure(now); buildPressure(); render(); });
  $("card-table").addEventListener("click", (e) => {
    const id = e.target.closest("tr")?.dataset.club;
    if (!id || id === st.c) return;
    st.c = $("club").value = id;
    dropSpeed();
    render();
  });
  $("why").addEventListener("toggle", () => { if ($("why").open) renderCharts(); });
  // The yardage card prints alone.
  for (const b of document.querySelectorAll("[data-print-card]")) b.addEventListener("click", () => { $("card").open = true; document.body.classList.add("is-card-only"); print(); });
  addEventListener("afterprint", () => document.body.classList.remove("is-card-only"));
  render();
}

loadModel().then((m) => { model = m; }, () => { $("app-error").hidden = false; }).then(() => model && start());
