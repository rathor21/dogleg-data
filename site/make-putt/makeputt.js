/*
 * Tool 015 model, browser port of analysis/015-make-putt/makeputt.py. Contract: analysis/015-make-putt/CONTRACT.md.
 * One-putt odds from Broadie's Appendix A, eq. A1 (S1); Tour at S1's own sa 1.46 deg and sd 0.057; handicaps
 * 0 to 20 with sd fixed and sa fitted to the Arccos bands (S6). tests/parity.mjs replays the Python fixture
 * against this file.
 */

export class ValueError extends Error {
  constructor(message) {
    super(message);
    this.name = "ValueError";
  }
}

const freezeAll = (rows) => Object.freeze(rows.map((r) => Object.freeze(r)));

// S1, Appendix A
export const R_IN = 2.125;
export const T_YD = 0.5;
export const H_YD = 2 / 3;
export const SD = 0.057;
export const SA_TOUR = 1.46;

export const HCPS = Object.freeze([0, 5, 10, 15, 20]);
export const S6_BANDS = freezeAll([[3, 5], [6, 9], [10, 14]]); // ft, as printed (S6)
export const S6 = Object.freeze({ 0: Object.freeze([69, 39, 22]), 5: Object.freeze([63, 34, 20]), 10: Object.freeze([55, 32, 20]), 15: Object.freeze([47, 28, 18]), 20: Object.freeze([43, 26, 17]) });
// [id, lo ft, hi ft, make percent, attempts]: PGA Tour 2026 (S2), label = band top
export const S2 = freezeAll([
  ["341", 0, 3, 99.5, 125376], ["342", 3, 4, 92.46, 21619], ["343", 4, 5, 81.81, 14789],
  ["344", 5, 6, 70.41, 11480], ["345", 6, 7, 61.46, 9911], ["346", 7, 8, 53.91, 8741],
  ["347", 8, 9, 48.2, 7904], ["348", 9, 10, 43.76, 7517], ["405", 10, 15, 31.86, 30429],
  ["406", 15, 20, 20.17, 21995], ["407", 20, 25, 12.62, 16684], ["408", 25, null, 5.4, 51096],
]);
// [id, lo ft, hi ft, three-putt percent, three-putts, attempts]: PGA Tour 2026 (S3)
export const S3 = freezeAll([
  ["068", 0, 5, 0.12, 58, 44050], ["069", 5, 10, 0.3, 119, 38759], ["070", 10, 15, 0.63, 183, 29679],
  ["145", 15, 20, 1.35, 285, 21884], ["146", 20, 25, 1.84, 281, 16647], ["147", 25, null, 8.71, 4323, 51031],
]);
export const S11 = Object.freeze({ "1-5": 9.44, "6-10": 11.71, "11-15": 14.51, "15+": 19.58 }); // Arccos 2017

export const BAND_STEPS = 21;
export const LENGTH_FT = Object.freeze([2, 40]);
export const HCP_INPUT = Object.freeze([0, 36]);
export const HCP_MODEL = Object.freeze([0, 30]);
export const SS_BAND = Object.freeze([3, 6]); // ft, the Shot Scope band behind the estimates past 20 (S15, S16)
// [handicap, its 3 to 6 ft make percent, the 20 handicap's in the same table]: S15; S16 ("30 or higher")
export const SS_PAST_20 = freezeAll([[25, 48, 55], [30, 40, 48]]);
export const AMATEUR_FT = Object.freeze([2, 14]);
export const SA_BOUNDS = Object.freeze([1, 8]);
export const DEFAULT_FT = 8;
export const DEFAULT_HCP = 15;

const FIT_ITER = 60;
const HALF_ITER = 80;

// ------------------------------------------------------------------ checks

function num(x, name) {
  if (typeof x !== "number") throw new ValueError(`${name} must be a number, got ${String(x)}`);
  if (!Number.isFinite(x)) throw new ValueError(`${name} must be finite, got ${x}`);
  return x;
}
function within(x, box, name) {
  num(x, name);
  if (!(x >= box[0] && x <= box[1])) throw new ValueError(`${name} ${x} outside ${box[0]} to ${box[1]}`);
  return x;
}

// ------------------------------------------------------------------ normal CDF

