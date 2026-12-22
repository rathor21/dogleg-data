/*
 * Tool 010, tee height lab: the page. Reads the URL state, runs view.js on tee.js and the ball flight
 * lab's model (site/ball-flight/flight.js and its data, read only), and draws the side view, the face,
 * the levers, the check panel, the US Open strip and the rule of thumb picture.
 */

import { loadModel } from "../ball-flight/flight.js";
import { createTee, MM_PER_IN, TEE_INPUT_IN, CLUB_SPEED_MPH, ATTACK_DEG, STRIKE_UP_MM, FACE_HEIGHT_MM, BALL_RADIUS_IN } from "./tee.js";
import { parseQuery, toQuery, pageView, MINUS } from "./view.js";

const $ = (id) => document.getElementById(id);
const SVGNS = "http://www.w3.org/2000/svg";
const US_OPEN = { lo: 0.881, hi: 1.669, mean: 1.3 }; // S4

let tee = null;
let st = null;
let tLinked = true; // the new tee follows the usual tee until the slider moves

// ------------------------------------------------------------------ helpers

function svgEl(tag, attrs, text) {
  const e = document.createElementNS(SVGNS, tag);
  const style = [];
  for (const [k, v] of Object.entries(attrs || {})) {
    // CSS custom properties go through style: presentation attributes do not resolve var() everywhere.
    if ((k === "fill" || k === "stroke") && String(v).startsWith("var(")) style.push(`${k}:${v}`);
    else e.setAttribute(k, String(v));
  }
  if (style.length) e.setAttribute("style", style.join(";"));
  if (text !== undefined) e.textContent = text;
  return e;
}
function clearSvg(svg) {
  for (const n of [...svg.childNodes]) if (n.nodeName !== "title") svg.removeChild(n);
}
function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
}
const NUM_RE = /^[+-]?(\d+(\.\d*)?|\.\d+)$/;
function parseNum(s) {
  const t = String(s).trim().replace(MINUS, "-");
  if (!NUM_RE.test(t)) return null;
  const x = Number(t);
  return Number.isFinite(x) ? x : null;
}
const round = (x, dp) => Math.round(x * 10 ** dp) / 10 ** dp;
const sourceRef = (id) => `<a class="sref" href="#${id}">${id.toUpperCase()}</a>`;
// "(S4)." stays on one line, brackets tight, like the static citations.
const sources = (ids, tail = "") => `<span class="srcs">(${ids.map(sourceRef).join(", ")})${tail}</span>`;

// ------------------------------------------------------------------ inputs

function fieldText(id, value) {
  const el = $(id);
  if (document.activeElement === el) return;
  el.value = value;
  el.classList.remove("bad");
}

function bindNumber(id, errId, read, write, msg) {
  const el = $(id);
  el.addEventListener("input", () => {
    const raw = el.value.trim();
    const x = raw === "" ? null : parseNum(raw);
    const ok = read(raw, x);
    el.classList.toggle("bad", !ok);
    $(errId).textContent = ok ? "" : msg();
    if (ok) {
      write();
      update();
    }
  });
  el.addEventListener("blur", () => {
    el.classList.remove("bad");
    $(errId).textContent = "";
    renderInputs(pageView(tee, st));
  });
}

function teeFromInput(x) {
  if (x === null) return null;
  const inches = st.mm ? x / MM_PER_IN : x;
  return TEE_INPUT_IN[0] - 1e-9 <= inches && inches <= TEE_INPUT_IN[1] + 1e-9
    ? Math.min(Math.max(inches, TEE_INPUT_IN[0]), TEE_INPUT_IN[1]) : null;
}
const teeRangeMsg = () => (st.mm ? "Type 7 to 63 mm." : "Type 0.25 to 2.5 in.");

