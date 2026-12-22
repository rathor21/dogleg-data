/*
 * Tool 012, putting speed lab: the page. Reads the URL state, runs view.js on putt.js, and draws
 * the answer, the hole and its gauge, the ladder, the same-stroke lanes, the slope panel, the
 * claims and the drill card.
 */

import { FT, IN, RH, BALL_D_M, MPS_TO_MPH, plan } from "./putt.js";
import { parseQuery, toQuery, pageView, modelArgs, RANGES, MINUS, fmt, trim } from "./view.js";

const $ = (id) => document.getElementById(id);
const SVGNS = "http://www.w3.org/2000/svg";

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
  const t = String(s).trim().replace(MINUS, "-").replace(/\s+/g, "");
  if (!NUM_RE.test(t)) return null;
  const x = Number(t);
  return Number.isFinite(x) ? x : null;
}
const sref = (n) => `<a class="sref" href="#s${n}">S${n}</a>`;
/** Turn "S16" style references in view texts into links. */
const linkRefs = (s) => esc(s).replace(/\bS(\d{1,2})\b/g, (_, n) => sref(n));
/** "8.2 cm (3.2 in)" to ["8.2 cm", "3.2 in"]. */
const splitW = (t) => { const m = /^(.*) \((.*)\)$/.exec(t); return m ? [m[1], m[2]] : [t, ""]; };
const round6 = (x) => Number(x.toFixed(6));
const clamp = (x, r) => Math.min(Math.max(x, r[0]), r[1]);

// ------------------------------------------------------------------ inputs

// Each field: how the typed number maps to the URL unit, and the stepper's step in the shown unit.
const FIELDS = {
  s: { toState: (x) => x, fromState: (x) => x, step: () => 0.5, unit: () => "ft", range: () => RANGES.s },
  d: {
    toState: (x) => (st.m ? round6(x / FT) : x),
    fromState: (x) => (st.m ? x * FT : x),
    step: () => (st.m ? 0.1 : 1),
    unit: () => (st.m ? "m" : "ft"),
    range: () => (st.m ? [0.3, 18.29] : RANGES.d),
  },
  p: { toState: (x) => x, fromState: (x) => x, step: () => 0.5, unit: () => "%", range: () => RANGES.p },
  r: {
    toState: (x) => (st.m ? round6(x / IN) : x),
    fromState: (x) => (st.m ? x * IN : x),
    step: () => (st.m ? 0.05 : 1),
    unit: () => (st.m ? "m" : "in"),
    range: () => (st.m ? [0, 2.44] : RANGES.r),
  },
  o: { toState: (x) => x, fromState: (x) => x, step: () => 1, unit: () => "mm", range: () => RANGES.o },
};
const rangeText = (k) => {
  const [lo, hi] = FIELDS[k].range();
  const u = FIELDS[k].unit();
  const sp = u === "%" ? "" : " ";
  return `Type ${trim(lo, 2).replace("-", MINUS)} to ${trim(hi, 2)}${sp}${u}.`;
};

function setState(k, x) {
  st[k] = clamp(x, RANGES[k]) + 0;
}

function bindField(k) {
  const el = $(`${k}-in`);
  const err = $(`${k}-err`);
  el.addEventListener("input", () => {
    const x = parseNum(el.value);
    const [lo, hi] = FIELDS[k].range();
    const ok = x !== null && x >= lo - 1e-9 && x <= hi + 1e-9;
    el.classList.toggle("bad", !ok);
    err.textContent = ok ? "" : rangeText(k);
    if (ok) {
      setState(k, FIELDS[k].toState(x));
      update(k);
    }
  });
  el.addEventListener("blur", () => {
    el.classList.remove("bad");
    err.textContent = "";
    renderInputs(pageView(st));
  });
  const stepBy = (dir) => () => {
    const step = FIELDS[k].step();
    const shown = FIELDS[k].fromState(st[k]);
    const n = dir > 0 ? Math.floor(shown / step + 1e-9) + 1 : Math.ceil(shown / step - 1e-9) - 1;
    const [lo, hi] = FIELDS[k].range();
    const next = clamp(round6(n * step), [lo, hi]);
    setState(k, FIELDS[k].toState(next));
    el.classList.remove("bad");
    err.textContent = "";
    update();
  };
  $(`${k}-dn`).addEventListener("click", stepBy(-1));
  $(`${k}-up`).addEventListener("click", stepBy(1));
}