/** erfc to double precision: a positive-term series for erf below 2.5, Lentz's continued fraction above. */
export function erfc(x) {
  if (Number.isNaN(x)) return NaN;
  if (x < 0) return 2 - erfc(-x);
  if (x < 2.5) {
    // erf(x) = 2/sqrt(pi) exp(-x^2) sum 2^n x^(2n+1) / (1 3 5 ... (2n+1)), every term positive
    const x2 = x * x;
    let term = x, sum = x;
    for (let n = 1; n < 200; n++) {
      term *= (2 * x2) / (2 * n + 1);
      sum += term;
      if (term < sum * 1e-17) break;
    }
    return 1 - (2 / Math.sqrt(Math.PI)) * Math.exp(-x2) * sum;
  }
  // erfc(x) = exp(-x^2)/sqrt(pi) * 1/(x + (1/2)/(x + 1/(x + (3/2)/(x + 2/(x + ...)))))
  const tiny = 1e-300;
  let f = x, C = x, D = 0;
  for (let k = 1; k < 500; k++) {
    const a = k / 2;
    D = x + a * D;
    D = Math.abs(D) < tiny ? 1 / tiny : 1 / D;
    C = x + a / C;
    if (Math.abs(C) < tiny) C = tiny;
    const delta = C * D;
    f *= delta;
    if (Math.abs(delta - 1) < 1e-16) break;
  }
  return Math.exp(-x * x) / Math.sqrt(Math.PI) / f;
}
export const phi = (x) => 0.5 * erfc(-x / Math.SQRT2);

// ------------------------------------------------------------------ model

function dist(ft, sd) {
  const d = ft / 3;
  const s = sd * (d + T_YD);
  return phi((H_YD - T_YD) / s) - phi(-T_YD / s);
}
const ac = (ft) => (Math.atan(R_IN / 36 / (ft / 3)) * 180) / Math.PI;

/** One-putt probability, a fraction (S1 eq. A1). */
export function p1(ft, saDeg, sd = SD) {
  num(ft, "ft");
  num(saDeg, "sa_deg");
  num(sd, "sd");
  if (ft <= 0 || saDeg <= 0 || sd <= 0) throw new ValueError("ft, sa_deg and sd must be above zero");
  return (2 * phi(ac(ft) / saDeg) - 1) * dist(ft, sd);
}
function dp1dsa(ft, sa, sd) {
  const a = ac(ft);
  const z = a / sa;
  return ((2 * Math.exp((-z * z) / 2)) / Math.sqrt(2 * Math.PI)) * (-a / (sa * sa)) * dist(ft, sd);
}
const steps = (lo, hi) => Array.from({ length: BAND_STEPS }, (_, i) => lo + ((hi - lo) * i) / (BAND_STEPS - 1));

/** Mean of p1 over BAND_STEPS equal steps from lo to hi, both included (decision 3). */
export function bandMean(loFt, hiFt, saDeg, sd = SD) {
  num(loFt, "lo_ft");
  num(hiFt, "hi_ft");
  if (loFt >= hiFt) throw new ValueError(`band ${loFt} to ${hiFt}: lo_ft must be below hi_ft`);
  let s = 0;
  for (const x of steps(loFt, hiFt)) s += p1(x, saDeg, sd);
  return s / BAND_STEPS;
}

function slope(sa, values, bands) {
  let g = 0;
  bands.forEach(([lo, hi], k) => {
    const xs = steps(lo, hi);
    let m = 0, dm = 0;
    for (const x of xs) m += p1(x, sa);
    for (const x of xs) dm += dp1dsa(x, sa, SD);
    m /= BAND_STEPS;
    dm /= BAND_STEPS;
    g += 2 * (100 * m - values[k]) * 100 * dm;
  });
  return g;
}
function fitSa(values, bands = S6_BANDS) {
  let [lo, hi] = SA_BOUNDS;
  let gLo = slope(lo, values, bands);
  for (let i = 0; i < FIT_ITER; i++) {
    const mid = (lo + hi) / 2;
    const g = slope(mid, values, bands);
    if ((g < 0) === (gLo < 0)) {
      lo = mid;
      gLo = g;
    } else hi = mid;
  }
  return (lo + hi) / 2;
}
let FIT_SA = null;
const fitted = () => (FIT_SA ||= Object.freeze(HCPS.map((h) => fitSa(S6[h]))));

/** [handicap, sa] from 0 to 30: the five Arccos fits, then sa(20) times each Shot Scope ratio. */
let KNOTS = null;
function knots() {
  if (KNOTS === null) {
    const sa = fitted();
    const past = SS_PAST_20.map(([h, v, v20]) => [h, (sa[sa.length - 1] * fitSa([v], [SS_BAND])) / fitSa([v20], [SS_BAND])]);
    KNOTS = Object.freeze([...HCPS.map((h, i) => [h, sa[i]]), ...past]);
  }
  return KNOTS;
}

