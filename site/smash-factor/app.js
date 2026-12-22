/*
 * Tool 011, smash factor check: the page. Reads the URL state, runs view.js on smash.js and the ball
 * flight lab's model (site/ball-flight/flight.js and its data, read only), and draws the answer, the
 * ladder, the cost table, the face picture, the Tour list and the monitor note.
 */

import { loadModel } from "../ball-flight/flight.js";
import { createSmash, RUNGS, CLUB_SPEED_MPH, SMASH_INPUT, MPH_TO_MS, DEFAULT_RUNG_BY_GROUP } from "./smash.js";
import { parseQuery, toQuery, pageView, MINUS, fmt } from "./view.js";

const $ = (id) => document.getElementById(id);
const SVGNS = "http://www.w3.org/2000/svg";

let sm = null;
let st = null;

// ------------------------------------------------------------------ helpers

function svgEl(tag, attrs, text) {
  const e = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs || {})) e.setAttribute(k, String(v));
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
const sref = (id) => `<a class="sref" href="#${id}">${id.toUpperCase()}</a>`;
/** "(S7)" kept on one line: without the group the bracket can wrap alone. */
const srcs = (...ids) => `<span class="srcs">(${ids.map(sref).join(", ")})</span>`;
/** Turn "(S7)" style references in view texts into links. */
const linkRefs = (s) => esc(s).replace(/\(S(\d+)\)/g, (_, n) => srcs("s" + n));
const SHORT = { scratch: "Scratch", "14.5": "14.5, average", bogey: "Bogey" };
const toMph = (x) => (st.ms ? x / MPH_TO_MS : x);

// ------------------------------------------------------------------ inputs

function fieldText(id, value) {
  const el = $(id);
  if (document.activeElement === el) return;
  el.value = value;
  el.classList.remove("bad");
}

function bindNumber(id, errId, read, msg) {
  const el = $(id);
  el.addEventListener("input", () => {
    const raw = el.value.trim();
    const x = raw === "" ? null : parseNum(raw);
    const ok = x !== null && read(x);
    el.classList.toggle("bad", !ok);
    $(errId).textContent = ok ? "" : msg();
    if (ok) update();
  });
  el.addEventListener("blur", (e) => {
    el.classList.remove("bad");
    renderInputs(pageView(sm, st));
    // Clearing the message moves the controls below it, so wait until a click on one of them lands.
    const clear = () => { if (!el.classList.contains("bad")) $(errId).textContent = ""; };
    document.addEventListener("pointerup", () => setTimeout(clear, 0), { once: true });
    setTimeout(clear, e.relatedTarget ? 1500 : 600);
  });
}

const inSmash = (s) => SMASH_INPUT[0] - 1e-12 <= s && s <= SMASH_INPUT[1] + 1e-12;
const spd = (mph) => (st.ms ? fmt(mph * MPH_TO_MS, 1) : fmt(mph, 1).replace(/\.0$/, ""));
const su = () => (st.ms ? "m/s" : "mph");

function bindInputs() {
  bindNumber("cs-in", "cs-err", (x) => {
    const cs = toMph(x);
    if (cs < CLUB_SPEED_MPH[0] - 1e-9 || cs > CLUB_SPEED_MPH[1] + 1e-9) return false;
    const c = Math.min(Math.max(cs, CLUB_SPEED_MPH[0]), CLUB_SPEED_MPH[1]);
    if (st.sf_mode) {
      st.cs = c;
      st.bs = c * st.sf;
      return true;
    }
    if (!inSmash(st.bs / c)) return false;
    st.cs = c;
    return true;
  }, () => `Type ${spd(CLUB_SPEED_MPH[0])} to ${spd(CLUB_SPEED_MPH[1])} ${su()}, within 1.0 to 1.6 of your ball speed.`);

  bindNumber("bs-in", "bs-err", (x) => {
    const bs = toMph(x);
    if (!(bs > 0) || !inSmash(bs / st.cs)) return false;
    st.bs = bs;
    st.sf_mode = false;
    delete st.sf;
    return true;
  }, () => `Type ${spd(st.cs * SMASH_INPUT[0])} to ${spd(st.cs * SMASH_INPUT[1])} ${su()} for this club speed.`);

  bindNumber("sf-in", "sf-err", (x) => {
    if (!inSmash(x)) return false;
    st.sf = x;
    st.sf_mode = true;
    st.bs = st.cs * x;
    return true;
  }, () => "Type 1.0 to 1.6.");

  $("c-in").addEventListener("change", (e) => { st.c = e.target.value; update(); });
  $("h-in").addEventListener("change", (e) => { st.h = e.target.value; update(); });
  const setGroup = (g) => () => {
    st.g = g;
    if (!RUNGS[g].some((r) => r.key === st.h)) st.h = DEFAULT_RUNG_BY_GROUP[g];
    update();
  };
  $("g-men").addEventListener("click", setGroup("men"));
  $("g-women").addEventListener("click", setGroup("women"));
  $("mon-radar").addEventListener("click", () => { st.mon = "radar"; update(); });
  $("mon-camera").addEventListener("click", () => { st.mon = "camera"; update(); });
  $("ms-mph").addEventListener("click", () => { st.ms = false; update(); });
  $("ms-ms").addEventListener("click", () => { st.ms = true; update(); });
  $("m-yd").addEventListener("click", () => { st.m = false; update(); });
  $("m-m").addEventListener("click", () => { st.m = true; update(); });

  $("copy-btn").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      $("copy-msg").textContent = "Link copied.";
    } catch (e) {
      $("copy-msg").textContent = "Copy the address bar to share.";
    }
  });
}

