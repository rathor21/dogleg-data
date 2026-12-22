/*
 * Tool 020, drop options helper: the page. Reads the URL state, runs view.js on relief.js, and draws the headline,
 * the ranked options with their inputs, the relief diagram and the rule card. Every number comes from relief.js.
 */

import {
  BASELINES, DIST_YD, M_RANGE, ON_LINE, LATERAL, stateFromUrl, urlFromState, presetSpots, PRESETS, ydToM, mToYd,
} from "./relief.js";
import { pageView, LIE_TEXT } from "./view.js";

const $ = (id) => document.getElementById(id);
const NS = "http://www.w3.org/2000/svg";
let st = null;
let v = null;

// ------------------------------------------------------------------ helpers

function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
}
const sref = (n) => `<a class="sref" href="#${n.toLowerCase()}">${n}</a>`;
const NBSP = "\u00a0";
const srcs = (...ns) => `<span class="srcs">(${ns.map(sref).join(", ")})</span>`;
/** S-numbers in a text become links; the bracket stays on one line, tied to the word before it. */
const linkRefs = (s) => esc(s).replace(/ \(([^()]*?\b[SG]\d{1,2}\b[^()]*)\)/g, (_, inner) => `${NBSP}<span class="srcs">(${inner.replace(/\b[SG]\d{1,2}\b/g, (k) => sref(k))})</span>`);
const nw = (s) => `<span class="nw">${esc(s)}</span>`;
const unit = () => (st.units === "m" ? "m" : "yd");
const fxNote = () => (st.situation === "red" ? "at the edge" : "at the ball");
const shown = (yd) => (st.units === "m" ? ydToM(yd) : yd);

/** The next distance in yards one displayed unit up or down from yd, inside lo to hi; null at the end. */
function stepYd(yd, dir, lo, hi) {
  if (st.units === "yd") {
    const n = yd + dir;
    return n < lo || n > hi ? null : n;
  }
  let m = ydToM(yd) + dir;
  while (m >= M_RANGE[0] && m <= M_RANGE[1]) {
    const n = mToYd(m);
    if (n !== yd && n >= lo && n <= hi) return n;
    if (n < lo || n > hi) return null;
    m += dir;
  }
  return null;
}

/** A typed distance in the current unit as yards, or an error text. */
function parseDist(text, lo, hi) {
  const m = /^\s*(\d{1,4})\s*(yd|yds|yards?|m|metres?|meters?)?\s*$/i.exec(text);
  const range = `${shown(lo)} to ${shown(hi)} ${unit()}`;
  if (!m) return { err: `Type a whole number from ${range}.` };
  const n = Number(m[1]);
  let yd;
  if (st.units === "m") {
    if (n < M_RANGE[0] || n > M_RANGE[1]) return { err: `Type a whole number from ${range}.` };
    yd = mToYd(n);
  } else yd = n;
  if (yd < lo || yd > hi) return { err: `Type a whole number from ${range}.` };
  return { yd };
}

// ------------------------------------------------------------------ the answer card

function renderAnswer() {
  $("chips").innerHTML = v.chips.map((c) => `<button type="button" class="chip chip-${c.key}" data-s="${c.key}" aria-pressed="${c.on}">${esc(c.label)}</button>`).join("");
  $("base").innerHTML = BASELINES.map((b) => `<button type="button" data-b="${b}" aria-pressed="${b === st.baseline}" aria-label="${b === "tour" ? "Tour" : `${b} handicap`}">${b === "tour" ? "Tour" : b}</button>`).join("");
  $("e5-fld").hidden = !v.e5_shown;
  $("e5-on").setAttribute("aria-pressed", String(v.e5_on));
  $("e5-off").setAttribute("aria-pressed", String(!v.e5_on));
  const tag = v.baseline_src === "S11" ? `${esc(v.baseline_label)}${NBSP}${srcs("S11")}` : `${esc(v.baseline_label)} <span class="tag tag-mod">MODELED</span>`;
  $("ans-tag").innerHTML = `Best option, ${tag}`;
  $("headline").innerHTML = `<span class="h-name">${esc(v.head_name)}:</span> <span class="nw h-math">${esc(v.head_math)}</span> strokes to hole out`;
  // the runner-up's spot beside the gap, so its figure is on the first screen with the headline
  const nxt = v.rows[1];
  const spot = nxt ? ` ${nw(`(${nxt.dist_text}, ${nxt.lie_text.toLowerCase()})`)}` : "";
  $("gap").innerHTML = (/^\d/.test(v.gap) ? v.gap.replace(/^(\d+\.\d+) better/, '<span class="nw">$1 better</span>') : esc(v.gap)) + spot;
  $("answer").dataset.tied = String(v.rows.length > 1 && v.rows[1].tied);
}

