/*
 * Tool 016, hole-in-one odds: the page. Reads the URL state, runs view.js on ace.js, and draws the answer, the
 * claims, the pattern picture, the chart, the ladder, the tighter-pattern line and the coach card.
 */

import { YD_INPUT, HCP_INPUT, STIMP, PAR3S, RH, S10_MID_YD, S7_MID_YD, make, sigmaFt, ringFt, rmaxM } from "./ace.js";
import { parseQuery, toQuery, pageView, fmt, MINUS, YD_M, FT_M } from "./view.js";

const $ = (id) => document.getElementById(id);
let st = null;

// ------------------------------------------------------------------ helpers

function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
}
const NUM_RE = /^[+-]?(\d+(\.\d*)?|\.\d+)$/;
function parseNum(s) {
  const t = String(s).trim().replace(MINUS, "-").replace(/[\s,]/g, "");
  if (!NUM_RE.test(t)) return null;
  const x = Number(t);
  return Number.isFinite(x) ? x : null;
}
const sref = (n) => `<a class="sref" href="#s${n}">S${n}</a>`;
/** S-numbers in view texts become links, kept on one line with any bracket that touches them (the .srcs span). */
const linkRefs = (s) => esc(s).replace(/(\()?\bS(\d{1,2})\b(\))?/g, (_, o, n, c) => `<span class="srcs">${o || ""}${sref(n)}${c || ""}</span>`);
const round6 = (x) => Number(x.toFixed(6));
const clampYd = (x) => Math.min(Math.max(x, YD_INPUT[0]), YD_INPUT[1]);
const ydRange = () => (st.m ? `${fmt(YD_INPUT[0] * YD_M, 0)} to ${fmt(YD_INPUT[1] * YD_M, 0)} m` : `${YD_INPUT[0]} to ${YD_INPUT[1]} yd`);
const f1 = (x) => x.toFixed(1);

function fieldText(el, value) {
  if (document.activeElement === el) return;
  el.value = value;
}
function markBad(key, msg) {
  $(`${key}-in`).classList.toggle("bad", !!msg);
  $(`${key}-err`).textContent = msg || "";
}

// ------------------------------------------------------------------ answer, inputs, claims

function renderAnswer(v) {
  const ans = $("answer");
  ans.dataset.state = v.state;
  $("ans-label").textContent = v.ans_label;
  $("lead").textContent = v.lead;
  $("cautions").innerHTML = v.cautions.map((c) => `<span class="tag ${/MODELED/.test(c) ? "tag-model" : "tag-warn"}">${esc(c)}</span>`).join("");
  $("big").textContent = v.hcp_text;
  $("tour-v").textContent = v.tour_text;
  $("misses").innerHTML = v.misses.map((m, i) => `<div class="mrow${i === 0 && v.state === "model" ? " mrow-hcp" : ""}"><span class="m-who">${esc(m.who)}</span><span class="m-val">${esc(m.value)}</span><span class="m-src">${linkRefs(m.src)}</span></div>`).join("");
  $("ans-note").innerHTML = linkRefs(v.note);
  $("years-text").textContent = v.years_text;
  $("years").classList.toggle("set", v.state === "model" && st.n !== null);
}

function renderInputs(v) {
  fieldText($("y-in"), v.len_field);
  fieldText($("h-in"), v.hcp_field);
  fieldText($("s-in"), v.stimp_field);
  fieldText($("n-in"), v.n_field);
  $("y-unit").textContent = v.unit;
  $("y-dn").disabled = st.y <= YD_INPUT[0];
  $("y-up").disabled = st.y >= YD_INPUT[1];
  const step = st.m ? "5 m" : "5 yd";
  $("y-dn").setAttribute("aria-label", `Shorter hole, ${step} down`);
  $("y-up").setAttribute("aria-label", `Longer hole, ${step} up`);
  $("h-dn").disabled = st.h <= HCP_INPUT[0];
  $("h-up").disabled = st.h >= HCP_INPUT[1];
  $("s-dn").disabled = st.s <= STIMP[0];
  $("s-up").disabled = st.s >= STIMP[1];
  $("n-dn").disabled = st.n === null;
  $("n-up").disabled = st.n !== null && st.n >= PAR3S[1];
  $("m-off").setAttribute("aria-pressed", String(!st.m));
  $("m-on").setAttribute("aria-pressed", String(st.m));
}

