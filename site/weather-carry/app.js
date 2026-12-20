/*
 * Weather and altitude carry adjuster page (release 005).
 *
 * URL state (CONTRACT.md): t air temperature F, e elevation ft, h humidity %,
 * ps station pressure inHg, al altimeter setting inHg (from a weather app),
 * p player, c club, cs club speed for the selected club (mph), u units
 * (us | metric, display only), more=1 opens the More row. Keys stay in US units.
 *
 * Every carry on the page comes from carry.js clubTable (the JS port of
 * carry.club_table, checked by tests/parity.mjs). Field figures are typed in
 * index.html with their S-numbers from SOURCES.md.
 */
import { loadModel } from "../ball-flight/flight.js";
import * as A from "./air.js";
import { clubTable, presetLaunch, fly } from "./carry.js";

const PLAYERS = ["pga", "lpga", "amateur"];
const PLAYER_NAME = { pga: "PGA Tour", lpga: "LPGA Tour", amateur: "Amateur" };
const DEF = { t: 70, e: 0, h: 50, p: "amateur", c: "7i", u: "us" };
const YD_TO_M = 0.9144;
const HPA_PER_INHG = A.INHG_PA / 100;
const MINUS = "\u2212";

const $ = (id) => document.getElementById(id);
const state = { ...DEF, ps: null, al: null, cs: null, more: false, pkind: "none" };
let model = null;
let clubName = {};
let clubIds = [];
const lc = (club) => clubName[club].toLowerCase(); // club name inside a sentence

// ---------------------------------------------------------------------------
// Number formatting
// ---------------------------------------------------------------------------
const fmtInt = (v) => Math.round(v).toLocaleString("en-US");
function fixed(v, d) {
  const s = Math.abs(v).toFixed(d);
  return (v < 0 && Number(s) !== 0 ? MINUS : "") + s;
}
function signed(v, d) {
  const s = Math.abs(v).toFixed(d);
  if (Number(s) === 0) return (0).toFixed(d);
  return (v < 0 ? MINUS : "+") + s;
}
const metric = () => state.u === "metric";
const dist = (yd) => (metric() ? yd * YD_TO_M : yd);
const distUnit = () => (metric() ? "m" : "yd");
const tempDisp = (f) => (metric() ? A.fToC(f) : f);
const tempUnit = () => (metric() ? "C" : "F");
const elevDisp = (ft) => (metric() ? ft * A.FT_TO_M : ft);
const elevUnit = () => (metric() ? "m" : "ft");
function tempText(f) {
  const v = tempDisp(f);
  const r = Math.round(v * 10) / 10;
  return (Number.isInteger(r) ? fixed(r, 0) : fixed(r, 1)) + "\u00a0" + tempUnit();
}
function elevText(ft) {
  const v = elevDisp(ft);
  if (Math.round(v) === 0) return "sea level";
  return (v < 0 ? MINUS : "") + fmtInt(Math.abs(v)) + "\u00a0" + elevUnit();
}
function pressText(inhg) {
  return metric() ? `${fmtInt(inhg * HPA_PER_INHG)}\u00a0hPa` : `${inhg.toFixed(2)}\u00a0inHg`;
}
function inputNum(v, d) {
  const r = Math.round(v * 10 ** d) / 10 ** d;
  return String(r).replace("-", MINUS);
}

// ---------------------------------------------------------------------------
// URL state
// ---------------------------------------------------------------------------
function num(params, key) {
  if (!params.has(key)) return null;
  const v = Number(params.get(key));
  return Number.isFinite(v) ? v : null;
}
const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);

function readUrl() {
  const q = new URLSearchParams(location.search);
  const t = num(q, "t");
  if (t !== null) state.t = clamp(t, ...A.TEMP_F_RANGE);
  const e = num(q, "e");
  if (e !== null) state.e = clamp(e, ...A.ELEV_FT_RANGE);
  const h = num(q, "h");
  if (h !== null) state.h = clamp(h, 0, 100);
  const ps = num(q, "ps");
  const al = num(q, "al");
  if (ps !== null && ps > 0) {
    state.ps = ps;
    state.pkind = "ps";
  } else if (al !== null && al > 0) {
    state.al = al;
    state.pkind = "al";
  }
  if (PLAYERS.includes(q.get("p"))) state.p = q.get("p");
  if (clubIds.includes(q.get("c"))) state.c = q.get("c");
  const cs = num(q, "cs");
  if (cs !== null) {
    const [lo, hi] = model.domain.club_speed_mph;
    state.cs = clamp(cs, lo, hi);
  }
  if (q.get("u") === "metric") state.u = "metric";
  state.more = q.get("more") === "1";
}

