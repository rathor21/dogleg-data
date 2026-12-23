/*
 * Tool 020, drop options helper: browser port of analysis/020-drop-options/relief.py. The options per situation,
 * expected strokes to hole out from each spot (S11, linear between rows; handicaps MODELED from 002's tier scale),
 * the ranking by penalty plus strokes, the headline and the URL state.
 * tests/parity.mjs replays export.py's fixture against this file to 1e-9. Change one, change both.
 */

export const SITUATIONS = Object.freeze(["red", "yellow", "unplayable", "bunker", "lost"]);
export const DEFAULT_SITUATION = "red";
export const LIES = Object.freeze(["tee", "fairway", "rough", "sand", "recovery"]);
export const BASELINES = Object.freeze(["tour", 0, 5, 10, 15, 20, 25]); // the page's menu; strokes() and the URL take any whole handicap
export const HCP_RANGE = Object.freeze([0, 30]);
export const DEFAULT_BASELINE = 15;
export const DIST_YD = Object.freeze([10, 600]);
export const UNITS = Object.freeze(["yd", "m"]);
export const YD_M = 0.9144;
export const TOUR_TO_SCRATCH = 0.2; // 002 data.py, _TOUR_TO_SCRATCH_OFFSET, MODELED
export const TEE_FROM_YD = 100;

// S11: Broadie (2012), Table B.1, PGA Tour 2003-2010, the rows SOURCES.md prints. Tee from 100 yd.
const S11_YD = [10, 20, 30, 40, 60, 80, 100, 120, 140, 160, 180, 200, 220, 240, 260, 300, 400, 500, 600];
const S11 = {
  tee: [null, null, null, null, null, null, 2.92, 2.99, 2.97, 2.99, 3.05, 3.12, 3.17, 3.25, 3.45, 3.71, 3.99, 4.41, 4.82],
  fairway: [2.18, 2.4, 2.52, 2.6, 2.7, 2.75, 2.8, 2.85, 2.91, 2.98, 3.08, 3.19, 3.32, 3.45, 3.58, 3.78, 4.11, 4.5, 4.89],
  rough: [2.34, 2.59, 2.7, 2.78, 2.91, 2.96, 3.02, 3.08, 3.15, 3.23, 3.31, 3.42, 3.53, 3.64, 3.74, 3.9, 4.3, 4.77, 5.25],
  sand: [2.43, 2.53, 2.66, 2.82, 3.15, 3.24, 3.23, 3.21, 3.22, 3.28, 3.4, 3.55, 3.7, 3.84, 3.93, 4.04, 4.69, 5.4, 6.1],
  recovery: [3.45, 3.51, 3.57, 3.71, 3.83, 3.84, 3.8, 3.78, 3.8, 3.81, 3.82, 3.87, 3.92, 3.97, 4.03, 4.2, 4.75, 5.22, 5.7],
};
const freezeRows = (rows) => Object.freeze(rows.map((r) => Object.freeze(r)));
export const TOUR_TABLE = Object.freeze(Object.fromEntries(LIES.map((lie) => [lie, freezeRows(S11_YD.map((d, i) => [d, S11[lie][i]]).filter((r) => r[1] !== null))])));

// Copied from analysis/002-tee-shot-distance/data.py, _tier_scale() (anchor E's GIR % and putts per GIR). MODELED.
const GIR_PCT_PUB = { 0: 0.52, 5: 0.44, 10: 0.36, 15: 0.27, 20: 0.15, 25: 0.09 };
const PUTTS_PER_GIR_PUB = { 0: 1.85, 5: 1.95, 10: 2.05, 15: 2.1, 20: 2.18, 25: 2.18 };
const HCPS = [0, 5, 10, 15, 20, 25];
const ePos = Object.fromEntries(HCPS.map((t) => [t, 1.0 + PUTTS_PER_GIR_PUB[t] + (1.0 - GIR_PCT_PUB[t])]));
export const TIER_SCALE = Object.freeze(Object.fromEntries(HCPS.map((t) => [t, ePos[t] / ePos[0]])));
// 30 handicap, MODELED: GIR repeats the 20 to 25 ratio (0.15 to 0.09, so 0.054, never zero), putts per GIR hold at 2.18.
const GIR_30 = (GIR_PCT_PUB[25] * GIR_PCT_PUB[25]) / GIR_PCT_PUB[20];
export const SCALE_30 = (1.0 + PUTTS_PER_GIR_PUB[25] + (1.0 - GIR_30)) / ePos[0];