function renderClaims(v) {
  $("claims-list").innerHTML = v.claims.map((c) => `<div class="crow"><span class="c-who">${esc(c.who)}</span><span class="c-val">${esc(c.odds)}</span><span class="c-src srcs">(${sref(c.src.slice(1))})</span></div>`).join("");
  $("counts-list").innerHTML = v.counts.map((c) => `<div class="crow"><span class="c-who">${esc(c.who)}${c.note ? ` <small>${esc(c.note)}</small>` : ""}</span><span class="c-val">${esc(c.aces)}</span><span class="c-src srcs">(${sref(c.src.slice(1))})</span></div>`).join("");
}

// ------------------------------------------------------------------ the pattern picture

const EXTENTS_FT = [40, 50, 60, 80, 100, 120, 150, 200, 250, 300, 400, 500];
const BAR_FT = [5, 10, 20, 25, 50, 100, 200];
const BAR_M = [2, 5, 10, 20, 50];

/** Half-width of the catch zone at distance r past the cup centre (S12): RH sqrt(1 - sqrt(r / rmax)). */
function zonePoints(rmax, k, x0, y0, dir) {
  const n = 40, top = [], bottom = [];
  for (let i = 0; i <= n; i++) {
    const r = (rmax * i) / n;
    const w = RH * Math.sqrt(Math.max(0, 1 - Math.sqrt(r / rmax)));
    // dir "up": the ball rolls up the picture; "right": left to right
    if (dir === "up") {
      top.push([x0 + w * k, y0 - r * k]);
      bottom.unshift([x0 - w * k, y0 - r * k]);
    } else {
      top.push([x0 + r * k, y0 - w * k]);
      bottom.unshift([x0 + r * k, y0 + w * k]);
    }
  }
  return [...top, ...bottom].map(([x, y]) => `${f1(x)},${f1(y)}`).join(" ");
}

function renderPattern(v) {
  $("pattern-readout").innerHTML = linkRefs(v.pattern_readout);
  const box = $("green");
  const fig = box.closest("figure");
  if (v.pattern_ft === null) {
    fig.hidden = true;
  } else {
    fig.hidden = false;
    const W = Math.max(260, Math.round(box.clientWidth || 320));
    const H = Math.round(W * 0.8);
    const m = v.pattern_ft;
    const sig = sigmaFt(m);
    const r50 = ringFt(m, 0.5), r90 = ringFt(m, 0.9);
    const ext = EXTENTS_FT.find((e) => e >= r90 * 1.12) || r90 * 1.12;
    const half = H / 2 - 6;
    const k = half / ext; // px per ft
    const cx = W / 2, cy = H / 2;
    const out = [`<rect class="p-turf" x="0" y="0" width="${W}" height="${H}"/>`];
    const sw = W / 10;
    for (let i = 1; i < 10; i += 2) out.push(`<rect class="p-stripe" x="${f1(i * sw)}" y="0" width="${f1(sw)}" height="${H}"/>`);
    // modeled rest points: exact quantiles of the pattern, spread by the golden angle
    const N = 160;
    for (let i = 0; i < N; i++) {
      const r = sig * Math.sqrt(-2 * Math.log(1 - (i + 0.5) / N));
      const a = i * 2.399963;
      const x = cx + r * k * Math.cos(a), y = cy - r * k * Math.sin(a);
      if (x > 3 && x < W - 3 && y > 3 && y < H - 3) out.push(`<circle class="p-dot" cx="${f1(x)}" cy="${f1(y)}" r="2.3"/>`);
    }
    out.push(`<circle class="p-r50" cx="${cx}" cy="${cy}" r="${f1(r50 * k)}"/>`);
    out.push(`<circle class="p-r90" cx="${cx}" cy="${cy}" r="${f1(r90 * k)}"/>`);
    // the catch zone to scale, past the cup away from the tee, then the cup and the flag
    const rm = rmaxM(st.s) / FT_M;
    out.push(`<polygon class="p-zone" points="${zonePoints(rm * FT_M, k / FT_M, cx, cy, "up")}"/>`);
    out.push(`<circle class="p-cup" cx="${cx}" cy="${cy}" r="3.2"/>`);
    out.push(`<polygon class="p-flag" points="${f1(cx + 1)},${f1(cy - 1)} ${f1(cx + 11)},${f1(cy - 5)} ${f1(cx + 1)},${f1(cy - 9)}"/>`);
    // scale bar in the bottom-left corner, on its own backing, kept clear of the 90 percent ring
    const choices = st.m ? BAR_M.map((b) => [b / FT_M, `${b} m`]) : BAR_FT.map((b) => [b, `${b} ft`]);
    const fits = (px) => {
      const nx = 10 + px + 8, ny = H - 38;
      return Math.hypot(cx - nx, cy - ny) > r90 * k + 6 && px >= 30;
    };
    let bar = choices.filter(([b]) => fits(b * k)).pop() || choices[0];
    const bpx = bar[0] * k;
    out.push(`<rect class="p-box" x="4" y="${H - 38}" width="${f1(bpx + 20)}" height="34" rx="3"/>`);
    out.push(`<line class="p-bar" x1="12" x2="${f1(12 + bpx)}" y1="${H - 11}" y2="${H - 11}"/>`);
    out.push(`<line class="p-bar" x1="12" x2="12" y1="${H - 15}" y2="${H - 7}"/><line class="p-bar" x1="${f1(12 + bpx)}" x2="${f1(12 + bpx)}" y1="${H - 15}" y2="${H - 7}"/>`);
    out.push(`<text class="p-txt" x="12" y="${H - 20}">${bar[1]}</text>`);
    const label = `Top-down green: ${v.pattern_readout} Half the tee shots stop inside ${v.ring_50}, nine in ten inside ${v.ring_90}.`;
    box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(label)}">${out.join("")}</svg>`;
    $("pattern-legend").innerHTML = [
      `<li><span class="sw sw-r50"></span>Half stop inside <b>${esc(v.ring_50)}</b></li>`,
      `<li><span class="sw sw-r90"></span>Nine in ten inside <b>${esc(v.ring_90)}</b></li>`,
      `<li><span class="sw sw-dot"></span>Modeled tee shots</li>`,
    ].join("");
  }
  renderZoom(v);
}

