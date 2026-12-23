/*
 * Tool 016 model, browser port of analysis/016-hole-in-one/ace.py. Contract: analysis/016-hole-in-one/CONTRACT.md.
 * A round normal rest-point pattern centred on the pin, its SD from the mean proximity (Rayleigh mean); the S12
 * catch area for a rolling ball; Shot Scope par-3 proximity by handicap (S10) and PGA Tour 2026 proximity (S7).
 * tests/parity.mjs replays the Python fixture against this file.
 */

export class ValueError extends Error {
  constructor(message) {
    super(message);
    this.name = "ValueError";
  }
}

const freezeAll = (rows) => Object.freeze(rows.map((r) => Object.freeze(r)));

// 012 S1, S6, S9: Stimpmeter exit speed, capture speed, hole radius; one foot in metres
export const VS = 1.83;
export const VC = 1.63;
export const RH = 0.054;
export const FT = 0.3048;

// S10: Shot Scope par-3 proximity, ft, for 100-150 / 150-200 / 200+ yd
export const S10 = Object.freeze({
  0: Object.freeze([31, 43, 56]), 5: Object.freeze([39, 54, 81]), 10: Object.freeze([48, 70, 92]),
  15: Object.freeze([57, 92, 130]), 20: Object.freeze([64, 100, 175]), 25: Object.freeze([70, 118, 190]),
});
export const S10_HCPS = Object.freeze([0, 5, 10, 15, 20, 25]);
export const S10_BANDS = freezeAll([[100, 150], [150, 200], [200, null]]);
export const S10_MID_YD = Object.freeze([125, 175, 225]);

// S7: PGA Tour 2026 proximity, [id, lo yd, hi yd, ft as printed, attempts]
export const S7 = freezeAll([
  ["074", 100, 125, 20 + 2 / 12, 17133],
  ["339", 125, 150, 23 + 7 / 12, 23886],
  ["338", 150, 175, 28 + 6 / 12, 30170],
  ["337", 175, 200, 34 + 0 / 12, 29523],
  ["336", 200, null, 50 + 5 / 12, 37322],
]);
export const S7_MID_YD = Object.freeze([112.5, 137.5, 162.5, 187.5, 225]);

export const CLAIMS = freezeAll([["S1", "tour", 3000], ["S1", "low", 5000], ["S1", "average", 12000], ["S2", "tour", 2500], ["S2", "average", 12500]]);
export const COUNTS = freezeAll([["S4", "PGA Tour", 1994, 44], ["S6", "PGA Tour", 2025, 25], ["S5", "LPGA", 2025, 22], ["S6", "DP World Tour", 2025, 31]]);

export const YD_INPUT = Object.freeze([50, 300]);
export const YD_MODEL = Object.freeze([100, 250]);
export const HCP_INPUT = Object.freeze([0, 36]);
export const HCP_MODEL = Object.freeze([0, 30]); // S10 stops at 25; its 20 to 25 line runs on to 30, basis "modeled"
export const STIMP = Object.freeze([8, 13]);
export const PAR3S = Object.freeze([1, 500]);
export const DEFAULT_YD = 150;
export const DEFAULT_HCP = 15;
export const DEFAULT_STIMP = 10;
export const LADDER_YD = Object.freeze([100, 125, 150, 175, 200, 225]);

// ------------------------------------------------------------------ checks

function num(x, name) {
  if (typeof x !== "number") throw new ValueError(`${name} must be a number, got ${String(x)}`);
  if (!Number.isFinite(x)) throw new ValueError(`${name} must be finite, got ${x}`);
  return x;
}
function within(x, box, name) {
  num(x, name);
  if (!(box[0] <= x && x <= box[1])) throw new ValueError(`${name} ${x} outside ${box[0]} to ${box[1]}`);
  return x;
}
function pos(x, name) {
  num(x, name);
  if (x <= 0) throw new ValueError(`${name} must be above zero, got ${x}`);
  return x;
}

// ------------------------------------------------------------------ catch area and pattern

export function rmaxM(stimp) {
  within(stimp, STIMP, "stimp");
  const a = (VS * VS) / (2 * FT * stimp);
  return (VC * VC) / (2 * a);
}
export function catchAreaM2(stimp) {
  return 2 * RH * (8 / 15) * rmaxM(stimp);
}
export function sigmaFt(meanFt) {
  return pos(meanFt, "mean_ft") / Math.sqrt(Math.PI / 2);
}
export function ringFt(meanFt, q) {
  num(q, "q");
  if (!(0 < q && q < 1)) throw new ValueError(`q ${q} must lie between 0 and 1`);
  return sigmaFt(meanFt) * Math.sqrt(-2 * Math.log(1 - q));
}
export function pAce(meanFt, stimp = 10) {
  const s = sigmaFt(meanFt);
  return (catchAreaM2(stimp) / (FT * FT)) / (2 * Math.PI * s * s);
}

