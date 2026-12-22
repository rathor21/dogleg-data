/*
 * Tool 014, range ball converter: the page. Loads the 004 ball flight model (read only), reads the URL state,
 * runs view.js on rangeball.js, and draws the answer, the test strip, the launch table, the coach card.
 */

import { loadModel } from "../ball-flight/flight.js";
import { CARRY_INPUT, band } from "./rangeball.js";
import { parseQuery, toQuery, pageView, fmt, MINUS, YD_M } from "./view.js";

const $ = (id) => document.getElementById(id);
let st = null;
let model = null;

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
/** S-numbers in view texts become links. A bracketed "(S5)" stays on one line (the .srcs span). */
const linkRefs = (s) => esc(s).replace(/(\()?\bS(\d{1,2})\b(\))?/g, (_, o, n, c) => (o && c ? `<span class="srcs">(${sref(n)})</span>` : `${o || ""}${sref(n)}${c || ""}`));
const round6 = (x) => Number(x.toFixed(6));
const toYd = (x) => (st.m ? round6(x / YD_M) : x);
const shown = (yd) => (st.m ? yd * YD_M : yd);
const rangeText = () => (st.m ? `${Math.ceil(CARRY_INPUT[0] * YD_M)} to ${Math.floor(CARRY_INPUT[1] * YD_M)} m` : `${CARRY_INPUT[0]} to ${CARRY_INPUT[1]} yd`);
const inRange = (x) => x !== null && x >= CARRY_INPUT[0] - 1e-9 && x <= CARRY_INPUT[1] + 1e-9;
const clamp = (x) => Math.min(Math.max(x, CARRY_INPUT[0]), CARRY_INPUT[1]);

function fieldText(el, value) {
  if (document.activeElement === el) return;
  el.value = value;
}
function markBad(msg) {
  $("c-in").classList.toggle("bad", !!msg);
  $("c-err").textContent = msg || "";
}
function pressSeg(id, value) {
  for (const b of $(id).querySelectorAll("button")) b.setAttribute("aria-pressed", String(b.dataset.v === value));
}

// ------------------------------------------------------------------ answer

function renderAnswer(v) {
  const ans = $("answer");
  ans.dataset.state = v.state;
  const cut = v.warning.indexOf(". ") + 1;
  $("warn").innerHTML = v.warning ? `<b>${esc(v.warning.slice(0, cut))}</b> ${linkRefs(v.warning.slice(cut + 1))}` : "";
  $("ans-kicker").textContent = v.big_label;
  $("big").textContent = v.big_text;
  $("big-u").textContent = v.big_unit;
  const pills = v.state === "limited" ? [] : v.points.map((p) => `<span class="pill${v.state === "no_correction" ? " grey" : ""}"><b>${esc(p.source)}</b> <span class="pill-c">${esc(p.club_text)}</span> <span class="pill-v">${esc(p.carry_text)}&nbsp;${esc(v.unit)}</span></span>`);
  if (v.state !== "limited") pills.push(`<span class="pill pill-s3${v.state === "no_correction" ? " grey" : ""}"><b>S3</b> <span class="pill-c">robot, apart</span> <span class="pill-v">${esc(v.s3.carry_text)}&nbsp;${esc(v.unit)}</span></span>`);
  $("pills").innerHTML = v.state === "no_correction"
    ? `<span class="pills-k">If it did not convert</span>${pills.join("")}`
    : pills.join("");
  $("ans-head").innerHTML = linkRefs(v.headline);
  $("ans-note").innerHTML = linkRefs(v.limited_note || v.ball_note);
}

function renderInputs(v) {
  fieldText($("c-in"), v.carry_field);
  $("c-unit").textContent = v.unit;
  $("c-dn").disabled = st.c <= CARRY_INPUT[0];
  $("c-up").disabled = st.c >= CARRY_INPUT[1];
  $("c-dn").setAttribute("aria-label", `Shorter range carry, 1 ${v.unit} down`);
  $("c-up").setAttribute("aria-label", `Longer range carry, 1 ${v.unit} up`);
  $("m-off").setAttribute("aria-pressed", String(!st.m));
  $("m-on").setAttribute("aria-pressed", String(st.m));
  pressSeg("g-seg", st.g);
  pressSeg("b-seg", st.b);
  pressSeg("s-seg", st.s);
}