function bindInputs() {
  bindNumber("cs-in", "cs-err", (raw, x) => {
    if (x === null || x < CLUB_SPEED_MPH[0] || x > CLUB_SPEED_MPH[1]) return false;
    st.cs = x;
    return true;
  }, () => {}, () => "Type 60 to 130 mph.");

  bindNumber("u-in", "u-err", (raw, x) => {
    const h = teeFromInput(x);
    if (h === null) return false;
    st.u = h;
    if (tLinked) st.t = h;
    return true;
  }, () => {}, teeRangeMsg);

  bindNumber("a-in", "a-err", (raw, x) => {
    if (raw === "") { st.a = null; return true; }
    if (x === null || x < ATTACK_DEG[0] || x > ATTACK_DEG[1]) return false;
    st.a = x;
    return true;
  }, () => {}, () => "Type \u22125 to +6 deg, or leave it empty.");

  bindNumber("sh-in", "sh-err", (raw, x) => {
    if (raw === "") { st.sh = null; return true; }
    if (x === null || x < STRIKE_UP_MM[0] || x > STRIKE_UP_MM[1]) return false;
    st.sh = x;
    return true;
  }, () => {}, () => "Type \u221210 to +10 mm, or leave it empty.");

  bindNumber("fh-in", "fh-err", (raw, x) => {
    if (x === null || x < FACE_HEIGHT_MM[0] || x > FACE_HEIGHT_MM[1]) return false;
    st.fh = x;
    return true;
  }, () => {}, () => "Type 40 to 71.12 mm.");

  $("a-dk").addEventListener("click", () => { st.a = null; $("a-in").value = ""; update(); });
  $("sh-dk").addEventListener("click", () => { st.sh = null; $("sh-in").value = ""; update(); });

  const slider = $("t-in");
  slider.addEventListener("input", () => {
    const x = Number(slider.value);
    st.t = st.mm ? Math.min(Math.max(x / MM_PER_IN, TEE_INPUT_IN[0]), TEE_INPUT_IN[1]) : x;
    tLinked = false;
    update();
  });
  const step = (dir) => {
    const cur = st.mm ? Math.round(st.t * MM_PER_IN) + dir : round(Math.round(st.t * 20) / 20 + dir * 0.05, 2);
    const inches = st.mm ? cur / MM_PER_IN : cur;
    st.t = Math.min(Math.max(inches, TEE_INPUT_IN[0]), TEE_INPUT_IN[1]);
    tLinked = false;
    update();
  };
  $("t-down").addEventListener("click", () => step(-1));
  $("t-up").addEventListener("click", () => step(1));

  const unit = (key, val) => () => { st[key] = val; update(); };
  $("u-in-btn").addEventListener("click", unit("mm", false));
  $("u-mm-btn").addEventListener("click", unit("mm", true));
  $("d-yd-btn").addEventListener("click", unit("m", false));
  $("d-m-btn").addEventListener("click", unit("m", true));
  $("set-in").addEventListener("change", (e) => { st.set = e.target.value; update(); });

  $("copy-btn").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      $("copy-msg").textContent = "Link copied.";
    } catch (e) {
      $("copy-msg").textContent = "Copy the address bar to share.";
    }
  });
}

function renderInputs(v) {
  fieldText("cs-in", v.cs_text);
  fieldText("u-in", v.u_text);
  fieldText("a-in", v.a_text);
  fieldText("sh-in", v.sh_text);
  fieldText("fh-in", v.fh_text);
  $("a-in").placeholder = v.a_default_text;
  $("sh-in").placeholder = "0";
  $("a-dk").setAttribute("aria-pressed", String(st.a === null));
  $("sh-dk").setAttribute("aria-pressed", String(st.sh === null));
  $("u-unit").textContent = v.tee_unit;
  $("u-in-btn").setAttribute("aria-pressed", String(!st.mm));
  $("u-mm-btn").setAttribute("aria-pressed", String(st.mm));
  $("d-yd-btn").setAttribute("aria-pressed", String(!st.m));
  $("d-m-btn").setAttribute("aria-pressed", String(st.m));
  $("set-in").value = st.set;

  const isDefaultU = Math.abs(st.u - 1.3) < 1e-9;
  $("u-hint").innerHTML = isDefaultU
    ? `${v.u_text} ${v.tee_unit} is the 2021 US Open mean ${sources(["s4"], ".")}`
    : `Default 1.3 in: the 2021 US Open mean ${sources(["s4"], ".")}`;

  const slider = $("t-in");
  const lo = st.mm ? 7 : TEE_INPUT_IN[0];
  const hi = st.mm ? 63 : TEE_INPUT_IN[1];
  slider.min = String(lo);
  slider.max = String(hi);
  slider.step = st.mm ? "1" : "0.05";
  slider.value = String(st.mm ? Math.round(st.t * MM_PER_IN) : st.t);
  slider.setAttribute("aria-valuetext", `${v.t_text} ${v.tee_unit}`);
  $("t-val").textContent = `${v.t_text} ${v.tee_unit}`;
  const pos = (inches) => ((st.mm ? inches * MM_PER_IN : inches) - lo) / (hi - lo);
  $("t-usual-mark").style.setProperty("--p", String(Math.min(Math.max(pos(st.u), 0), 1)));
}