function pressed(id, on) {
  $(id).setAttribute("aria-pressed", String(on));
}

function renderInputs(v) {
  fieldText("cs-in", v.cs_text);
  fieldText("bs-in", v.bs_text);
  fieldText("sf-in", v.smash_text);
  $("cs-unit").textContent = v.speed_unit;
  $("bs-unit").textContent = v.speed_unit;
  $("c-in").value = st.c;
  const h = $("h-in");
  const want = RUNGS[st.g].map((r) => r.key).join("|") + (v.amateur_benchmark ? "" : "|tour");
  if (h.dataset.keys !== want) {
    h.dataset.keys = want;
    h.innerHTML = v.amateur_benchmark
      ? RUNGS[st.g].map((r) => `<option value="${esc(r.key)}">${esc(SHORT[r.key] || r.label)}</option>`).join("")
      : `<option value="tour">PGA Tour, ${esc(v.chosen_smash_text)}</option>`;
  }
  h.value = v.amateur_benchmark ? st.h : "tour";
  h.disabled = !v.amateur_benchmark;
  pressed("g-men", st.g === "men");
  pressed("g-women", st.g === "women");
  pressed("mon-radar", st.mon === "radar");
  pressed("mon-camera", st.mon === "camera");
  pressed("ms-mph", !st.ms);
  pressed("ms-ms", st.ms);
  pressed("m-yd", !st.m);
  pressed("m-m", st.m);
}

// ------------------------------------------------------------------ answer

function renderAnswer(v) {
  $("ans-smash").textContent = v.smash_text;
  const ch = v.rungs.find((r) => r.chosen);
  $("ans-vs").innerHTML = v.amateur_benchmark
    ? `<span class="vs-k">${esc(ch.label)} <span class="vs-src">TrackMan average</span></span> <b>${esc(ch.smash_text)}</b>`
    : `<span class="vs-k">PGA Tour ${esc(v.club_name)} <span class="vs-src">TrackMan average</span></span> <b>${esc(ch.smash_text)}</b>`;
  $("ans-head").textContent = v.headline;
  $("ans-warn").innerHTML = v.warn_text ? `<span class="tag tag-warn">Check</span> ${esc(v.warn_text)}` : "";
  $("ans-note").innerHTML = v.benchmark_note ? `${esc(v.benchmark_note)} ${srcs("s6")}` : "";
  $("ans-gap").innerHTML = `${esc(v.gap_text)} <span class="tag tag-model">modeled</span>`;
  $("mon-note").innerHTML = `<b>${st.mon === "camera" ? "Camera unit." : "Radar unit."}</b> ${linkRefs(v.monitor_note)}`;
  $("lab-smash-line").textContent = `At ${v.cs_text} ${v.speed_unit} the lab's own ${v.club_name} center strike makes a smash of ${v.lab_smash_text}.`;
}

// ------------------------------------------------------------------ ladder