// ------------------------------------------------------------------ the option rows

function rowHtml(r) {
  const id = r.id;
  const lat = LATERAL.includes(id);
  const dist = lat
    ? `<div class="fixed-box" id="d-${id}" aria-label="${esc(r.name)} distance">${nw(r.dist_text)}<span class="fx-note">${fxNote()}</span></div>`
    : `<div class="step">
        <button type="button" class="step-b" data-step="-1" data-id="${id}" aria-label="${esc(r.name)} 1 ${unit()} nearer">&minus;</button>
        <input type="text" class="num-in" id="d-${id}" data-id="${id}" inputmode="numeric" autocomplete="off" spellcheck="false" aria-label="${esc(r.name)} distance to the hole" aria-describedby="e-${id}">
        <button type="button" class="step-b" data-step="1" data-id="${id}" aria-label="${esc(r.name)} 1 ${unit()} farther">+</button>
      </div>`;
  const lie = r.lies.length === 1
    ? `<div class="fixed-box fixed-lie">${esc(LIE_TEXT[r.lies[0]])}<span class="fx-note">in the bunker</span></div>`
    : `<div class="sel"><select id="l-${id}" data-id="${id}" aria-label="${esc(r.name)} lie">${r.lies.map((l) => `<option value="${l}">${esc(LIE_TEXT[l])}</option>`).join("")}</select></div>`;
  return `<li class="o-row" id="o-${id}" data-id="${id}">
    <div class="o-name"><b class="o-title"></b> <span class="tag tag-tie" hidden>tied</span></div>
    <span class="o-num o-str"></span>
    <span class="o-num o-tot"></span>
    <p class="o-meta"></p>
    <div class="in-row">${dist}${lie}</div>
    <p class="o-note"></p>
    <p class="err" id="e-${id}"></p>
  </li>`;
}

