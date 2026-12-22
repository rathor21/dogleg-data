/*
 * Tool 018, uphill and downhill yardage: the page. Loads the 004 model (../ball-flight/flight.js, read-only) and
 * data/launch.json, reads the URL state, runs view.js on elevation.js, and draws the answer, the inputs, the side
 * view, the rules of thumb, the table by club and the coach card.
 */

import { loadModel } from "../ball-flight/flight.js";
import { createElevation, PLAYERS, D_YD, H_FT, D_M, H_M, YD, FT_PER_YD, MINUS, roundHalfUp } from "./elevation.js";
import { parseQuery, toQuery, pageView, toYd, STRETCH, PLAYER_INFO } from "./view.js";

const $ = (id) => document.getElementById(id);
let E = null;
let st = null;
let hDir = 1; // the direction the height steppers move in while the height is level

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
const sref = (n) => `<a class="sref" href="#${n.toLowerCase()}">${n}</a>`;
const NBSP = "\u00a0";
/** S-numbers in view texts become links; a bracket of them stays on one line, tied to the word before it. */
const linkRefs = (s) => esc(s).replace(/ \(([^()]*?\bS\d{1,2}\b[^()]*)\)/g, (_, inner) => `${NBSP}<span class="srcs">(${inner.replace(/\bS\d{1,2}\b/g, (k) => sref(k))})</span>`);
/** A number and its unit never break: "165 yd", "30 ft up", "+15 yd" (playbook, tool 013 c8). */
const keepNumbers = (html) => html.replace(/([+\u2212]?\d+(?:\.\d+)? (?:yd|ft|m)(?: (?:up|down))?)(?![\w])/g, '<span class="nw">$1</span>');
const f1 = (x) => x.toFixed(1);
const range = () => (st.m ? { d: D_M, h: H_M } : { d: D_YD, h: H_FT });
const clampTo = (x, box) => Math.min(box[1], Math.max(box[0], x));

function fieldText(el, value) {
  if (document.activeElement === el) return;
  el.value = value;
}
function markBad(key, msg) {
  $(`${key}-in`).classList.toggle("bad", !!msg);
  $(`${key}-err`).textContent = msg || "";
}

// ------------------------------------------------------------------ answer and inputs

function renderAnswer(v) {
  $("lead").innerHTML = keepNumbers(esc(v.lead));
  $("ans-label").innerHTML = keepNumbers(esc(v.ans_label));
  $("big").textContent = v.big;
  $("change-line").innerHTML = keepNumbers(esc(v.change_line));
  $("club-line").innerHTML = keepNumbers(esc(v.club_line));
  $("ans-sub").innerHTML = keepNumbers(esc(v.ans_sub));
  $("answer").dataset.kind = v.kind;
  $("los-line").innerHTML = keepNumbers(linkRefs(v.los_line));
}

function renderInputs(v) {
  fieldText($("d-in"), v.d_field);
  fieldText($("h-in"), v.h_field);
  $("d-unit").textContent = v.unit;
  $("h-unit").textContent = v.hunit;
  const r = range();
  $("d-dn").disabled = st.d <= r.d[0];
  $("d-up").disabled = st.d >= r.d[1];
  const dir = st.h !== 0 ? Math.sign(st.h) : hDir;
  $("h-dn").disabled = st.h === 0;
  $("h-up").disabled = Math.abs(st.h) >= r.h[1];
  $("h-upb").setAttribute("aria-pressed", String(dir > 0));
  $("h-dnb").setAttribute("aria-pressed", String(dir < 0));
  const du = st.m ? "1 m" : "1 yd", hu = st.m ? "1 m" : "1 ft";
  $("d-dn").setAttribute("aria-label", `Shorter, ${du}`);
  $("d-up").setAttribute("aria-label", `Longer, ${du}`);
  $("h-dn").setAttribute("aria-label", `${hu} less height change`);
  $("h-up").setAttribute("aria-label", `${hu} more height change`);
  $("chips").querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.key === st.p)));
  $("m-off").setAttribute("aria-pressed", String(!st.m));
  $("m-on").setAttribute("aria-pressed", String(st.m));
}

