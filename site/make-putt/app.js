/*
 * Tool 015, make-putt odds: the page. Reads the URL state, runs view.js on makeputt.js, and draws the answer,
 * the curve, the ladder, the 50 percent lengths, the three-putt table and the drill card.
 */

import { LENGTH_FT, HCP_INPUT, AMATEUR_FT, S2, S6, S6_BANDS, SA_TOUR, p1, saFor, fit } from "./makeputt.js";
import { parseQuery, toQuery, pageView, fmt, MINUS, FT_M } from "./view.js";

const $ = (id) => document.getElementById(id);
let st = null;

// ------------------------------------------------------------------ helpers

function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
}
const NUM_RE = /^[+-]?(\d+(\.\d*)?|\.\d+)$/;
function parseNum(s) {
  const t = String(s).trim().replace(MINUS, "-").replace(/[\s,%]/g, "");
  if (!NUM_RE.test(t)) return null;
  const x = Number(t);
  return Number.isFinite(x) ? x : null;
}
const sref = (n) => `<a class="sref" href="#s${n}">S${n}</a>`;
/** S-numbers in view texts become links. A bracketed "(S5)" stays on one line (the .srcs span). */
const linkRefs = (s) => esc(s).replace(/(\()?\bS(\d{1,2})\b(\))?/g, (_, o, n, c) => (o && c ? `<span class="srcs">(${sref(n)})</span>` : `${o || ""}${sref(n)}${c || ""}`));
const round6 = (x) => Number(x.toFixed(6));
const clampFt = (x) => Math.min(Math.max(x, LENGTH_FT[0]), LENGTH_FT[1]);
const lenRange = () => (st.m ? `${fmt(LENGTH_FT[0] * FT_M, 1)} to ${fmt(LENGTH_FT[1] * FT_M, 1)} m` : `${LENGTH_FT[0]} to ${LENGTH_FT[1]} ft`);

function fieldText(el, value) {
  if (document.activeElement === el) return;
  el.value = value;
}
function markBad(key, msg) {
  $(`${key}-in`).classList.toggle("bad", !!msg);
  $(`${key}-err`).textContent = msg || "";
}

// ------------------------------------------------------------------ answer

function bandRows(v) {
  const groups = [];
  if (v.s6_pills.length) {
    groups.push(`<div class="bgrp bgrp-s6"><p class="bgrp-h">Arccos, measured <span class="srcs">(${sref(6)})</span></p>`
      + v.s6_pills.map((p) => `<div class="brow"><span class="b-lbl">${esc(p.band)}, ${esc(p.who)}</span><span class="b-val">${esc(p.value)}</span></div>`).join("") + "</div>");
  }
  if (v.s2_pills.length) {
    groups.push(`<div class="bgrp"><p class="bgrp-h">PGA Tour 2026, measured <span class="srcs">(${sref(2)})</span></p>`
      + v.s2_pills.map((p) => `<div class="brow"><span class="b-lbl">${esc(p.band)} <small>${esc(p.attempts)}</small></span><span class="b-val">${esc(p.value)}</span></div>`).join("") + "</div>");
  }
  return groups.join("");
}

function renderAnswer(v) {
  const ans = $("answer");
  ans.dataset.state = v.state;
  ans.dataset.revealed = String(v.revealed);
  $("ans-label").textContent = v.ans_label;
  $("caution").textContent = v.caution;
  $("big").textContent = v.revealed ? v.hcp_text : "";
  $("tour-v").textContent = v.tour_text;
  $("prompt").textContent = v.prompt;
  $("ans-note").textContent = v.revealed ? v.note : "";
  $("pills").innerHTML = bandRows(v);
  $("ans-head").innerHTML = linkRefs(v.headline);
  $("guess-text").textContent = v.guess_text;
  // In metres the lead line names the length in metres too (judge c3, phone landscape).
  $("always-b").textContent = v.metric ? `Tour players make half their putts from ${fmt(8 * FT_M, 1)} m.` : "Tour players make half their 8-footers.";
  $("always-m").textContent = v.metric ? "" : v.tour_line_note;
}