// ------------------------------------------------------------------ answer

function renderAnswer(v) {
  const du = v.dist_unit;
  let main;
  if (v.equal) {
    main = `<span class="big">${v.carry_usual_text}</span><span class="du">${du}</span><span class="to">at ${esc(v.u_text)} ${v.tee_unit}</span>`;
  } else if (v.model_ok) {
    const dir = v.carry_change < 0 ? "down" : "up";
    main = `<span class="from">${v.carry_usual_text}</span><span class="to">to</span><span class="big">${v.carry_new_text}</span><span class="du">${du}</span>` +
      `<span class="chg ${dir}">${v.change_text} ${du}</span>`;
  } else {
    main = `<span class="from">${v.carry_usual_text}</span><span class="to">to</span><span class="oor">Outside the model's range</span>`;
  }
  $("ans-main").innerHTML = main;
  $("ans-sub").textContent = v.headline;
  const warn = [];
  if (!v.model_ok) {
    warn.push(`<span>The tee change moves the strike past 15 mm from center or the attack angle past 10 deg, beyond the ball flight model's range.</span>`);
  }
  const outside = [];
  if (!v.u_tested) outside.push(`${outside.length ? "usual" : "Usual"} tee ${esc(v.u_text)} ${v.tee_unit}`);
  if (!v.t_tested && !v.equal) outside.push(`${outside.length ? "new" : "New"} tee ${esc(v.t_text)} ${v.tee_unit}`);
  if (outside.length) {
    warn.push(`<span class="tag tag-warn">Outside the heights the sources cover</span><span>${outside.join(" and ")}; the sources cover 0.6 to 1.669 in ${sources(["s8", "s4"], ".")}</span>`);
  }
  $("ans-warn").innerHTML = warn.join(" ");
  $("set-line-name").textContent = v.set_name;
  $("set-line-sample").textContent = v.set_sample;
}

// ------------------------------------------------------------------ side view

const SIDE = { k: 46, G: 222, bx: 128, W: 360, R: BALL_RADIUS_IN * 46 };