// ------------------------------------------------------------------ the side view

const RULER = [10, 20, 25, 50, 100];

function renderPicture(v) {
  $("picture-readout").innerHTML = keepNumbers(esc(v.picture_readout));
  $("stretch-note").textContent = v.stretch_note;
  const box = $("pic");
  const W = Math.max(260, Math.round(box.clientWidth || 320));
  const { d: dYd, h: hYd } = toYd(st);
  const club = v.pic_club;
  const flat = E.trace(club, st.p, 0);
  const reach = v.kind !== "none";
  const solid = reach ? E.trace(club, st.p, hYd) : flat;
  const xFlat = flat[flat.length - 1][0];
  const xH = solid[solid.length - 1][0];
  const peak = E.peakYd(club, st.p);
  const xMax = Math.max(xFlat, xH, dYd) * 1.07;
  const zTop = Math.max(peak, hYd), zBot = Math.min(0, hYd);
  const padL = 10, padR = 10, padT = 22, padB = 12;
  const kx = (W - padL - padR) / xMax;
  const kz = kx * STRETCH;
  const H = Math.round((zTop - zBot) * kz + padT + padB);
  const X = (x) => padL + x * kx;
  const Y = (z) => padT + (zTop - z) * kz;
  const pts = (list) => list.map(([x, z], i) => `${i ? "L" : "M"}${f1(X(x))},${f1(Y(z))}`).join("");
  const out = [];
  out.push(`<rect class="p-sky" x="0" y="0" width="${W}" height="${H}"/>`);
  // the ground: tee level, a slope, then the green's level from just short of the pin to the edge
  const xa = Math.max(0, Math.min(dYd * 0.55, hYd < 0 ? Math.min(xFlat, xH) * 0.85 : dYd * 0.55));
  const xb = Math.max(xa + 1, dYd * 0.88);
  // With no club reaching, the green stands on a post above level ground so the flight can be seen passing under it.
  const ground = reach ? [[0, 0], [xa, 0], [xb, hYd], [xMax, hYd]] : [[0, 0], [xMax, 0]];
  out.push(`<path class="p-ground" d="${pts(ground)}L${f1(X(xMax))},${H}L${f1(X(0))},${H}Z"/>`);
  if (!reach) out.push(`<line class="p-post" x1="${f1(X(dYd))}" x2="${f1(X(dYd))}" y1="${f1(Y(0))}" y2="${f1(Y(hYd))}"/>`);
  if (Math.abs(hYd) > 1e-9) out.push(`<line class="p-level" x1="${f1(X(0))}" x2="${f1(X(xMax))}" y1="${f1(Y(0))}" y2="${f1(Y(0))}"/>`);
  // the green and the pin
  const gx0 = Math.max(reach ? xb : 0, dYd - xMax * 0.06), gx1 = Math.min(xMax, dYd + xMax * 0.06);
  out.push(`<line class="p-green" x1="${f1(X(gx0))}" x2="${f1(X(gx1))}" y1="${f1(Y(hYd))}" y2="${f1(Y(hYd))}"/>`);
  const pinTop = Y(hYd) - 18;
  out.push(`<line class="p-pin" x1="${f1(X(dYd))}" x2="${f1(X(dYd))}" y1="${f1(Y(hYd))}" y2="${f1(pinTop)}"/>`);
  out.push(`<path class="p-flag" d="M${f1(X(dYd))},${f1(pinTop)}l10,3.5l-10,3.5Z"/>`);
  // the flights: level ground dashed, to the green solid
  if (reach && Math.abs(hYd) > 1e-9) {
    out.push(`<path class="p-flat" d="${pts(flat)}"/>`);
    out.push(`<circle class="p-end-flat" cx="${f1(X(xFlat))}" cy="${f1(Y(0))}" r="3.5"/>`);
  }
  out.push(`<path class="p-shot" d="${pts(solid)}"/>`);
  out.push(`<circle class="p-end" cx="${f1(X(xH))}" cy="${f1(Y(solid[solid.length - 1][1]))}" r="4"/>`);
  out.push(`<circle class="p-ball" cx="${f1(X(0))}" cy="${f1(Y(0))}" r="4"/>`);

  // The gap gets its own labeled strip above the drawing, lined up with the two landing points (playbook, tool 008).
  const ST = 30, top = [];
  top.push(`<rect class="p-strip" x="0" y="0" width="${W}" height="${ST}"/>`, `<line class="p-edge" x1="0" x2="${W}" y1="${ST}" y2="${ST}"/>`);
  if (v.gap_text) {
    const a = X(Math.min(xH, xFlat)), b = X(Math.max(xH, xFlat)), cy = ST / 2;
    top.push(`<line class="p-gap" x1="${f1(a)}" x2="${f1(b)}" y1="${cy}" y2="${cy}"/>`);
    top.push(`<line class="p-gap" x1="${f1(a)}" x2="${f1(a)}" y1="${cy - 6}" y2="${cy + 6}"/><line class="p-gap" x1="${f1(b)}" x2="${f1(b)}" y1="${cy - 6}" y2="${cy + 6}"/>`);
    const lw = v.gap_text.length * 7.4;
    if (a - 8 - lw >= 4) top.push(`<text class="p-txt p-gap-l" x="${f1(a - 8)}" y="${cy + 4}" text-anchor="end">${esc(v.gap_text)}</text>`);
    else top.push(`<text class="p-txt p-gap-l" x="${f1(Math.min(b + 8, W - lw - 4))}" y="${cy + 4}">${esc(v.gap_text)}</text>`);
  }
  // The scale in its own strip under the drawing (playbook, tool 016 c5): a ruler along the distance.
  const SB = 30, unit = v.unit, toU = (yd) => (st.m ? yd * YD : yd);
  const uMax = toU(xMax);
  const stepU = RULER.find((s) => uMax / s <= Math.max(3, Math.floor((W - 60) / 70))) || 100;
  const bot = [`<rect class="p-strip" x="0" y="0" width="${W}" height="${SB}"/>`, `<line class="p-edge" x1="0" x2="${W}" y1="0" y2="0"/>`];
  for (let u = 0; u <= uMax + 1e-9; u += stepU) {
    const x = X(st.m ? u / YD : u);
    bot.push(`<line class="p-tick" x1="${f1(x)}" x2="${f1(x)}" y1="0" y2="6"/>`);
    const lastFits = x + 40 < W;
    const label = u + stepU > uMax && lastFits ? `${u} ${unit}` : String(u);
    if (x + label.length * 7.4 / 2 < W - 2) bot.push(`<text class="p-txt" x="${f1(Math.max(4 + label.length * 3.7, x))}" y="21" text-anchor="middle">${label}</text>`);
  }
  const label = `Side view. ${v.picture_readout} ${v.legend_flat}. ${v.legend_h}. ${v.gap_text} ${v.stretch_note}`;
  box.innerHTML = `<svg viewBox="0 0 ${W} ${ST + H + SB}" width="${W}" height="${ST + H + SB}" role="img" aria-label="${esc(label)}">${top.join("")}<g transform="translate(0 ${ST})">${out.join("")}</g><g transform="translate(0 ${ST + H})">${bot.join("")}</g></svg>`;
  const items = [];
  const li = (cls, text) => `<li><span class="sw ${cls}"></span><span>${keepNumbers(esc(text))}</span></li>`;
  if (v.kind === "none") items.push(li("sw-shot", v.legend_h));
  else {
    if (v.legend_h) items.push(li("sw-shot", v.legend_h));
    items.push(li(v.legend_h ? "sw-flat" : "sw-shot", v.legend_flat));
  }
  if (Math.abs(hYd) > 1e-9) items.push(li("sw-level", "Level with the ball"));
  $("picture-legend").innerHTML = items.join("");
}