/** The scale for a whole handicap 0 to 30: TIER_SCALE at the fives, a straight line between, SCALE_30 at 30. */
export function tierScale(hcp) {
  const h = hcp_(hcp);
  if (HCPS.includes(h)) return TIER_SCALE[h];
  if (h === HCP_RANGE[1]) return SCALE_30;
  const h0 = h - (h % 5);
  const y0 = TIER_SCALE[h0];
  const y1 = HCPS.includes(h0 + 5) ? TIER_SCALE[h0 + 5] : SCALE_30;
  return y0 + ((y1 - y0) * (h - h0)) / 5;
}

/** Label for a baseline: tour "measured" (S11), 0 to 25 "interpolated", 26 to 30 "modeled" (past the last row). */
export function baselineBasis(baseline) {
  const b = baseline_(baseline);
  if (b === "tour") return "measured";
  return b <= 25 ? "interpolated" : "modeled";
}

export const NAMES = Object.freeze({
  sd: "Stroke and distance", line: "Back-on-the-line", lateral: "Lateral drop",
  line_in: "Back-on-the-line in the bunker", lateral_in: "Lateral drop in the bunker",
  line_out: "Back-on-the-line outside the bunker", e5: "E-5 fairway drop",
});

// [id, rule, penalty, fixed_lie] per situation, in options() order (S1, S3, S4, S5, S6).
const OPTIONS = Object.freeze({
  red: [["sd", "17.1d(1)", 1, null], ["line", "17.1d(2)", 1, null], ["lateral", "17.1d(3)", 1, null]],
  yellow: [["sd", "17.1d(1)", 1, null], ["line", "17.1d(2)", 1, null]],
  unplayable: [["sd", "19.2a", 1, null], ["line", "19.2b", 1, null], ["lateral", "19.2c", 1, null]],
  bunker: [["sd", "19.3a", 1, null], ["line_in", "19.3a", 1, "sand"], ["lateral_in", "19.3a", 1, "sand"], ["line_out", "19.3b", 2, null]],
  lost: [["sd", "18.2b", 1, null], ["e5", "E-5", 2, null]],
});
export const LATERAL = Object.freeze(["lateral", "lateral_in"]);
export const ON_LINE = Object.freeze(["line", "line_in", "line_out", "e5"]);
export const SPOT_KEYS = Object.freeze(["sd", "line", "lateral", "line_in", "lateral_in", "line_out", "e5"]);

const sp = (yd, lie) => Object.freeze([yd, lie]);
export const PRESETS = Object.freeze({
  red: Object.freeze({ ref: 150, spots: Object.freeze({ sd: sp(400, "tee"), line: sp(175, "fairway"), lateral: sp(150, "rough") }) }),
  yellow: Object.freeze({ ref: 150, spots: Object.freeze({ sd: sp(400, "tee"), line: sp(175, "fairway") }) }),
  unplayable: Object.freeze({ ref: 140, spots: Object.freeze({ sd: sp(390, "tee"), line: sp(165, "rough"), lateral: sp(140, "rough") }) }),
  bunker: Object.freeze({ ref: 30, spots: Object.freeze({ sd: sp(110, "fairway"), line_in: sp(34, "sand"), lateral_in: sp(30, "sand"), line_out: sp(45, "rough") }) }),
  lost: Object.freeze({ ref: 230, spots: Object.freeze({ sd: sp(420, "tee"), e5: sp(230, "fairway") }) }),
});

export class ValueError extends Error {
  constructor(msg) {
    super(msg);
    this.name = "ValueError";
  }
}

// ------------------------------------------------------------------ checks

function real(x, name) {
  if (typeof x !== "number") throw new ValueError(`${name} must be a number, got ${String(x)}`);
  if (!Number.isFinite(x)) throw new ValueError(`${name} must be finite, got ${x}`);
  return x;
}
function whole(x, name) {
  real(x, name);
  if (!Number.isInteger(x)) throw new ValueError(`${name} must be a whole number, got ${x}`);
  return x;
}
function yd_(x, name = "distance") {
  whole(x, name);
  if (!(DIST_YD[0] <= x && x <= DIST_YD[1])) throw new ValueError(`${name} ${x} yd is outside ${DIST_YD[0]} to ${DIST_YD[1]} yd`);
  return x;
}
function lie_(lie) {
  if (typeof lie !== "string" || !LIES.includes(lie)) throw new ValueError(`unknown lie ${String(lie)}`);
  return lie;
}
function situation_(s) {
  if (typeof s !== "string" || !SITUATIONS.includes(s)) throw new ValueError(`unknown situation ${String(s)}`);
  return s;
}
function baseline_(b) {
  if (b === "tour") return b;
  return hcp_(b);
}
function hcp_(b) {
  if (typeof b !== "number" || !Number.isInteger(b) || b < HCP_RANGE[0] || b > HCP_RANGE[1]) throw new ValueError(`unknown baseline ${String(b)}`);
  return b;
}
function bool_(e, name = "e5") {
  if (typeof e !== "boolean") throw new ValueError(`${name} must be true or false, got ${String(e)}`);
  return e;
}