function writeUrl() {
  const q = new URLSearchParams();
  const r1 = (v) => String(Math.round(v * 10) / 10);
  if (state.t !== DEF.t) q.set("t", r1(state.t));
  if (state.e !== DEF.e) q.set("e", String(Math.round(state.e)));
  if (state.h !== DEF.h) q.set("h", String(Math.round(state.h)));
  if (state.pkind === "ps" && state.ps) q.set("ps", state.ps.toFixed(2));
  if (state.pkind === "al" && state.al) q.set("al", state.al.toFixed(2));
  if (state.p !== DEF.p) q.set("p", state.p);
  if (state.c !== DEF.c) q.set("c", state.c);
  if (state.cs !== null) q.set("cs", r1(state.cs));
  if (state.u !== DEF.u) q.set("u", state.u);
  if (state.more) q.set("more", "1");
  const s = q.toString();
  history.replaceState(null, "", s ? `?${s}` : location.pathname);
}

// ---------------------------------------------------------------------------
// Model calls
// ---------------------------------------------------------------------------
function cond(extra = {}) {
  const c = { tempF: state.t, elevFt: state.e, rh: state.h / 100 };
  if (state.pkind === "ps" && state.ps) c.stationPa = state.ps * A.INHG_PA;
  if (state.pkind === "al" && state.al) c.altimeterInHg = state.al;
  return { ...c, ...extra };
}
const speeds = () => (state.cs !== null ? { [state.c]: state.cs } : {});

function presetSpeed(club) {
  return model.preset(club, state.p).clubSpeed;
}

// ---------------------------------------------------------------------------
// Render
// ---------------------------------------------------------------------------
function setSeg(seg, attr, value) {
  for (const b of seg.querySelectorAll("button")) b.setAttribute("aria-checked", String(b.dataset[attr] === value));
}

function renderInputs() {
  if (document.activeElement !== $("t-input")) $("t-input").value = inputNum(tempDisp(state.t), 1);
  if (document.activeElement !== $("e-input")) $("e-input").value = inputNum(Math.round(elevDisp(state.e)), 0);
  if (document.activeElement !== $("h-input")) $("h-input").value = inputNum(state.h, 0);
  $("t-unit").textContent = tempUnit();
  $("t-lunit").textContent = tempUnit();
  $("e-lunit").textContent = elevUnit();
  $("more-panel").classList.toggle("p-first", state.pkind !== "none");
  $("e-unit").textContent = elevUnit();
  $("range-note").textContent = metric()
    ? `${MINUS}6.7 to 43.3\u00a0C, ${MINUS}30 to 3,048\u00a0m.`
    : `20 to 110\u00a0F, ${MINUS}100 to 10,000\u00a0ft.`;
  setSeg($("units-seg"), "u", state.u);
  setSeg($("player-seg"), "p", state.p);
  setSeg($("pkind-seg"), "k", state.pkind);
  $("more-toggle").setAttribute("aria-expanded", String(state.more));
  $("more-panel").hidden = !state.more;
  $("club-select").value = state.c;

  const cs = state.cs !== null ? state.cs : presetSpeed(state.c);
  if (document.activeElement !== $("cs-input")) $("cs-input").value = inputNum(cs, 1);
  $("cs-club").textContent = `${clubName[state.c]}${state.cs === null ? ", preset speed" : ""}`;
  $("cs-reset").hidden = state.cs === null;

  const pk = state.pkind;
  $("p-row").hidden = pk === "none";
  $("p-unit").textContent = metric() ? "hPa" : "inHg";
  const pv = pk === "ps" ? state.ps : pk === "al" ? state.al : null;
  if (document.activeElement !== $("p-input")) {
    $("p-input").value = pv ? (metric() ? fmtInt(pv * HPA_PER_INHG).replace(",", "") : pv.toFixed(2)) : "";
  }
  $("p-input").placeholder = pk === "al" ? (metric() ? "1013" : "29.92") : "";
  $("p-kind").textContent = pk === "al"
    ? "Altimeter setting from a weather app, corrected to sea level. Converted to your elevation."
    : pk === "ps" ? "Station pressure: measured at the course, not corrected to sea level." : "";
  renderTrapWarning();
}

