/*
 * Tool 008 page: where should I aim? Renders the aim sandbox from the model in aim.js.
 * Every number on screen is computed here from aim.js (the port of aim.py) or read from
 * data/aim.json (export.py). Contract: analysis/008-aim-sandbox/CONTRACT.md, "The page".
 */
import { createAim } from "/aim-sandbox/aim.js";

const DATA_URL = "/aim-sandbox/data/aim.json";
const DRAG_N_GRID = 41;
const RING68 = Math.sqrt(-2 * Math.log(1 - 0.68)); // Mahalanobis radius holding 68% of a bivariate normal
const RING95 = Math.sqrt(-2 * Math.log(1 - 0.95));
const PRESET_LABEL = {
  "water-right-pin-right": "Water right, pin right",
  "water-left-pin-left": "Water left, pin left",
  "bunker-short-pin-front": "Bunker short, front pin",
  "long-narrow-water-short": "Long green, water short",
  "open-green": "Open green, middle pin",
};
const SIDE_LABEL = { left: "Left", right: "Right", short: "Short", long: "Long" };

const $ = (id) => document.getElementById(id);
const timing = { drag: [], release: [], search: [], sens: [] };
window.__aimTiming = timing;

let M, D;
const S = {};
let hole = null;
let R = null; // results for the current inputs
let cur = null; // evaluation at the current aim
let notes = [];
let searchToken = 0;

// ---------------------------------------------------------------- formatting
const metric = () => S.u === "metric";
const U = () => (metric() ? "m" : "yd");
const L = (yd) => (metric() ? yd * D.yd_to_m : yd);
const r0 = (v) => Math.round(v);
const fmtLen = (yd, dec = 0) => `${L(yd).toFixed(dec)} ${U()}`;
const fmtE = (v) => v.toFixed(2);
function pct(p) {
  if (p <= 0) return "0%";
  if (p < 0.005) return "<1%";
  if (p > 0.995 && p < 1) return ">99%";
  return `${Math.round(p * 100)}%`;
}
const fmtPctExact = (p) => {
  const v = Math.round(p * 1000) / 10;
  return `${Number.isInteger(v) ? v.toFixed(0) : v.toFixed(1)}%`;
};
const fmtH = (h) => (Number.isInteger(h) ? String(h) : h.toFixed(1));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

// Offset of an aim from the flag in words, or null at the flag.
function offsetWords(dx, dy) {
  const parts = [];
  const lx = r0(Math.abs(L(dx))), ly = r0(Math.abs(L(dy)));
  if (lx >= 1) parts.push(`${lx} ${U()} ${dx < 0 ? "left" : "right"}`);
  if (ly >= 1) parts.push(`${ly} ${U()} ${dy > 0 ? "long" : "short"}`);
  return parts.length ? parts.join(" and ") : null;
}
function aimWords(a) {
  const [px, py] = hole.pin;
  const o = offsetWords(a[0] - px, a[1] - py);
  return o ? `${o} of the flag` : "at the flag";
}

// ---------------------------------------------------------------- URL state
function numParam(p, k, lo, hi) {
  if (!p.has(k) || p.get(k) === "") return null;
  const v = Number(p.get(k));
  if (!Number.isFinite(v) || (lo !== undefined && (v < lo || v > hi))) {
    notes.push(`The link's ${k}=${p.get(k)} is out of range, so the page uses the default.`);
    return null;
  }
  return v;
}
function parseHz(s) {
  if (s === "none") return [];
  return s.split(",").map((part) => {
    const b = part.split(":");
    if (b.length < 4) throw new Error("bad hazard");
    const z = { kind: b[0], side: b[1], gap_yd: Number(b[2]), width_yd: Number(b[3]), length_yd: b.length > 4 && b[4] !== "" ? Number(b[4]) : null };
    return z;
  });
}
const hzString = (hz) => (hz.length ? hz.map((z) => [z.kind, z.side, z.gap_yd, z.width_yd].concat(z.length_yd === null ? [] : [z.length_yd]).join(":")).join(",") : "none");

function readURL() {
  const p = new URLSearchParams(location.search);
  notes = [];
  const g = p.get("g");
  S.g = g && D.presets[g] ? g : D.defaults.g;
  if (g && !D.presets[g]) notes.push(`No preset named "${g}", so the page shows ${PRESET_LABEL[S.g]}.`);
  S.h = numParam(p, "h", 0, 30) ?? D.defaults.h;
  S.d = numParam(p, "d", 60, 220) ?? D.defaults.d;
  S.u = p.get("u") === "metric" ? "metric" : "us";
  S.gw = numParam(p, "gw", 15, 45);
  S.gd = numParam(p, "gd", 15, 45);
  S.px = numParam(p, "px");
  S.py = numParam(p, "py");
  S.hz = null;
  if (p.has("hz")) {
    try {
      S.hz = parseHz(p.get("hz"));
    } catch (e) {
      notes.push("The link's hazards could not be read, so the page uses the preset's.");
    }
  }
  const ax = numParam(p, "ax"), ay = numParam(p, "ay");
  S.aim = ax !== null && ay !== null ? [ax, ay] : null;
  S.r = numParam(p, "r", 2, 3.5) ?? D.ratio_default;
  const ol = numParam(p, "ol", 1, 40), od = numParam(p, "od", 1, 40);
  S.ov = ol !== null && od !== null ? [ol, od] : null;
}
function writeURL() {
  const p = new URLSearchParams();
  p.set("g", S.g);
  p.set("h", String(S.h));
  p.set("d", String(+S.d.toFixed(2)));
  if (S.u === "metric") p.set("u", "metric");
  if (S.gw !== null) p.set("gw", String(S.gw));
  if (S.gd !== null) p.set("gd", String(S.gd));
  if (S.px !== null) p.set("px", String(S.px));
  if (S.py !== null) p.set("py", String(S.py));
  if (S.hz !== null) p.set("hz", hzString(S.hz));
  if (S.aim) {
    p.set("ax", String(+S.aim[0].toFixed(1)));
    p.set("ay", String(+S.aim[1].toFixed(1)));
  }
  if (S.r !== D.ratio_default) p.set("r", String(S.r));
  if (S.ov) {
    p.set("ol", String(S.ov[0]));
    p.set("od", String(S.ov[1]));
  }
  try {
    history.replaceState(null, "", `${location.pathname}?${p.toString()}`);
  } catch (e) {
    /* file:// or a sandbox: the page still works without the URL */
  }
}
const isCustom = () => S.gw !== null || S.gd !== null || S.px !== null || S.py !== null || S.hz !== null;

function buildHole() {
  const base = D.presets[S.g];
  try {
    hole = M.makeHole(S.gw ?? base.width_yd, S.gd ?? base.depth_yd, [S.px ?? base.pin[0], S.py ?? base.pin[1]], S.hz ?? base.hazards);
    return true;
  } catch (e) {
    notes.push(`The drawn green does not work (${e.message}), so the page shows the preset.`);
    S.gw = S.gd = S.px = S.py = S.hz = null;
    hole = M.preset(S.g);
    return false;
  }
}
const opts = (extra = {}) => ({ ratio: S.r, override: S.ov, ...extra });

