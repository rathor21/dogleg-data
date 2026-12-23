/*
 * Tool 007 page: state, URL, rendering. The model is benchmark.js, fed the tables that
 * analysis/007-strokes-benchmark/export.py writes to data/benchmark.json.
 *
 * URL keys (CONTRACT.md): h handicap 0-30 (18), t target 0 to h-1 (h-5, floored at 0),
 * gir GIR %, p putts, tp three-putts per round, ud up-and-down %, d driver yd,
 * fw fairways %, db doubles or worse per round (all blank = benchmark), u us|metric (us).
 */

import { createBenchmark } from "/strokes-benchmark/benchmark.js";

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

let B; // the model
const DEFAULT_H = 18;
const state = { h: DEFAULT_H, t: 13, tSet: false, u: "us", vals: {}, bad: {} };

const CAT_NAME = { off_the_tee: "Off the tee", approach: "Approach", around_green: "Around the green", putting: "Putting" };

// Input fields. `stat` is the model's stat; `scale` turns the ladder value into the field's unit.
const FIELDS = [
  { k: "gir", stat: "gir_pct", label: "Greens in regulation", short: "GIR", unit: "%", dec: 1, scored: "approach" },
  { k: "p", stat: "putts", label: "Putts per round", short: "Putts", unit: "putts", dec: 1, scored: "putting" },
  { k: "ud", stat: "up_down_pct", label: "Up-and-down", short: "Up-and-down", unit: "%", dec: 1, scored: "around_green" },
  { k: "d", stat: "driver_yd", label: "Driver distance", short: "Driver", unit: "yd", dec: 0, scored: "off_the_tee" },
  { k: "tp", stat: "three_putt_pct", label: "Three-putts per round", short: "Three-putts", unit: "per round", dec: 2, perRound: true },
  { k: "fw", stat: "fairway_pct", label: "Fairways hit", short: "Fairways", unit: "%", dec: 1 },
  { k: "db", stat: "doubles", label: "Doubles or worse per round", short: "Doubles+", unit: "per round", dec: 2 },
];
const FIELD = Object.fromEntries(FIELDS.map((f) => [f.k, f]));
const BY_STAT = Object.fromEntries(FIELDS.filter((f) => f.scored).map((f) => [f.stat, f]));

// ---------------------------------------------------------------- formatting

const metric = () => state.u === "metric";
function trim(v, d = 1) {
  const s = v.toFixed(d);
  return d > 0 ? s.replace(/\.?0+$/, "") : s;
}
const f1 = (v) => v.toFixed(1);
const defaultT = (h) => (h > 0 ? Math.max(0, h - 5) : null);

function fieldRange(f) {
  if (f.scored) return B.STAT_RANGE[f.stat];
  if (f.k === "tp") return B.SHOWN_RANGE.three_putts_per_round;
  return B.SHOWN_RANGE[f.stat];
}
// The benchmark in the field's unit (driver in yd; display converts).
function fieldBenchmark(f, h) {
  const b = B.benchmark(f.stat, h);
  return { ...b, value: f.perRound ? B.perRound(b.value) : b.value };
}
function unitOf(f) {
  return f.k === "d" ? (metric() ? "m" : "yd") : f.unit;
}
// A field value (driver in yd) as display text with its unit.
function showVal(f, v, withUnit = true) {
  let s;
  if (f.k === "d") s = (metric() ? v * B.YD_TO_M : v).toFixed(0);
  else s = trim(v, f.dec);
  if (!withUnit) return s;
  const u = unitOf(f);
  if (f.k === "p") return s;
  return u === "%" ? s + "%" : `${s} ${u}`;
}
function basisTag(b) {
  if (b.basis === "measured") return `<span class="tag tag-measured" title="Measured, ${esc(b.source)}">${esc(b.source)}</span>`;
  if (b.basis === "interpolated") return `<span class="tag tag-interp" title="Interpolated between ${esc(b.source)}">interp.</span>`;
  return `<span class="badge-modeled" title="Modeled: the ${esc(b.source)} line continued past the last measured handicap">modeled</span>`;
}
const sLink = (s) => `<a href="#${s.toLowerCase()}">${s}</a>`;