function renderTrapWarning() {
  const w = $("p-warn");
  // A station entry near sea-level pressure at a course well above sea level is the trap.
  if (state.pkind === "ps" && state.ps && state.e >= 1000) {
    const stdInHg = A.standardPressure(state.e * A.FT_TO_M) / A.INHG_PA;
    if (state.ps > stdInHg * 1.04) {
      w.hidden = false;
      w.innerHTML = "";
      w.append(`At ${elevText(state.e)} the station pressure sits near ${pressText(stdInHg)}. ${pressText(state.ps)} looks like a weather app's sea-level reading.`);
      const b = document.createElement("button");
      b.type = "button";
      b.className = "link-btn";
      b.textContent = "Use it as a weather-app reading";
      b.addEventListener("click", () => {
        state.al = state.ps;
        state.ps = null;
        state.pkind = "al";
        update();
      });
      w.append(" ", b);
      return;
    }
  }
  w.hidden = true;
}

function conditionsLine(withDate) {
  const parts = [tempText(state.t), elevText(state.e), `${Math.round(state.h)}% humidity`];
  if (state.pkind === "al" && state.al) parts.push(`weather-app pressure ${pressText(state.al)}`);
  else if (state.pkind === "ps" && state.ps) parts.push(`station pressure ${pressText(state.ps)}`);
  else parts.push("standard pressure");
  parts.push(PLAYER_NAME[state.p]);
  if (state.cs !== null) parts.push(`${lc(state.c)} at ${fixed(state.cs, 0)}\u00a0mph`);
  if (withDate) {
    parts.push(new Date().toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" }));
  }
  return parts.join(" \u00b7 ");
}

function renderHeadline(rows, air) {
  const r = rows.find((x) => x.club === state.c);
  const name = lc(state.c);
  const ch = dist(r.change_yd);
  const u = distUnit();
  const hl = $("hl-text");
  hl.innerHTML = "";
  const abs = Math.abs(ch);
  if (abs < 0.05) {
    hl.append(`Your ${name} carries the same as on a standard day`);
  } else {
    const span = document.createElement("span");
    span.className = ch < 0 ? "dir-loss" : "dir-gain";
    span.textContent = `${abs.toFixed(1)}\u00a0${u} ${ch < 0 ? "shorter" : "longer"}`;
    hl.append(`Your ${name} carries `, span, " today");
  }
  $("hl-player").textContent = `${PLAYER_NAME[state.p]}${state.cs !== null ? `, ${fixed(state.cs, 0)} mph` : ""}`;
  $("hl-today").textContent = `${fixed(dist(r.today_yd), 1)} ${u}`;
  $("hl-std").textContent = `${fixed(dist(r.standard_yd), 1)} ${u}`;
  const chEl = $("hl-change");
  chEl.textContent = `${signed(ch, 1)} ${u}`;
  chEl.className = abs < 0.05 ? "" : ch < 0 ? "loss" : "gain";

  // "Plays like": the club whose standard-day carry sits nearest today's carry.
  let best = r;
  for (const x of rows) if (Math.abs(x.standard_yd - r.today_yd) < Math.abs(best.standard_yd - r.today_yd)) best = x;
  $("hl-plays").textContent = best.club !== r.club
    ? `Flies like a standard-day ${lc(best.club)} (${fixed(dist(best.standard_yd), 0)} ${u}).`
    : "";

  const ratio = air.density / A.STANDARD_DAY.density;
  $("air-line").textContent = `Air today ${air.density.toFixed(3)} kg/m\u00b3, ${(100 * ratio).toFixed(1)}% of the standard day (${A.STANDARD_DAY.density.toFixed(3)}). ` +
    `Pressure ${pressText(air.pressurePa / A.INHG_PA)}${state.pkind === "none" ? ", standard for the elevation" : ""}.`;
}

function renderTable(rows) {
  const body = $("carry-body");
  body.innerHTML = "";
  const u = distUnit();
  for (const id of ["th-u1", "th-u2", "th-u3"]) $(id).textContent = u;
  for (const r of rows) {
    const tr = document.createElement("tr");
    tr.dataset.club = r.club;
    if (r.club === state.c) tr.className = "sel";
    const ch = dist(r.change_yd);
    const cls = Math.abs(ch) < 0.05 ? "" : ch < 0 ? " loss" : " gain";
    const tdName = document.createElement("td");
    tdName.className = "club-name";
    tdName.textContent = clubName[r.club] + (state.p === "lpga" && r.club === "3i" ? "*" : "");
    tr.append(tdName);
    const cells = [
      ["num", fixed(dist(r.standard_yd), 0)],
      ["num today", fixed(dist(r.today_yd), 0)],
      ["num" + cls, signed(ch, 1)],
      ["num pct" + cls, signed(r.change_pct, 1)],
    ];
    for (const [c, txt] of cells) {
      const td = document.createElement("td");
      td.className = c;
      td.textContent = txt;
      tr.append(td);
    }
    tr.addEventListener("click", () => {
      if (state.c !== r.club) {
        state.c = r.club;
        state.cs = null;
        update();
      }
    });
    body.append(tr);
  }
  $("card-cond").textContent = conditionsLine(true);
  $("lpga-note").hidden = state.p !== "lpga";
  $("print-foot").textContent = `Standard day: 70 F, sea level, 50% humidity. Carry from the Dogleg Data ball flight model (modeled). ${location.href}`;
}

// ---------------------------------------------------------------------------
// SVG helpers
// ---------------------------------------------------------------------------
const NS = "http://www.w3.org/2000/svg";
function el(name, attrs, text) {
  const e = document.createElementNS(NS, name);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (text !== undefined) e.textContent = text;
  return e;
}
function clearSvg(svg) {
  for (const c of [...svg.childNodes]) if (c.nodeName !== "desc") svg.removeChild(c);
}
function niceStep(span, target) {
  const raw = span / target;
  const p = 10 ** Math.floor(Math.log10(raw));
  const m = raw / p;
  return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p;
}

function renderProfile(flights) {
  const svg = $("profile-svg");
  clearSvg(svg);
  const W = 600, H = 230, L = 20, R = 20, T = 26, B = 34;
  const fs = flights.standard, ft = flights.today;
  const xMax = Math.max(fs.carry, ft.carry) * 1.04;
  const zMax = Math.max(fs.maxHeight, ft.maxHeight) * 1.25;
  const sx = (x) => L + (dist(x) / dist(xMax)) * (W - L - R);
  const sz = (z) => H - B - (z / zMax) * (H - T - B);
  const step = niceStep(dist(xMax), 6);
  for (let v = 0; v <= dist(xMax) + 1e-9; v += step) {
    const x = L + (v / dist(xMax)) * (W - L - R);
    svg.append(el("line", { x1: x, x2: x, y1: T, y2: H - B, stroke: "#E2D8C6", "stroke-width": 1 }));
    svg.append(el("text", { x, y: H - B + 18, "text-anchor": "middle", "font-size": 16, fill: "#665A4B" }, fmtInt(v)));
  }
  svg.append(el("text", { x: W - R, y: T + 4, "text-anchor": "end", "font-size": 16, fill: "#665A4B" }, `carry, ${distUnit()}`));
  svg.append(el("line", { x1: L, x2: W - R, y1: H - B, y2: H - B, stroke: "#1C1B18", "stroke-width": 1.5 }));
  const path = (f) => {
    let d = "";
    for (let i = 0; i < f.x.length; i++) d += `${i ? "L" : "M"}${sx(f.x[i]).toFixed(1)},${sz(f.z[i]).toFixed(1)}`;
    return d;
  };
  svg.append(el("path", { d: path(fs), fill: "none", stroke: "#4A4437", "stroke-width": 2, "stroke-dasharray": "6 4" }));
  svg.append(el("path", { d: path(ft), fill: "none", stroke: "#C05A36", "stroke-width": 3 }));
  const u = distUnit();
  svg.append(el("circle", { cx: sx(fs.carry), cy: H - B, r: 4, fill: "#4A4437" }));
  svg.append(el("circle", { cx: sx(ft.carry), cy: H - B, r: 4.5, fill: "#C05A36" }));
  $("lg-std").textContent = `Standard day, carry ${fixed(dist(fs.carry), 1)} ${u}`;
  $("lg-today").textContent = `Today, carry ${fixed(dist(ft.carry), 1)} ${u}`;
  $("profile-desc").textContent = `Side view of the ${clubName[state.c]}: standard day carry ${fixed(dist(fs.carry), 0)} ${u}, today ${fixed(dist(ft.carry), 0)} ${u}.`;
}

/** One "Why" panel: model change line, field band, today's marker. */
function renderPanel(svg, pts, band, xLabel, todayX, todayLabel) {
  clearSvg(svg);
  const W = 520, H = 250, L = 46, R = 26, T = 24, B = 38;
  const xs = pts.map((p) => p[0]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  const ys = pts.map((p) => p[1]).concat(band.map((b) => b[1]), band.map((b) => b[2]), [0]);
  let y0 = Math.min(...ys), y1 = Math.max(...ys);
  const pad = (y1 - y0) * 0.08 || 1;
  y0 -= pad;
  y1 += pad;
  const sx = (x) => L + ((x - x0) / (x1 - x0)) * (W - L - R);
  const sy = (y) => T + ((y1 - y) / (y1 - y0)) * (H - T - B);
  const ys_ = niceStep(y1 - y0, 5);
  for (let v = Math.ceil(y0 / ys_) * ys_; v <= y1; v += ys_) {
    const y = sy(v);
    svg.append(el("line", { x1: L, x2: W - R, y1: y, y2: y, stroke: Math.abs(v) < 1e-9 ? "#1C1B18" : "#E2D8C6", "stroke-width": Math.abs(v) < 1e-9 ? 1.2 : 1 }));
    svg.append(el("text", { x: L - 6, y: y + 4, "text-anchor": "end", "font-size": 12, fill: "#665A4B" }, signed(v, ys_ < 1 ? 1 : 0)));
  }
  const xs_ = niceStep(x1 - x0, 6);
  for (let v = Math.ceil(x0 / xs_) * xs_; v <= x1 + 1e-9; v += xs_) {
    svg.append(el("text", { x: sx(v), y: H - B + 16, "text-anchor": "middle", "font-size": 12, fill: "#665A4B" }, fmtInt(v).replace("-", MINUS)));
  }
  svg.append(el("text", { x: W - R, y: H - 4, "text-anchor": "end", "font-size": 12, fill: "#665A4B" }, xLabel));
  svg.append(el("text", { x: L - 6, y: 12, "text-anchor": "end", "font-size": 12, fill: "#665A4B" }, distUnit()));
  let d = "";
  band.forEach((b, i) => (d += `${i ? "L" : "M"}${sx(b[0]).toFixed(1)},${sy(b[2]).toFixed(1)}`));
  for (let i = band.length - 1; i >= 0; i--) d += `L${sx(band[i][0]).toFixed(1)},${sy(band[i][1]).toFixed(1)}`;
  svg.append(el("path", { d: d + "Z", fill: "rgba(91,127,166,.20)", stroke: "rgba(70,98,138,.55)", "stroke-width": 1 }));
  if (todayX >= x0 && todayX <= x1) {
    const x = sx(todayX);
    svg.append(el("line", { x1: x, x2: x, y1: T, y2: H - B, stroke: "#7D362E", "stroke-width": 1, "stroke-dasharray": "3 3" }));
    const right = x < (W - L) * 0.7;
    svg.append(el("text", { x: x + (right ? 5 : -5), y: T - 8, "text-anchor": right ? "start" : "end", "font-size": 12, fill: "#7D362E" }, todayLabel));
  }
  let m = "";
  pts.forEach((p, i) => (m += `${i ? "L" : "M"}${sx(p[0]).toFixed(1)},${sy(p[1]).toFixed(1)}`));
  svg.append(el("path", { d: m, fill: "none", stroke: "#C05A36", "stroke-width": 3, "stroke-linejoin": "round" }));
}

function renderWhy() {
  const ln = presetLaunch(model, state.c, state.p, state.cs);
  const std = fly(model, ln, A.STANDARD_DAY).carry;
  const carryAt = (tempF, elevFt) => fly(model, ln, A.conditions({ tempF, elevFt })).carry;
  const name = lc(state.c);
  const tp = [], tb = [];
  for (let f = 20; f <= 110; f += 5) {
    const x = metric() ? A.fToC(f) : f;
    tp.push([x, dist(carryAt(f, 0) - std)]);
    tb.push([x, dist(((f - 70) / 10) * (f < 70 ? 2.5 : 1.0)), dist(((f - 70) / 10) * (f < 70 ? 1.0 : 2.5))]);
  }
  const ep = [], eb = [];
  for (let ft = 0; ft <= 10000; ft += 500) {
    const x = metric() ? ft * A.FT_TO_M : ft;
    ep.push([x, dist(carryAt(70, ft) - std)]);
    eb.push([x, dist(std * 0.0116 * (ft / 1000)), dist(std * 0.012 * (ft / 1000))]);
  }
  const tx = metric() ? A.fToC(state.t) : state.t;
  const ex = metric() ? state.e * A.FT_TO_M : state.e;
  renderPanel($("fig-temp"), tp, tb, metric() ? "air temperature, C" : "air temperature, F", tx, `today ${tempText(state.t)}`);
  renderPanel($("fig-elev"), ep, eb, metric() ? "elevation, m" : "elevation, ft", ex, `today ${elevText(state.e)}`);
  $("ft-title").textContent = `Change vs temperature, sea level`;
  $("fe-title").textContent = `Change vs elevation, ${tempText(70)}`;
  for (const n of document.querySelectorAll(".fk-club")) n.textContent = `${name}, ${PLAYER_NAME[state.p]}`;
  const per10 = (carryAt(80, 0) - carryAt(60, 0)) / 2;
  const per1k = carryAt(70, 1000) - std;
  $("m10-club").textContent = `${name}, ${PLAYER_NAME[state.p]}`;
  $("m10-val").textContent = `${per10.toFixed(2)}\u00a0yd`;
  $("m1k-club").textContent = `${name}, ${PLAYER_NAME[state.p]}`;
  $("m1k-val").textContent = `${per1k.toFixed(2)}\u00a0yd (${((100 * per1k) / std).toFixed(2)}%)`;
  $("fig-temp-desc").textContent = `The model's ${name} gains ${per10.toFixed(2)} yd per 10 F at sea level. The shaded field band runs 1 to 2.5 yd per 10 F and includes ball temperature.`;
  $("fig-elev-desc").textContent = `The model's ${name} gains ${per1k.toFixed(2)} yd per 1,000 ft at 70 F. The shaded field band runs 1.16 to 1.2% per 1,000 ft.`;
  $("why-cond").textContent = `Your ${name} today: ${conditionsLine(false)}.`;
}

function update() {
  let res;
  try {
    res = clubTable(model, state.p, cond(), speeds(), state.c);
  } catch (err) {
    // Out-of-range input: show the range in clay and keep the last good result.
    $("range-note").classList.add("warn");
    return;
  }
  $("range-note").classList.remove("warn");
  renderInputs();
  renderHeadline(res.rows, res.air);
  renderTable(res.rows);
  renderProfile(res.rows.find((r) => r.club === state.c).flights);
  renderWhy();
  writeUrl();
}

// ---------------------------------------------------------------------------
// Wiring
// ---------------------------------------------------------------------------
const STEP = {
  t: () => (metric() ? 5 / 9 : 1),
  e: () => (metric() ? 50 / A.FT_TO_M : 100),
  h: () => 5,
  cs: () => 1,
};

function fromDisplay(key, v) {
  if (key === "t") return metric() ? (v * 9) / 5 + 32 : v;
  if (key === "e") return metric() ? v / A.FT_TO_M : v;
  return v;
}

function setValue(key, v) {
  if (key === "t") state.t = clamp(Math.round(v * 10) / 10, ...A.TEMP_F_RANGE);
  else if (key === "e") state.e = clamp(Math.round(v), ...A.ELEV_FT_RANGE);
  else if (key === "h") state.h = clamp(Math.round(v), 0, 100);
  else if (key === "cs") {
    const [lo, hi] = model.domain.club_speed_mph;
    state.cs = clamp(Math.round(v * 10) / 10, lo, hi);
  }
}

function current(key) {
  if (key === "cs") return state.cs !== null ? state.cs : presetSpeed(state.c);
  return state[key];
}

function parseInput(s) {
  const v = Number(String(s).replace(MINUS, "-").replace(/,/g, "").trim());
  return s.trim() !== "" && Number.isFinite(v) ? v : null;
}

function wire() {
  for (const st of document.querySelectorAll(".stepper")) {
    const key = st.dataset.key;
    const input = st.querySelector("input");
    for (const b of st.querySelectorAll(".step")) {
      b.addEventListener("click", () => {
        const dir = Number(b.dataset.dir);
        let v = current(key) + dir * STEP[key]();
        if (key === "t" && metric()) v = (Math.round(A.fToC(v)) * 9) / 5 + 32; // land on whole degrees C
        if (key === "e" && metric()) v = Math.round((v * A.FT_TO_M) / 50) * 50 / A.FT_TO_M;
        setValue(key, v);
        update();
      });
    }
    const commit = () => {
      const v = parseInput(input.value);
      if (v !== null) setValue(key, key === "t" || key === "e" ? fromDisplay(key, v) : v);
      input.blur();
      update();
    };
    input.addEventListener("change", commit);
    input.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") commit();
    });
  }
  $("units-seg").addEventListener("click", (ev) => {
    const b = ev.target.closest("button");
    if (!b) return;
    state.u = b.dataset.u;
    update();
  });
  $("player-seg").addEventListener("click", (ev) => {
    const b = ev.target.closest("button");
    if (!b) return;
    state.p = b.dataset.p;
    state.cs = null;
    update();
  });
  $("pkind-seg").addEventListener("click", (ev) => {
    const b = ev.target.closest("button");
    if (!b) return;
    const k = b.dataset.k;
    const prev = state.pkind === "ps" ? state.ps : state.pkind === "al" ? state.al : null;
    state.pkind = k;
    state.ps = k === "ps" ? prev : null;
    state.al = k === "al" ? prev : null;
    update();
    if (k !== "none" && !prev) $("p-input").focus();
  });
  const pCommit = () => {
    const v = parseInput($("p-input").value);
    const inhg = v === null || v <= 0 ? null : metric() ? v / HPA_PER_INHG : v;
    // Accept a plausible reading only (about 600 to 1,090 hPa).
    const ok = inhg !== null && inhg >= 17.7 && inhg <= 32.2;
    if (state.pkind === "ps") state.ps = ok ? inhg : null;
    if (state.pkind === "al") state.al = ok ? inhg : null;
    $("p-input").blur();
    update();
  };
  $("p-input").addEventListener("change", pCommit);
  $("p-input").addEventListener("keydown", (ev) => {
    if (ev.key === "Enter") pCommit();
  });
  $("cs-reset").addEventListener("click", () => {
    state.cs = null;
    update();
  });
  $("club-select").addEventListener("change", (ev) => {
    state.c = ev.target.value;
    state.cs = null;
    update();
  });
  $("more-toggle").addEventListener("click", () => {
    state.more = !state.more;
    update();
  });
  $("print-btn").addEventListener("click", () => window.print());
  $("share-btn").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      $("copy-status").textContent = "Link copied";
    } catch {
      $("copy-status").textContent = "Copy the address bar";
    }
    setTimeout(() => ($("copy-status").textContent = ""), 2500);
  });
}

async function main() {
  try {
    model = await loadModel(new URL("../ball-flight/data/", import.meta.url));
  } catch (err) {
    $("app-loading").hidden = true;
    $("app-error").hidden = false;
    return;
  }
  clubIds = model.clubs.map((c) => c.id);
  clubName = Object.fromEntries(model.clubs.map((c) => [c.id, c.name]));
  const sel = $("club-select");
  for (const c of model.clubs) sel.append(new Option(c.name, c.id));
  readUrl();
  wire();
  $("app-loading").hidden = true;
  $("tool").hidden = false;
  $("why").hidden = false;
  update();
  if (location.hash) document.querySelector(location.hash)?.scrollIntoView();
}

main();