function bindInputs() {
  for (const k of Object.keys(FIELDS)) bindField(k);
  $("mph-off").addEventListener("click", () => { st.mph = false; update(); });
  $("mph-on").addEventListener("click", () => { st.mph = true; update(); });
  $("m-off").addEventListener("click", () => { st.m = false; update(); });
  $("m-on").addEventListener("click", () => { st.m = true; update(); });
  $("copy-btn").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      $("copy-msg").textContent = "Link copied.";
    } catch (e) {
      $("copy-msg").textContent = "Copy the address bar to share.";
    }
  });
}

function fieldText(id, value, typing) {
  const el = $(id);
  if (typing && document.activeElement === el) return;
  el.value = value.replace("-", MINUS);
}

function renderInputs(v, typing) {
  fieldText("s-in", v.s_text, typing === "s");
  fieldText("d-in", v.d_field, typing === "d");
  fieldText("p-in", v.p_field, typing === "p");
  fieldText("r-in", v.r_field, typing === "r");
  fieldText("o-in", v.o_field, typing === "o");
  $("d-unit").textContent = v.dist_unit;
  $("r-unit").textContent = v.dist_unit === "m" ? "m" : "in";
  $("p-words").textContent = v.slope_text;
  const pressed = (id, on) => $(id).setAttribute("aria-pressed", String(on));
  pressed("mph-off", !st.mph);
  pressed("mph-on", st.mph);
  pressed("m-off", !st.m);
  pressed("m-on", st.m);
  for (const k of Object.keys(FIELDS)) {
    const [lo, hi] = RANGES[k];
    $(`${k}-dn`).disabled = st[k] <= lo;
    $(`${k}-up`).disabled = st[k] >= hi;
  }
}

// ------------------------------------------------------------------ answer

function renderAnswer(v) {
  const su = v.speed_unit;
  const ok = v.status === "ok";
  $("answer").classList.toggle("no-stop", !ok);
  if (ok) {
    $("ans-main").innerHTML = `<span class="big">${esc(v.hole_speed_text)}</span><span class="big-u">${esc(su)}</span>`;
  } else {
    $("ans-main").innerHTML = `<span class="big big-words">Does not stop</span>`;
  }
  const limK = v.off_center ? `Capture limit at ${esc(v.offset_text)} off center` : "Capture limit";
  $("ans-limit").innerHTML = `<span class="lim-k">${limK} (${sref(6)})</span><span class="lim-v">${esc(v.capture_text)} <span class="lim-u">${esc(su)}</span></span>`
    + (ok ? `<span class="verdict ${v.captured ? "v-drop" : "v-lip"}">${v.captured ? "the ball drops" : "the ball lips out"}</span>` : "");
  $("ans-stats").innerHTML = ok
    ? `<div class="stat stat-w"><span class="stat-k">Catch width</span><span class="stat-v">${esc(splitW(v.width_text)[0])}</span><span class="stat-s">${splitW(v.width_text)[1] ? `${esc(splitW(v.width_text)[1])}, ` : ""}hole ${esc(v.hole_d_text)}</span></div>`
      + `<div class="stat"><span class="stat-k">Off the putter</span><span class="stat-v">${esc(v.launch_text)} <span class="stat-u">${esc(su)}</span></span><span class="stat-s">launch speed</span></div>`
    : `<div class="stat stat-w"><span class="stat-k">No-stop grade</span><span class="stat-v">${esc(v.no_stop_grade_text)} <span class="stat-u">downhill</span></span><span class="stat-s">at stimp ${esc(v.s_text)}</span></div>`
      + `<div class="stat"><span class="stat-k">Your grade</span><span class="stat-v">${esc(v.slope_text)}</span><span class="stat-s">along the line</span></div>`;
  $("ans-head").textContent = v.headline;
  $("ans-reason").textContent = v.reason_text;
  $("ans-warn").innerHTML = v.steep_text ? `<span class="tag tag-steep">steep</span> ${linkRefs(v.steep_text)}` : "";
  $("ans-note").innerHTML = v.roll_note ? linkRefs(v.roll_note) : "";
}