// ---------------------------------------------------------------- compute
function clampAim(a) {
  const [bx, by] = M.searchBox(hole);
  return [Math.max(-bx, Math.min(bx, a[0])), Math.max(-by, Math.min(by, a[1]))];
}
function currentAim() {
  return S.aim ? clampAim(S.aim) : R.best.aim;
}
// ---------------------------------------------------------------- search lanes
// Each lane runs one bestAim search at a time in its own Web Worker (worker.js), so input and
// drawing never wait on a search, and the verdict and the water sensitivity run side by side.
// A newer request replaces a queued one, so a burst of inputs costs one search, not one each.
// Without workers (or if one fails to load) the lane runs the same search on the main thread.
function runSearch(job) {
  const t0 = performance.now();
  const best = M.bestAim(job.hole, job.h, job.d, job.opts);
  const out = { best };
  if (job.full) {
    out.flag = M.evaluate(job.hole, job.h, job.d, job.hole.pin, job.opts);
    out.center = M.evaluate(job.hole, job.h, job.d, [0, 0], job.opts);
    out.bestEval = M.evaluate(job.hole, job.h, job.d, best.aim, job.opts);
  }
  out.ms = performance.now() - t0;
  return out;
}
class Lane {
  constructor() {
    this.w = null;
    this.busy = null;
    this.queued = null;
    this.seq = 0;
    this.cache = new Map(); // last few results by job, so a repeated input answers at once
    try {
      this.w = new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
      this.w.onmessage = (ev) => this.done(ev.data);
      this.w.onerror = (ev) => {
        ev.preventDefault();
        this.fail();
      };
      this.w.postMessage({ type: "init", data: D });
    } catch (e) {
      this.w = null;
    }
  }
  run(job) {
    const key = JSON.stringify(job);
    return new Promise((resolve) => {
      if (this.queued) this.queued.resolve(null);
      this.queued = null;
      if (this.cache.has(key)) return resolve(this.cache.get(key));
      this.queued = { job, key, resolve };
      if (!this.busy) this.next();
    });
  }
  next() {
    const b = this.queued;
    this.queued = null;
    if (!b) return;
    this.busy = b;
    b.id = ++this.seq;
    if (this.w) this.w.postMessage({ ...b.job, id: b.id });
    else
      setTimeout(() => {
        let r;
        try {
          r = runSearch(b.job);
        } catch (e) {
          r = { error: String(e.message) };
        }
        this.finish(b, r);
      }, 0);
  }
  done(msg) {
    if (this.busy && msg.id === this.busy.id) this.finish(this.busy, msg);
  }
  finish(b, r) {
    if (this.busy !== b) return;
    this.busy = null;
    if (!r.error) {
      this.cache.set(b.key, r);
      if (this.cache.size > 8) this.cache.delete(this.cache.keys().next().value);
    }
    b.resolve(r);
    this.next();
  }
  fail() {
    // The worker did not load or crashed: run on the main thread from now on.
    if (this.w) this.w.terminate();
    this.w = null;
    const b = this.busy;
    this.busy = null;
    if (b) {
      if (this.queued) b.resolve(null);
      else this.queued = b;
    }
    this.next();
  }
}
let lanes = null;

const job = (extra, full) => ({ hole, h: S.h, d: S.d, opts: opts(extra), full });
let sensDone = null; // {token, best} once the water sensitivity search for that token lands
function setResults(res, token) {
  R = {
    token,
    best: res.best,
    flag: res.flag,
    center: res.center,
    bestEval: res.bestEval,
    disp: M.dispersion(S.h, S.d, S.r),
    sens: sensDone && sensDone.token === token ? sensDone.best : null,
    broadie: M.broadieLateral(S.h, S.d),
  };
}
function evalCurrent(n) {
  cur = M.evaluate(hole, S.h, S.d, currentAim(), opts({ n_grid: n }));
  cur.n_grid = n;
}

function recompute() {
  const token = ++searchToken;
  buildHole();
  $("answer").classList.add("pending");
  scheduleSens(token);
  const t0 = performance.now();
  lanes.main.run(job({}, true)).then((res) => {
    if (!res || token !== searchToken) return;
    if (res.error) return console.error(res.error);
    timing.search.push(performance.now() - t0);
    setResults(res, token);
    evalCurrent(D.verdict_n_grid);
    renderAll();
    $("answer").classList.remove("pending");
    writeURL();
  });
}
function scheduleSens(token) {
  sensDone = null;
  if (!hole.hazards.some((z) => z.kind === "water")) return;
  const t0 = performance.now();
  lanes.sens.run(job({ water_extra: D.water_sensitivity }, false)).then((res) => {
    if (!res || token !== searchToken) return;
    if (res.error) return console.error(res.error);
    timing.sens.push(performance.now() - t0);
    sensDone = { token, best: res.best };
    if (R && R.token === token) {
      R.sens = res.best;
      renderSens();
    }
  });
}

// ---------------------------------------------------------------- render: pickers
function renderPickers() {
  $("h-in").value = fmtH(S.h);
  $("d-in").value = String(Math.round(L(S.d)));
  $("d-unit").textContent = U();
  for (const b of document.querySelectorAll("#u-seg button")) b.setAttribute("aria-pressed", String(b.dataset.u === S.u));
  for (const el of document.querySelectorAll("[data-unit]")) el.textContent = U();
  const sel = $("g-in");
  sel.innerHTML = Object.keys(D.presets)
    .map((k) => `<option value="${k}">${esc(PRESET_LABEL[k] || k)}</option>`)
    .join("") + (isCustom() ? `<option value="__custom">Your drawn green</option>` : "");
  sel.value = isCustom() ? "__custom" : S.g;
  document.querySelector('[data-step="h:-1"]').disabled = S.h <= 0;
  document.querySelector('[data-step="h:1"]').disabled = S.h >= 30;
  document.querySelector('[data-step="d:-5"]').disabled = S.d <= 60;
  document.querySelector('[data-step="d:5"]').disabled = S.d >= 220;
  $("pick-note").textContent = notes.join(" ");
}

function greenName() {
  return isCustom() ? "your drawn green" : PRESET_LABEL[S.g];
}
function forLine() {
  let s = `<b>${fmtH(S.h)}</b> handicap &middot; <b>${fmtLen(S.d)}</b> &middot; ${esc(greenName())}`;
  if (S.r !== D.ratio_default) s += ` &middot; ratio <b>${S.r.toFixed(1)}</b>`;
  if (S.ov) s += ` &middot; your SDs <b>${fmtLen(S.ov[0], 1)}</b> / <b>${fmtLen(S.ov[1], 1)}</b> (user input)`;
  return s;
}