// ------------------------------------------------------------------ rounding

/** abs(x) rounded to 9 decimals, then half up to dp decimals, as a whole number of 10^-dp units (relief.py _scaled). */
function scaled(x, dp) {
  const [w, frac] = Math.abs(x).toFixed(9).split(".");
  const n = Number(w) * 1e9 + Number(frac);
  const unit = 10 ** (9 - dp);
  const a = n + Math.floor(unit / 2);
  return (a - (a % unit)) / unit;
}

export function roundHalfUp(x, dp = 0) {
  real(x, "x");
  if (typeof dp !== "number" || !Number.isInteger(dp) || dp < 0 || dp > 9) throw new ValueError(`dp must be a whole number from 0 to 9, got ${dp}`);
  const k = scaled(x, dp);
  if (k === 0) return 0;
  const v = k / 10 ** dp;
  return x < 0 ? -v : v;
}

const centsText = (c) => `${Math.floor(c / 100)}.${String(c % 100).padStart(2, "0")}`;
const cents = (text) => {
  const [w, f] = text.split(".");
  return Number(w) * 100 + Number(f);
};

/** A value to two decimals, half up: "3.74". */
export const text2 = (x) => centsText(scaled(real(x, "x"), 2));

// ------------------------------------------------------------------ expected strokes

export function teeFallback(yd, lie) {
  return lie_(lie) === "tee" && yd_(yd) < TEE_FROM_YD;
}

export function tourStrokes(yd, lie) {
  yd_(yd);
  lie_(lie);
  if (lie === "tee" && yd < TEE_FROM_YD) lie = "fairway";
  const rows = TOUR_TABLE[lie];
  for (let i = 0; i < rows.length - 1; i++) {
    const [x0, y0] = rows[i], [x1, y1] = rows[i + 1];
    if (yd === x0) return y0;
    if (yd < x1) return y0 + ((y1 - y0) * (yd - x0)) / (x1 - x0);
  }
  return rows[rows.length - 1][1];
}

export function strokes(yd, lie, baseline) {
  const b = baseline_(baseline);
  const t = tourStrokes(yd, lie);
  if (b === "tour") return t;
  return (t + TOUR_TO_SCRATCH) * tierScale(b);
}

// ------------------------------------------------------------------ options and ranking

export function options(situation, e5 = false) {
  const sit = situation_(situation);
  bool_(e5);
  const out = [];
  for (const [id, rule, penalty, fixed] of OPTIONS[sit]) {
    if (id === "e5" && !e5) continue;
    out.push({ id, name: NAMES[id], rule, penalty, fixed_lie: fixed });
  }
  return out;
}

function spot(spots, id) {
  if (spots === null || typeof spots !== "object" || !Object.prototype.hasOwnProperty.call(spots, id)) throw new ValueError(`missing spot for ${id}`);
  const s = spots[id];
  if (!Array.isArray(s) || s.length !== 2) throw new ValueError(`spot for ${id} must be [yd, lie]`);
  return [yd_(s[0], `${id} distance`), lie_(s[1])];
}

export function rank(situation, e5, baseline, refYd, spots) {
  const opts = options(situation, e5);
  const b = baseline_(baseline);
  const ref = yd_(refYd, "reference distance");
  const rows = opts.map((o, i) => {
    const [yd, lie] = spot(spots, o.id);
    if (lie === "tee" && o.id !== "sd") throw new ValueError(`${o.id} cannot take a tee lie`);
    if (o.fixed_lie !== null && lie !== o.fixed_lie) throw new ValueError(`${o.id} must be ${o.fixed_lie}, got ${lie}`);
    if (LATERAL.includes(o.id) && yd !== ref) throw new ValueError(`${o.id} sits at the reference distance ${ref} yd, got ${yd}`);
    if (ON_LINE.includes(o.id) && yd < ref) throw new ValueError(`${o.id} at ${yd} yd is nearer the hole than ${ref} yd`);
    const s = strokes(yd, lie, b);
    const sc = scaled(s, 2);
    const tc = o.penalty * 100 + sc;
    return {
      ...o, yd, lie, strokes: s, strokes_text: centsText(sc), total: o.penalty + s, total_text: centsText(tc),
      tee_fallback: lie === "tee" && yd < TEE_FROM_YD, tied: false, _tc: tc, _i: i,
    };
  });
  rows.sort((a, c) => a._tc - c._tc || a._i - c._i);
  for (const r of rows) r.tied = rows.filter((q) => q._tc === r._tc).length > 1;
  for (const r of rows) {
    delete r._tc;
    delete r._i;
  }
  return rows;
}