// ------------------------------------------------------------------ rules of thumb, table, coach

function renderThumbs(v) {
  $("thumbs-ctx").innerHTML = keepNumbers(esc(v.thumbs_ctx));
  $("thumbs-per-h").innerHTML = esc(v.thumbs_head[0]).replace(/ (of height)$/, ' <span class="u">$1</span>');
  $("thumbs-body").innerHTML = v.thumbs.map((r, i) => {
    const src = r.src === "MODELED" ? `<span class="tag tag-model">MODELED</span>`
      : `<span class="srcs">(${sref(r.src.split(",")[0])}${r.src.includes("unverified") ? ", unverified" : ""})</span>`;
    const per = /^\d/.test(r.per) ? `<td class="num">${esc(r.per)}</td>` : `<td class="num words">${esc(r.per)}</td>`;
    const plays = /^\d+ (yd|m)$/.test(r.plays) ? `<td class="num">${esc(r.plays)}</td>` : `<td class="num words">${esc(r.plays)}</td>`;
    return `<tr class="${i === 0 ? "mine" : ""}"><th scope="row"><span class="t-who">${keepNumbers(esc(r.who))}</span>${NBSP}${src}</th>${per}${plays}</tr>`;
  }).join("");
}

function renderTable(v) {
  $("table-h").textContent = v.table_title;
  $("table-unit").textContent = v.unit;
  const u = v.unit;
  $("club-head").innerHTML = `<tr><th scope="col">Club</th><th scope="col" class="num">Level carry <span class="u">${u}</span></th><th scope="col" class="num">Peak <span class="u">${u}</span></th>${v.table_heads.map((h) => `<th scope="col" class="num">${keepNumbers(esc(h.top))}${h.sub ? ` <span class="u">${esc(h.sub)}</span>` : ""}</th>`).join("")}</tr>`;
  $("club-body").innerHTML = v.table.map((r) => `<tr class="${r.mine ? "mine" : ""}"><th scope="row">${esc(r.name)}${r.mine ? ' <span class="pick">your club</span>' : ""}</th><td class="num">${esc(r.flat)}</td><td class="num">${esc(r.peak)}</td>${r.cells.map((c) => (/^[+\u22120-9]/.test(c) ? `<td class="num">${esc(c)}</td>` : `<td class="num words">${esc(c)}</td>`)).join("")}</tr>`).join("");
  $("table-note").innerHTML = keepNumbers(esc(v.table_note));
}