// ------------------------------------------------------------------ hole and gauge

const HOLE = { cx: 150, cy: 142, k: 1.55 }; // px per mm

function drawHole(v) {
  const svg = $("hole-svg");
  clearSvg(svg);
  const a = modelArgs(st);
  const pl = plan(a.stimp, a.length_m, a.roll_m, a.slope_pct, a.offset_m);
  const { cx, cy, k } = HOLE;
  const R = RH * 1000 * k;
  const ok = pl.status === "ok";
  const w = ok ? pl.effective_width_m * 1000 * k : 0;
  const defs = svgEl("defs");
  const clip = svgEl("clipPath", { id: "hole-clip" });
  clip.appendChild(svgEl("circle", { cx, cy, r: R }));
  defs.appendChild(clip);
  const pat = svgEl("pattern", { id: "hatch", width: 7, height: 7, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" });
  pat.appendChild(svgEl("rect", { width: 7, height: 7, class: "h-band-bg" }));
  pat.appendChild(svgEl("line", { x1: 0, y1: 0, x2: 0, y2: 7, class: "h-hatch" }));
  defs.appendChild(pat);
  svg.appendChild(defs);
  // turf ring and hole
  svg.appendChild(svgEl("circle", { cx, cy, r: R + 10, class: "h-turf" }));
  svg.appendChild(svgEl("circle", { cx, cy, r: R, class: "h-cup" }));
  if (w > 0) svg.appendChild(svgEl("rect", { x: cx - w / 2, y: cy - R - 2, width: w, height: 2 * R + 4, fill: "url(#hatch)", "clip-path": "url(#hole-clip)", class: "h-band" }));
  svg.appendChild(svgEl("circle", { cx, cy, r: R, class: "h-rim" }));
  // dimension above the hole: the catch width, in its own strip
  const yDim = cy - R - 22;
  if (w > 0) {
    svg.appendChild(svgEl("line", { x1: cx - w / 2, x2: cx + w / 2, y1: yDim, y2: yDim, class: "h-dim" }));
    for (const x of [cx - w / 2, cx + w / 2]) svg.appendChild(svgEl("line", { x1: x, x2: x, y1: yDim - 4, y2: yDim + 5, class: "h-dim" }));
    svg.appendChild(svgEl("text", { x: cx, y: yDim - 13, "text-anchor": "middle", class: "h-lbl" }, `catch width ${fmt(pl.effective_width_m * 100, 1)} cm`));
  } else {
    svg.appendChild(svgEl("text", { x: cx, y: yDim - 10, "text-anchor": "middle", class: "h-lbl h-lbl-x" }, ok ? "no catch width at this speed" : "the ball does not stop"));
  }
  // ball below the hole, on its line, at the entry offset
  const br = (BALL_D_M / 2) * 1000 * k;
  const bx = cx + st.o * k;
  const by = cy + R + 18 + br;
  svg.appendChild(svgEl("line", { x1: bx, x2: bx, y1: by - br - 2, y2: cy - R - 4, class: "h-path" }));
  svg.appendChild(svgEl("path", { d: `M${bx - 5} ${cy - R + 4} L${bx} ${cy - R - 4} L${bx + 5} ${cy - R + 4}`, class: "h-arrow" }));
  svg.appendChild(svgEl("circle", { cx: bx, cy: by, r: br, class: "h-ball" }));
  // the ball's label sits left of the ball, clear of the hole
  const lx = bx - br - 8;
  svg.appendChild(svgEl("text", { x: lx, y: by - 2, "text-anchor": "end", class: "h-lbl2" }, "ball"));
  svg.appendChild(svgEl("text", { x: lx, y: by + 13, "text-anchor": "end", class: "h-lbl3" }, st.o > 0 ? `${trim(st.o, 1)} mm off` : "centered"));
  $("hole-svg-t").textContent = ok
    ? `The hole from above, 10.8 cm across, with ${fmt(pl.effective_width_m * 100, 1)} cm of it shaded: the width that catches the ball at ${v.hole_speed_text} ${v.speed_unit}.`
    : "The hole from above. The ball does not stop on this slope, so no width is shaded.";
  renderGauge(v, pl);
}

function renderGauge(v, pl) {
  const ok = pl.status === "ok";
  const conv = (x) => (st.mph ? x * MPS_TO_MPH : x);
  const top = ok ? Math.max(2, pl.hole_speed * 1.1) : 2;
  const pos = (x) => (x / top) * 100;
  const place = (p) => (p < 18 ? "l" : p > 82 ? "r" : "c");
  const su = v.speed_unit;
  const pc = pos(pl.capture_speed);
  $("g-top").innerHTML = `<span class="g-lbl g-lim ${place(pc)}" style="left:${pc.toFixed(2)}%">limit <b>${esc(v.capture_text)}</b></span>`;
  let track = `<span class="g-ok" style="width:${pc.toFixed(2)}%"></span><span class="g-mark g-limit" style="left:${pc.toFixed(2)}%"></span>`;
  if (ok) {
    const ph = Math.min(pos(pl.hole_speed), 100);
    track += `<span class="g-dot ${pl.captured ? "" : "lip"}" style="left:${ph.toFixed(2)}%"></span>`;
    $("g-bot").innerHTML = `<span class="g-lbl g-hole ${place(ph)}" style="left:${ph.toFixed(2)}%">at the hole <b>${esc(v.hole_speed_text)}</b></span>`;
  } else {
    $("g-bot").innerHTML = `<span class="g-lbl g-hole l" style="left:0%">the ball does not stop</span>`;
  }
  $("g-track").innerHTML = track;
  const step = st.mph ? 1 : 0.5;
  const ticks = [];
  for (let t = 0; t <= conv(top) + 1e-9; t += step) ticks.push(t);
  $("g-ticks").innerHTML = ticks.map((t) => {
    const p = pos(st.mph ? t / MPS_TO_MPH : t);
    return `<span class="tk ${place(p)}" style="left:${p.toFixed(2)}%">${st.mph ? fmt(t, 0) : fmt(t, 1)}</span>`;
  }).join("") + `<span class="tk-u">${esc(su)}</span>`;
  $("gauge-ctx").innerHTML = ok
    ? `Speed at the hole against the capture limit${v.off_center ? ` at ${esc(v.offset_text)} off center` : " for a centered ball"}. The ball ${pl.captured ? "drops" : "lips out"}.`
    : `On this slope the ball does not stop, so it has no speed at the hole to plot.`;
}

// ------------------------------------------------------------------ panels

function renderLadder(v) {
  $("ladder-ctx").textContent = `${v.len_text} putt, ${v.slope_text}, stimp ${v.s_text}.`;
  $("lad-u1").textContent = v.speed_unit;
  $("lad-u2").textContent = v.speed_unit;
  const dash = `<span class="none">does not stop</span>`;
  $("lad-body").innerHTML = v.ladder.map((r) => {
    const notes = [];
    if (r.note) notes.push(r.roll_in === 17 ? `${esc(r.note)} <span class="nw">(${sref(10)})</span>` : r.roll_in === 18 ? `${esc(r.note)} <span class="nw">(${sref(2)})</span>` : esc(r.note));
    if (r.captured === false) notes.push(`<span class="lip">${esc(r.verdict_text)}</span>`);
    const cls = [r.chosen ? "chosen" : "", r.captured === false ? "lipped" : ""].filter(Boolean).join(" ");
    return `<tr${cls ? ` class="${cls}"` : ""}><th scope="row"><span class="l-k">${esc(r.label)}${r.chosen ? ' <span class="pick">yours</span>' : ""}</span>${notes.length ? `<span class="l-n">${notes.join(" &middot; ")}</span>` : ""}</th>`
      + `<td class="num">${r.launch_text ? esc(r.launch_text) : dash}</td><td class="num">${r.hole_text ? esc(r.hole_text) : dash}</td><td class="num">${r.width_cm_text ? esc(r.width_cm_text) : dash}</td></tr>`;
  }).join("");
  $("lad-limit").textContent = v.ladder_limit_text;
  // On a grade where the ball does not stop, every rung is empty: the limit line says so once.
  $("lad-body").closest(".table-wrap").hidden = v.status !== "ok";
}

function renderGreens(v) {
  $("greens-ctx").textContent = v.greens_lead;
  if (!v.greens.length) {
    $("greens-list").innerHTML = "";
    return;
  }
  const a = modelArgs(st);
  const pl = plan(a.stimp, a.length_m, a.roll_m, a.slope_pct, a.offset_m);
  const rps = pl.same_stroke.map((x) => x.roll_past_m);
  // one scale for the three lanes: from the shortest finish (or the hole) to the longest (or the hole)
  const known = rps.filter((x) => x !== null);
  const lo = Math.min(0, ...known), hi = Math.max(0, ...known, lo + 0.3);
  const at = (x) => 6 + ((x - lo) / (hi - lo)) * 88;
  const hole = at(0);
  $("greens-list").innerHTML = v.greens.map((g, i) => {
    const rp = rps[i];
    const p = rp === null ? 100 : at(rp);
    return `<div class="lane-row${g.yours ? " yours" : ""}" role="listitem">
      <span class="lane-k">Stimp ${esc(g.stimp_text)}${g.yours ? ' <span class="pick">your green</span>' : ""}</span>
      <span class="lane" aria-hidden="true"><span class="lane-hole" style="left:${hole.toFixed(2)}%"></span><span class="lane-ball${g.short ? " short" : ""}" style="left:${p.toFixed(2)}%"></span></span>
      <span class="lane-v${g.short ? " short" : ""}">${esc(g.end_text)}</span>
    </div>`;
  }).join("");
}

function renderSlope(v) {
  $("slope-ctx").textContent = v.slope_lead;
  $("sl-u1").textContent = v.speed_unit;
  $("sl-u2").textContent = v.speed_unit;
  $("slope-body").innerHTML = v.slope_rows.map((r) => `<tr${r.yours ? ' class="chosen"' : ""}>
    <th scope="row"><span class="l-k">${esc(r.grade_text)}${r.yours ? ' <span class="pick">yours</span>' : ""}</span>${r.beyond_guide ? '<span class="tag tag-steep">steep</span>' : ""}</th>
    <td class="num">${esc(r.launch_text)}</td><td class="num">${esc(r.hole_text)}</td><td class="end${/short/.test(r.same_text) ? " short" : ""}">${esc(r.same_text)}</td></tr>`).join("");
  $("nostop-line").innerHTML = linkRefs(v.no_stop_line);
}

function renderClaims(v) {
  $("claim-grid").innerHTML = v.claims.map((c) => `<article class="claim">
    <p class="claim-v">${esc(c.figure_text)} <span class="claim-u">past</span></p>
    <p class="claim-who">${esc(c.who)}</p>
    <p class="claim-kind"><span class="tag tag-kind">${esc(c.kind)}</span> ${sref(c.src.slice(1))}</p>
    <p class="claim-note">${esc(c.note)}</p>
    <p class="claim-yours">${esc(c.yours_text)} <span class="tag tag-model">modeled</span></p>
  </article>`).join("");
}

function renderDrill(v) {
  $("drill-list").innerHTML = v.drill.map((d) => `<li>${linkRefs(d)}</li>`).join("");
}

// ------------------------------------------------------------------ main

function renderAll(v, typing) {
  renderInputs(v, typing);
  renderAnswer(v);
  drawHole(v);
  renderLadder(v);
  renderGreens(v);
  renderSlope(v);
  renderClaims(v);
  renderDrill(v);
}

function update(typing) {
  const v = pageView(st);
  renderAll(v, typing);
  const q = toQuery(st);
  const url = location.pathname + (q ? "?" + q : "") + location.hash;
  if (url !== location.pathname + location.search + location.hash) history.replaceState(null, "", url);
}

function main() {
  st = parseQuery(location.search.replace(/^\?/, ""));
  bindInputs();
  $("app-loading").hidden = true;
  $("app").hidden = false;
  window.__puttReady = true;
  renderAll(pageView(st));
  if (location.hash) {
    const target = document.getElementById(location.hash.slice(1));
    if (target) target.scrollIntoView();
  }
}

try {
  main();
} catch (e) {
  console.error(e);
  $("app-loading").hidden = true;
  $("app-error").hidden = false;
}