// ---------------------------------------------------------------- URL state

function readUrl() {
  const q = new URLSearchParams(location.search);
  const num = (k) => {
    if (!q.has(k) || q.get(k).trim() === "") return null;
    const v = Number(q.get(k));
    return Number.isFinite(v) ? v : NaN;
  };
  const h = num("h");
  if (h !== null && !Number.isNaN(h)) state.h = clamp(Math.round(h), 0, 30);
  const t = num("t");
  state.t = defaultT(state.h);
  if (t !== null && !Number.isNaN(t) && state.h > 0) {
    const tr = Math.round(t);
    if (tr >= 0 && tr < state.h) {
      state.t = tr;
      state.tSet = tr !== defaultT(state.h);
    }
  }
  for (const f of FIELDS) {
    const v = num(f.k);
    if (v === null) continue;
    const [lo, hi] = fieldRange(f);
    if (!Number.isNaN(v) && lo <= v && v <= hi) state.vals[f.k] = v;
    else state.bad[f.k] = q.get(f.k);
  }
  if (q.get("u") === "metric") state.u = "metric";
}

function writeUrl() {
  const q = new URLSearchParams();
  if (state.h !== DEFAULT_H) q.set("h", state.h);
  if (state.t !== null && state.t !== defaultT(state.h)) q.set("t", state.t);
  for (const f of FIELDS) if (state.vals[f.k] !== undefined) q.set(f.k, String(state.vals[f.k]));
  if (metric()) q.set("u", "metric");
  const s = q.toString();
  history.replaceState(null, "", location.pathname + (s ? "?" + s : "") + location.hash);
}

// ---------------------------------------------------------------- inputs

function buildFields() {
  const html = (f) => `
    <div class="fld" id="fld-${f.k}">
      <label class="fld-label" for="in-${f.k}">${esc(f.label)}</label>
      <div class="fld-row">
        <input type="number" id="in-${f.k}" class="fld-in" inputmode="decimal" step="any" autocomplete="off" aria-describedby="bm-${f.k}">
        <span class="fld-unit" id="u-${f.k}"></span>
      </div>
      <p class="fld-bm" id="bm-${f.k}"></p>
    </div>`;
  $("fields-scored").innerHTML = FIELDS.filter((f) => f.scored).map(html).join("");
  $("fields-shown").innerHTML = FIELDS.filter((f) => !f.scored).map(html).join("");
  for (const f of FIELDS) {
    const el = $("in-" + f.k);
    el.addEventListener("input", () => onField(f, el.value));
    el.addEventListener("blur", () => syncField(f, true));
  }
}

function onField(f, raw) {
  delete state.bad[f.k];
  delete state.vals[f.k];
  const s = raw.trim();
  if (s !== "") {
    let v = Number(s);
    if (f.k === "d" && metric()) v = Math.round((v / B.YD_TO_M) * 10) / 10;
    const [lo, hi] = fieldRange(f);
    if (Number.isFinite(v) && lo <= v && v <= hi) state.vals[f.k] = v;
    else state.bad[f.k] = raw;
  }
  render({ keepInputs: true });
}

function syncField(f, force) {
  const el = $("in-" + f.k);
  if (!force && document.activeElement === el) return;
  if (state.bad[f.k] !== undefined) el.value = state.bad[f.k];
  else if (state.vals[f.k] !== undefined) el.value = showVal(f, state.vals[f.k], false);
  else el.value = "";
}