// ---------------------------------------------------------------- render: answer
function renderAnswer() {
  const b = R.best;
  const [px, py] = hole.pin;
  const off = offsetWords(b.aim[0] - px, b.aim[1] - py);
  const gain = b.gain;
  const gainTxt = gain < 0.005 ? "under 0.01" : gain.toFixed(2);
  let main, sub;
  if (b.verdict === "tossup") {
    main = `Tossup: aim at the flag or the middle`;
    sub = off
      ? `The best aim, ${esc(off)} of the flag, saves ${gainTxt} strokes, inside the ${D.tossup_strokes} tossup margin. <b>${fmtE(b.expected)}</b> expected strokes, <b>${fmtE(b.flag_expected)}</b> at the flag.`
      : `The flag is the best aim here: <b>${fmtE(b.expected)}</b> expected strokes.`;
  } else {
    main = off ? `Aim <span class="off">${esc(off)}</span> of the flag` : `Aim at the flag`;
    sub = `<b>${fmtE(b.expected)}</b> expected strokes, <b>${gain.toFixed(2)}</b> better than aiming at the flag (${fmtE(b.flag_expected)}).`;
  }
  let html = `<p class="ans-kicker">Best aim <span class="badge-modeled">modeled</span></p>
    <p class="ans-main">${main}</p>
    <p class="ans-sub">${sub}</p>`;
  const dy = b.aim[1] - py;
  if (b.verdict === "tossup") {
    /* no lean worth explaining inside the tossup margin */
  } else if (dy >= 1 && !S.ov) {
    html += `<p class="ans-note"><b>Why long:</b> ${fmtPctExact(R.disp.p_mishit)} of your shots are mishits that land about ${fmtLen(R.disp.mishit_short_yd)} short (modeled). A long aim pulls more of them onto the green.</p>`;
  } else if (dy >= 1) {
    html += `<p class="ans-note"><b>Why long:</b> the trouble short of this green costs more than a long miss, so the best aim leans long.</p>`;
  }
  if (b.at_edge) {
    const [bx, by] = M.searchBox(hole);
    const side = Math.abs(Math.abs(b.aim[1]) - by) < 1e-9 ? (b.aim[1] > 0 ? "back" : "front") : b.aim[0] > 0 ? "right" : "left";
    html += `<p class="ans-note edge"><b>At the edge of the search.</b> The best aim sits on the ${side} edge of the search box, ${fmtLen(D.search.margin_yd)} past the green. The model would go further still, so treat it as "as far ${side === "back" || side === "front" ? side : "to the " + side} as you dare".</p>`;
  }
  if (S.h > 20) {
    html += `<p class="ans-note"><b>Handicap ${fmtH(S.h)} sits above the measured range (0 to 20).</b> Spread, putting and up-and-down here are extrapolated, so every number is modeled.</p>`;
  }
  html += `<p class="ans-for">${forLine()}</p>`;
  $("answer").innerHTML = html;
}

// ---------------------------------------------------------------- render: cards
function renderCards() {
  const a = currentAim();
  const vs = cur.expected - R.best.expected;
  const isBest = !S.aim || (Math.abs(a[0] - R.best.aim[0]) < 0.05 && Math.abs(a[1] - R.best.aim[1]) < 0.05);
  $("cards-ctx").innerHTML = `Aim ${esc(aimWords(a))}${isBest ? " (the best aim)" : ""} &middot; ${fmtH(S.h)} handicap &middot; ${fmtLen(S.d)}`;
  const m = `<span class="badge-modeled">modeled</span>`;
  const vsTxt = vs <= 0.005 ? `0.00 <small>this is the best aim</small>` : `+${vs.toFixed(2)} <small>strokes</small>`;
  $("kpis").innerHTML = `
    <div class="kpi"><span class="kpi-k">Expected strokes</span><span class="kpi-v">${fmtE(cur.expected)}</span>${m}</div>
    <div class="kpi"><span class="kpi-k">On the green</span><span class="kpi-v">${pct(cur.p_green)}</span>${m}</div>
    <div class="kpi water"><span class="kpi-k">In the water</span><span class="kpi-v">${pct(cur.p_water)}</span>${m}</div>
    <div class="kpi"><span class="kpi-k">In a bunker</span><span class="kpi-v">${pct(cur.p_bunker)}</span>${m}</div>
    <div class="kpi wide${vs > 0.005 ? " worse" : ""}"><span class="kpi-k">Strokes vs the best aim</span><span class="kpi-v">${vsTxt}</span>${m}</div>`;
}
function renderSens() {
  const el = $("sens");
  if (!hole.hazards.some((z) => z.kind === "water")) {
    el.innerHTML = `No water on this green, so the water price does not move the answer.`;
    return;
  }
  if (!R.sens) {
    el.innerHTML = `If water cost half a stroke more: working it out&hellip;`;
    return;
  }
  const s = R.sens;
  const where = aimWords(s.aim);
  const moved = Math.hypot(s.aim[0] - R.best.aim[0], s.aim[1] - R.best.aim[1]);
  el.innerHTML = `If water cost half a stroke more (modeled water price): aim <b>${esc(where)}</b>, ${s.verdict === "tossup" ? "a tossup with the flag" : `<b>${s.gain.toFixed(2)}</b> better than the flag`}. ${moved < 1 ? "The best aim stays within 1 yd." : `The best aim moves ${fmtLen(moved)} away from the water.`}`;
}

// ---------------------------------------------------------------- render: why the middle
function nearestHazard() {
  const [px, py] = hole.pin;
  let best = null;
  for (const z of hole.hazards) {
    const lo = (z.side === "left" || z.side === "right" ? hole.width_yd : hole.depth_yd) / 2 + z.gap_yd;
    const gap = z.side === "right" ? lo - px : z.side === "left" ? lo + px : z.side === "long" ? lo - py : lo + py;
    if (!best || gap < best.gap) best = { z, gap };
  }
  return best;
}
function renderWhy() {
  const g = S.ov ? null : R.disp;
  const sl = S.ov ? S.ov[0] : g.sigma_lateral_yd;
  const sd = S.ov ? S.ov[1] : g.sigma_depth_yd;
  const across = 2 * RING68 * sl, deep = 2 * RING68 * sd;
  const [px, py] = hole.pin;
  const f = R.flag, c = R.center;
  let s = `From ${fmtLen(S.d)} your solid shots fill a ring ${fmtLen(across)} across and ${fmtLen(deep)} deep (68% of them)`;
  s += g ? `, and ${fmtPctExact(g.p_mishit)} of shots are mishits that land about ${fmtLen(g.mishit_short_yd)} short. ` : `. `;
  if (Math.hypot(px, py) < 1) {
    s += `Here the flag sits in the middle, so the flag and the middle are one aim: <b>${fmtE(c.expected)}</b> strokes, green <b>${pct(c.p_green)}</b>. Tuck the pin near a hazard in "Draw your own green" and the middle starts to pay.`;
    $("why-p").innerHTML = s;
    return;
  }
  const nz = nearestHazard();
  const rate = (e, z) => (z.kind === "water" ? e.p_water : e.p_bunker);
  if (nz) {
    const kind = nz.z.kind === "water" ? "the water" : "the bunker";
    s += `The flag sits ${fmtLen(Math.max(0, nz.gap))} from ${kind}. Aimed at the flag you hit the green <b>${pct(f.p_green)}</b> of the time and find ${kind} <b>${pct(rate(f, nz.z))}</b>; aimed at the middle, <b>${pct(c.p_green)}</b> and <b>${pct(rate(c, nz.z))}</b>. `;
  } else {
    s += `Aimed at the flag you hit the green <b>${pct(f.p_green)}</b> of the time; aimed at the middle, <b>${pct(c.p_green)}</b>. `;
  }
  if (c.expected < f.expected) {
    s += `That puts the middle at <b>${fmtE(c.expected)}</b> strokes against <b>${fmtE(f.expected)}</b> at the flag. The middle leaves longer putts on your good shots, and the misses it saves pay for them.`;
  } else {
    s += `Here the flag wins, <b>${fmtE(f.expected)}</b> strokes against <b>${fmtE(c.expected)}</b> in the middle: your ring fits around the flag, so the shorter putts are worth more than the misses it risks.`;
  }
  $("why-p").innerHTML = s;
}