// ------------------------------------------------------------------ strip

function niceStep(span, px) {
  for (const s of [1, 2, 5, 10, 20, 25, 50, 100]) if ((s / span) * px >= 56) return s;
  return 100;
}
function renderStrip(v) {
  const strip = $("strip");
  strip.classList.toggle("greyed", v.state === "no_correction");
  strip.classList.toggle("off", v.state === "limited");
  $("strip-h").textContent = v.state === "no_correction" ? "If your screen did not convert" : "Each test, for your carry";
  $("strip-tag").textContent = v.state === "limited" ? "" : v.strip_band;
  $("strip-ctx").textContent = `${v.group_full}, ${v.carry_text} ${v.unit} range carry. ${v.strip_label}.`;
  $("strip-empty").textContent = v.strip_empty;
  const dots = $("dots");
  if (v.state === "limited") {
    dots.innerHTML = "";
    return;
  }
  const b = band(st.g, st.c);
  const vals = [st.c, b.s3_yd, ...b.points.map((p) => p.carry_yd)].map(shown);
  let lo = Math.min(...vals), hi = Math.max(...vals);
  const pad = Math.max(2, (hi - lo) * 0.08);
  lo -= pad;
  hi += pad;
  const pos = (yd) => `${(((shown(yd) - lo) / (hi - lo)) * 100).toFixed(3)}%`;
  const bandEl = `<span class="d-band" style="left:${pos(b.lo_yd)};width:calc(${pos(b.hi_yd)} - ${pos(b.lo_yd)})"></span>`;
  const row = (cls, label, sub, at, value, withBand) => `<div class="d-row ${cls}"><div class="d-lbl">${label}${sub ? `<small>${sub}</small>` : ""}</div>`
    + `<div class="d-track" aria-hidden="true">${withBand ? bandEl : ""}<span class="d-dot" style="left:${pos(at)}"></span></div><div class="d-val">${value}</div></div>`;
  const html = [row("d-you", "Your range carry", "range ball, as typed", st.c, `${esc(v.carry_text)}&nbsp;${esc(v.unit)}`, false)];
  b.points.forEach((p, i) => {
    const vp = v.points[i];
    const sub = [vp.method_text, vp.shots_text].filter(Boolean).join(", ");
    html.push(row("d-test", `${sref(vp.source.slice(1))} <span>${esc(vp.club_text)}</span>`, esc(sub), p.carry_yd, `${esc(vp.carry_text)}&nbsp;${esc(v.unit)}`, true));
  });
  html.push(row("d-s3", `${sref("3")} <span>robot yard gap</span>`, esc(`${v.s3.club_text}: ${v.s3.gap_text}`), b.s3_yd, `${esc(v.s3.carry_text)}&nbsp;${esc(v.unit)}`, false));
  html.push(`<div class="d-row d-axis" aria-hidden="true"><div class="d-lbl"></div><div class="d-track" id="d-axis"></div><div class="d-val">${esc(v.unit)}</div></div>`);
  dots.innerHTML = html.join("");
  const axis = $("d-axis");
  const px = axis.getBoundingClientRect().width || 200;
  const step = niceStep(hi - lo, px);
  const ticks = [];
  for (let t = Math.ceil(lo / step) * step; t <= hi + 1e-9; t += step) ticks.push(`<span class="d-tick" style="left:${(((t - lo) / (hi - lo)) * 100).toFixed(3)}%">${esc(fmt(t, 0))}</span>`);
  axis.innerHTML = ticks.join("");
}

// ------------------------------------------------------------------ ball, why, coach

function renderBall(v) {
  $("your-ans").innerHTML = `Your answer above: <b>${esc(v.converts_label)}</b>. Ball: <b>${esc(v.ball_label)}</b>.`;
}

