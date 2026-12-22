/*
 * Tool 009 model, browser port of analysis/009-shots-received/shots.py.
 * USGA and R&A Rules of Handicapping: Course Handicap (Rule 6.1), Playing Handicap (Rule 6.2a),
 * recommended allowances (Appendix C), stroke allocation (Appendix E), net double bogey (Rule 3.1).
 * tests/parity.mjs replays the Python fixture against this file.
 */

export class ValueError extends Error {
  constructor(msg) {
    super(msg);
    this.name = "ValueError";
  }
}

export const FORMATS = Object.freeze({
  individual_stroke: 0.95,
  individual_stableford: 0.95,
  individual_par_bogey: 0.95,
  individual_max_score: 0.95,
  fourball_stroke: 0.85,
  fourball_stableford: 0.85,
  fourball_par_bogey: 0.9,
  singles_match: 1.0,
  fourball_match: 0.9,
});
export const SMALL_FIELD_ALLOWANCE = 1.0;
export const STANDARD_SLOPE = 113;
export const INDEX_RANGE = [-10.0, 54.0];
export const SLOPE_RANGE = [55, 155];
export const RATING_RANGE = { 18: [50.0, 85.0], 9: [25.0, 42.5] };
export const PAR_RANGE = { 18: [54, 80], 9: [27, 40] };
export const HOLE_PAR_RANGE = [3, 6];
const HALF_EPS = 1e-9;

function num(x, name) {
  if (typeof x !== "number") throw new ValueError(`${name} must be a number, got ${x}`);
  if (!Number.isFinite(x)) throw new ValueError(`${name} must be finite, got ${x}`);
  return x;
}
function whole(x, name) {
  const v = num(x, name);
  if (v !== Math.floor(v)) throw new ValueError(`${name} must be a whole number, got ${x}`);
  return v;
}
function within(v, lo, hi, name) {
  if (!(v >= lo && v <= hi)) throw new ValueError(`${name} ${v} is outside ${lo} to ${hi}`);
  return v;
}
function checkHoles(h) {
  if (h !== 18 && h !== 9) throw new ValueError(`holes must be 18 or 9, got ${h}`);
  return h;
}
function tee(index, rating, slope, par, holes) {
  holes = checkHoles(holes);
  index = within(num(index, "Handicap Index"), ...INDEX_RANGE, "Handicap Index");
  rating = within(num(rating, "Course Rating"), ...RATING_RANGE[holes], "Course Rating");
  slope = within(whole(slope, "Slope Rating"), ...SLOPE_RANGE, "Slope Rating");
  par = within(whole(par, "par"), ...PAR_RANGE[holes], "par");
  return [index, rating, slope, par, holes];
}
function strokeIndexes(si) {
  if (!Array.isArray(si) || (si.length !== 18 && si.length !== 9)) throw new ValueError("stroke indexes: need 18 or 9");
  const out = si.map((k) => within(whole(k, "stroke index"), 1, 18, "stroke index"));
  if (new Set(out).size !== out.length) throw new ValueError("stroke indexes repeat");
  return out;
}

export function breakdown(index, rating, slope, par, holes = 18) {
  [index, rating, slope, par, holes] = tee(index, rating, slope, par, holes);
  const base = holes === 18 ? index : index / 2;
  const ch = (base * slope) / STANDARD_SLOPE + (rating - par);
  return { base, slope_part: base * (slope / STANDARD_SLOPE - 1), rating_part: rating - par, course_handicap: ch };
}

export function courseHandicap(index, rating, slope, par, holes = 18) {
  return breakdown(index, rating, slope, par, holes).course_handicap;
}

export function roundHandicap(x) {
  x = num(x, "value");
  const a = Math.floor(Math.abs(x) + 0.5 + HALF_EPS);
  return x < 0 && a ? -a : a;
}

export function allowance(format, smallField = false) {
  if (!Object.prototype.hasOwnProperty.call(FORMATS, format)) throw new ValueError(`unknown format ${format}`);
  if (format === "individual_stroke" && smallField) return SMALL_FIELD_ALLOWANCE;
  return FORMATS[format];
}

function allowanceValue(a) {
  a = num(a, "allowance");
  if (!(a > 0 && a <= 1)) throw new ValueError(`allowance ${a} is outside (0, 1]`);
  return a;
}

export function playingHandicap(ch, a) {
  ch = num(ch, "Course Handicap");
  return roundHandicap(ch * allowanceValue(a));
}

export function allocate(ph, si) {
  ph = whole(ph, "Playing Handicap");
  si = strokeIndexes(si);
  const n = si.length;
  const rank = si.map((_, i) => i).sort((x, y) => si[x] - si[y]);
  const out = new Array(n).fill(0);
  const m = Math.abs(ph);
  const q = Math.floor(m / n), r = m % n;
  const sign = ph >= 0 ? 1 : -1;
  rank.forEach((pos, k) => {
    const extra = ph >= 0 ? k < r : k >= n - r;
    out[pos] = sign * (q + (extra ? 1 : 0)) || 0;
  });
  return out;
}

export function matchStrokes(a, b) {
  a = whole(a, "Playing Handicap");
  b = whole(b, "Playing Handicap");
  const lo = Math.min(a, b);
  return { a: a - lo, b: b - lo };
}

export function netScores(ch, pars, si) {
  if (!Array.isArray(pars) || !Array.isArray(si)) throw new ValueError("pars and stroke indexes must be lists");
  const p = pars.map((x) => within(whole(x, "hole par"), ...HOLE_PAR_RANGE, "hole par"));
  if (p.length !== si.length) throw new ValueError("pars and stroke indexes differ in length");
  const strokes = allocate(roundHandicap(ch), si);
  return p.map((par, i) => ({ par, strokes: strokes[i], net_par: par + strokes[i], net_double_bogey: par + 2 + strokes[i] }));
}