function renderLadder(v) {
  const rows = v.rungs.map((r) => ({ k: r.label, s: r.smash, t: r.smash_text, chosen: r.chosen, you: false }));
  // the user's row goes in order of value; ties sit under the rung
  let at = rows.findIndex((r) => v.smash > r.s + 1e-12);
  if (at < 0) at = rows.length;
  rows.splice(at, 0, { k: "You", s: v.smash, t: v.smash_text, chosen: false, you: true });
  const vals = rows.map((r) => r.s);
  const lo = Math.floor((Math.min(...vals) - 0.005) * 20) / 20;
  const hi = Math.ceil((Math.max(...vals, 1.5) + 0.005) * 20) / 20;
  const pos = (s) => ((s - lo) / (hi - lo)) * 100;
  $("ladder-ctx").innerHTML = v.amateur_benchmark
    ? `Driver, ${st.g === "women" ? "women's" : "men's"} columns. Your <b>${esc(v.smash_text)}</b> from ${esc(v.cs_text)} and ${esc(v.bs_text)} ${esc(v.speed_unit)}.`
    : `${esc(v.club_name[0].toUpperCase() + v.club_name.slice(1))}: the PGA Tour value is the one reference. Your <b>${esc(v.smash_text)}</b> from ${esc(v.cs_text)} and ${esc(v.bs_text)} ${esc(v.speed_unit)}.`;
  $("lad").innerHTML = rows.map((r) => `
    <div class="lad-row${r.you ? " you" : ""}${r.chosen ? " chosen" : ""}" role="listitem">
      <span class="lad-k">${esc(r.k)}${r.chosen ? ' <span class="pick">your column</span>' : ""}</span>
      <span class="lad-track"><span class="lad-dot" style="left:${pos(r.s).toFixed(2)}%"></span></span>
      <span class="lad-v">${esc(r.t)}</span>
    </div>`).join("");
  const ticks = [];
  for (let t = lo; t <= hi + 1e-9; t += 0.05) ticks.push(t);
  $("lad-axis").innerHTML = `<span class="lad-k"></span><span class="lad-scale">${ticks.map((t) =>
    `<span class="tk" style="left:${pos(t).toFixed(2)}%">${fmt(t, 2)}</span>`).join("")}</span><span class="lad-v"></span>`;
  $("ladder-src").innerHTML = v.amateur_benchmark
    ? `TrackMan Combine averages; sample size not published ${srcs("s1")}. Each column is an average, not a target.`
    : `PGA Tour, TrackMan 2023 averages ${srcs("s5")}. No published amateur benchmark exists for this club ${srcs("s6")}.`;
  $("ratio-note").textContent = v.ratio_note;
  $("ratio-note").hidden = !v.amateur_benchmark;
}

// ------------------------------------------------------------------ cost

function renderCost(v) {
  const clubName = v.club_name[0].toUpperCase() + v.club_name.slice(1);
  $("cost-ctx").innerHTML = `${esc(clubName)} at <b>${esc(v.cs_text)} ${esc(v.speed_unit)}</b>. Your ${esc(v.smash_text)}: <b>${esc(v.user_ball_text)} ${esc(v.speed_unit)}</b> of ball speed, modeled carry <b>${esc(v.user_carry_text)} ${esc(v.dist_unit)}</b>.`;
  $("cost-bs-h").textContent = `Ball speed, ${v.speed_unit}`;
  $("cost-carry-h").textContent = `Modeled carry, ${v.dist_unit}`;
  const you = `<tr class="you"><th scope="row"><span class="c-k">You</span><span class="c-s">${esc(v.smash_text)}</span></th>
    <td class="num"><span class="c-v">${esc(v.user_ball_text)}</span></td>
    <td class="num"><span class="c-v">${esc(v.user_carry_text)}</span></td></tr>`;
  const rows = v.rungs.map((r) => `<tr${r.chosen ? ' class="chosen"' : ""}>
    <th scope="row"><span class="c-k">${esc(r.label)}</span><span class="c-s">${esc(r.smash_text)}</span></th>
    <td class="num"><span class="c-v">${esc(r.ball_text)}</span><span class="c-g">${esc(r.ball_gain_text)}</span></td>
    <td class="num"><span class="c-v">${esc(r.carry_text)}</span><span class="c-g gain">${esc(r.carry_gain_text)}</span></td></tr>`);
  $("cost-body").innerHTML = you + rows.join("");
}

// ------------------------------------------------------------------ face

const FACE = { cx: 180, cy: 105, k: 2.9, w: 104, h: 53 }; // px per mm; 53 mm face height (S18), width a sketch