function drawSide(v) {
  const svg = $("side-svg");
  clearSvg(svg);
  const { k, G, bx, R, W } = SIDE;
  const y = (h) => G - h * k;
  const add = (e) => svg.appendChild(e);
  // soil and ground
  add(svgEl("rect", { x: 0, y: G, width: W, height: 34, fill: "var(--soil)" }));
  // ruler
  add(svgEl("line", { x1: 34, y1: G, x2: 34, y2: y(2.5), stroke: "var(--muted)", "stroke-width": 1.5 }));
  const ticks = st.mm ? [0, 10, 20, 30, 40, 50, 60].map((mm) => [mm / MM_PER_IN, String(mm)]) : [0, 0.5, 1, 1.5, 2, 2.5].map((h) => [h, h === 0 ? "0" : h.toFixed(1)]);
  for (const [h, label] of ticks) {
    add(svgEl("line", { x1: 28, y1: y(h), x2: 34, y2: y(h), stroke: "var(--muted)", "stroke-width": 1.5 }));
    if (h > 0) add(svgEl("text", { x: 25, y: y(h) + 4.5, "text-anchor": "end", "font-size": 13, fill: "var(--muted)" }, label));
  }
  add(svgEl("text", { x: 25, y: y(2.5) - 12, "text-anchor": "end", "font-size": 13, fill: "var(--muted)" }, v.tee_unit));
  // US Open band and rule of thumb marker on the ruler
  add(svgEl("rect", { x: 37, y: y(US_OPEN.hi), width: 8, height: (US_OPEN.hi - US_OPEN.lo) * k, fill: "var(--blue-tint)", stroke: "var(--blue)", "stroke-width": 1.2 }));
  const yr = y(v.thumb_in);
  add(svgEl("polygon", { points: `48,${yr} 58,${yr - 6} 58,${yr + 6}`, fill: "var(--clay)" }));
  // usual ball, ghost
  if (!v.equal) {
    add(svgEl("circle", { cx: bx, cy: y(st.u) - R, r: R, fill: "none", stroke: "var(--muted)", "stroke-width": 1.5, "stroke-dasharray": "5 4" }));
  }
  // tee: shank into the ground, cup under the ball
  const top = y(st.t);
  const cupH = Math.min(10, Math.max(4, (G - top) * 0.5));
  add(svgEl("rect", { x: bx - 3.5, y: top + cupH - 1, width: 7, height: G + 26 - top - cupH, fill: "var(--clay-tint)", stroke: "var(--clay-text)", "stroke-width": 1.2 }));
  add(svgEl("path", { d: `M${bx - 15},${top} L${bx + 15},${top} L${bx + 4},${top + cupH} L${bx - 4},${top + cupH} Z`, fill: "var(--clay-tint)", stroke: "var(--clay-text)", "stroke-width": 1.2 }));
  add(svgEl("rect", { x: 0, y: G + 1, width: W, height: 33, fill: "var(--soil)", opacity: 0.6 }));
  add(svgEl("line", { x1: 0, y1: G, x2: W, y2: G, stroke: "var(--ink)", "stroke-width": 2 }));
  // ball
  const cy = top - R;
  add(svgEl("circle", { cx: bx, cy, r: R, fill: "var(--paper)", stroke: "var(--ink)", "stroke-width": 2 }));
  for (const [dx, dy] of [[-16, -14], [0, -20], [16, -14], [-20, 2], [-6, -4], [10, -2], [22, 4], [-12, 14], [4, 16], [18, 18]]) {
    add(svgEl("circle", { cx: bx + dx, cy: cy + dy, r: 2.6, fill: "none", stroke: "var(--line)", "stroke-width": 1.2 }));
  }
  // strike height mark on the ball: the face meets it at the strike point
  // new height dimension
  const dimX = bx + R + 18;
  const arrow = (x, y1, y2, color) => {
    add(svgEl("line", { x1: x, y1, x2: x, y2, stroke: color, "stroke-width": 1.8 }));
    if (y1 - y2 > 12) {
      add(svgEl("path", { d: `M${x - 4.5},${y2 + 8} L${x},${y2} L${x + 4.5},${y2 + 8}`, fill: "none", stroke: color, "stroke-width": 1.8 }));
      add(svgEl("path", { d: `M${x - 4.5},${y1 - 8} L${x},${y1} L${x + 4.5},${y1 - 8}`, fill: "none", stroke: color, "stroke-width": 1.8 }));
    }
  };
  add(svgEl("line", { x1: bx, y1: top, x2: dimX + 6, y2: top, stroke: "var(--ink)", "stroke-width": 1, "stroke-dasharray": "3 3" }));
  arrow(dimX, G, top, "var(--clay-text)");
  const labY = G - top > 24 ? (G + top) / 2 + 5 : top - 8;
  add(svgEl("text", { x: dimX + 8, y: labY, "font-size": 16, "font-weight": 600, fill: "var(--clay-text)" }, `${v.t_text} ${v.tee_unit}`));
  // usual height dimension
  if (!v.equal) {
    const ut = y(st.u);
    const ux = 268;
    add(svgEl("line", { x1: bx + 4, y1: ut, x2: ux + 6, y2: ut, stroke: "var(--muted)", "stroke-width": 1, "stroke-dasharray": "2 4" }));
    arrow(ux, G, ut, "var(--muted)");
    const uy = G - ut > 40 ? (G + ut) / 2 : ut - 24;
    add(svgEl("text", { x: ux + 8, y: uy - 3, "font-size": 13, fill: "var(--ink-soft)" }, "usual"));
    add(svgEl("text", { x: ux + 8, y: uy + 13, "font-size": 14, "font-weight": 600, fill: "var(--ink-soft)" }, `${v.u_text} ${v.tee_unit}`));
  }
  $("side-svg-t").textContent = `Side view: ball teed ${v.t_text} ${v.tee_unit} above the ground to its bottom${v.equal ? "" : `, usual ${v.u_text} ${v.tee_unit} dashed`}.`;
  $("side-thumb").textContent = `${v.thumb_text} ${v.tee_unit} for a ${v.fh_text} mm face`;
  $("side-ctx").textContent = v.equal ? `${v.t_text} ${v.tee_unit}` : `${v.u_text} to ${v.t_text} ${v.tee_unit}`;
}