// ------------------------------------------------------------------ proximity by length

function line(x, xs, ys) {
  if (x <= xs[0]) return ys[0];
  let i = xs.length - 1;
  for (let k = 1; k < xs.length; k++) {
    if (x <= xs[k]) {
      i = k;
      break;
    }
  }
  if (x === xs[i]) return ys[i];
  return ys[i - 1] + ((ys[i] - ys[i - 1]) * (x - xs[i - 1])) / (xs[i] - xs[i - 1]);
}
function bracket(hcp) {
  if (S10_HCPS.includes(hcp)) return [hcp];
  if (hcp > S10_HCPS[S10_HCPS.length - 1]) return S10_HCPS.slice(-2);
  return [Math.max(...S10_HCPS.filter((h) => h < hcp)), Math.min(...S10_HCPS.filter((h) => h > hcp))];
}

export function proxHcp(yd, hcp) {
  within(yd, YD_MODEL, "yd");
  within(hcp, HCP_MODEL, "hcp");
  const hs = bracket(hcp);
  const per = hs.map((h) => line(yd, S10_MID_YD, S10[h]));
  if (hs.length === 1) return per[0];
  return per[0] + ((per[1] - per[0]) * (hcp - hs[0])) / (hs[1] - hs[0]);
}
/** Label of a handicap's mean miss: "interpolated" inside S10's midpoints and rows, "modeled" past them. */
export function basisFor(yd, hcp) {
  within(yd, YD_MODEL, "yd");
  within(hcp, HCP_MODEL, "hcp");
  return hcp > S10_HCPS[S10_HCPS.length - 1] || yd > S10_MID_YD[S10_MID_YD.length - 1] ? "modeled" : "interpolated";
}
const S7_FT = Object.freeze(S7.map((r) => r[3]));
export function proxTour(yd) {
  within(yd, YD_MODEL, "yd");
  return line(yd, S7_MID_YD, S7_FT);
}

// ------------------------------------------------------------------ one hole

const inBand = (yd, lo, hi) => lo <= yd && (hi === null || yd <= hi);

export function make(yd, hcp, stimp = 10) {
  within(yd, YD_INPUT, "yd");
  within(hcp, HCP_INPUT, "hcp");
  within(stimp, STIMP, "stimp");
  const out = {
    state: "model", extrap: false, area_ft2: catchAreaM2(stimp) / (FT * FT),
    tour_ft: null, tour_p: null, tour_n: null, hcp_ft: null, hcp_p: null, hcp_n: null, basis: null, s7: [], s10: [],
  };
  if (!(YD_MODEL[0] <= yd && yd <= YD_MODEL[1])) {
    out.state = "length_no_source";
    return out;
  }
  out.extrap = yd > S10_MID_YD[S10_MID_YD.length - 1];
  const t = proxTour(yd);
  const tp = pAce(t, stimp);
  out.tour_ft = t;
  out.tour_p = tp;
  out.tour_n = 1 / tp;
  out.s7 = S7.filter(([, lo, hi]) => inBand(yd, lo, hi)).map(([id, lo, hi, ft, n]) => ({ id, lo_yd: lo, hi_yd: hi, ft, attempts: n }));
  if (hcp > HCP_MODEL[1]) {
    out.state = "hcp_no_source";
    return out;
  }
  const m = proxHcp(yd, hcp);
  const hp = pAce(m, stimp);
  out.hcp_ft = m;
  out.hcp_p = hp;
  out.hcp_n = 1 / hp;
  out.basis = basisFor(yd, hcp);
  const hs = bracket(hcp);
  out.s10 = S10_BANDS.map(([lo, hi], k) => [lo, hi, k]).filter(([lo, hi]) => inBand(yd, lo, hi))
    .map(([lo, hi, k]) => ({ lo_yd: lo, hi_yd: hi, values: hs.map((h) => [h, S10[h][k]]) }));
  return out;
}

export function years(nOdds, par3s) {
  num(nOdds, "n_odds");
  if (nOdds < 1) throw new ValueError(`n_odds ${nOdds} must be 1 or more`);
  within(par3s, PAR3S, "par3s");
  return nOdds / par3s;
}

export function round3(n) {
  pos(n, "n");
  const q = Math.pow(10, Math.floor(Math.log10(n)) - 2);
  return Math.floor(n / q + 0.5) * q;
}

const group3 = (k) => String(k).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
export function oddsText(n) {
  const r = round3(n);
  if (r >= 100) return `1 in ${group3(Math.round(r))}`;
  return `1 in ${r.toFixed(2).replace(/0+$/, "").replace(/\.$/, "")}`;
}