function renderFields() {
  const h = state.h;
  $("numbers-hint").innerHTML = `Type what you know. A blank box uses the benchmark for a ${h} handicap, shown in grey.`;
  for (const f of FIELDS) {
    const el = $("in-" + f.k);
    const bm = fieldBenchmark(f, h);
    el.placeholder = showVal(f, bm.value, false);
    $("u-" + f.k).textContent = unitOf(f);
    syncField(f, false);
    const set = state.vals[f.k] !== undefined;
    const bad = state.bad[f.k] !== undefined;
    $("fld-" + f.k).classList.toggle("set", set);
    $("fld-" + f.k).classList.toggle("bad", bad);
    el.setAttribute("aria-invalid", bad ? "true" : "false");
    const bmText = `${h} hcp: ${showVal(f, bm.value)} ${basisTag(bm)}`;
    if (bad) {
      const [lo, hi] = fieldRange(f);
      const r = f.k === "d" && metric() ? `${(lo * B.YD_TO_M).toFixed(0)} to ${(hi * B.YD_TO_M).toFixed(0)} m` : `${lo} to ${hi}${f.unit === "%" ? "%" : " " + unitOf(f)}`;
      $("bm-" + f.k).innerHTML = `<span class="err">Use ${r}.</span> Using the benchmark.`;
    } else {
      $("bm-" + f.k).innerHTML = bmText;
    }
  }
  for (const b of $("u-seg").querySelectorAll("button")) b.setAttribute("aria-pressed", String(b.dataset.u === state.u));
  $("clear-btn").disabled = !Object.keys(state.vals).length && !Object.keys(state.bad).length;
}

function scoredStats() {
  const s = {};
  for (const f of FIELDS) if (f.scored && state.vals[f.k] !== undefined) s[f.stat] = state.vals[f.k];
  return s;
}
// The value a category is read from, and whether the golfer typed it.
function catValue(c) {
  const stat = B.CATEGORY_STAT[c];
  const f = BY_STAT[stat];
  const yours = state.vals[f.k] !== undefined;
  const v = yours ? state.vals[f.k] : B.benchmark(stat, state.h).value;
  return { f, v, yours };
}

// ---------------------------------------------------------------- pickers and headline

function renderPickers() {
  const { h, t } = state;
  const hi = $("h-in");
  const ti = $("t-in");
  if (document.activeElement !== hi) hi.value = h;
  ti.max = Math.max(0, h - 1);
  ti.disabled = h === 0;
  if (document.activeElement !== ti) ti.value = t === null ? "" : t;
  ti.placeholder = h === 0 ? "none" : "";
  document.querySelector('[data-step="h:-1"]').disabled = h <= 0;
  document.querySelector('[data-step="h:1"]').disabled = h >= 30;
  document.querySelector('[data-step="t:-1"]').disabled = h === 0 || t <= 0;
  document.querySelector('[data-step="t:1"]').disabled = h === 0 || t >= h - 1;
  const note = $("pick-note");
  if (h === 0) note.innerHTML = "Scratch has no lower target.";
  else if (h > B.MEASURED_TOP) note.innerHTML = `Above ${B.MEASURED_TOP} every benchmark is <span class="badge-modeled">modeled</span>`;
  else note.innerHTML = "";
  note.hidden = !note.innerHTML;
}

function shareSource(h, t) {
  const [lo, hi] = B.BLEND;
  const top = B.SHARE_TOP;
  const parts = [];
  if (t < lo) parts.push(`${sLink("S2")} (scratch vs 12), ${t} to ${Math.min(h, lo)}`);
  if (t < hi && h > lo) parts.push(`${sLink("S2")} and ${sLink("S1")} blended, ${Math.max(t, lo)} to ${Math.min(h, hi)}`);
  if (h > hi && t < top) parts.push(`${sLink("S1")} (15 vs 20), ${Math.max(t, hi)} to ${Math.min(h, top)}`);
  if (h > top) parts.push(`${sLink("S1")} held flat past 20, ${Math.max(t, top)} to ${h}`);
  return parts;
}