function drawFace(v) {
  const svg = $("face-svg");
  clearSvg(svg);
  const { cx, cy, k } = FACE;
  const W = FACE.w * k, H = FACE.h * k;
  const x0 = cx - W / 2, y0 = cy - H / 2;
  // hosel on the heel side (left)
  svg.appendChild(svgEl("path", { d: `M${x0 + 6} ${y0 + 10} L${x0 - 16} ${y0 - 14} L${x0 - 8} ${y0 - 20} L${x0 + 18} ${y0 + 2} Z`, class: "f-hosel" }));
  svg.appendChild(svgEl("rect", { x: x0, y: y0, width: W, height: H, rx: 34, ry: 30, class: "f-face" }));
  for (let i = 1; i <= 5; i++) {
    const y = y0 + (H * i) / 6;
    svg.appendChild(svgEl("line", { x1: x0 + 26, x2: x0 + W - 26, y1: y, y2: y, class: "f-groove" }));
  }
  // grid guides at 12.7 mm
  svg.appendChild(svgEl("line", { x1: x0 + 8, x2: x0 + W - 8, y1: cy, y2: cy, class: "f-guide" }));
  svg.appendChild(svgEl("line", { x1: cx, x2: cx, y1: y0 + 4, y2: y0 + H - 4, class: "f-guide" }));
  const pt = { toe: [1, 0], heel: [-1, 0], high: [0, -1], low: [0, 1] };
  for (const s of v.strikes) {
    const [dx, dy] = pt[s.position];
    const x = cx + dx * s.offset_mm * k, y = cy + dy * s.offset_mm * k;
    const big = s.offset_mm > 20;
    svg.appendChild(svgEl("circle", { cx: x, cy: y, r: 5.5, class: s.gained ? "f-pt gain" : "f-pt" }));
    const txt = `${s.gained ? "+" : MINUS}${s.lost_text}`;
    let tx = x, ty, anchor = "middle";
    if (dy !== 0) { tx = x + 10; ty = y + 4.5; anchor = "start"; }
    else ty = big ? y - 11 : y + 20;
    svg.appendChild(svgEl("text", { x: tx, y: ty, "text-anchor": anchor, class: s.gained ? "f-lbl gain" : "f-lbl" }, txt));
  }
  svg.appendChild(svgEl("circle", { cx, cy, r: 6.5, class: "f-center" }));
  svg.appendChild(svgEl("text", { x: cx + 9, y: cy - 8, "text-anchor": "start", class: "f-lbl c" }, `${v.robot_center_text}`));
  svg.appendChild(svgEl("text", { x: x0 + 4, y: y0 + H + 22, class: "f-side" }, "Heel"));
  svg.appendChild(svgEl("text", { x: x0 + W - 4, y: y0 + H + 22, "text-anchor": "end", class: "f-side" }, "Toe"));
  svg.appendChild(svgEl("text", { x: cx, y: y0 + H + 22, "text-anchor": "middle", class: "f-unit" }, `${v.speed_unit} against center`));

  $("face-ctx").innerHTML = `Ball speed the robot lost off center. Center: <b>${esc(v.robot_center_text)} ${esc(v.speed_unit)}</b> at ${esc(v.robot_cs_text)} ${esc(v.speed_unit)} club speed ${srcs("s19")}.`;
  $("face-mph-h").textContent = `Ball speed, ${v.speed_unit}`;
  const name = { toe: "Toe", heel: "Heel", high: "High", low: "Low" };
  $("face-body").innerHTML = v.strikes.map((s) => `<tr${s.gained ? ' class="gain"' : ""}>
    <th scope="row">${name[s.position]}, ${s.offset_mm} mm</th>
    <td class="num">${s.gained ? "+" : MINUS}${esc(s.lost_text)}${s.gained ? " gained" : ""}</td>
    <td class="num">${s.gained ? "+" : MINUS}${esc(s.lost_pct_text)}%</td></tr>`).join("");
  $("lab-line").textContent = v.lab_line;
}

// ------------------------------------------------------------------ irons

function renderIrons(v) {
  const mine = v.tour.find((t) => t.chosen);
  $("irons-you").innerHTML = `Your ${esc(v.club_name)}: <b>${esc(v.smash_text)}</b>. PGA Tour ${esc(v.club_name)}: <b>${esc(mine.smash_text)}</b>.`;
  $("tour-list").innerHTML = v.tour.map((t) => `<li${t.chosen ? ' class="chosen"' : ""}><span>${esc(t.club_name[0].toUpperCase() + t.club_name.slice(1))}</span><b>${esc(t.smash_text)}</b></li>`).join("");
}

// ------------------------------------------------------------------ main

function renderAll(v) {
  renderInputs(v);
  renderAnswer(v);
  renderLadder(v);
  renderCost(v);
  drawFace(v);
  renderIrons(v);
}

function update() {
  const v = pageView(sm, st);
  renderAll(v);
  const q = toQuery(st);
  const url = location.pathname + (q ? "?" + q : "") + location.hash;
  if (url !== location.pathname + location.search + location.hash) history.replaceState(null, "", url);
}

async function main() {
  const [model, data] = await Promise.all([
    loadModel(),
    fetch(new URL("data/smash.json", import.meta.url)).then((r) => {
      if (!r.ok) throw new Error(`smash.json: HTTP ${r.status}`);
      return r.json();
    }),
  ]);
  sm = createSmash(model, data);
  st = parseQuery(location.search.replace(/^\?/, ""));
  bindInputs();
  $("app-loading").hidden = true;
  $("app").hidden = false;
  window.__smashReady = true;
  renderAll(pageView(sm, st));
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