// ---------------------------------------------------------------- render: dispersion
function basisTag(b) {
  return b === "derived" ? `<span class="tag tag-derived">derived</span>` : `<span class="badge-modeled">modeled</span>`;
}
function renderDisp() {
  const g = R.disp, b = R.broadie;
  $("disp-ctx").textContent = `${fmtH(S.h)} handicap at ${fmtLen(S.d)}`;
  const m = `<span class="badge-modeled">modeled</span>`;
  const user = `<span class="badge-user">USER INPUT</span>`;
  let rows;
  if (S.ov) {
    rows = `
      <div class="dl-row"><span class="dl-k">Lateral SD<small>side to side; the model says ${fmtLen(g.sigma_lateral_yd, 1)} (${g.radial_basis})</small></span><span class="dl-v">${fmtLen(S.ov[0], 1)}${user}</span></div>
      <div class="dl-row"><span class="dl-k">Depth SD<small>front to back; the model says ${fmtLen(g.sigma_depth_yd, 1)} (modeled)</small></span><span class="dl-v">${fmtLen(S.ov[1], 1)}${user}</span></div>
      <div class="dl-row replaced"><span class="dl-k">Mishit share<small>your numbers replace the tail; the model says ${fmtPctExact(g.p_mishit)}</small></span><span class="dl-v"><span class="num">none</span></span></div>`;
  } else {
    rows = `
      <div class="dl-row"><span class="dl-k">Lateral SD<small>side to side, one standard deviation</small></span><span class="dl-v">${fmtLen(g.sigma_lateral_yd, 1)}${basisTag(g.radial_basis)}</span></div>
      <div class="dl-row"><span class="dl-k">Depth SD<small>front to back, ${S.r.toFixed(1)} times the lateral</small></span><span class="dl-v">${fmtLen(g.sigma_depth_yd, 1)}${m}</span></div>
      <div class="dl-row"><span class="dl-k">Mishit share<small>these come up about ${fmtLen(g.mishit_short_yd)} short</small></span><span class="dl-v">${fmtPctExact(g.p_mishit)}${m}</span></div>`;
  }
  $("disp-dl").innerHTML = rows;
  const times = b.lateral_yd / g.sigma_lateral_yd;
  $("disp-second").innerHTML = `
    <h3>Second reading, not scored <span class="tag tag-tee">tee shots</span></h3>
    <p>Broadie's ${b.band} golfers (18-hole scores ${b.score_range}) spread their tee shots ${b.sigma_deg.toFixed(1)}&deg; side to side (<a class="sref" href="#s1">S1</a>). At ${fmtLen(S.d)} that angle reads <b>${fmtLen(b.lateral_yd, 1)}</b> lateral.</p>
    <p>That is ${times.toFixed(1)} times the modeled ${fmtLen(g.sigma_lateral_yd, 1)}. Broadie measured drives, so the score uses the modeled number.</p>`;
  $("ratio-note").textContent = `Depth SD over lateral SD. Default ${D.ratio_default.toFixed(1)}; ${D.ratio_range[0].toFixed(1)} to ${D.ratio_range[1].toFixed(1)} is a sensitivity range, since no source measures it for irons (003 Anchor 2).`;
  $("r-in").value = S.r.toFixed(1);
  document.querySelector('[data-step="r:-0.1"]').disabled = S.r <= D.ratio_range[0] + 1e-9;
  document.querySelector('[data-step="r:0.1"]').disabled = S.r >= D.ratio_range[1] - 1e-9;
  if (document.activeElement !== $("ol-in")) $("ol-in").value = S.ov ? String(S.ov[0]) : "";
  if (document.activeElement !== $("od-in")) $("od-in").value = S.ov ? String(S.ov[1]) : "";
  const res = $("ovr-result");
  if (S.ov) {
    $("ovr-note").innerHTML = `USER INPUT: <b>${S.ov[0]} yd</b> lateral and <b>${S.ov[1]} yd</b> depth replace the modeled ${g.sigma_lateral_yd.toFixed(1)} and ${g.sigma_depth_yd.toFixed(1)} yd, with no mishit tail.`;
    const bb = R.best;
    res.hidden = false;
    res.innerHTML = `With your numbers: aim <b>${esc(aimWords(bb.aim))}</b>, <b>${fmtE(bb.expected)}</b> expected strokes, ${bb.verdict === "tossup" ? "a tossup with the flag" : `<b>${bb.gain.toFixed(2)}</b> better than the flag`} (modeled).`;
  } else {
    $("ovr-note").textContent = `Enter both, one standard deviation in yd at this distance. They replace the modeled spread and drop the mishit tail.`;
    res.hidden = true;
  }
  $("ovr-clear").disabled = !S.ov;
}