function renderZoom(v) {
  const box = $("zoom");
  const W = Math.max(240, Math.round(box.clientWidth || 300));
  const H = 96;
  const rm = rmaxM(st.s);
  const x0 = 16 + RH * 0; // cup centre sits one radius in from the left pad
  const k = (W - 32) / (rm + RH); // px per m
  const cx = 16 + RH * k, cy = 46;
  const out = [`<rect class="p-turf" x="0" y="0" width="${W}" height="${H}"/>`];
  out.push(`<polygon class="p-zone" points="${zonePoints(rm, k, cx, cy, "right")}"/>`);
  out.push(`<circle class="p-cup" cx="${f1(cx)}" cy="${cy}" r="${f1(RH * k)}"/>`);
  const bars = st.m ? [[0.25, "25 cm"], [0.5, "50 cm"], [1, "1 m"]] : [[0.5 * FT_M, "6 in"], [FT_M, "1 ft"], [2 * FT_M, "2 ft"]];
  const bar = bars.filter(([b]) => b * k <= W * 0.25).pop() || bars[0];
  const bpx = bar[0] * k;
  out.push(`<line class="p-bar" x1="${x0}" x2="${f1(x0 + bpx)}" y1="${H - 14}" y2="${H - 14}"/>`);
  out.push(`<line class="p-bar" x1="${x0}" x2="${x0}" y1="${H - 18}" y2="${H - 10}"/><line class="p-bar" x1="${f1(x0 + bpx)}" x2="${f1(x0 + bpx)}" y1="${H - 18}" y2="${H - 10}"/>`);
  out.push(`<text class="p-txt" x="${f1(x0 + bpx + 8)}" y="${H - 10}">${bar[1]}</text>`);
  out.push(`<text class="p-txt" x="${W - 12}" y="16" text-anchor="end">ball rolls this way &#8594;</text>`);
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(v.catch_text)}">${out.join("")}</svg>`;
  $("catch-text").textContent = v.catch_text;
}

// ------------------------------------------------------------------ the chart