let rowKey = "";
function renderOptions() {
  $("ref-label").textContent = `${v.ref_label}, distance to the hole`;
  if (document.activeElement !== $("ref-in")) $("ref-in").value = v.ref_text;
  $("ref-dn").disabled = stepYd(st.ref, -1, DIST_YD[0], DIST_YD[1]) === null;
  $("ref-up").disabled = stepYd(st.ref, 1, DIST_YD[0], DIST_YD[1]) === null;
  $("ref-dn").setAttribute("aria-label", `${v.ref_label} 1 ${unit()} nearer`);
  $("ref-up").setAttribute("aria-label", `${v.ref_label} 1 ${unit()} farther`);
  $("u-yd").setAttribute("aria-pressed", String(st.units === "yd"));
  $("u-m").setAttribute("aria-pressed", String(st.units === "m"));
  const tour = v.baseline_src === "S11";
  // the situation and the baseline beside the options, with the gap from 700 px up (c2, c3 when scrolled here)
  const sit = v.chips.find((c) => c.on).label;
  const gapLow = v.gap.charAt(0).toLowerCase() + v.gap.slice(1);
  $("ctx").innerHTML = `<span class="ctx-chip">${nw(sit)} &middot; ${nw(tour ? "Tour" : `${st.baseline} hcp`)}${NBSP}${tour ? srcs("S11") : '<span class="tag tag-mod">MODELED</span>'}</span>`
    + `<span class="ctx-gap"><b>${esc(v.head_name)}</b>, ${esc(gapLow).replace(/^(\d+\.\d+) better/, '<span class="nw">$1 better</span>')}</span>`;
  $("o-h-str").innerHTML = `Strokes ${tour ? sref("S11") : '<span class="tag tag-mod">MODELED</span>'}`;
  $("str-src").innerHTML = tour
    ? `Tour values from PGA Tour shots${NBSP}${srcs("S11")}.`
    : `Values for a ${esc(v.baseline_label)} are MODELED from the tour table${NBSP}${srcs("S11", "G1")}.`;

  const key = `${st.situation}|${v.rows.map((r) => r.id).sort().join(",")}|${st.units}`;
  const list = $("o-list");
  if (key !== rowKey) {
    list.innerHTML = v.rows.map(rowHtml).join("");
    rowKey = key;
  }
  const focusIn = list.contains(document.activeElement);
  v.rows.forEach((r, i) => {
    const li = $(`o-${r.id}`);
    li.style.order = String(i);
    li.classList.toggle("is-best", r.best);
    li.classList.toggle("is-two", r.penalty === 2);
    li.querySelector(".o-title").textContent = r.name;
    li.querySelector(".tag-tie").hidden = !r.tied;
    li.querySelector(".o-str").textContent = r.strokes_text;
    li.querySelector(".o-tot").textContent = r.total_text;
    li.querySelector(".o-meta").innerHTML = `Rule ${nw(r.rule)}${NBSP}${srcs(r.src)} <span class="o-pen${r.penalty === 2 ? " o-pen2" : ""}">${nw(r.penalty_text)} penalty</span>`;
    li.querySelector(".o-note").innerHTML = r.note ? linkRefs(r.note) : "";
    li.setAttribute("aria-label", `${i + 1}. ${r.name}: ${r.penalty_text} penalty + ${r.strokes_text} strokes = ${r.total_text}${r.tied ? ", tied" : ""}`);
    const [yd, lie] = st.spots[r.id];
    const d = $(`d-${r.id}`);
    if (LATERAL.includes(r.id)) d.innerHTML = `${nw(r.dist_text)}<span class="fx-note">${fxNote()}</span>`;
    else {
      if (document.activeElement !== d) d.value = r.dist_text;
      const lo = ON_LINE.includes(r.id) ? st.ref : DIST_YD[0];
      li.querySelector('[data-step="-1"]').disabled = stepYd(yd, -1, lo, DIST_YD[1]) === null;
      li.querySelector('[data-step="1"]').disabled = stepYd(yd, 1, lo, DIST_YD[1]) === null;
    }
    const sel = $(`l-${r.id}`);
    if (sel) sel.value = lie;
  });
  if (!focusIn) for (const r of v.rows) list.appendChild($(`o-${r.id}`));
}

// ------------------------------------------------------------------ the diagram

function el(name, attrs, text) {
  const e = document.createElementNS(NS, name);
  for (const [k, val] of Object.entries(attrs)) e.setAttribute(k, val);
  if (text !== undefined) e.textContent = text;
  return e;
}