function drawFace(v) {
  const svg = $("face-svg");
  clearSvg(svg);
  const s = 2.2;
  const cy = 95;
  const h = st.fh * s;
  const add = (e) => svg.appendChild(e);
  add(svgEl("rect", { x: 10, y: cy - h / 2, width: 150, height: h, rx: 30, ry: 26, fill: "var(--ink)" }));
  add(svgEl("rect", { x: 16, y: cy - h / 2 + 6, width: 138, height: h - 12, rx: 25, ry: 21, fill: "#3A3731" }));
  for (const gy of [0.25, 0.4]) {
    add(svgEl("line", { x1: 40, y1: cy + h * gy, x2: 130, y2: cy + h * gy, stroke: "#55514A", "stroke-width": 1.5 }));
  }
  add(svgEl("line", { x1: 22, y1: cy, x2: 148, y2: cy, stroke: "var(--line)", "stroke-width": 1, "stroke-dasharray": "4 4" }));
  const yu = cy - v.strike_usual_mm * s;
  const yn = cy - v.strike_new_mm * s;
  if (!v.equal) {
    add(svgEl("line", { x1: 85, y1: yu, x2: 85, y2: yn, stroke: "var(--card)", "stroke-width": 1.5 }));
    add(svgEl("circle", { cx: 85, cy: yu, r: 7, fill: "none", stroke: "var(--card)", "stroke-width": 2, "stroke-dasharray": "3 2" }));
  }
  add(svgEl("circle", { cx: 85, cy: yn, r: 8, fill: "var(--clay)", stroke: "var(--card)", "stroke-width": 2 }));
  const cap = v.equal
    ? `Strike <b>${esc(v.strike_new_text)}</b><br>Face ${esc(v.fh_text)} mm tall`
    : `Usual strike ${esc(v.strike_usual_text)}<br>New strike <b>${esc(v.strike_new_text)}</b><br>Face ${esc(v.fh_text)} mm tall`;
  $("face-cap").innerHTML = cap;
  $("face-svg-t").textContent = `Driver face, ${v.fh_text} mm tall: strike ${v.strike_new_text}.`;
}

// ------------------------------------------------------------------ levers

function renderLevers(v) {
  const du = v.dist_unit;
  const tu = v.tee_unit;
  $("levers-ctx").innerHTML = `<b>${esc(v.cs_text)} mph</b> &middot; <b>${esc(v.u_text)} ${tu}</b> to <b>${esc(v.t_text)} ${tu}</b> &middot; ${esc(v.set_name)}`;
  const list = $("lv-list");
  if (v.equal) {
    list.innerHTML = `<li class="lv-empty">Move the new tee height to split the carry change into its two levers.</li>`;
    $("lv-note").textContent = "";
    return;
  }
  if (!v.model_ok) {
    list.innerHTML = `<li class="lv-empty">Outside the model's range: the tee change moves the strike or the attack angle beyond what the ball flight model covers.</li>`;
    $("lv-note").textContent = "";
    return;
  }
  const dir = v.lower ? "down" : "up";
  const scale = Math.max(Math.abs(v.strike_part), Math.abs(v.attack_part), Math.abs(v.carry_change), 0.5);
  const bar = (x) => {
    const w = (Math.abs(x) / scale) * 50;
    const left = x < 0 ? 50 - w : 50;
    return `<div class="bar" aria-hidden="true"><span style="left:${left}%;width:${w}%"></span></div>`;
  };
  const rows = [
    ["lv-strike", "Strike height", `Strike moves ${v.strike_change_text} mm ${dir} the face: ${esc(v.strike_usual_text)} to ${esc(v.strike_new_text)}.`, v.strike_part_text, v.strike_part],
    ["lv-attack", "Attack angle", `Attack moves ${v.attack_change_text} deg ${dir}: ${v.attack_usual_text} to ${v.attack_new_text} deg.`, v.attack_part_text, v.attack_part],
    ["lv-both", "Both together", `Modeled carry ${v.carry_usual_text} to ${v.carry_new_text} ${du}.`, v.change_text, v.carry_change],
  ];
  list.innerHTML = rows.map(([cls, k, d, txt, x]) =>
    `<li class="lv-row ${cls}"><span class="k">${k}</span><span class="v">${txt} ${du}</span><span class="d">${d}</span>${bar(x)}</li>`).join("");
  let note = `The two parts plus ${v.overlap_text} ${du} where they overlap give the combined change. Modeled total, carry and roll: ${v.total_usual_text} to ${v.total_new_text} ${du} (${v.total_change_text} ${du}).`;
  if (!v.lower && v.strike_part < 0) {
    note += " Here the strike moves up the face and the strike lever still costs carry: the model's smash loss is the same above and below center.";
  }
  $("lv-note").textContent = note;
}