// ---------------------------------------------------------------- render: draw
const PIN_NAMES = [
  ["Back left", -1, 1], ["Back center", 0, 1], ["Back right", 1, 1],
  ["Middle left", -1, 0], ["Middle", 0, 0], ["Middle right", 1, 0],
  ["Front left", -1, -1], ["Front center", 0, -1], ["Front right", 1, -1],
];
function renderDraw() {
  const set = (id, v) => {
    if (document.activeElement !== $(id)) $(id).value = String(+v.toFixed(2));
  };
  set("gw-in", hole.width_yd);
  set("gd-in", hole.depth_yd);
  set("px-in", hole.pin[0]);
  set("py-in", hole.pin[1]);
  const f = D.pin_fraction;
  $("pin-grid").innerHTML = PIN_NAMES.map(([n, sx, sy]) => {
    const x = sx * f * hole.width_yd, y = sy * f * hole.depth_yd;
    const on = Math.abs(hole.pin[0] - x) < 1e-6 && Math.abs(hole.pin[1] - y) < 1e-6;
    return `<button type="button" class="btn" data-pin="${sx},${sy}" aria-pressed="${on}">${n}</button>`;
  }).join("");
  const hz = hole.hazards;
  $("hz-list").innerHTML = hz.length
    ? hz.map((z, i) => `
      <div class="hz" data-i="${i}">
        <div class="hz-head"><b>Hazard ${i + 1}</b><button type="button" class="btn" data-remove="${i}">Remove</button></div>
        <div class="aim-fld"><label for="hz-kind-${i}">Kind</label><select class="select" id="hz-kind-${i}" data-f="kind"><option value="water"${z.kind === "water" ? " selected" : ""}>Water</option><option value="bunker"${z.kind === "bunker" ? " selected" : ""}>Bunker</option></select></div>
        <div class="aim-fld"><label for="hz-side-${i}">Side</label><select class="select" id="hz-side-${i}" data-f="side">${D.limits.hazard_sides.map((s) => `<option value="${s}"${z.side === s ? " selected" : ""}>${SIDE_LABEL[s]}</option>`).join("")}</select></div>
        <div class="aim-fld"><label for="hz-gap-${i}">Gap from green, yd</label><input class="num-in" type="number" inputmode="decimal" id="hz-gap-${i}" data-f="gap_yd" min="0" max="15" step="1" value="${z.gap_yd}"></div>
        <div class="aim-fld"><label for="hz-w-${i}">Width, yd</label><input class="num-in" type="number" inputmode="decimal" id="hz-w-${i}" data-f="width_yd" min="2" max="60" step="1" value="${z.width_yd}"></div>
        <div class="aim-fld" style="grid-column:1 / -1"><label for="hz-l-${i}">Length along the green, yd (blank runs the full length)</label><input class="num-in" type="number" inputmode="decimal" id="hz-l-${i}" data-f="length_yd" min="5" max="100" step="1" placeholder="full" value="${z.length_yd === null ? "" : z.length_yd}"></div>
      </div>`).join("")
    : `<p class="ovr-note">No hazards. Add one to see the aim move away from it.</p>`;
  $("hz-add").disabled = hz.length >= D.limits.max_hazards;
  $("draw-reset").disabled = !isCustom();
}

// ---------------------------------------------------------------- render: map
const NS = "http://www.w3.org/2000/svg";
let V = null; // view: scale and offsets
let mapEls = {};
function el(tag, attrs = {}, parent) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (parent) parent.appendChild(e);
  return e;
}
function computeView() {
  const wrap = $("map-wrap");
  const wpx = Math.max(260, wrap.clientWidth);
  const [bx, by] = M.searchBox(hole);
  const vx = bx + 3, vyTop = by + 3, vyBot = by + 3;
  const wide = window.innerWidth >= 1100;
  const maxH = wide ? Math.max(320, window.innerHeight - 170) : Math.max(300, Math.min(window.innerHeight * (window.innerWidth >= 700 ? 0.45 : 0.62), 620));
  const s = Math.min(wpx / (2 * vx), maxH / (vyTop + vyBot));
  V = { s, vx, vyTop, vyBot, w: 2 * vx * s, h: (vyTop + vyBot) * s, bx, by };
}
const X = (x) => (x + V.vx) * V.s;
const Y = (y) => (V.vyTop - y) * V.s;

function hazardRect(z) {
  const lr = z.side === "left" || z.side === "right";
  const lo = (lr ? hole.width_yd : hole.depth_yd) / 2 + z.gap_yd;
  const hi = lo + z.width_yd;
  const sgn = z.side === "right" || z.side === "long" ? 1 : -1;
  const half = z.length_yd === null ? 1e4 : z.length_yd / 2;
  let x0, x1, y0, y1;
  if (lr) {
    [x0, x1] = sgn > 0 ? [lo, hi] : [-hi, -lo];
    [y0, y1] = [-half, half];
  } else {
    [y0, y1] = sgn > 0 ? [lo, hi] : [-hi, -lo];
    [x0, x1] = [-half, half];
  }
  x0 = Math.max(x0, -V.vx); x1 = Math.min(x1, V.vx);
  y0 = Math.max(y0, -V.vyBot); y1 = Math.min(y1, V.vyTop);
  if (x1 <= x0 || y1 <= y0) return null;
  return { x: X(x0), y: Y(y1), w: X(x1) - X(x0), h: Y(y0) - Y(y1) };
}