/** One object per handicap in HCPS: fitted sa, RMS miss, and each band printed and modeled. */
export function fit() {
  return HCPS.map((h, i) => {
    const sa = fitted()[i];
    const bands = S6_BANDS.map(([lo, hi], k) => ({ lo_ft: lo, hi_ft: hi, s6_pct: S6[h][k], modeled_pct: 100 * bandMean(lo, hi, sa) }));
    const rms = Math.sqrt(bands.reduce((a, b) => a + (b.modeled_pct - b.s6_pct) ** 2, 0) / bands.length);
    return { hcp: h, sa_deg: sa, rms_pts: rms, bands };
  });
}

function bracket(h) {
  for (let i = 0; i < HCPS.length - 1; i++) if (HCPS[i] <= h && h <= HCPS[i + 1]) return i;
  throw new ValueError(`hcp ${h} outside 0 to 20`);
}

/** Angle SD for a handicap 0 to 30, deg: a straight line between the knots. */
export function saFor(hcp) {
  within(hcp, HCP_MODEL, "hcp");
  const k = knots();
  for (let i = 0; i < k.length - 1; i++) {
    const [h0, s0] = k[i], [h1, s1] = k[i + 1];
    if (hcp === h0) return s0;
    if (hcp < h1) return s0 + ((hcp - h0) / (h1 - h0)) * (s1 - s0);
  }
  return k[k.length - 1][1];
}

/** "interpolated" from 0 to 20 (Arccos), "modeled" past 20 to 30, null past 30. */
export function basisFor(hcp) {
  within(hcp, HCP_INPUT, "hcp");
  if (hcp > HCP_MODEL[1]) return null;
  return hcp <= HCPS[HCPS.length - 1] ? "interpolated" : "modeled";
}

const s6Hcps = (h) => {
  if (HCPS.includes(h)) return [h];
  const i = bracket(h);
  return [HCPS[i], HCPS[i + 1]];
};

/** Tour and handicap make percent at a length, the state, the basis, and the S2 and S6 bands that hold it. */
export function make(ft, hcp) {
  within(ft, LENGTH_FT, "ft");
  within(hcp, HCP_INPUT, "hcp");
  const tour = 100 * p1(ft, SA_TOUR);
  let state, sa = null, pct = null;
  if (hcp > HCP_MODEL[1]) state = "hcp_no_source";
  else {
    sa = saFor(hcp);
    if (ft > AMATEUR_FT[1]) state = "past_data";
    else {
      state = "model";
      pct = 100 * p1(ft, sa);
    }
  }
  const s2 = S2.filter(([, lo, hi]) => lo <= ft && (hi === null || ft <= hi))
    .map(([id, lo, hi, p, n]) => ({ id, lo_ft: lo, hi_ft: hi, pct: p, attempts: n }));
  const s6 = [];
  if (hcp <= HCPS[HCPS.length - 1]) {
    S6_BANDS.forEach(([lo, hi], k) => {
      if (lo <= ft && ft <= hi) s6.push({ lo_ft: lo, hi_ft: hi, values: s6Hcps(hcp).map((x) => [x, S6[x][k]]) });
    });
  }
  return { tour_pct: tour, hcp_pct: pct, state, basis: pct === null ? null : basisFor(hcp), sa_deg: sa, s2, s6 };
}

/** The guess minus the handicap make percent, points; null when the page prints no handicap number. */
export function guessGap(guess, ft, hcp) {
  within(guess, [0, 100], "guess");
  const pct = make(ft, hcp).hcp_pct;
  return pct === null ? null : guess - pct;
}

/** The length where p1 = 0.5, ft: Tour (hcp null) over 2 to 40 ft, a handicap over 2 to 14 ft. Null outside. */
export function halfFt(hcp = null) {
  let sa, lo, hi;
  if (hcp === null || hcp === undefined) [sa, lo, hi] = [SA_TOUR, ...LENGTH_FT];
  else [sa, lo, hi] = [saFor(hcp), ...AMATEUR_FT];
  const f = (x) => p1(x, sa) - 0.5;
  if (f(lo) < 0 || f(hi) > 0) return null;
  for (let i = 0; i < HALF_ITER; i++) {
    const mid = (lo + hi) / 2;
    if (f(mid) > 0) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}