// ------------------------------------------------------------------ check

function renderCheck(v) {
  const du = v.dist_unit;
  $("check-set-name").textContent = `${v.set_name}:`;
  $("check-set-sample").textContent = `n = ${v.set_n} players`;
  const tag = v.set_mixed
    ? `<span class="tag tag-warn">driver and 3-wood mixed</span>`
    : v.set_turf ? `<span class="tag tag-warn">6 of the 9 slopes include turf shots</span>` : `<span class="tag tag-meas">driver only, no turf</span>`;
  $("check-set-tag").innerHTML = tag;
  $("check-ctx").innerHTML = `<b>${esc(v.cs_text)} mph</b>, usual tee <b>${esc(v.u_text)} ${v.tee_unit}</b>: carry from 0.5 in below to 0.5 in above it.`;
  $("pi-model").textContent = v.per_inch_ok ? v.per_inch_modeled_text : "Outside the model's range";
  $("pi-model-u").textContent = v.per_inch_ok ? `${du} per inch` : "";
  $("pi-meas").textContent = v.per_inch_measured_text;
  $("pi-meas-u").textContent = `${du} per inch`;
  $("check-sum").textContent = !v.per_inch_ok ? "" : v.per_inch_larger === "measured"
    ? "The measured slope is larger than the model's."
    : "The model's slope is larger than the measured one.";
  $("club-note").textContent = v.club_note;
}

// ------------------------------------------------------------------ finding strip

function renderFinding(v) {
  const lo = 0.25, hi = 2.5;
  const p = (h) => `${((h - lo) / (hi - lo)) * 100}%`;
  let html = `<div class="axis"></div><div class="band" style="left:${p(US_OPEN.lo)};width:calc(${p(US_OPEN.hi)} - ${p(US_OPEN.lo)})"></div><div class="mean" style="left:${p(US_OPEN.mean)}"></div>`;
  for (const t of [0.5, 1.0, 1.5, 2.0, 2.5]) html += `<div class="tk" style="left:${p(t)}"></div><div class="tl" style="left:${p(t)}">${t.toFixed(1)}${t === 2.5 ? " in" : ""}</div>`;
  html += `<div class="you" style="left:${p(st.u)}"></div>`;
  if (!v.equal) html += `<div class="you new" style="left:${p(st.t)}"></div>`;
  $("uso").innerHTML = html;
  $("uso-you").innerHTML = v.equal
    ? `Your tee, <b>${esc(v.u_text)} ${v.tee_unit}</b>, is the black marker.`
    : `Your usual <b>${esc(v.u_text)} ${v.tee_unit}</b> is the black marker; the new <b>${esc(v.t_text)} ${v.tee_unit}</b> is the clay one.`;
}

// ------------------------------------------------------------------ rule of thumb