function renderHeadline() {
  const { h, t } = state;
  const el = $("headline");
  if (h === 0) {
    const cells = B.STATS.map((s) => {
      const f = FIELDS.find((x) => x.stat === s);
      const b = fieldBenchmark(f, 0);
      return `<div class="sl-cell"><span class="sl-k">${esc(f.label)}</span><span class="sl-vrow"><span class="sl-v">${showVal(f, b.value, f.unit === "%" || f.k === "d")}</span>${basisTag(b)}</span></div>`;
    }).join("");
    el.innerHTML = `
      <p class="hl-kicker">Handicap 0 &middot; scratch</p>
      <p class="hl-zero">Scratch is the top of the ladder. No lower target exists, so there is no gap to split.</p>
      <p class="hl-sub">The scratch stat line, measured by Shot Scope:</p>
      <div class="scratch-line">${cells}</div>`;
    return;
  }
  const split = B.gapSplit(h, t);
  const big = B.biggest(split);
  const gap = h - t;
  const others = B.CATEGORIES.filter((c) => c !== big).sort((a, b) => split[b] - split[a]);
    const typed = B.CATEGORIES.filter((c) => catValue(c).yours).map((c) => {
    const { f, v } = catValue(c);
    return `<span class="nw"><b>${esc(f.short)} ${showVal(f, v)}</b> plays like ${f1(B.categoryHandicap(c, v))}</span>`;
  });
  const you = typed.length ? `<p class="hl-you">Your numbers: ${typed.join(" &middot; ")} <span class="badge-modeled">modeled</span></p>` : "";
  el.innerHTML = `
    <p class="hl-kicker">From ${h} to ${t} &middot; the biggest gap</p>
    <p class="hl-main"><span class="hl-cat">${CAT_NAME[big]}</span><span class="hl-of">about <b class="hl-num">${f1(split[big])}</b> of ${gap} stroke${gap === 1 ? "" : "s"}</span></p>
    <ul class="hl-rest">${others.map((c) => `<li><span>${CAT_NAME[c]}</span> <b>${f1(split[c])}</b></li>`).join("")}</ul>
    ${you}
    <p class="hl-src">Split by Arccos shares via Golf Monthly: ${shareSource(h, t).join("; ")}. One handicap stroke counted as one stroke per round. <span class="badge-modeled">modeled</span></p>`;
}

// ---------------------------------------------------------------- strokes to the target

function renderStrokes() {
  const { h, t } = state;
  const body = $("strokes-body");
  if (h === 0) {
    $("strokes-h").textContent = "Strokes to the target";
    $("strokes-ctx").innerHTML = `Handicap 0. <a href="#pickers">Change</a>`;
    body.innerHTML = `<p class="empty">Scratch has no lower target, so there are no strokes to win back here. The bars above and the table below show where each part of your game sits against the scratch line.</p>`;
    $("strokes-note").textContent = "";
    return;
  }
  $("strokes-h").textContent = `Strokes back at the ${t} level`;
  $("strokes-ctx").innerHTML = `Handicap ${h}, target ${t}, per round. <a href="#pickers">Change</a>`;
  const rows = B.strokesToTarget(scoredStats(), h, t);
  const max = Math.max(h - t, ...rows.map((r) => r.strokes));
  const anyPositive = rows[0].strokes > 0;
  body.innerHTML = `<ol class="sl">${rows.map((r, i) => {
    const { f, v, yours } = catValue(r.category);
    const first = i === 0 && anyPositive;
    const zero = r.strokes === 0;
    const ch = r.categoryHandicap;
    const plays = `plays like ${f1(ch)}${ch > B.MEASURED_TOP ? ` <span class="badge-modeled">modeled</span>` : ""}`;
    const sub = zero
      ? `${esc(f.short)} ${showVal(f, v)} ${yours ? "yours" : "benchmark"} &middot; ${plays} &middot; <b>already at the ${t} level</b>`
      : `${esc(f.short)} ${showVal(f, v)} ${yours ? "<b>yours</b>" : "benchmark"} &middot; ${plays}`;
    return `<li class="sl-row${first ? " first" : ""}${zero ? " zero" : ""}">
      <span class="sl-rank">${i + 1}</span>
      <div class="sl-body">
        <div class="sl-top"><span class="sl-cat">${CAT_NAME[r.category]}</span>${first ? `<span class="sl-first">Practice this first</span>` : ""}</div>
        <div class="sl-sub">${sub}</div>
        <div class="sl-track" aria-hidden="true"><i style="width:${((r.strokes / max) * 100).toFixed(2)}%"></i></div>
      </div>
      <span class="sl-num">${zero ? "0" : f1(r.strokes)}<small>strokes</small></span>
    </li>`;
  }).join("")}</ol>`;
  const total = rows.reduce((a, r) => a + r.strokes, 0);
  $("strokes-note").innerHTML = `Each category's share of every handicap stroke (${sLink("S1")}, ${sLink("S2")}), added up from ${t} to the handicap it plays like; 0 once it plays at ${t} or better. All four: ${f1(total)} strokes per round. Blank numbers use the ${h} benchmark.`;
}