function renderCoach(v) {
  $("coach-card").innerHTML = v.coach.map(([k, val]) => `<div class="co-row"><dt>${esc(k)}</dt><dd>${keepNumbers(linkRefs(val))}</dd></div>`).join("");
}

// ------------------------------------------------------------------ main loop

function update() {
  const v = pageView(E, st);
  renderAnswer(v);
  renderInputs(v);
  renderPicture(v);
  renderThumbs(v);
  renderTable(v);
  renderCoach(v);
  const url = `${location.pathname}?${toQuery(st)}${location.hash}`;
  if (url !== `${location.pathname}${location.search}${location.hash}`) history.replaceState(null, "", url);
}

function bind() {
  $("chips").innerHTML = PLAYERS.map((k) => {
    const info = PLAYER_INFO[k];
    const src = info.ref ? `${info.src} (${info.ref})` : info.src;
    return `<button type="button" class="chip" data-key="${k}" aria-pressed="false"><span class="ch-name">${esc(info.name)}</span><span class="ch-src">${esc(src)}</span></button>`;
  }).join("");
  $("chips").querySelectorAll("button").forEach((b) => b.addEventListener("click", () => { st.p = b.dataset.key; update(); }));

  const d = $("d-in");
  d.addEventListener("input", () => {
    const x = parseNum(d.value);
    const box = range().d;
    const ok = x !== null && x >= box[0] && x <= box[1];
    markBad("d", ok ? "" : `Type a whole number from ${box[0]} to ${box[1]} ${st.m ? "m" : "yd"}.`);
    if (!ok) return;
    st.d = roundHalfUp(x, 0) + 0;
    update();
  });
  d.addEventListener("blur", () => { markBad("d", ""); update(); });
  const stepD = (dir) => () => { st.d = clampTo(st.d + dir, range().d); markBad("d", ""); update(); };
  $("d-dn").addEventListener("click", stepD(-1));
  $("d-up").addEventListener("click", stepD(1));

  const h = $("h-in");
  h.addEventListener("input", () => {
    const x = parseNum(h.value);
    const box = range().h;
    const ok = x !== null && Math.abs(x) <= box[1];
    markBad("h", ok ? "" : `Type a whole number from 0 to ${box[1]} ${st.m ? "m" : "ft"}, then pick up or down.`);
    if (!ok) return;
    if (x < 0) hDir = -1;
    const dir = st.h !== 0 ? Math.sign(st.h) : hDir;
    st.h = (x < 0 ? -1 : dir) * roundHalfUp(Math.abs(x), 0) + 0;
    if (st.h !== 0) hDir = Math.sign(st.h);
    update();
  });
  h.addEventListener("blur", () => { markBad("h", ""); update(); });
  const stepH = (more) => () => {
    const dir = st.h !== 0 ? Math.sign(st.h) : hDir;
    const mag = clampTo(Math.abs(st.h) + (more ? 1 : -1), [0, range().h[1]]);
    st.h = dir * mag + 0;
    markBad("h", "");
    update();
  };
  $("h-dn").addEventListener("click", stepH(false));
  $("h-up").addEventListener("click", stepH(true));
  const setDir = (dir) => () => { hDir = dir; st.h = dir * Math.abs(st.h) + 0; markBad("h", ""); update(); };
  $("h-upb").addEventListener("click", setDir(1));
  $("h-dnb").addEventListener("click", setDir(-1));

  $("m-off").addEventListener("click", () => {
    if (!st.m) return;
    const { d: dy, h: hy } = toYd(st);
    st.d = clampTo(roundHalfUp(dy, 0) + 0, D_YD);
    st.h = clampTo(roundHalfUp(hy * FT_PER_YD, 0) + 0, H_FT);
    st.m = false;
    markBad("d", "");
    markBad("h", "");
    update();
  });
  $("m-on").addEventListener("click", () => {
    if (st.m) return;
    const { d: dy, h: hy } = toYd(st);
    st.d = clampTo(roundHalfUp(dy * YD, 0) + 0, D_M);
    st.h = clampTo(roundHalfUp(hy * YD, 0) + 0, H_M);
    st.m = true;
    markBad("d", "");
    markBad("h", "");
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
    renderPicture(pageView(E, st));
  });
}

async function start() {
  const [model, launch] = await Promise.all([
    loadModel(new URL("../ball-flight/data/", import.meta.url)),
    fetch(new URL("data/launch.json", import.meta.url)).then((r) => {
      if (!r.ok) throw new Error(`launch.json: HTTP ${r.status}`);
      return r.json();
    }),
  ]);
  E = createElevation(model, launch);
  st = parseQuery(location.search.slice(1));
  if (st.h !== 0) hDir = Math.sign(st.h);
  $("app").hidden = false;
  bind();
  update();
  $("app-loading").hidden = true;
  window.__uphillReady = true;
}

start().catch((e) => {
  $("app-loading").hidden = true;
  $("app-error").hidden = false;
  throw e;
});