function drawThumb(v) {
  const svg = $("thumb-svg");
  clearSvg(svg);
  const add = (e) => svg.appendChild(e);
  const G = 212, s = 2.2;
  const fh = st.fh * s;
  const R = BALL_RADIUS_IN * MM_PER_IN * s;
  const faceX = 196;
  const crownY = G - fh;
  add(svgEl("rect", { x: 0, y: G, width: 380, height: 18, fill: "var(--soil)" }));
  // shaft
  add(svgEl("line", { x1: faceX - 40, y1: crownY + 4, x2: faceX - 95, y2: 0, stroke: "var(--muted)", "stroke-width": 5, "stroke-linecap": "round" }));
  // head profile: sole on the ground, face on the right, crown falling to the back
  add(svgEl("path", {
    d: `M${faceX},${G} L${faceX},${crownY + 6} Q${faceX},${crownY} ${faceX - 10},${crownY} Q${faceX - 90},${crownY - 2} ${faceX - 150},${G - fh * 0.45} Q${faceX - 162},${G - 4} ${faceX - 140},${G} Z`,
    fill: "var(--ink)",
  }));
  // crown line
  add(svgEl("line", { x1: faceX - 150, y1: crownY, x2: 300, y2: crownY, stroke: "var(--clay-text)", "stroke-width": 1.2, "stroke-dasharray": "5 4" }));
  add(svgEl("text", { x: faceX - 150, y: crownY - 7, "font-size": 13, fill: "var(--clay-text)" }, "crown"));
  // tee and ball
  const bx = faceX + R + 3;
  const bottom = crownY + R;
  add(svgEl("rect", { x: bx - 3, y: bottom + 5, width: 6, height: G + 14 - bottom - 5, fill: "var(--clay-tint)", stroke: "var(--clay-text)", "stroke-width": 1 }));
  add(svgEl("path", { d: `M${bx - 11},${bottom} L${bx + 11},${bottom} L${bx + 3},${bottom + 6} L${bx - 3},${bottom + 6} Z`, fill: "var(--clay-tint)", stroke: "var(--clay-text)", "stroke-width": 1 }));
  add(svgEl("rect", { x: 0, y: G + 1, width: 380, height: 17, fill: "var(--soil)", opacity: 0.6 }));
  add(svgEl("line", { x1: 0, y1: G, x2: 380, y2: G, stroke: "var(--ink)", "stroke-width": 2 }));
  add(svgEl("circle", { cx: bx, cy: crownY, r: R, fill: "var(--paper)", stroke: "var(--ink)", "stroke-width": 2 }));
  // face height dimension at the left, tee height at the right
  const dx = 300;
  add(svgEl("line", { x1: bx, y1: bottom, x2: dx + 6, y2: bottom, stroke: "var(--ink)", "stroke-width": 1, "stroke-dasharray": "3 3" }));
  add(svgEl("line", { x1: dx, y1: G, x2: dx, y2: bottom, stroke: "var(--clay-text)", "stroke-width": 1.8 }));
  if (G - bottom > 14) {
    add(svgEl("path", { d: `M${dx - 4.5},${bottom + 8} L${dx},${bottom} L${dx + 4.5},${bottom + 8}`, fill: "none", stroke: "var(--clay-text)", "stroke-width": 1.8 }));
    add(svgEl("path", { d: `M${dx - 4.5},${G - 8} L${dx},${G} L${dx + 4.5},${G - 8}`, fill: "none", stroke: "var(--clay-text)", "stroke-width": 1.8 }));
  }
  add(svgEl("text", { x: dx + 8, y: (G + bottom) / 2 + 5, "font-size": 16, "font-weight": 600, fill: "var(--clay-text)" }, `${v.thumb_text} ${v.tee_unit}`));
  const fx = faceX - 160;
  add(svgEl("text", { x: fx + 30, y: G - 6, "font-size": 12, fill: "var(--card)" }, `face ${v.fh_text} mm`));
  $("thumb-v").textContent = `${v.thumb_text} ${v.tee_unit}`;
  $("thumb-svg-t").textContent = `Driver with a ${v.fh_text} mm face soled on the ground; half the ball above the crown puts its bottom ${v.thumb_text} ${v.tee_unit} above the ground.`;
}

// ------------------------------------------------------------------ main

function update() {
  const v = pageView(tee, st);
  renderInputs(v);
  renderAnswer(v);
  drawSide(v);
  drawFace(v);
  renderLevers(v);
  renderCheck(v);
  renderFinding(v);
  drawThumb(v);
  const q = toQuery(st);
  const url = location.pathname + (q ? "?" + q : "") + location.hash;
  if (url !== location.pathname + location.search + location.hash) history.replaceState(null, "", url);
}

async function main() {
  const [model, data] = await Promise.all([
    loadModel(),
    fetch(new URL("data/tee.json", import.meta.url)).then((r) => {
      if (!r.ok) throw new Error(`tee.json: HTTP ${r.status}`);
      return r.json();
    }),
  ]);
  tee = createTee(model, data);
  const q = location.search.replace(/^\?/, "");
  st = parseQuery(q);
  tLinked = !new URLSearchParams(q).has("t") || st.t === st.u;
  bindInputs();
  $("app-loading").hidden = true;
  $("app").hidden = false;
  window.__teeReady = true;
  const v = pageView(tee, st);
  renderInputs(v);
  renderAnswer(v);
  drawSide(v);
  drawFace(v);
  renderLevers(v);
  renderCheck(v);
  renderFinding(v);
  drawThumb(v);
  if (location.hash) {
    const target = document.getElementById(location.hash.slice(1));
    if (target) target.scrollIntoView();
  }
}

main().catch((e) => {
  console.error(e);
  $("app-loading").hidden = true;
  $("app-error").hidden = false;
});