function shadeImage() {
  // The search lattice, with its edge values carried out to the map's edge.
  const { xs, ys, rows } = R.best.coarse;
  let lo = Infinity;
  for (const row of rows) for (const v of row) lo = Math.min(lo, v);
  const step = xs[1] - xs[0], stepY = ys[1] - ys[0];
  const ex = Math.ceil((V.vx - xs[xs.length - 1]) / step) + 1;
  const ey = Math.ceil((Math.max(V.vyTop, V.vyBot) - ys[ys.length - 1]) / stepY) + 1;
  const nx = xs.length + 2 * ex, ny = ys.length + 2 * ey;
  const cv = document.createElement("canvas");
  cv.width = nx;
  cv.height = ny;
  const ctx = cv.getContext("2d");
  const img = ctx.createImageData(nx, ny);
  const cl = (v, n) => Math.max(0, Math.min(n - 1, v));
  for (let jj = 0; jj < ny; jj++) {
    const j = cl(jj - ey, ys.length);
    for (let ii = 0; ii < nx; ii++) {
      const i = cl(ii - ex, xs.length);
      const e = rows[j][i] - lo;
      const a = 0.42 * Math.min(1, Math.max(0, e - 0.03) / 0.6);
      const k = ((ny - 1 - jj) * nx + ii) * 4;
      img.data[k] = 125; img.data[k + 1] = 54; img.data[k + 2] = 46; img.data[k + 3] = Math.round(a * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  const x0 = xs[0] - ex * step - step / 2, yTop = ys[ys.length - 1] + ey * stepY + stepY / 2;
  return { href: cv.toDataURL(), x: X(x0), y: Y(yTop), w: nx * step * V.s, h: ny * stepY * V.s };
}

function renderMap() {
  computeView();
  const svg = $("map-svg");
  const keep = [svg.querySelector("title"), svg.querySelector("desc")];
  svg.innerHTML = "";
  keep.forEach((k) => svg.appendChild(k));
  svg.setAttribute("width", V.w.toFixed(1));
  svg.setAttribute("height", V.h.toFixed(1));
  svg.setAttribute("viewBox", `0 0 ${V.w.toFixed(1)} ${V.h.toFixed(1)}`);
  const defs = el("defs", {}, svg);
  const wp = el("pattern", { id: "pat-water", width: 14, height: 8, patternUnits: "userSpaceOnUse" }, defs);
  el("rect", { width: 14, height: 8, fill: "#A9BDD4" }, wp);
  el("path", { d: "M0 5 Q3.5 2 7 5 T14 5", fill: "none", stroke: "#5B7FA6", "stroke-width": 1.2 }, wp);
  const sp = el("pattern", { id: "pat-sand", width: 8, height: 8, patternUnits: "userSpaceOnUse" }, defs);
  el("rect", { width: 8, height: 8, fill: "#DCC6A0" }, sp);
  el("circle", { cx: 2, cy: 2, r: 0.9, fill: "#9C7F52" }, sp);
  el("circle", { cx: 6, cy: 6, r: 0.9, fill: "#9C7F52" }, sp);
  const clip = el("clipPath", { id: "clip-view" }, defs);
  el("rect", { x: 0, y: 0, width: V.w, height: V.h }, clip);

  el("rect", { x: 0, y: 0, width: V.w, height: V.h, fill: "#EAE0CC" }, svg);
  const terrain = el("g", { "clip-path": "url(#clip-view)" }, svg);
  for (const z of hole.hazards) {
    const r = hazardRect(z);
    if (!r) continue;
    el("rect", { x: r.x, y: r.y, width: r.w, height: r.h, fill: z.kind === "water" ? "url(#pat-water)" : "url(#pat-sand)", stroke: z.kind === "water" ? "#46628A" : "#9C7F52", "stroke-width": 1.5 }, terrain);
  }
  el("ellipse", { cx: X(0), cy: Y(0), rx: (hole.width_yd / 2) * V.s, ry: (hole.depth_yd / 2) * V.s, fill: "#FBF7EE", stroke: "#1C1B18", "stroke-width": 2 }, terrain);
  // Shading of expected strokes across aim points (the search's coarse lattice).
  const sh = shadeImage();
  el("image", { href: sh.href, x: sh.x, y: sh.y, width: sh.w, height: sh.h, preserveAspectRatio: "none", style: "mix-blend-mode:multiply", "clip-path": "url(#clip-view)" }, svg);
  // Hazard labels.
  for (const z of hole.hazards) {
    const r = hazardRect(z);
    if (!r || r.w < 30 || r.h < 18) continue;
    const t = el("text", { x: r.x + r.w / 2, y: r.y + r.h / 2 + 4, "text-anchor": "middle", class: z.kind === "water" ? "lbl-w" : "lbl-b" }, svg);
    t.textContent = z.kind === "water" ? "Water" : "Bunker";
    if (r.h > r.w * 1.6 && r.w < 70) t.setAttribute("transform", `rotate(-90 ${r.x + r.w / 2} ${r.y + r.h / 2})`);
  }
  // Box edge, drawn when the best aim sits on it.
  if (R.best.at_edge) el("rect", { x: X(-V.bx), y: Y(V.by), width: 2 * V.bx * V.s, height: 2 * V.by * V.s, fill: "none", stroke: "#665A4B", "stroke-width": 1, "stroke-dasharray": "3 4" }, svg);
  // Tee direction and scale bar.
  const tee = el("text", { x: 8, y: V.h - 8, class: "lbl-b" }, svg);
  tee.textContent = "\u2193 to the tee";
  const tenYd = (metric() ? 10 / D.yd_to_m : 10) * V.s;
  el("line", { x1: V.w - 10 - tenYd, x2: V.w - 10, y1: V.h - 22, y2: V.h - 22, stroke: "#4A4437", "stroke-width": 2 }, svg);
  const sc = el("text", { x: V.w - 10 - tenYd / 2, y: V.h - 8, "text-anchor": "middle", class: "lbl-b" }, svg);
  sc.textContent = metric() ? "10 m" : "10 yd";

  // Pin.
  const [px, py] = hole.pin;
  const pin = el("g", {}, svg);
  el("circle", { cx: X(px), cy: Y(py), r: 3, fill: "#1C1B18" }, pin);
  el("line", { x1: X(px), y1: Y(py), x2: X(px), y2: Y(py) - 24, stroke: "#1C1B18", "stroke-width": 2 }, pin);
  el("polygon", { points: `${X(px)},${Y(py) - 24} ${X(px) + 13},${Y(py) - 19.5} ${X(px)},${Y(py) - 15}`, fill: "#C05A36" }, pin);

  // Best aim.
  const [bx, by] = R.best.aim;
  const best = el("g", {}, svg);
  el("circle", { cx: X(bx), cy: Y(by), r: 10, fill: "none", stroke: "#FBF7EE", "stroke-width": 5 }, best);
  el("circle", { cx: X(bx), cy: Y(by), r: 10, fill: "none", stroke: "#1C1B18", "stroke-width": 2.5 }, best);
  el("line", { x1: X(bx) - 4, x2: X(bx) + 4, y1: Y(by), y2: Y(by), stroke: "#1C1B18", "stroke-width": 2 }, best);
  el("line", { x1: X(bx), x2: X(bx), y1: Y(by) - 4, y2: Y(by) + 4, stroke: "#1C1B18", "stroke-width": 2 }, best);
  const nearPin = Math.hypot(X(bx) - X(px), Y(by) - Y(py)) < 40;
  const bl = el("text", { x: X(bx) + (X(bx) > V.w - 70 ? -14 : 14), y: Y(by) + (nearPin ? 20 : 4), "text-anchor": X(bx) > V.w - 70 ? "end" : "start", class: "lbl-b" }, best);
  bl.textContent = "Best";

  // Rings, mishit tail and the draggable aim, updated on drag.
  mapEls.rings = el("g", { "pointer-events": "none" }, svg);
  mapEls.aim = el("g", {}, svg);
  el("circle", { r: 8, fill: "#C05A36", stroke: "#FBF7EE", "stroke-width": 2 }, mapEls.aim);
  el("circle", { r: 8, fill: "none", stroke: "#7D362E", "stroke-width": 1.5 }, mapEls.aim);
  mapEls.hit = el("circle", { r: 24, fill: "transparent", class: "hit", tabindex: 0, role: "button", "aria-label": "Your aim. Drag it, or use the arrow keys to move it 1 yd." }, mapEls.aim);
  wireMarker();
  drawDynamic();
  $("map-desc").textContent = `Top-down map of ${greenName()}, ${hole.width_yd} by ${hole.depth_yd} yd, pin ${hole.pin[0].toFixed(1)} yd right and ${hole.pin[1].toFixed(1)} yd long of the center. Best aim ${aimWords(R.best.aim)}.`;
  $("map-note").innerHTML = `Rings show where your solid shots land at your aim (68% and 95%). Shading: expected strokes if you aim at that spot, from the model's search grid. The search covers the green plus ${D.search.margin_yd} yd on each side.`;
}

function drawDynamic() {
  const a = currentAim();
  const g = mapEls.rings;
  g.innerHTML = "";
  const sl = S.ov ? S.ov[0] : R.disp.sigma_lateral_yd;
  const sd = S.ov ? S.ov[1] : R.disp.sigma_depth_yd;
  const cx = X(a[0]), cy = Y(a[1]);
  el("ellipse", { cx, cy, rx: RING95 * sl * V.s, ry: RING95 * sd * V.s, fill: "none", stroke: "#7D362E", "stroke-width": 1.5, "stroke-dasharray": "6 4" }, g);
  el("ellipse", { cx, cy, rx: RING68 * sl * V.s, ry: RING68 * sd * V.s, fill: "rgba(125,54,46,.07)", stroke: "#7D362E", "stroke-width": 2 }, g);
  if (!S.ov) {
    const k = R.disp.mishit_short_yd;
    const ty = Y(a[1] - k);
    const label = `${fmtPctExact(R.disp.p_mishit)} mishits land about ${fmtLen(k)} short`;
    if (ty < V.h - 60) {
      el("ellipse", { cx, cy: ty, rx: RING68 * sl * V.s, ry: RING68 * sd * V.s, fill: "none", stroke: "#665A4B", "stroke-width": 1.5, "stroke-dasharray": "2 4" }, g);
    }
    let ly = Math.min(Math.max(ty, 40), V.h - 40);
    const pyPx = Y(hole.pin[1]);
    if (ly > pyPx - 30 && ly < pyPx + 14) ly = Math.min(pyPx + 30, V.h - 40);
    const t = el("text", { x: V.w / 2, y: ly, "text-anchor": "middle", class: "lbl-b" }, g);
    t.textContent = ty < V.h - 60 ? label : `\u2193 ${label}`;
  }
  const r95x = RING95 * sl, r95y = RING95 * sd;
  if (cx - r95x * V.s < 0 || cx + r95x * V.s > V.w || cy - r95y * V.s < 0 || cy + r95y * V.s > V.h) {
    const n = el("text", { x: 8, y: 18, class: "lbl-b" }, g);
    n.textContent = `95% ring: ${fmtLen(2 * r95x)} \u00d7 ${fmtLen(2 * r95y)}, past the map edge`;
  }
  mapEls.aim.setAttribute("transform", `translate(${cx.toFixed(1)} ${cy.toFixed(1)})`);
  $("ax-in") !== document.activeElement && ($("ax-in").value = L(a[0]).toFixed(1));
  $("ay-in") !== document.activeElement && ($("ay-in").value = L(a[1]).toFixed(1));
  const [px, py] = hole.pin;
  const isBest = !S.aim;
  $("aim-best").setAttribute("aria-pressed", String(isBest));
  $("aim-flag").setAttribute("aria-pressed", String(!!S.aim && Math.abs(a[0] - px) < 0.05 && Math.abs(a[1] - py) < 0.05));
  $("aim-center").setAttribute("aria-pressed", String(!!S.aim && Math.abs(a[0]) < 0.05 && Math.abs(a[1]) < 0.05));
}

// ---------------------------------------------------------------- interaction
let dragging = false;
function svgPoint(ev) {
  const rect = $("map-svg").getBoundingClientRect();
  const x = (ev.clientX - rect.left) * (V.w / rect.width) / V.s - V.vx;
  const y = V.vyTop - (ev.clientY - rect.top) * (V.h / rect.height) / V.s;
  return clampAim([Math.round(x * 10) / 10, Math.round(y * 10) / 10]);
}
function moveAim(a, final) {
  const t0 = performance.now();
  S.aim = clampAim(a);
  evalCurrent(final ? D.verdict_n_grid : DRAG_N_GRID);
  drawDynamic();
  renderCards();
  const dt = performance.now() - t0;
  (final ? timing.release : timing.drag).push(dt);
  if (final) writeURL();
}
function wireMarker() {
  const hit = mapEls.hit;
  hit.addEventListener("pointerdown", (ev) => {
    dragging = true;
    $("map-svg").classList.add("dragging");
    hit.setPointerCapture(ev.pointerId);
    ev.preventDefault();
  });
  hit.addEventListener("pointermove", (ev) => {
    if (!dragging) return;
    moveAim(svgPoint(ev), false);
  });
  const end = (ev) => {
    if (!dragging) return;
    dragging = false;
    $("map-svg").classList.remove("dragging");
    moveAim(svgPoint(ev), true);
  };
  hit.addEventListener("pointerup", end);
  hit.addEventListener("pointercancel", end);
  hit.addEventListener("touchstart", (ev) => ev.preventDefault(), { passive: false });
  hit.addEventListener("keydown", (ev) => {
    const step = ev.shiftKey ? 5 : 1;
    const a = currentAim().slice();
    if (ev.key === "ArrowLeft") a[0] -= step;
    else if (ev.key === "ArrowRight") a[0] += step;
    else if (ev.key === "ArrowUp") a[1] += step;
    else if (ev.key === "ArrowDown") a[1] -= step;
    else return;
    ev.preventDefault();
    moveAim(a, true);
  });
}

function renderAll() {
  renderPickers();
  renderAnswer();
  renderMap();
  renderCards();
  renderSens();
  renderWhy();
  renderDisp();
  renderDraw();
  $("sources-ctx").innerHTML = `${fmtH(S.h)} handicap at ${fmtLen(S.d)}, ${esc(greenName())}. S-numbers link to the list at the end.`;
}

function setAndRecompute(fn) {
  fn();
  recompute();
}
function clampH(v) {
  return Math.max(0, Math.min(30, v));
}
function clampD(v) {
  return Math.max(60, Math.min(220, v));
}

function readDraw() {
  const base = D.presets[S.g];
  const hz = [...document.querySelectorAll("#hz-list .hz")].map((row) => {
    const get = (f) => row.querySelector(`[data-f="${f}"]`).value;
    const len = get("length_yd");
    return { kind: get("kind"), side: get("side"), gap_yd: Number(get("gap_yd")), width_yd: Number(get("width_yd")), length_yd: len === "" ? null : Number(len) };
  });
  const w = Number($("gw-in").value), d = Number($("gd-in").value);
  let px = Number($("px-in").value), py = Number($("py-in").value);
  return { w, d, px, py, hz, base };
}
function applyDraw(next) {
  try {
    M.makeHole(next.w, next.d, [next.px, next.py], next.hz);
  } catch (e) {
    $("draw-msg").textContent = `Not applied: ${e.message}. Sizes run 15 to 45 yd, gaps 0 to 15, widths 2 to 60, lengths 5 to 100 yd.`;
    return;
  }
  $("draw-msg").textContent = "";
  setAndRecompute(() => {
    S.gw = next.w; S.gd = next.d; S.px = next.px; S.py = next.py; S.hz = next.hz;
    S.aim = null;
  });
}
// Pull a pin back onto the green after the green shrinks.
function pinOnGreen(w, d, px, py) {
  const q = (px / (w / 2)) ** 2 + (py / (d / 2)) ** 2;
  if (q <= 1) return [px, py];
  const k = 0.98 / Math.sqrt(q);
  return [+(px * k).toFixed(2), +(py * k).toFixed(2)];
}

function wire() {
  for (const b of document.querySelectorAll("[data-step]")) {
    b.addEventListener("click", () => {
      const [k, dv] = b.dataset.step.split(":");
      const step = Number(dv);
      setAndRecompute(() => {
        if (k === "h") S.h = clampH(Math.round(S.h + step));
        else if (k === "d") {
          if (metric()) S.d = clampD((Math.round(L(S.d)) + step) / D.yd_to_m);
          else S.d = clampD(Math.round(S.d + step));
          S.d = +S.d.toFixed(2);
        } else if (k === "r") S.r = Math.max(D.ratio_range[0], Math.min(D.ratio_range[1], Math.round((S.r + step) * 10) / 10));
      });
    });
  }
  $("h-in").addEventListener("change", () => {
    const v = Number($("h-in").value);
    if ($("h-in").value === "" || !Number.isFinite(v)) return renderPickers();
    setAndRecompute(() => (S.h = clampH(v)));
  });
  $("d-in").addEventListener("change", () => {
    const v = Number($("d-in").value);
    if ($("d-in").value === "" || !Number.isFinite(v)) return renderPickers();
    setAndRecompute(() => (S.d = +clampD(metric() ? v / D.yd_to_m : v).toFixed(2)));
  });
  $("r-in").addEventListener("change", () => {
    const v = Number($("r-in").value);
    if (!Number.isFinite(v)) return renderDisp();
    setAndRecompute(() => (S.r = Math.max(D.ratio_range[0], Math.min(D.ratio_range[1], Math.round(v * 10) / 10))));
  });
  for (const b of document.querySelectorAll("#u-seg button")) {
    b.addEventListener("click", () => {
      S.u = b.dataset.u;
      renderAll();
      writeURL();
    });
  }
  $("g-in").addEventListener("change", () => {
    const v = $("g-in").value;
    if (v === "__custom") return;
    setAndRecompute(() => {
      S.g = v;
      S.gw = S.gd = S.px = S.py = S.hz = null;
      S.aim = null;
    });
  });
  const typedAim = () => {
    const x = Number($("ax-in").value), y = Number($("ay-in").value);
    const okx = $("ax-in").value !== "" && Number.isFinite(x), oky = $("ay-in").value !== "" && Number.isFinite(y);
    $("ax-in").classList.toggle("bad", !okx);
    $("ay-in").classList.toggle("bad", !oky);
    if (!okx || !oky) return;
    const toYd = (v) => (metric() ? v / D.yd_to_m : v);
    moveAim([toYd(x), toYd(y)], true);
  };
  $("ax-in").addEventListener("change", typedAim);
  $("ay-in").addEventListener("change", typedAim);
  $("aim-best").addEventListener("click", () => {
    S.aim = null;
    evalCurrent(D.verdict_n_grid);
    drawDynamic();
    renderCards();
    writeURL();
  });
  $("aim-flag").addEventListener("click", () => moveAim(hole.pin.slice(), true));
  $("aim-center").addEventListener("click", () => moveAim([0, 0], true));
  $("copy-btn").addEventListener("click", async () => {
    writeURL();
    try {
      await navigator.clipboard.writeText(location.href);
      $("copy-btn").textContent = "Link copied";
    } catch (e) {
      $("copy-btn").textContent = "Copy the address bar";
    }
    setTimeout(() => ($("copy-btn").textContent = "Copy link"), 2000);
  });
  $("map-svg").addEventListener("click", (ev) => {
    if (ev.target === mapEls.hit) return;
    moveAim(svgPoint(ev), true);
  });
  const ovr = () => {
    const a = $("ol-in").value, b = $("od-in").value;
    if (a === "" && b === "") {
      if (S.ov) setAndRecompute(() => (S.ov = null));
      return;
    }
    const x = Number(a), y = Number(b);
    const okx = a !== "" && x >= 1 && x <= 40, oky = b !== "" && y >= 1 && y <= 40;
    $("ol-in").classList.toggle("bad", a !== "" && !okx);
    $("od-in").classList.toggle("bad", b !== "" && !oky);
    if (okx && oky) setAndRecompute(() => (S.ov = [x, y]));
  };
  $("ol-in").addEventListener("change", ovr);
  $("od-in").addEventListener("change", ovr);
  $("ovr-clear").addEventListener("click", () => {
    $("ol-in").value = "";
    $("od-in").value = "";
    $("ol-in").classList.remove("bad");
    $("od-in").classList.remove("bad");
    setAndRecompute(() => (S.ov = null));
  });
  // Draw your own green.
  for (const id of ["gw-in", "gd-in", "px-in", "py-in"]) {
    $(id).addEventListener("change", () => {
      const n = readDraw();
      if (id === "gw-in" || id === "gd-in") [n.px, n.py] = pinOnGreen(n.w, n.d, n.px, n.py);
      applyDraw(n);
    });
  }
  $("pin-grid").addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-pin]");
    if (!b) return;
    const [sx, sy] = b.dataset.pin.split(",").map(Number);
    const n = readDraw();
    n.px = +(sx * D.pin_fraction * n.w).toFixed(2);
    n.py = +(sy * D.pin_fraction * n.d).toFixed(2);
    applyDraw(n);
  });
  $("hz-list").addEventListener("change", () => applyDraw(readDraw()));
  $("hz-list").addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-remove]");
    if (!b) return;
    const n = readDraw();
    n.hz.splice(Number(b.dataset.remove), 1);
    applyDraw(n);
  });
  $("hz-add").addEventListener("click", () => {
    const n = readDraw();
    if (n.hz.length >= D.limits.max_hazards) return;
    const used = new Set(n.hz.map((z) => z.side));
    const side = ["left", "right", "short", "long"].find((s) => !used.has(s)) || "left";
    n.hz.push({ kind: "bunker", side, gap_yd: 0, width_yd: 6, length_yd: 20 });
    applyDraw(n);
  });
  $("draw-reset").addEventListener("click", () => {
    $("draw-msg").textContent = "";
    setAndRecompute(() => {
      S.gw = S.gd = S.px = S.py = S.hz = null;
      S.aim = null;
    });
  });
  let rt = null;
  let lastW = window.innerWidth;
  window.addEventListener("resize", () => {
    if (window.innerWidth === lastW && rt) return;
    lastW = window.innerWidth;
    clearTimeout(rt);
    rt = setTimeout(() => R && renderMap(), 120);
  });
}

async function main() {
  const res = await fetch(DATA_URL);
  if (!res.ok) throw new Error(`data ${res.status}`);
  D = await res.json();
  M = createAim(D);
  readURL();
  buildHole();
  lanes = { main: new Lane(), sens: new Lane() };
  const token = searchToken;
  scheduleSens(token);
  const first = await lanes.main.run(job({}, true));
  if (first.error) throw new Error(first.error);
  setResults(first, token);
  wire();
  $("app-loading").hidden = true;
  $("app").hidden = false;
  evalCurrent(D.verdict_n_grid);
  renderAll();
  window.__aimReady = true;
  window.__aim = { M, S, get R() { return R; }, get cur() { return cur; }, moveAim, timing };
}

main().catch((e) => {
  console.error(e);
  $("app-loading").hidden = true;
  $("app-error").hidden = false;
});