function renderInputs(v) {
  fieldText($("d-in"), v.len_field);
  fieldText($("h-in"), v.hcp_field);
  fieldText($("g-in"), st.g === null ? "" : String(st.g));
  $("d-unit").textContent = v.unit;
  $("d-dn").disabled = st.d <= LENGTH_FT[0];
  $("d-up").disabled = st.d >= LENGTH_FT[1];
  const step = st.m ? "0.1 m" : "1 ft";
  $("d-dn").setAttribute("aria-label", `Shorter putt, ${step} down`);
  $("d-up").setAttribute("aria-label", `Longer putt, ${step} up`);
  $("h-dn").disabled = st.h <= HCP_INPUT[0];
  $("h-up").disabled = st.h >= HCP_INPUT[1];
  $("m-off").setAttribute("aria-pressed", String(!st.m));
  $("m-on").setAttribute("aria-pressed", String(st.m));
  const btn = $("show-btn");
  btn.textContent = v.revealed ? "Hide" : "Show me";
  btn.classList.toggle("ghost", v.revealed);
  btn.setAttribute("aria-label", v.revealed ? "Hide the answer and clear the guess" : "Show me the answer");
}

// ------------------------------------------------------------------ curve

const LOG_LO = Math.log(LENGTH_FT[0]), LOG_HI = Math.log(LENGTH_FT[1]);
function renderCurve(v) {
  $("readout").textContent = v.readout;
  const box = $("chart");
  const W = Math.max(280, Math.round(box.clientWidth || 320));
  const H = Math.round(Math.min(300, Math.max(210, W * 0.5)));
  const pad = { l: 40, r: 14, t: 10, b: 28 };
  const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
  const X = (ft) => pad.l + ((Math.log(ft) - LOG_LO) / (LOG_HI - LOG_LO)) * pw;
  const Y = (pct) => pad.t + (1 - pct / 100) * ph;
  const out = [];
  for (const y of [0, 25, 50, 75, 100]) {
    out.push(`<line class="grid" x1="${pad.l}" x2="${W - pad.r}" y1="${Y(y).toFixed(1)}" y2="${Y(y).toFixed(1)}"/>`);
    out.push(`<text class="tick" x="${pad.l - 6}" y="${(Y(y) + 4).toFixed(1)}" text-anchor="end">${y}%</text>`);
  }
  const ticks = st.m ? [1, 1.5, 2, 3, 4, 6, 8, 12].map((m) => [m / FT_M, String(m)]) : (pw > 480 ? [2, 3, 4, 5, 6, 8, 10, 14, 20, 30, 40] : [2, 3, 4, 6, 8, 10, 14, 20, 30, 40]).map((f) => [f, String(f)]);
  ticks.forEach(([ft, label], i) => {
    const x = X(ft).toFixed(1);
    const last = i === ticks.length - 1;
    out.push(`<line class="axis" x1="${x}" x2="${x}" y1="${H - pad.b}" y2="${H - pad.b + 4}"/>`);
    out.push(`<text class="tick" x="${x}" y="${H - pad.b + 17}" text-anchor="${last ? "end" : "middle"}">${label}${last ? ` ${v.axis_unit}` : ""}</text>`);
  });
  out.push(`<line class="axis" x1="${pad.l}" x2="${W - pad.r}" y1="${H - pad.b}" y2="${H - pad.b}"/>`);
  // measured bands as steps, behind the curves
  for (const [, lo, hi, pct] of S2) {
    const a = Math.max(lo, LENGTH_FT[0]), b = hi === null ? LENGTH_FT[1] : hi;
    out.push(`<line class="s2" x1="${X(a).toFixed(1)}" x2="${X(b).toFixed(1)}" y1="${Y(pct).toFixed(1)}" y2="${Y(pct).toFixed(1)}"/>`);
  }
  for (const hh of v.s6_hcps) {
    S6_BANDS.forEach(([lo, hi], k) => {
      const y = Y(S6[hh][k]).toFixed(1);
      out.push(`<line class="s6" x1="${X(lo).toFixed(1)}" x2="${X(hi).toFixed(1)}" y1="${y}" y2="${y}"/>`);
    });
  }
  const path = (sa, lo, hi) => {
    const n = 90, pts = [];
    for (let i = 0; i <= n; i++) {
      const ft = Math.exp(Math.log(lo) + ((Math.log(hi) - Math.log(lo)) * i) / n);
      pts.push(`${i ? "L" : "M"}${X(ft).toFixed(1)},${Y(100 * p1(ft, sa)).toFixed(1)}`);
    }
    return pts.join("");
  };
  out.push(`<path class="tour" d="${path(SA_TOUR, LENGTH_FT[0], LENGTH_FT[1])}"/>`);
  if (v.curve_hcp) out.push(`<path class="hcp" d="${path(saFor(st.h), AMATEUR_FT[0], AMATEUR_FT[1])}"/>`);
  const mx = X(st.d).toFixed(1);
  out.push(`<line class="mark" x1="${mx}" x2="${mx}" y1="${pad.t}" y2="${H - pad.b}"/>`);
  out.push(`<circle class="dot-t" cx="${mx}" cy="${Y(100 * p1(st.d, SA_TOUR)).toFixed(1)}" r="5"/>`);
  if (v.curve_hcp && v.state === "model") out.push(`<circle class="dot-h" cx="${mx}" cy="${Y(100 * p1(st.d, saFor(st.h))).toFixed(1)}" r="5"/>`);
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(v.readout)}">${out.join("")}</svg>`;
  const lg = v.legend;
  $("legend").innerHTML = [
    `<li><span class="sw sw-tour"></span>${esc(lg.tour)}</li>`,
    lg.hcp ? `<li><span class="sw sw-hcp"></span>${esc(lg.hcp)}</li>` : "",
    `<li><span class="sw sw-s2"></span>${esc(lg.s2)}</li>`,
    lg.s6 ? `<li><span class="sw sw-s6"></span>${esc(lg.s6)}</li>` : "",
  ].join("");
}