const N_LO = 500, N_HI = 200000;
function renderChart(v) {
  $("chart-readout").innerHTML = linkRefs(v.chart_readout);
  const box = $("plot");
  const W = Math.max(280, Math.round(box.clientWidth || 320));
  const H = Math.round(Math.min(320, Math.max(220, W * 0.55)));
  const pad = { l: 58, r: 14, t: 10, b: 28 };
  const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
  const X = (yd) => pad.l + ((yd - 100) / 150) * pw;
  const Y = (n) => pad.t + (1 - (Math.log(n) - Math.log(N_LO)) / (Math.log(N_HI) - Math.log(N_LO))) * ph;
  const out = [];
  out.push(`<rect class="ext" x="${f1(X(225))}" y="${pad.t}" width="${f1(X(250) - X(225))}" height="${ph}"/>`);
  for (const n of [500, 1000, 2000, 5000, 10000, 20000, 50000, 100000, 200000]) {
    out.push(`<line class="grid" x1="${pad.l}" x2="${W - pad.r}" y1="${f1(Y(n))}" y2="${f1(Y(n))}"/>`);
    out.push(`<text class="tick" x="${pad.l - 6}" y="${f1(Y(n) + 4)}" text-anchor="end">${fmt(n, 0)}</text>`);
  }
  const narrow = pw < 420;
  const ticks = st.m ? (narrow ? [100, 150, 200] : [100, 125, 150, 175, 200, 225]).map((mm) => [mm / YD_M, String(mm)])
    : (narrow ? [100, 150, 200, 250] : [100, 125, 150, 175, 200, 225, 250]).map((y) => [y, String(y)]);
  const unit = st.m ? "m" : "yd";
  ticks.forEach(([yd, label], i) => {
    const x = f1(X(yd));
    const last = i === ticks.length - 1;
    out.push(`<line class="axis" x1="${x}" x2="${x}" y1="${H - pad.b}" y2="${H - pad.b + 4}"/>`);
    out.push(`<text class="tick" x="${x}" y="${H - pad.b + 17}" text-anchor="${last && !st.m ? "end" : "middle"}">${label}${last ? ` ${unit}` : ""}</text>`);
  });
  out.push(`<line class="axis" x1="${pad.l}" x2="${W - pad.r}" y1="${H - pad.b}" y2="${H - pad.b}"/>`);
  const path = (key, h, lo, hi) => {
    const pts = [];
    for (let i = 0; i <= 60; i++) {
      const yd = lo + ((hi - lo) * i) / 60;
      pts.push(`${i ? "L" : "M"}${f1(X(yd))},${f1(Y(make(yd, h, st.s)[key]))}`);
    }
    return pts.join("");
  };
  out.push(`<path class="tour flat" d="${path("tour_n", 0, 100, S7_MID_YD[0])}"/>`);
  out.push(`<path class="tour" d="${path("tour_n", 0, S7_MID_YD[0], 250)}"/>`);
  if (v.chart_hcp) {
    out.push(`<path class="hcp flat" d="${path("hcp_n", st.h, 100, S10_MID_YD[0])}"/>`);
    out.push(`<path class="hcp" d="${path("hcp_n", st.h, S10_MID_YD[0], 250)}"/>`);
  }
  if (v.state !== "length_no_source") {
    const r = make(st.y, Math.min(st.h, 25), st.s);
    const mx = f1(X(st.y));
    out.push(`<line class="mark" x1="${mx}" x2="${mx}" y1="${pad.t}" y2="${H - pad.b}"/>`);
    out.push(`<circle class="dot-t" cx="${mx}" cy="${f1(Y(r.tour_n))}" r="5"/>`);
    if (v.state === "model") out.push(`<circle class="dot-h" cx="${mx}" cy="${f1(Y(r.hcp_n))}" r="5"/>`);
  }
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(v.chart_readout)}">${out.join("")}</svg>`;
  const lg = v.legend;
  $("chart-legend").innerHTML = [
    lg.hcp ? `<li><span class="sw sw-hcp"></span>${linkRefs(lg.hcp)}</li>` : "",
    `<li><span class="sw sw-tour"></span>${linkRefs(lg.tour)}</li>`,
    `<li><span class="sw sw-flat"></span>${esc(lg.flat)}</li>`,
    `<li><span class="sw sw-ext"></span>${esc(lg.ext)}</li>`,
  ].join("");
}

// ------------------------------------------------------------------ ladder, tighter, coach

function renderLadder(v) {
  $("ladder-tag").textContent = v.ladder_tag;
  $("ladder-hcp-head").textContent = v.ladder_hcp_head;
  $("ladder-body").innerHTML = v.ladder.map((r) => {
    const hcp = r.hcp_text.startsWith("1 in") ? `<td class="num mod">${esc(r.hcp_text)}</td>` : `<td class="num words">${esc(r.hcp_text)}</td>`;
    const cls = [r.mine ? "mine" : "", r.note ? "flat" : ""].join(" ").trim();
    return `<tr class="${cls}"><th scope="row">${esc(r.len_text)}</th>${hcp}<td class="num">${esc(r.tour_text)}</td></tr>`;
  }).join("");
}

function renderTighter(v) {
  $("tighter-text").innerHTML = linkRefs(v.tighter);
}