// ---------------------------------------------------------------- category bars

function renderBars() {
  const { h, t } = state;
  const pct = (x) => ((x / 30) * 100).toFixed(3) + "%";
  const rows = B.CATEGORIES.map((c) => {
    const { f, v, yours } = catValue(c);
    const ch = B.categoryHandicap(c, v);
    const modeled = ch > B.MEASURED_TOP;
    const inside = ch > 23;
    return `<div class="cb-row">
      <div class="cb-label"><span class="cb-cat">${CAT_NAME[c]}</span><span class="cb-stat">${esc(f.short)} ${showVal(f, v)} ${yours ? "<b>yours</b>" : "benchmark"}</span></div>
      <div class="cb-track">
        <i class="cb-bar${modeled ? " modeled" : ""}" style="width:${pct(ch)}"></i>
        <span class="cb-mark you" style="left:${pct(h)}" aria-hidden="true"></span>
        ${t !== null ? `<span class="cb-mark tgt" style="left:${pct(t)}" aria-hidden="true"></span>` : ""}
        <span class="cb-val${inside ? " inside" : ""}" style="${inside ? `right:calc(100% - ${pct(ch)})` : `left:${pct(ch)}`}">${f1(ch)}${modeled ? " <em>modeled</em>" : ""}</span>
      </div>
    </div>`;
  }).join("");
  const ticks = [0, 5, 10, 15, 20, 25, 30].map((x) => `<span class="cb-tick" style="left:${pct(x)}">${x}</span>`).join("");
  $("cbars").innerHTML = `
    <p class="cb-key"><span class="k-you"></span>Your handicap ${h}${t !== null ? ` <span class="k-tgt"></span>Target ${t}` : ""}</p>
    ${rows}
    <div class="cb-row cb-axis"><div class="cb-label"><span class="cb-axis-label">Handicap</span></div><div class="cb-ticks">${ticks}</div></div>`;
  $("bars-note").innerHTML = `The handicap whose Shot Scope benchmark (${sLink("S6")}, ${sLink("S7")}) matches your number, read on one 0 to 30 axis. The 5, 15 and 25 handicap points come from ${sLink("S7")}, ${sLink("S21")}, ${sLink("S22")} and ${sLink("S23")}. Past 25 the ladder is modeled.`;
}

// ---------------------------------------------------------------- benchmark table