// ------------------------------------------------------------------ tables, drill

function renderLadder(v) {
  $("ladder-tag").textContent = `${v.hcp} handicap`;
  $("ladder-note").textContent = v.ladder_note;
  const hide = !v.revealed;
  $("ladder-h-hcp").innerHTML = hide ? "" : `${esc(v.hcp)} hcp <span class="u">% made, MODELED</span>`;
  $("ladder-h-hcp").hidden = hide;
  $("ladder-body").innerHTML = v.ladder.map((r) => {
    const cell = hide ? "" : r.hcp_text.endsWith("%") ? `<td class="num mod">${esc(r.hcp_text)}</td>` : `<td class="num words">${esc(r.hcp_text)}</td>`;
    return `<tr class="${r.mine ? "mine" : ""}"><th scope="row">${esc(r.len_text)}</th><td class="num">${esc(r.tour_text)}</td>${cell}</tr>`;
  }).join("");
}

function renderHalf(v) {
  $("half-u").textContent = v.unit;
  $("half-body").innerHTML = v.half.map((r) => `<tr class="${r.modeled ? "modeled" : ""}"><th scope="row">${esc(r.who)}</th>`
    + `<td class="num${r.modeled ? " mod" : ""}${r.len_text.includes("source") ? " words" : ""}">${esc(r.len_text.replace(/ (ft|m)$/, ""))}</td>`
    + `<td class="src">${sref(r.src.slice(1))}${r.modeled ? ' <span class="tag tag-model">MODELED</span>' : ""}</td></tr>`).join("");
}

function renderThree(v) {
  $("three-body").innerHTML = v.three.map((r) => `<tr><th scope="row">${esc(r.band)}</th><td class="num">${esc(r.value)}</td><td class="num">${esc(r.count)}</td></tr>`).join("");
}

function renderDrill(v) {
  $("drill-card").innerHTML = v.drill.map(([k, val]) => `<div class="dr-row"><dt>${esc(k)}</dt><dd${k === "Reveal" && v.revealed && v.state === "model" ? ' class="big-dd"' : ""}>${linkRefs(val)}</dd></div>`).join("");
}

function renderFit() {
  const f = fit();
  const rms = f.map((x) => x.rms_pts);
  $("fit-line").textContent = `Fitted aim spread: ${f.map((x) => fmt(x.sa_deg, 2)).join(", ").replace(/, ([^,]*)$/, " and $1")} deg for 0, 5, 10, 15 and 20 handicap, missing the three bands by ${fmt(Math.min(...rms), 1)} to ${fmt(Math.max(...rms), 1)} points (root mean square).`;
}