function renderWhy(v) {
  $("why-ctx").textContent = `${v.group_label} rows are shaded. Each test published the printed numbers; the table rounds carry to the yard and launch to a tenth.`;
  $("why-lead").textContent = v.why_lead;
  $("why-u1").textContent = v.unit;
  $("why-u2").textContent = v.unit;
  $("why-body").innerHTML = v.why_rows.map((r, i) => {
    const first = i === 0 || v.why_rows[i - 1].club_text !== r.club_text || v.why_rows[i - 1].source !== r.source;
    return `<tr class="${r.mine ? "mine" : ""}${first ? " first" : ""}"><th scope="row">${first ? `${sref(r.source.slice(1))} <span class="w-club">${esc(r.club_text)}</span>` : `<span class="sr-only">${esc(r.source)} ${esc(r.club_text)}</span>`}</th>`
      + `<td>${esc(r.ball_text)}</td><td class="num">${esc(r.speed_text)}</td><td class="num">${esc(r.launch_text)}</td><td class="num">${esc(r.spin_text)}</td>`
      + `<td class="num">${esc(r.printed_text)}</td><td class="num mod">${esc(r.modeled_text)}</td>`
      + `<td class="num">${r.flagged ? `<span class="flag" title="the model misses this row by more than 5 percent">${esc(r.diff_text)} over 5%</span>` : esc(r.diff_text)}</td></tr>`;
  }).join("");
  $("why-flag").textContent = v.why_flag;
  $("speed-text").textContent = v.speed_text;
}

function renderCoach(v) {
  $("coach-card").innerHTML = v.coach.map(([k, val]) => `<div class="cc-row"><dt>${esc(k)}</dt><dd${k === "Course carry" ? ' class="big-dd"' : ""}>${esc(val)}</dd></div>`).join("");
}

// ------------------------------------------------------------------ main loop

function update() {
  const v = pageView(st, model);
  renderAnswer(v);
  renderInputs(v);
  renderStrip(v);
  renderBall(v);
  renderWhy(v);
  renderCoach(v);
  const q = toQuery(st);
  const url = `${location.pathname}${q ? `?${q}` : ""}${location.hash}`;
  if (url !== `${location.pathname}${location.search}${location.hash}`) history.replaceState(null, "", url);
}

function bind() {
  const c = $("c-in");
  c.addEventListener("input", () => {
    const x = parseNum(c.value);
    const ok = x !== null && inRange(toYd(x));
    markBad(ok ? "" : `Type ${rangeText()}.`);
    if (!ok) return;
    st.c = clamp(toYd(x));
    update();
  });
  c.addEventListener("blur", () => { markBad(""); update(); });
  const stepBy = (dir) => () => {
    const cur = shown(st.c);
    const n = dir > 0 ? Math.floor(cur + 1e-9) + 1 : Math.ceil(cur - 1e-9) - 1;
    st.c = clamp(toYd(n));
    markBad("");
    update();
  };
  $("c-dn").addEventListener("click", stepBy(-1));
  $("c-up").addEventListener("click", stepBy(1));
  $("m-off").addEventListener("click", () => { st.m = false; update(); });
  $("m-on").addEventListener("click", () => { st.m = true; update(); });
  const seg = (id, k) => $(id).addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-v]");
    if (!btn) return;
    st[k] = btn.dataset.v;
    update();
  });
  seg("g-seg", "g");
  seg("b-seg", "b");
  seg("s-seg", "s");
  $("copy-btn").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      $("copy-msg").textContent = "Link copied.";
    } catch (e) {
      $("copy-msg").textContent = "Copy the address bar to share.";
    }
  });
  let last = window.innerWidth;
  window.addEventListener("resize", () => {
    if (window.innerWidth === last) return;
    last = window.innerWidth;
    renderStrip(pageView(st, model));
  });
}

async function start() {
  model = await loadModel();
  st = parseQuery(location.search.slice(1));
  $("app").hidden = false;
  bind();
  update();
  $("app-loading").hidden = true;
  window.__rangeReady = true;
}

start().catch((e) => {
  $("app-loading").hidden = true;
  $("app-error").hidden = false;
  throw e;
});