function renderTable() {
  const { h, t } = state;
  const hs = B.TABLE_HANDICAPS.slice();
  if (!hs.includes(h)) hs.push(h);
  hs.sort((a, b) => a - b);
  const cols = B.STATS.map((s) => FIELDS.find((f) => f.stat === s));
  const headUnit = (f) => {
    if (f.k === "tp") return "per round, converted";
    if (f.k === "db") return "per round";
    if (f.k === "p") return "per round";
    return unitOf(f);
  };
  const head = `<thead><tr><th scope="col" class="l">Hcp</th>${cols.map((f) => `<th scope="col">${esc(f.short)}<span class="u">${esc(headUnit(f))}</span></th>`).join("")}</tr></thead>`;
  const body = hs.map((x) => {
    const you = x === h;
    const cells = cols.map((f) => {
      const b = fieldBenchmark(f, x);
      const m = b.basis === "measured" ? `<span class="m m-meas">${esc(b.source)}</span>` : b.basis === "interpolated" ? `<span class="m m-interp">interp.</span>` : `<span class="m m-mod">modeled</span>`;
      const tdec = f.k === "d" ? 0 : f.dec === 2 ? 2 : 1;
      const val = f.k === "d" ? showVal(f, b.value, false) : b.value.toFixed(tdec);
      return `<td><span class="v">${val}</span>${m}</td>`;
    }).join("");
    return `<tr class="${you ? "you" : ""}${x > B.MEASURED_TOP ? " mod" : ""}"><th scope="row" class="l">${x}${you ? ` <span class="you-tag">you</span>` : ""}</th>${cells}</tr>`;
  }).join("");
  $("bench-table").innerHTML = head + `<tbody>${body}</tbody>`;
  $("table-ctx").innerHTML = `Your handicap ${h}${t !== null ? `, target ${t}` : ""}: your row is shaded. <a href="#pickers">Change</a>`;
  $("table-note").innerHTML = `Shot Scope via Golf Monthly: ${sLink("S6")} at 0, 10 and 20; ${sLink("S7")} GIR at 5, 15 and 25; ${sLink("S21")} to ${sLink("S24")} putts, up-and-down, driver and three-putts at 5, 15 and 25; ${sLink("S25")} doubles at 15 and 25. interp.: a straight line between two measured handicaps. modeled: the 20 to 25 change carried on to 30, with fairways held at the 20 handicap value. Three-putts are Shot Scope's per cent of holes times 18, converted to per round. Fairways and doubles are shown, not scored.`;
}

// ---------------------------------------------------------------- two data sets