function renderCoach(v) {
  $("coach-card").innerHTML = v.coach.map(([k, val]) => `<div class="co-row"><dt>${esc(k)}</dt><dd>${linkRefs(val)}</dd></div>`).join("");
}

// ------------------------------------------------------------------ main loop

function update() {
  const v = pageView(st);
  renderAnswer(v);
  renderInputs(v);
  renderClaims(v);
  renderPattern(v);
  renderChart(v);
  renderLadder(v);
  renderTighter(v);
  renderCoach(v);
  const url = `${location.pathname}?${toQuery(st)}${location.hash}`;
  if (url !== `${location.pathname}${location.search}${location.hash}`) history.replaceState(null, "", url);
}

function bindWhole(key, box, msg) {
  const el = $(`${key}-in`);
  el.addEventListener("input", () => {
    const x = parseNum(el.value);
    const ok = x !== null && Number.isInteger(x) && x >= box[0] && x <= box[1];
    markBad(key, ok ? "" : msg);
    if (!ok) return;
    st[key] = x;
    update();
  });
  el.addEventListener("blur", () => { markBad(key, ""); update(); });
  $(`${key}-dn`).addEventListener("click", () => { st[key] = Math.max(box[0], st[key] - 1); markBad(key, ""); update(); });
  $(`${key}-up`).addEventListener("click", () => { st[key] = Math.min(box[1], st[key] + 1); markBad(key, ""); update(); });
}

function bind() {
  const y = $("y-in");
  y.addEventListener("input", () => {
    const x = parseNum(y.value);
    const yd = x === null ? null : st.m ? round6(x / YD_M) : x;
    const ok = yd !== null && yd >= YD_INPUT[0] - 0.6 && yd <= YD_INPUT[1] + 0.6;
    markBad("y", ok ? "" : `Type ${ydRange()}.`);
    if (!ok) return;
    st.y = clampYd(yd);
    update();
  });
  y.addEventListener("blur", () => { markBad("y", ""); update(); });
  const stepY = (dir) => () => {
    if (st.m) {
      const cur = (st.y * YD_M) / 5;
      const k = dir > 0 ? Math.floor(cur + 1e-6) + 1 : Math.ceil(cur - 1e-6) - 1;
      st.y = clampYd(round6((k * 5) / YD_M));
    } else {
      const cur = st.y / 5;
      st.y = clampYd(5 * (dir > 0 ? Math.floor(cur + 1e-9) + 1 : Math.ceil(cur - 1e-9) - 1));
    }
    markBad("y", "");
    update();
  };
  $("y-dn").addEventListener("click", stepY(-1));
  $("y-up").addEventListener("click", stepY(1));
  $("m-off").addEventListener("click", () => { st.m = false; update(); });
  $("m-on").addEventListener("click", () => { st.m = true; update(); });

  bindWhole("h", HCP_INPUT, "Type a whole number from 0 to 36.");
  bindWhole("s", STIMP, "Type a whole stimp from 8 to 13.");

  const n = $("n-in");
  n.addEventListener("input", () => {
    if (n.value.trim() === "") {
      markBad("n", "");
      st.n = null;
      update();
      return;
    }
    const x = parseNum(n.value);
    const ok = x !== null && Number.isInteger(x) && x >= PAR3S[0] && x <= PAR3S[1];
    markBad("n", ok ? "" : "Type a whole number from 1 to 500, or leave it empty.");
    if (!ok) return;
    st.n = x;
    update();
  });
  n.addEventListener("blur", () => { markBad("n", ""); update(); });
  $("n-dn").addEventListener("click", () => {
    if (st.n === null) return;
    const k = Math.ceil(st.n / 10 - 1e-9) * 10 - 10;
    st.n = k >= PAR3S[0] ? k : null;
    markBad("n", "");
    update();
  });
  $("n-up").addEventListener("click", () => {
    st.n = st.n === null ? 10 : Math.min(PAR3S[1], Math.floor(st.n / 10 + 1e-9) * 10 + 10);
    markBad("n", "");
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
    const v = pageView(st);
    renderPattern(v);
    renderChart(v);
  });
}

function start() {
  st = parseQuery(location.search.slice(1));
  $("app").hidden = false;
  bind();
  update();
  $("app-loading").hidden = true;
  window.__aceReady = true;
}

try {
  start();
} catch (e) {
  $("app-loading").hidden = true;
  $("app-error").hidden = false;
  throw e;
}