function renderDiagram() {
  const svg = $("dg");
  const W = 360, H = 420, BOT = 356, STRIP = 372;
  const sit = st.situation;
  const best = v.diagram.best;
  const sizes = v.diagram.sizes;
  const has = new Set(v.rows.map((r) => r.id));
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  svg.replaceChildren();
  svg.appendChild(el("title", { id: "dg-title" }, `Relief areas for ${v.chips.find((c) => c.on).label}, drawn in club-lengths. ${v.rows.map((r) => `${r.name}: ${sizes[r.id]}`).join(". ")}.`));
  const defs = el("defs", {});
  const mk = el("marker", { id: "arr", viewBox: "0 0 10 10", refX: "5", refY: "5", markerWidth: "7", markerHeight: "7", orient: "auto-start-reverse" });
  mk.appendChild(el("path", { d: "M0,0 L10,5 L0,10 z", class: "dg-arrowhead" }));
  defs.appendChild(mk);
  const hatch = el("pattern", { id: "water", width: "8", height: "8", patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" });
  hatch.appendChild(el("rect", { width: "8", height: "8", class: "dg-water-bg" }));
  hatch.appendChild(el("line", { x1: "0", y1: "0", x2: "0", y2: "8", class: "dg-water-ln" }));
  defs.appendChild(hatch);
  svg.appendChild(defs);
  const add = (name, attrs, text) => svg.appendChild(el(name, attrs, text));
  const label = (x, y, lines, anchor = "start", cls = "") => {
    const t = el("text", { x, y, "text-anchor": anchor, class: `dg-t ${cls}` });
    lines.forEach((ln, i) => {
      const ts = el("tspan", { x, dy: i === 0 ? 0 : 16 }, ln);
      if (i === 0) ts.setAttribute("class", "dg-tn");
      t.appendChild(ts);
    });
    svg.appendChild(t);
  };
  const area = (id) => `dg-area${id === best ? " is-best" : ""}${id === "line_out" || id === "e5" ? " is-two" : ""}`;
  const name = (id) => (id === best ? "dg-best" : "");

  const bx = sit === "lost" ? 270 : 180;
  const R = sit === "bunker" ? 140 : sit === "lost" ? 151 : 120;

  // the course: water, bunker or fairway
  if (sit === "red" || sit === "yellow") {
    add("path", { d: `M0,40 H${W} V96 C250,96 220,${R} 180,${R} C140,${R} 110,96 0,96 Z`, fill: "url(#water)", class: "dg-water" });
    add("path", { d: `M0,96 C110,96 140,${R} 180,${R} C220,${R} 250,96 ${W},96`, class: `dg-edge dg-edge-${sit}` });
    label(8, 62, [sit === "red" ? "Red penalty area" : "Yellow penalty area"], "start", "dg-area-name");
    label(8, 84, [v.diagram.ref]);
  } else if (sit === "bunker") {
    add("rect", { x: 6, y: 96, width: W - 12, height: 198, rx: 40, class: "dg-bunker" });
    label(24, 280, ["Bunker"], "start", "dg-area-name");
    label(172, 122, [v.diagram.ref], "end");
  } else if (sit === "lost") {
    add("rect", { x: 0, y: 30, width: 100, height: BOT - 30, class: "dg-fairway" });
    label(8, 50, ["Fairway"], "start", "dg-area-name");
    label(262, 140, [v.diagram.ref], "end");
  } else {
    label(170, 106, [v.diagram.ref], "end");
  }

  // the hole, off the drawing, and the not-nearer arc through the reference point
  label(W / 2, 18, [v.diagram.hole], "middle", "dg-hole");
  add("line", { x1: bx, y1: R - 7, x2: bx, y2: 32, class: "dg-holeline", "marker-end": "url(#arr)" });
  add("path", { d: `M10,${R + 3} Q180,${R - 5} 350,${R + 3}`, class: "dg-arc" });

  // relief areas
  const CL = 24;
  if (has.has("lateral") || has.has("lateral_in")) {
    const id = has.has("lateral") ? "lateral" : "lateral_in";
    add("path", { d: `M${180 - 2 * CL},${R} A${2 * CL},${2 * CL} 0 0 0 ${180 + 2 * CL},${R} Z`, class: area(id) });
    label(124, R + 32, ["Lateral drop", "2 club-lengths"], "end", name(id));
  }
  if (sit !== "lost") {
    add("line", { x1: 180, y1: R + 6, x2: 180, y2: BOT, class: "dg-line", "marker-end": "url(#arr)" });
    label(192, BOT + 6, ["no limit back"], "start", "dg-small");
    label(sit === "bunker" ? 342 : 352, R + 22, ["not nearer", "the hole"], "end", "dg-small");
  }
  if (has.has("line")) {
    add("circle", { cx: 180, cy: 240, r: CL, class: area("line") });
    label(214, 236, ["Back-on-the-line", "1 club-length"], "start", name("line"));
  }
  if (has.has("line_in")) {
    add("circle", { cx: 180, cy: 236, r: CL, class: area("line_in") });
    label(214, 232, ["In the bunker,", "1 club-length"], "start", name("line_in"));
  }
  if (has.has("line_out")) {
    add("circle", { cx: 180, cy: 322, r: CL, class: area("line_out") });
    label(150, 320, ["Outside the bunker,", "2 strokes in total"], "end", name("line_out"));
  }
  if (sit === "lost") {
    if (has.has("e5")) {
      add("rect", { x: 100 - 2 * CL, y: R, width: bx + 2 * CL - (100 - 2 * CL), height: BOT - R, class: area("e5") });
      add("circle", { cx: 100, cy: R, r: 5, class: "dg-pt" });
      label(108, 174, ["Nearest fairway point"], "start", "dg-small");
      label(185, 250, ["E-5 fairway drop, 2 strokes", "2 club-lengths past each point"], "middle", name("e5"));
    } else {
      label(230, 240, ["E-5 is off:", "stroke and distance only"], "middle", "dg-small");
    }
    label(8, 126, ["not nearer", "the hole"], "start", "dg-small");
  }
  add("circle", { cx: bx, cy: R, r: 5, class: "dg-ball" });

  // stroke and distance, off the drawing: its own strip under a break
  add("line", { x1: 0, y1: STRIP, x2: W, y2: STRIP, class: "dg-break" });
  const sdCls = area("sd");
  if (st.spots.sd[1] === "tee") add("rect", { x: 12, y: 386, width: 30, height: 16, rx: 2, class: sdCls });
  else add("circle", { cx: 27, cy: 394, r: 9, class: sdCls });
  label(52, 392, v.diagram.sd, "start", name("sd"));
}

// ------------------------------------------------------------------ the rule card

function renderRules() {
  $("r-list").innerHTML = v.rules.map((r) => `<li class="r-row${r.id === "line_out" || r.id === "e5" ? " is-two" : ""}">
    <p class="r-head"><b>${esc(r.name)}</b> <span class="r-rule">Rule ${nw(r.rule)}, ${nw(r.penalty_text)}${NBSP}${srcs(r.src)}</span></p>
    <p class="r-text">${esc(r.text)}</p>
  </li>`).join("");
}

// ------------------------------------------------------------------ state

function update() {
  v = pageView(st);
  renderAnswer();
  renderOptions();
  renderDiagram();
  renderRules();
  const q = urlFromState(st);
  const url = `${location.pathname}?${q}${location.hash}`;
  if (url !== `${location.pathname}${location.search}${location.hash}`) history.replaceState(null, "", url);
}

function setRef(yd) {
  st.ref = yd;
  for (const id of Object.keys(st.spots)) {
    if (LATERAL.includes(id)) st.spots[id][0] = yd;
    else if (ON_LINE.includes(id) && st.spots[id][0] < yd) st.spots[id][0] = yd;
  }
  update();
}

function setErr(id, msg) {
  const e = $(id);
  if (e) e.textContent = msg || "";
}

function bind() {
  $("chips").addEventListener("click", (e) => {
    const b = e.target.closest("[data-s]");
    if (!b || b.dataset.s === st.situation) return;
    st.situation = b.dataset.s;
    st.ref = PRESETS[st.situation].ref;
    st.spots = presetSpots(st.situation);
    setErr("ref-err", "");
    update();
  });
  $("base").addEventListener("click", (e) => {
    const b = e.target.closest("[data-b]");
    if (!b) return;
    st.baseline = b.dataset.b === "tour" ? "tour" : Number(b.dataset.b);
    update();
  });
  $("e5-on").addEventListener("click", () => ((st.e5 = true), update()));
  $("e5-off").addEventListener("click", () => ((st.e5 = false), update()));
  $("u-yd").addEventListener("click", () => ((st.units = "yd"), update()));
  $("u-m").addEventListener("click", () => ((st.units = "m"), update()));

  const refStep = (dir) => () => {
    const n = stepYd(st.ref, dir, DIST_YD[0], DIST_YD[1]);
    setErr("ref-err", "");
    if (n !== null) setRef(n);
  };
  $("ref-dn").addEventListener("click", refStep(-1));
  $("ref-up").addEventListener("click", refStep(1));
  const refIn = $("ref-in");
  refIn.addEventListener("change", () => {
    const p = parseDist(refIn.value, DIST_YD[0], DIST_YD[1]);
    setErr("ref-err", p.err);
    refIn.classList.toggle("bad", !!p.err);
    if (p.yd !== undefined) setRef(p.yd);
  });
  refIn.addEventListener("blur", () => {
    if (!refIn.classList.contains("bad")) refIn.value = v.ref_text;
  });

  const list = $("o-list");
  list.addEventListener("click", (e) => {
    const b = e.target.closest("[data-step]");
    if (!b) return;
    const id = b.dataset.id;
    const lo = ON_LINE.includes(id) ? st.ref : DIST_YD[0];
    const n = stepYd(st.spots[id][0], Number(b.dataset.step), lo, DIST_YD[1]);
    setErr(`e-${id}`, "");
    if (n !== null) {
      st.spots[id][0] = n;
      update();
    }
  });
  list.addEventListener("change", (e) => {
    const t = e.target;
    const id = t.dataset.id;
    if (!id) return;
    if (t.tagName === "SELECT") {
      st.spots[id][1] = t.value;
      update();
      return;
    }
    const lo = ON_LINE.includes(id) ? st.ref : DIST_YD[0];
    const p = parseDist(t.value, lo, DIST_YD[1]);
    const msg = p.err && ON_LINE.includes(id) ? `${p.err} This drop is never nearer the hole than ${v.ref_text}.` : p.err;
    setErr(`e-${id}`, msg);
    t.classList.toggle("bad", !!p.err);
    if (p.yd !== undefined) {
      st.spots[id][0] = p.yd;
      update();
    }
  });
  list.addEventListener("focusout", (e) => {
    if (e.target.classList && e.target.classList.contains("num-in") && !e.target.classList.contains("bad")) {
      const r = v.rows.find((x) => x.id === e.target.dataset.id);
      if (r) e.target.value = r.dist_text;
    }
    setTimeout(() => {
      if (!list.contains(document.activeElement)) for (const r of v.rows) list.appendChild($(`o-${r.id}`));
    }, 0);
  });

  $("copy-btn").addEventListener("click", async () => {
    const link = `${location.origin}${location.pathname}?${urlFromState(st)}`;
    try {
      await navigator.clipboard.writeText(link);
      $("copy-msg").textContent = "Link copied.";
    } catch {
      $("copy-msg").textContent = "Copy the address bar to share.";
    }
  });
}

function start() {
  st = stateFromUrl(location.search);
  st.spots = Object.fromEntries(Object.entries(st.spots).map(([k, s]) => [k, [s[0], s[1]]]));
  // lost keeps its E-5 spot for the toggle
  if (st.situation === "lost" && !st.spots.e5) st.spots.e5 = presetSpots("lost").e5;
  bind();
  update();
  $("app-loading").hidden = true;
  $("app").hidden = false;
  window.__dropReady = true;
  if (location.hash) {
    const t = document.getElementById(location.hash.slice(1));
    if (t) t.scrollIntoView();
  }
}

try {
  start();
} catch (e) {
  $("app-loading").hidden = true;
  $("app-error").hidden = false;
  throw e;
}