function renderDatasets() {
  const { h, t } = state;
  const gpr = (x) => B.perRound(B.benchmark("gir_pct", x).value);
  const arc = Object.fromEntries(B.ARCCOS.map(([x, v, s]) => [x, { v, s }]));
  const at = (x) => ({ ss: gpr(x), ssb: B.benchmark("gir_pct", x), arc: arc[x].v, src: arc[x].s, gap: arc[x].v - gpr(x) });
  const a15 = at(15);
  const a20 = at(20);
  const n2 = (v) => v.toFixed(2);
  $("datasets-ctx").innerHTML = h <= 20
    ? `Your handicap ${h} is marked on the chart. <a href="#pickers">Change</a>`
    : `Your handicap ${h} sits past this chart, which stops at 20 where Arccos stops. <a href="#pickers">Change</a>`;
  $("ds-copy").innerHTML = `
    <p>Shot Scope and Arccos both count greens in regulation by handicap, and they disagree.</p>
    <p class="ds-gap"><b>At 15</b> Arccos golfers hit ${n2(a15.arc)} greens per round (${sLink(a15.src)}). Shot Scope's 15 handicaps hit ${a15.ssb.value}%, ${n2(a15.ss)} per round (${sLink(a15.ssb.source)}). <span class="gapnum">${n2(a15.gap)} apart</span></p>
    <p class="ds-gap"><b>At 20</b> Arccos: ${n2(a20.arc)} (${sLink(a20.src)}). Shot Scope: ${a20.ssb.value}%, ${n2(a20.ss)} per round (${sLink(a20.ssb.source)}). <span class="gapnum">${n2(a20.gap)} apart</span></p>
    <p>Different players log rounds in different apps, so neither number is wrong. The tool scores Shot Scope: it is the one source with GIR at five handicaps from one data set. Arccos stays on this chart as a second reading and never enters a score.</p>`;
  $("ds-legend").innerHTML = `<span class="lg"><span class="key key-ss"></span><span>Shot Scope (${sLink("S6")}, ${sLink("S7")})</span></span><span class="lg"><span class="key key-arc"></span><span>Arccos (${sLink("S1")}, ${sLink("S2")}, ${sLink("S8")})</span></span><span class="lg"><span class="key key-gap"></span><span>Gap: ${n2(a15.gap)} at 15, ${n2(a20.gap)} at 20</span></span>`;

  const box = $("ds-svg");
  const W = Math.max(300, Math.round(box.clientWidth || 560));
  const H = Math.round(clamp(W * 0.62, 260, 360)), L = 30, R = 14, T = 32, Bm = 44;
  const X0 = -2.4, X1 = 20.4; // room left of scratch for its two labels
  const X = (x) => L + ((x - X0) / (X1 - X0)) * (W - L - R);
  const Y = (v) => T + (1 - v / 12) * (H - T - Bm);
  const ssPts = [0, 5, 10, 15, 20].map((x) => [x, gpr(x)]);
  const arcPts = B.ARCCOS.map(([x, v]) => [x, v]);
  const ssAt = (x) => gpr(x);
  const arcAt = (x) => {
    for (let i = 0; i + 1 < arcPts.length; i++) {
      const [x0, v0] = arcPts[i];
      const [x1, v1] = arcPts[i + 1];
      if (x0 <= x && x <= x1) return v0 + ((v1 - v0) * (x - x0)) / (x1 - x0);
    }
    return arcPts[arcPts.length - 1][1];
  };
  let g = "";
  for (let v = 0; v <= 12; v += 2) g += `<line class="grid" x1="${X(0)}" x2="${X(20)}" y1="${Y(v)}" y2="${Y(v)}"/><text class="tk" x="${L}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`;
  for (let x = 0; x <= 20; x += 5) g += `<text class="tk" x="${X(x)}" y="${H - Bm + 18}" text-anchor="middle">${x}</text>`;
  g += `<text class="ax" x="${(X(0) + X(20)) / 2}" y="${H - 6}" text-anchor="middle">Handicap</text><text class="ax" x="${X(0)}" y="${T - 6}" text-anchor="start">Greens per round</text>`;
  if (h <= 20) g += `<line class="you-line" x1="${X(h)}" x2="${X(h)}" y1="${T}" y2="${H - Bm}"/><text class="you-text" x="${X(h) + (h > 17 ? -5 : 5)}" y="${T + 10}" text-anchor="${h > 17 ? "end" : "start"}">you, ${h}</text>`;
  const roomy = W >= 520;
  for (const x of [15, 20]) {
    const a = at(x);
    g += `<line class="gap-line" x1="${X(x)}" x2="${X(x)}" y1="${Y(a.arc)}" y2="${Y(a.ss)}"><title>${n2(a.gap)} greens apart at ${x}</title></line>`;
  }
  g += `<polyline class="ln-ss" points="${ssPts.map(([x, v]) => `${X(x)},${Y(v)}`).join(" ")}"/>`;
  g += `<polyline class="ln-arc" points="${arcPts.map(([x, v]) => `${X(x)},${Y(v)}`).join(" ")}"/>`;
  const label = (x, v, other, cls) => {
    const above = v >= other;
    if (x === 0) return `<text class="pt-lbl ${cls}" x="${X(0) - 8}" y="${Y(v) + (above ? -4 : 14)}" text-anchor="end">${n2(v)}</text>`;
    const anchor = x === 20 ? "end" : "middle";
    const dx = x === 20 ? -6 : 0;
    return `<text class="pt-lbl ${cls}" x="${X(x) + dx}" y="${Y(v) + (above ? -10 : 19)}" text-anchor="${anchor}">${n2(v)}</text>`;
  };
  for (const [x, v] of ssPts) g += `<circle class="dot-ss" cx="${X(x)}" cy="${Y(v)}" r="5"><title>Shot Scope, handicap ${x}: ${n2(v)} greens per round</title></circle>` + label(x, v, arcAt(x), "lbl-ss");
  for (const [x, v] of arcPts) g += `<rect class="dot-arc" x="${X(x) - 5}" y="${Y(v) - 5}" width="10" height="10" transform="rotate(45 ${X(x)} ${Y(v)})"><title>Arccos, handicap ${x}: ${n2(v)} greens per round</title></rect>` + (roomy || x !== 18 ? label(x, v, ssAt(x), "lbl-arc") : "");
  box.innerHTML = `<svg class="ds-chart" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Greens in regulation per round by handicap. Arccos sits above Shot Scope from 12 on: ${n2(a15.gap)} greens apart at 15 and ${n2(a20.gap)} at 20.">${g}</svg>`;
  $("sources-ctx").innerHTML = `Numbers on this page: handicap ${h}${t !== null ? `, target ${t}` : ""}. <a href="#pickers">Change</a>`;
}