// ------------------------------------------------------------------ main loop

function update() {
  const v = pageView(st);
  renderAnswer(v);
  renderInputs(v);
  renderCurve(v);
  renderLadder(v);
  renderHalf(v);
  renderThree(v);
  renderDrill(v);
  const url = `${location.pathname}?${toQuery(st)}${location.hash}`;
  if (url !== `${location.pathname}${location.search}${location.hash}`) history.replaceState(null, "", url);
}

function readGuess() {
  const raw = $("g-in").value.trim();
  if (raw === "") return { ok: true, g: null };
  const x = parseNum(raw);
  if (x === null || x < 0 || x > 100) return { ok: false };
  return { ok: true, g: x };
}

function bind() {
  const d = $("d-in");
  d.addEventListener("input", () => {
    const x = parseNum(d.value);
    const ft = x === null ? null : st.m ? round6(x / FT_M) : x;
    const ok = ft !== null && ft >= LENGTH_FT[0] - 0.02 && ft <= LENGTH_FT[1] + 0.02;
    markBad("d", ok ? "" : `Type ${lenRange()}.`);
    if (!ok) return;
    st.d = clampFt(ft);
    update();
  });
  d.addEventListener("blur", () => { markBad("d", ""); update(); });
  const stepD = (dir) => () => {
    if (st.m) {
      const cur = st.d * FT_M * 10;
      const n = dir > 0 ? Math.floor(cur + 1e-6) + 1 : Math.ceil(cur - 1e-6) - 1;
      st.d = clampFt(round6(n / 10 / FT_M));
    } else {
      st.d = clampFt(dir > 0 ? Math.floor(st.d + 1e-9) + 1 : Math.ceil(st.d - 1e-9) - 1);
    }
    markBad("d", "");
    update();
  };
  $("d-dn").addEventListener("click", stepD(-1));
  $("d-up").addEventListener("click", stepD(1));
  $("m-off").addEventListener("click", () => { st.m = false; update(); });
  $("m-on").addEventListener("click", () => { st.m = true; update(); });

  const h = $("h-in");
  h.addEventListener("input", () => {
    const x = parseNum(h.value);
    const ok = x !== null && Number.isInteger(x) && x >= HCP_INPUT[0] && x <= HCP_INPUT[1];
    markBad("h", ok ? "" : "Type a whole number from 0 to 36.");
    if (!ok) return;
    st.h = x;
    update();
  });
  h.addEventListener("blur", () => { markBad("h", ""); update(); });
  $("h-dn").addEventListener("click", () => { st.h = Math.max(HCP_INPUT[0], st.h - 1); markBad("h", ""); update(); });
  $("h-up").addEventListener("click", () => { st.h = Math.min(HCP_INPUT[1], st.h + 1); markBad("h", ""); update(); });

  const g = $("g-in");
  const commitGuess = () => {
    const r = readGuess();
    markBad("g", r.ok ? "" : "Type a guess from 0 to 100.");
    if (!r.ok) return false;
    if (r.g !== null) st.g = r.g;
    return true;
  };
  g.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    if (commitGuess()) { st.v = true; update(); }
  });
  $("show-btn").addEventListener("click", () => {
    if (st.v || st.g !== null) {
      st.v = false;
      st.g = null;
      g.value = "";
      markBad("g", "");
    } else {
      if (!commitGuess()) return;
      st.v = true;
    }
    update();
  });

  $("copy-btn").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(`${location.origin}${location.pathname}?${toQuery(st)}`);
      $("copy-msg").textContent = "Link copied.";
    } catch (e) {
      $("copy-msg").textContent = "Copy the address bar to share.";
    }
  });
  let last = window.innerWidth;
  window.addEventListener("resize", () => {
    if (window.innerWidth === last) return;
    last = window.innerWidth;
    renderCurve(pageView(st));
  });
}

function start() {
  st = parseQuery(location.search.slice(1));
  $("app").hidden = false;
  bind();
  renderFit();
  update();
  $("app-loading").hidden = true;
  window.__puttReady = true;
}

try {
  start();
} catch (e) {
  $("app-loading").hidden = true;
  $("app-error").hidden = false;
  throw e;
}