export const lowerName = (row) => (row.id === "e5" ? row.name : row.name.slice(0, 1).toLowerCase() + row.name.slice(1));

export function headline(rows) {
  if (!Array.isArray(rows) || !rows.length) throw new ValueError("headline needs at least one row");
  const best = rows[0];
  const head = `${best.name}: ${best.penalty} + ${best.strokes_text} = ${best.total_text} strokes to hole out`;
  let gap;
  if (rows.length === 1) gap = "The only option";
  else {
    const nxt = rows[1];
    const d = cents(nxt.total_text) - cents(best.total_text);
    gap = d === 0 ? `Tied with ${lowerName(nxt)}` : `${centsText(d)} better than ${lowerName(nxt)}`;
  }
  return { headline: head, gap };
}

// ------------------------------------------------------------------ units

export function ydToM(yd) {
  return roundHalfUp(yd_(yd) * YD_M);
}
export const M_RANGE = Object.freeze([ydToM(DIST_YD[0]), ydToM(DIST_YD[1])]); // 9 to 549 m
export function mToYd(m) {
  whole(m, "metres");
  if (!(M_RANGE[0] <= m && m <= M_RANGE[1])) throw new ValueError(`${m} m is outside ${M_RANGE[0]} to ${M_RANGE[1]} m`);
  return roundHalfUp(m / YD_M);
}

// ------------------------------------------------------------------ URL state

const DIGITS = /^[0-9]+$/;
const HCP = Object.fromEntries([["tour", "tour"], ...Array.from({ length: HCP_RANGE[1] + 1 }, (_, h) => [String(h), h])]);
const HCP_KEYS = Object.keys(HCP);

/** First value of each key, decoded by URLSearchParams: "+" is a space, percent escapes decode as UTF-8. */
function query(qs) {
  const out = new Map();
  for (const [k, v] of new URLSearchParams(typeof qs === "string" ? qs : "")) if (!out.has(k)) out.set(k, v);
  return out;
}
function dist(v) {
  if (v === undefined || !DIGITS.test(v)) return null;
  const n = Number(v);
  return DIST_YD[0] <= n && n <= DIST_YD[1] ? n : null;
}

export function stateFromUrl(qs) {
  const q = query(qs);
  const sit = SITUATIONS.includes(q.get("s")) ? q.get("s") : DEFAULT_SITUATION;
  const preset = PRESETS[sit];
  let ref = dist(q.get("r"));
  if (ref === null) ref = preset.ref;
  const spots = {};
  for (const [id, , , fixed] of OPTIONS[sit]) {
    const [pYd, pLie] = preset.spots[id];
    const v = q.get(id);
    let yd, lie;
    if (LATERAL.includes(id)) {
      yd = ref;
      lie = LIES.includes(v) ? v : pLie;
    } else {
      const s = v === undefined ? "" : v;
      const i = s.indexOf("-");
      const d = i < 0 ? s : s.slice(0, i);
      const l = i < 0 ? "" : s.slice(i + 1);
      const n = dist(d);
      yd = n === null ? pYd : n;
      lie = LIES.includes(l) ? l : pLie;
    }
    if (lie === "tee" && id !== "sd") lie = pLie;
    if (fixed !== null) lie = fixed;
    if (ON_LINE.includes(id) && yd < ref) yd = ref;
    spots[id] = [yd, lie];
  }
  const h = q.get("h");
  return {
    situation: sit,
    e5: q.get("e") === "1",
    baseline: HCP_KEYS.includes(h) ? HCP[h] : DEFAULT_BASELINE,
    units: UNITS.includes(q.get("u")) ? q.get("u") : "yd",
    ref,
    spots,
  };
}

/** The share link's query string: every input, in a fixed key order. */
export function urlFromState(st) {
  const parts = [`s=${st.situation}`];
  if (st.situation === "lost" && st.e5) parts.push("e=1");
  parts.push(`h=${st.baseline}`, `u=${st.units}`, `r=${st.ref}`);
  for (const [id] of OPTIONS[st.situation]) {
    const [yd, lie] = st.spots[id];
    parts.push(LATERAL.includes(id) ? `${id}=${lie}` : `${id}=${yd}-${lie}`);
  }
  return parts.join("&");
}

/** The preset spots for a situation, as a fresh object the page may change. */
export function presetSpots(situation) {
  const p = PRESETS[situation_(situation)];
  return Object.fromEntries(Object.entries(p.spots).map(([k, v]) => [k, [v[0], v[1]]]));
}

/** The lies an option may take: tee only for stroke and distance; sand alone in the bunker. */
export function liesFor(o) {
  if (o.fixed_lie !== null) return [o.fixed_lie];
  return o.id === "sd" ? [...LIES] : LIES.filter((l) => l !== "tee");
}