// ---------------------------------------------------------------- render

function render(opts = {}) {
  renderPickers();
  renderHeadline();
  renderFields();
  renderStrokes();
  renderBars();
  renderTable();
  renderDatasets();
  writeUrl();
}

function setH(h) {
  h = clamp(Math.round(h), 0, 30);
  if (!Number.isFinite(h)) return;
  state.h = h;
  if (h === 0) state.t = null;
  else if (!state.tSet || state.t === null || state.t >= h) {
    state.t = defaultT(h);
    state.tSet = false;
  }
  render();
}
function setT(t) {
  if (state.h === 0 || !Number.isFinite(t)) return;
  state.t = clamp(Math.round(t), 0, state.h - 1);
  state.tSet = state.t !== defaultT(state.h);
  render();
}

function wire() {
  for (const b of document.querySelectorAll("[data-step]")) {
    b.addEventListener("click", () => {
      const [k, d] = b.dataset.step.split(":");
      if (k === "h") setH(state.h + Number(d));
      else setT(state.t + Number(d));
    });
  }
  const hi = $("h-in");
  const ti = $("t-in");
  hi.addEventListener("change", () => (hi.value.trim() === "" ? render() : setH(Number(hi.value))));
  ti.addEventListener("change", () => (ti.value.trim() === "" ? render() : setT(Number(ti.value))));
  for (const b of $("u-seg").querySelectorAll("button")) {
    b.addEventListener("click", () => {
      state.u = b.dataset.u;
      for (const f of FIELDS) syncField(f, true);
      render();
    });
  }
  $("clear-btn").addEventListener("click", () => {
    state.vals = {};
    state.bad = {};
    for (const f of FIELDS) syncField(f, true);
    render();
  });
  $("copy-btn").addEventListener("click", async () => {
    const st = $("copy-status");
    try {
      await navigator.clipboard.writeText(location.href);
      st.textContent = "Link copied";
    } catch {
      st.textContent = "Copy the address bar to share";
    }
  });
  $("print-btn").addEventListener("click", () => window.print());
  let lastW = 0;
  new ResizeObserver(() => {
    const w = Math.round($("ds-svg").clientWidth);
    if (w && Math.abs(w - lastW) > 4) { lastW = w; renderDatasets(); }
  }).observe($("ds-svg"));
}

async function main() {
  const res = await fetch("/strokes-benchmark/data/benchmark.json");
  if (!res.ok) throw new Error("benchmark.json " + res.status);
  B = createBenchmark(await res.json());
  readUrl();
  buildFields();
  wire();
  render();
  for (const f of FIELDS) syncField(f, true);
  renderFields();
  $("app-loading").hidden = true;
  $("app").hidden = false;
  window.__sbReady = true;
}

main().catch((e) => {
  console.warn(e);
  $("app-loading").hidden = true;
  $("app-error").hidden = false;
});
